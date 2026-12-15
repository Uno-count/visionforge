import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { creativeSchema, generateRequestSchema } from '#shared/types/creative'
import type { GenerateResponse } from '#shared/types/creative'
import { formatUsd, modelUsage, summarize } from '#shared/utils/pricing'
import type { ModelUsage } from '#shared/utils/pricing'
import { SYSTEM_PROMPT, buildUserPrompt } from '../utils/prompt'

let client: Anthropic | null = null
function getClient(apiKey: string) {
  // With no key in runtime config, the SDK falls back to ANTHROPIC_API_KEY or an `ant auth login` profile.
  client ??= apiKey ? new Anthropic({ apiKey }) : new Anthropic()
  return client
}

/**
 * Splits the reply's token usage by the model that produced it. With a server-side
 * fallback, `usage.iterations` holds one entry per model that ran, each billed at its
 * own rates. Without iterations, the top-level usage belongs to `message.model`.
 */
function usageByModel(message: Anthropic.Beta.BetaMessage): ModelUsage[] {
  const u = message.usage
  const entries = (u.iterations ?? []).filter(i => i.type === 'message' || i.type === 'fallback_message')
  if (entries.length) {
    return entries.map(i => modelUsage(
      ('model' in i && i.model) || message.model,
      {
        inputTokens: i.input_tokens,
        outputTokens: i.output_tokens,
        cacheReadTokens: i.cache_read_input_tokens ?? 0,
        cacheWriteTokens: i.cache_creation_input_tokens ?? 0,
      },
      i.type === 'fallback_message',
    ))
  }
  return [modelUsage(message.model, {
    inputTokens: u.input_tokens,
    outputTokens: u.output_tokens,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
  })]
}

export default defineEventHandler(async (event): Promise<GenerateResponse> => {
  const body = await readValidatedBody(event, b => generateRequestSchema.safeParse(b))
  if (!body.success)
    throw createError({ statusCode: 400, statusMessage: 'Invalid request', data: body.error.issues })

  const { context, images } = body.data
  const config = useRuntimeConfig(event)

  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...images.map(img => ({
      type: 'image' as const,
      source: { type: 'base64' as const, media_type: img.mediaType, data: img.data },
    })),
    { type: 'text', text: buildUserPrompt(context, images.length) },
  ]

  const started = Date.now()
  try {
    const message = await getClient(config.anthropicApiKey).beta.messages.parse({
      model: config.anthropicModel,
      max_tokens: 16000,
      // Server-side fallback: if a safety classifier declines, the API retries on a fallback model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(creativeSchema) },
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content }],
    })

    // Measured from the API's reply, so a refused or cut-off answer still reports what it cost.
    const usage = summarize(usageByModel(message), {
      durationMs: Date.now() - started,
      photos: images.length,
      formats: context.sizes.length,
    })
    console.info(
      `[generate] ${formatUsd(usage.totals.costUsd)}${usage.incomplete ? ' (incomplete: unknown model price)' : ''},`,
      `${usage.totals.inputTokens} in / ${usage.totals.outputTokens} out tokens,`,
      `${usage.models.map(m => m.model).join(' -> ')}, ${(usage.durationMs / 1000).toFixed(1)} s`,
    )

    if (message.stop_reason === 'refusal')
      throw createError({ statusCode: 422, statusMessage: 'Claude declined this request. Try rewording the brief.', data: { usage } })
    if (message.stop_reason === 'max_tokens' || !message.parsed_output)
      throw createError({ statusCode: 502, statusMessage: 'The response was incomplete. Please try again.', data: { usage } })

    return { creative: message.parsed_output, usage }
  }
  catch (err) {
    if (err instanceof Anthropic.AuthenticationError)
      throw createError({ statusCode: 500, statusMessage: 'Server is missing a valid Anthropic API key.' })
    if (err instanceof Anthropic.RateLimitError)
      throw createError({ statusCode: 429, statusMessage: 'Too many requests right now. Wait a minute and try again.' })
    if (err instanceof Anthropic.BadRequestError)
      throw createError({ statusCode: 400, statusMessage: err.message })
    if (err instanceof Anthropic.APIError)
      throw createError({ statusCode: 502, statusMessage: `Claude API error (${err.status ?? 'network'})` })
    throw err
  }
})
