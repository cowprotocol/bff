const TENDERLY_DEFAULT_API_URL = 'https://api.tenderly.co/api'
const TENDERLY_DEFAULT_DASHBOARD_URL = 'https://dashboard.tenderly.co'

const trimTrailingSlashes = (url: string): string => url.replace(/\/+$/, '')

export const TENDERLY_API_KEY = process.env.TENDERLY_API_KEY

export const TENDERLY_ORG_NAME = process.env.TENDERLY_ORG_NAME
export const TENDERLY_PROJECT_NAME = process.env.TENDERLY_PROJECT_NAME

// Any simulator that speaks Tenderly's API can be used instead of Tenderly. The dashboard is configured separately,
// because the API may only be reachable from inside the cluster while the links are opened by people.
const TENDERLY_API_URL = trimTrailingSlashes(process.env.TENDERLY_API_URL || TENDERLY_DEFAULT_API_URL)
const TENDERLY_DASHBOARD_URL = trimTrailingSlashes(process.env.TENDERLY_DASHBOARD_URL || TENDERLY_DEFAULT_DASHBOARD_URL)

export const TENDERLY_API_BASE_ENDPOINT = `${TENDERLY_API_URL}/v1/account/${TENDERLY_ORG_NAME}/project/${TENDERLY_PROJECT_NAME}`

export const getTenderlySimulationLink = (simulationId: string): string => {
  // This link only work for public projects, if the project is private remove the "/public" from the link
  return `${TENDERLY_DASHBOARD_URL}/public/${TENDERLY_ORG_NAME}/${TENDERLY_PROJECT_NAME}/simulator/${simulationId}`
}
