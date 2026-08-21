import type { EventColor } from '@/types/db'

/** 캘린더 칩에 쓰는 색. 라이트/다크 모두에서 흰 글자가 읽히도록 고른 값. */
export const EVENT_COLORS: Record<EventColor, { bg: string; label: string }> = {
  blue: { bg: '#3b6fd4', label: '파랑' },
  green: { bg: '#2e8b6b', label: '초록' },
  amber: { bg: '#b8791f', label: '주황' },
  rose: { bg: '#c04463', label: '분홍' },
  violet: { bg: '#7357c9', label: '보라' },
  slate: { bg: '#5b6675', label: '회색' },
}

export const COLOR_KEYS = Object.keys(EVENT_COLORS) as EventColor[]
