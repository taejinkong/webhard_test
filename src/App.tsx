const supabaseConfigured =
  Boolean(import.meta.env.VITE_SUPABASE_URL) &&
  Boolean(import.meta.env.VITE_SUPABASE_ANON_KEY)

export default function App() {
  return (
    <main className="flex min-h-full flex-col items-center justify-center gap-6 bg-white p-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">일정 스케쥴러</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          배포 파이프라인 확인용 페이지 (M0)
        </p>
      </div>

      <dl className="w-full max-w-sm space-y-2 rounded-xl border border-slate-200 p-5 text-sm dark:border-slate-800">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-600 dark:text-slate-400">빌드</dt>
          <dd className="font-medium">정상</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-600 dark:text-slate-400">자산 경로</dt>
          <dd className="font-mono text-xs">{import.meta.env.BASE_URL}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-600 dark:text-slate-400">Supabase 설정</dt>
          <dd className={supabaseConfigured ? 'font-medium text-emerald-600 dark:text-emerald-400' : 'font-medium text-amber-600 dark:text-amber-400'}>
            {supabaseConfigured ? '연결됨' : '미설정'}
          </dd>
        </div>
      </dl>
    </main>
  )
}
