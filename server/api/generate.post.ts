import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { creativeSchema, generateRequestSchema } from '#shared/types/creative'
import type { Creative } from '#shared/types/creative'
import { SYSTEM_PROMPT, buildUserPrompt } from '../utils/prompt'

let client: Anthropic | null = null
function getClient(apiKey: string) {
  // With no key in runtime config, the SDK falls back to ANTHROPIC_API_KEY or an `ant auth login` profile.
  client ??= apiKey ? new Anthropic({ apiKey }) : new Anthropic()
  return client
}

export default defineEventHandler(async (event): Promise<Creative> => {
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

    if (message.stop_reason === 'refusal')
      throw createError({ statusCode: 422, statusMessage: 'Claude declined this request. Try rewording the brief.' })
    if (message.stop_reason === 'max_tokens' || !message.parsed_output)
      throw createError({ statusCode: 502, statusMessage: 'The response was incomplete. Please try again.' })

    return message.parsed_output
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
