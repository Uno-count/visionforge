/**
 * The studio's inspiration gallery: original poster looks (from the social-poster-designer types)
 * that steer a generation. The server reads the hint by key, so the prompt never takes free text here.
 */
export interface Inspiration {
  key: string
  name: string
  /** One line for the gallery card. */
  blurb: string
  /** What works best: photos needed, and whether a cutout helps. */
  needs: { photos: number, cutout?: boolean }
  /** For whom. */
  fit: 'product' | 'service' | 'both'
  /** How Claude should build it. */
  hint: string
}

export const INSPIRATIONS: Inspiration[] = [
  {
    key: 'product-hero',
    name: 'Product hero',
    blurb: 'One big product, bold type, small spec pills',
    needs: { photos: 1, cutout: true },
    fit: 'product',
    hint: 'Product hero + specs: the subject (cutout if available) at 55 to 75% of the height, standing at the bottom or bleeding off it; a bold headline at the top; 1 to 3 small spec pills taken only from the brief; a small wordmark. Flat background, lots of calm space.',
  },
  {
    key: 'type-behind',
    name: 'Type behind',
    blurb: 'A huge word running behind the subject',
    needs: { photos: 1, cutout: true },
    fit: 'both',
    hint: 'Dynamic typography: one huge word from the headline (bigWords, layer "behind", size 0.3 to 0.5) across the middle, bleeding off both edges, with the cutout subject standing in front of it; a short script accent word in front (bigWords, font "script"); the headline small at the top; one arrow or pill.',
  },
  {
    key: 'polaroid-recap',
    name: 'Polaroid recap',
    blurb: 'Tilted polaroids over big type',
    needs: { photos: 3 },
    fit: 'both',
    hint: 'Polaroid recap: 3 to 4 photos as tilted polaroids (rotate -8 to 8, overlapping) in the lower two-thirds, over one huge word at the top (bigWords, layer "behind"); a small headline; a hand-drawn arrow with a tiny note. Great for events, launches and behind the scenes.',
  },
  {
    key: 'menu-grid',
    name: 'Split grid',
    blurb: 'A colour column beside a tidy photo grid',
    needs: { photos: 2 },
    fit: 'both',
    hint: 'Split-frame grid: a flat accent or ink colour column (a panel, about 40% of the width) holding the headline, a short list in the subline and the wordmark; beside it 2 to 4 photos in a tight grid of rect crops with thin gaps. Clean and organised, like a menu or a services list.',
  },
  {
    key: 'mono-grid',
    name: 'Mono editorial',
    blurb: 'Black-and-white photos, thin lines, one accent',
    needs: { photos: 2 },
    fit: 'both',
    hint: 'Monochrome editorial grid: black-and-white photos ("mono": true) arranged in a grid with thin rule panels between them; one crisp wordmark or headline; a single accent colour used for one small panel, word or pill. Calm, premium, people-led.',
  },
  {
    key: 'editorial-value',
    name: 'Big keyword',
    blurb: 'One dominant word, lots of space, no photo needed',
    needs: { photos: 0 },
    fit: 'service',
    hint: 'Editorial value: a calm flat background, one dominant keyword or broken two-line headline set very large (a bigWord or the headline itself), a short explanatory subline, a simple anchor shape or thin rules, generous space, a small wordmark. Works without photos; a small photo is optional.',
  },
  {
    key: 'vibrant-poster',
    name: 'Vibrant poster',
    blurb: 'Gradient, props at the edges, bold headline',
    needs: { photos: 1, cutout: true },
    fit: 'product',
    hint: 'Vibrant poster: a soft two-tone gradient background with large props from the offer\'s world entering from the edges and a few tiny doodles (in backgroundSvg); the hero very big at the bottom, bleeding off; a big bold light headline at the top; one corner colour blob holding the wordmark or an offer sticker.',
  },
  {
    key: 'sticker-cutout',
    name: 'Sticker cutout',
    blurb: 'Outlined cutout with arrows and notes',
    needs: { photos: 1, cutout: true },
    fit: 'service',
    hint: 'Sticker cutout: the subject (often a person) as a cutout with a white sticker outline ("outline": true), standing at the bottom centre; a script greeting or name above (bigWords, font "script"); 2 to 3 hand-drawn arrows pointing at the subject with tiny notes taken from the brief; textured flat background. Great for personal brands, teams and services.',
  },
]

export const inspirationByKey = (key: string | null | undefined) => INSPIRATIONS.find(i => i.key === key) ?? null
