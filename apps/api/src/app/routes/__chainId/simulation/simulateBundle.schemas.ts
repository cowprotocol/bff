import { FromSchema, JSONSchema } from 'json-schema-to-ts'
import { AddressSchema, SupportedChainIdSchema } from '../../../schemas'

// A bundle holds an order's hooks and token transfers, so these limits leave room above what real orders contain
export const MAX_SIMULATIONS = 50
// Characters of 0x-prefixed hex, so about 40 KB of call data
export const MAX_INPUT_LENGTH = 80 * 1024
// Ethereum's gas limit for a single transaction (EIP-7825)
export const MAX_GAS = 2 ** 24
// All the call data of a bundle plus its other fields
export const MAX_BODY_BYTES = 128 * 1024

export const paramsSchema = {
  type: 'object',
  required: ['chainId'],
  additionalProperties: false,
  properties: {
    chainId: SupportedChainIdSchema,
  },
} as const satisfies JSONSchema

export const successSchema = {
  type: 'array',
  items: {
    type: 'object',
    required: ['status', 'id', 'link', 'cumulativeBalancesDiff'],
    additionalProperties: false,
    properties: {
      status: {
        title: 'Status',
        description: 'If the transaction was successful.',
        type: 'boolean',
      },
      id: {
        title: 'ID',
        description: 'Tenderly ID of the transaction.',
        type: 'string',
      },
      link: {
        title: 'Link',
        description: 'Link to the transaction on Tenderly.',
        type: 'string',
      },
      cumulativeBalancesDiff: {
        title: 'Balances Diff',
        description: 'Changes in balances of the token holders.',
        type: 'object',
        additionalProperties: {
          type: 'object',
          additionalProperties: {
            type: 'string',
          },
        },
      },
      stateDiff: {
        title: 'State Diff',
        description: 'Changes in blockchain states.',
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            address: {
              title: 'Address',
              description: 'Contract address where state change occurred',
              type: 'string',
            },
            soltype: {
              title: 'Soltype',
              description: 'Solidity type information',
              type: ['object', 'null'],
              additionalProperties: false,
              properties: {
                name: { type: 'string' },
                type: { type: 'string' },
                storage_location: { type: 'string' },
                offset: { type: 'number' },
                index: { type: 'string' },
                indexed: { type: 'boolean' },
                components: {
                  type: ['array', 'null'],
                  items: {
                    type: 'object',
                    additionalProperties: true,
                  },
                },
              },
            },
            // No `type` for original and dirty: the serializer drops the properties of an object whose schema lists none
            original: {
              title: 'Original',
              description: 'Original value before the state change',
            },
            dirty: {
              title: 'Dirty',
              description: 'New value after the state change',
            },
            raw: {
              title: 'Raw Elements',
              description: 'Raw state change details',
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  address: { type: 'string' },
                  key: { type: 'string' },
                  original: { type: 'string' },
                  dirty: { type: 'string' },
                },
              },
            },
          },
        },
      },
      gasUsed: {
        title: 'Gas Used',
        description: 'Amount of gas used in the transaction with decimals.',
        type: 'string',
      },
    },
  },
} as const satisfies JSONSchema

export const bodySchema = {
  type: 'array',
  minItems: 1,
  maxItems: MAX_SIMULATIONS,
  items: {
    type: 'object',
    required: ['from', 'to', 'input'],
    additionalProperties: false,
    properties: {
      from: AddressSchema,
      to: AddressSchema,
      value: {
        title: 'Value',
        description: 'Amount of native coin to send, in wei, as a decimal or 0x-prefixed hexadecimal string.',
        type: 'string',
        pattern: '^(0x[a-fA-F0-9]{1,64}|[0-9]{1,78})$',
      },
      input: {
        title: 'Input',
        description: 'Transaction data.',
        type: 'string',
        maxLength: MAX_INPUT_LENGTH,
        pattern: '^0x([a-fA-F0-9]{2})*$',
      },
      gas: {
        title: 'Gas',
        description: 'Transaction gas limit.',
        type: 'integer',
        minimum: 0,
        maximum: MAX_GAS,
      },
    },
  },
} as const satisfies JSONSchema

export const errorSchema = {
  type: 'object',
  required: ['message'],
  additionalProperties: false,
  properties: {
    message: {
      title: 'Message',
      description: 'Message describing the error.',
      type: 'string',
    },
  },
} as const satisfies JSONSchema

export type RouteSchema = FromSchema<typeof paramsSchema>
export type SuccessSchema = FromSchema<typeof successSchema>
export type ErrorSchema = FromSchema<typeof errorSchema>
export type BodySchema = FromSchema<typeof bodySchema>
