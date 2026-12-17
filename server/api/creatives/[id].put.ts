import { savedCreativeInputSchema } from '#shared/types/history'

/** Saves edits to a creative in history. */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!validHistoryId(id) || !(await getSaved(id))) throw createError({ statusCode: 404, statusMessage: 'Creative not found' })
  const body = await readValidatedBody(event, b => savedCreativeInputSchema.safeParse(b))
  if (!body.success) throw createError({ statusCode: 400, statusMessage: 'Invalid creative', data: body.error.issues })
  return await putSaved(id, body.data)
})
