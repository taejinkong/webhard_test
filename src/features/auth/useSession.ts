import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

export type SessionState =
  | { status: 'loading' }
  | { status: 'unconfigured' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; session: Session }

/** 현재 로그인 세션을 구독한다. 토큰 갱신·로그아웃도 여기서 반영된다. */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>(() =>
    supabase ? { status: 'loading' } : { status: 'unconfigured' },
  )

  useEffect(() => {
    if (!supabase) return

    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setState(
        data.session
          ? { status: 'signed-in', session: data.session }
          : { status: 'signed-out' },
      )
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setState(
        session ? { status: 'signed-in', session } : { status: 'signed-out' },
      )
    })

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  return state
}
