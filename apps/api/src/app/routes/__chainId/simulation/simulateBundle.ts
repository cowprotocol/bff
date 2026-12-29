import { SimulationService, simulationServiceSymbol } from '@cowprotocol/services'
import { FastifyPluginAsync } from 'fastify'
import { apiContainer } from '../../../inversify.config'
import {
  bodySchema,
  BodySchema,
  errorSchema,
  ErrorSchema,
  MAX_BODY_BYTES,
  paramsSchema,
  RouteSchema,
  successSchema,
  SuccessSchema,
} from './simulateBundle.schemas'

const tenderlyService: SimulationService = apiContainer.get(simulationServiceSymbol)

const root: FastifyPluginAsync = async (fastify): Promise<void> => {
  fastify.post<{
    Params: RouteSchema
    Reply: SuccessSchema | ErrorSchema
    Body: BodySchema
  }>(
    '/simulateBundle',
    {
      bodyLimit: MAX_BODY_BYTES,
      schema: {
        params: paramsSchema,
        body: bodySchema,
        response: {
          '2XX': successSchema,
          '400': errorSchema,
        },
        tags: ['simulation'],
      },
    },
    async function (request, reply) {
      try {
        const { chainId } = request.params

        fastify.log.info(`Starting simulation of ${request.body.length} transactions on chain ${chainId}`)

        const simulationResult = await tenderlyService.postTenderlyBundleSimulation(chainId, request.body)

        if (simulationResult === null) {
          reply.code(400).send({ message: 'Build simulation error' })
          return
        }
        fastify.log.info(`Post bundle of ${request.body.length} simulation on chain ${chainId}`)

        reply.send(simulationResult)
      } catch (e) {
        fastify.log.error('Error in /simulateBundle', e)
        reply.code(500).send({ message: 'Error in /simulateBundle' })
      }
    }
  )
}

export default root
