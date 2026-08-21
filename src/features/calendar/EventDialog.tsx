import { useEffect, useState } from 'react'
import type { Occurrence } from '@/lib/recurrence'
import { RECURRENCE_PRESETS } from '@/lib/recurrence'
import { addDays, fromInput, startOfDay, toDateInput, toDateTimeInput } from '@/lib/datetime'
import type { CalendarEvent, EventColor } from '@/types/db'
import type { EditScope, EventDraft } from './useEvents'
import { COLOR_KEYS, EVENT_COLORS } from './colors'

export interface DialogTarget {
  occurrence: Occurrence | null
  source: CalendarEvent | null
  defaultStart: Date
  defaultEnd: Date
  defaultAllDay: boolean
}

interface Props {
  target: DialogTarget
  onClose: () => void
  onSave: (draft: EventDraft, scope: EditScope) => Promise<void>
  onDelete: (scope: EditScope) => Promise<void>
}

const field =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-400'
const label = 'block text-xs font-medium text-slate-500 dark:text-slate-400'

export default function EventDialog({ target, onClose, onSave, onDelete }: Props) {
  const { occurrence, source } = target
  const isNew = occurrence === null
  const isRecurring = Boolean(occurrence?.isRecurring)

  const [title, setTitle] = useState(occurrence?.title ?? '')
  const [location, setLocation] = useState(source?.location ?? '')
  const [description, setDescription] = useState(source?.description ?? '')
  const [allDay, setAllDay] = useState(occurrence?.allDay ?? target.defaultAllDay)
  const [color, setColor] = useState<EventColor>(occurrence?.color ?? 'blue')
  const [rrule, setRrule] = useState(source?.rrule ?? '')
  const [scope, setScope] = useState<EditScope>('this')
  const [start, setStart] = useState(occurrence?.start ?? target.defaultStart)
  const [end, setEnd] = useState(occurrence?.end ?? target.defaultEnd)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  /**
   * 종일 일정은 ends_at에 '마지막 날 다음 날 자정'을 담는다(끝이 열린 구간).
   * 사용자에게는 마지막 날짜를 그대로 보여줘야 하므로 입출력에서 하루를 접었다 편다.
   */
  function toggleAllDay(next: boolean) {
    setAllDay(next)
    if (next) {
      const s = startOfDay(start)
      const e = startOfDay(end)
      setStart(s)
      setEnd(e > s ? e : addDays(s, 1))
    } else {
      const base = startOfDay(start)
      setStart(new Date(base.getFullYear(), base.getMonth(), base.getDate(), 9))
      setEnd(new Date(base.getFullYear(), base.getMonth(), base.getDate(), 10))
    }
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (end < start) {
      setError('종료 시각이 시작 시각보다 빠릅니다.')
      return
    }
    void run(() =>
      onSave(
        {
          title: title.trim(),
          location: location.trim() || null,
          description: description.trim() || null,
          starts_at: start.toISOString(),
          ends_at: end.toISOString(),
          all_day: allDay,
          color,
          rrule: rrule || null,
        },
        scope,
      ),
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        className="max-h-full w-full max-w-lg space-y-4 overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl"
      >
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
          {isNew ? '새 일정' : '일정 편집'}
        </h2>

        <div className="space-y-1">
          <label className={label} htmlFor="ev-title">제목</label>
          <input
            id="ev-title"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 팀 회의"
            className={field}
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => toggleAllDay(e.target.checked)}
            className="size-4 rounded accent-slate-900 dark:accent-slate-300"
          />
          종일
        </label>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className={label} htmlFor="ev-start">시작</label>
            <input
              id="ev-start"
              type={allDay ? 'date' : 'datetime-local'}
              required
              value={allDay ? toDateInput(start) : toDateTimeInput(start)}
              onChange={(e) => {
                const next = fromInput(e.target.value)
                const shift = next.getTime() - start.getTime()
                setStart(next)
                setEnd(new Date(end.getTime() + shift))
              }}
              className={field}
            />
          </div>
          <div className="space-y-1">
            <label className={label} htmlFor="ev-end">종료</label>
            <input
              id="ev-end"
              type={allDay ? 'date' : 'datetime-local'}
              required
              value={allDay ? toDateInput(addDays(end, -1)) : toDateTimeInput(end)}
              onChange={(e) => {
                const parsed = fromInput(e.target.value)
                setEnd(allDay ? addDays(parsed, 1) : parsed)
              }}
              className={field}
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className={label} htmlFor="ev-rrule">반복</label>
          <select
            id="ev-rrule"
            value={rrule}
            onChange={(e) => setRrule(e.target.value)}
            disabled={!isNew && isRecurring && scope === 'this'}
            className={`${field} disabled:opacity-50`}
          >
            {RECURRENCE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className={label} htmlFor="ev-location">장소</label>
          <input
            id="ev-location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className={field}
          />
        </div>

        <div className="space-y-1">
          <label className={label} htmlFor="ev-desc">메모</label>
          <textarea
            id="ev-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${field} resize-none`}
          />
        </div>

        <fieldset className="space-y-1">
          <legend className={label}>색</legend>
          <div className="flex gap-2 pt-1">
            {COLOR_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setColor(key)}
                aria-label={EVENT_COLORS[key].label}
                aria-pressed={color === key}
                style={{ backgroundColor: EVENT_COLORS[key].bg }}
                className={`size-7 rounded-full transition ${
                  color === key
                    ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-slate-100 dark:ring-offset-slate-900'
                    : 'opacity-70 hover:opacity-100'
                }`}
              />
            ))}
          </div>
        </fieldset>

        {isRecurring && (
          <fieldset className="space-y-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
            <legend className={label}>적용 범위</legend>
            {(['this', 'all'] as const).map((value) => (
              <label key={value} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="radio"
                  name="scope"
                  checked={scope === value}
                  onChange={() => setScope(value)}
                  className="size-4 accent-slate-900 dark:accent-slate-300"
                />
                {value === 'this' ? '이 회차만' : '모든 회차'}
              </label>
            ))}
          </fieldset>
        )}

        {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

        <div className="flex items-center justify-between gap-3 pt-2">
          {!isNew ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => onDelete(scope))}
              className="rounded-lg px-3 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950"
            >
              삭제
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-300"
            >
              {busy ? '저장 중…' : '저장'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
