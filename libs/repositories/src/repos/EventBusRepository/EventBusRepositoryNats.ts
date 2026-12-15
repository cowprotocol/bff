import { logger } from '@cowprotocol/shared'
import { BusEvent, EventBusRepository } from './EventBusRepository'

/** Version of the envelope, as in `crates/event-bus-dto` of cowprotocol/services. */
const ENVELOPE_VERSION = 'v1'

/** The part of the NATS JetStream client this repository uses. */
export interface JetStreamPublisher {
  publish(subject: string, payload: string): Promise<unknown>
}

export class EventBusRepositoryNats implements EventBusRepository {
  private jetStream: JetStreamPublisher | null = null

  /** @param connecting resolves once NATS is reachable; events published before that are dropped */
  constructor(connecting: Promise<JetStreamPublisher>) {
    connecting
      .then((jetStream) => {
        this.jetStream = jetStream
        logger.info('[EventBusRepositoryNats] Connected to NATS')
      })
      .catch((error) => {
        logger.warn({ err: error }, '[EventBusRepositoryNats] Cannot connect to NATS, events will be dropped')
      })
  }

  publish({ chainId, name, requestId, body }: BusEvent): void {
    const subject = `event.${chainId}.${name}`

    if (!this.jetStream) {
      logger.debug(`[EventBusRepositoryNats] Not connected to NATS, dropping ${subject}`)
      return
    }

    try {
      // The envelope the backend services wrap their events in
      const envelope = { version: ENVELOPE_VERSION, timestamp: new Date().toISOString(), requestId, body }

      this.jetStream.publish(subject, JSON.stringify(envelope)).catch((error) => logFailure(subject, error))
    } catch (error) {
      logFailure(subject, error)
    }
  }
}

function logFailure(subject: string, error: unknown): void {
  // Nobody answers a publish to a subject no stream listens on, which the client reports as
  // JetStream not being enabled. Expected for the chains the backend has no stream for.
  if (error instanceof Error && error.name === 'JetStreamNotEnabled') {
    logger.debug(`[EventBusRepositoryNats] No stream for ${subject}, event dropped`)
    return
  }

  logger.warn({ err: error }, `[EventBusRepositoryNats] Failed to publish ${subject}`)
}
