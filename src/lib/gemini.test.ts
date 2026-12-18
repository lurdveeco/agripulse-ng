import { describe, expect, it } from 'vitest'
import {
  buildGeminiRequest,
  DIAGNOSIS_SCHEMA,
  diagnosisPrompt,
  geminiUrl,
  normaliseLabelRead,
  parseDataUrl,
  parseGeminiJson,
} from './gemini'
import { validateDiagnosis } from './validateDiagnosis'
import { SAMPLES } from '../data/samples'

describe('gemini helpers', () => {
  it('uses the model name, default gemini-2.5-flash, and strips unsafe characters', () => {
    expect(geminiUrl(undefined)).toMatch(/models\/gemini-2\.5-flash:generateContent$/)
    expect(geminiUrl('gemini-3.5-flash')).toMatch(/models\/gemini-3\.5-flash:generateContent$/)
    expect(geminiUrl('../evil?x=1')).toMatch(/models\/\.\.evilx1:generateContent$/)
  })

  it('parses image data URLs only', () => {
    expect(parseDataUrl('data:image/jpeg;base64,QUJD')).toEqual({ mimeType: 'image/jpeg', base64: 'QUJD' })
    expect(parseDataUrl('data:text/html;base64,QUJD')).toBeNull()
    expect(parseDataUrl('https://example.com/a.jpg')).toBeNull()
  })

  it('builds a strict JSON request with the schema and the image', () => {
    const req = buildGeminiRequest('hi', { mimeType: 'image/jpeg', base64: 'QUJD' }, DIAGNOSIS_SCHEMA)
    expect(req.generationConfig.responseMimeType).toBe('application/json')
    expect(req.generationConfig.responseSchema).toBe(DIAGNOSIS_SCHEMA)
    expect(req.contents[0].parts[1]).toEqual({ inline_data: { mime_type: 'image/jpeg', data: 'QUJD' } })
    expect(req.generationConfig).toHaveProperty('thinkingConfig')
    expect(buildGeminiRequest('hi', { mimeType: 'image/png', base64: 'A' }, {}, 'gemini-2.5-pro').generationConfig).not.toHaveProperty('thinkingConfig')
  })

  it('schema requires every field validateDiagnosis needs', () => {
    expect(DIAGNOSIS_SCHEMA.required).toEqual(expect.arrayContaining(['confidence', 'severity', 'lesions', 'organic', 'chemical', 'messages']))
  })

  it('prompt includes place and crop, and caps the note', () => {
    const p = diagnosisPrompt({ crop: 'Maize', lga: 'Oyun', state: 'Kwara', note: 'x'.repeat(1000) })
    expect(p).toContain('Oyun, Kwara')
    expect(p).toContain('Maize')
    expect(p).not.toContain('x'.repeat(301))
  })

  it('extracts JSON from a response, including fenced JSON', () => {
    const preset = SAMPLES[0].preset
    const res = { candidates: [{ content: { parts: [{ text: '```json\n' + JSON.stringify(preset) + '\n```' }] } }] }
    const parsed = parseGeminiJson(res)
    expect(validateDiagnosis(parsed, 'gemini').ok).toBe(true)
  })

  it('throws a short reason on blocked, empty or invalid responses', () => {
    expect(() => parseGeminiJson({ promptFeedback: { blockReason: 'SAFETY' } })).toThrow(/blocked/)
    expect(() => parseGeminiJson({ candidates: [{ finishReason: 'MAX_TOKENS' }] })).toThrow(/no text \(MAX_TOKENS\)/)
    expect(() => parseGeminiJson({ candidates: [{ content: { parts: [{ text: '{oops' }] } }] })).toThrow(/invalid JSON/)
  })

  it('normalises label reads', () => {
    expect(normaliseLabelRead({ readable: false })).toBeNull()
    const r = normaliseLabelRead({ readable: true, productName: '  Mancozeb  80% WP ', nafdacNumber: '', expiryDate: 42 })
    expect(r?.productName).toBe('Mancozeb 80% WP')
    expect(r?.nafdacNumber).toBeNull()
    expect(r?.expiryDate).toBeNull()
  })
})
