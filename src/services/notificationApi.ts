import apiClient from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'

export interface INotification {
  _id: string
  type: string
  title: string
  message: string
  meta?: Record<string, unknown>
  readAt: string | null
  createdAt: string
}

export interface INotificationList {
  items: INotification[]
  unreadCount: number
}

export const notificationApi = {
  async list(limit = 15): Promise<INotificationList> {
    const response = await apiClient.get<ApiSuccess<INotificationList>>(`/notifications?limit=${limit}`)
    return response.data.data
  },

  async markRead(notificationId: string): Promise<{ read: boolean }> {
    const response = await apiClient.post<ApiSuccess<{ read: boolean }>>(
      `/notifications/${encodeURIComponent(notificationId)}/read`,
    )
    return response.data.data
  },

  async markAllRead(): Promise<{ updated: number }> {
    const response = await apiClient.post<ApiSuccess<{ updated: number }>>('/notifications/read-all')
    return response.data.data
  },
}
