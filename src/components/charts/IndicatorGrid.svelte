<script lang="ts">
  import { DATASETS, type DatasetKey } from '~/content/blog/others/quant-metrics/datasets'
  import {
    formatAmount,
    formatPct,
    formatPctPoint,
    formatPrice,
    summarize,
    type MarketSeries,
  } from '~/utils/market'

  interface Props {
    symbol?: DatasetKey
    benchmark?: DatasetKey | null
    series?: MarketSeries
    days?: number
  }

  let {
    symbol = '600519',
    benchmark = '000300',
    series,
    days = 252,
  }: Props = $props()

  const data = $derived(series ?? DATASETS[symbol])
  const benchmarkData = $derived(
    benchmark === null ? undefined : DATASETS[benchmark]
  )
  const stats = $derived(summarize(data, benchmarkData, days))

  interface Card {
    label: string
    value: string
    hint: string
    tone?: 'up' | 'down' | ''
  }

  const cards = $derived.by<Card[]>(() => {
    if (!stats) return []

    const drawdown = stats.maxDrawdown
    return [
      {
        label: '最新收盘',
        value: formatPrice(stats.latest.close),
        hint: `${stats.latest.date} · ${formatPctPoint(stats.latest.changePct)}`,
        tone: stats.latest.changePct > 0 ? 'up' : stats.latest.changePct < 0 ? 'down' : '',
      },
      {
        label: `近 ${stats.tradingDays} 个交易日收益`,
        value: formatPct(stats.cumulativeReturn),
        hint: `${stats.windowStart.date} → ${stats.windowEnd.date}`,
        tone: stats.cumulativeReturn > 0 ? 'up' : stats.cumulativeReturn < 0 ? 'down' : '',
      },
      {
        label: '年化波动率',
        value: formatPct(stats.annualizedVolatility, 2, false),
        hint: '日收益标准差 × √252',
      },
      {
        label: '夏普比率',
        value: stats.sharpe === null ? '—' : stats.sharpe.toFixed(2),
        hint: '无风险利率按 0 计，年化',
      },
      {
        label: '最大回撤',
        value: formatPct(drawdown.value),
        hint: drawdown.peakDate
          ? `${drawdown.peakDate} → ${drawdown.troughDate}`
          : '按收盘价计算',
        tone: 'down',
      },
      {
        label: 'ATR(14)',
        value: formatPrice(stats.atr14),
        hint: `占收盘价 ${formatPct(stats.atrPct, 2, false)}`,
      },
      {
        label: '20 日平均换手率',
        value: formatPctPoint(stats.avgTurnover20, 2, false),
        hint: '股票按流通股本，指数按成分股汇总',
      },
      {
        label: '20 日平均成交额',
        value: formatAmount(stats.avgAmount20),
        hint: '每日成交金额的 20 日均值',
      },
      {
        label: 'Beta',
        value: stats.beta === null ? '—' : stats.beta.toFixed(2),
        hint: benchmarkData
          ? `近 ${stats.tradingDays} 个交易日，对${benchmarkData.name}`
          : '没有提供基准',
      },
    ]
  })
</script>

<section class="indicator-card">
  <header>
    <div>
      <strong>{data.name}</strong>
      <span>{data.symbol} · 参数快照</span>
    </div>
    {#if stats}
      <span class="window"
        >{stats.windowStart.date} 至 {stats.windowEnd.date} ·
        {stats.tradingDays} 个交易日</span
      >
    {/if}
  </header>

  <div class="grid">
    {#each cards as card}
      <div class="metric">
        <span class="label">{card.label}</span>
        <span class="value" class:up={card.tone === 'up'} class:down={card.tone === 'down'}
          >{card.value}</span
        >
        <span class="hint">{card.hint}</span>
      </div>
    {/each}
  </div>
</section>

<style>
  .indicator-card {
    margin: 2rem 0;
    padding: 0.9rem;
    border: 1px solid rgba(128, 128, 128, 0.22);
    border-radius: 0.75rem;
    background: var(--chart-panel);
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.25rem 0.8rem;
    margin-bottom: 0.7rem;
  }

  header strong {
    font-size: 0.95rem;
  }

  header span {
    color: color-mix(in srgb, currentColor 55%, transparent);
    font-size: 0.7rem;
  }

  header div {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.4rem;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(142px, 1fr));
    gap: 0.45rem;
  }

  .metric {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    padding: 0.5rem 0.55rem;
    border-radius: 0.45rem;
    background: color-mix(in srgb, currentColor 4%, transparent);
  }

  .label {
    color: color-mix(in srgb, currentColor 58%, transparent);
    font-size: 0.68rem;
  }

  .value {
    font-size: 1.1rem;
    font-weight: 650;
    line-height: 1.25;
    font-variant-numeric: tabular-nums;
  }

  .hint {
    color: color-mix(in srgb, currentColor 45%, transparent);
    font-size: 0.64rem;
    line-height: 1.35;
  }

  .up {
    color: var(--chart-up);
  }

  .down {
    color: var(--chart-down);
  }

  @media (max-width: 640px) {
    .indicator-card {
      padding: 0.7rem;
    }

    .grid {
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    }
  }
</style>
