import { describe, expect, it } from 'vitest'
import { toKoreanAuthError } from './authErrors'

describe('인증 오류 번역', () => {
  it('발송 한도 초과를 안내한다', () => {
    const out = toKoreanAuthError('email rate limit exceeded')
    expect(out).toContain('시간당 2통')
    expect(out).toContain('Google')
  })

  it('provider 미설정을 안내한다', () => {
    expect(toKoreanAuthError('Unsupported provider: provider is not enabled')).toContain(
      'Google 로그인이 아직 연결되지 않았습니다',
    )
  })

  it('만료된 링크를 안내한다', () => {
    expect(toKoreanAuthError('Email link is invalid or has expired')).toContain('새 링크')
  })

  it('모르는 오류는 원문을 그대로 남긴다', () => {
    expect(toKoreanAuthError('something unexpected')).toBe('something unexpected')
  })
})
