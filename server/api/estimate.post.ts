import { generateRequestSchema } from '#shared/types/creative'
import type { EstimateResponse } from '#shared/types/creative'

/** Predicts a generation's cost before anything is billed (token counting is free). */
export default defineEventHandler(async (event): Promise<EstimateResponse> => {
  const body = await readValidatedBody(event, b => generateRequestSchema.safeParse(b))
  if (!body.success)
    throw createError({ statusCode: 400, statusMessage: 'Invalid request', data: body.error.issues })
  try {
    const estimate = await estimateRequest(event, body.data)
    return { estimate, budget: await currentBudget(estimate.costUsd ?? 0) }
  }
  catch (err) {
    throw apiError(err)
  }
})
