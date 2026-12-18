import type Anthropic from '@anthropic-ai/sdk'
import type { ModelPrice, ModelUsage } from '#shared/utils/pricing'
import { modelUsage, resolvePrice } from '#shared/utils/pricing'

/**
 * Splits the reply's token usage by the model that produced it. With a server-side
 * fallback, `usage.iterations` holds one entry per model that ran, each billed at its
 * own rates. Without iterations, the top-level usage belongs to `message.model`.
 */
export function usageByModel(message: Anthropic.Beta.BetaMessage, overrides: Record<string, ModelPrice>): ModelUsage[] {
  const u = message.usage
  const entries = (u.iterations ?? []).filter(i => i.type === 'message' || i.type === 'fallback_message')
  if (entries.length) {
    return entries.map((i) => {
      const model = ('model' in i && i.model) || message.model
      return modelUsage(model, {
        inputTokens: i.input_tokens,
        outputTokens: i.output_tokens,
        cacheReadTokens: i.cache_read_input_tokens ?? 0,
        cacheWriteTokens: i.cache_creation_input_tokens ?? 0,
      }, resolvePrice(model, overrides), i.type === 'fallback_message')
    })
  }
  return [modelUsage(message.model, {
    inputTokens: u.input_tokens,
    outputTokens: u.output_tokens,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
  }, resolvePrice(message.model, overrides))]
}

/** One row per model across all replies (a resumed turn uses the same model several times). */
export function mergeModels(list: ModelUsage[]): ModelUsage[] {
  const byKey = new Map<string, ModelUsage>()
  for (const m of list) {
    const k = `${m.model}|${m.fallback}`
    const prev = byKey.get(k)
    if (!prev) { byKey.set(k, { ...m }); continue }
    prev.inputTokens += m.inputTokens
    prev.outputTokens += m.outputTokens
    prev.cacheReadTokens += m.cacheReadTokens
    prev.cacheWriteTokens += m.cacheWriteTokens
    prev.costUsd = prev.costUsd === null || m.costUsd === null ? null : prev.costUsd + m.costUsd
  }
  return [...byKey.values()]
}

