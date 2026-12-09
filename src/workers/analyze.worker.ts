import { analyzeDiff } from '../core/score'
import type { RiskReport } from '../core/types'

export interface AnalyzeRequest {
  id: number
  diff: string
}

export interface AnalyzeResponse {
  id: number
  report: RiskReport
}

self.onmessage = (event: MessageEvent<AnalyzeRequest>) => {
  const { id, diff } = event.data
  const response: AnalyzeResponse = { id, report: analyzeDiff(diff) }
  self.postMessage(response)
}
