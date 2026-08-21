import { useRef, useState } from 'react'
import { eventsToIcs, icsToDrafts } from '@/lib/ics'
import type { CalendarEvent } from '@/types/db'
import type { EventDraft } from './useEvents'

interface Props {
  fetchAllEvents: () => Promise<CalendarEvent[]>
  createEvents: (drafts: EventDraft[]) => Promise<void>
  onMessage: (message: string) => void
}

const buttonClass =
  'rounded-lg border border-slate-300 px-3 py-1.5 text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'

export default function IcsButtons({ fetchAllEvents, createEvents, onMessage }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function exportIcs() {
    setBusy(true)
    try {
      const events = await fetchAllEvents()
      if (events.length === 0) {
        onMessage('내보낼 일정이 없습니다.')
        return
      }
      const blob = new Blob([eventsToIcs(events)], {
        type: 'text/calendar;charset=utf-8',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `schedule-${new Date().toISOString().slice(0, 10)}.ics`
      link.click()
      URL.revokeObjectURL(url)
      onMessage(`${events.length}건을 내보냈습니다.`)
    } catch (e) {
      onMessage(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function importIcs(file: File) {
    setBusy(true)
    try {
      const { drafts, skipped } = icsToDrafts(await file.text())
      if (drafts.length === 0) {
        onMessage('읽을 수 있는 일정이 없습니다.')
        return
      }
      await createEvents(drafts)
      onMessage(
        skipped > 0
          ? `${drafts.length}건을 가져왔습니다. ${skipped}건은 형식이 맞지 않아 건너뛰었습니다.`
          : `${drafts.length}건을 가져왔습니다.`,
      )
    } catch (e) {
      onMessage(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
      // 같은 파일을 다시 고를 수 있도록 값을 비운다.
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <>
      <button onClick={exportIcs} disabled={busy} className={buttonClass}>
        내보내기
      </button>
      <button
        onClick={() => fileInput.current?.click()}
        disabled={busy}
        className={buttonClass}
      >
        가져오기
      </button>
      <input
        ref={fileInput}
        type="file"
        accept=".ics,text/calendar"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void importIcs(file)
        }}
      />
    </>
  )
}
