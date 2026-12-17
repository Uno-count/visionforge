/**
 * Prices, usage records and cost math, shared by the server and the studio.
 *
 * Prices are US dollars per million tokens. The built-in table follows
 * https://platform.claude.com/docs/en/about-claude/pricing (checked 2026-12).
 * Anthropic's Models API does not publish prices, so the server lets you override
 * any model's price at runtime (PUT /api/prices); every record says which source
 * its prices came from and keeps the prices it was costed with.
 */

export interface ModelPrice {
  inputPerM: number
  outputPerM: number
  /** Reading a cached prompt prefix. */
  cacheReadPerM: number
  /** Writing a prompt prefix to the 5-minute cache. */
  cacheWritePerM: number
}

/** `table`: the built-in list below. `settings`: an override saved on the server. */
export type PriceSource = 'table' | 'settings'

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

/** Claude's web search tool: $10 per 1,000 searches, plus the tokens of the results it reads. */
export const WEB_SEARCH_USD = 0.01

export interface ResolvedPrice { prices: ModelPrice, source: PriceSource }

/** Looks a model up in the overrides first, then the built-in table. */
export function resolvePrice(model: string, overrides: Record<string, ModelPrice> = {}): ResolvedPrice | null {
  if (overrides[model]) return { prices: overrides[model], source: 'settings' }
  if (MODEL_PRICES[model]) return { prices: MODEL_PRICES[model], source: 'table' }
  return null
}

/** Tokens one model used in one request. */
export interface TokenCounts {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
}

export const ZERO_TOKENS: TokenCounts = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }

/** One model's share of a request: tokens, the prices applied, and the cost. */
export interface ModelUsage extends TokenCounts {
  model: string
  /** This model answered after another declined (server-side fallback). */
  fallback: boolean
  /** Null when no price is known for the model; then it is left out of the total. */
  prices: ModelPrice | null
  priceSource: PriceSource | null
  costUsd: number | null
}

export function costOf(t: TokenCounts, p: ModelPrice): number {
  return (
    t.inputTokens * p.inputPerM
    + t.outputTokens * p.outputPerM
    + t.cacheReadTokens * p.cacheReadPerM
    + t.cacheWriteTokens * p.cacheWritePerM
  ) / 1e6
}

export function modelUsage(model: string, t: TokenCounts, resolved: ResolvedPrice | null, fallback = false): ModelUsage {
  return {
    model,
    fallback,
    ...t,
    prices: resolved?.prices ?? null,
    priceSource: resolved?.source ?? null,
    costUsd: resolved ? costOf(t, resolved.prices) : null,
  }
}

export function sumTokens(models: TokenCounts[]): TokenCounts {
  const sum = (k: keyof TokenCounts) => models.reduce((n, m) => n + m[k], 0)
  return {
    inputTokens: sum('inputTokens'),
    outputTokens: sum('outputTokens'),
    cacheReadTokens: sum('cacheReadTokens'),
    cacheWriteTokens: sum('cacheWriteTokens'),
  }
}

/** The cost predicted before a generation, from counted input tokens and assumed output. */
export interface Estimate {
  model: string
  /** Input tokens as Claude's token-counting endpoint counted them (photos included). */
  inputTokens: number
  /** Output tokens assumed: reply plus thinking, scaled by `calibration`. */
  outputTokens: number
  /** Multiplier learned from recent generations (actual / assumed output); 1 before enough history. */
  calibration: number
  /** Generations the calibration is based on. */
  calibrationSamples: number
  prices: ModelPrice | null
  priceSource: PriceSource | null
  /** Assumed live web research, when the request turns it on (searches plus the result tokens Claude reads). */
  webSearch: { searches: number, extraInputTokens: number, costUsd: number } | null
  /** Null when the model has no known price. */
  costUsd: number | null
}

/** Bump when a field changes meaning. Version 1 records were kept in the browser only. */
export const USAGE_VERSION = 2

/**
 * `ok`: a creative came back. `refused`: Claude declined (billed). `incomplete`: the reply was
 * cut off or unreadable (billed). `failed`: no reply at all, e.g. network or auth error (not billed).
 */
export type GenerationStatus = 'ok' | 'refused' | 'incomplete' | 'failed'

/** Everything one generation used, what it was for, and what it cost. Stored on the server. */
export interface GenerationUsage {
  version: typeof USAGE_VERSION
  id: string
  /** ISO time the generation finished. */
  at: string
  status: GenerationStatus
  /** Why it was not `ok`, in plain words. */
  error: string | null
  business: string
  /** The model the request asked for. A fallback may have answered instead (see `models`). */
  modelRequested: string
  stopReason: string | null
  /** Claude's message id, for matching against the Console's usage page. */
  messageId: string | null
  photos: number
  formats: number
  /** Milliseconds: building the request (photos, prompt), waiting for Claude, and the whole run. */
  stages: { prepareMs: number, requestMs: number, totalMs: number }
  /** API calls that got a reply, and ones that did not (failed calls are not billed). */
  calls: { replied: number, failed: number }
  models: ModelUsage[]
  totals: TokenCounts & { costUsd: number }
  /** Web searches Claude ran (billed per search, on top of tokens). Missing on older records. */
  webSearches?: { count: number, costUsd: number }
  /** A model without a known price answered, so `totals.costUsd` is a lower bound. */
  incomplete: boolean
  /** What was predicted before generating, when an estimate was made for this exact request. */
  estimate: Estimate | null
  /** "photo": a hero photo from the image model (not a Claude generation). Missing means Claude. */
  kind?: 'creative' | 'photo'
}

export type BudgetState = 'none' | 'ok' | 'warning' | 'over'

/** How the current month stands against the budget. Months are calendar months in UTC. */
export interface BudgetStatus {
  /** Null: no budget set. */
  budgetUsd: number | null
  /** `2026-12` */
  month: string
  spentUsd: number
  generations: number
  /** Spent plus a pending estimate, when one is given. */
  committedUsd: number
  /** committed / budget * 100; null without a budget. */
  percentUsed: number | null
  remainingUsd: number | null
  state: BudgetState
}

/** From this share of the budget used or committed, the state is `warning`. */
export const WARNING_PERCENT = 80

export function budgetStatus(budgetUsd: number | null, month: string, spentUsd: number, generations: number, pendingUsd = 0): BudgetStatus {
  const committedUsd = spentUsd + pendingUsd
  if (budgetUsd === null) {
    return { budgetUsd, month, spentUsd, generations, committedUsd, percentUsed: null, remainingUsd: null, state: 'none' }
  }
  const percentUsed = budgetUsd > 0 ? (committedUsd / budgetUsd) * 100 : (committedUsd > 0 ? Infinity : 0)
  const state: BudgetState = committedUsd > budgetUsd ? 'over' : percentUsed >= WARNING_PERCENT ? 'warning' : 'ok'
  return { budgetUsd, month, spentUsd, generations, committedUsd, percentUsed, remainingUsd: budgetUsd - committedUsd, state }
}

/** `2026-12` in UTC. */
export function monthOf(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}`
}

/** `$0.0123` below a dollar, `$1.23` from a dollar up. */
export function formatUsd(n: number): string {
  return `$${n < 1 ? n.toFixed(4) : n.toFixed(2)}`
}

/**
 * Google image models (Gemini API, standard paid tier, from ai.google.dev/gemini-api/docs/pricing,
 * checked 2026-12-17): input per 1M tokens, and a price per output image by size.
 */
export const IMAGE_MODEL_PRICES: Record<string, { inputPerM: number, perImage: Record<string, number> }> = {
  'gemini-3.1-flash-image': { inputPerM: 0.5, perImage: { '512': 0.045, '1K': 0.067, '2K': 0.101, '4K': 0.151 } },
  'gemini-3-pro-image': { inputPerM: 2, perImage: { '1K': 0.134, '2K': 0.134, '4K': 0.24 } },
  'gemini-2.5-flash-image': { inputPerM: 0.3, perImage: { '1K': 0.039 } },
}

/** Price of one image, or null when the model or size has no known price. */
export function imagePrice(model: string, size: string): number | null {
  return IMAGE_MODEL_PRICES[model]?.perImage[size] ?? null
}
