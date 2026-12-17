export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  const entry = validHistoryId(id) ? await getSaved(id) : null
  if (!entry) throw createError({ statusCode: 404, statusMessage: 'Creative not found' })
  return entry
})
