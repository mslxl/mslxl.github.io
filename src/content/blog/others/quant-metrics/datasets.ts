import catlRaw from './300750.json'
import hs300Raw from './000300.json'
import maotaiRaw from './600519.json'

import {
  parseMarketData,
  type MarketSeries,
  type RawMarketData,
} from '~/utils/market'

export type DatasetKey = '600519' | '300750' | '000300'

export const DATASETS: Record<DatasetKey, MarketSeries> = {
  '600519': parseMarketData(maotaiRaw as RawMarketData),
  '300750': parseMarketData(catlRaw as RawMarketData),
  '000300': parseMarketData(hs300Raw as RawMarketData),
}

export function getDataset(key: DatasetKey): MarketSeries {
  return DATASETS[key]
}
