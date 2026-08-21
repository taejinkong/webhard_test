/**
 * Supabase가 돌려주는 영어 오류를 사용자가 다음 행동을 알 수 있는 문장으로 바꾼다.
 * 매칭에 실패하면 원문을 그대로 보여준다 — 삼키는 것보다 낫다.
 */
const RULES: { match: RegExp; message: string }[] = [
  {
    match: /email rate limit exceeded/i,
    message:
      '메일 발송 한도를 초과했습니다. 무료 플랜은 시간당 2통까지입니다. 1시간 뒤에 다시 시도하거나 Google 로그인을 사용하세요.',
  },
  {
    match: /you can only request this after (\d+) seconds/i,
    message: '방금 요청했습니다. 잠시 후 다시 시도해 주세요.',
  },
  {
    match: /provider is not enabled/i,
    message: 'Google 로그인이 아직 연결되지 않았습니다. 이메일 링크로 로그인해 주세요.',
  },
  {
    match: /redirect_to|invalid.*redirect/i,
    message: '로그인 후 돌아올 주소가 등록되지 않았습니다. Supabase의 Redirect URLs 설정을 확인하세요.',
  },
  {
    match: /invalid api key|no api key/i,
    message: 'Supabase 키가 올바르지 않습니다. 배포 설정의 VITE_SUPABASE_ANON_KEY를 확인하세요.',
  },
  {
    match: /failed to fetch|networkerror/i,
    message: '서버에 연결하지 못했습니다. 네트워크 상태나 Supabase 프로젝트가 일시정지되지 않았는지 확인하세요.',
  },
  {
    match: /email link is invalid or has expired|token has expired/i,
    message: '로그인 링크가 만료되었거나 이미 사용되었습니다. 새 링크를 요청하세요.',
  },
]

export function toKoreanAuthError(message: string): string {
  return RULES.find((rule) => rule.match.test(message))?.message ?? message
}
