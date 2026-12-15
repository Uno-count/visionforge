import type { RenderInput } from './canvas'

/** Made-up brands for the landing page showcase. */
export interface Showcase extends RenderInput {
  width: number
  height: number
  label: string
}

export const SHOWCASE: Showcase[] = [
  {
    label: 'Story · 1080×1920',
    width: 1080,
    height: 1920,
    headline: 'Strength, one rep at a time',
    subline: 'Small-group coaching for people who hate crowded gyms.',
    cta: 'Book a trial',
    palette: { bg: '#0f1d17', ink: '#eef3ea', accent: '#c6f36b' },
    layout: 'poster',
    brand: 'Northside Lift',
    seed: 7,
  },
  {
    label: 'Instagram post · 1080×1080',
    width: 1080,
    height: 1080,
    headline: 'Midnight Ember is here',
    subline: 'Dark chocolate, orange peel and a slow, warm finish.',
    cta: 'Order online',
    palette: { bg: '#1b1410', ink: '#f4ede4', accent: '#ff6a1f' },
    layout: 'frame',
    brand: 'Ember & Oak Coffee',
    seed: 11,
  },
  {
    label: 'LinkedIn · 1200×627',
    width: 1200,
    height: 627,
    headline: 'Skin care, minus the guesswork',
    subline: 'Three steps, dermatologist-formulated, made for humid days.',
    cta: 'Find your routine',
    palette: { bg: '#f3e9e2', ink: '#2a1d1a', accent: '#d2553a' },
    layout: 'split',
    brand: 'Lumen Skin',
    seed: 23,
  },
]
