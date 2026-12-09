export type ChangeStatus = 'added' | 'deleted' | 'modified' | 'renamed'

export interface FileChange {
  path: string
  oldPath: string | null
  status: ChangeStatus
  additions: number
  deletions: number
  isTest: boolean
  isLockfile: boolean
  language: string
  /** Added lines (without the leading '+'), used by the signal rules. */
  addedLines: string[]
}

export type RiskLevel = 'low' | 'moderate' | 'elevated' | 'high'

export interface Factor {
  id: string
  label: string
  points: number
  detail: string
}

export interface RiskReport {
  score: number
  level: RiskLevel
  factors: Factor[]
  files: FileChange[]
  totals: { files: number; additions: number; deletions: number; testFiles: number }
  checklist: string[]
}
