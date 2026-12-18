import '@fastify/swagger'
import Fastify from 'fastify'
import details from './details'

const mockGetTokensDetails = jest.fn()

jest.mock('../../../inversify.config', () => ({
  apiContainer: {
    get: () => ({ getTokensDetails: (...args: unknown[]) => mockGetTokensDetails(...args) }),
  },
}))

async function postDetails(payload: string) {
  const app = Fastify()
  await app.register(details, { prefix: '/:chainId/tokens' })
  const response = await app.inject({
    method: 'POST',
    url: '/1/tokens/details',
    headers: { 'content-type': 'application/json' },
    payload,
  })
  await app.close()
  return response
}

beforeEach(() => mockGetTokensDetails.mockReset())

it('accepts 100 addresses, even pretty-printed', async () => {
  const tokenAddresses = Array.from({ length: 100 }, (_, i) => `0x${i.toString(16).padStart(40, '0')}`)
  mockGetTokensDetails.mockResolvedValue([{ address: tokenAddresses[0] }])

  const response = await postDetails(JSON.stringify({ tokenAddresses }, null, 2))

  expect(response.statusCode).toBe(200)
  expect(mockGetTokensDetails).toHaveBeenCalledWith(1, tokenAddresses)
})

it('rejects an oversized body before parsing it', async () => {
  // The deeply nested, truncated array that crashed Node 26.15.0 in prod (nodejs/node#67287).
  // 413 (not 400) means JSON.parse never ran.
  const response = await postDetails('[1,\n'.repeat(20000) + '[1')

  expect(response.statusCode).toBe(413)
  expect(mockGetTokensDetails).not.toHaveBeenCalled()
})
