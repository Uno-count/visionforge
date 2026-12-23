import type Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { compositionSchema, generateRequestSchema } from '#shared/types/creative'
import type { Composition } from '#shared/types/creative'
import type { GenerationUsage } from '#shared/utils/pricing'
import { formatUsd, sumTokens, USAGE_VERSION } from '#shared/utils/pricing'
import { inspirationByKey } from '#shared/utils/inspirations'
import { DESIGNS_FORMAT } from '../utils/prompt'

const dataUrl = z.string().max(2_500_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
const bodySchema = z.object({
  /** The finished poster as the client sees it now. */
  render: dataUrl,
  composition: compositionSchema,
  width: z.number().int().min(100).max(4000),
  height: z.number().int().min(100).max(4000),
  business: z.string().max(200).default(''),
  request: z.string().max(2000).default(''),
  headline: z.string().max(300),
  subline: z.string().max(500).default(''),
  inspiration: z.string().max(40).nullable().default(null),
  inspirationImage: generateRequestSchema.shape.inspirationImage,
})

const polishFormat = betaZodOutputFormat(z.object({
  idea: z.string().describe('One sentence: what this poster should say and show, from the request and the inspiration.'),
  problems: z.string().describe('The placement problems you see in the render, briefly.'),
  composition: z.string().describe('The corrected composition as JSON, same shape as the input.'),
}))

const SYSTEM = `You are VisionForge's senior art director. You check a rendered social media poster against what the client asked for and the inspiration they picked, then correct its layout so it reads as designed by a person.`

/** Claude looks at the finished poster (with the request and inspiration) and returns a corrected composition. */
export default defineEventHandler(async (event): Promise<{ composition: Composition, idea: string, problems: string, costUsd: number }> => {
  const t0 = Date.now()
  const body = await readValidatedBody(event, b => bodySchema.safeParse(b))
  if (!body.success) throw createError({ statusCode: 400, statusMessage: 'Invalid request', data: body.error.issues })
  const b = body.data
  const { anthropicModel: model } = useRuntimeConfig(event)
  const img = (url: string) => {
    const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(url)!
    return { type: 'image' as const, source: { type: 'base64' as const, media_type: m[1] as 'image/jpeg', data: m[2]! } }
  }
  const look = inspirationByKey(b.inspiration)
  const inspo = b.inspirationImage
    ? 'The second image is the inspiration the client picked: carry over its central idea, layout, layering, type and photo treatment, without copying its text, logos or people.'
    : look ? `The client picked the gallery look "${look.name}": ${look.hint}` : 'No inspiration was picked.'
  const text = `The first image is the poster as rendered now (${b.width}x${b.height}). ${inspo}

<request>
Business: ${b.business || '(not given)'}
What they want to post: ${b.request || '(not given)'}
Headline on the poster: ${b.headline}
Second line: ${b.subline || '(none)'}
</request>

<composition>
${JSON.stringify(b.composition)}
</composition>

Look at the render closely, with the request and the inspiration in mind:
1. Decide the poster's idea in one sentence: what it must say and show for this client.
2. List the placement problems you actually see: text running into the subject or other text, decorations that cross words or point at nothing, things cut by an edge by accident, items that don't line up, a subject that is too small or badly placed, large dead areas, a second line that doesn't sit where the idea needs it, anything that fights the inspiration.
3. Return the corrected composition: the same JSON shape, changing positions, sizes, layers and decorations (you may add, move or remove accents, stickers, panels, bigWords, echo and photo options such as slice and outline). Keep the copy as it is. Align text to shared edges, keep 0.06 margins for text, give the subject the scale the idea needs, and keep only decorations that frame or point at something.

Field reference (one composition is one object of "compositions" here): ${DESIGNS_FORMAT}
Coordinates are fractions of the canvas, 0,0 top-left. The text is drawn last and shrunk to fit its box.${b.composition.locked?.length ? `\nThe client placed these elements by hand: ${b.composition.locked.join(', ')}. Leave them exactly as they are, keep "locked" as it is, and arrange everything else around them.` : ''}`

  const content: Anthropic.Beta.BetaContentBlockParam[] = [img(b.render), ...(b.inspirationImage ? [img(b.inspirationImage)] : []), { type: 'text', text }]
  let message: Anthropic.Beta.BetaMessage & { parsed_output?: { idea: string, problems: string, composition: string } | null }
  try {
    message = await anthropic(event).beta.messages.parse({
      model,
      max_tokens: 12000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: polishFormat },
      system: SYSTEM,
      messages: [{ role: 'user', content }],
    })
  }
  catch (err) {
    throw apiError(err)
  }

  const overrides = await getPriceOverrides()
  const models = mergeModels(usageByModel(message, overrides))
  const costUsd = models.reduce((n, m) => n + (m.costUsd ?? 0), 0)
  let composition: Composition | null = null
  try {
    const raw = JSON.parse(message.parsed_output?.composition ?? 'null')
    const parsed = compositionSchema.safeParse({ ...raw, aspect: b.composition.aspect })
    if (parsed.success) composition = parsed.data
  }
  catch { /* not JSON */ }
  const ok = message.stop_reason !== 'refusal' && !!composition
  const usage: GenerationUsage = {
    version: USAGE_VERSION,
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    status: message.stop_reason === 'refusal' ? 'refused' : ok ? 'ok' : 'incomplete',
    error: ok ? null : 'Polish failed.',
    business: `${b.business.trim()} (polish)`.trim(),
    modelRequested: model,
    stopReason: message.stop_reason ?? null,
    messageId: message.id,
    photos: 0,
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
  console.info(`[polish] ${usage.status} ${formatUsd(costUsd)}`)
  if (!ok || !composition) throw createError({ statusCode: 502, statusMessage: message.stop_reason === 'refusal' ? 'Claude declined this request.' : 'The polish came back incomplete. Please try again.' })
  return { composition, idea: message.parsed_output!.idea, problems: message.parsed_output!.problems, costUsd }
})
