/**
 * Claude API list prices in US dollars per million tokens.
 * Source: https://platform.claude.com/docs/en/about-claude/pricing (checked 2026-12).
 * Update this table when prices change. Every usage record stores the prices it was
 * costed with, so old records can be re-priced later.
 */
export interface ModelPrice {
  inputPerM: number
  outputPerM: number
  /** Reading a cached prompt prefix. */
  cacheReadPerM: number
  /** Writing a prompt prefix to the 5-minute cache (1.25x input). */
  cacheWritePerM: number
}

const price = (input: number, output: number, cacheRead: number): ModelPrice => ({
  inputPerM: input,
  outputPerM: output,
  cacheReadPerM: cacheRead,
  cacheWritePerM: input * 1.25,
})

export const MODEL_PRICES: Record<string, ModelPrice> = {
  'claude-fable-5-2': price(8, 40, 0.2),
  'claude-opus-5-5': price(4, 20, 0.2),
  'claude-opus-5': price(5, 25, 0.5),
  'claude-opus-4-8': price(5, 25, 0.5),
  'claude-sonnet-5-5': price(2, 10, 0.1),
  'claude-sonnet-5': price(2, 10, 0.2),
  'claude-haiku-5-5': price(0.1, 0.5, 0.01),
}

export function priceFor(model: string): ModelPrice | null {
  return MODEL_PRICES[model] ?? null
}

/** Tokens one model used in one request. */
export interface TokenCounts {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
}

/** One model's share of a request: tokens, the prices applied, and the cost. */
export interface ModelUsage extends TokenCounts {
  model: string
  /** Set when this model answered after another declined (server-side fallback). */
  fallback: boolean
  /** Null when no price is known for the model; then it is left out of the total. */
  prices: ModelPrice | null
  costUsd: number | null
}

/** What one generation used and cost. */
export interface GenerationUsage {
  version: 1
  /** ISO time the generation finished. */
  at: string
  durationMs: number
  photos: number
  formats: number
  models: ModelUsage[]
  totals: TokenCounts & { costUsd: number }
  /** Something was used whose price is unknown, so `totals.costUsd` is a lower bound. */
  incomplete: boolean
}

export function costOf(t: TokenCounts, p: ModelPrice): number {
  return (
    t.inputTokens * p.inputPerM
    + t.outputTokens * p.outputPerM
    + t.cacheReadTokens * p.cacheReadPerM
    + t.cacheWriteTokens * p.cacheWritePerM
  ) / 1e6
}

export function modelUsage(model: string, t: TokenCounts, fallback = false): ModelUsage {
  const prices = priceFor(model)
  return { model, fallback, ...t, prices, costUsd: prices ? costOf(t, prices) : null }
}

export function summarize(models: ModelUsage[], extra: { durationMs: number, photos: number, formats: number }): GenerationUsage {
  const sum = (k: keyof TokenCounts) => models.reduce((n, m) => n + m[k], 0)
  return {
    version: 1,
    at: new Date().toISOString(),
    ...extra,
    models,
    totals: {
      inputTokens: sum('inputTokens'),
      outputTokens: sum('outputTokens'),
      cacheReadTokens: sum('cacheReadTokens'),
      cacheWriteTokens: sum('cacheWriteTokens'),
      costUsd: models.reduce((n, m) => n + (m.costUsd ?? 0), 0),
    },
    incomplete: models.some(m => m.costUsd === null),
  }
}

/** `$0.0123` below a dollar, `$1.23` from a dollar up. */
export function formatUsd(n: number): string {
  return `$${n < 1 ? n.toFixed(4) : n.toFixed(2)}`
}
