# Supabase 연결 설정

코드는 이미 배포되어 있고, 아래 설정만 마치면 로그인과 저장이 동작합니다.
브라우저 콘솔 작업이라 직접 하셔야 하는 부분입니다.

---

## 1. Supabase 프로젝트 만들기

1. https://supabase.com/dashboard 에서 **New project**
2. 입력 화면에서:

   | 항목 | 값 |
   | --- | --- |
   | Organization | 기본값 그대로 |
   | GitHub (optional) | **연결하지 않음** — SQL Editor로 직접 실행합니다 |
   | Project name | `webhard-scheduler` |
   | Database password | **Generate a password** 로 만들어 비밀번호 관리자에 보관 |
   | Region | **Northeast Asia (Seoul)** |
   | Enable Data API | **켬** — supabase-js가 브라우저에서 직접 호출합니다 |
   | Automatically expose new tables | **끔** — 마이그레이션이 필요한 권한을 직접 부여합니다 |
   | Enable automatic RLS | **켬** |

3. 생성까지 1~2분 걸립니다

> 무료 티어 프로젝트는 **1주일간 요청이 없으면 자동으로 일시정지**됩니다.
> 정지되면 대시보드에서 Restore를 누르면 됩니다.

## 2. 스키마 만들기

1. 왼쪽 메뉴 **SQL Editor** → **New query**
2. 저장소의 [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql) 내용을 통째로 붙여넣고 **Run**
3. `Success. No rows returned` 이 뜨면 성공

확인: **Table Editor** 에 `profiles` / `events` / `event_exceptions` / `todos` 네 테이블이 보이고,
각 테이블 이름 옆에 **RLS enabled** 표시가 있어야 합니다. 없으면 데이터가 공개 상태이니 다시 실행하세요.

## 3. API 키 확인

**Project Settings → API** 에서 두 값을 복사합니다.

| 항목 | 쓸 값 |
| --- | --- |
| Project URL | `https://xxxxx.supabase.co` |
| API Keys → `anon` `public` | `eyJ...` 로 시작하는 긴 문자열 |

> `service_role` 키는 **절대 복사하지 마세요.** 프론트엔드나 저장소 어디에도 들어가면 안 됩니다.
> RLS를 통째로 무시하는 키입니다.

## 4. 로그인 주소 등록

**Authentication → URL Configuration**

| 항목 | 값 |
| --- | --- |
| Site URL | `https://taejinkong.github.io/webhard_test/` |
| Redirect URLs | `https://taejinkong.github.io/webhard_test/`<br>`http://localhost:5173/webhard_test/` |

두 번째 항목은 로컬 개발용입니다. 이걸 빼면 로컬에서 로그인 링크가 튕깁니다.

## 5. Google 로그인 연결

### 5-1. Google Cloud에서 OAuth 클라이언트 만들기

1. https://console.cloud.google.com 에서 프로젝트 생성 (또는 기존 것 선택)
2. **APIs & Services → OAuth consent screen**
   - User Type: **External**
   - 앱 이름·지원 이메일만 채우고 저장 (테스트 모드로 두면 등록한 계정만 로그인됩니다)
3. **APIs & Services → Credentials → Create Credentials → OAuth client ID**
   - Application type: **Web application**
   - **Authorized redirect URIs** 에 아래 한 줄을 추가 (`xxxxx`는 본인 프로젝트 ref)

     ```
     https://xxxxx.supabase.co/auth/v1/callback
     ```

     ⚠️ 여기 들어가는 건 GitHub Pages 주소가 아니라 **Supabase 주소**입니다. 가장 흔한 실수입니다.
4. 만들어진 **Client ID** 와 **Client Secret** 을 복사

### 5-2. Supabase에 등록

**Authentication → Providers → Google** 을 켜고 위 두 값을 넣은 뒤 저장합니다.

## 6. 배포에 값 주입

GitHub 저장소 **Settings → Secrets and variables → Actions → Variables** 탭에서 **New repository variable** 두 개:

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | 3단계의 Project URL |
| `VITE_SUPABASE_ANON_KEY` | 3단계의 anon 키 |

Secrets가 아니라 **Variables** 탭입니다. anon 키는 어차피 빌드 결과물에 공개되는 값이라
secret으로 감춰봐야 로그만 지저분해지고 보안 이득이 없습니다.

등록 후 **Actions → Deploy to GitHub Pages → Run workflow** 로 재배포하면 반영됩니다.

## 7. 로컬 개발

```bash
cp .env.example .env.local
# .env.local 에 같은 두 값 입력
npm run dev
```

---

## 확인 체크리스트

설정을 마치면 https://taejinkong.github.io/webhard_test/ 에서:

- [ ] "Supabase 설정이 필요합니다" 대신 **로그인 화면**이 뜬다
- [ ] Google 로그인 또는 이메일 링크로 로그인된다
- [ ] 일정을 만들고 **새로고침해도 남아 있다**
- [ ] 반복 일정을 만들고 한 회차만 삭제했을 때 나머지 회차는 남는다
- [ ] **다른 계정으로 로그인하면 앞 계정의 일정이 보이지 않는다** ← RLS가 실제로 동작하는지 확인하는 항목

마지막 항목이 실패하면 2단계 SQL이 제대로 실행되지 않은 것입니다. 데이터가 공개 상태이니
바로 알려주세요.

## 잘 안 될 때

| 증상 | 원인 |
| --- | --- |
| 로그인 후 빈 화면으로 돌아옴 | 4단계 Redirect URLs에 주소가 없음 |
| Google 로그인에서 `redirect_uri_mismatch` | 5-1의 redirect URI를 GitHub Pages 주소로 넣음 (Supabase 주소여야 함) |
| 일정이 저장은 되는데 안 보임 | RLS 정책 누락 — 2단계 SQL 재실행 |
| 이메일 링크가 안 옴 | 무료 티어 발송 한도(시간당 2통) 초과. 잠시 후 재시도 |
| 갑자기 전부 실패 | 무료 프로젝트 일시정지 — 대시보드에서 Restore |
