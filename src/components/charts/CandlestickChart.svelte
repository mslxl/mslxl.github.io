<script lang="ts">
  import { DATASETS, type DatasetKey } from '~/content/blog/others/quant-metrics/datasets'
  import {
    formatAmount,
    formatDateShort,
    formatPctPoint,
    formatPrice,
    formatVolume,
    niceTicks,
    sma,
    type MarketSeries,
  } from '~/utils/market'

  interface Props {
    symbol?: DatasetKey
    series?: MarketSeries
    height?: number
    initialBars?: number
    showVolume?: boolean
  }

  let {
    symbol = '600519',
    series,
    height = 460,
    initialBars = 126,
    showVolume = true,
  }: Props = $props()

  const MA_PERIODS = [5, 10, 20, 60] as const
  type MAPeriod = (typeof MA_PERIODS)[number]

  const MA_COLORS: Record<MAPeriod, string> = {
    5: 'var(--chart-ma-5)',
    10: 'var(--chart-ma-10)',
    20: 'var(--chart-ma-20)',
    60: 'var(--chart-ma-60)',
  }

  const RANGES = [
    { label: '3M', bars: 63 },
    { label: '6M', bars: 126 },
    { label: '1Y', bars: 252 },
    { label: '全部', bars: 0 },
  ] as const

  const data = $derived(series ?? DATASETS[symbol])
  const latest = $derived(data.rows[data.rows.length - 1]!)

  let rangeBars = $state(initialBars)
  let width = $state(760)
  let hoverIndex = $state<number | null>(null)
  let maOn = $state<Record<MAPeriod, boolean>>({
    5: true,
    10: false,
    20: true,
    60: true,
  })

  const margin = { top: 18, right: 58, bottom: 26, left: 10 }
  const gap = 18

  const totalBars = $derived(data.rows.length)
  const viewLength = $derived(
    rangeBars === 0 ? totalBars : Math.min(rangeBars, totalBars)
  )
  const view = $derived(data.rows.slice(-viewLength))
  const startIndex = $derived(totalBars - view.length)

  const plotWidth = $derived(Math.max(120, width - margin.left - margin.right))
  const totalPlotHeight = $derived(height - margin.top - margin.bottom)
  const priceHeight = $derived(
    showVolume ? totalPlotHeight * 0.72 : totalPlotHeight
  )
  const volumeHeight = $derived(
    showVolume ? totalPlotHeight - priceHeight - gap : 0
  )
  const volumeTop = $derived(margin.top + priceHeight + gap)

  const closes = $derived(data.rows.map((row) => row.close))
  const maFull = $derived({
    5: sma(closes, 5),
    10: sma(closes, 10),
    20: sma(closes, 20),
    60: sma(closes, 60),
  } as Record<MAPeriod, (number | null)[]>)

  const maVisible = $derived.by(() => {
    const result = {} as Record<MAPeriod, (number | null)[]>
    for (const period of MA_PERIODS) {
      result[period] = maFull[period].slice(startIndex)
    }
    return result
  })

  const step = $derived(plotWidth / Math.max(1, view.length))
  const candleWidth = $derived(
    Math.max(1, Math.min(14, step * 0.64))
  )

  const priceDomain = $derived.by(() => {
    let min = Number.POSITIVE_INFINITY
    let max = Number.NEGATIVE_INFINITY

    for (const candle of view) {
      min = Math.min(min, candle.low)
      max = Math.max(max, candle.high)
    }

    for (const period of MA_PERIODS) {
      if (!maOn[period]) continue
      for (const value of maVisible[period]) {
        if (value === null) continue
        min = Math.min(min, value)
        max = Math.max(max, value)
      }
    }

    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      return { min: 0, max: 1 }
    }

    const padding = (max - min) * 0.05 || Math.abs(max) * 0.01 || 1
    return { min: min - padding, max: max + padding }
  })

  const priceTicks = $derived(
    niceTicks(priceDomain.min, priceDomain.max, 5)
  )
  const volumeMax = $derived(
    Math.max(1, ...view.map((candle) => candle.volume))
  )

  const xTicks = $derived.by(() => {
    if (!view.length) return [] as number[]
    const count = width < 480 ? 4 : 5
    const indices = new Set<number>()
    for (let i = 0; i < count; i += 1) {
      indices.add(Math.round(((view.length - 1) * i) / (count - 1)))
    }
    return [...indices]
  })

  const hover = $derived(
    hoverIndex === null
      ? null
      : {
          index: hoverIndex,
          candle: view[hoverIndex],
          x: x(hoverIndex),
        }
  )

  const hoverMAs = $derived.by(() => {
    if (hoverIndex === null) return []
    return MA_PERIODS.filter((period) => maOn[period])
      .map((period) => ({
        period,
        value: maVisible[period][hoverIndex],
      }))
      .filter(
        (item): item is { period: MAPeriod; value: number } =>
          item.value !== null
      )
  })

  function x(index: number): number {
    return margin.left + step * (index + 0.5)
  }

  function yPrice(value: number): number {
    return (
      margin.top +
      ((priceDomain.max - value) / (priceDomain.max - priceDomain.min)) *
        priceHeight
    )
  }

  function yVolume(value: number): number {
    return volumeTop + volumeHeight - (value / volumeMax) * volumeHeight
  }

  function maPath(values: (number | null)[]): string {
    let path = ''
    let drawing = false

    values.forEach((value, index) => {
      if (value === null) {
        drawing = false
        return
      }
      path += `${drawing ? 'L' : 'M'}${x(index).toFixed(2)},${yPrice(value).toFixed(2)} `
      drawing = true
    })

    return path.trim()
  }

  function handlePointer(event: PointerEvent) {
    const target = event.currentTarget as SVGRectElement
    const svg = target.ownerSVGElement
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const px = ((event.clientX - rect.left) / rect.width) * width
    const index = Math.floor((px - margin.left) / step)
    hoverIndex = Math.max(0, Math.min(view.length - 1, index))
  }

  function toggleMA(period: MAPeriod) {
    maOn = { ...maOn, [period]: !maOn[period] }
  }
</script>

<figure class="chart-card">
  <header class="chart-head">
    <div class="identity">
      <strong>{data.name}</strong>
      <span>{data.symbol} · 日线（{data.adjust}）</span>
    </div>
    <div class="latest">
      <span class="price">{formatPrice(latest.close)}</span>
      <span
        class:up={latest.changePct > 0}
        class:down={latest.changePct < 0}
        class="change">{formatPctPoint(latest.changePct)}</span
      >
      <span class="date">{latest.date}</span>
    </div>
  </header>

  <div class="controls">
    <div class="ranges" aria-label="时间范围">
      {#each RANGES as range}
        <button
          type="button"
          class:active={rangeBars === range.bars}
          onclick={() => (rangeBars = range.bars)}>{range.label}</button
        >
      {/each}
    </div>
    <div class="mas" aria-label="均线">
      {#each MA_PERIODS as period}
        <button
          type="button"
          class:active={maOn[period]}
          onclick={() => toggleMA(period)}
        >
          <i style:background={MA_COLORS[period]}></i>MA{period}
        </button>
      {/each}
    </div>
  </div>

  <div class="plot-wrap" bind:clientWidth={width}>
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      role="img"
      aria-label={`${data.name} 日 K 线图，含均线与成交量`}
    >
      <rect
        x={margin.left}
        y={margin.top}
        width={plotWidth}
        height={priceHeight}
        fill="var(--chart-panel)"
      ></rect>

      {#each priceTicks as tick}
        <line
          x1={margin.left}
          x2={margin.left + plotWidth}
          y1={yPrice(tick)}
          y2={yPrice(tick)}
          class="grid"
        ></line>
        <text
          x={width - margin.right + 6}
          y={yPrice(tick)}
          class="axis-label"
          dominant-baseline="middle">{formatPrice(tick)}</text
        >
      {/each}

      {#each xTicks as index}
        <line
          x1={x(index)}
          x2={x(index)}
          y1={margin.top}
          y2={margin.top + totalPlotHeight}
          class="grid"
        ></line>
        <text
          x={x(index)}
          y={height - 8}
          class="axis-label"
          text-anchor={index === 0
            ? 'start'
            : index === view.length - 1
              ? 'end'
              : 'middle'}>{formatDateShort(view[index].date)}</text
        >
      {/each}

      {#each view as candle, index (candle.date)}
        {@const up = candle.close >= candle.open}
        {@const bodyTop = yPrice(Math.max(candle.open, candle.close))}
        {@const bodyBottom = yPrice(Math.min(candle.open, candle.close))}
        <line
          x1={x(index)}
          x2={x(index)}
          y1={yPrice(candle.high)}
          y2={yPrice(candle.low)}
          stroke={up ? 'var(--chart-up)' : 'var(--chart-down)'}
          stroke-width="1"
        ></line>
        <rect
          x={x(index) - candleWidth / 2}
          y={bodyTop}
          width={candleWidth}
          height={Math.max(1, bodyBottom - bodyTop)}
          fill={up ? 'var(--chart-up)' : 'var(--chart-down)'}
        ></rect>
      {/each}

      {#each MA_PERIODS as period}
        {#if maOn[period]}
          <path
            d={maPath(maVisible[period])}
            fill="none"
            stroke={MA_COLORS[period]}
            stroke-width="1.5"
            stroke-linejoin="round"
            opacity="0.9"
          ></path>
        {/if}
      {/each}

      {#if showVolume}
        <line
          x1={margin.left}
          x2={margin.left + plotWidth}
          y1={volumeTop - 9}
          y2={volumeTop - 9}
          class="grid"
        ></line>
        <text x={margin.left} y={volumeTop + 2} class="panel-label"
          >成交量</text
        >
        <text
          x={width - margin.right + 6}
          y={volumeTop + 2}
          class="axis-label"
          dominant-baseline="middle">{formatVolume(volumeMax)}</text
        >
        {#each view as candle, index (candle.date)}
          {@const up = candle.close >= candle.open}
          <rect
            x={x(index) - candleWidth / 2}
            y={yVolume(candle.volume)}
            width={candleWidth}
            height={volumeTop + volumeHeight - yVolume(candle.volume)}
            fill={up ? 'var(--chart-up)' : 'var(--chart-down)'}
            opacity="0.5"
          ></rect>
        {/each}
      {/if}

      {#if hover}
        <line
          x1={hover.x}
          x2={hover.x}
          y1={margin.top}
          y2={margin.top + totalPlotHeight}
          class="crosshair"
        ></line>
        <circle
          cx={hover.x}
          cy={yPrice(hover.candle.close)}
          r="3.5"
          fill="var(--c-bg)"
          stroke="currentColor"
          stroke-width="1.5"
        ></circle>
      {/if}

      <rect
        x={margin.left}
        y={margin.top}
        width={plotWidth}
        height={totalPlotHeight}
        fill="transparent"
        style="touch-action: pan-y;"
        onpointermove={handlePointer}
        onpointerdown={handlePointer}
        onpointerleave={() => (hoverIndex = null)}
      ></rect>
    </svg>

    {#if hover}
      {@const left = Math.min(
        Math.max(hover.x, 118),
        Math.max(118, width - 118)
      )}
      <div class="tooltip" style:left={`${left}px`}>
        <div class="tip-date">{hover.candle.date}</div>
        <div class="tip-grid">
          <span>开</span><b>{formatPrice(hover.candle.open)}</b>
          <span>高</span><b>{formatPrice(hover.candle.high)}</b>
          <span>低</span><b>{formatPrice(hover.candle.low)}</b>
          <span>收</span><b>{formatPrice(hover.candle.close)}</b>
        </div>
        <div class="tip-row">
          <span>涨跌</span>
          <b
            class:up={hover.candle.changePct > 0}
            class:down={hover.candle.changePct < 0}
            >{formatPctPoint(hover.candle.changePct)}</b
          >
          <span>振幅</span>
          <b>{formatPctPoint(hover.candle.amplitude, 2, false)}</b>
        </div>
        <div class="tip-row">
          <span>成交量</span><b>{formatVolume(hover.candle.volume)}</b>
        </div>
        <div class="tip-row">
          <span>成交额</span><b>{formatAmount(hover.candle.amount)}</b>
        </div>
        <div class="tip-row">
          <span>换手率</span>
          <b>{formatPctPoint(hover.candle.turnover, 2, false)}</b>
        </div>
        {#if hoverMAs.length}
          <div class="tip-mas">
            {#each hoverMAs as item}
              <span>
                <i style:background={MA_COLORS[item.period]}></i>MA{item.period}
                {formatPrice(item.value)}
              </span>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>
</figure>

<style>
  .chart-card {
    margin: 2rem 0;
    padding: 0.9rem 0.9rem 0.7rem;
    border: 1px solid rgba(128, 128, 128, 0.22);
    border-radius: 0.75rem;
    background: var(--chart-panel);
  }

  .chart-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.4rem 1rem;
    margin-bottom: 0.55rem;
  }

  .identity {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.45rem;
  }

  .identity strong {
    font-size: 1rem;
    color: var(--c-text);
  }

  .identity span,
  .date {
    color: color-mix(in srgb, currentColor 55%, transparent);
    font-size: 0.72rem;
  }

  .latest {
    display: flex;
    align-items: baseline;
    gap: 0.45rem;
    font-variant-numeric: tabular-nums;
  }

  .price {
    font-size: 1.2rem;
    font-weight: 650;
  }

  .change {
    font-size: 0.82rem;
    font-weight: 600;
  }

  .up {
    color: var(--chart-up);
  }

  .down {
    color: var(--chart-down);
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    margin-bottom: 0.35rem;
  }

  .ranges,
  .mas {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    border: 1px solid rgba(128, 128, 128, 0.28);
    border-radius: 0.35rem;
    background: transparent;
    color: inherit;
    padding: 0.12rem 0.45rem;
    font-size: 0.7rem;
    line-height: 1.5;
    cursor: pointer;
    opacity: 0.62;
  }

  button:hover {
    opacity: 1;
  }

  button.active {
    opacity: 1;
    background: rgba(128, 128, 128, 0.16);
    font-weight: 600;
  }

  button i {
    width: 0.55rem;
    height: 0.16rem;
    border-radius: 1rem;
    display: inline-block;
  }

  .plot-wrap {
    position: relative;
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

  .axis-label,
  .panel-label {
    fill: currentColor;
    opacity: 0.55;
    font-size: 10px;
    font-variant-numeric: tabular-nums;
  }

  .panel-label {
    opacity: 0.45;
  }

  .crosshair {
    stroke: currentColor;
    stroke-width: 1;
    stroke-dasharray: 3 3;
    opacity: 0.45;
    pointer-events: none;
  }

  .tooltip {
    position: absolute;
    top: 0.35rem;
    z-index: 3;
    width: 218px;
    padding: 0.5rem 0.6rem;
    transform: translateX(-50%);
    border: 1px solid rgba(128, 128, 128, 0.28);
    border-radius: 0.45rem;
    background: var(--chart-tooltip-bg);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.12);
    font-size: 0.7rem;
    line-height: 1.55;
    font-variant-numeric: tabular-nums;
    pointer-events: none;
  }

  .tip-date {
    font-weight: 650;
    margin-bottom: 0.2rem;
  }

  .tip-grid {
    display: grid;
    grid-template-columns: auto 1fr auto 1fr;
    gap: 0 0.4rem;
  }

  .tip-grid span,
  .tip-row span {
    opacity: 0.55;
  }

  .tip-row {
    display: flex;
    gap: 0.4rem;
    align-items: baseline;
  }

  .tip-row span:nth-of-type(2) {
    margin-left: 0.35rem;
  }

  .tip-mas {
    display: flex;
    flex-wrap: wrap;
    gap: 0.15rem 0.55rem;
    margin-top: 0.25rem;
    padding-top: 0.25rem;
    border-top: 1px solid rgba(128, 128, 128, 0.2);
    opacity: 0.8;
  }

  .tip-mas span {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
  }

  .tip-mas i {
    width: 0.5rem;
    height: 0.14rem;
    border-radius: 1rem;
  }

  @media (max-width: 640px) {
    .chart-card {
      padding: 0.7rem 0.6rem 0.6rem;
    }

    .controls {
      justify-content: flex-start;
    }

    .tooltip {
      width: 196px;
    }
  }
</style>
