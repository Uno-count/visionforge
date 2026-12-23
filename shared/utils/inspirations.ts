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
  /** The layout blueprint sent to Claude when this look is picked. */
  blueprint: {
    style: 'editorial' | 'vibrant' | 'either'
    bestFor: ('product' | 'service' | 'no-photo')[]
    /** Layers from the back to the front. */
    layers: string[]
    /** Tilt range for the subject or frames, in degrees. */
    tilt: [number, number]
    motifs: string[]
    /** How it adapts on tall (9:16) and wide (1.91:1) canvases. */
    tall: string
    wide: string
  }
}

export const INSPIRATIONS: Inspiration[] = [
  {
    key: 'product-hero',
    name: 'Product hero',
    blurb: 'One big product, bold type, small spec pills',
    needs: { photos: 1, cutout: true },
    fit: 'product',
    hint: 'Product hero + specs: the subject (cutout if available) at 55 to 75% of the height, standing at the bottom or bleeding off it; a bold headline at the top; 1 to 3 small spec pills taken only from the brief; a small wordmark. Flat background, lots of calm space.',
    blueprint: { style: 'either', bestFor: ['product'], layers: ['flat background', 'one soft panel', 'cutout hero', 'spec pills', 'headline', 'wordmark'], tilt: [0, 0], motifs: ['spec pills'], tall: 'headline at the top, hero bleeding off the bottom, pills beside the hero', wide: 'headline and pills on the left, hero on the right' },
  },
  {
    key: 'diagonal-echo',
    name: 'Diagonal echo',
    blurb: 'Diagonal colour blocks, the headline echoed behind a tilted product',
    needs: { photos: 1, cutout: true },
    fit: 'product',
    hint: 'Diagonal split + echo type: 2 or 3 diagonal colour blocks (panels with "points") cutting across the background in the kit colours; the key word of the headline repeated in 3 to 5 oversized condensed rows behind the product (echo, layer "behind", style "alternate" so filled and outlined rows alternate); the product cutout at about 70% of the height, tilted 3 to 5 degrees, standing in front with its soft shadow; a few small accents (crop marks at the corners, a crosshair, 2 or 3 tiny motifs from the offer such as droplets or sparkles); the headline short and crisp; a small pill only if it carries something useful; the wordmark inside the margin.',
    blueprint: { style: 'vibrant', bestFor: ['product'], layers: ['diagonal colour blocks', 'echo type rows (behind)', 'tilted cutout with soft shadow', 'small accents', 'headline', 'pill (only if useful)', 'wordmark'], tilt: [-5, 5], motifs: ['diagonal blocks', 'echo type', 'crop marks', 'crosshair', 'tiny offer motifs'], tall: '4 to 5 echo rows stacked behind the product, copy kept out of the top and bottom 12%', wide: 'headline and pill on the left, tilted product on the right, echo rows behind it' },
  },
  {
    key: 'type-behind',
    name: 'Type behind',
    blurb: 'A huge word running behind the subject',
    needs: { photos: 1, cutout: true },
    fit: 'both',
    hint: 'Dynamic typography: one huge word from the headline (bigWords, layer "behind", size 0.3 to 0.5) across the middle, bleeding off both edges, with the cutout subject standing in front of it; a short script accent word in front (bigWords, font "script"); the headline small at the top; one arrow or pill.',
    blueprint: { style: 'either', bestFor: ['product', 'service'], layers: ['background', 'huge word (behind)', 'cutout hero', 'script word (front)', 'arrow', 'headline', 'wordmark'], tilt: [-4, 4], motifs: ['huge word', 'script accent', 'hand-drawn arrow'], tall: 'the huge word stacked on two lines behind the subject', wide: 'the huge word runs across, subject right of centre, headline left' },
  },
  {
    key: 'polaroid-recap',
    name: 'Polaroid recap',
    blurb: 'Tilted polaroids over big type',
    needs: { photos: 3 },
    fit: 'both',
    hint: 'Polaroid recap: 3 to 4 photos as tilted polaroids (rotate -8 to 8, overlapping) in the lower two-thirds, over one huge word at the top (bigWords, layer "behind"); a small headline; a hand-drawn arrow with a tiny note. Great for events, launches and behind the scenes.',
    blueprint: { style: 'vibrant', bestFor: ['product', 'service'], layers: ['background', 'huge word (behind)', 'polaroids', 'arrow and note', 'headline', 'wordmark'], tilt: [-8, 8], motifs: ['polaroid frames', 'arrow with a tiny note'], tall: 'polaroids stacked down the middle, word at the top', wide: 'polaroids in a row on the right, word and headline left' },
  },
  {
    key: 'menu-grid',
    name: 'Split grid',
    blurb: 'A colour column beside a tidy photo grid',
    needs: { photos: 2 },
    fit: 'both',
    hint: 'Split-frame grid: a flat accent or ink colour column (a panel, about 40% of the width) holding the headline, a short list in the subline and the wordmark; beside it 2 to 4 photos in a tight grid of rect crops with thin gaps. Clean and organised, like a menu or a services list.',
    blueprint: { style: 'editorial', bestFor: ['product', 'service'], layers: ['background', 'colour column', 'photo grid', 'headline and list', 'wordmark'], tilt: [0, 0], motifs: ['thin gaps', 'thin rules'], tall: 'colour band on top holding the copy, photo grid below', wide: 'colour column on the left, grid on the right' },
  },
  {
    key: 'mono-grid',
    name: 'Mono editorial',
    blurb: 'Black-and-white photos, thin lines, one accent',
    needs: { photos: 2 },
    fit: 'both',
    hint: 'Monochrome editorial grid: black-and-white photos ("mono": true) arranged in a grid with thin rule panels between them; one crisp wordmark or headline; a single accent colour used for one small panel, word or pill. Calm, premium, people-led.',
    blueprint: { style: 'editorial', bestFor: ['service', 'product'], layers: ['background', 'mono photo grid', 'thin rules', 'accent panel or pill', 'headline', 'wordmark'], tilt: [0, 0], motifs: ['black-and-white photos', 'thin rules', 'one accent'], tall: 'grid fills the lower two-thirds, copy above', wide: 'copy on the left third, grid on the right' },
  },
  {
    key: 'editorial-value',
    name: 'Big keyword',
    blurb: 'One dominant word, lots of space, no photo needed',
    needs: { photos: 0 },
    fit: 'service',
    hint: 'Editorial value: a calm flat background, one dominant keyword or broken two-line headline set very large (a bigWord or the headline itself), a short explanatory subline, a simple anchor shape or thin rules, generous space, a small wordmark. Works without photos; a small photo is optional.',
    blueprint: { style: 'editorial', bestFor: ['service', 'no-photo'], layers: ['flat background', 'dominant keyword', 'thin rule', 'headline', 'subline', 'wordmark'], tilt: [0, 0], motifs: ['one keyword', 'thin rules', 'lots of space'], tall: 'keyword broken onto two or three lines in the middle', wide: 'keyword left, short explanation right' },
  },
  {
    key: 'vibrant-poster',
    name: 'Vibrant poster',
    blurb: 'Gradient, props at the edges, bold headline',
    needs: { photos: 1, cutout: true },
    fit: 'product',
    hint: 'Vibrant poster: a soft two-tone gradient background with large props from the offer\'s world entering from the edges and a few tiny doodles (in backgroundSvg); the hero very big at the bottom, bleeding off; a big bold light headline at the top; one corner colour blob holding the wordmark or an offer sticker.',
    blueprint: { style: 'vibrant', bestFor: ['product'], layers: ['gradient with props at the edges', 'cutout hero', 'corner blob', 'headline', 'wordmark or sticker'], tilt: [-6, 6], motifs: ['props from the offer', 'tiny doodles', 'corner blob'], tall: 'headline at the top, hero huge and bleeding off the bottom', wide: 'headline left, hero right, props on both edges' },
  },
  {
    key: 'sticker-cutout',
    name: 'Sticker cutout',
    blurb: 'Outlined cutout with arrows and notes',
    needs: { photos: 1, cutout: true },
    fit: 'service',
    hint: 'Sticker cutout: the subject (often a person) as a cutout with a white sticker outline ("outline": true), standing at the bottom centre; a script greeting or name above (bigWords, font "script"); 2 to 3 hand-drawn arrows pointing at the subject with tiny notes taken from the brief; textured flat background. Great for personal brands, teams and services.',
    blueprint: { style: 'vibrant', bestFor: ['service', 'product'], layers: ['textured background', 'outlined cutout', 'arrows with notes', 'script greeting', 'headline', 'wordmark'], tilt: [-3, 3], motifs: ['white sticker outline', 'hand-drawn arrows', 'script greeting'], tall: 'greeting at the top, subject bottom centre, arrows on both sides', wide: 'subject right, greeting and arrows left' },
  },
]

export const inspirationByKey = (key: string | null | undefined) => INSPIRATIONS.find(i => i.key === key) ?? null
