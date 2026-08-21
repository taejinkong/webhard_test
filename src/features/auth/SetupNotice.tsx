export default function SetupNotice() {
  return (
    <main className="flex min-h-full items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div className="w-full max-w-lg space-y-4 rounded-2xl border border-amber-200 bg-white p-8 dark:border-amber-900 dark:bg-slate-900">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
          Supabase 설정이 필요합니다
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          아래 두 값이 빌드에 주입되지 않았습니다. 로컬에서는{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">.env.local</code>
          , 배포에서는 저장소 <strong>Settings → Variables</strong> 에 등록합니다.
        </p>
        <ul className="space-y-1 font-mono text-xs text-slate-700 dark:text-slate-300">
          <li>VITE_SUPABASE_URL</li>
          <li>VITE_SUPABASE_ANON_KEY</li>
        </ul>
      </div>
    </main>
  )
}
