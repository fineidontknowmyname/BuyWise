<script lang="ts">
	import TrendChart from '#lib/components/TrendChart.svelte';
	import ProgressChart from '#lib/components/ProgressChart.svelte';
	import { contributionTrend } from '#lib/financialCharts.js';
	import '#lib/styles/workbench.css';
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { formatRupees } from '#lib/money.js';
	import { formatDate } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let savingsSource = $state(
		untrack(() => (data.money?.savingsSource?.mode === 'reported' ? 'new' : 'existing'))
	);
	let funding = $state(false);
	const canRecordNew = $derived(data.money?.savingsSource?.mode === 'reported');
	const states: Record<string, string> = {
		on_track: 'On track',
		funded: 'Target earmarked',
		replan: 'Replanning needed',
		profile_required: 'Review your monthly money plan',
		target_required: 'Target price required',
		contribution_required: 'Approve a contribution',
		paused: 'Paused',
		cancelled: 'Cancelled',
		completed: 'Completed'
	};
	const canEdit = $derived(
		data.plan.goal.status === 'active' || data.plan.goal.status === 'paused'
	);
	const accounts = $derived(
		data.plan.profileReady ? data.plan.accounts.filter((account) => account.availablePaise > 0) : []
	);

	const displayDate = (date: string | null | undefined) =>
		date ? formatDate(date) : 'Set a contribution';
</script>

<svelte:head><title>{data.plan.goal.name} · Saving plan | BuyWise</title></svelte:head>
<div class="workbench">
	<header class="wb-heading">
		<div>
			<a class="wb-muted" href={resolve('/goals/[id]', { id: data.id })}>← Back to goal</a>
			<h1>{data.plan.goal.name}</h1>
			<p class="wb-muted">Your saved plan, contributions and purchase timeline.</p>
		</div>
		<a class="btn btn-secondary" href="{resolve('/ai')}?goal={data.id}">Ask about this goal</a>
		<span class="wb-badge accent"
			>{states[data.plan.projection.state] ?? data.plan.projection.state}</span
		>
	</header>
	{#if form?.error}<p class="wb-notice" role="alert">{form.error}</p>{/if}{#if form?.success}<p
			class="wb-notice"
			role="status"
		>
			{form.success}
		</p>{/if}
	{#if data.plan.backingAtRisk}<p class="wb-notice" role="alert">
			Some reserved savings are no longer backed by account balances. Review your accounts.
		</p>{/if}
	{#if data.setupError}<p class="wb-notice" role="alert">
			Your goal was created. {data.setupError} Complete the remaining setup below.
		</p>{/if}
	{#if data.plan.projection.overdue}<p class="wb-notice" role="status">
			A planned saving is overdue. Record the contribution or choose a new first saving date to
			update your timeline.
		</p>{/if}
	{#if !data.plan.profileReady}<p class="wb-notice">
			<a href="{resolve('/accounts')}?returnGoal={data.id}">Set your monthly income and spending</a> to
			calculate savings for your goals.
		</p>{/if}
	<section class="wb-card goal-progress">
		<div class="wb-metrics">
			<div class="wb-metric">
				<span>Purchase target</span><strong
					>{formatRupees(data.plan.goal.targetPricePaise ?? 0)}</strong
				>
			</div>
			<div class="wb-metric">
				<span>Reserved savings</span><strong>{formatRupees(data.plan.fundedPaise)}</strong>
			</div>
			<div class="wb-metric">
				<span>Still to save</span><strong
					>{formatRupees(data.plan.projection.remainingPaise)}</strong
				>
			</div>
		</div>
		{#if data.plan.goal.targetPricePaise}<progress
				aria-label="Reserved savings progress"
				value={Math.min(data.plan.fundedPaise, data.plan.goal.targetPricePaise)}
				max={data.plan.goal.targetPricePaise}
			></progress>{/if}
		<div class="wb-row">
			<span class="wb-muted">Estimated completion</span><strong
				>{data.plan.projection.state === 'funded'
					? 'Target reached'
					: displayDate(data.plan.projection.estimatedDate)}</strong
			>
		</div>
	</section>
	<ProgressChart
		title="Reserved goal progress"
		description="Recorded reserved savings. Funding progress is separate from purchase readiness."
		items={[
			{
				id: data.id,
				label: data.plan.goal.name,
				valuePaise: data.plan.fundedPaise,
				targetPaise: data.plan.goal.targetPricePaise ?? 0
			}
		]}
	/>
	<TrendChart
		title="Recorded savings changes"
		description="Running reserved balance over the most recent 100 changes. The opening balance includes earlier changes and any legacy savings. Releases reduce the line. Future contributions are not plotted."
		points={contributionTrend(data.plan.contributions, data.plan.fundedPaise, data.today)}
		targetPaise={data.plan.goal.targetPricePaise ?? 0}
	/>
	<p class="wb-muted">
		{#if data.plan.projection.estimatedDate}Projected completion: {displayDate(
				data.plan.projection.estimatedDate
			)} · depends on the saved contribution plan; future money is not recorded progress.{:else}No
			completion forecast is available for the current plan.{/if}
	</p>
	<div class="wb-columns">
		<div class="wb-stack">
			{#if canEdit && data.plan.profileReady}{#key data.id}
					<section class="wb-card">
						<div class="wb-card-head">
							<h2>Your contribution plan</h2>
							<span class="wb-badge">Saved to this goal</span>
						</div>
						<form
							method="POST"
							action="?/terms"
							use:enhance={() =>
								async ({ update }) =>
									update({ reset: false })}
						>
							<input type="hidden" name="revision" value={data.plan.terms.revision} />
							<div class="wb-fields">
								<label
									>Contribution (₹)<input
										name="approved"
										inputmode="decimal"
										value={data.plan.terms.approvedPaise / 100}
										required
									/></label
								><label
									>Frequency<select name="frequency" value={data.plan.terms.frequency}
										><option value="weekly">Weekly</option><option value="biweekly"
											>Every two weeks</option
										><option value="monthly">Monthly</option></select
									></label
								><label
									>First saving date<input
										name="firstSavingOn"
										type="date"
										min={data.today}
										value={data.firstSavingOn}
										required
									/></label
								>
							</div>
							<p class="wb-muted plan-hint">
								{formatRupees(data.plan.availableMonthlyPaise)} per month is left after your other goals.
								Saving a plan does not move money.
							</p>
							<div class="wb-actions">
								<button class="btn btn-secondary" name="intent" value="preview">Preview</button
								><button class="btn btn-primary" name="intent" value="approve">Save plan</button>
							</div>
						</form>
						{#if form?.preview}<div class="wb-notice" role="status">
								<strong>{displayDate(form.preview.estimatedDate)}</strong>
								<p class="wb-muted">
									Preview · {states[form.preview.state] ?? form.preview.state}
								</p>
							</div>{/if}
					</section>
				{/key}{/if}
			<section class="wb-card">
				<div class="wb-card-head">
					<h2>Add savings to this goal</h2>
				</div>
				{#if data.plan.goal.status === 'active' && data.plan.projection.remainingPaise > 0}
					{#if data.plan.profileReady && (accounts.length || canRecordNew)}
						<form
							method="POST"
							action="?/fund"
							use:enhance={() => {
								funding = true;
								return async ({ update, result }) => {
									try {
										await update({ reset: result.type === 'success' });
									} finally {
										funding = false;
									}
								};
							}}
						>
							<input type="hidden" name="fundingKey" value={form?.fundingKey ?? data.fundingKey} />
							{#if canRecordNew}
								<label class="plan-hint"
									>Where is this money coming from?
									<select name="source" bind:value={savingsSource}>
										<option value="new">Money I’ve just saved</option>
										<option value="existing">My existing savings</option>
									</select>
								</label>
							{:else}<input type="hidden" name="source" value="existing" />{/if}
							<p class="wb-muted plan-hint">
								{savingsSource === 'new' && canRecordNew
									? 'Adds newly saved money to your total savings and assigns it here. Exclude money already recorded.'
									: 'Assigns savings already recorded. Your total savings stay the same.'}
							</p>
							<div class="wb-fields plan-hint">
								{#if savingsSource === 'existing' || !canRecordNew}
									{#if accounts.length === 1}
										<input type="hidden" name="accountId" value={accounts[0].id} />
										<p class="wb-muted">
											{accounts[0].name} · {formatRupees(accounts[0].availablePaise)} available
										</p>
									{:else}
										<label
											>Savings source<select name="accountId" required>
												<option value="">Choose source</option>
												{#each accounts as account (account.id)}<option value={account.id}
														>{account.name} · {formatRupees(account.availablePaise)} available</option
													>{/each}
											</select></label
										>
									{/if}
								{/if}
								<label>Amount (₹)<input name="amount" inputmode="decimal" required /></label>
							</div>
							<details class="inline-help">
								<summary>Extra top-up?</summary>
								<label class="wb-check"
									><input type="checkbox" name="kind" value="topup" />This is extra, beyond my
									scheduled contribution.</label
								>
							</details>
							<button
								class="btn btn-primary plan-hint"
								disabled={funding || (savingsSource === 'existing' && !accounts.length)}
								>{funding ? 'Saving…' : 'Add savings'}</button
							>
						</form>
					{:else}<p class="wb-empty">
							{data.plan.profileReady
								? 'No free savings to assign. Record new money in My Money first.'
								: 'Set up your monthly money plan to start adding savings.'}
							<a href={resolve('/accounts')}>Open My Money →</a>
						</p>{/if}
				{:else}<p class="wb-muted">
						{data.plan.projection.remainingPaise === 0
							? 'Your target is fully reserved.'
							: 'Resume this goal to reserve funds.'}
					</p>{/if}
				{#if data.plan.goal.legacySavedPaise}<p class="wb-muted">
						Previously reported: {formatRupees(data.plan.goal.legacySavedPaise)}. Reserve account
						funds to include it here.
					</p>{/if}
				<details class="inline-help">
					<summary
						>Contribution history <span class="wb-badge">{data.plan.contributions.length}</span
						></summary
					>
					<ul class="wb-list">
						{#each data.plan.contributions as contribution (contribution.id)}<li class="wb-row">
								<div>
									<strong>{formatRupees(contribution.amountPaise)}</strong>
									<p class="wb-muted">
										{data.plan.accounts.find((a) => a.id === contribution.accountId)?.name ??
											'Account'}
									</p>
								</div>
								<span class="wb-muted">{displayDate(contribution.createdAt.slice(0, 10))}</span>
							</li>{:else}<li class="wb-muted">No savings reserved yet.</li>{/each}
					</ul>
				</details>
				{#if canEdit && data.plan.fundedPaise > 0}<details class="inline-help">
						<summary>Release savings from this goal</summary>
						<p class="wb-muted">
							Return an assignment to available savings, for example before correcting a lower
							savings balance. This does not spend or transfer money.
						</p>
						<form method="POST" action="?/release" use:enhance class="plan-hint release-form">
							<input type="hidden" name="fundingKey" value={form?.fundingKey ?? data.fundingKey} />
							<div class="wb-fields">
								{#if data.plan.releasable.length === 1}<input
										type="hidden"
										name="accountId"
										value={data.plan.releasable[0].accountId}
									/>
									<p class="wb-muted">
										From {data.plan.releasable[0].name} · {formatRupees(
											data.plan.releasable[0].amountPaise
										)} assigned
									</p>
								{:else}<label
										>Savings source<select name="accountId" required
											><option value="">Choose source</option
											>{#each data.plan.releasable as source (source.accountId)}<option
													value={source.accountId}
													>{source.name} · {formatRupees(source.amountPaise)}</option
												>{/each}</select
										></label
									>{/if}
								<label>Amount (₹)<input name="amount" inputmode="decimal" required /></label>
							</div>
							<label class="wb-check"
								><input type="checkbox" name="confirm" value="yes" required />Release this amount
								from the goal.</label
							>
							<button class="btn btn-secondary">Release savings</button>
						</form>
					</details>{/if}
			</section>
			{#if canEdit}<details class="wb-fold">
					<summary>Edit goal details</summary>
					<div class="wb-fold-body">
						<form method="POST" action="?/edit" use:enhance>
							<div class="wb-fields">
								<label
									>Name<input
										name="name"
										maxlength="200"
										value={data.plan.goal.name}
										required
									/></label
								><label
									>Target (₹)<input
										name="target"
										inputmode="decimal"
										value={(data.plan.goal.targetPricePaise ?? 0) / 100}
										required
									/></label
								><label
									>Desired purchase date<input
										name="targetDate"
										type="date"
										value={data.plan.goal.targetDate ?? ''}
									/></label
								><label
									>Priority<select name="priority" value={data.plan.goal.priority}
										><option value="high">High</option><option value="medium">Medium</option><option
											value="low">Low</option
										></select
									></label
								>
							</div>
							<button class="btn btn-primary plan-hint">Save goal</button>
						</form>
					</div>
				</details>{/if}
		</div>
		<aside class="wb-stack wb-sticky">
			<section class="wb-card">
				<p class="wb-eyebrow">Your monthly savings</p>
				<p class="wb-amount">
					{data.plan.profileReady ? formatRupees(data.plan.capacityPaise) : 'Not calculated'}
				</p>
				<p class="wb-muted">Income minus fixed and flexible spending</p>
				<dl class="wb-lines">
					<div>
						<dt>Other active goals</dt>
						<dd>{formatRupees(data.plan.otherGoalsPaise)}</dd>
					</div>
					<div>
						<dt>Left for this goal each month</dt>
						<dd>
							{data.plan.profileReady
								? formatRupees(data.plan.availableMonthlyPaise)
								: 'Set your monthly plan'}
						</dd>
					</div>
					<div>
						<dt>Free savings available now</dt>
						<dd>
							{data.plan.profileReady
								? formatRupees(accounts.reduce((total, a) => total + a.availablePaise, 0))
								: 'Review My Money first'}
						</dd>
					</div>
					<div>
						<dt>Desired date</dt>
						<dd>
							{data.plan.goal.targetDate ? displayDate(data.plan.goal.targetDate) : 'Flexible'}
						</dd>
					</div>
				</dl>
				{#if data.plan.projection.overCapacity}<p class="wb-notice" role="alert">
						Your monthly savings cannot cover this contribution alongside your other goals. <a
							href={resolve('/accounts')}>Review your monthly plan</a
						> or reduce the contribution.
					</p>{/if}<a href={resolve('/simulator')}>Explore a different purchase →</a>
			</section>
			{#if data.plan.history.length}<details class="wb-fold">
					<summary>Saved plan history</summary>
					<div class="wb-fold-body">
						<ul class="wb-list">
							{#each data.plan.history as revision (revision.revision)}<li class="wb-row">
									<span class="wb-muted">Version {revision.revision} · {revision.frequency}</span
									><strong>{formatRupees(revision.approvedPaise)}</strong>
								</li>{/each}
						</ul>
					</div>
				</details>{/if}
			{#if canEdit}<details class="wb-fold">
					<summary>Manage goal</summary>
					<div class="wb-fold-body">
						<form method="POST" action="?/lifecycle" use:enhance>
							<button
								class="btn btn-secondary"
								name="status"
								value={data.plan.goal.status === 'paused' ? 'active' : 'paused'}
								>{data.plan.goal.status === 'paused' ? 'Resume goal' : 'Pause goal'}</button
							>
						</form>
						<form method="POST" action="?/lifecycle" use:enhance>
							<label class="wb-check"
								><input type="checkbox" name="confirm" value="yes" required />Release this goal's
								reserved funds</label
							><button class="btn btn-danger plan-hint" name="status" value="cancelled"
								>Cancel goal</button
							>
						</form>
					</div>
				</details>{/if}
		</aside>
	</div>
</div>

<style>
	.release-form {
		display: grid;
		gap: 16px;
	}
	.plan-hint {
		margin-top: 16px;
		margin-bottom: 16px;
	}
	.inline-help > summary {
		cursor: pointer;
		color: var(--foreground-secondary);
		font-size: 12px;
	}
</style>
