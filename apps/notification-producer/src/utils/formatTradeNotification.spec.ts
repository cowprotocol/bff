import { OrderKind } from '@cowprotocol/cow-sdk'
import { formatTradeNotification } from './formatTradeNotification'

const common = {
  timestamp: 1_755_607_320n,
  account: '0x1234567890123456789012345678901234567890',
  chainName: 'Arbitrum One',
  tradeAmounts: { sell: '10 USDC', buy: '1 COW' },
}

describe('formatTradeNotification', () => {
  it('marks completed orders with a check mark', () => {
    expect(formatTradeNotification({ ...common, orderClass: 'market' }).title).toBe('✅ Swap filled at 12:42 UTC')
  })

  it('routes a market order by its semantic class', () => {
    expect(formatTradeNotification({ ...common, orderClass: 'market' })).toEqual({
      title: '✅ Swap filled at 12:42 UTC',
      message: 'You traded 10 USDC and received 1 COW.\n\nAccount: 0x1234…7890\nChain: Arbitrum One',
    })
  })

  it('formats a swap notification', () => {
    expect(formatTradeNotification({ ...common, orderClass: 'market' })).toEqual({
      title: '✅ Swap filled at 12:42 UTC',
      message: 'You traded 10 USDC and received 1 COW.\n\nAccount: 0x1234…7890\nChain: Arbitrum One',
    })
  })

  it('uses a neutral title when a limit order snapshot is unavailable', () => {
    expect(formatTradeNotification({ ...common, orderClass: 'limit' })).toEqual({
      title: 'Limit order update at 12:42 UTC',
      message: 'You traded 10 USDC and received 1 COW.\n\nAccount: 0x1234…7890\nChain: Arbitrum One',
    })
  })

  it('includes a custom recipient', () => {
    expect(
      formatTradeNotification({
        ...common,
        orderClass: 'market',
        recipient: '0x0000000000000000000000000000000000000001',
      })
    ).toEqual({
      title: '✅ Swap filled at 12:42 UTC',
      message:
        'You traded 10 USDC and received 1 COW.\n\nAccount: 0x1234…7890\nRecipient: 0x0000…0001\nChain: Arbitrum One',
    })
  })

  it('omits a recipient that matches the account', () => {
    expect(
      formatTradeNotification({
        ...common,
        account: '0xAaaAaAaaAaAaaAaAaaAaAaaAaAaaAaAaaAaAaaAa',
        orderClass: 'market',
        recipient: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      })
    ).toEqual({
      title: '✅ Swap filled at 12:42 UTC',
      message: 'You traded 10 USDC and received 1 COW.\n\nAccount: 0xAaaA…aaAa\nChain: Arbitrum One',
    })
  })

  it('formats a completely filled limit order', () => {
    expect(
      formatTradeNotification({
        ...common,
        orderClass: 'limit',
        order: {
          partiallyFillable: true,
          kind: OrderKind.SELL,
          sellAmount: '1000',
          buyAmount: '100000',
          executedSellAmount: '1000',
          executedBuyAmount: '100001',
        },
        orderAmounts: { sell: '1000 USDC', buy: '100000 COW' },
        executedAmounts: { sell: '1000 USDC', buy: '100001 COW' },
      })
    ).toEqual({
      title: '✅ Limit order filled at 12:42 UTC',
      message:
        'Your limit order to trade 1000 USDC → 100000 COW is now 100% filled. You received 100001 COW.\n\nAccount: 0x1234…7890\nChain: Arbitrum One',
    })
  })

  // 100% is intentional: the leftover won't trade on its own, and "You received" shows the real amount
  it('reports a buy order at 99.9% as 100% filled with the amount actually received', () => {
    expect(
      formatTradeNotification({
        ...common,
        orderClass: 'limit',
        order: {
          partiallyFillable: true,
          kind: OrderKind.BUY,
          sellAmount: '1000000000',
          buyAmount: '1000000000000000000000',
          executedSellAmount: '999000000',
          executedBuyAmount: '999000000000000000000',
        },
        orderAmounts: { sell: '1000 USDC', buy: '1000 COW' },
        executedAmounts: { sell: '999 USDC', buy: '999 COW' },
      })
    ).toEqual({
      title: '✅ Limit order filled at 12:42 UTC',
      message:
        'Your limit order to trade 1000 USDC → 1000 COW is now 100% filled. You received 999 COW.\n\nAccount: 0x1234…7890\nChain: Arbitrum One',
    })
  })

  it('formats a partially filled limit order with its completion percentage', () => {
    expect(
      formatTradeNotification({
        ...common,
        orderClass: 'limit',
        order: {
          partiallyFillable: true,
          kind: OrderKind.SELL,
          sellAmount: '100',
          buyAmount: '1000',
          executedSellAmount: '53',
          executedBuyAmount: '530',
        },
        orderAmounts: { sell: '100 USDC', buy: '1000 COW' },
      })
    ).toEqual({
      title: '⏳ Limit order partially filled at 12:42 UTC',
      message:
        'Your limit order to trade 100 USDC → 1000 COW is now 53% filled.\n\nAccount: 0x1234…7890\nChain: Arbitrum One',
    })
  })

  describe.each([OrderKind.SELL, OrderKind.BUY])('%s order', (kind) => {
    it.each([
      ['1', '<0.01'],
      ['12345', '1.23'],
      ['998999', '99.89'],
      ['999000', '100'],
      ['999999', '100'],
    ])('shows a fill of %s/1000000 as %s%%', (executed, percentage) => {
      // The other side stays unfilled, so reading the wrong amounts fails the test
      const filled = { amount: '1000000', executed }
      const unfilled = { amount: '1000', executed: '0' }
      const [sell, buy] = kind === OrderKind.SELL ? [filled, unfilled] : [unfilled, filled]

      const { message } = formatTradeNotification({
        ...common,
        orderClass: 'limit',
        order: {
          partiallyFillable: true,
          kind,
          sellAmount: sell.amount,
          buyAmount: buy.amount,
          executedSellAmount: sell.executed,
          executedBuyAmount: buy.executed,
        },
        orderAmounts: { sell: '1 USDC', buy: '1000 COW' },
        executedAmounts: { sell: '1 USDC', buy: '1000 COW' },
      })

      expect(message).toContain(`is now ${percentage}% filled.`)
    })
  })

  it('formats a TWAP notification without an unavailable part count', () => {
    expect(formatTradeNotification({ ...common, orderClass: 'twap' })).toEqual({
      title: '✅ A TWAP part filled at 12:42 UTC',
      message:
        'One part of your TWAP order filled. You traded 10 USDC and received 1 COW.\n\nAccount: 0x1234…7890\nChain: Arbitrum One',
    })
  })
})
