import { parseDiff } from './diff'
import type { Factor, FileChange, RiskLevel, RiskReport } from './types'

const SENSITIVE_PATH = /(auth|login|session|token|password|permission|rbac|acl|crypto|payment|billing|checkout|migrations?\/|schema\.sql|\.env|secret|Dockerfile|\.github\/workflows|infra\/|terraform)/i
const DOC_OR_DATA = new Set(['Docs', 'JSON', 'YAML', 'TOML', 'Lockfile', 'HTML', 'CSS'])
const DEBUG_LINE = /console\.(log|debug)\(|^\s*debugger;?\s*$|\.only\(|pdb\.set_trace|\bFIXME\b/
const SKIPPED_TEST_LINE = /\.skip\(|\bxit\(|\bxdescribe\(|@pytest\.mark\.skip|t\.Skip\(/
const SECRET_LINE = /(api[_-]?key|secret|passw(or)?d|token)\s*[:=]\s*['"][^'"\s]{8,}['"]|AKIA[0-9A-Z]{16}|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/i

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n))

export function levelFor(score: number): RiskLevel {
  if (score < 25) return 'low'
  if (score < 50) return 'moderate'
  if (score < 75) return 'elevated'
  return 'high'
}

function sizeFactor(files: FileChange[]): Factor | null {
  const lines = files
    .filter((f) => !f.isLockfile)
    .reduce((sum, f) => sum + f.additions + f.deletions, 0)
  if (lines <= 50) return null
  const points = clamp(Math.round(Math.log2(lines / 50) * 8), 30)
  return { id: 'size', label: 'Large change', points, detail: `${lines} changed lines` }
}

function spreadFactor(files: FileChange[]): Factor | null {
  const count = files.filter((f) => !f.isLockfile).length
  const points = clamp((count - 5) * 2, 15)
  if (points === 0) return null
  return { id: 'spread', label: 'Wide spread', points, detail: `${count} files touched` }
}

function sensitiveFactor(files: FileChange[]): Factor | null {
  const hits = files.filter((f) => SENSITIVE_PATH.test(f.path))
  if (hits.length === 0) return null
  return {
    id: 'sensitive',
    label: 'Sensitive areas touched',
    points: clamp(hits.length * 5, 25),
    detail: hits.slice(0, 3).map((f) => f.path).join(', ') + (hits.length > 3 ? ` +${hits.length - 3} more` : ''),
  }
}

function testGapFactor(files: FileChange[]): Factor | null {
  const code = files.filter((f) => !f.isTest && !f.isLockfile && !DOC_OR_DATA.has(f.language))
  const codeAdded = code.reduce((sum, f) => sum + f.additions, 0)
  if (codeAdded < 40) return null
  const testFiles = files.filter((f) => f.isTest).length
  if (testFiles === 0) {
    return { id: 'test-gap', label: 'No tests changed', points: 15, detail: `${codeAdded} new code lines, no test files` }
  }
  const testAdded = files.filter((f) => f.isTest).reduce((sum, f) => sum + f.additions, 0)
  if (testAdded / codeAdded < 0.1) {
    return { id: 'test-gap', label: 'Thin test coverage', points: 8, detail: `${testAdded} test lines for ${codeAdded} code lines` }
  }
  return null
}

function debugFactor(files: FileChange[]): Factor | null {
  const count = files.reduce((sum, f) => sum + f.addedLines.filter((l) => DEBUG_LINE.test(l)).length, 0)
  if (count === 0) return null
  return { id: 'debug', label: 'Debug leftovers', points: clamp(count * 2, 10), detail: `${count} added debug or FIXME lines` }
}

function skippedTestFactor(files: FileChange[]): Factor | null {
  const deletedTests = files.filter((f) => f.isTest && f.status === 'deleted').length
  const skipped = files.reduce((sum, f) => sum + f.addedLines.filter((l) => SKIPPED_TEST_LINE.test(l)).length, 0)
  const points = clamp(deletedTests * 10 + skipped * 4, 15)
  if (points === 0) return null
  return {
    id: 'skipped-tests',
    label: 'Tests removed or skipped',
    points,
    detail: [deletedTests && `${deletedTests} test file(s) deleted`, skipped && `${skipped} skipped test(s) added`]
      .filter(Boolean)
      .join(', '),
  }
}

function secretFactor(files: FileChange[]): Factor | null {
  const hits = files.reduce((sum, f) => sum + f.addedLines.filter((l) => SECRET_LINE.test(l)).length, 0)
  if (hits === 0) return null
  return { id: 'secret', label: 'Possible hardcoded secret', points: clamp(hits * 20, 30), detail: `${hits} suspicious added line(s)` }
}

function lockfileFactor(files: FileChange[]): Factor | null {
  const locks = files.filter((f) => f.isLockfile)
  if (locks.length === 0) return null
  return { id: 'lockfile', label: 'Dependency lock changed', points: 5, detail: locks.map((f) => f.path).join(', ') }
}

const CHECKLIST: Record<string, string> = {
  size: 'Ask whether the change can be split into smaller reviewable PRs.',
  spread: 'Confirm each touched module is needed for this single purpose.',
  sensitive: 'Re-check authorization, input validation and data handling in the sensitive areas.',
  'test-gap': 'Ask for tests that cover the new behavior before approving.',
  debug: 'Remove console logs, debugger statements and focused tests before merge.',
  'skipped-tests': 'Ask why tests were removed or skipped and whether they should come back.',
  secret: 'Move any credential to environment config and rotate it if it was ever committed.',
  lockfile: 'Verify the dependency update matches an intended manifest change.',
}

/** Scores a set of file changes. Pure: no I/O. */
export function buildReport(files: FileChange[]): RiskReport {
  const factors = [
    sizeFactor(files),
    spreadFactor(files),
    sensitiveFactor(files),
    testGapFactor(files),
    debugFactor(files),
    skippedTestFactor(files),
    secretFactor(files),
    lockfileFactor(files),
  ]
    .filter((f): f is Factor => f !== null)
    .sort((a, b) => b.points - a.points)

  const score = clamp(factors.reduce((sum, f) => sum + f.points, 0), 100)
  const checklist = factors.map((f) => CHECKLIST[f.id]).filter(Boolean)
  if (checklist.length === 0) checklist.push('Nothing risky stands out. A quick read of the diff is still worthwhile.')

  return {
    score,
    level: levelFor(score),
    factors,
    files,
    totals: {
      files: files.length,
      additions: files.reduce((s, f) => s + f.additions, 0),
      deletions: files.reduce((s, f) => s + f.deletions, 0),
      testFiles: files.filter((f) => f.isTest).length,
    },
    checklist,
  }
}

/** Convenience: parse raw diff text and score it. */
export function analyzeDiff(text: string): RiskReport {
  return buildReport(parseDiff(text))
}
