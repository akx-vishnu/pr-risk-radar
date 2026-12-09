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
        Built by Akshaj V Nair ·{' '}
        <a href="https://akshajvnair-dev.vercel.app" target="_blank" rel="noreferrer">
          akshajvnair-dev.vercel.app
        </a>
      </footer>
    </div>
  )
}
