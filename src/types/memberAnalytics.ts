export interface IMemberAnalyticsKpis {
  participants: number | null
  joins: number
  leaves: number
  net: number
  netPercent: number | null
}

export interface IMemberAnalyticsPoint {
  day: string
  participants: number | null
  joins: number
  leaves: number
  net: number
  exitRate: number | null
}

export interface IMemberAnalyticsGroup {
  groupId: string
  name: string
  participants: number | null
  joins: number
  leaves: number
  net: number
}

export interface IMemberAnalyticsWeekday {
  weekday: number
  joins: number
  leaves: number
}

export interface IMemberAnalytics {
  from: string
  to: string
  monitoringSince: string | null
  kpis: IMemberAnalyticsKpis
  series: IMemberAnalyticsPoint[]
  groups: IMemberAnalyticsGroup[]
  weekdays: IMemberAnalyticsWeekday[]
}

export interface IMemberAnalyticsParams {
  groupId?: string
  from: string
  to: string
}
