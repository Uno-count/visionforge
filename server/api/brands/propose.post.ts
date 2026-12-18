import type Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { brandProposalSchema } from '#shared/types/brand'
import { clientContextSchema, generateRequestSchema } from '#shared/types/creative'
import type { BrandSystem } from '#shared/types/creative'
import type { GenerationUsage } from '#shared/utils/pricing'
import { formatUsd, sumTokens, USAGE_VERSION } from '#shared/utils/pricing'

const bodySchema = z.object({
  context: clientContextSchema.partial().extend({ sizes: z.array(z.string()).default([]) }),
  images: generateRequestSchema.shape.images,
})

const proposalFormat = betaZodOutputFormat(brandProposalSchema)

/** Claude proposes a brand system (concept, content, palette, type and details) from the client's context, photos and logo. */
export default defineEventHandler(async (event): Promise<{ directions: { name: string, rationale: string, system: BrandSystem }[], costUsd: number }> => {
  const t0 = Date.now()
  const body = await readValidatedBody(event, b => bodySchema.safeParse(b))
  if (!body.success) throw createError({ statusCode: 400, statusMessage: 'Invalid request', data: body.error.issues })
  const { context, images } = body.data
  const { anthropicModel: model } = useRuntimeConfig(event)
  const logo = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(context.logo ?? '')
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...images.map(img => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: img.mediaType, data: img.data } })),
    ...(logo ? [{ type: 'image' as const, source: { type: 'base64' as const, media_type: logo[1] as 'image/png', data: logo[2]! } }] : []),
    { type: 'text', text: buildBrandPrompt(context, images.length, !!logo) },
  ]

  let message: Anthropic.Beta.BetaMessage & { parsed_output?: unknown }
  try {
    message = await anthropic(event).beta.messages.parse({
      model,
      max_tokens: 10000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: proposalFormat },
      system: BRAND_SYSTEM_PROMPT,
      messages: [{ role: 'user', content }],
    })
  }
  catch (err) {
    throw apiError(err)
  }

  // Record the cost with the generations, so the budget stays true.
  const overrides = await getPriceOverrides()
  const models = mergeModels(usageByModel(message, overrides))
  const costUsd = models.reduce((n, m) => n + (m.costUsd ?? 0), 0)
  const parsed = brandProposalSchema.safeParse(message.parsed_output)
  const ok = message.stop_reason !== 'refusal' && parsed.success && parsed.data.directions.length > 0
  const usage: GenerationUsage = {
    version: USAGE_VERSION,
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    status: message.stop_reason === 'refusal' ? 'refused' : ok ? 'ok' : 'incomplete',
    error: ok ? null : 'Brand kit proposal failed.',
    business: `${(context.business ?? '').trim()} (brand kit)`.trim(),
    modelRequested: model,
    stopReason: message.stop_reason ?? null,
    messageId: message.id,
    photos: images.length,
    formats: 0,
    stages: { prepareMs: 0, requestMs: Date.now() - t0, totalMs: Date.now() - t0 },
    calls: { replied: 1, failed: 0 },
    models,
    totals: { ...sumTokens(models), costUsd },
    webSearches: { count: 0, costUsd: 0 },
    incomplete: models.some(m => m.costUsd === null),
    estimate: null,
  }
  await saveUsage(usage)
  console.info(`[brands/propose] ${usage.status} ${formatUsd(costUsd)}`)
  if (!ok || !parsed.success) throw createError({ statusCode: 502, statusMessage: message.stop_reason === 'refusal' ? 'Claude declined this request.' : 'The proposal was incomplete. Please try again.' })

  const hex = (c: string, f: string) => {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim())
    if (!m) return f
    const h = m[1]!.length === 3 ? m[1]!.split('').map(x => x + x).join('') : m[1]!
    return `#${h.toLowerCase()}`
  }
  const directions = parsed.data.directions.slice(0, 3).map((p, i) => ({
    name: (p.name.trim() || `Direction ${i + 1}`).slice(0, 40),
    rationale: p.rationale,
    system: {
      concept: p.concept.slice(0, 1500),
      contentWants: p.contentWants.slice(0, 1500),
      palette: { bg: hex(p.palette.bg, '#f3ead8'), alt: hex(p.palette.alt, '#5b1a1f'), ink: hex(p.palette.ink, '#2a1a14'), accent: hex(p.palette.accent, '#b8372c') },
      typeface: p.typeface,
      headlineCase: p.headlineCase,
      ctaStyle: p.ctaStyle,
      brandStyle: p.brandStyle,
      background: p.background,
      designNotes: p.designNotes.slice(0, 2000),
      style: p.style,
      references: [],
    } satisfies BrandSystem,
  }))
  return { directions, costUsd }
})
