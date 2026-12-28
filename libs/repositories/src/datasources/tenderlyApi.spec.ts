import { SupportedChainId } from '@cowprotocol/cow-sdk'

const INPUT = [{ from: '0x1', to: '0x2', input: '0x' }]

const RESPONSE = {
  simulation_results: [
    {
      simulation: { id: 'some-id', status: true },
      transaction: { gas_used: 21000, transaction_info: { asset_changes: null, call_trace: { state_diff: null } } },
    },
  ],
}

describe('Tenderly API configuration', () => {
  const originalEnv = process.env
  const originalFetch = global.fetch
  const fetchMock = jest.fn()

  beforeEach(() => {
    process.env = { ...originalEnv, TENDERLY_ORG_NAME: 'org', TENDERLY_PROJECT_NAME: 'project' }
    delete process.env.TENDERLY_API_KEY
    delete process.env.TENDERLY_API_URL
    delete process.env.TENDERLY_DASHBOARD_URL
    fetchMock.mockReset().mockImplementation(async () => new Response(JSON.stringify(RESPONSE)))
    global.fetch = fetchMock
  })

  afterEach(() => {
    process.env = originalEnv
    global.fetch = originalFetch
  })

  // The configuration is read when the module loads
  async function simulate() {
    let result
    await jest.isolateModulesAsync(async () => {
      const { SimulationRepositoryTenderly } = await import(
        '../repos/SimulationRepository/SimulationRepositoryTenderly'
      )
      result = await new SimulationRepositoryTenderly().postBundleSimulation(SupportedChainId.MAINNET, INPUT)
    })
    const [url, init] = fetchMock.mock.calls[0]
    return { result, url, headers: init.headers }
  }

  it('uses Tenderly when no URL is configured', async () => {
    process.env.TENDERLY_API_KEY = 'key'

    const { result, url, headers } = await simulate()

    expect(url).toBe('https://api.tenderly.co/api/v1/account/org/project/project/simulate-bundle')
    expect(headers).toEqual({ 'Content-Type': 'application/json', 'X-Access-Key': 'key' })
    expect(result).toEqual([
      expect.objectContaining({ link: 'https://dashboard.tenderly.co/public/org/project/simulator/some-id' }),
    ])
  })

  it.each(['', '/'])('uses the configured simulator and dashboard (trailing "%s")', async (suffix) => {
    process.env.TENDERLY_API_URL = `http://simulator.example/api${suffix}`
    process.env.TENDERLY_DASHBOARD_URL = `https://dashboard.example${suffix}`

    const { result, url } = await simulate()

    expect(url).toBe('http://simulator.example/api/v1/account/org/project/project/simulate-bundle')
    expect(result).toEqual([
      expect.objectContaining({ link: 'https://dashboard.example/public/org/project/simulator/some-id' }),
    ])
  })

  it('sends no access key when none is configured', async () => {
    expect((await simulate()).headers).toEqual({ 'Content-Type': 'application/json' })
  })
})
