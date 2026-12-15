export const eventBusRepositorySymbol = Symbol.for('EventBusRepository')

export interface BusEvent {
  /** The chain the event belongs to. Events are published under `event.<chainId>.<name>`. */
  chainId: number
  name: string
  /** Id of the request the event was produced for, to correlate it with other events and logs. */
  requestId?: string
  body: unknown
}

/**
 * Publishes events to the event bus the backend services publish theirs to.
 *
 * Events are observational: `publish` returns at once and never throws, and an event that cannot
 * be delivered is dropped.
 */
export interface EventBusRepository {
  publish(event: BusEvent): void
}

export class EventBusRepositoryNoop implements EventBusRepository {
  publish(): void {
    // No event bus configured
  }
}
