import { brandKitInputSchema } from '#shared/types/brand'

/** Saves a new brand kit. */
export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, b => brandKitInputSchema.safeParse(b))
  if (!body.success) throw createError({ statusCode: 400, statusMessage: 'Invalid brand kit', data: body.error.issues })
  return await putBrand(newBrandId(), body.data)
})
