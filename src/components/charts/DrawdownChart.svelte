<script lang="ts">
  import { DATASETS, type DatasetKey } from '~/content/blog/others/quant-metrics/datasets'
  import {
    drawdownSeries,
    formatDateShort,
    formatPct,
    maxDrawdown,
    niceTicks,
    type MarketSeries,
  } from '~/utils/market'

  interface Props {
    symbol?: DatasetKey
    series?: MarketSeries
    days?: number
  }

  let { symbol = '600519', series, days = 252 }: Props = $props()

  const data = $derived(series ?? DATASETS[symbol])
  const window = $derived(data.rows.slice(-days))
  const points = $derived(drawdownSeries(window))
  const drawdown = $derived(maxDrawdown(window))

  let width = $state(680)
  const height = 230
  const margin = { top: 16, right: 14, bottom: 28, left: 44 }
  const plotWidth = $derived(Math.max(120, width - margin.left - margin.right))
  const plotHeight = $derived(height - margin.top - margin.bottom)

  const minPct = $derived.by(() => {
    const value = Math.min(0, ...points.map((point) => point.value * 100))
    return value === 0 ? -1 : value * 1.06
  })

  const yTicks = $derived(niceTicks(minPct, 0, 4))

  const xTicks = $derived.by(() => {
    if (!points.length) return [] as number[]
    const count = width < 480 ? 4 : 5
    const indices = new Set<number>()
    for (let i = 0; i < count; i += 1) {
      indices.add(Math.round(((points.length - 1) * i) / (count - 1)))
    }
    return [...indices]
  })

  const troughIndex = $derived.by(() => {
    const index = points.findIndex(
      (point) => point.value === drawdown.value
    )
    return index === -1 ? 0 : index
  })

  function x(index: number): number {
    if (points.length <= 1) return margin.left + plotWidth / 2
    return (
      margin.left + (index / (points.length - 1)) * plotWidth
    )
  }

  function y(value: number): number {
    return margin.top + ((0 - value) / (0 - minPct)) * plotHeight
  }

  const linePath = $derived.by(() => {
    if (!points.length) return ''
    return points
      .map(
        (point, index) =>
          `${index === 0 ? 'M' : 'L'}${x(index).toFixed(2)},${y(point.value * 100).toFixed(2)}`
      )
      .join(' ')
  })

  const areaPath = $derived.by(() => {
    if (!points.length) return ''
    return `${linePath} L${x(points.length - 1).toFixed(2)},${y(0).toFixed(2)} L${x(0).toFixed(2)},${y(0).toFixed(2)} Z`
  })

  const troughX = $derived(x(troughIndex))
  const troughY = $derived(y(drawdown.value * 100))
  const labelAnchor = $derived(
    troughX > margin.left + plotWidth - 110 ? 'end' : 'start'
  )
  const labelX = $derived(
    troughX > margin.left + plotWidth - 110 ? troughX - 8 : troughX + 8
  )
</script>

<figure class="drawdown-card">
  <header>
    <div>
      <strong>{data.name}</strong>
      <span>回撤曲线 · 最近 {window.length} 个交易日</span>
    </div>
    <span class="headline"
      >最大回撤 <b>{formatPct(drawdown.value)}</b></span
    >
  </header>

  <div class="plot-wrap" bind:clientWidth={width}>
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      role="img"
      aria-label={`${data.name} 回撤曲线，最大回撤 ${formatPct(drawdown.value)}`}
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
          dominant-baseline="middle">{formatPct(tick / 100, 0, false)}</text
        >
      {/each}

      {#each xTicks as index}
        <text
          x={x(index)}
          y={height - 9}
          class="axis-label"
          text-anchor={index === 0
            ? 'start'
            : index === points.length - 1
              ? 'end'
              : 'middle'}>{formatDateShort(points[index].date)}</text
        >
      {/each}

      <path d={areaPath} fill="var(--chart-up)" opacity="0.1"></path>
      <path
        d={linePath}
        fill="none"
        stroke="var(--chart-up)"
        stroke-width="1.6"
        stroke-linejoin="round"
      ></path>

      <line
        x1={margin.left}
        x2={margin.left + plotWidth}
        y1={y(0)}
        y2={y(0)}
        class="zero"
      ></line>

      <line
        x1={troughX}
        x2={troughX}
        y1={margin.top}
        y2={troughY}
        stroke="var(--chart-up)"
        stroke-width="1"
        stroke-dasharray="3 3"
        opacity="0.55"
      ></line>
      <circle
        cx={troughX}
        cy={troughY}
        r="3.5"
        fill="var(--c-bg)"
        stroke="var(--chart-up)"
        stroke-width="1.5"
      ></circle>
      <text
        x={labelX}
        y={Math.max(margin.top + 10, troughY - 8)}
        text-anchor={labelAnchor}
        class="marker-label">{formatPct(drawdown.value)}</text
      >
    </svg>
  </div>

  <div class="stats">
    <span>峰值 <b>{drawdown.peakDate}</b>（{drawdown.peakClose.toFixed(2)}）</span>
    <span>谷底 <b>{drawdown.troughDate}</b>（{drawdown.troughClose.toFixed(2)}）</span>
    <span>峰谷间隔 <b>{drawdown.duration}</b> 个交易日</span>
    <span
      >修复 <b
        >{drawdown.recoveryDate
          ? `${drawdown.recoveryDate}（${drawdown.recoveryDays} 个交易日）`
          : '尚未修复'}</b
      ></span
    >
  </div>
</figure>

<style>
  .drawdown-card {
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
    margin-bottom: 0.35rem;
  }

  header strong {
    font-size: 0.95rem;
  }

  header span {
    color: color-mix(in srgb, currentColor 55%, transparent);
    font-size: 0.7rem;
  }

  header > div {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.4rem;
  }

  .headline b {
    color: var(--chart-up);
    font-size: 0.85rem;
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

  .zero {
    stroke: currentColor;
    stroke-width: 1;
    opacity: 0.25;
  }

  .axis-label {
    fill: currentColor;
    opacity: 0.55;
    font-size: 10px;
    font-variant-numeric: tabular-nums;
  }

  .marker-label {
    fill: var(--chart-up);
    font-size: 10px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.8rem;
    margin-top: 0.3rem;
    color: color-mix(in srgb, currentColor 55%, transparent);
    font-size: 0.68rem;
    font-variant-numeric: tabular-nums;
  }

  .stats b {
    color: var(--c-text);
    font-weight: 600;
  }

  @media (max-width: 640px) {
    .drawdown-card {
      padding: 0.7rem 0.6rem 0.6rem;
    }
  }
</style>
