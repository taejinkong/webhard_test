# 일정 스케쥴러

개인용 캘린더 + 할 일 웹앱. 정적 SPA가 브라우저에서 Supabase에 직접 접속하는 구조라 별도 서버가 없습니다.

**배포 주소**: https://taejinkong.github.io/webhard_test/

## 스택

Vite 8 · React 19 · TypeScript 7 · Tailwind CSS 4 · Supabase (Postgres + Auth) · GitHub Pages

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # Supabase URL / anon 키 입력
npm run dev
```

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 체크 + 프로덕션 빌드 (`dist/`) |
| `npm run preview` | 빌드 결과를 로컬에서 확인 |
| `npm run test` | 단위 테스트 (vitest) |

## 배포

`main`에 push하면 `.github/workflows/deploy.yml`이 빌드 후 GitHub Pages로 배포합니다.

필요한 저장소 설정:

1. **Settings > Pages > Source** 를 `GitHub Actions` 로 변경
2. **Settings > Secrets and variables > Actions > Variables** 에 등록
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

anon 키는 빌드 결과물에 포함되는 공개 값이라 secret이 아닌 variable로 관리합니다. 실제 데이터 격리는 Postgres RLS 정책이 담당하며, `service_role` 키는 이 저장소 어디에도 두지 않습니다.

## 구조

```
src/
├─ lib/          Supabase 클라이언트, 반복 일정 전개 로직
├─ features/
│  ├─ auth/      로그인, 세션
│  ├─ calendar/  캘린더 뷰, 일정 CRUD
│  └─ todos/     할 일 패널
└─ types/        DB 타입
supabase/migrations/   스키마 + RLS 정책
```

컴포넌트는 Supabase 클라이언트를 직접 호출하지 않고 `useEvents` / `useTodos` 훅을 통해서만 데이터에 접근합니다.

## 기능

- 월 / 주 / 목록 뷰, 드래그로 일정 이동·길이 조절
- 일정 생성·수정·삭제, 종일 일정, 색상 구분, 장소·메모
- 반복 일정(매일 / 매주 / 2주 / 매월 / 매년 / 평일). 회차별로 "이 회차만" 또는 "모든 회차" 수정·삭제
- 할 일 체크리스트 (지난 기한 / 오늘 / 예정 / 기한 없음 / 완료 자동 분류)
- `.ics` 내보내기·가져오기 (다른 캘린더 앱과 호환)
- 시스템 설정을 따르는 라이트/다크 테마
- 단축키: `N` 새 일정, `Esc` 닫기

## 진행 상황

- [x] **M0** 배포 파이프라인
- [x] **M1** 인증 + 스키마 (RLS)
- [x] **M2** 월 뷰 + 일정 CRUD
- [x] **M3** 주/목록 뷰 + 할 일 패널
- [x] **M4** 반복 일정 (RRULE)
- [x] **M5** .ics 입출력, 다크 모드, 단축키

> Supabase 프로젝트를 연결해야 실제 로그인과 저장이 동작합니다.
> 설정 순서는 [docs/SETUP.md](docs/SETUP.md) 참고.
