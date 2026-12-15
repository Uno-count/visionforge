import Anthropic from '@anthropic-ai/sdk'
import type { H3Event } from 'h3'

let client: Anthropic | null = null

/** One SDK client per server. With no key in runtime config, the SDK reads ANTHROPIC_API_KEY or an `ant auth login` profile. */
export function anthropic(event: H3Event): Anthropic {
  const { anthropicApiKey } = useRuntimeConfig(event)
  client ??= anthropicApiKey ? new Anthropic({ apiKey: anthropicApiKey }) : new Anthropic()
  return client
}

/** Turns an SDK error into an HTTP error with a plain message. */
export function apiError(err: unknown) {
  if (err instanceof Anthropic.AuthenticationError)
    return createError({ statusCode: 500, statusMessage: 'Server is missing a valid Anthropic API key.' })
  if (err instanceof Anthropic.RateLimitError)
    return createError({ statusCode: 429, statusMessage: 'Too many requests right now. Wait a minute and try again.' })
  if (err instanceof Anthropic.BadRequestError)
    return createError({ statusCode: 400, statusMessage: err.message })
  if (err instanceof Anthropic.APIConnectionError)
    return createError({ statusCode: 502, statusMessage: 'Could not reach the Claude API.' })
  if (err instanceof Anthropic.APIError)
    return createError({ statusCode: 502, statusMessage: `Claude API error (${err.status ?? 'network'})` })
  return err instanceof Error ? err : new Error(String(err))
}
