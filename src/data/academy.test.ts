import { describe, expect, it } from 'vitest'
import { ACADEMY_UI, QUIZ, SAFE_SPRAY, SCOUT_W, SPOT_EARLY, SPOT_GENERIC } from './academy'
import { SAMPLES } from './samples'

const LANGS = ['en', 'pcm', 'yo', 'ha', 'ig'] as const

describe('Farmer Academy content', () => {
  const lessons = [...Object.values(SPOT_EARLY), SPOT_GENERIC, SCOUT_W, SAFE_SPRAY]

  it('every lesson has a title and body in all 5 languages', () => {
    for (const l of lessons) for (const lang of LANGS) {
      expect(l.title[lang].length).toBeGreaterThan(5)
      expect(l.body[lang].length).toBeGreaterThan(40)
    }
  })

  it('each sample disease has a spot-early lesson', () => {
    for (const s of SAMPLES) expect(SPOT_EARLY[s.preset.disease]).toBeDefined()
  })

  it('quiz has 3 questions, translated, with a valid answer', () => {
    expect(QUIZ).toHaveLength(3)
    for (const q of QUIZ) {
      expect(q.answer).toBeGreaterThanOrEqual(0)
      expect(q.answer).toBeLessThan(q.options.length)
      for (const lang of LANGS) {
        expect(q.q[lang]).toBeTruthy()
        for (const o of q.options) expect(o[lang]).toBeTruthy()
      }
    }
  })

  it('UI strings exist in all languages', () => {
    for (const v of Object.values(ACADEMY_UI)) for (const lang of LANGS) expect(v[lang]).toBeTruthy()
  })
})
