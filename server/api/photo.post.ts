import { photoRequestSchema } from '#shared/types/photo'
import type { PhotoResponse } from '#shared/types/photo'
import type { GenerationStatus, GenerationUsage } from '#shared/utils/pricing'
import { formatUsd, IMAGE_MODEL_PRICES, imagePrice, USAGE_VERSION } from '#shared/utils/pricing'

/** The v1 API takes enum names in `responseFormat.image`, not "1:1" / "1K". */
const ASPECT_ENUM: Record<string, string> = {
  '1:1': 'ASPECT_RATIO_ONE_BY_ONE', '2:3': 'ASPECT_RATIO_TWO_BY_THREE', '3:2': 'ASPECT_RATIO_THREE_BY_TWO',
  '3:4': 'ASPECT_RATIO_THREE_BY_FOUR', '4:3': 'ASPECT_RATIO_FOUR_BY_THREE', '4:5': 'ASPECT_RATIO_FOUR_BY_FIVE',
  '5:4': 'ASPECT_RATIO_FIVE_BY_FOUR', '9:16': 'ASPECT_RATIO_NINE_BY_SIXTEEN', '16:9': 'ASPECT_RATIO_SIXTEEN_BY_NINE',
  '21:9': 'ASPECT_RATIO_TWENTY_ONE_BY_NINE',
}
const SIZE_ENUM: Record<string, string> = { '512': 'IMAGE_SIZE_FIVE_TWELVE', '1K': 'IMAGE_SIZE_ONE_K', '2K': 'IMAGE_SIZE_TWO_K', '4K': 'IMAGE_SIZE_FOUR_K' }

interface GeminiPart { text?: string, inlineData?: { mimeType: string, data: string }, inline_data?: { mime_type: string, data: string } }
interface GeminiReply {
  candidates?: { content?: { parts?: GeminiPart[] }, finishReason?: string }[]
  promptFeedback?: { blockReason?: string }
  usageMetadata?: { promptTokenCount?: number, candidatesTokenCount?: number }
  error?: { message?: string, status?: string }
}

/**
 * A realistic hero photo from Claude's image prompt, made with Google's image model
 * (Gemini API, REST). The logo and client photos go along as references. Every attempt is
 * recorded with the Claude generations, so spend stays in one place.
 */
export default defineEventHandler(async (event): Promise<PhotoResponse> => {
  const t0 = Date.now()
  const body = await readValidatedBody(event, b => photoRequestSchema.safeParse(b))
  if (!body.success) throw createError({ statusCode: 400, statusMessage: 'Invalid photo request', data: body.error.issues })
  const { geminiApiKey, geminiImageModel: model, geminiImageSize: size, geminiBaseUrl } = useRuntimeConfig(event)
  if (!geminiApiKey) throw createError({ statusCode: 500, statusMessage: 'No Google AI key. Set NUXT_GEMINI_API_KEY in .env (get one at aistudio.google.com/apikey) and restart.' })
  const { prompt, aspect, references, business } = body.data

  const text = `${prompt}

Photorealistic photograph, not an illustration. Do not add any text, letters, watermarks or logos to the scene except what is printed on the product itself.${references.length ? ' The attached images are the brand\'s own logo and product photos: keep the product, its shape, colours and any printed logo accurate to them.' : ''}`

  const record = async (status: GenerationStatus, error: string | null, reply: GeminiReply | null): Promise<GenerationUsage> => {
    const inputTokens = reply?.usageMetadata?.promptTokenCount ?? 0
    const outputTokens = reply?.usageMetadata?.candidatesTokenCount ?? 0
    const perImage = status === 'ok' ? imagePrice(model, size) : 0
    const inputPerM = IMAGE_MODEL_PRICES[model]?.inputPerM ?? null
    const costUsd = perImage === null || inputPerM === null ? null : perImage + inputTokens * inputPerM / 1e6
    const usage: GenerationUsage = {
      version: USAGE_VERSION,
      kind: 'photo',
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      status,
      error,
      business: business.trim(),
      modelRequested: model,
      stopReason: reply?.candidates?.[0]?.finishReason ?? null,
      messageId: null,
      photos: references.length,
      formats: 0,
      stages: { prepareMs: 0, requestMs: Date.now() - t0, totalMs: Date.now() - t0 },
      calls: { replied: reply ? 1 : 0, failed: reply ? 0 : 1 },
      models: reply ? [{ model, fallback: false, inputTokens, outputTokens, cacheReadTokens: 0, cacheWriteTokens: 0, prices: null, priceSource: null, costUsd }] : [],
      totals: { inputTokens, outputTokens, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd: costUsd ?? 0 },
      incomplete: !!reply && costUsd === null,
      estimate: null,
    }
    await saveUsage(usage)
    console.info(`[photo] ${status} ${formatUsd(usage.totals.costUsd)}, ${model} ${size} ${aspect}, ${(usage.stages.totalMs / 1000).toFixed(1)} s${error ? `: ${error}` : ''}`)
    return usage
  }

  let reply: GeminiReply
  try {
    reply = await $fetch<GeminiReply>(`${geminiBaseUrl}/v1/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': geminiApiKey, 'content-type': 'application/json' },
      body: {
        contents: [{ parts: [{ text }, ...references.map(r => ({ inline_data: { mime_type: r.mediaType, data: r.data } }))] }],
        generationConfig: {
          responseModalities: ['IMAGE'],
          responseFormat: { image: { aspectRatio: ASPECT_ENUM[aspect], ...(SIZE_ENUM[size] ? { imageSize: SIZE_ENUM[size] } : {}) } },
        },
      },
      timeout: 120_000,
    })
  }
  catch (err) {
    const e = err as { data?: GeminiReply, statusCode?: number, message?: string }
    const msg = e.data?.error?.message ?? e.message ?? 'Request failed'
    await record('failed', msg, null)
    const status = e.statusCode === 429 ? 429 : e.statusCode === 400 ? 400 : 502
    throw createError({ statusCode: status, statusMessage: e.statusCode === 401 || e.statusCode === 403 ? 'The Google AI key was rejected. Check NUXT_GEMINI_API_KEY.' : `Image model error: ${msg}` })
  }

  const part = reply.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data || p.inline_data?.data)
  const image = part?.inlineData ? { mediaType: part.inlineData.mimeType, data: part.inlineData.data } : part?.inline_data ? { mediaType: part.inline_data.mime_type, data: part.inline_data.data } : null
  if (!image) {
    const why = reply.promptFeedback?.blockReason ?? reply.candidates?.[0]?.finishReason ?? 'no image returned'
    await record('refused', `No image: ${why}`, reply)
    throw createError({ statusCode: 422, statusMessage: `The image model returned no photo (${why}). Try "New copy" for a different prompt.` })
  }
  const usage = await record('ok', null, reply)
  return { ...image, usage, budget: await currentBudget() }
})
