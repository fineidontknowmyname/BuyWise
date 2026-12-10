<script lang="ts">
	import { trendGeometry, type TrendPoint } from '#lib/financialCharts.js';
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
					points={chart.points.map((point) => `${point.x},${point.y}`).join(' ')}
					fill="none"
					stroke="var(--chart-accent)"
					stroke-width="2"
				/>
				{#each chart.points as point, index (index)}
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
				<text x="90" y="196">{formatDate(chart.points[0].date)}</text>
				<text x="540" y="196" text-anchor="end">{formatDate(chart.points.at(-1)!.date)}</text>
			</svg>
		</div>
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
			<div class="table-container">
				<table class="table">
					<caption>{title} records</caption><thead
						><tr><th scope="col">Date</th><th scope="col">Record</th><th scope="col">Amount</th></tr
						></thead
					><tbody
						>{#each chart.points as point, index (index)}<tr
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
</style>
