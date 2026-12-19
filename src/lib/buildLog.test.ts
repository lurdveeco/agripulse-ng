import { describe, expect, it } from 'vitest'
import { accuracy, cleanEval, cleanLog, testBadge, toMarkdown } from './buildLog'
import buildLog from '../data/buildLog.json'
import template from '../data/buildLog.template.json'

const entry = {
  time: '2026-12-18 11:40',
  prompt_to_agent: 'Write sprayWindow tests',
  what_agent_did: 'Wrote 16 tests',
  how_i_checked: 'Ran vitest',
  what_i_fixed_or_decided: 'Kept night as 19:00 to 07:00',
}

describe('build log', () => {
  it('ships only well-formed entries, with a valid template row', () => {
    expect(buildLog.length).toBeGreaterThan(0)
    expect(cleanLog(buildLog)).toEqual(buildLog)
    expect(cleanLog([template])).toHaveLength(1)
  })

  it('drops malformed rows instead of crashing', () => {
    expect(cleanLog('nope')).toEqual([])
    expect(cleanLog([entry, { time: 1 }, null])).toEqual([entry])
    expect(cleanEval([{ image: 'a', expected: 'b', agent_answer: 'b', correct: 'yes', confidence: 90 }])).toEqual([])
  })

  it('shows the test badge from real results', () => {
    expect(testBadge({ passed: 173, failed: 0, total: 173 })).toEqual({ label: '173/173 passing', ok: true, ran: true })
    expect(testBadge({ passed: 170, failed: 3, total: 173 }).ok).toBe(false)
    expect(testBadge(null)).toEqual({ label: 'Not run yet', ok: false, ran: false })
  })

  it('computes accuracy', () => {
    const rows = [
      { image: 'a.jpg', expected: 'X', agent_answer: 'X', correct: true, confidence: 90 },
      { image: 'b.jpg', expected: 'Y', agent_answer: 'Z', correct: false, confidence: 55 },
    ]
    expect(accuracy(rows)).toEqual({ correct: 1, total: 2, pct: 50 })
    expect(accuracy([]).pct).toBeNull()
  })

  it('exports markdown for copying', () => {
    const md = toMarkdown([entry], { passed: 5, failed: 0, total: 5 })
    expect(md).toContain('Unit tests: 5/5 passing')
    expect(md).toContain('## 2026-12-18 11:40')
    expect(md).toContain('- What I fixed or decided: Kept night as 19:00 to 07:00')
    expect(toMarkdown([])).toContain('(No build log entries yet.)')
  })
})
