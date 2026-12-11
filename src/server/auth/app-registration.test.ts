import { afterEach, describe, expect, it, vi } from 'vitest'
import { validateAppDetails, validateParticipatingApp } from '@/server/auth/app-registration'

const HOST_ERROR = 'ホストは親ドメインか、その直下のサブドメインである必要があります'

describe('validateParticipatingApp host', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('accepts the apex and a direct child under the parent domain', () => {
    vi.stubEnv('PARENT_DOMAIN', 'example.com')
    vi.stubEnv('WEBAUTHN_ORIGIN', 'https://auth.example.com')

    expect(
      validateParticipatingApp({
        id: 'site',
        name: '頂点',
        origin: 'https://example.com',
        redirectUris: ['https://example.com/callback']
      })
    ).toEqual({
      ok: true,
      value: {
        id: 'site',
        name: '頂点',
        origin: 'https://example.com',
        redirectUris: ['https://example.com/callback']
      }
    })

    expect(
      validateParticipatingApp({
        id: 'board',
        name: '直下',
        origin: 'https://app.example.com',
        redirectUris: ['https://app.example.com/callback']
      }).ok
    ).toBe(true)
  })

  it('rejects the localhost apex', () => {
    vi.stubEnv('PARENT_DOMAIN', 'localhost')
    vi.stubEnv('WEBAUTHN_ORIGIN', 'http://auth.localhost:3000')

    expect(
      validateParticipatingApp({
        id: 'site',
        name: '頂点',
        origin: 'http://localhost:4000',
        redirectUris: ['http://localhost:4000/callback']
      })
    ).toEqual({ ok: false, error: HOST_ERROR })
  })

  it('rejects the auth server host', () => {
    vi.stubEnv('PARENT_DOMAIN', 'example.com')
    vi.stubEnv('WEBAUTHN_ORIGIN', 'https://auth.example.com')

    expect(
      validateParticipatingApp({
        id: 'site',
        name: '認証',
        origin: 'https://auth.example.com',
        redirectUris: ['https://auth.example.com/callback']
      })
    ).toEqual({ ok: false, error: '認証サーバーと同じホストは登録できません' })
  })
})

const REDIRECT_ERROR = '戻り先 URL はアプリのオリジンと一致し、クエリとフラグメントは使えません'

describe('redirect URI paths', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('stores a path as an absolute URL and keeps one copy of the same destination', () => {
    vi.stubEnv('PARENT_DOMAIN', 'example.com')
    vi.stubEnv('WEBAUTHN_ORIGIN', 'https://auth.example.com')

    expect(
      validateParticipatingApp({
        id: 'board',
        name: '直下',
        origin: 'https://app.example.com',
        redirectUris: ['/callback', 'https://app.example.com/callback', '/auth/callback']
      })
    ).toEqual({
      ok: true,
      value: {
        id: 'board',
        name: '直下',
        origin: 'https://app.example.com',
        redirectUris: ['https://app.example.com/callback', 'https://app.example.com/auth/callback']
      }
    })
  })

  it('rejects a redirect value without a leading slash when registering', () => {
    vi.stubEnv('PARENT_DOMAIN', 'example.com')
    vi.stubEnv('WEBAUTHN_ORIGIN', 'https://auth.example.com')

    expect(
      validateParticipatingApp({
        id: 'board',
        name: '直下',
        origin: 'https://app.example.com',
        redirectUris: ['callback']
      })
    ).toEqual({ ok: false, error: REDIRECT_ERROR })
  })

  it('stores a path against the existing origin when updating', () => {
    expect(
      validateAppDetails('https://app.example.com', {
        name: '直下',
        redirectUris: ['/callback', 'https://app.example.com/callback']
      })
    ).toEqual({
      ok: true,
      value: {
        name: '直下',
        redirectUris: ['https://app.example.com/callback']
      }
    })

    expect(
      validateAppDetails('https://app.example.com', {
        name: '直下',
        redirectUris: ['//evil.example/callback']
      })
    ).toEqual({ ok: false, error: REDIRECT_ERROR })
  })
})
