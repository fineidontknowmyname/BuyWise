<script lang="ts">
	import { trendGeometry, sampleTrend, type TrendPoint } from '#lib/financialCharts.js';
	import { formatRupees } from '#lib/money.js';
	import { formatDate } from '#lib/format.js';
	let {
		title,
		description,
		points,
		targetPaise = 0
	}: {
		title: string;
		description: string;
		points: TrendPoint[] | null;
		targetPaise?: number;
	} = $props();
	const id = $props.id();
	const chart = $derived(trendGeometry(points ?? [], targetPaise));
	const plotted = $derived(sampleTrend(chart.points));
	let tablePage = $state(0);
	const lastPage = $derived(Math.max(0, Math.ceil(chart.points.length / 50) - 1));
	const currentPage = $derived(Math.min(tablePage, lastPage));
	const tablePoints = $derived(chart.points.slice(currentPage * 50, (currentPage + 1) * 50));
	let selected = $state<number | null>(null);
	const detail = $derived(selected === null ? null : chart.points[selected]);
</script>

<section class="card trend" aria-labelledby={id}>
	<h2 {id}>{title}</h2>
	<p>{description}</p>
	{#if points === null}<p role="status">Trend records are temporarily unavailable.</p>
	{:else if !chart.points.length}<p>No dated records to display.</p>
	{:else}
		<div class="plot-scroll">
			<svg viewBox="0 0 600 210" role="img" aria-labelledby={`${id}-graph`}>
				<title id={`${id}-graph`}
					>{title}. Dates use elapsed time. Exact amounts are available in the data table.</title
				>
				{#each [chart.low, Math.round((chart.low + chart.high) / 2), chart.high] as amount, index (index)}
					{@const y = 168 - ((amount - chart.low) / (chart.high - chart.low)) * 140}
					<line x1="90" x2="540" y1={y} y2={y} stroke="var(--chart-grid)" />
					<text x="82" y={y + 4} text-anchor="end">{formatRupees(amount)}</text>
				{/each}
				{#if targetPaise > 0}<line
						x1="90"
						x2="540"
						y1={chart.targetY}
						y2={chart.targetY}
						stroke="var(--warning)"
						stroke-dasharray="6 4"
					/>{/if}
				<polyline
					points={plotted.map(({ point }) => `${point.x},${point.y}`).join(' ')}
					fill="none"
					stroke="var(--chart-accent)"
					stroke-width="2"
				/>
				{#each plotted as { point, index } (index)}
					<circle
						cx={point.x}
						cy={point.y}
						r={selected === index ? 6 : 3}
						fill="var(--chart-accent)"
						><title
							>{formatDate(point.date)}: {formatRupees(point.valuePaise)} · {point.label}</title
						></circle
					>
				{/each}
				{#if detail}<circle
						cx={detail.x}
						cy={detail.y}
						r="6"
						fill="var(--warning)"
						stroke="var(--surface)"
						stroke-width="2"
						><title>{formatDate(detail.date)}: {formatRupees(detail.valuePaise)}</title></circle
					>{/if}
				<text x="90" y="196">{formatDate(chart.points[0].date)}</text>
				<text x="540" y="196" text-anchor="end">{formatDate(chart.points.at(-1)!.date)}</text>
			</svg>
		</div>
		{#if plotted.length < chart.points.length}<p>
				Overview uses up to 300 points, retaining the low and high in each time-ordered group. All {chart
					.points.length} exact records are available in the table.
			</p>{/if}
		<p>
			Solid line: recorded amounts.{#if targetPaise > 0}&nbsp; Dashed line: target {formatRupees(
					targetPaise
				)}.{/if}
		</p>
		{#if detail}<p aria-live="polite">
				{formatDate(detail.date)} · {detail.label}:
				<strong>{formatRupees(detail.valuePaise)}</strong>
			</p>{/if}
		<details>
			<summary>View dates and exact amounts ({chart.points.length})</summary>
			{#if lastPage > 0}<div class="table-pages" role="group" aria-label={`${title} table pages`}>
					<button
						type="button"
						disabled={currentPage === 0}
						onclick={() => (tablePage = currentPage - 1)}>Previous records</button
					><span aria-live="polite">Page {currentPage + 1} of {lastPage + 1}</span><button
						type="button"
						disabled={currentPage === lastPage}
						onclick={() => (tablePage = currentPage + 1)}>Next records</button
					>
				</div>{/if}
			<div class="table-container">
				<table class="table">
					<caption>{title} records</caption><thead
						><tr><th scope="col">Date</th><th scope="col">Record</th><th scope="col">Amount</th></tr
						></thead
					><tbody
						>{#each tablePoints as point, offset (currentPage * 50 + offset)}{@const index =
								currentPage * 50 + offset}<tr
								><td
									><button
										type="button"
										aria-pressed={selected === index}
										onclick={() => (selected = selected === index ? null : index)}
										>{formatDate(point.date)}</button
									></td
								><td>{point.label}</td><td>{formatRupees(point.valuePaise)}</td></tr
							>{/each}</tbody
					>
				</table>
			</div>
		</details>
	{/if}
</section>

<style>
	.trend {
		display: grid;
		gap: 12px;
		min-width: 0;
	}
	h2 {
		font-size: var(--section-title-size);
	}
	p,
	summary {
		font-size: var(--text-small);
	}
	.plot-scroll {
		overflow-x: auto;
		min-width: 0;
	}
	svg {
		width: 100%;
		min-width: 420px;
		height: auto;
	}
	text {
		fill: var(--foreground-secondary);
		font: 11px var(--font-body);
	}
	summary {
		min-height: 44px;
		padding-block: 10px;
		cursor: pointer;
	}
	button {
		min-height: 44px;
		padding: 6px;
		border-radius: 6px;
		text-align: left;
	}
	button[aria-pressed='true'],
	button:hover {
		background: var(--surface-secondary);
	}
	caption {
		text-align: left;
		padding: 12px;
	}
	.table {
		min-width: 480px;
	}
	.table td:first-child,
	.table td:last-child {
		white-space: nowrap;
	}
	.table-pages {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
</style>
