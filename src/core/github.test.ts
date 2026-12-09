import { describe, expect, it, vi } from 'vitest'
import { fetchPullDiff, parsePullUrl } from './github'
import { decodeShare, encodeShare, MAX_SHARE_CHARS, readShareFragment } from './share'

describe('parsePullUrl', () => {
  it('parses a plain pull request URL', () => {
    expect(parsePullUrl('https://github.com/facebook/react/pull/12345')).toEqual({
      owner: 'facebook',
      repo: 'react',
      number: 12345,
    })
  })

  it('accepts trailing paths and fragments', () => {
    expect(parsePullUrl('https://github.com/a-b/c.d/pull/7/files#diff-1')?.number).toBe(7)
  })

  it.each([
    'https://gitlab.com/a/b/pull/1',
    'https://github.com/a/b/issues/1',
    'https://github.com/a/b/pull/abc',
    'https://github.com/a/b/pull/0',
    'not a url',
  ])('rejects %s', (input) => {
    expect(parsePullUrl(input)).toBeNull()
  })
})

describe('fetchPullDiff', () => {
  const ref = { owner: 'o', repo: 'r', number: 3 }

  it('requests the diff media type and returns the text', async () => {
    const fetchMock = vi.fn(async () => new Response('diff body', { status: 200 }))
    await expect(fetchPullDiff(ref, fetchMock as unknown as typeof fetch)).resolves.toBe('diff body')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.github.com/repos/o/r/pulls/3')
    expect((init.headers as Record<string, string>).Accept).toBe('application/vnd.github.diff')
  })

  it('explains a rate limit', async () => {
    const fetchMock = vi.fn(async () => new Response('', { status: 403 }))
    await expect(fetchPullDiff(ref, fetchMock as unknown as typeof fetch)).rejects.toThrow(/rate limit/)
  })

  it('explains a missing pull request', async () => {
    const fetchMock = vi.fn(async () => new Response('', { status: 404 }))
    await expect(fetchPullDiff(ref, fetchMock as unknown as typeof fetch)).rejects.toThrow(/not found/)
  })
})

describe('share tokens', () => {
  it('round-trips UTF-8 text through the URL fragment', () => {
    const diff = '+const emoji = "🛡️ ñandú"\n'
    const token = encodeShare(diff)
    expect(token).not.toBeNull()
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(decodeShare(token!)).toBe(diff)
    expect(readShareFragment(`#d=${token}`)).toBe(diff)
  })

  it('refuses diffs that would make a huge link', () => {
    expect(encodeShare('x'.repeat(MAX_SHARE_CHARS + 1))).toBeNull()
  })

  it('ignores unrelated or malformed fragments', () => {
    expect(readShareFragment('')).toBeNull()
    expect(readShareFragment('#other=1')).toBeNull()
    expect(readShareFragment('#d=%%%')).toBeNull()
  })
})
