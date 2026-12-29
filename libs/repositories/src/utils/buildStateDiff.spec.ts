import { StateDiff } from '../repos/SimulationRepository/tenderlyTypes'
import { buildStateDiff } from './buildStateDiff'

const TOKEN = '0x123'

function diffOf(name: string, original: StateDiff['original'], dirty: StateDiff['dirty']): StateDiff {
  return {
    address: TOKEN,
    soltype: { name, type: 'uint256', storage_location: 'storage', offset: 0, index: '0x0', indexed: false },
    original,
    dirty,
  }
}

describe('buildStateDiff', () => {
  it('keeps the changes of earlier simulations when a later one changes another key', () => {
    const [first, second] = buildStateDiff([
      [diffOf('allowance', { owner: { spenderA: '0' } }, { owner: { spenderA: '111' } })],
      [diffOf('allowance', { owner: { spenderB: '5' } }, { owner: { spenderB: '222' } })],
    ])

    expect(first).toEqual([diffOf('allowance', { owner: { spenderA: '0' } }, { owner: { spenderA: '111' } })])
    expect(second).toEqual([
      diffOf('allowance', { owner: { spenderA: '0', spenderB: '5' } }, { owner: { spenderA: '111', spenderB: '222' } }),
    ])
  })

  it('keeps the first original and the last dirty value of a key that changes twice', () => {
    const [, second] = buildStateDiff([
      [diffOf('balanceOf', { alice: '100' }, { alice: '60' })],
      [diffOf('balanceOf', { alice: '60', bob: '0' }, { alice: '10', bob: '50' })],
    ])

    expect(second).toEqual([diffOf('balanceOf', { alice: '100', bob: '0' }, { alice: '10', bob: '50' })])
  })

  it('keeps a later key that is named like an object property', () => {
    const later = (value: string) => JSON.parse(`{ "__proto__": "${value}", "constructor": "${value}" }`)

    const [, second] = buildStateDiff([
      [diffOf('names', { alice: '0' }, { alice: '1' })],
      [diffOf('names', later('0'), later('2'))],
    ])

    expect(JSON.stringify(second[0].dirty)).toBe('{"alice":"1","__proto__":"2","constructor":"2"}')
  })

  it('replaces values that are not keyed', () => {
    const [, second] = buildStateDiff([
      [diffOf('totalSupply', '1', '2'), diffOf('owners', ['a'], ['a', 'b'])],
      [diffOf('totalSupply', '2', '3'), diffOf('owners', ['a', 'b'], ['b'])],
    ])

    expect(second).toEqual([diffOf('totalSupply', '1', '3'), diffOf('owners', ['a'], ['b'])])
  })
})
