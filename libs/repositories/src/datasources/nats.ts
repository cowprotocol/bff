import { jetstream, JetStreamClient } from '@nats-io/jetstream'
import { connect } from '@nats-io/transport-node'

let natsJetStream: Promise<JetStreamClient> | undefined

/**
 * JetStream client of the event bus, or null when NATS_URL is not set.
 *
 * Connects on the first call rather than on import, so only the apps that publish events open a
 * connection, and a connection that fails rejects a promise its caller handles.
 *
 * A promise because the client keeps dialing until NATS answers, also for the first connection,
 * so the api starts without it. Once connected it reconnects on its own for as long as it runs.
 */
export function getNatsJetStream(): Promise<JetStreamClient> | null {
  const natsUrl = process.env.NATS_URL
  if (!natsUrl) {
    return null
  }

  natsJetStream ??= connect({
    servers: natsUrl,
    name: 'bff',
    waitOnFirstConnect: true,
    maxReconnectAttempts: -1,
  }).then((connection) => jetstream(connection))

  return natsJetStream
}
