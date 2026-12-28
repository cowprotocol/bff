import '@fastify/swagger'
import Fastify from 'fastify'

const postTenderlyBundleSimulation = jest.fn()

jest.mock('../../../inversify.config', () => ({
  apiContainer: { get: () => ({ postTenderlyBundleSimulation }) },
}))

import simulateBundle from './simulateBundle'

const ADDRESS = '0x9008D19f58AAbD9eD0D60971565AA8510560ab41'

describe('simulateBundle route', () => {
  it.each([
    ['a nested mapping', { owner: { spender: '1' } }],
    ['an array', ['1', { supplied: '2' }]],
    ['a string', '1'],
    ['a number', 1],
    ['a boolean', true],
    ['null', null],
  ])('returns the decoded state change when it is %s', async (_, value) => {
    const simulation = {
      status: true,
      id: 'some-id',
      link: 'https://example.com/some-id',
      cumulativeBalancesDiff: {},
      stateDiff: [
        {
          address: ADDRESS,
          soltype: { name: 'state', type: 'tuple', components: [{ name: 'supplied', type: 'uint128' }] },
          original: value,
          dirty: value,
        },
      ],
      gasUsed: '21000',
    }
    postTenderlyBundleSimulation.mockResolvedValue([simulation])
    const app = Fastify()
    await app.register(simulateBundle, { prefix: '/:chainId/simulation' })

    const response = await app.inject({
      method: 'POST',
      url: '/1/simulation/simulateBundle',
      payload: [{ from: ADDRESS, to: ADDRESS, input: '0x' }],
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([simulation])
    await app.close()
  })
})
