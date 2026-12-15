import { z } from 'zod'

/** Largest monthly budget accepted, in US dollars. The budget warns; it never blocks. */
const MAX_BUDGET_USD = 1_000_000
const bodySchema = z.object({ budgetUsd: z.number().min(0).max(MAX_BUDGET_USD).nullable() })

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, b => bodySchema.safeParse(b))
  if (!body.success)
    throw createError({ statusCode: 400, statusMessage: `Budget must be a number from 0 to ${MAX_BUDGET_USD}, or null for none.` })
  await setBudget(body.data.budgetUsd === null ? null : Math.round(body.data.budgetUsd * 100) / 100)
  return currentBudget()
})
