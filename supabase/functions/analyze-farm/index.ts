// analyze-farm: Gemini diagnosis (or a built-in preset) → validate → save report.
import { handleAnalyze } from '../_shared/handlers.ts'
import { adminClient, geminiDeps, serveJson } from '../_shared/http.ts'

const db = adminClient()

serveJson((body) =>
  handleAnalyze(body, {
    ...geminiDeps(),
    insertReport: async (row, priv) => {
      const { data, error } = await db.from('farm_reports').insert(row).select('id').single()
      if (error) throw new Error(error.message)
      const { error: e2 } = await db.from('farm_report_private').insert({ report_id: data.id, ...priv })
      if (e2) console.error('private insert failed', e2.message)
      return { id: data.id as string }
    },
  }),
)
