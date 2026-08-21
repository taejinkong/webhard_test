import type { CalendarEvent } from '@/types/db'
import type { EventDraft } from '@/features/calendar/useEvents'

/**
 * RFC 5545 (.ics) 입출력.
 * 다른 캘린더 앱과 주고받기 위한 것이라 표준 규칙을 그대로 따른다.
 */

const PRODID = '-//webhard//일정 스케쥴러//KO'

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** 절대 시각 → 20260821T030000Z */
function toIcsUtc(d: Date): string {
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  )
}

/** 종일 일정은 시각 없이 날짜만 쓴다(VALUE=DATE). 로컬 날짜 기준. */
function toIcsDate(d: Date): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

function unescapeText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\;/g, ';')
    .replace(/\\\\/g, '\\')
}

/** 한 줄은 75옥텟을 넘으면 안 되므로 접는다. 이어지는 줄은 공백으로 시작한다. */
function foldLine(line: string): string[] {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 75) return [line]

  const out: string[] = []
  let current = ''
  let currentBytes = 0
  // 한글은 문자당 3바이트라 문자 단위로 세야 중간이 잘리지 않는다.
  for (const ch of line) {
    const size = new TextEncoder().encode(ch).length
    const limit = out.length === 0 ? 75 : 74
    if (currentBytes + size > limit) {
      out.push(current)
      current = ch
      currentBytes = size
    } else {
      current += ch
      currentBytes += size
    }
  }
  if (current) out.push(current)
  return out.map((l, i) => (i === 0 ? l : ` ${l}`))
}

export function eventsToIcs(events: CalendarEvent[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
  ]

  for (const event of events) {
    const start = new Date(event.starts_at)
    const end = new Date(event.ends_at)

    lines.push('BEGIN:VEVENT')
    lines.push(`UID:${event.id}@webhard`)
    lines.push(`DTSTAMP:${toIcsUtc(new Date(event.updated_at))}`)

    if (event.all_day) {
      lines.push(`DTSTART;VALUE=DATE:${toIcsDate(start)}`)
      lines.push(`DTEND;VALUE=DATE:${toIcsDate(end)}`)
    } else {
      lines.push(`DTSTART:${toIcsUtc(start)}`)
      lines.push(`DTEND:${toIcsUtc(end)}`)
    }

    lines.push(`SUMMARY:${escapeText(event.title)}`)
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`)
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`)
    if (event.rrule) lines.push(`RRULE:${event.rrule}`)
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return lines.flatMap(foldLine).join('\r\n') + '\r\n'
}

/** 접힌 줄을 원래대로 편다. */
function unfold(text: string): string[] {
  const raw = text.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  for (const line of raw) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && out.length > 0) {
      out[out.length - 1] += line.slice(1)
    } else {
      out.push(line)
    }
  }
  return out
}

/** 20260821T030000Z / 20260821T120000 / 20260821 */
function parseIcsDate(value: string): { date: Date; dateOnly: boolean } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value.trim())
  if (!m) return null
  const [, y, mo, d, h, mi, s, z] = m

  if (!h) {
    return { date: new Date(+y, +mo - 1, +d), dateOnly: true }
  }
  const date = z
    ? new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s))
    : new Date(+y, +mo - 1, +d, +h, +mi, +s)
  return { date, dateOnly: false }
}

export interface ImportResult {
  drafts: EventDraft[]
  skipped: number
}

export function icsToDrafts(text: string): ImportResult {
  const lines = unfold(text)
  const drafts: EventDraft[] = []
  let skipped = 0

  let current: Record<string, string> | null = null

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed === 'BEGIN:VEVENT') {
      current = {}
      continue
    }
    if (trimmed === 'END:VEVENT') {
      if (current) {
        const draft = toDraft(current)
        if (draft) drafts.push(draft)
        else skipped += 1
      }
      current = null
      continue
    }
    if (!current) continue

    const colon = trimmed.indexOf(':')
    if (colon === -1) continue
    // DTSTART;VALUE=DATE 처럼 파라미터가 붙으므로 이름과 파라미터를 나눠 둔다.
    const rawName = trimmed.slice(0, colon)
    const value = trimmed.slice(colon + 1)
    const name = rawName.split(';')[0].toUpperCase()
    current[name] = value
    if (rawName.toUpperCase().includes('VALUE=DATE')) current[`${name}_DATEONLY`] = '1'
  }

  return { drafts, skipped }
}

function toDraft(fields: Record<string, string>): EventDraft | null {
  const title = fields.SUMMARY ? unescapeText(fields.SUMMARY) : ''
  if (!title.trim()) return null

  const start = fields.DTSTART ? parseIcsDate(fields.DTSTART) : null
  if (!start) return null

  const parsedEnd = fields.DTEND ? parseIcsDate(fields.DTEND) : null
  const allDay = start.dateOnly || fields.DTSTART_DATEONLY === '1'

  // DTEND가 없으면 종일은 하루, 시간 일정은 한 시간으로 본다.
  const end =
    parsedEnd?.date ??
    new Date(start.date.getTime() + (allDay ? 24 * 60 * 60 * 1000 : 60 * 60 * 1000))

  if (end < start.date) return null

  return {
    title: title.trim(),
    description: fields.DESCRIPTION ? unescapeText(fields.DESCRIPTION) : null,
    location: fields.LOCATION ? unescapeText(fields.LOCATION) : null,
    starts_at: start.date.toISOString(),
    ends_at: end.toISOString(),
    all_day: allDay,
    color: 'blue',
    rrule: fields.RRULE ? fields.RRULE.trim() : null,
  }
}
