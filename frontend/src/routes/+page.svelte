<script lang="ts">
	import DoughnutChart from '#lib/components/DoughnutChart.svelte';
	import { resolve } from '$app/paths';
	import { formatRupees } from '#lib/money.js';
	import { formatDate, formatPercent } from '#lib/format.js';
	import FinancialChart from '#lib/components/FinancialChart.svelte';
	import ActivityList from '#lib/components/ActivityList.svelte';
	import QuickExpenseModal from '#lib/components/QuickExpenseModal.svelte';
	import type { PageProps } from './$types';
	import { Wallet, Target, Plus, ArrowRight, Sparkles, TrendingUp, List } from '@lucide/svelte';

	let { data }: PageProps = $props();

	let showQuickExpenseModal = $state(false);

	const greeting = $derived(
		data.hour < 12 ? 'Good morning' : data.hour < 17 ? 'Good afternoon' : 'Good evening'
	);
	const date = $derived(formatDate(data.today, 'full'));
	const capacity = $derived(
		data.foundation?.profile.moneyPlan ? data.foundation.capacity.safeSavingsPaise : null
	);
	const metrics = $derived([
		{
			label: 'Recorded income',
			detail: 'This month · entered records',
			icon: Wallet,
			amount: data.weeks ? data.monthlyIncomePaise : null
		},
		{
			label: 'Recorded expenses',
			detail: 'This month · entered records',
			icon: List,
			amount: data.weeks ? data.monthlyExpensePaise : null
		},
		{
			label: 'Planned monthly savings',
			detail: 'Income minus planned spending',
			icon: TrendingUp,
			amount: capacity
		},
		{
			label: 'Recorded goal savings',
			detail: 'Active goals · backing checked separately',
			icon: Target,
			amount: data.goalsAvailable ? data.totalSavingsPaise : null
		}
	]);
	const verdicts = [
		{ state: 'SAVE_MORE', label: 'Save more' },
		{ state: 'BUY', label: 'Buy' },
		{ state: 'REASSESS', label: 'Reassess' },
		{ state: 'WAIT', label: 'Wait' }
	];
	const verdictCopy = {
		BUY: 'Your goal has enough backed savings and the price meets the buying criteria.',
		WAIT: 'Your funds are ready. Wait for a price that meets your buying criteria.',
		SAVE_MORE: 'The price meets the buying criteria. Build up your goal savings before purchasing.',
		REASSESS: 'Review your savings, price evidence and financial assumptions before buying.'
	};
	const amountLabel = (paise: number) => formatRupees(paise).replace(/\.00$/, '');

	// Budget calculations
	const budgetSpent = $derived(data.budgetReport?.totalSpentPaise ?? 0);
	const budgetLimit = $derived(data.budgetReport?.totalLimitPaise ?? 0);
	const budgetRemaining = $derived(data.budgetReport?.totalRemainingPaise ?? 0);

	const budgetUtilization = $derived(
		budgetLimit > 0 ? Math.min(100, Math.round((budgetSpent / budgetLimit) * 100)) : 0
	);
</script>

<svelte:head>
	<title>BuyWise - Overview Dashboard</title>
</svelte:head>

<div class="dashboard-page">
	<div class="overview-heading">
		<div>
			<h1>
				{greeting}{data.workspacePreferences?.displayName
					? `, ${data.workspacePreferences.displayName}`
					: ''}
			</h1>
			<p>{date}</p>
		</div>
		<div class="overview-actions">
			<button
				type="button"
				class="btn btn-secondary"
				onclick={() => (showQuickExpenseModal = true)}
			>
				<Sparkles size={15} /> Quick-add expense
			</button>
			<a class="btn btn-primary" href="{resolve('/goals')}?create=yes">
				<span class="icon-tile"><Plus size={16} /></span> New goal
			</a>
		</div>
	</div>

	{#if data.loadIncomplete}
		<p class="dashboard-alert" role="alert">Some dashboard figures are temporarily unavailable.</p>
	{/if}

	<section class="next-step" aria-labelledby="next-step-title">
		<div>
			<p class="eyebrow">Your next step</p>
			{#if !data.goalsAvailable}
				<h2 id="next-step-title">Reconnect with your purchase plans</h2>
				<p>Your goals could not be loaded. Open Purchase goals to try again.</p>
			{:else if !data.goals.length}
				<h2 id="next-step-title">What would you like to save for?</h2>
				<p>Choose a purchase and a target. Add your monthly plan when you’re ready.</p>
			{:else if !data.foundation}
				<h2 id="next-step-title">Your monthly money plan is temporarily unavailable</h2>
				<p>You can still open your goals. Refresh your setup before relying on an estimate.</p>
			{:else if !data.foundation.profile.moneyPlan}
				<h2 id="next-step-title">How much can you save each month?</h2>
				<p>Enter income and planned spending once. We’ll use the savings left for your goals.</p>
			{:else}
				<h2 id="next-step-title">
					Keep {data.milestone?.name ?? 'your next purchase'} moving forward
				</h2>
				<p>
					Review your contribution plan. Recorded savings and purchase readiness are checked
					separately.
				</p>
			{/if}
		</div>
		{#if !data.goalsAvailable}
			<a class="btn btn-accent" href={resolve('/goals')}>Open goals <ArrowRight size={16} /></a>
		{:else if !data.goals.length}
			<a class="btn btn-accent" href="{resolve('/goals')}?create=yes"
				>Create a goal <Plus size={16} /></a
			>
		{:else if data.foundation && !data.foundation.profile.moneyPlan}
			<a class="btn btn-accent" href={resolve('/accounts')}
				>Set up My Money <ArrowRight size={16} /></a
			>
		{:else if data.milestone}
			<a class="btn btn-accent" href={resolve('/goals/[id]/plan', { id: data.milestone.id })}
				>Review saving plan <ArrowRight size={16} /></a
			>
		{/if}
	</section>

	<dl class="summary-strip" aria-label="Financial overview">
		{#each metrics as metric (metric.label)}
			<div>
				<dt><span class="icon-tile"><metric.icon size={14} /></span>{metric.label}</dt>
				<dd class:unavailable={metric.amount === null}>
					{metric.amount === null ? 'Unavailable' : amountLabel(metric.amount)}
				</dd>
				<p class="metric-detail">{metric.detail}</p>
			</div>
		{/each}
	</dl>

	<div class="overview-grid">
		<section class="card">
			<div class="section-heading">
				<h2>Purchase goals</h2>
				<a href={resolve('/goals')}>View all</a>
			</div>
			{#if !data.goalsAvailable}
				<p class="muted">Purchase goals are temporarily unavailable.</p>
			{:else if !data.goals.length}
				<p class="muted">Create a goal to track your savings and see when you're ready to buy.</p>
			{:else}
				<ul class="goal-list">
					{#each data.goals.slice(0, 4) as goal (goal.id)}
						{@const saved = goal.savedAmountPaise ?? 0}
						{@const target = goal.targetPricePaise ?? 0}
						{@const percent =
							target > 0 ? Math.max(0, Math.min(100, Math.round((saved / target) * 100))) : 0}
						<li>
							<a class="goal" href={resolve('/goals/[id]', { id: goal.id })}>
								<span class="goal-title"
									><strong>{goal.name}</strong><span>{formatPercent(percent)}</span></span
								>
								<span class="progress-track" aria-hidden="true"
									><span style:width={percent + '%'}></span></span
								>
								<span class="muted"
									>Recorded {amountLabel(saved)}{target ? ' of ' + amountLabel(target) : ''}</span
								>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section class="card decision-card" class:has-decision={!!data.decision}>
			{#if data.milestone && data.decision}
				{@const decision = data.decision}
				<p class="decision-goal">
					<span class="icon-tile"><Sparkles size={15} /></span>{data.milestone.name}
				</p>
				<h2 class="verdict">{decision.state.replaceAll('_', ' ')}</h2>
				<p class="muted">{verdictCopy[decision.state]}</p>
				<dl class="readiness-axes">
					<div>
						<dt>Financial assessment</dt>
						<dd>{decision.finance.state.replaceAll('_', ' ').toLowerCase()}</dd>
					</div>
					<div>
						<dt>Price assessment</dt>
						<dd>{decision.price.state.replaceAll('_', ' ').toLowerCase()}</dd>
					</div>
				</dl>
				{#if data.workspacePreferences?.priceUpdates !== false && decision.checkoutPaise !== null}
					<p class="muted">
						Checkout {amountLabel(decision.checkoutPaise)}{#if decision.selectedOffer?.observedOn}
							· {decision.selectedOffer
								.observedOn}{/if}{#if decision.price.reasonCodes.includes('observation_stale')}
							· stale{/if}
					</p>
				{/if}
				<div class="decision-matrix" aria-label="Purchase readiness matrix">
					{#each verdicts as item (item.state)}
						<span
							class:current={item.state === decision.state}
							aria-current={item.state === decision.state ? 'true' : undefined}>{item.label}</span
						>
					{/each}
				</div>
				<a class="btn btn-accent" href={resolve('/goals/[id]', { id: data.milestone.id })}
					>View decision <ArrowRight size={15} /></a
				>
			{:else}
				<div class="section-heading"><h2>Purchase decision</h2></div>
				<p class="muted">
					{data.milestone
						? 'The current assessment is temporarily unavailable.'
						: 'Your next active goal will appear here.'}
				</p>
				{#if data.milestone}<a href={resolve('/goals/[id]', { id: data.milestone.id })}>Open goal</a
					>{/if}
			{/if}
		</section>
	</div>

	<DoughnutChart
		title="Expense breakdown"
		description={`${data.currentMonthPrefix} · recorded expenses through ${formatDate(data.today)}. Includes recorded purchases; excludes voids and future-dated records.`}
		items={data.expenseBreakdown}
	/>
	{#if data.futureExpensePaise}<p class="muted">
			Future-dated expense records excluded from this breakdown: {formatRupees(
				data.futureExpensePaise
			)}.
		</p>{/if}
	<div class="overview-grid analytics">
		<div class="chart">
			<FinancialChart weeks={data.weeks} period={data.currentMonthPrefix} through={data.today} />
		</div>
		<section class="card budget">
			<div class="section-heading">
				<h2>Budget utilization</h2>
				<a href={resolve('/budget')}>Manage</a>
			</div>
			{#if !data.budgetReport}
				<p class="muted">Budget totals are temporarily unavailable.</p>
			{:else if !data.budgetReport.lines.length}
				<p class="muted">No category budgets are set for this month.</p>
			{:else}
				<p>
					<strong class="budget-value">{amountLabel(budgetSpent)}</strong>
					<span class="muted">of {amountLabel(budgetLimit)} limit</span>
				</p>
				<div
					class="progress-track budget-progress"
					aria-label="Budget utilization: {formatPercent(budgetUtilization)}"
				>
					<span style:width={budgetUtilization + '%'}></span>
				</div>
				<p class="muted">{amountLabel(budgetRemaining)} remaining in budgeted categories</p>
			{/if}
		</section>
	</div>

	<div class="overview-grid">
		<section class="card">
			<div class="section-heading">
				<h2>Recent activity</h2>
				<a href={resolve('/activity')}>View all</a>
			</div>
			{#if data.activity}<ActivityList events={data.activity} />{:else}<p class="muted">
					Activity is temporarily unavailable.
				</p>{/if}
		</section>
		<section class="card position">
			<div class="section-heading">
				<h2>Financial position</h2>
				<a href={resolve('/accounts')}>My Money</a>
			</div>
			<dl>
				<div>
					<dt>Liquid balance</dt>
					<dd>
						{data.accountsAvailable ? amountLabel(data.totalLiquidBalancePaise) : 'Unavailable'}
					</dd>
				</div>
				<div>
					<dt>Monthly committed outflows</dt>
					<dd>
						{data.foundation?.profile.moneyPlan
							? amountLabel(data.foundation.capacity.committedPaise)
							: 'Unavailable'}
					</dd>
				</div>
				<div>
					<dt>Emergency reserve</dt>
					<dd>
						{data.foundation
							? amountLabel(data.foundation.emergencySavingsPaise)
							: 'Unavailable'}{#if data.foundation?.profile.moneyPlan}
							/ {amountLabel(data.foundation.profile.emergencyTargetPaise)}{/if}
					</dd>
				</div>
			</dl>
		</section>
	</div>

	{#if data.health.api !== 'up' || data.health.database !== 'up'}
		<p class="connection-note" role="status">
			Some BuyWise services are unavailable. Check the notices above before using your figures.
		</p>
	{/if}
</div>

<!-- Quick Expense Modal -->
<QuickExpenseModal
	isOpen={showQuickExpenseModal}
	accounts={data.accounts}
	categories={data.categories}
	onclose={() => (showQuickExpenseModal = false)}
/>

<style>
	.dashboard-page {
		display: grid;
		gap: 20px;
	}
	.next-step {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: var(--space-6);
		padding: var(--space-6);
		border: 1px solid var(--border);
		border-radius: var(--radius-card);
		background: var(--surface);
		box-shadow: inset 4px 0 var(--brand-dot);
	}
	.next-step > div {
		flex: 1 1 280px;
		min-width: 0;
	}
	.next-step h2 {
		margin-block: var(--space-1) var(--space-2);
		font-size: clamp(1.25rem, 2vw, 1.6rem);
		overflow-wrap: anywhere;
	}
	.next-step p:not(.eyebrow),
	.metric-detail,
	.connection-note {
		color: var(--foreground-secondary);
	}
	.eyebrow {
		color: var(--foreground-muted);
		font-size: var(--text-small);
		font-weight: 600;
	}
	.metric-detail {
		margin-top: var(--space-2);
		font-size: var(--text-caption);
		line-height: 1.5;
	}
	.readiness-axes {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-4);
	}
	.readiness-axes dt {
		font-size: var(--text-caption);
	}
	.readiness-axes dd {
		font-weight: 600;
		text-transform: capitalize;
	}
	.overview-heading,
	.overview-actions,
	.section-heading,
	.decision-goal,
	.summary-strip dt,
	.goal-title {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.overview-heading {
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 16px;
		margin-bottom: 2px;
	}
	.overview-heading h1 {
		font-size: var(--page-title-size);
		font-weight: 540;
		letter-spacing: -0.045em;
		line-height: 1.12;
		overflow-wrap: anywhere;
	}
	.overview-heading p,
	.muted {
		color: var(--foreground-secondary);
	}
	.overview-heading p {
		margin-top: 4px;
	}
	.overview-actions {
		flex-wrap: wrap;
	}
	.overview-actions .btn {
		min-height: 44px;
	}
	.overview-actions .btn-primary {
		padding: 6px 17px 6px 7px;
	}
	.icon-tile {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		flex: none;
		border-radius: 9px;
		border: 1px solid #353535;
		background: #0d0d0d;
		color: var(--accent);
	}
	.dashboard-alert {
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--warning-surface);
		color: var(--warning-foreground);
	}
	.summary-strip {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 22px;
		overflow: hidden;
	}
	.summary-strip > div {
		padding: 18px clamp(12px, 1.5vw, 20px);
	}
	.summary-strip > div + div {
		border-inline-start: 1px solid var(--border);
	}
	.summary-strip dt {
		color: var(--foreground-secondary);
		font-size: 0.86rem;
	}
	.summary-strip dd {
		font: 550 clamp(1.15rem, 2.4vw, 2rem) / 1.12 var(--font-mono);
		letter-spacing: -0.04em;
		margin-top: 12px;
		overflow-wrap: anywhere;
	}
	.summary-strip .unavailable {
		font-size: 1rem;
		color: var(--foreground-muted);
	}
	.overview-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
		align-items: start;
		gap: 16px;
	}
	.overview-grid > * {
		min-width: 0;
	}
	.section-heading {
		justify-content: space-between;
		padding-bottom: 13px;
		border-bottom: 1px solid var(--border);
		margin-bottom: 14px;
	}
	.section-heading h2 {
		font-size: 1.06rem;
		font-weight: 650;
	}
	.section-heading a {
		color: var(--foreground-secondary);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.goal-list {
		list-style: none;
	}
	.goal-list li + li {
		border-top: 1px solid var(--border);
	}
	.goal {
		display: grid;
		gap: 9px;
		padding: 13px 0;
		color: var(--foreground);
	}
	.goal-list li:first-child .goal {
		padding-top: 2px;
	}
	.goal-list li:last-child .goal {
		padding-bottom: 0;
	}
	.goal-title {
		justify-content: space-between;
	}
	.goal-title strong {
		overflow-wrap: anywhere;
	}
	.goal:hover strong {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.goal-title span {
		font: 600 1rem var(--font-mono);
	}
	.goal .muted {
		font-size: 0.87rem;
	}
	.progress-track {
		display: block;
		height: 8px;
		border-radius: 999px;
		overflow: hidden;
		background: var(--surface-secondary);
	}
	.progress-track > span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--primary);
		box-shadow: inset -3px 0 var(--accent);
		transition: width 0.45s ease;
	}
	.has-decision {
		display: grid;
		gap: 13px;
		background: var(--primary);
		color: var(--primary-foreground);
		border-color: var(--primary);
	}
	.has-decision .muted,
	.decision-goal {
		color: color-mix(in srgb, var(--primary-foreground) 72%, var(--primary));
	}
	.decision-goal {
		overflow-wrap: anywhere;
	}
	.verdict {
		font: 550 clamp(2rem, 4vw, 3.4rem) / 1.04 var(--font-mono);
		letter-spacing: -0.045em;
	}
	.decision-card .btn {
		justify-self: start;
		min-height: 38px;
	}
	.decision-matrix {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
		border-radius: 16px;
		overflow: hidden;
	}
	.decision-matrix span {
		display: flex;
		align-items: center;
		gap: 7px;
		min-height: 43px;
		padding: 8px 10px;
		font: 500 0.82rem var(--font-mono);
		text-transform: uppercase;
		color: color-mix(in srgb, currentColor 74%, var(--primary));
	}
	.decision-matrix span:nth-child(odd) {
		border-inline-end: 1px solid color-mix(in srgb, currentColor 22%, transparent);
	}
	.decision-matrix span:nth-child(-n + 2) {
		border-bottom: 1px solid color-mix(in srgb, currentColor 22%, transparent);
	}
	.decision-matrix .current {
		color: var(--primary-foreground);
		background: color-mix(in srgb, currentColor 10%, transparent);
	}
	.decision-matrix .current::before {
		content: '';
		width: 8px;
		height: 8px;
		flex: none;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 1px #817500;
	}
	.budget-value {
		font: 550 1.65rem var(--font-mono);
	}
	.budget-progress {
		margin-block: 12px;
	}
	.position dl > div {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		padding: 10px 0;
	}
	.position dl > div + div {
		border-top: 1px solid var(--border);
	}
	.position dt {
		color: var(--foreground-secondary);
	}
	.position dd {
		font-family: var(--font-body);
		text-align: end;
		overflow-wrap: anywhere;
	}

	@container workspace (max-width: 850px) {
		.overview-grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@container workspace (max-width: 700px) {
		.summary-strip {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.summary-strip > div:nth-child(3) {
			border-inline-start: 0;
		}
		.summary-strip > div:nth-child(n + 3) {
			border-top: 1px solid var(--border);
		}
	}
</style>
