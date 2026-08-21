import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/**
 * Supabase가 설정되기 전에도 앱이 흰 화면 대신 안내 문구를 띄울 수 있도록,
 * 클라이언트 생성 실패를 던지지 않고 null로 표현한다.
 */
export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        // 기본값 'implicit'은 토큰을 URL fragment(#access_token=...)로 돌려주는데,
        // 해시 라우팅과 같은 자리를 다투어 서로 깨진다.
        // PKCE는 ?code=... 쿼리로 돌아오므로 충돌이 없다.
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

/** supabase가 설정되었음을 확인한 지점에서만 호출한다. */
export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Supabase가 설정되지 않았습니다. VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY를 확인하세요.',
    )
  }
  return supabase
}

/** OAuth·매직링크가 돌아올 주소. GitHub Pages 서브패스를 그대로 반영한다. */
export function authRedirectUrl() {
  return new URL(import.meta.env.BASE_URL, window.location.origin).toString()
}
