import { handle, unavailable } from './api.mjs'
import { prune } from './standings.mjs'

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env)
    } catch {
      return unavailable()
    }
  },
  async scheduled(event, env) {
    await prune(env.DB, event.scheduledTime)
  },
}
