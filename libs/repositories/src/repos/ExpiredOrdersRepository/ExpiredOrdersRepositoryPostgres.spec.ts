import { SupportedChainId } from '@cowprotocol/cow-sdk'
import { Pool } from 'pg'
import { getOrderBookDbPool } from '../../datasources/orderBookDbPool'
import { ExpiredOrdersRepositoryPostgres } from './ExpiredOrdersRepositoryPostgres'

jest.mock('../../datasources/orderBookDbPool', () => ({
  getOrderBookDbEnvironment: jest.fn(),
  getOrderBookDbPool: jest.fn(),
}))

const query = jest.fn()

describe('ExpiredOrdersRepositoryPostgres', () => {
  beforeEach(() => {
    query.mockResolvedValue({ rows: [] })
    ;(getOrderBookDbPool as jest.Mock).mockReturnValue({ query } as unknown as Pool)
  })

  it('skips orders cancelled off-chain through the order book API', async () => {
    await new ExpiredOrdersRepositoryPostgres().fetchExpiredOrdersForAccounts({
      chainId: SupportedChainId.MAINNET,
      accounts: ['0x0000000000000000000000000000000000000001'],
      lastCheckTimestamp: 1,
      nowTimestamp: 2,
    })

    const [sql] = query.mock.calls[0]
    expect(sql).toContain('o.cancellation_timestamp IS NULL')
  })
})
