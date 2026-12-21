import { randomBytes } from 'node:crypto'
import { Readable } from 'node:stream'
import guest from '../netlify/functions/guest.js'
import admin from '../netlify/functions/admin-orders.js'

export function developmentApi(env) {
  if (env.VITE_USE_EMULATORS === 'true') {
    process.env.MWS_FIREBASE_PROJECT = 'demo-mwscoffee'
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
    process.env.MWS_GUEST_SECRET ??= env.MWS_GUEST_SECRET || randomBytes(32).toString('hex')
  }
  if (env.MWS_GUEST_SECRET) process.env.MWS_GUEST_SECRET ??= env.MWS_GUEST_SECRET
  return {
    name: 'mws-api',
    configureServer(server) {
      server.middlewares.use(async (incoming, outgoing, next) => {
        const handler = incoming.url?.startsWith('/api/guest/') ? guest
          : incoming.url?.startsWith('/api/admin/') ? admin : null
        if (!handler) return next()
        const body = ['GET', 'HEAD'].includes(incoming.method) ? {} : { body: Readable.toWeb(incoming), duplex: 'half' }
        const request = new Request(`http://${incoming.headers.host}${incoming.url}`, {
          method: incoming.method, headers: new Headers(incoming.headers), ...body,
        })
        const response = await handler(request)
        outgoing.writeHead(response.status, Object.fromEntries(response.headers))
        outgoing.end(Buffer.from(await response.arrayBuffer()))
      })
    },
  }
}
