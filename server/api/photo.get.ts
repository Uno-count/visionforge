import type { PhotoStatus } from '#shared/types/photo'
import { imagePrice } from '#shared/utils/pricing'

/** Whether photos can be made, and what one costs. */
export default defineEventHandler((event): PhotoStatus => {
  const { geminiApiKey, geminiImageModel, geminiImageSize } = useRuntimeConfig(event)
  const price = imagePrice(geminiImageModel, geminiImageSize)
  // Reference images and the prompt add about 1,500 input tokens.
  return { configured: !!geminiApiKey, model: geminiImageModel, size: geminiImageSize, costUsd: price === null ? null : price + 0.002 }
})
