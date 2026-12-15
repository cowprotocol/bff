import { jetstream, JetStreamClient } from '@nats-io/jetstream'
import { connect } from '@nats-io/transport-node'

const natsUrl = process.env.NATS_URL

/**
 * JetStream client of the event bus, or null when NATS_URL is not set.
 *
 * A promise because the client keeps dialing until NATS answers, also for the first connection,
 * so the api starts without it. Once connected it reconnects on its own for as long as it runs.
 */
export const natsJetStream: Promise<JetStreamClient> | null = natsUrl
  ? connect({ servers: natsUrl, name: 'bff', waitOnFirstConnect: true, maxReconnectAttempts: -1 }).then((connection) =>
      jetstream(connection)
    )
  : null
