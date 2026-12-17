import type Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { creativeSchema } from '#shared/types/creative'
import type { GenerateRequest } from '#shared/types/creative'
import { buildUserPrompt, SYSTEM_PROMPT } from './prompt'

/** Structured output: Claude's reply must match the creative schema. */
export const creativeFormat = betaZodOutputFormat(creativeSchema)

/** Settings shared by counting and generating. */
export const EFFORT = 'medium' as const

/** The parts of the Messages request that both token counting and generation send. */
export function buildRequest({ context, images, direction }: GenerateRequest) {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...images.map(img => ({
      type: 'image' as const,
      source: { type: 'base64' as const, media_type: img.mediaType, data: img.data },
    })),
    { type: 'text', text: buildUserPrompt(context, images.length, direction) },
  ]
  return {
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user' as const, content }],
  }
}

/** Identifies one exact request, so an estimate can be matched to the generation that follows it. */
export async function requestKey(model: string, body: GenerateRequest): Promise<string> {
  const bytes = new TextEncoder().encode(model + JSON.stringify(body))
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(hash.slice(0, 16), b => b.toString(16).padStart(2, '0')).join('')
}
