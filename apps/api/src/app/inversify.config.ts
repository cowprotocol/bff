import {
  AffiliatesRepository,
  affiliatesRepositorySymbol,
  CacheRepository,
  cacheRepositorySymbol,
  DuneRepository,
  duneRepositorySymbol,
  Erc20Repository,
  erc20RepositorySymbol,
  EventBusRepository,
  eventBusRepositorySymbol,
  isCmsEnabled,
  isDuneEnabled,
  PushNotificationsRepository,
  pushNotificationsRepositorySymbol,
  PushSubscriptionsRepository,
  pushSubscriptionsRepositorySymbol,
  SimulationRepository,
  tenderlyRepositorySymbol,
  TokenHolderRepository,
  tokenHolderRepositorySymbol,
  UsdRepository,
  usdRepositorySymbol,
} from '@cowprotocol/repositories'

import {
  getCacheRepository,
  getDuneRepository,
  getErc20Repository,
  getEventBusRepository,
  getAffiliatesRepository,
  getPushNotificationsRepository,
  getPushSubscriptionsRepository,
  getSimulationRepository,
  getTokenHolderRepository,
  getUsdRepository,
  AffiliateProgramExportService,
  AffiliateProgramExportServiceImpl,
  affiliateProgramExportServiceSymbol,
  TokenDetailService,
  TokenDetailServiceMain,
  tokenDetailServiceSymbol,
  AffiliateStatsService,
  AffiliateStatsServiceImpl,
  affiliateStatsServiceSymbol,
  SimulationService,
  SlippageService,
  SlippageServiceMain,
  TokenHolderService,
  TokenHolderServiceMain,
  UsdService,
  UsdServiceMain,
  simulationServiceSymbol,
  slippageServiceSymbol,
  tokenHolderServiceSymbol,
  usdServiceSymbol,
} from '@cowprotocol/services'

import { Container } from 'inversify'
import { Logger, logger } from '@cowprotocol/shared'

const DEFAULT_AFFILIATE_STATS_CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes

function getAffiliateStatsCacheTtlMs(): number {
  const rawValue = process.env.DUNE_AFFILIATE_STATS_CACHE_TTL_MS
  if (!rawValue) {
    return DEFAULT_AFFILIATE_STATS_CACHE_TTL_MS
  }

  const parsed = Number(rawValue)
  if (!Number.isFinite(parsed) || parsed < 0) {
    logger.warn(
      `Invalid DUNE_AFFILIATE_STATS_CACHE_TTL_MS value: ${rawValue}. Using default ${DEFAULT_AFFILIATE_STATS_CACHE_TTL_MS}ms.`
    )
    return DEFAULT_AFFILIATE_STATS_CACHE_TTL_MS
  }

  return parsed
}

export function getApiContainer(): Container {
  const apiContainer = new Container()

  // Bind logger
  apiContainer.bind<Logger>('Logger').toConstantValue(logger)

  // Repositories
  const cacheRepository = getCacheRepository()
  const erc20Repository = getErc20Repository(cacheRepository)
  const simulationRepository = getSimulationRepository()
  const tokenHolderRepository = getTokenHolderRepository(cacheRepository)
  const usdRepository = getUsdRepository(cacheRepository, erc20Repository)
  const pushNotificationsRepository = getPushNotificationsRepository()
  const pushSubscriptionsRepository = getPushSubscriptionsRepository()
  const affiliatesRepository = getAffiliatesRepository()
  const eventBusRepository = getEventBusRepository()

  apiContainer.bind<Erc20Repository>(erc20RepositorySymbol).toConstantValue(erc20Repository)

  apiContainer.bind<SimulationRepository>(tenderlyRepositorySymbol).toConstantValue(simulationRepository)

  apiContainer.bind<CacheRepository>(cacheRepositorySymbol).toConstantValue(cacheRepository)

  apiContainer.bind<EventBusRepository>(eventBusRepositorySymbol).toConstantValue(eventBusRepository)

  apiContainer.bind<UsdRepository>(usdRepositorySymbol).toConstantValue(usdRepository)

  apiContainer
    .bind<PushNotificationsRepository>(pushNotificationsRepositorySymbol)
    .toConstantValue(pushNotificationsRepository)

  apiContainer
    .bind<PushSubscriptionsRepository>(pushSubscriptionsRepositorySymbol)
    .toConstantValue(pushSubscriptionsRepository)

  apiContainer.bind<AffiliatesRepository>(affiliatesRepositorySymbol).toConstantValue(affiliatesRepository)

  apiContainer.bind<TokenHolderRepository>(tokenHolderRepositorySymbol).toConstantValue(tokenHolderRepository)

  if (isDuneEnabled) {
    const duneRepository = getDuneRepository()
    const affiliateStatsCacheTtlMs = getAffiliateStatsCacheTtlMs()

    apiContainer.bind<DuneRepository>(duneRepositorySymbol).toConstantValue(duneRepository)

    apiContainer
      .bind<AffiliateStatsService>(affiliateStatsServiceSymbol)
      .toDynamicValue(() => new AffiliateStatsServiceImpl(duneRepository, affiliateStatsCacheTtlMs))
      .inSingletonScope()
  }

  if (isDuneEnabled && isCmsEnabled) {
    const duneRepository = apiContainer.get<DuneRepository>(duneRepositorySymbol)
    apiContainer
      .bind<AffiliateProgramExportService>(affiliateProgramExportServiceSymbol)
      .toDynamicValue(() => new AffiliateProgramExportServiceImpl(affiliatesRepository, duneRepository))
  }

  // Services
  apiContainer.bind<SlippageService>(slippageServiceSymbol).to(SlippageServiceMain)

  apiContainer.bind<TokenHolderService>(tokenHolderServiceSymbol).to(TokenHolderServiceMain)

  apiContainer.bind<UsdService>(usdServiceSymbol).to(UsdServiceMain)

  apiContainer.bind<TokenDetailService>(tokenDetailServiceSymbol).to(TokenDetailServiceMain)

  apiContainer.bind<SimulationService>(simulationServiceSymbol).to(SimulationService)

  return apiContainer
}

export const apiContainer = getApiContainer()
