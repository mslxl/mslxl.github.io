<script lang="ts">
  import { DATASETS, type DatasetKey } from '~/content/blog/others/quant-metrics/datasets'
  import {
    buildHistogram,
    dailyReturns,
    formatPct,
    moments,
    niceTicks,
    normalPdf,
    tailRisk,
    type MarketSeries,
  } from '~/utils/market'

  interface Props {
    symbol?: DatasetKey
    series?: MarketSeries
    days?: number
    bins?: number
  }

  let { symbol = '600519', series, days = 252, bins = 36 }: Props = $props()

  const data = $derived(series ?? DATASETS[symbol])
  const window = $derived(data.rows.slice(-days))
  const returns = $derived(dailyReturns(window).map((item) => item.value))
  const histogram = $derived(buildHistogram(returns, bins))
  const risk = $derived(tailRisk(returns))
  const stats = $derived(moments(returns))

  let width = $state(680)
  const height = 252
  const margin = { top: 16, right: 12, bottom: 30, left: 42 }
  const plotWidth = $derived(Math.max(120, width - margin.left - margin.right))
  const plotHeight = $derived(height - margin.top - margin.bottom)

  const yMax = $derived.by(() => {
    if (!histogram.bins.length) return 1
    let normalMax = 0
    for (let i = 0; i <= 80; i += 1) {
      const value =
        histogram.min + ((histogram.max - histogram.min) * i) / 80
      normalMax = Math.max(
        normalMax,
        normalPdf(value, stats.mean, stats.std) *
          returns.length *
          histogram.width
      )
    }
    return (
      Math.max(
        1,
        ...histogram.bins.map((bin) => bin.count),
        normalMax
      ) * 1.08
    )
  })

  const xTicks = $derived(
    niceTicks(histogram.min * 100, histogram.max * 100, 7)
  )
  const yTicks = $derived(niceTicks(0, yMax, 4))

  function x(value: number): number {
    const span = histogram.max - histogram.min
    if (span === 0) return margin.left + plotWidth / 2
    return (
      margin.left +
      ((value - histogram.min) / span) * plotWidth
    )
  }

  function y(value: number): number {
    return margin.top + plotHeight - (value / yMax) * plotHeight
  }

  const normalPath = $derived.by(() => {
    if (!returns.length) return ''
    let path = ''
    for (let i = 0; i <= 120; i += 1) {
      const value =
        histogram.min + ((histogram.max - histogram.min) * i) / 120
      const count =
        normalPdf(value, stats.mean, stats.std) *
        returns.length *
        histogram.width
      path += `${i === 0 ? 'M' : 'L'}${x(value).toFixed(2)},${y(count).toFixed(2)} `
    }
    return path.trim()
  })

  const varX = $derived(x(risk.quantile))
  const varLabelAnchor = $derived(
    varX < margin.left + 40
      ? 'start'
      : varX > margin.left + plotWidth - 40
        ? 'end'
        : 'middle'
  )
</script>

<figure class="histogram-card">
  <header>
    <div>
      <strong>{data.name}</strong>
      <span>日收益分布 · 最近 {window.length} 个交易日</span>
    </div>
    <div class="legend">
      <span><i class="bar"></i>实际分布</span>
      <span><i class="line"></i>正态拟合</span>
      <span><i class="var"></i>VaR 95%</span>
    </div>
  </header>

  <div class="plot-wrap" bind:clientWidth={width}>
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      role="img"
      aria-label={`${data.name} 日收益率分布直方图，附正态拟合与 VaR 95% 线`}
    >
      {#each yTicks as tick}
        <line
          x1={margin.left}
          x2={margin.left + plotWidth}
          y1={y(tick)}
          y2={y(tick)}
          class="grid"
        ></line>
        <text
          x={margin.left - 6}
          y={y(tick)}
          class="axis-label"
          text-anchor="end"
          dominant-baseline="middle">{Math.round(tick)}</text
        >
      {/each}

      {#each histogram.bins as bin}
        {@const tail = (bin.x0 + bin.x1) / 2 <= risk.quantile}
        <rect
          x={x(bin.x0) + 0.5}
          y={y(bin.count)}
          width={Math.max(1, x(bin.x1) - x(bin.x0) - 1)}
          height={y(0) - y(bin.count)}
          fill={tail ? 'var(--chart-up)' : '#5b8def'}
          opacity={tail ? 0.85 : 0.62}
        >
          <title>
            {formatPct(bin.x0, 1)} ~ {formatPct(bin.x1, 1)}：{bin.count} 天
          </title>
        </rect>
      {/each}

      <path
        d={normalPath}
        fill="none"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-dasharray="4 3"
        opacity="0.55"
      ></path>

      <line
        x1={varX}
        x2={varX}
        y1={margin.top}
        y2={margin.top + plotHeight}
        stroke="var(--chart-up)"
        stroke-width="1.4"
        stroke-dasharray="4 3"
        opacity="0.85"
      ></line>
      <text
        x={varX}
        y={margin.top + 10}
        class="var-label"
        text-anchor={varLabelAnchor}>VaR 95%</text
      >

      <line
        x1={margin.left}
        x2={margin.left + plotWidth}
        y1={y(0)}
        y2={y(0)}
        class="baseline"
      ></line>

      {#each xTicks as tick}
        <text
          x={x(tick / 100)}
          y={height - 10}
          class="axis-label"
          text-anchor="middle">{formatPct(tick / 100, 1, false)}</text
        >
      {/each}
    </svg>
  </div>

  <div class="stats">
    <span><b>{returns.length}</b> 个样本</span>
    <span>日均 <b>{formatPct(stats.mean, 3)}</b></span>
    <span>日波动 <b>{formatPct(stats.std, 2, false)}</b></span>
    <span>偏度 <b>{stats.skewness.toFixed(2)}</b></span>
    <span>超额峰度 <b>{stats.excessKurtosis.toFixed(2)}</b></span>
    <span>VaR 95% <b>{formatPct(risk.varLoss, 2, false)}</b></span>
    <span>ES 95% <b>{formatPct(risk.esLoss, 2, false)}</b></span>
  </div>
</figure>

<style>
  .histogram-card {
    margin: 2rem 0;
    padding: 0.9rem 0.9rem 0.7rem;
    border: 1px solid rgba(128, 128, 128, 0.22);
    border-radius: 0.75rem;
    background: var(--chart-panel);
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.3rem 0.8rem;
    margin-bottom: 0.4rem;
  }

  header strong {
    font-size: 0.95rem;
  }

  header span {
    color: color-mix(in srgb, currentColor 55%, transparent);
    font-size: 0.7rem;
  }

  header > div:first-child {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.4rem;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem 0.7rem;
  }

  .legend span {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }

  .legend i {
    display: inline-block;
    width: 0.65rem;
    height: 0.42rem;
    border-radius: 1px;
  }

  .legend .bar {
    background: #5b8def;
    opacity: 0.65;
  }

  .legend .line {
    height: 0;
    border-top: 1.5px dashed currentColor;
    opacity: 0.65;
  }

  .legend .var {
    height: 0;
    border-top: 1.5px dashed var(--chart-up);
  }

  .plot-wrap {
    width: 100%;
  }

  svg {
    display: block;
    overflow: visible;
  }

  .grid {
    stroke: var(--chart-grid);
    stroke-width: 1;
    shape-rendering: crispEdges;
  }

  .baseline {
    stroke: currentColor;
    stroke-width: 1;
    opacity: 0.2;
  }

  .axis-label {
    fill: currentColor;
    opacity: 0.55;
    font-size: 10px;
    font-variant-numeric: tabular-nums;
  }

  .var-label {
    fill: var(--chart-up);
    font-size: 10px;
    font-weight: 600;
  }

  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.8rem;
    margin-top: 0.35rem;
    color: color-mix(in srgb, currentColor 55%, transparent);
    font-size: 0.68rem;
    font-variant-numeric: tabular-nums;
  }

  .stats b {
    color: var(--c-text);
    font-weight: 600;
  }

  @media (max-width: 640px) {
    .histogram-card {
      padding: 0.7rem 0.6rem 0.6rem;
    }
  }
</style>
