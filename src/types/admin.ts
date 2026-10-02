// Espelha API/src/modules/admin-users (rotas /admin/users) e /admin (auditoria)

import type { IUser, UserLevel, UserStatus } from './user.ts'

export interface IPaginated<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface IAdminUserListParams {
  page?: number
  limit?: number
  status?: UserStatus
  paymentStatus?: string
  level?: string
  search?: string
}

export type IAdminUserList = IPaginated<IUser>

export interface IAdminSubscriptionInfo {
  hasSubscription: boolean
  plan: string | null
  planNickname: UserLevel | null
  status: string | null
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
  daysRemaining: number | null
}

export interface IAdminDeactivateResult {
  user: IUser
  tokensRevoked: boolean
}
