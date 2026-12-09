import type { CSSProperties } from 'react'
import { statusLabel } from '../core/diff'
import type { RiskReport } from '../core/types'
import { ScoreDial } from './ScoreDial'

interface ReportViewProps {
  report: RiskReport
  shareUrl: string | null
  onCopy: () => void
  copied: boolean
}

export function ReportView({ report, shareUrl, onCopy, copied }: ReportViewProps) {
  const { totals, factors, files, checklist } = report

  return (
    <section className="panel report" aria-labelledby="report-heading">
      <div className="report__head">
        <ScoreDial score={report.score} level={report.level} />
        <div className="report__summary">
          <h2 id="report-heading">Review focus</h2>
          <p className="stats">
            <span>{totals.files} files</span>
            <span className="add">+{totals.additions}</span>
            <span className="del">−{totals.deletions}</span>
            <span>{totals.testFiles} test file{totals.testFiles === 1 ? '' : 's'}</span>
          </p>
          {shareUrl ? (
            <button type="button" className="btn btn--ghost" onClick={onCopy}>
              {copied ? 'Link copied' : 'Copy share link'}
            </button>
          ) : (
            <p className="fine-print">This diff is too large for a share link. Share the score text instead.</p>
          )}
        </div>
      </div>

      <div className="grid">
        <div>
          <h3>Why this score</h3>
          {factors.length === 0 ? (
            <p className="muted">No risk signals fired.</p>
          ) : (
            <ul className="factors">
              {factors.map((factor) => (
                <li key={factor.id}>
                  <div className="factor__top">
                    <strong>{factor.label}</strong>
                    <span className="pts">+{factor.points}</span>
                  </div>
                  <span className="muted">{factor.detail}</span>
                  <span className="bar" style={{ '--w': `${Math.min(100, factor.points * 4)}%` } as CSSProperties} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3>Reviewer checklist</h3>
          <ul className="checklist">
            {checklist.map((item) => (
              <li key={item}>
                <label>
                  <input type="checkbox" /> {item}
                </label>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <h3>Files</h3>
      {files.length === 0 ? (
        <p className="muted">No files were found in this diff.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">File</th>
                <th scope="col">Change</th>
                <th scope="col">Language</th>
                <th scope="col" className="num">+</th>
                <th scope="col" className="num">−</th>
              </tr>
            </thead>
            <tbody>
              {files.map((file) => (
                <tr key={`${file.oldPath ?? ''}->${file.path}`}>
                  <td className="mono">
                    {file.path}
                    {file.isTest && <span className="tag">test</span>}
                  </td>
                  <td>{statusLabel(file.status)}</td>
                  <td>{file.language}</td>
                  <td className="num add">{file.additions}</td>
                  <td className="num del">{file.deletions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
