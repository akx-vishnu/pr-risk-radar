import { describe, expect, it } from 'vitest'
import { languageOf, isTestPath, parseDiff } from './diff'

describe('parseDiff', () => {
  it('parses a git diff with modified, new and deleted files', () => {
    const input = `diff --git a/src/app.ts b/src/app.ts
index 1..2 100644
--- a/src/app.ts
+++ b/src/app.ts
@@ -1,2 +1,3 @@
 const a = 1
-const b = 2
+const b = 3
+const c = 4
diff --git a/src/new.ts b/src/new.ts
new file mode 100644
--- /dev/null
+++ b/src/new.ts
@@ -0,0 +1,2 @@
+export const n = 1
+export const m = 2
diff --git a/src/old.ts b/src/old.ts
deleted file mode 100644
--- a/src/old.ts
+++ /dev/null
@@ -1 +0,0 @@
-export const o = 1
`
    const files = parseDiff(input)
    expect(files.map((f) => [f.path, f.status, f.additions, f.deletions])).toEqual([
      ['src/app.ts', 'modified', 2, 1],
      ['src/new.ts', 'added', 2, 0],
      ['src/old.ts', 'deleted', 0, 1],
    ])
    expect(files[0].addedLines).toEqual(['const b = 3', 'const c = 4'])
  })

  it('treats a line that starts with "--" inside a hunk as a deletion, not a header', () => {
    const input = `diff --git a/notes.md b/notes.md
--- a/notes.md
+++ b/notes.md
@@ -1,2 +1,2 @@
--- old heading
+++ new heading
 kept
`
    const [file] = parseDiff(input)
    expect(file.path).toBe('notes.md')
    expect(file.additions).toBe(1)
    expect(file.deletions).toBe(1)
  })

  it('accepts plain patches without a git header', () => {
    const input = `--- a/lib/util.py
+++ b/lib/util.py
@@ -1 +1,2 @@
 x = 1
+y = 2
`
    const [file] = parseDiff(input)
    expect(file.path).toBe('lib/util.py')
    expect(file.language).toBe('Python')
    expect(file.additions).toBe(1)
  })

  it('handles CRLF line endings', () => {
    const input = 'diff --git a/a.ts b/a.ts\r\n--- a/a.ts\r\n+++ b/a.ts\r\n@@ -1 +1 @@\r\n+one\r\n'
    expect(parseDiff(input)[0].addedLines).toEqual(['one'])
  })

  it('returns an empty list for empty input', () => {
    expect(parseDiff('')).toEqual([])
  })

  it('records renames with the previous path', () => {
    const input = `diff --git a/old/name.ts b/new/name.ts
similarity index 90%
rename from old/name.ts
rename to new/name.ts
--- a/old/name.ts
+++ b/new/name.ts
@@ -1 +1 @@
-a
+b
`
    const [file] = parseDiff(input)
    expect(file.status).toBe('renamed')
    expect(file.oldPath).toBe('old/name.ts')
    expect(file.path).toBe('new/name.ts')
  })
})

describe('test and language detection', () => {
  it.each([
    ['src/app.test.ts', true],
    ['src/app.spec.tsx', true],
    ['tests/unit/app.ts', true],
    ['pkg/__tests__/x.js', true],
    ['test_utils.py', true],
    ['src/app.ts', false],
  ])('isTestPath(%s) is %s', (path, expected) => {
    expect(isTestPath(path)).toBe(expected)
  })

  it.each([
    ['src/app.tsx', 'TypeScript'],
    ['server/main.py', 'Python'],
    ['package-lock.json', 'Lockfile'],
    ['docker/Dockerfile', 'Docker'],
    ['notes.xyz', 'Other'],
  ])('languageOf(%s) is %s', (path, expected) => {
    expect(languageOf(path)).toBe(expected)
  })
})
