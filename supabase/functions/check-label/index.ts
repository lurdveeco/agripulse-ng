// check-label: Gemini Vision reads the product label → labelCheck verdict.
import { handleCheckLabel } from '../_shared/handlers.ts'
import { adminClient, geminiDeps, serveJson } from '../_shared/http.ts'

const db = adminClient()

serveJson((body) =>
  handleCheckLabel(body, {
    ...geminiDeps(),
    insertLabelCheck: async (row) => {
      const { error } = await db.from('label_checks').insert(row)
      if (error) throw new Error(error.message)
    },
  }),
)
