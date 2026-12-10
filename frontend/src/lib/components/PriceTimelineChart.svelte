<script lang="ts">
	import TrendChart from './TrendChart.svelte';
	import { priceChartSeries } from '#lib/financialCharts.js';
	import { todayInIndia } from '#lib/dates.js';
	import { formatRupees } from '#lib/money.js';
	import type { PriceObservation } from '#lib/server/api.js';
	let {
		prices = [],
		targetPricePaise = 0,
		available = true
	}: {
		prices?: PriceObservation[];
		targetPricePaise?: number;
		available?: boolean;
	} = $props();
	let selectedType = $state('regular');
	const series = $derived(priceChartSeries(prices, todayInIndia()));
	const activeType = $derived(series.types.includes(selectedType) ? selectedType : series.types[0]);
	const records = $derived(
		series.accepted.filter((price) => (price.priceType || 'regular') === activeType)
	);
	const stats = $derived(
		records.length
			? {
					low: records.reduce((amount, price) => Math.min(amount, price.pricePaise), Infinity),
					high: records.reduce((amount, price) => Math.max(amount, price.pricePaise), 0),
					average: Math.round(
						records.reduce((sum, price) => sum + price.pricePaise, 0) / records.length
					)
				}
			: null
	);
</script>

<div class="price-timeline">
	{#if series.types.length > 1}<label
			>Price type<select
				class="select"
				value={activeType}
				onchange={(event) => (selectedType = event.currentTarget.value)}
				>{#each series.types as type (type)}<option value={type}>{type.replaceAll('_', ' ')}</option
					>{/each}</select
			></label
		>{/if}
	{#if available && stats}<dl class="price-stats">
			<div>
				<dt>Lowest recorded</dt>
				<dd>{formatRupees(stats.low)}</dd>
			</div>
			<div>
				<dt>Average recorded</dt>
				<dd>{formatRupees(stats.average)}</dd>
			</div>
			<div>
				<dt>Highest recorded</dt>
				<dd>{formatRupees(stats.high)}</dd>
			</div>
		</dl>{/if}
	<TrendChart
		title="Recorded price history"
		description={`INR · ${activeType ?? 'regular'} prices from loaded observations. Sources and retailers may differ. Coverage is limited to the dates recorded; this is not a live quote or forecast.`}
		points={available
			? records.map((price) => ({
					date: price.observedOn,
					valuePaise: price.pricePaise,
					label: [price.retailer, price.source, price.provenance].filter(Boolean).join(' · ')
				}))
			: null}
		targetPaise={targetPricePaise}
	/>
	{#if available && series.excluded}<p>
			{series.excluded} foreign-currency, invalid or future-dated observations excluded. No currency conversion
			is applied.
		</p>{/if}
</div>

<style>
	.price-timeline {
		display: grid;
		gap: 16px;
		min-width: 0;
	}
	.price-stats {
		display: flex;
		flex-wrap: wrap;
		gap: 16px 24px;
	}
	dt,
	label,
	p {
		font-size: var(--text-small);
		color: var(--foreground-secondary);
	}
	dd {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	label {
		display: grid;
		gap: 6px;
		max-width: 280px;
	}
</style>
