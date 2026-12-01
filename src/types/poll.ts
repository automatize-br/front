import type { MessageStatus } from './message.ts'

export interface IPollTotal {
  choice: string
  votes: number
}

export interface IPollSummary {
  messageId: string
  question: string
  choices: string[]
  selectableCount: number
  status: MessageStatus
  scheduledAt: string | null
  createdAt: string
  accountName: string
  groupsCount: number
  sentGroups: number
  totalVoters: number
  totals: IPollTotal[]
}

export interface IPollGroupResult {
  groupId: string
  groupName: string
  executionStatus: string
  totalVoters: number
  totals: IPollTotal[]
}

export interface IPollResults extends IPollSummary {
  groups: IPollGroupResult[]
}
