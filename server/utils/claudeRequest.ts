import type Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { creativeOutputSchema } from '#shared/types/creative'
import type { GenerateRequest } from '#shared/types/creative'
import { buildUserPrompt, SYSTEM_PROMPT } from './prompt'

/** Structured output: Claude's reply must match the creative schema. */
export const creativeFormat = betaZodOutputFormat(creativeOutputSchema)

/** Settings shared by counting and generating. */
export const EFFORT = 'medium' as const

/** The parts of the Messages request that both token counting and generation send. */
/** Claude's server-side web search, used when the brief asks for live trend research. */
export const WEB_SEARCH_TOOL = { type: 'web_search_20260318' as const, name: 'web_search' as const, max_uses: 3 }

export function buildRequest({ context, images, direction, trends, brand, cutouts, inspiration, inspirationImage }: GenerateRequest) {
  const logo = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(context.logo)
  const own = inspirationImage ? /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(inspirationImage) : null
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...images.map(img => ({
      type: 'image' as const,
      source: { type: 'base64' as const, media_type: img.mediaType, data: img.data },
    })),
    // The logo goes after the photos so photoIndex still counts photos only.
    ...(logo ? [{ type: 'image' as const, source: { type: 'base64' as const, media_type: logo[1] as 'image/png', data: logo[2]! } }] : []),
    // Then the brand kit's style references.
    ...(brand?.references ?? []).flatMap((r) => {
      const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(r)
      return m ? [{ type: 'image' as const, source: { type: 'base64' as const, media_type: m[1] as 'image/jpeg', data: m[2]! } }] : []
    }),
    // Last, the inspiration design the client picked for this post.
    ...(own ? [{ type: 'image' as const, source: { type: 'base64' as const, media_type: own[1] as 'image/jpeg', data: own[2]! } }] : []),
    { type: 'text', text: buildUserPrompt(context, images.length, direction, trends, brand, cutouts, own ? null : inspiration, !!own) },
  ]
  return {
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user' as const, content }] as Anthropic.Beta.BetaMessageParam[],
    ...(trends.webSearch ? { tools: [WEB_SEARCH_TOOL] } : {}),
  }
}

/** Identifies one exact request, so an estimate can be matched to the generation that follows it. */
export async function requestKey(model: string, body: GenerateRequest): Promise<string> {
  const bytes = new TextEncoder().encode(model + JSON.stringify(body))
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(hash.slice(0, 16), b => b.toString(16).padStart(2, '0')).join('')
}
