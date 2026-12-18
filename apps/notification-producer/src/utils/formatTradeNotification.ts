import { OrderKind } from '@cowprotocol/cow-sdk'
import { NotificationOrder } from '@cowprotocol/repositories'
import { formatUnits } from 'viem'
import { formatOrderNotification, ORDER_NOTIFICATION_EMOJI } from './formatOrderNotification'

type FormattedAmounts = { sell: string; buy: string }

interface FormatTradeNotificationParams {
  orderClass: string
  timestamp: bigint
  account: string
  recipient?: string | null
  chainName: string
  tradeAmounts: FormattedAmounts
  order?: Pick<
    NotificationOrder,
    'partiallyFillable' | 'kind' | 'sellAmount' | 'buyAmount' | 'executedSellAmount' | 'executedBuyAmount'
  >
  orderAmounts?: FormattedAmounts
  executedAmounts?: FormattedAmounts
}

export function formatTradeNotification({
  orderClass,
  timestamp,
  account,
  recipient,
  chainName,
  tradeAmounts,
  order,
  orderAmounts,
  executedAmounts,
}: FormatTradeNotificationParams) {
  const notification = (title: string, message: string) =>
    formatOrderNotification({ title, message, timestamp, account, recipient, chainName })

  switch (orderClass) {
    case 'market':
      return notification(`${ORDER_NOTIFICATION_EMOJI.completed} Swap filled`, tradeMessage(tradeAmounts))
    case 'limit':
      if (!order) {
        return notification('Limit order update', tradeMessage(tradeAmounts))
      }

      if (!isOrderFullyFilled(order)) {
        return notification(
          `${ORDER_NOTIFICATION_EMOJI.partiallyFilled} Limit order partially filled`,
          order && orderAmounts
            ? `Your limit order to trade ${orderAmounts.sell} → ${orderAmounts.buy} is now ${fillPercentage(
                order
              )}% filled.`
            : tradeMessage(tradeAmounts)
        )
      }

      return notification(
        `${ORDER_NOTIFICATION_EMOJI.completed} Limit order filled`,
        order && orderAmounts && executedAmounts
          ? `Your limit order to trade ${orderAmounts.sell} → ${orderAmounts.buy} is now 100% filled. You received ${executedAmounts.buy}.`
          : tradeMessage(tradeAmounts)
      )
    case 'twap':
      return notification(
        `${ORDER_NOTIFICATION_EMOJI.completed} A TWAP part filled`,
        `One part of your TWAP order filled. ${tradeMessage(tradeAmounts)}`
      )
    case 'liquidity':
      return notification(`${ORDER_NOTIFICATION_EMOJI.completed} Liquidity order filled`, tradeMessage(tradeAmounts))
    default:
      return notification(`${ORDER_NOTIFICATION_EMOJI.completed} Order filled`, tradeMessage(tradeAmounts))
  }
}

function tradeMessage({ sell, buy }: FormattedAmounts) {
  return `You traded ${sell} and received ${buy}.`
}

function fillPercentage(order: NonNullable<FormatTradeNotificationParams['order']>) {
  const [executed, total] = executedAndTotal(order)
  const basisPoints = (executed * 10_000n) / total

  return basisPoints === 0n && executed > 0n ? '<0.01' : formatUnits(basisPoints, 2)
}

// Same 99.9% threshold as the expired-orders query: the remainder is usually a rounding leftover
// or too small to settle on its own, so the order won't trade again
function isOrderFullyFilled(order: NonNullable<FormatTradeNotificationParams['order']>): boolean {
  if (!order.partiallyFillable) return true

  const [executed, total] = executedAndTotal(order)

  return executed * 1000n >= total * 999n
}

function executedAndTotal(order: NonNullable<FormatTradeNotificationParams['order']>): [bigint, bigint] {
  return order.kind === OrderKind.SELL
    ? [BigInt(order.executedSellAmount), BigInt(order.sellAmount)]
    : [BigInt(order.executedBuyAmount), BigInt(order.buyAmount)]
}
