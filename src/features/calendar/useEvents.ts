import { useCallback, useEffect, useMemo, useState } from 'react'
import { requireSupabase } from '@/lib/supabase'
import { expandEvents, type Occurrence } from '@/lib/recurrence'
import type { CalendarEvent, EventException } from '@/types/db'

export interface EventDraft {
  title: string
  description: string | null
  location: string | null
  starts_at: string
  ends_at: string
  all_day: boolean
  color: CalendarEvent['color']
  rrule: string | null
}

export type EditScope = 'this' | 'all'

interface Range {
  start: Date
  end: Date
}

/**
 * 보이는 기간의 일정을 불러와 회차 단위로 펼친다.
 * 컴포넌트가 Supabase를 직접 부르지 않도록 데이터 접근을 전부 여기로 모은다.
 */
export function useEvents(userId: string, range: Range) {
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [exceptions, setExceptions] = useState<EventException[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const startIso = range.start.toISOString()
  const endIso = range.end.toISOString()

  const reload = useCallback(async () => {
    const supabase = requireSupabase()
    setLoading(true)

    // 반복 일정은 시작일이 기간 밖이어도 회차가 기간 안에 들어올 수 있으므로 항상 가져온다.
    const { data: rows, error: eventsError } = await supabase
      .from('events')
      .select('*')
      .eq('user_id', userId)
      .or(`rrule.not.is.null,and(starts_at.lt.${endIso},ends_at.gt.${startIso})`)

    if (eventsError) {
      setError(eventsError.message)
      setLoading(false)
      return
    }

    const loaded = (rows ?? []) as CalendarEvent[]
    const recurringIds = loaded.filter((e) => e.rrule).map((e) => e.id)

    let loadedExceptions: EventException[] = []
    if (recurringIds.length > 0) {
      const { data: exRows, error: exError } = await supabase
        .from('event_exceptions')
        .select('*')
        .in('event_id', recurringIds)

      if (exError) {
        setError(exError.message)
        setLoading(false)
        return
      }
      loadedExceptions = (exRows ?? []) as EventException[]
    }

    setEvents(loaded)
    setExceptions(loadedExceptions)
    setError(null)
    setLoading(false)
  }, [userId, startIso, endIso])

  useEffect(() => {
    void reload()
  }, [reload])

  const occurrences = useMemo(
    () => expandEvents(events, exceptions, range.start, range.end),
    [events, exceptions, startIso, endIso],
  )

  /** 여러 건을 한 번에 넣는다 (.ics 가져오기용) */
  const createEvents = useCallback(
    async (drafts: EventDraft[]) => {
      if (drafts.length === 0) return
      const { error } = await requireSupabase()
        .from('events')
        .insert(drafts.map((d) => ({ ...d, user_id: userId })))
      if (error) throw new Error(error.message)
      await reload()
    },
    [userId, reload],
  )

  /** 보이는 기간과 무관하게 전부 가져온다 (.ics 내보내기용) */
  const fetchAllEvents = useCallback(async (): Promise<CalendarEvent[]> => {
    const { data, error } = await requireSupabase()
      .from('events')
      .select('*')
      .eq('user_id', userId)
      .order('starts_at', { ascending: true })
    if (error) throw new Error(error.message)
    return (data ?? []) as CalendarEvent[]
  }, [userId])

  const createEvent = useCallback(
    async (draft: EventDraft) => {
      const { error } = await requireSupabase()
        .from('events')
        .insert({ ...draft, user_id: userId })
      if (error) throw new Error(error.message)
      await reload()
    },
    [userId, reload],
  )

  /**
   * 반복 일정에서 scope='this'는 원본을 건드리지 않고 해당 회차의 예외 행만 남긴다.
   * scope='all'은 원본 자체를 수정한다.
   */
  const updateEvent = useCallback(
    async (occurrence: Occurrence, draft: EventDraft, scope: EditScope) => {
      const supabase = requireSupabase()

      if (occurrence.isRecurring && scope === 'this') {
        const { error } = await supabase.from('event_exceptions').upsert(
          {
            event_id: occurrence.eventId,
            user_id: userId,
            occurrence_start: occurrence.occurrenceStart,
            is_cancelled: false,
            title: draft.title,
            starts_at: draft.starts_at,
            ends_at: draft.ends_at,
          },
          { onConflict: 'event_id,occurrence_start' },
        )
        if (error) throw new Error(error.message)
      } else {
        const { error } = await supabase
          .from('events')
          .update(draft)
          .eq('id', occurrence.eventId)
        if (error) throw new Error(error.message)
      }
      await reload()
    },
    [userId, reload],
  )

  const deleteEvent = useCallback(
    async (occurrence: Occurrence, scope: EditScope) => {
      const supabase = requireSupabase()

      if (occurrence.isRecurring && scope === 'this') {
        const { error } = await supabase.from('event_exceptions').upsert(
          {
            event_id: occurrence.eventId,
            user_id: userId,
            occurrence_start: occurrence.occurrenceStart,
            is_cancelled: true,
          },
          { onConflict: 'event_id,occurrence_start' },
        )
        if (error) throw new Error(error.message)
      } else {
        const { error } = await supabase
          .from('events')
          .delete()
          .eq('id', occurrence.eventId)
        if (error) throw new Error(error.message)
      }
      await reload()
    },
    [userId, reload],
  )

  /** 드래그로 옮겼을 때처럼 시간만 바뀌는 경우 */
  const moveOccurrence = useCallback(
    async (occurrence: Occurrence, start: Date, end: Date, scope: EditScope) => {
      const supabase = requireSupabase()

      if (occurrence.isRecurring && scope === 'this') {
        const { error } = await supabase.from('event_exceptions').upsert(
          {
            event_id: occurrence.eventId,
            user_id: userId,
            occurrence_start: occurrence.occurrenceStart,
            is_cancelled: false,
            starts_at: start.toISOString(),
            ends_at: end.toISOString(),
          },
          { onConflict: 'event_id,occurrence_start' },
        )
        if (error) throw new Error(error.message)
      } else {
        const { error } = await supabase
          .from('events')
          .update({ starts_at: start.toISOString(), ends_at: end.toISOString() })
          .eq('id', occurrence.eventId)
        if (error) throw new Error(error.message)
      }
      await reload()
    },
    [userId, reload],
  )

  return {
    events,
    occurrences,
    loading,
    error,
    reload,
    createEvent,
    createEvents,
    fetchAllEvents,
    updateEvent,
    deleteEvent,
    moveOccurrence,
  }
}
