export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  const kit = validBrandId(id) ? await getBrand(id) : null
  if (!kit) throw createError({ statusCode: 404, statusMessage: 'Brand kit not found' })
  return kit
})
