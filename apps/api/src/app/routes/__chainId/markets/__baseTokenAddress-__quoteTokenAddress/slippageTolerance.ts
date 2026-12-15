import { SlippageService, slippageServiceSymbol, VolatilityDetails } from '@cowprotocol/services'
import { EVM_ADDRESS_PATTERN, SOL_ADDRESS_PATTERN } from '@cowprotocol/cow-sdk'
import {
  EventBusRepository,
  eventBusRepositorySymbol,
  PRICE_SERIES_CACHE_SECONDS,
  withPriceSeriesCacheTtl,
} from '@cowprotocol/repositories'
import { FastifyPluginAsync } from 'fastify'
import { FromSchema, JSONSchema } from 'json-schema-to-ts'
import { CACHE_CONTROL_HEADER, getCacheControlHeaderValue } from '../../../../../utils/cache'
import { apiContainer } from '../../../../inversify.config'
import { SupportedChainIdSchema } from '../../../../schemas'

const CACHE_SECONDS = PRICE_SERIES_CACHE_SECONDS['5m']

// Accepts either an EVM address (0x...) or a Solana address (base58), so the route also works for Solana markets.
const TOKEN_ADDRESS_PATTERN = `(${EVM_ADDRESS_PATTERN.source})|(${SOL_ADDRESS_PATTERN.source})`

const routeSchema = {
  type: 'object',
  required: ['chainId', 'baseTokenAddress', 'quoteTokenAddress'],
  additionalProperties: false,
  properties: {
    chainId: SupportedChainIdSchema,
    baseTokenAddress: {
      title: 'Base token address',
      description: 'Currency that is being bought or sold.',
      type: 'string',
      pattern: TOKEN_ADDRESS_PATTERN,
    },
    quoteTokenAddress: {
      title: 'Quote token address',
      description: ' Currency in which the price of the base token is quoted.',
      type: 'string',
      pattern: TOKEN_ADDRESS_PATTERN,
    },
  },
} as const satisfies JSONSchema

const queryStringSchema = {
  type: 'object',
  properties: {
    orderKind: { type: 'string', enum: ['buy', 'sell'] },
    partiallyFillable: { type: 'boolean' },
    sellAmount: { type: 'string' },
    buyAmount: { type: 'string' },
    expirationTimeInSeconds: { type: 'number' },
    feeAmount: { type: 'string' },
  },
} as const satisfies JSONSchema

const successSchema = {
  type: 'object',
  required: ['slippageBps'],
  additionalProperties: false,
  properties: {
    slippageBps: {
      title: 'Slippage tolerance in basis points',
      description: 'Slippage tolerance in basis points. One basis point is equivalent to 0.01% (1/100th of a percent)',
      type: 'number',
      examples: [50, 100, 200],
      minimum: 0,
      maximum: 10000,
    },
  },
} as const satisfies JSONSchema

type RouteSchema = FromSchema<typeof routeSchema>
type SuccessSchema = FromSchema<typeof successSchema>

const slippageService: SlippageService = apiContainer.get(slippageServiceSymbol)
const eventBusRepository: EventBusRepository = apiContainer.get(eventBusRepositorySymbol)

/** EVM addresses in lower case, as the backend services publish them. Solana addresses are case sensitive. */
function toEventAddress(address: string): string {
  return address.startsWith('0x') ? address.toLowerCase() : address
}

const root: FastifyPluginAsync = async (fastify): Promise<void> => {
  // example (basic): http://localhost:3010/1/markets/0x6b175474e89094c44da98b954eedeac495271d0f-0x2260fac5e5542a773aa44fbcfedf7c193bc2c599/slippageTolerance
  // example (with optional params): http://localhost:3010/1/markets/0x6b175474e89094c44da98b954eedeac495271d0f-0x2260fac5e5542a773aa44fbcfedf7c193bc2c599/slippageTolerance?orderKind=sell&partiallyFillable=false&sellAmount=123456&expirationTimeInSeconds=1800
  fastify.get<{
    Params: RouteSchema
    Reply: SuccessSchema
  }>(
    '/slippageTolerance',
    {
      // The resolved bps is logged by the responseLogging plugin, from the response itself
      config: { logResponseBody: 'always' },
      schema: {
        description: 'Retrieve a proposed slippage tolerance for a given market',
        tags: ['markets'],
        params: routeSchema,
        response: {
          '2XX': successSchema,
        },
      },
    },
    async function (request, reply) {
      const { chainId, baseTokenAddress, quoteTokenAddress } = request.params

      const { value: slippageBps, cacheTtlSeconds } = await withPriceSeriesCacheTtl(CACHE_SECONDS, () =>
        slippageService.getSlippageBps({ chainId, baseTokenAddress, quoteTokenAddress })
      )

      // Cached responses are served before this handler runs, so this is one event per computed value
      const requestId = request.headers['x-request-id']
      eventBusRepository.publish({
        chainId,
        name: 'slippageTolerance',
        requestId: typeof requestId === 'string' ? requestId : undefined,
        body: {
          baseToken: toEventAddress(baseTokenAddress),
          quoteToken: toEventAddress(quoteTokenAddress),
          slippageBps,
        },
      })

      reply.header(CACHE_CONTROL_HEADER, cacheTtlSeconds > 0 ? getCacheControlHeaderValue(cacheTtlSeconds) : 'no-store')
      reply.send({ slippageBps })
    }
  )

  fastify.get<{
    Params: RouteSchema
    Reply: {
      baseToken: VolatilityDetails | null
      quoteToken: VolatilityDetails | null
    }
  }>(
    '/volatilityDetails',
    {
      schema: {
        hide: true,
        params: routeSchema,
        querystring: queryStringSchema,
      },
    },
    async function (request, reply) {
      const { chainId, baseTokenAddress, quoteTokenAddress } = request.params

      const queryString = JSON.stringify(request.query)
      fastify.log.info(
        `Get volatility details for market ${baseTokenAddress}-${quoteTokenAddress} on chain ${chainId}. Query: ${queryString}`,
        JSON.stringify(request.query)
      )
      const { value: details, cacheTtlSeconds } = await withPriceSeriesCacheTtl(CACHE_SECONDS, async () => {
        const baseToken = await slippageService.getVolatilityDetails(chainId, baseTokenAddress)
        const quoteToken = await slippageService.getVolatilityDetails(chainId, quoteTokenAddress)
        return { baseToken, quoteToken }
      })
      reply.header(CACHE_CONTROL_HEADER, cacheTtlSeconds > 0 ? getCacheControlHeaderValue(cacheTtlSeconds) : 'no-store')
      reply.send(details)
    }
  )
}

export default root
