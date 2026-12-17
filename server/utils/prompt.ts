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

function trendsText(t: GenerateRequest['trends']): string {
  const parts: string[] = []
  if (t.signals.trim()) {
    parts.push(`<trend_signals>
${t.signals.trim()}
</trend_signals>
These are real top posts for this topic right now. Learn from their hooks, formats and tone, and reuse hashtags from them when they fit. Never copy a caption, and only follow a trend that suits this brand.`)
  }
  if (t.webSearch) {
    parts.push(`Before writing, use web_search (at most 3 searches) to find what is trending right now for this audience and topic: current social formats and memes, seasonal or cultural moments, phrases people use, and trending hashtags in their market. Prefer sources from the last few weeks. Then write the creative using what is relevant.`)
  }
  if (parts.length) parts.push('Say in trendNotes which trends you used.')
  else parts.push('No trend data was provided; leave trendNotes empty.')
  return parts.join('\n\n')
}

const SVG_RULES = `backgroundSvg: draw a flat vector illustration for the background that could only belong to this brief.
- Show motifs from this business, offer, audience, season and culture (for example coffee beans and steam for a café, parol stars and capiz shapes for a Filipino Christmas, waves and boards for a surf school). Not generic blobs.
- A complete <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"> element. Start with a full-size rect in the palette bg colour.
- Use only the palette colours (with opacity if needed). Shapes only: path, circle, ellipse, rect, polygon, polyline, line, g, defs, linearGradient, radialGradient, stop.
- No text or letters, no logos, no faces, no images, no links, no scripts, no filters. Under 6000 characters.
- Keep the area where the copy will sit calm and low-contrast: the bottom half for "overlay", the top-left for "poster". It is cropped to fill each format, so keep key motifs near the centre.`

export function buildUserPrompt(c: ClientContext, photoCount: number, direction: GenerateRequest['direction'] = { angle: 'auto', avoid: [] }, trends: GenerateRequest['trends'] = { signals: '', webSearch: false }): string {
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

<trends>
${trendsText(trends)}
</trends>

Write one caption for each format id above: LinkedIn more professional, X under 260 characters, Stories and TikTok short and hooky, Instagram with line breaks. Keep hashtags out of the captions.
Choose the layout that suits the photo and the goal: "overlay" (text over a full-bleed photo), "split" (photo and a colour panel), "frame" (photo in a rounded card on the brand colour) or "poster" (giant headline, small photo).
${SVG_RULES}
Also choose a fallback backdrop pattern in case the illustration can't be shown: "glow", "mesh", "grid", "stripes", "dots", "waves" or "burst".
Choose the typeface that fits the brand voice: "modern" (bold geometric), "editorial" (magazine serif), "friendly" (soft rounded), "classic" (elegant high-contrast serif) or "condensed" (tall and loud).
Every visual choice (palette, layout, illustration, typeface) should follow from the client context, not from a default.
Write all copy in ${c.language}.`
}
