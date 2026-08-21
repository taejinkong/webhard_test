import { describe, expect, it } from 'vitest'
import { eventsToIcs, icsToDrafts } from './ics'
import type { CalendarEvent } from '@/types/db'

function makeEvent(over: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'evt-1',
    user_id: 'user-1',
    title: '팀 회의',
    description: null,
    location: null,
    starts_at: new Date(Date.UTC(2026, 7, 3, 1, 0)).toISOString(),
    ends_at: new Date(Date.UTC(2026, 7, 3, 2, 0)).toISOString(),
    all_day: false,
    color: 'blue',
    rrule: null,
    created_at: new Date(Date.UTC(2026, 7, 1)).toISOString(),
    updated_at: new Date(Date.UTC(2026, 7, 1)).toISOString(),
    ...over,
  }
}

describe('내보내기', () => {
  it('VCALENDAR 골격을 갖춘다', () => {
    const ics = eventsToIcs([makeEvent()])
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true)
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('DTSTART:20260803T010000Z')
  })

  it('반복 규칙을 RRULE로 내보낸다', () => {
    expect(eventsToIcs([makeEvent({ rrule: 'FREQ=WEEKLY' })])).toContain('RRULE:FREQ=WEEKLY')
  })

  it('쉼표·줄바꿈을 이스케이프한다', () => {
    const ics = eventsToIcs([makeEvent({ description: '준비물: 노트북, 충전기\n2층 회의실' })])
    expect(ics).toContain('\\,')
    expect(ics).toContain('\\n')
  })

  it('75옥텟이 넘는 줄은 접는다', () => {
    const ics = eventsToIcs([makeEvent({ title: '아주 긴 제목 '.repeat(12) })])
    for (const line of ics.split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    }
  })
})

describe('가져오기', () => {
  it('내보낸 결과를 그대로 되읽는다', () => {
    const original = makeEvent({
      title: '팀 회의, 주간',
      location: '2층 회의실',
      description: '안건\n1. 배포',
      rrule: 'FREQ=WEEKLY',
    })
    const { drafts, skipped } = icsToDrafts(eventsToIcs([original]))

    expect(skipped).toBe(0)
    expect(drafts).toHaveLength(1)
    expect(drafts[0].title).toBe('팀 회의, 주간')
    expect(drafts[0].location).toBe('2층 회의실')
    expect(drafts[0].description).toBe('안건\n1. 배포')
    expect(drafts[0].rrule).toBe('FREQ=WEEKLY')
    expect(drafts[0].starts_at).toBe(original.starts_at)
    expect(drafts[0].ends_at).toBe(original.ends_at)
  })

  it('종일 일정을 종일로 되읽는다', () => {
    const allDay = makeEvent({
      all_day: true,
      starts_at: new Date(2026, 7, 3).toISOString(),
      ends_at: new Date(2026, 7, 5).toISOString(),
    })
    const { drafts } = icsToDrafts(eventsToIcs([allDay]))
    expect(drafts[0].all_day).toBe(true)
    expect(new Date(drafts[0].starts_at).getDate()).toBe(3)
    expect(new Date(drafts[0].ends_at).getDate()).toBe(5)
  })

  it('여러 일정을 모두 읽는다', () => {
    const ics = eventsToIcs([makeEvent({ id: 'a' }), makeEvent({ id: 'b', title: '점심' })])
    expect(icsToDrafts(ics).drafts).toHaveLength(2)
  })

  it('DTEND가 없으면 한 시간으로 본다', () => {
    const { drafts } = icsToDrafts(
      ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'SUMMARY:점심', 'DTSTART:20260803T030000Z', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'),
    )
    const span = new Date(drafts[0].ends_at).getTime() - new Date(drafts[0].starts_at).getTime()
    expect(span).toBe(60 * 60 * 1000)
  })

  it('제목이나 시작 시각이 없는 항목은 건너뛴다', () => {
    const { drafts, skipped } = icsToDrafts(
      [
        'BEGIN:VCALENDAR',
        'BEGIN:VEVENT', 'DTSTART:20260803T030000Z', 'END:VEVENT',
        'BEGIN:VEVENT', 'SUMMARY:제목만', 'END:VEVENT',
        'BEGIN:VEVENT', 'SUMMARY:정상', 'DTSTART:20260803T030000Z', 'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n'),
    )
    expect(drafts).toHaveLength(1)
    expect(skipped).toBe(2)
  })

  it('접힌 줄을 다시 편다', () => {
    const { drafts } = icsToDrafts(
      ['BEGIN:VEVENT', 'SUMMARY:앞부분', ' 뒷부분', 'DTSTART:20260803T030000Z', 'END:VEVENT'].join('\r\n'),
    )
    expect(drafts[0].title).toBe('앞부분뒷부분')
  })

  it('VEVENT가 없으면 빈 결과를 준다', () => {
    expect(icsToDrafts('BEGIN:VCALENDAR\r\nEND:VCALENDAR').drafts).toHaveLength(0)
  })
})
