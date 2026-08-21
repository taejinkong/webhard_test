export type EventColor = 'blue' | 'green' | 'amber' | 'rose' | 'violet' | 'slate'

export interface CalendarEvent {
  id: string
  user_id: string
  title: string
  description: string | null
  location: string | null
  /** ISO 8601, UTC. 화면에 그릴 때만 로컬 시간대로 변환한다. */
  starts_at: string
  ends_at: string
  all_day: boolean
  color: EventColor
  /** RFC 5545 RRULE 문자열. null이면 단발 일정. */
  rrule: string | null
  created_at: string
  updated_at: string
}

export interface EventException {
  id: string
  event_id: string
  user_id: string
  /** 원래 회차의 시작 시각 = 회차 식별자 */
  occurrence_start: string
  is_cancelled: boolean
  title: string | null
  starts_at: string | null
  ends_at: string | null
  created_at: string
}

export interface Todo {
  id: string
  user_id: string
  title: string
  done: boolean
  due_date: string | null
  event_id: string | null
  priority: number
  sort_order: number
  created_at: string
}

export interface Profile {
  id: string
  display_name: string | null
  timezone: string
  created_at: string
}
