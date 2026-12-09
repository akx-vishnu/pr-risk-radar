import type { ChangeStatus, FileChange } from './types'

const TEST_PATTERN = /(\.(test|spec)\.[cm]?[jt]sx?$)|(^|\/)(__tests__|tests?)\/|(^|\/)test_[^/]+\.py$|_test\.(go|py|rb)$/i
const LOCKFILE_PATTERN = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|poetry\.lock|Gemfile\.lock|go\.sum|composer\.lock)$/

const LANGUAGES: Record<string, string> = {
  ts: 'TypeScript', tsx: 'TypeScript', js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  py: 'Python', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', rb: 'Ruby', php: 'PHP', cs: 'C#',
  swift: 'Swift', dart: 'Dart', vue: 'Vue', svelte: 'Svelte', css: 'CSS', scss: 'CSS', html: 'HTML',
  md: 'Docs', json: 'JSON', yml: 'YAML', yaml: 'YAML', toml: 'TOML', sql: 'SQL', sh: 'Shell',
}

export function isTestPath(path: string): boolean {
  return TEST_PATTERN.test(path)
}

export function isLockfilePath(path: string): boolean {
  return LOCKFILE_PATTERN.test(path)
}

export function languageOf(path: string): string {
  if (isLockfilePath(path)) return 'Lockfile'
  if (/(^|\/)Dockerfile$/.test(path)) return 'Docker'
  const ext = path.split('.').pop()?.toLowerCase() ?? ''
  return LANGUAGES[ext] ?? 'Other'
}

/** Strips git's a/ b/ prefixes and quotes. Returns '' for /dev/null. */
function cleanPath(raw: string): string {
  const trimmed = raw.trim().replace(/^"|"$/g, '').split('\t')[0]
  if (trimmed === '/dev/null') return ''
  return trimmed.replace(/^[ab]\//, '')
}

function createFile(path: string, oldPath: string | null, status: ChangeStatus = 'modified'): FileChange {
  return {
    path,
    oldPath,
    status,
    additions: 0,
    deletions: 0,
    isTest: isTestPath(path),
    isLockfile: isLockfilePath(path),
    language: languageOf(path),
    addedLines: [],
  }
}

function setPath(file: FileChange, path: string) {
  file.path = path
  file.isTest = isTestPath(path)
  file.isLockfile = isLockfilePath(path)
  file.language = languageOf(path)
}

/**
 * Parses a unified diff (git diff, `git show`, or GitHub's `.diff` endpoint)
 * into per-file summaries. Also accepts plain `---`/`+++` patches.
 */
export function parseDiff(input: string): FileChange[] {
  const files: FileChange[] = []
  let current: FileChange | null = null
  let oldPathSeen: string | null = null
  let headerOpen = false // a `diff --git` file still waiting for its `+++` line
  let inHunk = false

  for (const line of input.replace(/\r\n/g, '\n').split('\n')) {
    if (line.startsWith('diff --git ')) {
      const match = /^diff --git (\S+) (\S+)/.exec(line)
      const oldPath = match ? cleanPath(match[1]) : ''
      const newPath = match ? cleanPath(match[2]) : ''
      current = createFile(newPath || oldPath, oldPath && oldPath !== newPath ? oldPath : null)
      files.push(current)
      headerOpen = true
      inHunk = false
      oldPathSeen = null
      continue
    }

    if (!inHunk && current) {
      if (line.startsWith('new file mode')) { current.status = 'added'; continue }
      if (line.startsWith('deleted file mode')) { current.status = 'deleted'; continue }
      if (line.startsWith('rename from ')) {
        current.oldPath = line.slice('rename from '.length).trim()
        current.status = 'renamed'
        continue
      }
    }

    if (!inHunk && line.startsWith('--- ')) {
      oldPathSeen = cleanPath(line.slice(4))
      continue
    }

    if (!inHunk && line.startsWith('+++ ')) {
      const newPath = cleanPath(line.slice(4))
      if (!current || !headerOpen) {
        // Plain patch without a `diff --git` header: start a file here.
        const path = newPath || oldPathSeen || 'unknown'
        current = createFile(path, oldPathSeen && oldPathSeen !== path ? oldPathSeen : null)
        files.push(current)
      } else if (newPath) {
        setPath(current, newPath)
      }
      if (!newPath) current.status = 'deleted'
      else if (oldPathSeen === '') current.status = 'added'
      headerOpen = false
      continue
    }

    if (!current) continue

    if (line.startsWith('@@')) {
      inHunk = true
      continue
    }

    if (line.startsWith('+')) {
      current.additions += 1
      current.addedLines.push(line.slice(1))
    } else if (line.startsWith('-')) {
      current.deletions += 1
    }
  }

  return files
}

export function statusLabel(status: ChangeStatus): string {
  return { added: 'new', deleted: 'deleted', modified: 'changed', renamed: 'renamed' }[status]
}
