<script lang="ts">
	import { formatRupees } from '#lib/money.js';
	let {
		weeks,
		period = '',
		through = ''
	}: {
		weeks: { label: string; income: number; expenses: number }[] | null;
		period?: string;
		through?: string;
	} = $props();
	const id = $props.id();
	const maximum = $derived(
		Math.max(1, ...(weeks ?? []).flatMap(({ income, expenses }) => [income, expenses]))
	);
</script>

<section class="card" aria-labelledby={id}>
	<h2 {id}>Monthly cash flow</h2>
	<p class="scope">
		{period} · entered income and expenses{through ? ' through ' + through : ''}. Future-dated
		records are excluded. Recorded net flow is not an account or savings balance.
	</p>
	{#if !weeks}<p>Cash flow figures are temporarily unavailable.</p>
	{:else if !weeks.some((week) => week.income || week.expenses)}<p>
			No income or expenses recorded this month.
		</p>
	{:else}
		{#each weeks as week (week.label)}
			<div class="week">
				<strong>{week.label}</strong>
				<div class="bar">
					<span>Income</span>
					<div class="bar-track" aria-hidden="true">
						<i style:width={(week.income / maximum) * 100 + '%'}></i>
					</div>
					<span title={`${week.label} income: ${formatRupees(week.income)}`}
						>{formatRupees(week.income)}</span
					>
				</div>
				<div class="bar expense">
					<span>Expenses</span>
					<div class="bar-track" aria-hidden="true">
						<i style:width={(week.expenses / maximum) * 100 + '%'}></i>
					</div>
					<span title={`${week.label} expenses: ${formatRupees(week.expenses)}`}
						>{formatRupees(week.expenses)}</span
					>
				</div>
			</div>
		{/each}
		<p class="net">
			Recorded net flow: <strong
				>{formatRupees(weeks.reduce((sum, week) => sum + week.income - week.expenses, 0))}</strong
			>
		</p>
	{/if}
</section>

<style>
	section {
		padding: clamp(1rem, 3vw, 1.5rem);
	}
	h2 {
		margin: 0 0 1rem;
		font-size: var(--section-title-size);
	}
	.week {
		display: grid;
		gap: 0.35rem;
		margin-top: 0.8rem;
	}
	.bar {
		display: grid;
		grid-template-columns: 4.5rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.85rem;
	}
	i {
		display: block;
		background: var(--success);
		height: 0.4rem;
		border-radius: 0.25rem;
	}
	.expense i {
		background: var(--danger);
	}
	.bar-track {
		min-width: 0;
		background: var(--surface-secondary);
		border-radius: 0.25rem;
	}
	.scope,
	.net {
		font-size: var(--text-small);
	}
	.net {
		margin-top: 16px;
	}
	@container workspace (max-width: 480px) {
		.bar {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
		.bar-track {
			grid-column: 1 / -1;
			grid-row: 2;
		}
		.bar > span:last-child {
			text-align: right;
		}
	}
</style>
