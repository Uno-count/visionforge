import type { ClientContext } from '#shared/types/creative'
import { sizeByKey } from '#shared/utils/sizes'

export const SYSTEM_PROMPT = `You are ContextCraft AI, a senior creative director and social media copywriter.
You turn a client's business context, brand, audience and creative brief into one on-brand social media creative.
Write copy that sounds like the brand, not like an ad template. Never invent prices, discounts, dates, awards, statistics or facts that are not in the context.`

const or = (v: string, f = '(not given)') => v.trim() || f

export function buildUserPrompt(c: ClientContext, photoCount: number): string {
  const formats = c.sizes
    .map(k => sizeByKey(k))
    .map(s => `- "${s.key}": ${s.name}, ${s.width}x${s.height}, posted on ${s.platform}`)
    .join('\n')

  const photos = photoCount
    ? `${photoCount} reference photo(s) from the client are attached above, numbered from 0 in the order attached. Study them and pick the one that works best as the hero visual.`
    : 'No reference photos were provided. The visual will be a branded abstract background, so do not describe a photo in the alt text, and set photoIndex to null.'

  return `${photos}

<client_context>
Business name: ${or(c.business)}
Industry: ${or(c.industry)}
What they do: ${or(c.about)}
Offer or topic: ${or(c.offer)}
Brand voice: ${or(c.voice.join(', '))}
Brand colours: base ${c.colors.base}, text ${c.colors.text}, accent ${c.colors.accent}
Brand keywords: ${or(c.keywords, '(none)')}
Audience: ${or(c.audience)}
Goal: ${or(c.goal)}
Brief: ${or(c.brief)}
Call to action: ${or(c.cta, '(choose one)')}
Avoid: ${or(c.avoid, '(nothing specified)')}
</client_context>

<formats>
${formats}
</formats>

Write one caption for each format id above: LinkedIn more professional, X under 260 characters, Stories and TikTok short and hooky, Instagram with line breaks. Keep hashtags out of the captions.
Choose the layout that suits the photo and the goal: "overlay" (text over a full-bleed photo), "split" (photo and a colour panel), "frame" (photo in a rounded card on the brand colour) or "poster" (giant headline, small photo).
Write all copy in ${c.language}.`
}
