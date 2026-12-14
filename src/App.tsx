import { useCallback, useEffect, useState } from 'react'
import { InputPanel } from './components/InputPanel'
import { ReportView } from './components/ReportView'
import { analyzeInBackground } from './core/analyzer'
import { fetchPullDiff, parsePullUrl } from './core/github'
import { encodeShare, readShareFragment } from './core/share'
import { SAMPLE_DIFF } from './core/sample'
import type { RiskReport } from './core/types'

function shareLinkFor(diff: string): string | null {
  const token = encodeShare(diff)
  if (!token) return null
  return `${window.location.origin}${window.location.pathname}#d=${token}`
}

export default function App() {
  const [diff, setDiff] = useState('')
  const [report, setReport] = useState<RiskReport | null>(null)
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const analyze = useCallback(async (text: string) => {
    setBusy(true)
    setError('')
    setCopied(false)
    try {
      const result = await analyzeInBackground(text)
      if (result.files.length === 0) {
        setReport(null)
        setShareUrl(null)
        setError('No file changes found. Paste a unified diff such as the output of `git diff`.')
        return
      }
      const link = shareLinkFor(text)
      setReport(result)
      setShareUrl(link)
      if (link) window.history.replaceState(null, '', link.slice(link.indexOf('#')))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong while scoring.')
    } finally {
      setBusy(false)
    }
  }, [])

  // Open a shared report straight from the URL fragment.
  useEffect(() => {
    const shared = readShareFragment(window.location.hash)
    if (shared) {
      setDiff(shared)
      void analyze(shared)
    }
  }, [analyze])

  const fetchPr = async (url: string) => {
    const ref = parsePullUrl(url)
    if (!ref) return
    setBusy(true)
    setError('')
    try {
      const text = await fetchPullDiff(ref)
      setDiff(text)
      setBusy(false)
      await analyze(text)
    } catch (cause) {
      setBusy(false)
      setError(cause instanceof Error ? cause.message : 'Could not fetch that pull request.')
    }
  }

  const copyLink = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
    } catch {
      setError('Copy failed. Select the address bar link and copy it manually.')
    }
  }

  return (
    <div className="shell">
      <header className="masthead">
        <div className="logo" aria-hidden="true">
          <span />
        </div>
        <div>
          <h1>PR Risk Radar</h1>
          <p>Score a pull request before you review it. Size, tests, secrets and sensitive areas, explained.</p>
        </div>
      </header>

      <main className="layout">
        <InputPanel
          busy={busy}
          diff={diff}
          onDiffChange={setDiff}
          onAnalyze={() => analyze(diff)}
          onLoadSample={() => {
            setDiff(SAMPLE_DIFF)
            void analyze(SAMPLE_DIFF)
          }}
          onFetchPr={fetchPr}
        />

        <div className="results" aria-live="polite">
          {error && (
            <p className="error panel" role="alert">
              {error}
            </p>
          )}
          {busy && !report && <p className="panel muted">Reading the diff in a background thread…</p>}
          {!busy && !report && !error && (
            <div className="panel empty">
              <h2>No report yet</h2>
              <p>Paste a diff or load the sample to see what a reviewer should look at first.</p>
            </div>
          )}
          {report && <ReportView report={report} shareUrl={shareUrl} onCopy={copyLink} copied={copied} />}
        </div>
      </main>

      <footer className="footer">
        Built by <a href="https://akshajvnair.vercel.app" target="_blank" rel="noreferrer">Akshaj V Nair</a> ·{' '}<a href="https://github.com/akx-vishnu" target="_blank" rel="noreferrer" aria-label="akx-vishnu on GitHub"><svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true" style={{ verticalAlign: '-2px' }}><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg> akx-vishnu</a>
      </footer>
    </div>
  )
}
