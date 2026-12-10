<script lang="ts">
	import { doughnutSegments, type ChartItem } from '#lib/financialCharts.js';
	import { formatRupees } from '#lib/money.js';
	import { formatPercent } from '#lib/format.js';
	let {
		title,
		description,
		items,
		unavailable = 'Figures are temporarily unavailable.'
	}: {
		title: string;
		description: string;
		items: ChartItem[] | null;
		unavailable?: string;
	} = $props();
	const id = $props.id();
	const chart = $derived(doughnutSegments(items ?? []));
	let selected = $state<string | null>(null);
	const detail = $derived(chart.segments.find((item) => item.id === selected));
	function share(percent: number) {
		return percent > 0 && percent < 0.1 ? '<0.1%' : formatPercent(percent);
	}
	function color(key: string) {
		let hash = 0;
		for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
		return `var(--chart-series-${hash % 8})`;
	}
</script>

<section class="card distribution" aria-labelledby={id}>
	<h2 {id}>{title}</h2>
	<p>{description}</p>
	{#if items === null}<p role="status">{unavailable}</p>
	{:else if !chart.total}<p>No amounts to display for this period.</p>
	{:else}
		<div class="distribution-layout">
			<div class="ring">
				<svg viewBox="0 0 120 120" aria-hidden="true">
					{#each chart.segments as item (item.id)}
						<circle
							cx="60"
							cy="60"
							r="48"
							pathLength="100"
							fill="none"
							stroke={color(item.id)}
							stroke-width={selected === item.id ? 15 : 12}
							stroke-dasharray={`${item.percent} ${100 - item.percent}`}
							stroke-dashoffset={-item.offset}
							transform="rotate(-90 60 60)"
							><title>{item.label}: {formatRupees(item.valuePaise)} ({share(item.percent)})</title
							></circle
						>
					{/each}
				</svg>
				<div class="ring-total"><span>Total</span><strong>{formatRupees(chart.total)}</strong></div>
			</div>
			<ul class="legend" aria-label={`${title} amounts and shares`}>
				{#each chart.segments as item (item.id)}
					<li>
						<button
							type="button"
							aria-pressed={selected === item.id}
							onclick={() => (selected = selected === item.id ? null : item.id)}
							title={`${item.label}: ${formatRupees(item.valuePaise)} (${share(item.percent)})`}
							><span class="swatch" style:background={color(item.id)}></span><span
								>{item.label}</span
							><strong
								>{formatRupees(item.valuePaise)}
								<small>{share(item.percent)}</small></strong
							></button
						>
					</li>
				{/each}
			</ul>
		</div>
		<p class="selection" aria-live="polite">
			{#if detail}{detail.label}: {formatRupees(detail.valuePaise)} · {share(detail.percent)} of this
				total.{:else}Select a category to highlight its share.{/if}
		</p>
	{/if}
</section>

<style>
	.distribution {
		min-width: 0;
		container: distribution / inline-size;
		display: grid;
		gap: 16px;
	}
	h2 {
		font-size: var(--section-title-size);
	}
	p {
		font-size: var(--text-small);
	}
	.distribution-layout {
		display: grid;
		grid-template-columns: minmax(0, 210px) minmax(0, 1fr);
		gap: 24px;
		align-items: center;
	}
	.ring {
		position: relative;
		width: 100%;
		max-width: 210px;
		margin-inline: auto;
	}
	svg {
		width: 100%;
		height: auto;
	}
	.ring-total {
		position: absolute;
		inset: 28% 16%;
		display: grid;
		align-content: center;
		text-align: center;
		min-width: 0;
		font-variant-numeric: tabular-nums;
	}
	.ring-total span {
		font-size: var(--text-caption);
		color: var(--foreground-secondary);
	}
	.ring-total strong {
		font-size: clamp(12px, 4cqi, 18px);
		overflow-wrap: anywhere;
	}
	.legend {
		list-style: none;
		min-width: 0;
		display: grid;
		gap: 4px;
	}
	button {
		width: 100%;
		min-height: 44px;
		display: grid;
		grid-template-columns: 12px minmax(0, 1fr) minmax(0, auto);
		gap: 10px;
		align-items: center;
		text-align: left;
		padding: 8px;
		border-radius: 8px;
		font-size: var(--text-small);
	}
	button:hover,
	button[aria-pressed='true'] {
		background: var(--surface-secondary);
	}
	.swatch {
		width: 12px;
		height: 12px;
		border-radius: 3px;
	}
	strong {
		font-variant-numeric: tabular-nums;
	}
	button strong {
		text-align: right;
	}
	small {
		display: block;
		font-weight: 400;
		color: var(--foreground-secondary);
	}
	.selection {
		min-height: 42px;
	}
	@container distribution (max-width: 480px) {
		.distribution-layout {
			grid-template-columns: minmax(0, 1fr);
			gap: 12px;
		}
	}
</style>
