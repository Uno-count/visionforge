export interface SocialSize {
  key: string
  name: string
  ratio: string
  width: number
  height: number
  platform: string
}

export const SOCIAL_SIZES: SocialSize[] = [
  { key: 'ig-square', name: 'Instagram post', ratio: '1:1', width: 1080, height: 1080, platform: 'Instagram feed' },
  { key: 'ig-portrait', name: 'Instagram portrait', ratio: '4:5', width: 1080, height: 1350, platform: 'Instagram feed' },
  { key: 'story', name: 'Story / Reel', ratio: '9:16', width: 1080, height: 1920, platform: 'Instagram and Facebook Stories' },
  { key: 'facebook', name: 'Facebook post', ratio: '4:5', width: 1080, height: 1350, platform: 'Facebook feed' },
  { key: 'facebook-link', name: 'Facebook link', ratio: '1.91:1', width: 1200, height: 630, platform: 'Facebook link preview' },
  { key: 'x', name: 'X post', ratio: '16:9', width: 1600, height: 900, platform: 'X (Twitter)' },
  { key: 'linkedin', name: 'LinkedIn post', ratio: '1.91:1', width: 1200, height: 627, platform: 'LinkedIn feed' },
  { key: 'tiktok', name: 'TikTok cover', ratio: '9:16', width: 1080, height: 1920, platform: 'TikTok' },
  { key: 'youtube', name: 'YouTube thumbnail', ratio: '16:9', width: 1280, height: 720, platform: 'YouTube' },
  { key: 'pinterest', name: 'Pinterest pin', ratio: '2:3', width: 1000, height: 1500, platform: 'Pinterest' },
]

export const SIZE_KEYS = SOCIAL_SIZES.map(s => s.key) as [string, ...string[]]

export function sizeByKey(key: string): SocialSize {
  return SOCIAL_SIZES.find(s => s.key === key) ?? SOCIAL_SIZES[0]!
}

export const VOICES = ['Bold', 'Warm', 'Playful', 'Premium', 'Minimal', 'Technical', 'Friendly', 'Witty', 'Calm'] as const
export const GOALS = ['Awareness', 'Product launch', 'Promotion', 'Engagement', 'Event', 'Hiring', 'Education'] as const
export const LANGUAGES = ['English', 'Filipino', 'Taglish', 'Spanish', 'French', 'German', 'Portuguese', 'Japanese', 'Arabic'] as const
export const LAYOUTS = [
  { key: 'overlay', name: 'Overlay' },
  { key: 'split', name: 'Split' },
  { key: 'frame', name: 'Frame' },
  { key: 'poster', name: 'Poster' },
] as const

/** Creative angles: the idea a creative is built around. "auto" lets Claude choose. */
export const ANGLES = [
  { key: 'auto', name: 'Surprise me', hint: 'Pick the angle that fits best, and a different one from earlier versions.' },
  { key: 'benefit', name: 'Benefit first', hint: 'Lead with the single biggest benefit for this audience.' },
  { key: 'story', name: 'Behind the scenes', hint: 'Show the people, craft or process behind the offer.' },
  { key: 'sensory', name: 'Sensory', hint: 'Make the reader taste, feel, hear or smell it.' },
  { key: 'curiosity', name: 'Curiosity hook', hint: 'Open with a question or a surprising line that makes people stop.' },
  { key: 'problem', name: 'Problem and fix', hint: 'Name a small, real frustration the audience has, then the offer as the fix.' },
  { key: 'moment', name: 'Seasonal moment', hint: 'Tie it to the current season, holiday or cultural moment for this audience.' },
  { key: 'community', name: 'Local and community', hint: 'Lean on local pride, belonging and the people who come back.' },
  { key: 'playful', name: 'Playful', hint: 'Use wit or wordplay, still in the brand voice.' },
  { key: 'urgency', name: 'Limited time', hint: 'Create urgency, but only with dates or limits that are in the context.' },
  { key: 'bold', name: 'Bold statement', hint: 'A confident, almost manifesto-like one-liner.' },
] as const
export type AngleKey = (typeof ANGLES)[number]['key']

/** Backgrounds drawn when there's no photo (and behind the poster layout). */
export const BACKDROPS = [
  { key: 'glow', name: 'Glow' },
  { key: 'mesh', name: 'Mesh' },
  { key: 'grid', name: 'Grid' },
  { key: 'stripes', name: 'Stripes' },
  { key: 'dots', name: 'Halftone' },
  { key: 'waves', name: 'Waves' },
  { key: 'burst', name: 'Burst' },
] as const
export type BackdropKey = (typeof BACKDROPS)[number]['key']

/** Button styles Claude picks from (see the prompt for when each fits). */
export const CTA_STYLES = [
  { key: 'none', name: 'No button' },
  { key: 'pill', name: 'Pill' },
  { key: 'block', name: 'Block' },
  { key: 'outline', name: 'Outline' },
  { key: 'underline', name: 'Underline' },
  { key: 'ticket', name: 'Coupon' },
  { key: 'brutal', name: 'Bold shadow' },
  { key: 'arrow', name: 'Arrow' },
] as const


/** Groups canvas sizes into the three shapes Claude composes for. */
export function aspectOf(width: number, height: number): 'square' | 'tall' | 'wide' {
  const r = width / height
  return r >= 1.25 ? 'wide' : r <= 0.7 ? 'tall' : 'square'
}

/** The business-name style fields, for the studio's selects. */
export const NAME_FIELDS = [
  { key: 'font', label: 'Font', options: [{ value: 'headline', name: 'Headline' }, { value: 'body', name: 'Clean sans' }] },
  { key: 'weight', label: 'Weight', options: [{ value: 'bold', name: 'Bold' }, { value: 'regular', name: 'Regular' }] },
  { key: 'upper', label: 'Case', options: [{ value: false, name: 'As typed' }, { value: true, name: 'Uppercase' }] },
  { key: 'spacing', label: 'Spacing', options: [{ value: 'tight', name: 'Tight' }, { value: 'normal', name: 'Normal' }, { value: 'wide', name: 'Wide' }] },
  { key: 'color', label: 'Colour', options: [{ value: 'ink', name: 'Text' }, { value: 'accent', name: 'Accent' }] },
  { key: 'frame', label: 'Frame', options: [{ value: 'none', name: 'None' }, { value: 'underline', name: 'Underline' }, { value: 'bar', name: 'Bar' }, { value: 'boxed', name: 'Box' }, { value: 'monogram', name: 'Monogram' }] },
] as const

export const TYPEFACE_OPTIONS = [
  { key: 'grotesk', name: 'Grotesque (Bricolage)' },
  { key: 'heavy', name: 'Heavy sans (Archivo Black)' },
  { key: 'display', name: 'Display serif (DM Serif)' },
  { key: 'modern', name: 'Wide geometric (Unbounded)' },
  { key: 'editorial', name: 'Editorial serif (Fraunces)' },
  { key: 'friendly', name: 'Rounded (Fredoka)' },
  { key: 'classic', name: 'Classic serif (Playfair)' },
  { key: 'condensed', name: 'Condensed (Anton)' },
] as const

export const HEADLINE_CASES = [
  { key: 'lower', name: 'lowercase' },
  { key: 'sentence', name: 'Sentence case' },
  { key: 'upper', name: 'UPPERCASE' },
  { key: 'title', name: 'Title Case' },
] as const
