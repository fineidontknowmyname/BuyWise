<script lang="ts">
	import { formatRupees } from '#lib/money.js';
	import { formatPercent } from '#lib/format.js';
	let {
		title,
		description,
		items
	}: {
		title: string;
		description: string;
		items: { id: string; label: string; valuePaise: number; targetPaise: number }[] | null;
	} = $props();
	const id = $props.id();
</script>

<section class="card progress-chart" aria-labelledby={id}>
	<h2 {id}>{title}</h2>
	<p>{description}</p>
	{#if items === null}<p role="status">Progress figures are temporarily unavailable.</p>
	{:else if !items.length}<p>No targets configured.</p>
	{:else}<ul>
			{#each items as item (item.id)}
				{@const percent = item.targetPaise > 0 ? (item.valuePaise / item.targetPaise) * 100 : null}
				<li>
					<strong>{item.label}</strong>
					<p>{formatRupees(item.valuePaise)} / {formatRupees(item.targetPaise)}</p>
					{#if percent !== null}<progress
							max="100"
							value={Math.max(0, Math.min(100, percent))}
							aria-label={`${item.label}: ${formatPercent(percent)}`}
							title={`${formatPercent(percent)} · ${formatRupees(item.valuePaise)} of ${formatRupees(item.targetPaise)}`}
						></progress>
						<p>
							{formatPercent(percent)}{#if item.valuePaise > item.targetPaise}
								· {formatRupees(item.valuePaise - item.targetPaise)} above target{:else}
								· {formatRupees(item.targetPaise - item.valuePaise)} remaining{/if}
						</p>{:else}<p>No positive target set.</p>{/if}
				</li>
			{/each}
		</ul>{/if}
</section>

<style>
	.progress-chart {
		display: grid;
		gap: 12px;
		min-width: 0;
	}
	h2 {
		font-size: var(--section-title-size);
	}
	p {
		font-size: var(--text-small);
	}
	ul {
		list-style: none;
		display: grid;
		gap: 18px;
	}
	li {
		display: grid;
		gap: 6px;
		min-width: 0;
	}
	progress {
		width: 100%;
		height: 9px;
		border: 0;
		border-radius: 8px;
		overflow: hidden;
		accent-color: var(--chart-accent);
		background: var(--surface-secondary);
	}
	progress::-webkit-progress-bar {
		background: var(--surface-secondary);
	}
	progress::-webkit-progress-value {
		background: var(--chart-accent);
	}
	progress::-moz-progress-bar {
		background: var(--chart-accent);
	}
</style>
