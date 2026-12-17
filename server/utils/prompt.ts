import type { ClientContext, GenerateRequest } from '#shared/types/creative'
import { ANGLES, sizeByKey } from '#shared/utils/sizes'

export const SYSTEM_PROMPT = `You are VisionForge, a senior creative director and social media copywriter.
You turn a client's business context, brand, audience and creative brief into one on-brand social media creative.
Write copy that sounds like the brand, not like an ad template. Never invent prices, discounts, dates, awards, statistics or facts that are not in the context.
Every creative should feel like a fresh idea, not a fill-in-the-blanks template. Avoid stock ad phrases such as "is here", "discover", "elevate", "experience the", "look no further", "unleash" and "game-changer", and don't start the headline with the product name every time.`

const or = (v: string, f = '(not given)') => v.trim() || f

/** Month and year, so seasonal and cultural moments are current. */
function today(now = new Date()): string {
  return now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

function directionText(d: GenerateRequest['direction']): string {
  const angle = ANGLES.find(a => a.key === d.angle) ?? ANGLES[0]
  const lines = [`Creative angle: ${angle.key === 'auto' ? angle.hint : `${angle.name}. ${angle.hint}`}`]
  const avoid = d.avoid.map(h => h.trim()).filter(Boolean)
  if (avoid.length) {
    lines.push(`Earlier versions for this client used these headlines. Take a clearly different idea, wording, layout and backdrop this time:\n${avoid.map(h => `- ${h}`).join('\n')}`)
  }
  return lines.join('\n')
}

export function buildUserPrompt(c: ClientContext, photoCount: number, direction: GenerateRequest['direction'] = { angle: 'auto', avoid: [] }): string {
  const formats = c.sizes
    .map(k => sizeByKey(k))
    .map(s => `- "${s.key}": ${s.name}, ${s.width}x${s.height}, posted on ${s.platform}`)
    .join('\n')

  const photos = photoCount
    ? `${photoCount} reference photo(s) from the client are attached above, numbered from 0 in the order attached. Study them and pick the one that works best as the hero visual.`
    : 'No reference photos were provided. The visual will be a branded abstract background, so do not describe a photo in the alt text, and set photoIndex to null.'

  return `${photos}

Today is ${today()}.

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

<direction>
${directionText(direction)}
</direction>

Write one caption for each format id above: LinkedIn more professional, X under 260 characters, Stories and TikTok short and hooky, Instagram with line breaks. Keep hashtags out of the captions.
Choose the layout that suits the photo and the goal: "overlay" (text over a full-bleed photo), "split" (photo and a colour panel), "frame" (photo in a rounded card on the brand colour) or "poster" (giant headline, small photo).
Choose a backdrop that matches the mood: "glow" (soft light and rings), "mesh" (smooth colour blend), "grid" (geometric tiles), "stripes" (diagonal bands), "dots" (halftone), "waves" (flowing lines) or "burst" (sun rays).
Write all copy in ${c.language}.`
}
