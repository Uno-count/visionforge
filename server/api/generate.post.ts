import type Anthropic from '@anthropic-ai/sdk'
import { creativeOutputSchema, generateRequestSchema, parseDesigns } from '#shared/types/creative'
import type { GenerateResponse } from '#shared/types/creative'
import { applyBrandSystem } from '#shared/utils/brand'
import type { GenerationStatus, GenerationUsage } from '#shared/utils/pricing'
import { formatUsd, sumTokens, USAGE_VERSION, WEB_SEARCH_USD } from '#shared/utils/pricing'

/** A web-search turn can pause server-side; resume it at most this many times. */
const MAX_RESUMES = 3

export default defineEventHandler(async (event): Promise<GenerateResponse> => {
  const t0 = Date.now()
  const body = await readValidatedBody(event, b => generateRequestSchema.safeParse(b))
  if (!body.success)
    throw createError({ statusCode: 400, statusMessage: 'Invalid request', data: body.error.issues })

  const { anthropicModel: model } = useRuntimeConfig(event)
  const { context, images } = body.data
  const request = buildRequest(body.data)
  const [overrides, estimate] = [await getPriceOverrides(), estimateFor(await requestKey(model, body.data))]
  const t1 = Date.now()

  /** Builds and stores one usage record, whatever the outcome. */
  /** Every reply this generation received (more than one when a web-search turn paused and resumed). */
  const replies: Anthropic.Beta.BetaMessage[] = []

  async function record(status: GenerationStatus, error: string | null, message: Anthropic.Beta.BetaMessage | null, t2: number): Promise<GenerationUsage> {
    const models = mergeModels(replies.flatMap(m => usageByModel(m, overrides)))
    const searches = replies.reduce((n, m) => n + (m.usage.server_tool_use?.web_search_requests ?? 0), 0)
    const webSearches = { count: searches, costUsd: searches * WEB_SEARCH_USD }
    const usage: GenerationUsage = {
      version: USAGE_VERSION,
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      status,
      error,
      business: context.business.trim(),
      modelRequested: model,
      stopReason: message?.stop_reason ?? null,
      messageId: message?.id ?? null,
      photos: images.length,
      formats: context.sizes.length,
      stages: { prepareMs: t1 - t0, requestMs: t2 - t1, totalMs: Date.now() - t0 },
      calls: { replied: replies.length, failed: message ? 0 : 1 },
      models,
      totals: { ...sumTokens(models), costUsd: models.reduce((n, m) => n + (m.costUsd ?? 0), 0) + webSearches.costUsd },
      webSearches,
      incomplete: models.some(m => m.costUsd === null),
      estimate,
    }
    await saveUsage(usage)
    const vsEstimate = estimate?.costUsd ? `, estimated ${formatUsd(estimate.costUsd)}` : ''
    console.info(
      `[generate] ${status} ${formatUsd(usage.totals.costUsd)}${usage.incomplete ? ' (lower bound: unknown price)' : ''}${vsEstimate},`,
      `${usage.totals.inputTokens} in / ${usage.totals.outputTokens} out tokens${searches ? `, ${searches} web searches` : ''},`,
      `${models.map(m => m.model).join(' -> ') || model}, ${(usage.stages.totalMs / 1000).toFixed(1)} s`,
    )
    return usage
  }

  let message: Anthropic.Beta.BetaMessage & { parsed_output?: unknown }
  try {
    const messages = [...request.messages]
    let container: string | undefined
    for (let attempt = 0; ; attempt++) {
      message = await anthropic(event).beta.messages.parse({
        model,
        max_tokens: 16000,
        // Server-side fallback: if a safety classifier declines, the API retries on a fallback model.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: EFFORT, format: creativeFormat },
        ...request,
        messages,
        ...(container ? { container } : {}),
      })
      replies.push(message)
      container = message.container?.id ?? container
      // Web search runs server-side; a long turn pauses and is resumed by sending it back unchanged.
      if (message.stop_reason !== 'pause_turn' || attempt >= MAX_RESUMES) break
      messages.push({ role: 'assistant', content: message.content })
    }
  }
  catch (err) {
    // No reply: nothing billed, but the attempt is recorded.
    const e = apiError(err)
    await record('failed', 'statusMessage' in e && e.statusMessage ? String(e.statusMessage) : e.message, null, Date.now())
    throw e
  }

  const t2 = Date.now()
  const parsed = creativeOutputSchema.safeParse(message.parsed_output)
  if (message.stop_reason === 'refusal') {
    const usage = await record('refused', 'Claude declined this request.', message, t2)
    throw createError({ statusCode: 422, statusMessage: 'Claude declined this request. Try rewording the brief.', data: { usage } })
  }
  if (message.stop_reason === 'max_tokens' || message.stop_reason === 'pause_turn' || !parsed.success) {
    const usage = await record('incomplete', 'The reply was cut off or did not match the expected format.', message, t2)
    throw createError({ statusCode: 502, statusMessage: 'The response was incomplete. Please try again.', data: { usage } })
  }

  const usage = await record('ok', null, message, t2)
  const designs = parseDesigns(parsed.data.designs)
  if (!designs.length) console.warn('[generate] no valid designs; the preview will use the template layout')
  const altBackgrounds = parsed.data.altBackgrounds.filter(b => b.svg.includes('<svg')).slice(0, 2)
  const brand = body.data.brand
  const creative = { ...parsed.data, designs, altBackgrounds }
  return { creative: brand ? applyBrandSystem(creative, brand) : creative, usage, budget: await currentBudget() }
})
