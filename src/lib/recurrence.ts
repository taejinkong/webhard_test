import { RRule } from 'rrule'
import type { CalendarEvent, EventColor, EventException } from '@/types/db'

/** 화면에 실제로 그려지는 일정 한 칸. 반복 일정은 회차마다 하나씩 생긴다. */
export interface Occurrence {
  /** React key 겸 회차 식별자. 단발 일정은 이벤트 id 그대로. */
  key: string
  eventId: string
  /** 원본 회차의 시작 시각(ISO). 예외 테이블과 맞물리는 키다. */
  occurrenceStart: string
  title: string
  start: Date
  end: Date
  allDay: boolean
  color: EventColor
  isRecurring: boolean
  /** 이 회차만 따로 수정된 상태인지 */
  isOverridden: boolean
}

/**
 * rrule은 시간대 개념 없이 UTC 필드로만 계산한다. 그래서 "매주 월요일 10시"를
 * 절대 시각(UTC)으로 바로 넣으면 시간대가 바뀔 때 회차가 밀린다.
 * 로컬 벽시계 값을 그대로 UTC 필드에 옮겨 담아 계산하고, 끝나면 되돌린다.
 */
function toFloating(d: Date): Date {
  return new Date(
    Date.UTC(
      d.getFullYear(),
      d.getMonth(),
      d.getDate(),
      d.getHours(),
      d.getMinutes(),
      d.getSeconds(),
    ),
  )
}

function fromFloating(d: Date): Date {
  return new Date(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds(),
  )
}

function exceptionKey(eventId: string, occurrenceStart: string): string {
  // timestamptz는 서버 표현이 다를 수 있으므로 항상 ISO로 정규화해서 비교한다.
  return `${eventId}:${new Date(occurrenceStart).toISOString()}`
}

/**
 * 지정한 기간에 걸치는 회차를 모두 펼친다.
 * 반복 규칙을 DB에 미리 펼쳐 두지 않기 때문에, 보이는 기간에 대해서만 여기서 전개한다.
 */
export function expandEvents(
  events: CalendarEvent[],
  exceptions: EventException[],
  rangeStart: Date,
  rangeEnd: Date,
): Occurrence[] {
  const byKey = new Map<string, EventException>()
  for (const ex of exceptions) {
    byKey.set(exceptionKey(ex.event_id, ex.occurrence_start), ex)
  }

  const out: Occurrence[] = []

  for (const event of events) {
    const start = new Date(event.starts_at)
    const end = new Date(event.ends_at)
    const durationMs = end.getTime() - start.getTime()

    if (!event.rrule) {
      if (start < rangeEnd && end > rangeStart) {
        out.push({
          key: event.id,
          eventId: event.id,
          occurrenceStart: start.toISOString(),
          title: event.title,
          start,
          end,
          allDay: event.all_day,
          color: event.color,
          isRecurring: false,
          isOverridden: false,
        })
      }
      continue
    }

    let rule: RRule
    try {
      rule = new RRule({
        ...RRule.parseString(event.rrule),
        dtstart: toFloating(start),
      })
    } catch {
      // 규칙이 깨졌다면 반복을 포기하고 원본 일정만 보여준다. 화면 전체가 죽는 것보다 낫다.
      if (start < rangeEnd && end > rangeStart) {
        out.push({
          key: event.id,
          eventId: event.id,
          occurrenceStart: start.toISOString(),
          title: event.title,
          start,
          end,
          allDay: event.all_day,
          color: event.color,
          isRecurring: true,
          isOverridden: false,
        })
      }
      continue
    }

    // 기간 시작 전에 시작해 기간 안까지 이어지는 회차도 잡으려면 지속시간만큼 앞에서부터 훑는다.
    const searchFrom = new Date(rangeStart.getTime() - Math.max(durationMs, 0))

    for (const floating of rule.between(
      toFloating(searchFrom),
      toFloating(rangeEnd),
      true,
    )) {
      const occStart = fromFloating(floating)
      const occStartIso = occStart.toISOString()
      const ex = byKey.get(exceptionKey(event.id, occStartIso))

      if (ex?.is_cancelled) continue

      const actualStart = ex?.starts_at ? new Date(ex.starts_at) : occStart
      const actualEnd = ex?.ends_at
        ? new Date(ex.ends_at)
        : new Date(actualStart.getTime() + durationMs)

      if (actualStart >= rangeEnd || actualEnd <= rangeStart) continue

      out.push({
        key: `${event.id}:${occStartIso}`,
        eventId: event.id,
        occurrenceStart: occStartIso,
        title: ex?.title ?? event.title,
        start: actualStart,
        end: actualEnd,
        allDay: event.all_day,
        color: event.color,
        isRecurring: true,
        isOverridden: Boolean(ex),
      })
    }
  }

  return out.sort((a, b) => a.start.getTime() - b.start.getTime())
}

/** 반복 주기 프리셋 → RRULE 문자열 */
export const RECURRENCE_PRESETS = [
  { value: '', label: '반복 안 함' },
  { value: 'FREQ=DAILY', label: '매일' },
  { value: 'FREQ=WEEKLY', label: '매주' },
  { value: 'FREQ=WEEKLY;INTERVAL=2', label: '2주마다' },
  { value: 'FREQ=MONTHLY', label: '매월' },
  { value: 'FREQ=YEARLY', label: '매년' },
  { value: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', label: '평일마다' },
] as const

export function describeRrule(rrule: string | null): string {
  if (!rrule) return '반복 안 함'
  const preset = RECURRENCE_PRESETS.find((p) => p.value === rrule)
  if (preset) return preset.label
  try {
    return new RRule(RRule.parseString(rrule)).toText()
  } catch {
    return '사용자 지정 반복'
  }
}
