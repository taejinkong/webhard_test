import type { Session } from '@supabase/supabase-js'
import { requireSupabase } from '@/lib/supabase'

interface Props {
  session: Session
}

export default function AppShell({ session }: Props) {
  const email = session.user.email ?? '알 수 없는 계정'

  return (
    <div className="flex min-h-full flex-col bg-slate-50 dark:bg-slate-950">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-base font-semibold text-slate-900 dark:text-slate-50">
          일정 스케쥴러
        </h1>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-500 dark:text-slate-400">{email}</span>
          <button
            onClick={() => requireSupabase().auth.signOut()}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            로그아웃
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-8 text-sm text-slate-500 dark:text-slate-400">
        캘린더는 M2에서 붙습니다.
      </main>
    </div>
  )
}
