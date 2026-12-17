import { logger } from '@cowprotocol/shared'
import { EventBusRepositoryNats, JetStreamPublisher } from './EventBusRepositoryNats'

const EVENT = {
  chainId: 1,
  name: 'slippageTolerance',
  requestId: '3e2b2e98f4cf8cce1e1f97629c552d0d',
  body: { baseToken: '0xbase', quoteToken: '0xquote', slippageBps: 12 },
}

/** Lets the promise callbacks of the repository run */
const settle = () => new Promise((resolve) => setImmediate(resolve))

async function connected(publish: JetStreamPublisher['publish'] = jest.fn().mockResolvedValue({})) {
  const repository = new EventBusRepositoryNats(Promise.resolve({ publish }))
  await settle()
  return { repository, publish: publish as jest.Mock }
}

describe('EventBusRepositoryNats', () => {
  let warn: jest.SpyInstance
  let debug: jest.SpyInstance

  beforeEach(() => {
    jest.spyOn(logger, 'info').mockImplementation()
    warn = jest.spyOn(logger, 'warn').mockImplementation()
    debug = jest.spyOn(logger, 'debug').mockImplementation()
  })

  afterEach(() => {
    jest.restoreAllMocks()
    jest.useRealTimers()
  })

  it('publishes the event in the envelope of the backend services, under the subject of its chain', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'], now: new Date('2026-12-14T15:01:58.854Z') })
    const { repository, publish } = await connected()

    repository.publish(EVENT)

    expect(publish).toHaveBeenCalledTimes(1)
    const [subject, payload] = publish.mock.calls[0]
    expect(subject).toBe('event.1.slippageTolerance')
    expect(payload).toBe(
      '{"version":"v1","timestamp":"2026-12-14T15:01:58.854Z","requestId":"3e2b2e98f4cf8cce1e1f97629c552d0d",' +
        '"body":{"baseToken":"0xbase","quoteToken":"0xquote","slippageBps":12}}'
    )
  })

  it('leaves the request id out when there is none', async () => {
    const { repository, publish } = await connected()

    repository.publish({ ...EVENT, requestId: undefined })

    expect(Object.keys(JSON.parse(publish.mock.calls[0][1]))).toEqual(['version', 'timestamp', 'body'])
  })

  it('logs a publish NATS rejects and carries on', async () => {
    const { repository } = await connected(jest.fn().mockRejectedValue(new Error('timeout')))

    expect(() => repository.publish(EVENT)).not.toThrow()
    await settle()

    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('does not warn about a chain that has no stream', async () => {
    const noStream = Object.assign(new Error('jetstream is not enabled'), { name: 'JetStreamNotEnabled' })
    const { repository } = await connected(jest.fn().mockRejectedValue(noStream))

    repository.publish(EVENT)
    await settle()

    expect(warn).not.toHaveBeenCalled()
    expect(debug).toHaveBeenCalledTimes(1)
  })

  it('does not throw on an event that cannot be serialized', async () => {
    const { repository, publish } = await connected()

    expect(() => repository.publish({ ...EVENT, body: { slippageBps: BigInt(12) } })).not.toThrow()

    expect(publish).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('drops events while NATS is not connected yet', async () => {
    const repository = new EventBusRepositoryNats(new Promise<JetStreamPublisher>(() => undefined))
    await settle()

    expect(() => repository.publish(EVENT)).not.toThrow()

    expect(debug).toHaveBeenCalledTimes(1)
    expect(warn).not.toHaveBeenCalled()
  })

  it('drops events when the connection to NATS fails for good', async () => {
    const repository = new EventBusRepositoryNats(Promise.reject(new Error('authorization violation')))
    await settle()

    expect(() => repository.publish(EVENT)).not.toThrow()

    expect(warn).toHaveBeenCalledTimes(1)
  })
})
