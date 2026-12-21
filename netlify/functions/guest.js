import { guestRequest } from '../../server/guest.js'
import { sendError } from '../../server/firestore.js'

export const config = {
  path: ['/api/guest/session', '/api/guest/orders', '/api/guest/orders/:id', '/api/guest/attempt/:id'],
  rateLimit: { windowLimit: 75, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}

export default async function handler(request) {
  try {
    return await guestRequest(request)
  } catch (error) {
    return sendError(error)
  }
}
