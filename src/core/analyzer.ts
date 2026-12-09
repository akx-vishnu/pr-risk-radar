import { analyzeDiff } from './score'
import type { RiskReport } from './types'
import type { AnalyzeRequest, AnalyzeResponse } from '../workers/analyze.worker'

/**
 * Runs the analysis off the main thread when Web Workers exist, and inline
 * otherwise (tests, very old browsers). The diff is small, so one worker per call is fine.
 */
export function analyzeInBackground(diff: string): Promise<RiskReport> {
  if (typeof Worker === 'undefined') return Promise.resolve(analyzeDiff(diff))

  return new Promise<RiskReport>((resolve, reject) => {
    const worker = new Worker(new URL('../workers/analyze.worker.ts', import.meta.url), { type: 'module' })
    const id = Date.now()
    worker.onmessage = (event: MessageEvent<AnalyzeResponse>) => {
      if (event.data.id !== id) return
      worker.terminate()
      resolve(event.data.report)
    }
    worker.onerror = (event) => {
      worker.terminate()
      reject(new Error(event.message || 'Analysis failed'))
    }
    const request: AnalyzeRequest = { id, diff }
    worker.postMessage(request)
  })
}
