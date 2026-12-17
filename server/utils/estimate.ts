import type { H3Event } from 'h3'
import type { GenerateRequest } from '#shared/types/creative'
import type { Estimate } from '#shared/utils/pricing'
import { costOf, resolvePrice, WEB_SEARCH_USD } from '#shared/utils/pricing'
import { anthropic } from './anthropic'
import { buildRequest, creativeFormat, EFFORT, requestKey } from './claudeRequest'
import { getPriceOverrides, recentUsage } from './usageStore'

/**
 * Output tokens assumed before any history exists: the JSON reply (headline, description,
 * hashtags, alt text, image prompt...) plus one caption per format, plus the model's thinking
 * at medium effort. These are starting guesses; `calibration` corrects them from real runs.
 */
const OUTPUT_BASE = 900
const OUTPUT_PER_FORMAT = 120
const THINKING_ALLOWANCE = 1200
/** The background illustration (an SVG of up to ~6000 characters). */
const ILLUSTRATION_ALLOWANCE = 1800
/** Three designs, each composed once per canvas shape (at most three shapes). */
const COMPOSITION_ALLOWANCE = 650
/** Two smaller alternative background SVGs (up to ~3000 characters each). */
const ALT_BACKGROUNDS_ALLOWANCE = 1800
/** Assumed web research when it's turned on: searches, and result tokens Claude reads per search. */
const WEB_SEARCHES_ASSUMED = 2
const TOKENS_PER_SEARCH_ASSUMED = 10_000
/** Records from before designs and extra backgrounds were added used a smaller reply; don't calibrate from them. */
const CALIBRATION_SINCE = Date.parse('2026-12-17T11:30:00Z')
/** Recent successful generations used to calibrate, and the bounds of the correction. */
const CALIBRATION_WINDOW = 20
const CALIBRATION_MIN_SAMPLES = 3

export function assumedOutputTokens(formats: number) {
  return OUTPUT_BASE + OUTPUT_PER_FORMAT * formats + THINKING_ALLOWANCE + ILLUSTRATION_ALLOWANCE + COMPOSITION_ALLOWANCE * Math.min(3, formats) + ALT_BACKGROUNDS_ALLOWANCE
}

/** Median of actual / assumed output tokens over recent successful generations. */
async function calibration(): Promise<{ factor: number, samples: number }> {
  const recent = (await recentUsage(CALIBRATION_WINDOW * 2)).filter(u => u.status === 'ok' && u.kind !== 'photo' && Date.parse(u.at) >= CALIBRATION_SINCE).slice(0, CALIBRATION_WINDOW)
  const ratios = recent.map(u => u.totals.outputTokens / assumedOutputTokens(u.formats)).filter(r => Number.isFinite(r) && r > 0).sort((a, b) => a - b)
  if (ratios.length < CALIBRATION_MIN_SAMPLES) return { factor: 1, samples: ratios.length }
  const mid = Math.floor(ratios.length / 2)
  const median = ratios.length % 2 ? ratios[mid]! : (ratios[mid - 1]! + ratios[mid]!) / 2
  return { factor: Math.min(3, Math.max(0.5, median)), samples: ratios.length }
}

/** Estimates made recently, by exact request, so the generation that follows can record its estimate. */
const recentEstimates = new Map<string, { estimate: Estimate, at: number }>()
const ESTIMATE_TTL_MS = 30 * 60 * 1000

export function rememberEstimate(key: string, estimate: Estimate) {
  const now = Date.now()
  for (const [k, v] of recentEstimates) if (now - v.at > ESTIMATE_TTL_MS) recentEstimates.delete(k)
  recentEstimates.set(key, { estimate, at: now })
}
export function estimateFor(key: string): Estimate | null {
  const hit = recentEstimates.get(key)
  return hit && Date.now() - hit.at <= ESTIMATE_TTL_MS ? hit.estimate : null
}

/** Counts the request's input tokens with Claude's free counting endpoint and prices the run. */
export async function estimateRequest(event: H3Event, body: GenerateRequest): Promise<Estimate> {
  const { anthropicModel: model } = useRuntimeConfig(event)
  const counted = await anthropic(event).beta.messages.countTokens({
    model,
    ...buildRequest(body),
    output_config: { effort: EFFORT, format: creativeFormat },
  })
  const [cal, overrides] = await Promise.all([calibration(), getPriceOverrides()])
  const outputTokens = Math.round(assumedOutputTokens(body.context.sizes.length) * cal.factor)
  const resolved = resolvePrice(model, overrides)
  const extraInputTokens = body.trends.webSearch ? WEB_SEARCHES_ASSUMED * TOKENS_PER_SEARCH_ASSUMED : 0
  const webSearch = body.trends.webSearch && resolved
    ? {
        searches: WEB_SEARCHES_ASSUMED,
        extraInputTokens,
        costUsd: WEB_SEARCHES_ASSUMED * WEB_SEARCH_USD + costOf({ inputTokens: extraInputTokens, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }, resolved.prices),
      }
    : null
  const estimate: Estimate = {
    model,
    inputTokens: counted.input_tokens,
    outputTokens,
    calibration: cal.factor,
    calibrationSamples: cal.samples,
    prices: resolved?.prices ?? null,
    priceSource: resolved?.source ?? null,
    webSearch,
    costUsd: resolved
      ? costOf({ inputTokens: counted.input_tokens, outputTokens, cacheReadTokens: 0, cacheWriteTokens: 0 }, resolved.prices) + (webSearch?.costUsd ?? 0)
      : null,
  }
  rememberEstimate(await requestKey(model, body), estimate)
  return estimate
}
