export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!validHistoryId(id)) throw createError({ statusCode: 404, statusMessage: 'Creative not found' })
  await deleteSaved(id)
  return { ok: true }
})
