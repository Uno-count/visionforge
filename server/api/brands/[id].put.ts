import { brandKitInputSchema } from '#shared/types/brand'

/** Saves edits to a brand kit. */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!validBrandId(id) || !(await getBrand(id))) throw createError({ statusCode: 404, statusMessage: 'Brand kit not found' })
  const body = await readValidatedBody(event, b => brandKitInputSchema.safeParse(b))
  if (!body.success) throw createError({ statusCode: 400, statusMessage: 'Invalid brand kit', data: body.error.issues })
  return await putBrand(id, body.data)
})
