// mark-visited: DEMO ONLY. No auth in this prototype, so anyone with the URL
// can mark a report visited. A real deployment needs extension-officer sign-in.
import { handleMarkVisited } from '../_shared/handlers.ts'
import { adminClient, serveJson } from '../_shared/http.ts'

const db = adminClient()

serveJson((body) =>
  handleMarkVisited(body, {
    markVisited: async (id) => {
      const { data, error } = await db.from('farm_reports').update({ status: 'visited' }).eq('id', id).select('id')
      if (error) throw new Error(error.message)
      return (data?.length ?? 0) > 0
    },
  }),
)
