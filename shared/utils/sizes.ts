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
  { key: 'facebook', name: 'Facebook post', ratio: '1.91:1', width: 1200, height: 630, platform: 'Facebook feed' },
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
