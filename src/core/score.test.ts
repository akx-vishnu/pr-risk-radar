import { describe, expect, it } from 'vitest'
import { analyzeDiff, buildReport, levelFor } from './score'
import { SAMPLE_DIFF } from './sample'
import type { FileChange } from './types'

function file(overrides: Partial<FileChange> & { path: string }): FileChange {
  return {
    oldPath: null,
    status: 'modified',
    additions: 1,
    deletions: 0,
    isTest: false,
    isLockfile: false,
    language: 'TypeScript',
    addedLines: [],
    ...overrides,
  }
}

const ids = (score: ReturnType<typeof buildReport>) => score.factors.map((f) => f.id)

describe('levelFor', () => {
  it.each([
    [0, 'low'],
    [24, 'low'],
    [25, 'moderate'],
    [49, 'moderate'],
    [50, 'elevated'],
    [74, 'elevated'],
    [75, 'high'],
    [100, 'high'],
  ] as const)('maps score %i to %s', (score, level) => {
    expect(levelFor(score)).toBe(level)
  })
})

describe('buildReport', () => {
  it('is quiet for a small, tested change', () => {
    const report = buildReport([
      file({ path: 'src/format.ts', additions: 10, addedLines: ['export const x = 1'] }),
      file({ path: 'src/format.test.ts', isTest: true, additions: 8 }),
    ])
    expect(report.score).toBe(0)
    expect(report.level).toBe('low')
    expect(report.factors).toEqual([])
    expect(report.checklist[0]).toMatch(/Nothing risky/)
  })

  it('flags untested code with a test-gap factor', () => {
    const report = buildReport([file({ path: 'src/core/engine.ts', additions: 80 })])
    expect(ids(report)).toContain('test-gap')
    expect(report.factors.find((f) => f.id === 'test-gap')?.points).toBe(15)
  })

  it('reduces the test gap to thin coverage when a few test lines exist', () => {
    const report = buildReport([
      file({ path: 'src/core/engine.ts', additions: 200 }),
      file({ path: 'src/core/engine.test.ts', isTest: true, additions: 5 }),
    ])
    expect(report.factors.find((f) => f.id === 'test-gap')).toMatchObject({ label: 'Thin test coverage', points: 8 })
  })

  it('ignores lockfile lines when sizing the change', () => {
    const report = buildReport([file({ path: 'package-lock.json', isLockfile: true, additions: 4000 })])
    expect(ids(report)).not.toContain('size')
    expect(ids(report)).toContain('lockfile')
  })

  it('caps the total score at 100', () => {
    const lines = Array.from({ length: 30 }, () => "console.log('x')")
    const report = buildReport([
      file({ path: 'src/auth/login.ts', additions: 2000, addedLines: [...lines, "const token = 'abcdefghijk'"] }),
      file({ path: 'src/billing/pay.ts', additions: 900, addedLines: [] }),
      file({ path: 'migrations/001.sql', additions: 500 }),
      file({ path: 'Dockerfile', additions: 50 }),
      file({ path: 'src/a.ts' }),
      file({ path: 'src/b.ts' }),
      file({ path: 'src/c.ts' }),
      file({ path: 'src/d.ts' }),
      file({ path: 'src/e.ts' }),
      file({ path: 'src/f.ts' }),
      file({ path: 'src/g.ts' }),
      file({ path: 'src/h.ts' }),
    ])
    expect(report.score).toBe(100)
    expect(report.level).toBe('high')
  })
})

describe('individual signals', () => {
  it('detects debug leftovers', () => {
    const report = buildReport([
      file({ path: 'src/x.ts', addedLines: ["console.log('a')", 'debugger;', 'it.only("b", () => {})', 'const a = 1'] }),
    ])
    expect(report.factors.find((f) => f.id === 'debug')?.points).toBe(6)
  })

  it('treats deleted test files and skipped tests as removed coverage', () => {
    const report = buildReport([
      file({ path: 'src/old.test.ts', isTest: true, status: 'deleted', additions: 0 }),
      file({ path: 'src/x.test.ts', isTest: true, addedLines: ["it.skip('x', () => {})"] }),
    ])
    expect(report.factors.find((f) => f.id === 'skipped-tests')?.points).toBe(14)
  })

  it('flags hardcoded credentials as a high-weight secret', () => {
    const report = buildReport([file({ path: 'src/cfg.ts', addedLines: ["const api_key = 'sk_live_1234567890'"] })])
    expect(report.factors.find((f) => f.id === 'secret')?.points).toBe(20)
  })

  it('matches private key headers', () => {
    const report = buildReport([file({ path: 'keys.ts', addedLines: ['-----BEGIN RSA PRIVATE KEY-----'] })])
    expect(ids(report)).toContain('secret')
  })
})

describe('analyzeDiff on the sample PR', () => {
  const report = analyzeDiff(SAMPLE_DIFF)

  it('reports the sample as a moderate-to-elevated risk', () => {
    expect(report.score).toBeGreaterThanOrEqual(40)
    expect(report.score).toBeLessThan(75)
    expect(['moderate', 'elevated']).toContain(report.level)
  })

  it('finds the sensitive auth change, the hardcoded key and the skipped test', () => {
    expect(ids(report)).toEqual(expect.arrayContaining(['sensitive', 'secret', 'skipped-tests', 'debug']))
  })

  it('builds one checklist item per factor', () => {
    expect(report.checklist.length).toBe(report.factors.length)
  })

  it('counts totals from the parsed files', () => {
    expect(report.totals.files).toBe(4)
    expect(report.totals.testFiles).toBe(1)
  })
})
