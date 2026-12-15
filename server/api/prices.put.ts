import { z } from 'zod'

const perM = z.number().min(0).max(10_000)
const bodySchema = z.object({
  model: z.string().min(1).max(100),
  /** Null removes the override and goes back to the built-in table. */
  prices: z.object({ inputPerM: perM, outputPerM: perM, cacheReadPerM: perM, cacheWritePerM: perM }).nullable(),
})

/** Overrides a model's price, e.g. when Anthropic changes prices before the table is updated. */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, b => bodySchema.safeParse(b))
  if (!body.success)
    throw createError({ statusCode: 400, statusMessage: 'Invalid price', data: body.error.issues })
  await setPriceOverride(body.data.model, body.data.prices)
  return { ok: true }
})
