import { useSession } from '@/features/auth/useSession'
import LoginScreen from '@/features/auth/LoginScreen'
import SetupNotice from '@/features/auth/SetupNotice'
import AppShell from '@/features/shell/AppShell'

export default function App() {
  const state = useSession()

  switch (state.status) {
    case 'unconfigured':
      return <SetupNotice />
    case 'loading':
      return (
        <div className="flex min-h-full items-center justify-center bg-slate-50 text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">
          불러오는 중…
        </div>
      )
    case 'signed-out':
      return <LoginScreen />
    case 'signed-in':
      return <AppShell session={state.session} />
  }
}
