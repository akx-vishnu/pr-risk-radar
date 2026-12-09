import { useRef, useState } from 'react'
import { parsePullUrl } from '../core/github'

interface InputPanelProps {
  busy: boolean
  diff: string
  onDiffChange: (diff: string) => void
  onAnalyze: () => void
  onLoadSample: () => void
  onFetchPr: (url: string) => void
}

export function InputPanel({ busy, diff, onDiffChange, onAnalyze, onLoadSample, onFetchPr }: InputPanelProps) {
  const [prUrl, setPrUrl] = useState('')
  const [prError, setPrError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const submitPr = () => {
    if (!parsePullUrl(prUrl)) {
      setPrError('Use a link like https://github.com/owner/repo/pull/123')
      return
    }
    setPrError('')
    onFetchPr(prUrl)
  }

  const loadFile = async (file: File | undefined) => {
    if (!file) return
    onDiffChange(await file.text())
  }

  return (
    <section className="panel input-panel" aria-labelledby="input-heading">
      <h2 id="input-heading">Pull request</h2>

      <form
        className="pr-form"
        onSubmit={(event) => {
          event.preventDefault()
          submitPr()
        }}
      >
        <label htmlFor="pr-url">Public GitHub PR link</label>
        <div className="row">
          <input
            id="pr-url"
            type="url"
            placeholder="https://github.com/owner/repo/pull/123"
            value={prUrl}
            onChange={(event) => setPrUrl(event.target.value)}
            aria-invalid={prError ? true : undefined}
            aria-describedby={prError ? 'pr-error' : undefined}
          />
          <button type="submit" className="btn" disabled={busy || !prUrl.trim()}>
            Fetch
          </button>
        </div>
        {prError && (
          <p id="pr-error" className="error" role="alert">
            {prError}
          </p>
        )}
      </form>

      <div className="divider"><span>or paste a diff</span></div>

      <label htmlFor="diff-input" className="sr-only">
        Unified diff
      </label>
      <textarea
        id="diff-input"
        spellCheck={false}
        placeholder={'diff --git a/src/app.ts b/src/app.ts\n--- a/src/app.ts\n+++ b/src/app.ts\n@@ ...'}
        value={diff}
        onChange={(event) => onDiffChange(event.target.value)}
      />

      <div className="row actions">
        <button type="button" className="btn btn--primary" onClick={onAnalyze} disabled={busy || !diff.trim()}>
          {busy ? 'Scoring…' : 'Score this change'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={onLoadSample} disabled={busy}>
          Load sample
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
          Open .diff file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".diff,.patch,.txt"
          hidden
          onChange={(event) => loadFile(event.target.files?.[0])}
        />
      </div>
      <p className="fine-print">Everything runs in your browser. The diff never leaves this tab, except the optional PR fetch.</p>
    </section>
  )
}
