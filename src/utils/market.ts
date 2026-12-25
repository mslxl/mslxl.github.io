/** Types and pure helpers shared by the market-data components. */

export interface RawMarketData {
  symbol: string
  name: string
  market: string
  secid?: string
  source: string
  sourceUrl?: string
  interval: string
  adjust: string
  fetchedAt: string
  start: string
  end: string
  columns: string[]
  rows: (string | number)[][]
}

export interface Candle {
  date: string
  open: number
  close: number
  high: number
  low: number
  /** Volume in lots (手). */
  volume: number
  /** Turnover amount in CNY. */
  amount: number
  /** Amplitude in percent points, e.g. 2.07 means 2.07%. */
  amplitude: number
  /** Change in percent points, e.g. 0.51 means +0.51%. */
  changePct: number
  /** Absolute change in CNY. */
  change: number
  /** Turnover rate in percent points. */
  turnover: number
}

export interface MarketSeries {
  symbol: string
  name: string
  market: string
  source: string
  sourceUrl?: string
  interval: string
  adjust: string
  fetchedAt: string
  start: string
  end: string
  rows: Candle[]
}

export interface DailyReturn {
  date: string
  /** Decimal return, e.g. 0.0051 means +0.51%. */
  value: number
}

export interface DrawdownPoint {
  date: string
  /** Decimal drawdown, always <= 0. */
  value: number
}

export interface MaxDrawdown {
  value: number
  peakDate: string
  troughDate: string
  peakClose: number
  troughClose: number
  /** Trading days from peak to trough. */
  duration: number
  recoveryDate: string | null
  recoveryDays: number | null
}

export interface TailRisk {
  /** The 5% quantile of daily returns (a negative decimal). */
  quantile: number
  /** Positive loss number: -quantile. */
  varLoss: number
  /** Positive expected shortfall: mean loss beyond VaR. */
  esLoss: number
}

export interface MomentStats {
  mean: number
  std: number
  skewness: number
  excessKurtosis: number
}

export interface HistogramBin {
  x0: number
  x1: number
  count: number
}

export interface SummaryStats {
  latest: Candle
  windowStart: Candle
  windowEnd: Candle
  tradingDays: number
  cumulativeReturn: number
  annualizedVolatility: number
  sharpe: number | null
  maxDrawdown: MaxDrawdown
  atr14: number
  atrPct: number
  avgTurnover20: number
  avgAmount20: number
  beta: number | null
}

export function parseMarketData(raw: RawMarketData): MarketSeries {
  const columnIndex = new Map(raw.columns.map((column, i) => [column, i]))
  const at = (row: (string | number)[], column: string) => {
    const index = columnIndex.get(column)
    if (index === undefined) throw new Error(`Missing column: ${column}`)
    return row[index]
  }

  return {
    symbol: raw.symbol,
    name: raw.name,
    market: raw.market,
    source: raw.source,
    sourceUrl: raw.sourceUrl,
    interval: raw.interval,
    adjust: raw.adjust,
    fetchedAt: raw.fetchedAt,
    start: raw.start,
    end: raw.end,
    rows: raw.rows.map((row) => ({
      date: String(at(row, 'date')),
      open: Number(at(row, 'open')),
      close: Number(at(row, 'close')),
      high: Number(at(row, 'high')),
      low: Number(at(row, 'low')),
      volume: Number(at(row, 'volume')),
      amount: Number(at(row, 'amount')),
      amplitude: Number(at(row, 'amplitude')),
      changePct: Number(at(row, 'changePct')),
      change: Number(at(row, 'change')),
      turnover: Number(at(row, 'turnover')),
    })),
  }
}

export function sma(values: number[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(values.length).fill(null)
  let sum = 0

  for (let i = 0; i < values.length; i += 1) {
    sum += values[i]
    if (i >= period) sum -= values[i - period]
    if (i >= period - 1) result[i] = sum / period
  }

  return result
}

export function dailyReturns(rows: Candle[]): DailyReturn[] {
  const result: DailyReturn[] = []

  for (let i = 1; i < rows.length; i += 1) {
    const previous = rows[i - 1].close
    if (previous === 0) continue
    result.push({ date: rows[i].date, value: rows[i].close / previous - 1 })
  }

  return result
}

export function mean(values: number[]): number {
  if (!values.length) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/** Sample standard deviation (n - 1). */
export function std(values: number[]): number {
  if (values.length < 2) return 0
  const average = mean(values)
  const variance =
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    (values.length - 1)
  return Math.sqrt(variance)
}

export function quantile(values: number[], p: number): number {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const position = (sorted.length - 1) * p
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  if (lower === upper) return sorted[lower]
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower)
}

export function tailRisk(values: number[], confidence = 0.95): TailRisk {
  const q = quantile(values, 1 - confidence)
  const tail = values.filter((value) => value <= q)
  return {
    quantile: q,
    varLoss: -q,
    esLoss: -mean(tail),
  }
}

export function moments(values: number[]): MomentStats {
  const n = values.length
  const average = mean(values)
  const deviation = std(values)

  if (n < 4 || deviation === 0) {
    return {
      mean: average,
      std: deviation,
      skewness: 0,
      excessKurtosis: 0,
    }
  }

  let m3 = 0
  let m4 = 0
  for (const value of values) {
    const z = (value - average) / deviation
    m3 += z ** 3
    m4 += z ** 4
  }

  const skewness = (n / ((n - 1) * (n - 2))) * m3
  const excessKurtosis =
    ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * m4 -
    (3 * (n - 1) ** 2) / ((n - 2) * (n - 3))

  return {
    mean: average,
    std: deviation,
    skewness,
    excessKurtosis,
  }
}

export function buildHistogram(
  values: number[],
  binCount = 40
): { bins: HistogramBin[]; min: number; max: number; width: number } {
  if (!values.length) {
    return { bins: [], min: 0, max: 0, width: 0 }
  }

  const min = Math.min(...values)
  const max = Math.max(...values)
  const width = (max - min) / binCount || 1
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => ({
    x0: min + i * width,
    x1: min + (i + 1) * width,
    count: 0,
  }))

  for (const value of values) {
    let index = Math.floor((value - min) / width)
    if (index === binCount) index -= 1
    bins[Math.max(0, Math.min(binCount - 1, index))].count += 1
  }

  return { bins, min, max, width }
}

export function normalPdf(
  x: number,
  average: number,
  deviation: number
): number {
  if (deviation === 0) return 0
  const z = (x - average) / deviation
  return Math.exp(-0.5 * z * z) / (deviation * Math.sqrt(2 * Math.PI))
}

export function drawdownSeries(rows: Candle[]): DrawdownPoint[] {
  let peak = rows[0]?.close ?? 0
  return rows.map((row) => {
    peak = Math.max(peak, row.close)
    return {
      date: row.date,
      value: peak === 0 ? 0 : row.close / peak - 1,
    }
  })
}

export function maxDrawdown(rows: Candle[]): MaxDrawdown {
  const empty: MaxDrawdown = {
    value: 0,
    peakDate: '',
    troughDate: '',
    peakClose: 0,
    troughClose: 0,
    duration: 0,
    recoveryDate: null,
    recoveryDays: null,
  }
  if (!rows.length) return empty

  let peakIndex = 0
  let maxLoss = 0
  let drawdownPeakIndex = 0
  let troughIndex = 0

  for (let i = 0; i < rows.length; i += 1) {
    if (rows[i].close > rows[peakIndex].close) peakIndex = i
    const loss = rows[i].close / rows[peakIndex].close - 1
    if (loss < maxLoss) {
      maxLoss = loss
      drawdownPeakIndex = peakIndex
      troughIndex = i
    }
  }

  let recoveryIndex: number | null = null
  for (let i = troughIndex + 1; i < rows.length; i += 1) {
    if (rows[i].close >= rows[drawdownPeakIndex].close) {
      recoveryIndex = i
      break
    }
  }

  return {
    value: maxLoss,
    peakDate: rows[drawdownPeakIndex].date,
    troughDate: rows[troughIndex].date,
    peakClose: rows[drawdownPeakIndex].close,
    troughClose: rows[troughIndex].close,
    duration: troughIndex - drawdownPeakIndex,
    recoveryDate: recoveryIndex === null ? null : rows[recoveryIndex].date,
    recoveryDays: recoveryIndex === null ? null : recoveryIndex - troughIndex,
  }
}

export function atr(rows: Candle[], period = 14): number {
  if (rows.length < 2) return 0

  const trueRanges: number[] = []
  for (let i = 1; i < rows.length; i += 1) {
    const previousClose = rows[i - 1].close
    trueRanges.push(
      Math.max(
        rows[i].high - rows[i].low,
        Math.abs(rows[i].high - previousClose),
        Math.abs(rows[i].low - previousClose)
      )
    )
  }

  return mean(trueRanges.slice(-period))
}

export function annualizedVolatility(returns: number[], periods = 252): number {
  return std(returns) * Math.sqrt(periods)
}

export function sharpe(returns: number[], periods = 252): number | null {
  const deviation = std(returns)
  if (deviation === 0) return null
  return (mean(returns) / deviation) * Math.sqrt(periods)
}

export function beta(
  assetRows: Candle[],
  benchmarkRows: Candle[],
  days = 252
): number | null {
  const assetReturns = dailyReturns(assetRows).slice(-days)
  const benchmarkByDate = new Map(
    dailyReturns(benchmarkRows).map((item) => [item.date, item.value])
  )

  const pairs: [number, number][] = []
  for (const item of assetReturns) {
    const benchmarkReturn = benchmarkByDate.get(item.date)
    if (benchmarkReturn !== undefined) pairs.push([item.value, benchmarkReturn])
  }

  if (pairs.length < 2) return null

  const meanAsset = mean(pairs.map(([asset]) => asset))
  const meanBenchmark = mean(pairs.map(([, benchmark]) => benchmark))
  let covariance = 0
  let benchmarkVariance = 0

  for (const [asset, benchmark] of pairs) {
    covariance +=
      ((asset - meanAsset) * (benchmark - meanBenchmark)) / (pairs.length - 1)
    benchmarkVariance += (benchmark - meanBenchmark) ** 2 / (pairs.length - 1)
  }

  return benchmarkVariance === 0 ? null : covariance / benchmarkVariance
}

export function summarize(
  series: MarketSeries,
  benchmark?: MarketSeries,
  days = 252
): SummaryStats | null {
  const window = series.rows.slice(-days)
  if (!window.length) return null

  const returns = dailyReturns(window).map((item) => item.value)
  const latest = window[window.length - 1]
  const drawdown = maxDrawdown(window)
  const latestAtr = atr(window)
  const last20 = window.slice(-20)

  return {
    latest,
    windowStart: window[0],
    windowEnd: latest,
    tradingDays: window.length,
    cumulativeReturn:
      window[0].close === 0 ? 0 : latest.close / window[0].close - 1,
    annualizedVolatility: annualizedVolatility(returns),
    sharpe: sharpe(returns),
    maxDrawdown: drawdown,
    atr14: latestAtr,
    atrPct: latest.close === 0 ? 0 : latestAtr / latest.close,
    avgTurnover20: mean(last20.map((row) => row.turnover)),
    avgAmount20: mean(last20.map((row) => row.amount)),
    beta: benchmark ? beta(series.rows, benchmark.rows, days) : null,
  }
}

export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return []
  if (min === max) return [min]

  const rough = (max - min) / Math.max(1, count)
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const normalized = rough / magnitude
  const step =
    (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) *
    magnitude
  const start = Math.ceil(min / step) * step

  const ticks: number[] = []
  for (let value = start; value <= max + step * 1e-9; value += step) {
    ticks.push(Number(value.toFixed(10)))
  }
  return ticks
}

export function formatPrice(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—'
  return value.toFixed(digits)
}

/** Format a decimal return as a percentage: 0.0051 -> +0.51%. */
export function formatPct(value: number, digits = 2, signed = true): string {
  if (!Number.isFinite(value)) return '—'
  const sign = signed && value > 0 ? '+' : ''
  return `${sign}${(value * 100).toFixed(digits)}%`
}

/** Format a value already expressed in percent points: 0.51 -> +0.51%. */
export function formatPctPoint(
  value: number,
  digits = 2,
  signed = true
): string {
  if (!Number.isFinite(value)) return '—'
  const sign = signed && value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}%`
}

export function formatAmount(value: number): string {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) >= 1e8) return `${(value / 1e8).toFixed(2)} 亿`
  if (Math.abs(value) >= 1e4) return `${(value / 1e4).toFixed(2)} 万`
  return value.toFixed(0)
}

export function formatVolume(value: number): string {
  if (!Number.isFinite(value)) return '—'
  if (Math.abs(value) >= 1e4) return `${(value / 1e4).toFixed(2)} 万手`
  return `${value.toFixed(0)} 手`
}

export function formatDateShort(date: string): string {
  return date.slice(5)
}

export function formatSigned(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—'
  return `${value > 0 ? '+' : ''}${value.toFixed(digits)}`
}
