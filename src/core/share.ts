/** Largest diff we will put in a share link. Keeps URLs under typical limits. */
export const MAX_SHARE_CHARS = 12000

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function encodeShare(diff: string): string | null {
  if (diff.length > MAX_SHARE_CHARS) return null
  return toBase64Url(diff)
}

export function decodeShare(token: string): string | null {
  try {
    return fromBase64Url(token)
  } catch {
    return null
  }
}

/** Reads the `#d=<token>` fragment. Fragments are never sent to a server. */
export function readShareFragment(hash: string): string | null {
  const match = /^#d=([A-Za-z0-9_-]+)$/.exec(hash)
  return match ? decodeShare(match[1]) : null
}
