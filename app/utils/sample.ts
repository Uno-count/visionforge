import type { ClientContext, Creative } from '#shared/types/creative'

/** A made-up client so the studio opens mid-use. */
export const SAMPLE_CONTEXT: ClientContext = {
  business: 'Ember & Oak Coffee',
  industry: 'Specialty coffee roaster and café',
  about: 'Small-batch roaster with one café. Beans sourced directly from farms, roasted every Tuesday, sold in-store and online.',
  offer: 'Launch of our holiday blend "Midnight Ember": dark chocolate and orange peel notes. Available this week in-store and online.',
  voice: ['Warm', 'Premium'],
  brandColors: true,
  colors: { base: '#1b1410', text: '#f4ede4', accent: '#ff6a1f' },
  keywords: 'handcrafted, cozy, honest, slow mornings',
  audience: 'Young professionals 22 to 35 who work from cafés and care where their coffee comes from.',
  goal: 'Product launch',
  brief: 'Announce the holiday blend. Cozy and warm, premium but not stuffy. Make people want a cup tonight.',
  cta: 'Order online',
  language: 'English',
  avoid: 'Discount-store feel, stock-photo clichés, the word "elevate"',
  sizes: ['ig-square', 'story', 'linkedin'],
  logo: '',
}

export const EMPTY_CONTEXT: ClientContext = {
  business: '', industry: '', about: '', offer: '', voice: [],
  brandColors: false,
  colors: { base: '#141416', text: '#f2efe9', accent: '#ff5a1f' },
  keywords: '', audience: '', goal: '', brief: '', cta: '', language: 'English', avoid: '',
  sizes: ['ig-square'],
  logo: '',
}

export const SAMPLE_CREATIVE: Creative = {
  headline: 'Midnight Ember is here',
  subline: 'Dark chocolate, orange peel and a slow, warm finish. Our holiday blend, roasted in small batches.',
  cta: 'Order online',
  description: 'Midnight Ember is our holiday blend, built for long evenings and slow mornings. Expect dark chocolate up front, a bright lift of orange peel, and a finish that lingers like the last ember in the fireplace. Like everything we roast, it comes straight from the farms we work with and is roasted in small batches every Tuesday. Pick up a bag at the café or order online this week.',
  captions: [
    { format: 'ig-square', caption: 'Meet Midnight Ember, our holiday blend.\n\nDark chocolate. Orange peel. A finish that stays with you.\nRoasted in small batches, just for the season.\n\nIn the café and online now.' },
    { format: 'story', caption: 'New holiday blend just dropped. Tap to order.' },
    { format: 'linkedin', caption: 'Every year we roast one coffee for the season. This year it is Midnight Ember: dark chocolate and orange peel notes, sourced directly from the farms we partner with and roasted in small batches. Available in-store and online this week.' },
  ],
  hashtags: ['#MidnightEmber', '#HolidayBlend', '#SpecialtyCoffee', '#SmallBatchRoast', '#DirectTrade', '#CoffeeLovers', '#SlowMornings'],
  altText: 'Warm abstract artwork in deep brown and ember orange with the headline "Midnight Ember is here" and an Order online button.',
  imagePrompt: 'Moody close-up of a ceramic cup of black coffee on a dark walnut table at night, steam catching warm tungsten light, a curl of orange peel and a square of dark chocolate beside it, shallow depth of field, 50mm lens, rich browns and ember-orange highlights, cozy premium café atmosphere, editorial food photography.',
  palette: { bg: '#1b1410', ink: '#f4ede4', accent: '#ff6a1f' },
  layout: 'frame',
  backdrop: 'glow',
  backgroundSvg: '',
  typeface: 'modern',
  ctaStyle: 'pill',
  brandMark: 'dot',
  photoIndex: null,
  trendNotes: '',
  rationale: 'Sample result: a warm, premium launch message built around the blend name, with the accent colour carrying the "ember" idea.',
}
