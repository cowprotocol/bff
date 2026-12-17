import Fastify from 'fastify'
import { app } from './app/app'
import { logger } from '@cowprotocol/shared'
import { startAffiliateProgramExportPoller } from './app/affiliateProgramExportPoller'

const host = process.env.HOST ?? 'localhost'
const port = process.env.PORT ? Number(process.env.PORT) : 3001

// Instantiate Fastify with some config
export const server = Fastify({
  logger,
  // The id ingress-nginx gives each request, so the BFF's log lines and the events it publishes carry
  // the id of the ingress logs and the backend services. Generated when the header is missing.
  requestIdHeader: 'x-request-id',
})

// Register your application as a normal plugin.
server.register(app)

const stopAffiliateProgramExportPoller = startAffiliateProgramExportPoller()
server.addHook('onClose', async () => {
  await stopAffiliateProgramExportPoller?.()
})

// Start listening.
server.listen({ port, host }, (err) => {
  if (err) {
    server.log.error(err)
    process.exit(1)
  } else {
    server.log.info(`[ ready ] http://${host}:${port}`)
  }
})
