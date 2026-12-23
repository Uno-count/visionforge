import type { BrandSystem, ClientContext, GenerateRequest } from '#shared/types/creative'
import { ANGLES, aspectOf, sizeByKey } from '#shared/utils/sizes'
import { INSPIRATIONS, inspirationByKey } from '#shared/utils/inspirations'

export const SYSTEM_PROMPT = `You are VisionForge, a senior creative director and social media copywriter.
You turn a client's business context, brand, audience and creative brief into one on-brand social media creative.
Write copy that sounds like the brand, not like an ad template. Never invent prices, discounts, dates, awards, statistics or facts that are not in the context.
Every creative should feel like a fresh idea, not a fill-in-the-blanks template. Avoid stock ad phrases such as "is here", "discover", "elevate", "experience the", "look no further", "unleash" and "game-changer", and don't start the headline with the product name every time.
As art director your taste is that of a good independent design studio. Posts should look designed by a person for this brand, never generated: one clear idea, one hero, everything aligned, nothing random.`

export type DesignStyle = 'editorial' | 'vibrant'

/** The visual languages. Editorial is calm and restrained; vibrant is a bright, decorated product poster. */
const EDITORIAL = `Design language: EDITORIAL (follow it closely; it is what makes the posts look designed rather than generated):
- Flat colour fields. The background is one solid brand colour, sometimes split into two big colour blocks. No gradients, glows, glossy effects, clip-art or busy patterns.
- One hero. The product, or for a service the people, place, work or result, big and cropped with intent (it may bleed off an edge), or a huge headline when there is no photo. Everything else is small and quiet.
- Big, tight headlines: short (2 to 6 words), set large so they dominate, few lines, aligned to a clear margin. Supporting text is small.
- Small details instead of decoration: one or two little pill tags (sticker kind "pill") for a product name, price, flavour or date, a thin rule, a small logo or wordmark in a corner. No starbursts, ribbons or stamps unless the brief is a loud sale.
- Generous, consistent margins (about 0.07 of the canvas) and a clear grid. Asymmetry is good; clutter is not. Little or no rotation.
- Think of the posts as a series: the same type, colours and details every time, with the idea and the photo changing.`

const VIBRANT = `Design language: VIBRANT (a bright, eye-catching product poster, like a good summer drink or launch flyer):
- A soft two-tone gradient background in the brand colours (for example peach to pink, or cream to the accent's light tint), drawn in backgroundSvg.
- The hero (the product, or for a service the person, team, place or result) is very big (60 to 80% of the canvas height), usually standing at the bottom and bleeding off the bottom edge, slightly off-centre.
- Decoration lives in the background illustration: a few large props from the offer's world (leaves, fruit, ice, beans, flowers, fabric, waves; for a service, tools or symbols of the work) entering from the edges and corners, partly cropped by the frame, in deeper and lighter tones of the palette; plus a few tiny doodles (dot clusters, a thin squiggle line, small dashes). Keep the area behind the headline and the middle calm.
- A big, bold headline (2 to 4 words, often 2 lines) in a light colour on the gradient, top area, right or left aligned; a short supporting line; an offer line (a discount or "new") made louder when the brief has one.
- One organic colour blob or panel in a corner (radius large) that holds the logo or name, or a sticker for the offer.
- Energetic but tidy: everything aligned to clear margins; no more than 2 stickers.`

function designLanguage(style: DesignStyle | 'auto'): string {
  if (style === 'vibrant') return VIBRANT
  if (style === 'editorial') return EDITORIAL
  return `Choose the design language that fits this brand and product, and use it for every design:\n\n${EDITORIAL}\n\n${VIBRANT}`
}

/** The client's brand kit as fixed rules. */
function brandSystemText(b: BrandSystem): string {
  const cases = { lower: 'all lowercase', sentence: 'sentence case', upper: 'ALL CAPS', title: 'Title Case' }
  return `<brand_system>
This client has a brand kit. Its rules are fixed: follow them in every choice, and set the matching fields to exactly these values.
Brand concept: ${or(b.concept, '(not written yet; infer it from the context)')}
What they want their content to show and say: ${or(b.contentWants, '(not written yet; infer it from the context)')}
Colours: main background ${b.palette.bg}, second background ${b.palette.alt}, text ${b.palette.ink}, accent ${b.palette.accent}. palette.bg must be the main or the second background, palette.ink the text colour (or the main background colour when the second background is dark), palette.accent the accent. No other colours anywhere, including the illustration.
typeface: "${b.typeface}". Headlines are set in ${cases[b.headlineCase]} (the renderer applies the case; write the headline naturally).
ctaStyle: ${b.ctaStyle === 'auto' ? 'decide per post, following the button rules below' : `"${b.ctaStyle}"`}. brandStyle: ${JSON.stringify(b.brandStyle)}.${b.designNotes?.trim() ? `\nBrand guidelines (follow them):\n${b.designNotes.trim()}` : ''}
Style: ${b.style === 'vibrant' ? 'VIBRANT' : 'EDITORIAL'} (see the design language below).${b.references?.length ? `\nThe style reference images attached (after the photos and logo) show the look this client wants: match their mood, colour treatment, decoration, type scale and layout ideas, in this brand's colours, without copying their text or logos.` : ''}
Background: ${b.style === 'vibrant' ? 'illustrated: a gradient with decorative props, as the vibrant language describes. altBackgrounds: two variations of it.' : b.background === 'flat'
    ? 'flat colour. backgroundSvg is only a subtle variant of the flat field: the bg rect plus at most two large, quiet geometric shapes in the brand colours (a colour band, a big circle or arch). No motifs or objects. altBackgrounds is an empty array.'
    : 'illustrated, in the brand colours only, calm and consistent across posts.'}
</brand_system>`
}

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
- Follow the design language: for editorial, a few large flat shapes, not a scene; for vibrant, a gradient with props entering from the edges and corners (partly cropped) and tiny doodles. Either way keep large calm areas so copy reads well on top. It is cropped to fill each format.`

/** The poster types (from the social-poster-designer skill): Claude picks per offer and photo count. */
const ARCHETYPES = `Poster types. Pick the 3 that best fit this offer and photo count (one per design, all different), and name each design after its idea:
- Product hero + specs (a product with 1 clean photo): the product at 55 to 75% of the height, bold display type beside or above it, 1 to 3 small spec pills.
- Cutout collage / polaroid recap (events, launches, vibrant brands, 3 or more photos): tilted polaroids or cutouts (in "photos") layered over a big headline or a huge word, with a few arrows or doodles.
- Split-frame menu / multi-shot grid (cafes, bakeries, clinics, salons, portfolios, 2 or more photos): one flat colour column with the headline and a short list, beside stacked photo crops in a tidy grid (rect shapes, thin gaps, maybe thin rule panels).
- Editorial value (services, or no photo): calm flat background, one dominant keyword or broken headline (a huge word in "bigWords" works), a simple anchor visual, lots of space.
- Monochrome editorial grid (fashion, beauty, portraits, people-led services): black-and-white photos ("mono": true) in a grid with thin lines, one crisp wordmark, one accent colour for a panel or a word.
- Dynamic typography (bold announcements, drops, personal brands): an oversized word ("bigWords", layer "behind") wrapping around or running behind a centred cutout subject, maybe a script accent word in front; small inset crops of the same photo ("crop") as details.`

const SERVICE_RULES = `For a service (not a product), the hero is the people, the place, the work being done, or the customer's result: never random props or stock objects. With no photo, lead with oversized typography and one simple, relevant visual anchor in the background.`

export const DESIGNS_FORMAT = `[{"name":"...","compositions":[{"aspect":"square"|"tall"|"wide","dim":0-0.85 (fade of the background behind the copy),"photo":null or {"x","y","w","h","shape":"rect"|"rounded"|"circle"|"arch"|"polaroid","rotate":degrees -12..12,"mono":optional true for black and white,"outline":optional true for a white sticker outline around a cutout,"crop":optional {"x","y","w","h"} fractions of the photo to zoom into,"slice":optional {"at","gap","tilt"} to cut a cutout in two and lift its top part (see the inspiration notes)} (the hero photo),"photos":optional [0-5 more photos drawn under the hero, each {"index": photo number,"x","y","w","h","shape" (as above, or "cutout" to stand that photo's cut-out subject free when it is a cutout),"rotate","mono","outline","crop"}; the same photo with a crop makes an inset detail],"bigWords":optional [0-2 of {"text":"one word or two from the headline or brief","x","y" (centre; may be off-canvas so it bleeds),"size":0.15-0.6 (letter height as a fraction of the shorter side),"rotate":-90..90,"color":"accent"|"ink"|"bg","layer":"behind" (under the photos, so a cutout stands in front of it) or "front","font":"headline" or "script" (an elegant script accent),"outline":optional true for outlined letters}],"echo":optional null or {"text":"one key word","rows":1-6,"y":centre of the rows,"size":0.1-0.3 (row letter height as a fraction of the shorter side),"rotate":optional degrees,"color":"accent"|"ink"|"bg","style":"solid"|"outline"|"alternate" (filled and outlined rows alternate),"layer":"behind" or "front"} (the word repeated in oversized rows that run past both edges, usually behind the subject; the rows take at most 60% of the height, so keep the headline above or below them),"accents":optional [0-8 of {"kind":"crop-marks" (four corner marks; x and y are the inset from the edges)|"crosshair"|"plus"|"dot-grid"|"droplet"|"sparkle"|"ring"|"line","x","y" (centre),"size":0.02-0.12 of the shorter side,"rotate":optional,"color":"accent"|"ink"|"bg","layer":optional "behind" (under the photos) or "front"}],"headline":{"x","y","w","h","align":"left"|"center"|"right","upper":true|false},"subline":null or {"x","y","w","h","align"},"cta":{"x","y","align"} (x is the button's left, centre or right edge per align, y its top),"brand":{"x","y","align","size"} (same anchoring; size is the name's height as a fraction of the shorter canvas side, about 0.02 for a quiet signature up to 0.06 for a bold wordmark; the logo, if any, is drawn about twice that tall),"panels":[0-3 of {"x","y","w","h","color":"accent"|"ink"|"bg","radius":0-0.2 of the shorter side,"opacity":0.1-1,"points":optional [x1,y1,x2,y2,x3,y3,...] 3-6 corners for a polygon such as a diagonal colour block (points may run off the canvas; the box then only marks the area for text colour)}],"stickers":[0-4 of {"kind":"pill"|"arrow"|"badge"|"starburst"|"tag"|"ribbon"|"stamp","text":"1-4 short words (for an arrow, an optional tiny note at its tail)","x","y" (centre),"size":0.12-0.4 of the width,"rotate":-20..20 (arrows any angle; they point right at 0),"color":"accent"|"ink"|"bg"}]}]}]`

function compositionRules(c: ClientContext, photoCount: number): string {
  const shapes = [...new Set(c.sizes.map(k => sizeByKey(k)).map(s => aspectOf(s.width, s.height)))]
  const names = { square: 'square (1:1 and 4:5)', tall: 'tall (9:16 and 2:3)', wide: 'wide (16:9 and 1.91:1)' }
  return `designs: you are the art director. Create 3 clearly different designs for this creative. Give each a short name of 1 to 3 words that says what it is (e.g. "Big type", "Polaroid recap", "Menu grid"). Compose each design once for each of these canvas shapes: ${shapes.map(s => `"${s}" = ${names[s]}`).join(', ')}.
${ARCHETYPES}
${SERVICE_RULES}
- Write designs as a JSON array (a string) exactly in this format (numbers are fractions of the canvas unless noted; null where allowed; keys marked optional may be left out):
${DESIGNS_FORMAT}
- Coordinates are fractions of the canvas: x and w of the width, y and h of the height, 0,0 top-left. Keep text at least 0.06 from the edges. Panels, photos and big words may bleed off the edges.
- Layer order (back to front): background, panels, echo, big words and accents marked "behind", the extra photos, the hero photo, echo, big words and accents marked "front", stickers, then the text, which is drawn on top and shrunk to fit its box. Use the layer fields to put type and details behind or in front of the subject.
- Make each design look made for this brand and offer, not like a template: scale contrast, asymmetry, flat colour blocking, generous empty space. Follow the design language above.
- Headline, subline and button must not overlap each other. Leave room under the button anchor for a button about 0.07 of the canvas height tall (0.12 on wide canvases). A big word is decoration and may overlap photos, but not the headline.
- Text may sit over a photo only if it is on a panel. Text on a panel uses a readable colour automatically.
- ${photoCount ? `There ${photoCount === 1 ? 'is 1 photo' : `are ${photoCount} photos`}. ${photoCount > 1 ? 'Use several of them in at least one design (collage, grid or polaroids) and the best one as the hero in another.' : 'Use it as the hero; a crop of it can make a small inset detail.'}` : 'There is no photo. Set photo to null and leave out photos; let the background, panels, big words and typography carry the design.'}
- Stickers: small pill tags (kind "pill", size about 0.12 to 0.22, rotate 0) for a product name, flavour, price, date or "new"; arrows to point at the subject with a tiny note; bigger kinds only for a loud sale. Keep their text very short. Never invent prices, dates or numbers.
- Reflow per shape, so the same idea fits every size: a wide canvas puts the headline on one side and the visual on the other; a tall canvas stacks them (echo type gets 4 or 5 rows) and keeps the headline, subline, button and brand out of the top and bottom 12%, which Stories and Reels cover with their own buttons.`
}

export function buildUserPrompt(c: ClientContext, photoCount: number, direction: GenerateRequest['direction'] = { angle: 'auto', avoid: [] }, trends: GenerateRequest['trends'] = { webSearch: false }, brand: BrandSystem | null = null, cutouts: number[] = [], inspiration: string | null = null, ownInspiration = false): string {
  const formats = c.sizes
    .map(k => sizeByKey(k))
    .map(s => `- "${s.key}": ${s.name}, ${s.width}x${s.height}, posted on ${s.platform}`)
    .join('\n')

  const photos = photoCount
    ? `${photoCount} reference photo(s) from the client are attached above, numbered from 0 in the order attached. Study them and pick the one that works best as the hero visual.`
    + (cutouts.length ? ` Photo(s) ${cutouts.join(', ')} will be shown as a cutout: the background is removed and the subject (a product, or a person for a service) stands free on the design's colour. For those, the hero photo box is where the subject sits (it is scaled to fit inside, standing on the box's bottom edge; shape "polaroid" or a crop shows the full photo instead), and it can overlap a colour block or stand beside the headline. Make it the hero: big and confident, taking 55 to 75% of the canvas height. In at least one design, run its box to the bottom edge (y + h = 1): the subject then fills the box width and bleeds off the bottom, poster style, which suits launches. Otherwise give it a tall box sized to the subject. A cutout can stand in front of a huge word (bigWords, layer "behind") or get a white sticker outline ("outline": true) with arrows pointing at it. Keep text clear of it, and let the headline be big too: no large empty bands.` : '')
    : 'No reference photos were provided. The visual will be a branded abstract background, so do not describe a photo in the alt text, and set photoIndex to null.'

  const logo = c.logo
    ? `\nThe ${ownInspiration || brand?.references?.length ? 'image right after the reference photos' : 'last attached image (after any reference photos'}${ownInspiration || brand?.references?.length ? ' (' : ', '}not counted in photoIndex) is the client's logo. It is placed on the creative as is. Use its colours and character as a strong cue for the palette, typeface and button style.`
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

${quickNote(c)}${brand ? `${brandSystemText(brand)}

` : ''}<formats>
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
${designLanguage(brand ? (brand.style ?? 'editorial') : 'auto')}
${SVG_RULES}
${compositionRules(c, photoCount)}
${ownInspiration ? OWN_INSPIRATION : inspirationText(inspiration, photoCount)}Also choose a fallback template layout (layout), used only for a shape no design covers.
Name that illustration in backgroundName (2 or 3 words).
${brand?.background === 'flat' && brand.style !== 'vibrant' ? 'altBackgrounds: an empty array (the brand uses flat colour).' : `altBackgrounds: two more backgrounds, each a different idea from the main illustration and from each other (for example a repeating pattern of one motif from the brief, a big cropped close-up of one object, or an abstract texture taken from the photo or the culture), with a 2 or 3 word name. Same rules as the illustration, but each under 3000 characters and calmer, so copy reads well on top.`}
Also choose a fallback backdrop pattern, used only if no background can be shown: "glow", "mesh", "grid", "stripes", "dots", "waves" or "burst".
Choose the typeface that fits the brand voice: ${TYPEFACE_TEXT}.
Decide whether the image needs a button at all (ctaStyle). A social post is not a web page: nothing on it can be clicked, and the call to action usually belongs in the caption. Default to "none" (no button; the design is cleaner). Use a button only when it carries something worth seeing on the image, such as a promo code, a date or a clear "order now" for a launch, and then pick the style that fits: "pill" (rounded, soft and friendly), "block" (square corners, uppercase, confident and modern), "outline" (thin border, quiet and premium), "underline" (text link with a thick accent underline, editorial and understated), "ticket" (a coupon with notched edges, for promo codes, discounts and sales), "brutal" (hard border with a solid offset shadow, loud and playful, youth and streetwear) or "arrow" (uppercase text with a long arrow line, minimal and architectural).
Design the business name (brandStyle), used when there is no logo: just the name, styled like a real wordmark for this brand. Choose font ("headline" for a characterful wordmark, "body" for a clean modern one), weight, upper (uppercase), spacing ("wide" with uppercase reads premium or technical), color ("ink" or "accent") and frame ("none" for just the name, or "underline", "bar", "boxed", "monogram" only when it suits the brand). Place and size it in each composition (brand.size).
Palette: ${brand
    ? 'use the brand kit colours exactly, as described in <brand_system>.'
    : c.brandColors
    ? 'build it from the brand colours above, adjusting shades only as needed so it works with the chosen photo and stays readable.'
    : c.logo
      ? 'there are no fixed brand colours, so take the accent from the logo and the rest from the photos (if any) and the mood of the offer, season and audience.'
      : photoCount
      ? 'there are no fixed brand colours, so take it from the photos (pick bg and accent from tones actually in the hero photo) and the mood of the offer, season and audience.'
      : 'there are no fixed brand colours, so choose one that fits the business, offer, season, culture and audience. Avoid defaulting to dark backgrounds with orange.'}
Every visual choice (palette, layout, illustration, typeface, button, brand mark) should follow from the ${brand ? 'brand kit and the ' : ''}client context, not from a default.
Write all copy in ${c.language}.`
}

const TYPEFACE_TEXT = '"grotesk" (chunky modern grotesque, great in lowercase, friendly and current), "heavy" (compact black sans, loud and confident), "display" (warm high-contrast display serif, premium and food or lifestyle), "modern" (wide geometric), "editorial" (magazine serif), "friendly" (soft rounded), "classic" (elegant serif) or "condensed" (tall and loud)'

export const BRAND_SYSTEM_PROMPT = `You are VisionForge's brand designer. From a client's context, photos and logo you define a small, distinctive brand system for their social media posts, so every post looks like part of one designed series by a good independent studio: restrained, confident, editorial, never generic or AI-looking.`

/** Prompt for proposing a brand kit. */
export function buildBrandPrompt(c: Partial<ClientContext>, photoCount: number, hasLogo: boolean): string {
  const media = [
    photoCount ? `${photoCount} photo(s) of their products or place are attached.` : 'No photos were given.',
    hasLogo ? 'The last attached image is their logo: take the colours and character from it.' : 'No logo was given.',
  ].join(' ')
  return `${media}

<client_context>
Business name: ${or(c.business ?? '')}
Industry: ${or(c.industry ?? '')}
What they do: ${or(c.about ?? '')}
Offer or topic right now: ${or(c.offer ?? '')}
Brand voice: ${or((c.voice ?? []).join(', '))}
Brand keywords: ${or(c.keywords ?? '', '(none)')}
Audience: ${or(c.audience ?? '')}
Brief: ${or(c.brief ?? '')}
Avoid: ${or(c.avoid ?? '', '(nothing specified)')}
</client_context>

Propose 3 clearly different directions for their brand system (for example one warm and editorial, one vibrant and decorated, one quiet and premium, but choose what fits this client). Each direction defines:
- name: 2 or 3 words.
- concept: the idea the brand stands for and the world its posts live in.
- contentWants: what their posts should show and say, as recurring themes or series (products, moments, people, offers), and what to avoid.
- palette: 4 colours. bg (main background, usually a calm light or deep colour taken from the logo or the products), alt (a second background for variety across the series, often a deep brand colour), ink (text, readable on bg), accent (one strong colour for buttons and tags). Flat, confident colours that suit the products in the photos. Avoid default dark backgrounds with orange or neon.
- typeface for headlines: ${TYPEFACE_TEXT}.
- headlineCase: "lower" (relaxed and modern), "sentence", "upper" (loud) or "title".
- ctaStyle: "auto" (recommended: decide per post, usually no button on the image), "none", "pill", "block", "outline", "underline", "ticket", "brutal" or "arrow".
- brandStyle: how the business name is set as a wordmark when there is no logo (font "headline" or "body", weight, upper, spacing, color "ink" or "accent", frame "none" unless a device clearly suits it).
- style: "editorial" (flat, restrained, premium) or "vibrant" (gradient background, decorative props, big bold poster; great for drinks, food, beauty, events, personal brands, launches and promos). Make at least one direction vibrant when the products suit it.
- background: "flat" (solid colour fields; best for product-led brands and most clients) or "illustrated" (a calm drawn background each post).
- designNotes: their brand guidelines in 3 to 6 short lines: photography (how products and people are shown), layout (where the headline and product usually sit), details (tags, rules, logo placement), and what never to do.
- rationale: one sentence.
Make every direction usable: text readable on both backgrounds, and two backgrounds that are clearly different.`
}

/** A short request with few details: Claude fills the gaps from the request, brand kit and photos. */
function quickNote(c: ClientContext): string {
  const missing = [!c.offer.trim() && 'offer', !c.audience.trim() && 'audience', !c.goal.trim() && 'goal', !c.cta.trim() && 'call to action'].filter(Boolean)
  if (!missing.length) return ''
  return `<request>
The client gave a short request rather than a full brief: "${c.brief.trim() || '(none; make a good post for this brand)'}".
Work out the missing ${missing.join(', ')} yourself from that request, the brand kit, the business and the photos, the way a good agency would from a one-line client message. For example "launch this product" means a launch post for the product in the photos, and "promote our cleaning service" means a service post led by the people, place or result. Name or describe products and services only from what the request, context or photos show; never invent prices, dates or claims.
</request>

`
}

/** The look the client picked in the gallery. */
function inspirationText(key: string | null, photoCount: number): string {
  const i = inspirationByKey(key)
  if (!i) {
    const looks = INSPIRATIONS.map(l => `"${l.name}" (${l.blueprint.bestFor.join(', ')}; ${l.blurb.toLowerCase()})`).join(', ')
    return `No look was picked from the inspiration gallery, so choose for yourself. The gallery looks are: ${looks}. Base the first design on the one that best fits the request and the photo count (${photoCount}), and name it after the look.
`
  }
  const b = i.blueprint
  const short = i.needs.photos > photoCount
    ? ` It works best with ${i.needs.photos} photo${i.needs.photos > 1 ? 's' : ''} and only ${photoCount} ${photoCount === 1 ? 'was' : 'were'} given: adapt it (for example fewer frames, an inset crop of the same photo, or panels and big type in place of missing photos) without leaving empty holes.`
    : ''
  return `The client picked this look from the inspiration gallery: "${i.name}". ${i.hint}${short}
<look_blueprint>
Style: ${b.style}. Best for: ${b.bestFor.join(', ')}.
Layers, back to front: ${b.layers.join(' > ')}.
Tilt: ${b.tilt[0] === b.tilt[1] ? 'none, keep everything straight' : `${b.tilt[0]} to ${b.tilt[1]} degrees`}. Motifs: ${b.motifs.join(', ')}.
Tall canvas: ${b.tall}. Wide canvas: ${b.wide}.
</look_blueprint>
Make the first design follow this look closely (layer order, type treatment, photo treatment, decoration), and the other two variations of the same look. Recreate its energy and hierarchy, not literal text. Colours, fonts and rules still come from the brand kit and the context; the content comes from the request.
`
}

const OWN_INSPIRATION = `The client picked their own inspiration design for this post: it is the last attached image, just before this text.
First work out its central idea in one sentence for yourself: the one move that makes it work (for example "the head is sliced open and the answer line sits in the gap", "a huge word runs behind the subject", "a colour column beside a photo grid"). Then carry that idea over with this client's own words and photos: that is what the client wants, more than any decoration.
Make the first design follow it closely: its layout and grid, the subject's scale and position (match how much of the canvas the subject fills), layer order, type treatment and scale (for example a bold sans headline answered by a serif second line), photo treatment (cutout, white outline, black and white, frames, tilt) and decoration. The other two designs are variations of the same idea.
- A sliced subject: give the hero photo "slice": {"at": the canvas height (0 to 1) where the cut lands, through the subject (for a person, across the forehead, about a quarter of the way down the head), "gap": how far the top part lifts, as a fraction of the canvas height (0.1 to 0.2), "tilt": degrees for the lifted part (-8 to 8)}. The gap then runs from at - gap to at, and the lifted top part sits just above it. It needs the photo as a cutout. Put the line that answers the headline (usually the subline, set large) inside the gap, and keep the headline clear above the lifted part. Size the box so the subject fills the lower part of the canvas, bleeding off the bottom.
- Use a cutout photo as a free-standing cutout ("outline": true for a white sticker edge) when the inspiration shows a cut-out subject. If it shows a framed photo instead, use a crop on the hero to show the full photo.
- Decorations (accents, arrows, rules) must point at or frame something and never cross a word; anything cut by an edge must clearly bleed on purpose.
Recreate the idea with this client's content: never copy its text, logos, products or people. Colours and fonts still come from the brand kit and the context. If brand kit style references are attached too, this pick leads for layout; use those only for mood.
`
