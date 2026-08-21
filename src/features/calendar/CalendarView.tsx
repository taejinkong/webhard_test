import { useCallback, useRef } from 'react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import listPlugin from '@fullcalendar/list'
import interactionPlugin from '@fullcalendar/interaction'
import koLocale from '@fullcalendar/core/locales/ko'
import type {
  DatesSetArg,
  EventChangeArg,
  EventClickArg,
  EventInput,
} from '@fullcalendar/core'
import type { Occurrence } from '@/lib/recurrence'
import { EVENT_COLORS } from './colors'

interface Props {
  occurrences: Occurrence[]
  onRangeChange: (start: Date, end: Date) => void
  onSelectSlot: (start: Date, end: Date, allDay: boolean) => void
  onSelectOccurrence: (occurrence: Occurrence) => void
  onMove: (occurrence: Occurrence, start: Date, end: Date) => void
}

export default function CalendarView({
  occurrences,
  onRangeChange,
  onSelectSlot,
  onSelectOccurrence,
  onMove,
}: Props) {
  const ref = useRef<FullCalendar>(null)

  const events: EventInput[] = occurrences.map((occ) => ({
    id: occ.key,
    title: occ.title,
    start: occ.start,
    end: occ.end,
    allDay: occ.allDay,
    backgroundColor: EVENT_COLORS[occ.color].bg,
    borderColor: EVENT_COLORS[occ.color].bg,
    extendedProps: { occurrence: occ },
  }))

  const handleDatesSet = useCallback(
    (arg: DatesSetArg) => onRangeChange(arg.start, arg.end),
    [onRangeChange],
  )

  const handleEventClick = useCallback(
    (arg: EventClickArg) => {
      onSelectOccurrence(arg.event.extendedProps.occurrence as Occurrence)
    },
    [onSelectOccurrence],
  )

  const handleDrop = useCallback(
    // eventDrop과 eventResize는 인자 타입이 다르지만 둘 다 EventChangeArg를 확장한다.
    (arg: EventChangeArg) => {
      const occ = arg.event.extendedProps.occurrence as Occurrence
      const start = arg.event.start
      const end = arg.event.end
      if (!start) {
        arg.revert()
        return
      }
      // 시간 그리드에서 옮기면 종료 시각이 비어 올 수 있다. 원래 소요 시간을 유지한다.
      const duration = occ.end.getTime() - occ.start.getTime()
      onMove(occ, start, end ?? new Date(start.getTime() + duration))
    },
    [onMove],
  )

  return (
    <div className="fc-host h-full">
      <FullCalendar
        ref={ref}
        plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
        initialView="dayGridMonth"
        locale={koLocale}
        height="100%"
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: 'dayGridMonth,timeGridWeek,listWeek',
        }}
        buttonText={{ today: '오늘', month: '월', week: '주', list: '목록' }}
        events={events}
        editable
        selectable
        selectMirror
        dayMaxEvents={3}
        nowIndicator
        slotMinTime="06:00:00"
        slotMaxTime="24:00:00"
        firstDay={0}
        datesSet={handleDatesSet}
        eventClick={handleEventClick}
        eventDrop={handleDrop}
        eventResize={handleDrop}
        select={(arg) => onSelectSlot(arg.start, arg.end, arg.allDay)}
        noEventsText="이 기간에 일정이 없습니다"
      />
    </div>
  )
}
