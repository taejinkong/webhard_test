import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { requireSupabase } from '@/lib/supabase'
import type { Occurrence } from '@/lib/recurrence'
import CalendarView from '@/features/calendar/CalendarView'
import EventDialog, { type DialogTarget } from '@/features/calendar/EventDialog'
import IcsButtons from '@/features/calendar/IcsButtons'
import { useEvents, type EditScope, type EventDraft } from '@/features/calendar/useEvents'
import TodoPanel from '@/features/todos/TodoPanel'
import { useTodos } from '@/features/todos/useTodos'

interface Props {
  session: Session
}

/** 현재 달 전후로 넉넉히 잡은 초기 조회 범위. datesSet이 곧 실제 범위로 덮어쓴다. */
function initialRange() {
  const now = new Date()
  return {
    start: new Date(now.getFullYear(), now.getMonth() - 1, 1),
    end: new Date(now.getFullYear(), now.getMonth() + 2, 1),
  }
}

export default function AppShell({ session }: Props) {
  const userId = session.user.id
  const [range, setRange] = useState(initialRange)
  const [dialog, setDialog] = useState<DialogTarget | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const {
    events,
    occurrences,
    loading,
    error,
    createEvent,
    createEvents,
    fetchAllEvents,
    updateEvent,
    deleteEvent,
    moveOccurrence,
  } = useEvents(userId, range)

  const todos = useTodos(userId)

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const handleRangeChange = useCallback((start: Date, end: Date) => {
    setRange((prev) =>
      prev.start.getTime() === start.getTime() && prev.end.getTime() === end.getTime()
        ? prev
        : { start, end },
    )
  }, [])

  const openNew = useCallback((start: Date, end: Date, allDay = false) => {
    setDialog({
      occurrence: null,
      source: null,
      defaultStart: start,
      defaultEnd: end,
      defaultAllDay: allDay,
    })
  }, [])

  const openExisting = useCallback(
    (occurrence: Occurrence) => {
      setDialog({
        occurrence,
        source: events.find((e) => e.id === occurrence.eventId) ?? null,
        defaultStart: occurrence.start,
        defaultEnd: occurrence.end,
        defaultAllDay: occurrence.allDay,
      })
    },
    [events],
  )

  async function handleSave(draft: EventDraft, scope: EditScope) {
    if (dialog?.occurrence) await updateEvent(dialog.occurrence, draft, scope)
    else await createEvent(draft)
  }

  async function handleDelete(scope: EditScope) {
    if (dialog?.occurrence) await deleteEvent(dialog.occurrence, scope)
  }

  const handleQuickAdd = useCallback(() => {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1)
    openNew(start, new Date(start.getTime() + 60 * 60 * 1000))
  }, [openNew])

  // 다이얼로그가 떠 있을 때는 단축키를 받지 않는다 (Esc는 다이얼로그가 직접 처리).
  useEffect(() => {
    if (dialog) return
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        handleQuickAdd()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog, handleQuickAdd])

  return (
    <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-950">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-baseline gap-2">
          <h1 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            일정 스케쥴러
          </h1>
          {loading && (
            <span className="text-xs text-slate-400 dark:text-slate-500">불러오는 중…</span>
          )}
        </div>
        <div className="flex items-center gap-2 text-sm">
          <button
            onClick={handleQuickAdd}
            title="단축키 N"
            className="rounded-lg bg-slate-900 px-3 py-1.5 font-medium text-white transition hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-300"
          >
            일정 추가
          </button>
          <span className="hidden items-center gap-2 md:flex">
            <IcsButtons
              fetchAllEvents={fetchAllEvents}
              createEvents={createEvents}
              onMessage={setNotice}
            />
          </span>
          <span className="hidden text-slate-500 sm:inline dark:text-slate-400">
            {session.user.email}
          </span>
          <button
            onClick={() => requireSupabase().auth.signOut()}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            로그아웃
          </button>
        </div>
      </header>

      {error && (
        <p className="shrink-0 bg-rose-50 px-4 py-2 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">
          일정을 불러오지 못했습니다: {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="shrink-0 bg-slate-100 px-4 py-2 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {notice}
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="min-h-[26rem] flex-1 p-3 lg:p-4">
          <CalendarView
            occurrences={occurrences}
            onRangeChange={handleRangeChange}
            onSelectSlot={openNew}
            onSelectOccurrence={openExisting}
            onMove={(occ, start, end) => {
              void moveOccurrence(occ, start, end, occ.isRecurring ? 'this' : 'all')
            }}
          />
        </div>

        <TodoPanel
          todos={todos.todos}
          loading={todos.loading}
          error={todos.error}
          onAdd={todos.addTodo}
          onToggle={(t) => void todos.toggleTodo(t)}
          onRemove={(t) => void todos.removeTodo(t)}
        />
      </div>

      {dialog && (
        <EventDialog
          key={dialog.occurrence?.key ?? 'new'}
          target={dialog}
          onClose={() => setDialog(null)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  )
}
