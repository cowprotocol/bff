const mockConnect = jest.fn()
const mockJetstream = jest.fn()

jest.mock('@nats-io/transport-node', () => ({ connect: mockConnect }))
jest.mock('@nats-io/jetstream', () => ({ jetstream: mockJetstream }))

describe('getNatsJetStream', () => {
  const originalUrl = process.env.NATS_URL

  beforeEach(() => {
    jest.resetModules()
    mockConnect.mockReset()
    mockJetstream.mockReset()
  })

  afterAll(() => {
    if (originalUrl === undefined) {
      delete process.env.NATS_URL
    } else {
      process.env.NATS_URL = originalUrl
    }
  })

  it('does not connect without NATS_URL', async () => {
    delete process.env.NATS_URL

    const { getNatsJetStream } = await import('./nats')

    expect(getNatsJetStream()).toBeNull()
    expect(mockConnect).not.toHaveBeenCalled()
  })

  it('does not connect on import', async () => {
    process.env.NATS_URL = 'nats://nats.example:4222'

    await import('./nats')

    expect(mockConnect).not.toHaveBeenCalled()
  })

  it('keeps dialing NATS_URL until it answers, and after it went away', async () => {
    process.env.NATS_URL = 'nats://nats.example:4222'
    const connection = {}
    const client = {}
    mockConnect.mockResolvedValue(connection)
    mockJetstream.mockReturnValue(client)

    const { getNatsJetStream } = await import('./nats')

    await expect(getNatsJetStream()).resolves.toBe(client)
    expect(mockJetstream).toHaveBeenCalledWith(connection)
    expect(mockConnect).toHaveBeenCalledWith(
      expect.objectContaining({
        servers: 'nats://nats.example:4222',
        waitOnFirstConnect: true,
        maxReconnectAttempts: -1,
      })
    )
  })

  it('opens one connection for all callers', async () => {
    process.env.NATS_URL = 'nats://nats.example:4222'
    mockConnect.mockResolvedValue({})

    const { getNatsJetStream } = await import('./nats')

    expect(getNatsJetStream()).toBe(getNatsJetStream())
    expect(mockConnect).toHaveBeenCalledTimes(1)
  })
})
