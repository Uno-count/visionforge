import type { ClientContext, GenerateRequest } from '#shared/types/creative'
import { ANGLES, aspectOf, sizeByKey } from '#shared/utils/sizes'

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
  if (!t.webSearch) return 'No trend research was requested; leave trendNotes empty.'
  return `Before writing, use web_search (at most 3 searches) to find what is trending right now for this audience and topic in their market: current social formats and memes, seasonal or cultural moments, phrases people use, and hashtags that are actively used on Instagram and TikTok. Prefer sources from the last few weeks.
Then write the creative using what is relevant to this brand. Prefer hashtags you saw in active use over made-up ones, mixing a few broad tags with specific local or niche ones. Say in trendNotes which trends and hashtags you used and why.`
}

const SVG_RULES = `backgroundSvg: draw a flat vector illustration for the background that could only belong to this brief.
- Show motifs from this business, offer, audience, season and culture (for example coffee beans and steam for a café, parol stars and capiz shapes for a Filipino Christmas, waves and boards for a surf school). Not generic blobs.
- A complete <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"> element. Start with a full-size rect in the palette bg colour.
- Use only the palette colours (with opacity if needed). Shapes only: path, circle, ellipse, rect, polygon, polyline, line, g, defs, linearGradient, radialGradient, stop.
- No text or letters, no logos, no faces, no images, no links, no scripts, no filters. Under 6000 characters.
- Keep large calm areas so copy reads well on top. It is cropped to fill each format, so keep key motifs away from the very edges.`

function compositionRules(c: ClientContext, photoCount: number): string {
  const shapes = [...new Set(c.sizes.map(k => sizeByKey(k)).map(s => aspectOf(s.width, s.height)))]
  const names = { square: 'square (1:1 and 4:5)', tall: 'tall (9:16 and 2:3)', wide: 'wide (16:9 and 1.91:1)' }
  return `designs: you are the art director. Create 3 clearly different designs for this creative (for example one led by the photo, one led by big typography, one built on colour blocks or a playful arrangement, but choose ideas that fit this brief). Give each a short name of 1 to 3 words that says what it is (e.g. "Big type", "Polaroid stack", "Ticket promo"). Compose each design once for each of these canvas shapes: ${shapes.map(s => `"${s}" = ${names[s]}`).join(', ')}.
- Write designs as a JSON array (a string) exactly in this format (numbers are fractions of the canvas unless noted; null where allowed):
[{"name":"...","compositions":[{"aspect":"square"|"tall"|"wide","dim":0-0.85 (fade of the background behind the copy),"photo":null or {"x","y","w","h","shape":"rect"|"rounded"|"circle"|"arch"|"polaroid","rotate":degrees -12..12},"headline":{"x","y","w","h","align":"left"|"center"|"right","upper":true|false},"subline":null or {"x","y","w","h","align"},"cta":{"x","y","align"} (x is the button's left, centre or right edge per align, y its top),"brand":{"x","y","align","size"} (same anchoring; size is the name's height as a fraction of the shorter canvas side, about 0.02 for a quiet signature up to 0.06 for a bold wordmark; the logo, if any, is drawn about twice that tall),"panels":[0-3 of {"x","y","w","h","color":"accent"|"ink"|"bg","radius":0-0.2 of the shorter side,"opacity":0.1-1}],"stickers":[0-2 of {"kind":"badge"|"starburst"|"tag"|"ribbon"|"stamp","text":"1-4 short words","x","y" (centre),"size":0.12-0.4 of the width,"rotate":-20..20,"color":"accent"|"ink"|"bg"}]}]}]
- Coordinates are fractions of the canvas: x and w of the width, y and h of the height, 0,0 top-left. Keep everything at least 0.05 from the edges (panels may bleed off the edges).
- The background fills the canvas. Then come panels (solid colour blocks), the photo, stickers, and finally the text, which is drawn on top and shrunk to fit its box.
- Make each design look made for this brand and offer, not like a template: scale contrast (a dominant headline or a dominant photo), asymmetry, colour blocking, overlap of photo and panels, tilted photos or stickers when the voice is playful, generous empty space when it is premium or calm.
- Headline, subline and button must not overlap each other. Leave room under the button anchor for a button about 0.07 of the canvas height tall (0.12 on wide canvases).
- Text may sit over the photo only if it is on a panel. Text on a panel uses a readable colour automatically.
- ${photoCount ? 'Place the photo (shape: rect, rounded, circle, arch or polaroid) where it supports the idea; a photo-led design makes it large.' : 'There is no photo. Either set photo to null and let the background, panels and typography carry the design, or give it a box and shape to show a framed window onto the background (works well over a contrasting panel).'}
- Stickers: only for something worth calling out in the brief (a discount, a code, a price, a date, "new"). Keep their text very short. Use none otherwise.
- A wide canvas usually puts text and visual side by side, a tall one stacks them.`
}

export function buildUserPrompt(c: ClientContext, photoCount: number, direction: GenerateRequest['direction'] = { angle: 'auto', avoid: [] }, trends: GenerateRequest['trends'] = { webSearch: false }): string {
  const formats = c.sizes
    .map(k => sizeByKey(k))
    .map(s => `- "${s.key}": ${s.name}, ${s.width}x${s.height}, posted on ${s.platform}`)
    .join('\n')

  const photos = photoCount
    ? `${photoCount} reference photo(s) from the client are attached above, numbered from 0 in the order attached. Study them and pick the one that works best as the hero visual.`
    : 'No reference photos were provided. The visual will be a branded abstract background, so do not describe a photo in the alt text, and set photoIndex to null.'

  const logo = c.logo
    ? `\nThe last attached image (after any reference photos, and not counted in photoIndex) is the client's logo. It is placed on the creative as is. Use its colours and character as a strong cue for the palette, typeface and button style.`
    : ''

  return `${photos}${logo}

Today is ${today()}.

<client_context>
Business name: ${or(c.business)}
Industry: ${or(c.industry)}
What they do: ${or(c.about)}
Offer or topic: ${or(c.offer)}
Brand voice: ${or(c.voice.join(', '))}
Brand colours: ${c.brandColors ? `base ${c.colors.base}, text ${c.colors.text}, accent ${c.colors.accent}` : '(none fixed)'}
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
Choose the layout that suits the photo and the goal: "overlay" (text over a full-bleed photo), "split" (photo and a colour panel), "frame" (photo in a rounded card on the background colour) or "poster" (giant headline, small photo).
${SVG_RULES}
${compositionRules(c, photoCount)}
Also choose a fallback template layout (layout), used only for a shape no design covers.
Name that illustration in backgroundName (2 or 3 words).
altBackgrounds: two more backgrounds, each a different idea from the main illustration and from each other (for example a repeating pattern of one motif from the brief, a big cropped close-up of one object, or an abstract texture taken from the photo or the culture), with a 2 or 3 word name. Same rules as the illustration, but each under 3000 characters and calmer, so copy reads well on top.
Also choose a fallback backdrop pattern, used only if no background can be shown: "glow", "mesh", "grid", "stripes", "dots", "waves" or "burst".
Choose the typeface that fits the brand voice: "modern" (bold geometric), "editorial" (magazine serif), "friendly" (soft rounded), "classic" (elegant high-contrast serif) or "condensed" (tall and loud).
Choose the button style (ctaStyle) that fits the brand and the offer, not the safest one: "pill" (rounded, soft and friendly), "block" (square corners, uppercase, confident and modern), "outline" (thin border, quiet and premium), "underline" (text link with a thick accent underline, editorial and understated), "ticket" (a coupon with notched edges, for promo codes, discounts and sales), "brutal" (hard border with a solid offset shadow, loud and playful, youth and streetwear) or "arrow" (uppercase text with a long arrow line, minimal and architectural).
Design the business name (brandStyle), used when there is no logo: just the name, styled like a real wordmark for this brand. Choose font ("headline" for a characterful wordmark, "body" for a clean modern one), weight, upper (uppercase), spacing ("wide" with uppercase reads premium or technical), color ("ink" or "accent") and frame ("none" for just the name, or "underline", "bar", "boxed", "monogram" only when it suits the brand). Place and size it in each composition (brand.size).
Palette: ${c.brandColors
    ? 'build it from the brand colours above, adjusting shades only as needed so it works with the chosen photo and stays readable.'
    : c.logo
      ? 'there are no fixed brand colours, so take the accent from the logo and the rest from the photos (if any) and the mood of the offer, season and audience.'
      : photoCount
      ? 'there are no fixed brand colours, so take it from the photos (pick bg and accent from tones actually in the hero photo) and the mood of the offer, season and audience.'
      : 'there are no fixed brand colours, so choose one that fits the business, offer, season, culture and audience. Avoid defaulting to dark backgrounds with orange.'}
Every visual choice (palette, layout, illustration, typeface, button, brand mark) should follow from the client context, not from a default.
Write all copy in ${c.language}.`
}
