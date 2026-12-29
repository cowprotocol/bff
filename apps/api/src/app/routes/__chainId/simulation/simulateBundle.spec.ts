import '@fastify/swagger'
import Fastify from 'fastify'

const postTenderlyBundleSimulation = jest.fn()

jest.mock('../../../inversify.config', () => ({
  apiContainer: { get: () => ({ postTenderlyBundleSimulation }) },
}))

import simulateBundle from './simulateBundle'
import { MAX_BODY_BYTES, MAX_GAS, MAX_INPUT_LENGTH, MAX_SIMULATIONS } from './simulateBundle.schemas'

const ADDRESS = '0x9008D19f58AAbD9eD0D60971565AA8510560ab41'

const SIMULATION = { from: ADDRESS, to: ADDRESS, input: '0x' }

async function post(payload: unknown) {
  const app = Fastify()
  await app.register(simulateBundle, { prefix: '/:chainId/simulation' })
  const response = await app.inject({
    method: 'POST',
    url: '/1/simulation/simulateBundle',
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify(payload),
  })
  await app.close()
  return response
}

describe('simulateBundle route', () => {
  beforeEach(() => {
    postTenderlyBundleSimulation.mockReset().mockResolvedValue([])
  })

  it.each([
    ['only the required fields', [SIMULATION]],
    ['a decimal value', [{ ...SIMULATION, value: '1000000000000000000' }]],
    ['a hexadecimal value', [{ ...SIMULATION, value: '0x16345785d8a0000' }]],
    ['the highest gas', [{ ...SIMULATION, gas: MAX_GAS }]],
    ['the longest input', [{ ...SIMULATION, input: '0x'.padEnd(MAX_INPUT_LENGTH, 'a') }]],
    ['the most simulations', Array(MAX_SIMULATIONS).fill(SIMULATION)],
  ])('simulates a request with %s', async (_, payload) => {
    const response = await post(payload)

    expect(response.statusCode).toBe(200)
    expect(postTenderlyBundleSimulation).toHaveBeenCalledWith(1, payload)
  })

  it('passes on only the fields it documents', async () => {
    const response = await post([{ ...SIMULATION, gas_price: '1', other: 'field' }])

    expect(response.statusCode).toBe(200)
    expect(postTenderlyBundleSimulation).toHaveBeenCalledWith(1, [SIMULATION])
  })

  it.each([
    ['no simulations', []],
    ['too many simulations', Array(MAX_SIMULATIONS + 1).fill(SIMULATION)],
    ['an object instead of a list', SIMULATION],
    ['no sender', [{ to: ADDRESS, input: '0x' }]],
    ['no recipient', [{ from: ADDRESS, input: '0x' }]],
    ['no input', [{ from: ADDRESS, to: ADDRESS }]],
    ['a malformed address', [{ ...SIMULATION, to: '0x1' }]],
    ['an input that is not hexadecimal', [{ ...SIMULATION, input: 'hello' }]],
    ['an input with half a byte', [{ ...SIMULATION, input: '0x123' }]],
    ['an input that is too long', [{ ...SIMULATION, input: '0x'.padEnd(MAX_INPUT_LENGTH + 2, 'a') }]],
    ['a negative value', [{ ...SIMULATION, value: '-1' }]],
    ['too much gas', [{ ...SIMULATION, gas: MAX_GAS + 1 }]],
    ['negative gas', [{ ...SIMULATION, gas: -1 }]],
    ['one invalid simulation among valid ones', [SIMULATION, { ...SIMULATION, gas: MAX_GAS + 1 }]],
  ])('answers 400 to a request with %s', async (_, payload) => {
    const response = await post(payload)

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ message: expect.any(String) })
    expect(postTenderlyBundleSimulation).not.toHaveBeenCalled()
  })

  it('answers 413 to a body that is too large', async () => {
    const response = await post([{ ...SIMULATION, other: 'a'.repeat(MAX_BODY_BYTES) }])

    expect(response.statusCode).toBe(413)
    expect(postTenderlyBundleSimulation).not.toHaveBeenCalled()
  })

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

    const response = await post([SIMULATION])

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([simulation])
  })
})
