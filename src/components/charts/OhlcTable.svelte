<script lang="ts">
  import { DATASETS, type DatasetKey } from '~/content/blog/others/quant-metrics/datasets'
  import {
    formatAmount,
    formatPctPoint,
    formatPrice,
    type MarketSeries,
  } from '~/utils/market'

  interface Props {
    symbol?: DatasetKey
    series?: MarketSeries
    rows?: number
  }

  let { symbol = '600519', series, rows = 10 }: Props = $props()

  const data = $derived(series ?? DATASETS[symbol])
  const visibleRows = $derived(data.rows.slice(-rows))
</script>

<figure class="table-card">
  <figcaption class="table-title">
    {data.name}（{data.symbol}）最近 {visibleRows.length} 个交易日
  </figcaption>

  <div class="scroll">
    <table class="ohlc-table">
      <thead>
        <tr>
          <th scope="col">日期</th>
          <th scope="col">开盘</th>
          <th scope="col">最高</th>
          <th scope="col">最低</th>
          <th scope="col">收盘</th>
          <th scope="col">涨跌幅</th>
          <th scope="col">振幅</th>
          <th scope="col">成交额</th>
          <th scope="col">换手率</th>
        </tr>
      </thead>
      <tbody>
        {#each visibleRows as row (row.date)}
          <tr>
            <td class="date">{row.date}</td>
            <td>{formatPrice(row.open)}</td>
            <td>{formatPrice(row.high)}</td>
            <td>{formatPrice(row.low)}</td>
            <td class="close">{formatPrice(row.close)}</td>
            <td
              class:up={row.changePct > 0}
              class:down={row.changePct < 0}
              class="change">{formatPctPoint(row.changePct)}</td
            >
            <td>{formatPctPoint(row.amplitude, 2, false)}</td>
            <td>{formatAmount(row.amount)}</td>
            <td>{formatPctPoint(row.turnover, 2, false)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</figure>

<style>
  .table-card {
    margin: 2rem 0;
  }

  .table-title {
    color: color-mix(in srgb, currentColor 60%, transparent);
    font-size: 0.72rem;
    margin-top: 0;
    margin-bottom: 0.35rem;
  }

  .scroll {
    overflow-x: auto;
    border: 1px solid rgba(128, 128, 128, 0.22);
    border-radius: 0.55rem;
  }

  table.ohlc-table {
    width: 100%;
    min-width: 620px;
    margin: 0;
    border-collapse: collapse;
    font-size: 0.71rem;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
  }

  .ohlc-table th {
    padding: 0.38rem 0.42rem;
    text-align: right;
    font-size: 0.65rem;
    font-weight: 600;
    white-space: nowrap;
    color: color-mix(in srgb, currentColor 58%, transparent);
    background: rgba(128, 128, 128, 0.06);
  }

  .ohlc-table th:first-child,
  .ohlc-table td:first-child {
    text-align: left;
  }

  .ohlc-table td {
    padding: 0.32rem 0.42rem;
    text-align: right;
    white-space: nowrap;
    border-bottom: 1px solid rgba(128, 128, 128, 0.12);
  }

  .ohlc-table tbody tr:last-child td {
    border-bottom: 0;
  }

  .ohlc-table tbody tr:hover td {
    background: rgba(128, 128, 128, 0.06);
  }

  .date {
    color: color-mix(in srgb, currentColor 62%, transparent);
  }

  .close {
    font-weight: 600;
  }

  .change {
    font-weight: 600;
  }

  .up {
    color: var(--chart-up);
  }

  .down {
    color: var(--chart-down);
  }
</style>
