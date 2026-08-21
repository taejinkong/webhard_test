import { describe, expect, it } from 'vitest'
import { expandEvents, type Occurrence } from './recurrence'
import type { CalendarEvent, EventException } from '@/types/db'

/** 로컬 벽시계 기준으로 Date를 만든다 (테스트 가독성용). */
function local(y: number, m: number, d: number, h = 0, min = 0): Date {
  return new Date(y, m - 1, d, h, min)
}

function makeEvent(over: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'evt-1',
    user_id: 'user-1',
    title: '팀 회의',
    description: null,
    location: null,
    starts_at: local(2026, 8, 3, 10, 0).toISOString(),
    ends_at: local(2026, 8, 3, 11, 0).toISOString(),
    all_day: false,
    color: 'blue',
    rrule: null,
    created_at: local(2026, 8, 1).toISOString(),
    updated_at: local(2026, 8, 1).toISOString(),
    ...over,
  }
}

function makeException(over: Partial<EventException> = {}): EventException {
  return {
    id: 'ex-1',
    event_id: 'evt-1',
    user_id: 'user-1',
    occurrence_start: local(2026, 8, 17, 10, 0).toISOString(),
    is_cancelled: false,
    title: null,
    starts_at: null,
    ends_at: null,
    created_at: local(2026, 8, 1).toISOString(),
    ...over,
  }
}

const AUG = { start: local(2026, 8, 1), end: local(2026, 9, 1) }

function expand(
  events: CalendarEvent[],
  exceptions: EventException[] = [],
  range = AUG,
): Occurrence[] {
  return expandEvents(events, exceptions, range.start, range.end)
}

describe('단발 일정', () => {
  it('기간 안에 있으면 한 번 나온다', () => {
    const out = expand([makeEvent()])
    expect(out).toHaveLength(1)
    expect(out[0].isRecurring).toBe(false)
    expect(out[0].start).toEqual(local(2026, 8, 3, 10, 0))
  })

  it('기간 밖이면 나오지 않는다', () => {
    const out = expand([
      makeEvent({
        starts_at: local(2026, 7, 3, 10, 0).toISOString(),
        ends_at: local(2026, 7, 3, 11, 0).toISOString(),
      }),
    ])
    expect(out).toHaveLength(0)
  })

  it('기간 경계에 걸치면 포함된다', () => {
    const out = expand([
      makeEvent({
        starts_at: local(2026, 7, 31, 22, 0).toISOString(),
        ends_at: local(2026, 8, 1, 2, 0).toISOString(),
      }),
    ])
    expect(out).toHaveLength(1)
  })
})

describe('반복 일정', () => {
  const weekly = makeEvent({ rrule: 'FREQ=WEEKLY' })

  it('매주 반복은 기간 안의 모든 월요일에 생긴다', () => {
    // 2026-08-03 은 월요일 → 3, 10, 17, 24, 31
    const out = expand([weekly])
    expect(out.map((o) => o.start.getDate())).toEqual([3, 10, 17, 24, 31])
    expect(out.every((o) => o.isRecurring)).toBe(true)
  })

  it('회차마다 원본의 소요 시간을 유지한다', () => {
    const out = expand([weekly])
    for (const occ of out) {
      expect(occ.end.getTime() - occ.start.getTime()).toBe(60 * 60 * 1000)
    }
  })

  it('회차마다 시각이 벽시계 기준으로 고정된다', () => {
    const out = expand([weekly])
    expect(out.every((o) => o.start.getHours() === 10)).toBe(true)
  })

  it('평일 반복은 주말을 건너뛴다', () => {
    const out = expand([makeEvent({ rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' })], [], {
      start: local(2026, 8, 3),
      end: local(2026, 8, 10),
    })
    expect(out.map((o) => o.start.getDate())).toEqual([3, 4, 5, 6, 7])
  })

  it('깨진 규칙이면 반복을 포기하고 원본만 보여준다', () => {
    const out = expand([makeEvent({ rrule: '이건 규칙이 아님' })])
    expect(out).toHaveLength(1)
  })
})

describe('회차 예외', () => {
  const weekly = makeEvent({ rrule: 'FREQ=WEEKLY' })

  it('취소된 회차만 빠지고 나머지는 남는다', () => {
    const out = expand([weekly], [makeException({ is_cancelled: true })])
    expect(out.map((o) => o.start.getDate())).toEqual([3, 10, 24, 31])
  })

  it('수정된 회차는 제목과 시각이 바뀐다', () => {
    const out = expand(
      [weekly],
      [
        makeException({
          title: '팀 회의 (장소 변경)',
          starts_at: local(2026, 8, 17, 14, 0).toISOString(),
          ends_at: local(2026, 8, 17, 15, 30).toISOString(),
        }),
      ],
    )
    const changed = out.find((o) => o.start.getDate() === 17)
    expect(changed?.title).toBe('팀 회의 (장소 변경)')
    expect(changed?.start.getHours()).toBe(14)
    expect(changed?.isOverridden).toBe(true)
    expect(out.filter((o) => o.isOverridden)).toHaveLength(1)
  })

  it('다른 일정의 예외는 적용되지 않는다', () => {
    const out = expand(
      [weekly],
      [makeException({ event_id: 'evt-other', is_cancelled: true })],
    )
    expect(out).toHaveLength(5)
  })
})

describe('정렬', () => {
  it('시작 시각 오름차순으로 나온다', () => {
    const out = expand([
      makeEvent({ id: 'b', starts_at: local(2026, 8, 20, 9).toISOString(), ends_at: local(2026, 8, 20, 10).toISOString() }),
      makeEvent({ id: 'a', starts_at: local(2026, 8, 5, 9).toISOString(), ends_at: local(2026, 8, 5, 10).toISOString() }),
    ])
    expect(out.map((o) => o.eventId)).toEqual(['a', 'b'])
  })
})
