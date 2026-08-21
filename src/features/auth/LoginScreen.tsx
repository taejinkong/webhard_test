import { useState } from 'react'
import { authRedirectUrl, requireSupabase } from '@/lib/supabase'
import { toKoreanAuthError } from './authErrors'

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent'; email: string }
  | { kind: 'error'; message: string }

export default function LoginScreen() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  async function signInWithEmail(e: React.FormEvent) {
    e.preventDefault()
    setStatus({ kind: 'sending' })
    const { error } = await requireSupabase().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: authRedirectUrl() },
    })
    setStatus(
      error
        ? { kind: 'error', message: toKoreanAuthError(error.message) }
        : { kind: 'sent', email },
    )
  }

  async function signInWithGoogle() {
    setStatus({ kind: 'sending' })
    const { error } = await requireSupabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: authRedirectUrl() },
    })
    if (error) setStatus({ kind: 'error', message: toKoreanAuthError(error.message) })
  }

  return (
    <main className="flex min-h-full items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div className="w-full max-w-sm space-y-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            일정 스케쥴러
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            로그인하면 어느 기기에서든 같은 일정을 봅니다.
          </p>
        </header>

        {status.kind === 'sent' ? (
          <p className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            <strong className="font-medium">{status.email}</strong> 으로 로그인
            링크를 보냈습니다. 메일함을 확인하세요.
          </p>
        ) : (
          <form onSubmit={signInWithEmail} className="space-y-3">
            <label htmlFor="email" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              이메일
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-400"
            />
            <button
              type="submit"
              disabled={status.kind === 'sending'}
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-300"
            >
              {status.kind === 'sending' ? '보내는 중…' : '로그인 링크 받기'}
            </button>
          </form>
        )}

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          또는
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <button
          onClick={signInWithGoogle}
          disabled={status.kind === 'sending'}
          className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Google로 계속하기
        </button>

        {status.kind === 'error' && (
          <p className="text-sm text-rose-600 dark:text-rose-400">{status.message}</p>
        )}
      </div>
    </main>
  )
}
