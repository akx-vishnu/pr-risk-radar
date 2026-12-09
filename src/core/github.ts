export interface PullRef {
  owner: string
  repo: string
  number: number
}

const PR_URL = /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/pull\/(\d+)(?:[/?#].*)?$/

/** Parses https://github.com/owner/repo/pull/123 (trailing paths or hashes allowed). */
export function parsePullUrl(input: string): PullRef | null {
  const match = PR_URL.exec(input.trim())
  if (!match) return null
  const number = Number(match[3])
  if (!Number.isSafeInteger(number) || number < 1) return null
  return { owner: match[1], repo: match[2], number }
}

export function diffUrl(ref: PullRef): string {
  return `https://api.github.com/repos/${ref.owner}/${ref.repo}/pulls/${ref.number}`
}

/**
 * Fetches the public diff of a pull request with no token.
 * Unauthenticated calls are limited by GitHub (60/hour per IP); errors say so.
 */
export async function fetchPullDiff(ref: PullRef, fetchImpl: typeof fetch = fetch): Promise<string> {
  const response = await fetchImpl(diffUrl(ref), {
    headers: { Accept: 'application/vnd.github.diff' },
  })
  if (response.status === 404) throw new Error('That pull request was not found, or it is private.')
  if (response.status === 403 || response.status === 429) {
    throw new Error('GitHub rate limit reached for anonymous requests. Paste the diff instead.')
  }
  if (!response.ok) throw new Error(`GitHub returned ${response.status}. Paste the diff instead.`)
  return response.text()
}
