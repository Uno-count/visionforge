export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!validBrandId(id)) throw createError({ statusCode: 404, statusMessage: 'Brand kit not found' })
  await deleteBrand(id)
  return { ok: true }
})
