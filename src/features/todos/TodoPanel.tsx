import { useMemo, useState } from 'react'
import { isSameDay, toDateInput } from '@/lib/datetime'
import type { Todo } from '@/types/db'

interface Props {
  todos: Todo[]
  loading: boolean
  error: string | null
  onAdd: (title: string, dueDate: string | null) => Promise<void>
  onToggle: (todo: Todo) => void
  onRemove: (todo: Todo) => void
}

type Group = { label: string; items: Todo[] }

function groupTodos(todos: Todo[]): Group[] {
  const today = new Date()
  const open = todos.filter((t) => !t.done)
  const done = todos.filter((t) => t.done)

  const overdue: Todo[] = []
  const dueToday: Todo[] = []
  const upcoming: Todo[] = []
  const someday: Todo[] = []

  for (const t of open) {
    if (!t.due_date) someday.push(t)
    else {
      const due = new Date(`${t.due_date}T00:00`)
      if (isSameDay(due, today)) dueToday.push(t)
      else if (due < today) overdue.push(t)
      else upcoming.push(t)
    }
  }

  return [
    { label: '지난 기한', items: overdue },
    { label: '오늘', items: dueToday },
    { label: '예정', items: upcoming },
    { label: '기한 없음', items: someday },
    { label: '완료', items: done },
  ].filter((g) => g.items.length > 0)
}

export default function TodoPanel({ todos, loading, error, onAdd, onToggle, onRemove }: Props) {
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [busy, setBusy] = useState(false)
  const groups = useMemo(() => groupTodos(todos), [todos])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    setBusy(true)
    try {
      await onAdd(trimmed, dueDate || null)
      setTitle('')
      setDueDate('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <aside className="flex h-full flex-col gap-4 overflow-y-auto border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:w-80 lg:border-l">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">할 일</h2>

      <form onSubmit={submit} className="space-y-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="할 일 추가"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-400"
        />
        <div className="flex gap-2">
          <input
            type="date"
            value={dueDate}
            min={toDateInput(new Date(2000, 0, 1))}
            onChange={(e) => setDueDate(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-400"
          />
          <button
            type="submit"
            disabled={busy || !title.trim()}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-300"
          >
            추가
          </button>
        </div>
      </form>

      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-400">불러오는 중…</p>
      ) : groups.length === 0 ? (
        <p className="text-sm text-slate-400 dark:text-slate-500">
          아직 할 일이 없습니다.
        </p>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.label} className="space-y-1.5">
              <h3 className="text-xs font-medium tracking-wide text-slate-400 uppercase dark:text-slate-500">
                {group.label}
              </h3>
              <ul className="space-y-1">
                {group.items.map((todo) => (
                  <li key={todo.id} className="group flex items-start gap-2 rounded-lg px-1 py-1 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <input
                      type="checkbox"
                      checked={todo.done}
                      onChange={() => onToggle(todo)}
                      aria-label={todo.title}
                      className="mt-0.5 size-4 shrink-0 rounded accent-slate-900 dark:accent-slate-300"
                    />
                    <span
                      className={`flex-1 text-sm ${
                        todo.done
                          ? 'text-slate-400 line-through dark:text-slate-600'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {todo.title}
                      {todo.due_date && !todo.done && (
                        <span className="ml-1.5 text-xs text-slate-400">{todo.due_date}</span>
                      )}
                    </span>
                    <button
                      onClick={() => onRemove(todo)}
                      aria-label={`${todo.title} 삭제`}
                      className="shrink-0 px-1 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:text-rose-500 focus:opacity-100 dark:text-slate-600"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </aside>
  )
}
