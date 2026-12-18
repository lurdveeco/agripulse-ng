/** "How I built this with AI agents": pure helpers for the build log page. */

export interface BuildLogEntry {
  time: string
  prompt_to_agent: string
  what_agent_did: string
  how_i_checked: string
  what_i_fixed_or_decided: string
}

export interface EvalRow {
  image: string
  expected: string
  agent_answer: string
  correct: boolean
  confidence: number
}

export interface TestSummary {
  passed: number
  failed: number
  total: number
  ran_at?: string
}

const LOG_KEYS: (keyof BuildLogEntry)[] = ['time', 'prompt_to_agent', 'what_agent_did', 'how_i_checked', 'what_i_fixed_or_decided']

/** Keep only well-formed rows, so a typo in the JSON can't blank the page. */
export function cleanLog(raw: unknown): BuildLogEntry[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (r): r is BuildLogEntry => !!r && typeof r === 'object' && LOG_KEYS.every((k) => typeof (r as Record<string, unknown>)[k] === 'string'),
  )
}

export function cleanEval(raw: unknown): EvalRow[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (r): r is EvalRow =>
      !!r &&
      typeof r === 'object' &&
      typeof r.image === 'string' &&
      typeof r.expected === 'string' &&
      typeof r.agent_answer === 'string' &&
      typeof r.correct === 'boolean' &&
      typeof r.confidence === 'number',
  )
}

/** "173/173 passing", or a clear "not run yet". */
export function testBadge(t: Partial<TestSummary> | null | undefined): { label: string; ok: boolean; ran: boolean } {
  if (!t || typeof t.total !== 'number' || t.total <= 0 || typeof t.passed !== 'number') {
    return { label: 'Not run yet', ok: false, ran: false }
  }
  const failed = typeof t.failed === 'number' ? t.failed : t.total - t.passed
  return { label: failed === 0 ? `${t.passed}/${t.total} passing` : `${failed} failing · ${t.passed}/${t.total} passing`, ok: failed === 0, ran: true }
}

export function accuracy(rows: EvalRow[]): { correct: number; total: number; pct: number | null } {
  const correct = rows.filter((r) => r.correct).length
  return { correct, total: rows.length, pct: rows.length ? Math.round((correct / rows.length) * 100) : null }
}

/** Plain-text export for the "Copy build log" button (pastes well into a README or a form). */
export function toMarkdown(entries: BuildLogEntry[], tests?: Partial<TestSummary> | null, evals: EvalRow[] = []): string {
  const lines = ['# How I built AgriPulse NG with AI agents', '']
  const b = testBadge(tests)
  lines.push(`Unit tests: ${b.label}`)
  const a = accuracy(evals)
  if (a.pct !== null) lines.push(`Accuracy check: ${a.correct}/${a.total} correct (${a.pct}%)`)
  lines.push('')
  if (entries.length === 0) lines.push('(No build log entries yet.)')
  for (const e of entries) {
    lines.push(
      `## ${e.time}`,
      `- Prompt to agent: ${e.prompt_to_agent}`,
      `- What the agent did: ${e.what_agent_did}`,
      `- How I checked: ${e.how_i_checked}`,
      `- What I fixed or decided: ${e.what_i_fixed_or_decided}`,
      '',
    )
  }
  if (evals.length) {
    lines.push('## Accuracy check', '', '| Image | Expected | Agent answer | Correct? | Confidence |', '|---|---|---|---|---|')
    for (const r of evals) lines.push(`| ${r.image} | ${r.expected} | ${r.agent_answer} | ${r.correct ? 'Yes' : 'No'} | ${r.confidence}% |`)
  }
  return lines.join('\n').trimEnd() + '\n'
}
