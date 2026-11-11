import apiClient, { API_BASE_URL } from './apiClient.ts'
import type { ApiSuccess } from '../types/api.ts'
import type { IVideoResolveResult } from '../types/videoDownload.ts'

export const videoDownloadApi = {
  async resolve(url: string): Promise<IVideoResolveResult> {
    const response = await apiClient.post<ApiSuccess<IVideoResolveResult>>('/video-downloads/resolve', { url })
    return response.data.data
  },
  fileUrl(downloadToken: string): string {
    return `${API_BASE_URL}/video-downloads/file?token=${encodeURIComponent(downloadToken)}`
  },
}
