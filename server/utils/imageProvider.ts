/**
 * Pluggable text-to-image provider.
 *
 * The MVP composes visuals in the browser from uploaded photos (see app/utils/canvas.ts).
 * To generate brand-new photography from `Creative.imagePrompt`, implement this interface
 * for a provider of your choice and call it from a new server route. Keep provider keys in
 * runtimeConfig (server-only), never in the client bundle.
 */
export interface ImageProvider {
  name: string
  generate(input: { prompt: string, width: number, height: number, referenceImages?: { mediaType: string, data: string }[] }): Promise<{ mediaType: string, data: string }>
}
