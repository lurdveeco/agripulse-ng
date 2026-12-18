import { describe, expect, it } from 'vitest'
import { phoneUrl } from './phoneUrl'

describe('phoneUrl', () => {
  it('keeps a deployed address, pointing at the app root', () => {
    expect(phoneUrl('https://agripulse.example.org/officer?x=1#a', null)).toEqual({
      url: 'https://agripulse.example.org/',
      lan: false,
      unreachable: false,
    })
  })

  it('swaps localhost for the laptop Wi-Fi address and keeps the port', () => {
    expect(phoneUrl('http://localhost:5173/build-log', '192.168.1.24')).toEqual({
      url: 'http://192.168.1.24:5173/',
      lan: true,
      unreachable: false,
    })
  })

  it('flags localhost as unreachable when no Wi-Fi address is known', () => {
    expect(phoneUrl('http://127.0.0.1:5173/', null).unreachable).toBe(true)
    expect(phoneUrl('http://localhost:5173/', 'not-an-ip').unreachable).toBe(true)
  })
})
