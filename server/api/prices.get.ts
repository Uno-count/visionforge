import type { PricesResponse } from '#shared/types/creative'
import { MODEL_PRICES, resolvePrice } from '#shared/utils/pricing'

const INFO_TTL_MS = 60 * 60 * 1000
let info: { model: string, at: number, value: PricesResponse['modelInfo'] } | null = null

/** Prices in effect (overrides first), and the configured model's status from Anthropic's Models API. */
export default defineEventHandler(async (event): Promise<PricesResponse> => {
  const { anthropicModel: model } = useRuntimeConfig(event)
  const overrides = await getPriceOverrides()
  const names = [...new Set([model, ...Object.keys(MODEL_PRICES), ...Object.keys(overrides)])]
  const models = names.flatMap((m) => {
    const r = resolvePrice(m, overrides)
    return r ? [{ model: m, prices: r.prices, source: r.source }] : []
  })

  if (!info || info.model !== model || Date.now() - info.at > INFO_TTL_MS) {
    try {
      const m = await anthropic(event).models.retrieve(model)
      info = { model, at: Date.now(), value: { displayName: m.display_name, lifecycle: m.lifecycle, deprecatedAt: m.deprecated_at, retiresAt: m.retires_at } }
    }
    catch {
      info = { model, at: Date.now(), value: null }
    }
  }
  return { configuredModel: model, models, modelInfo: info.value }
})
