import { savedCreativeInputSchema } from '#shared/types/history'

/** Saves a new creative and returns its id. */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, b => savedCreativeInputSchema.safeParse(b))
  if (!body.success) throw createError({ statusCode: 400, statusMessage: 'Invalid creative', data: body.error.issues })
  return await putSaved(newHistoryId(), body.data)
})
