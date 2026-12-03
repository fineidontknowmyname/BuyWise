import type { MoneyPlan } from '#lib/moneyPlan.js';
import type { AssistantAnswer, AssistantRequest } from '#lib/assistant.js';
import { currentMonth } from '#lib/dates.js';
import { formatRupees } from '#lib/money.js';
import {
	apiRequest,
	type BudgetReport,
	type Decision,
	type Goal,
	type Product,
	type ProductStats
} from '#lib/server/api.js';

type Context = Pick<AssistantAnswer, 'title' | 'facts' | 'sources'> & {
	points: string[];
	complete: boolean;
};

export class AssistantDataError extends Error {
	constructor(readonly status: 404 | 503) {
		super(
			status === 404 ? 'That record was not found.' : 'BuyWise could not load the required records.'
		);
	}
}

type Plan = {
	fundedPaise: number;
	profileReady: boolean;
	backingAtRisk: boolean;
	projection: {
		remainingPaise: number;
		monthlyAllocatedPaise: number;
		estimatedDate: string | null;
	};
};
type Offer = { id: string; retailer: string; seller: string };
type History = {
	offer: Offer;
	freshness: 'missing' | 'stale' | 'recent';
	stats: {
		count: number;
		minimumPaise: number | null;
		maximumPaise: number | null;
		averagePaise: number | null;
	};
	observations: { observedOn: string; itemPaise: number; landedPaise: number | null }[];
};

const money = (value: number | undefined | null) =>
	value == null ? 'Unavailable' : formatRupees(value);
const fact = (label: string, value: string) => ({ label, value });

export async function assistantContext(
	request: AssistantRequest,
	fetchFn: typeof fetch,
	base: string
): Promise<Context> {
	async function read<T>(path: string): Promise<T> {
		const result = await apiRequest<T>(fetchFn, base, path);
		if (!result.ok) throw new AssistantDataError(result.status === 404 ? 404 : 503);
		return result.data;
	}
	switch (request.topic) {
		case 'capacity': {
			const plan = await read<MoneyPlan>('/money-plan');
			return {
				title: 'Your monthly savings',
				sources: [{ kind: 'profile' }],
				complete: plan.configured,
				facts: plan.configured
					? [
							fact('Monthly income', money(plan.incomePaise)),
							fact('Fixed spending', money(plan.fixedPaise)),
							fact('Flexible spending', money(plan.flexiblePaise)),
							fact('Planned monthly savings', money(plan.monthlySavingsPaise)),
							fact('Other goal commitments', money(plan.plannedGoalsPaise)),
							fact('Left for a new goal', money(plan.unassignedMonthlyPaise)),
							fact('Savings available now', money(plan.savingsNowPaise))
						]
					: [],
				points: !plan.configured
					? ['Add income and planned spending in My Money to calculate monthly savings.']
					: [
							plan.monthlyShortfallPaise > 0
								? `Planned spending exceeds income by ${money(plan.monthlyShortfallPaise)} per month.`
								: `${money(plan.incomePaise)} income minus ${money(plan.fixedPaise)} fixed and ${money(plan.flexiblePaise)} flexible spending leaves ${money(plan.monthlySavingsPaise)} per month.`,
							plan.monthlyOvercommittedPaise > 0
								? `Existing goal plans exceed monthly savings by ${money(plan.monthlyOvercommittedPaise)}. Review their contributions.`
								: `${money(plan.unassignedMonthlyPaise)} per month remains after existing goal plans.`,
							'The monthly plan is a forecast. Progress increases only when you record actual savings.'
						]
			};
		}
		case 'budget': {
			const budget = await read<BudgetReport>(`/budgets?month=${currentMonth()}`);
			const configured = budget.lines.length > 0;
			return {
				title: 'Monthly budget',
				sources: [{ kind: 'budget' }],
				complete: configured,
				facts: [
					fact('Month', budget.month),
					...(configured
						? [
								fact('Budgeted amount', money(budget.totalLimitPaise)),
								fact('Spent in budgeted categories', money(budget.totalSpentPaise)),
								fact('Budget remaining', money(budget.totalRemainingPaise))
							]
						: []),
					fact('Unbudgeted discretionary spending', money(budget.unbudgetedDiscretionaryPaise))
				],
				points: configured
					? [
							budget.totalRemainingPaise < 0
								? 'Spending exceeds the combined limits for budgeted categories.'
								: 'The remaining amount compares posted spending with the combined limits for budgeted categories.',
							'Some categories can exceed their individual limits even when the combined budget has room.',
							'Unbudgeted discretionary spending is reported separately.'
						]
					: ['There are no category limits for this month.']
			};
		}
		case 'goal': {
			const id = request.goalId!;
			const [goal, plan] = await Promise.all([
				read<Goal>(`/goals/${id}`),
				read<Plan>(`/goals/${id}/plan`)
			]);
			const active = goal.status === 'active';
			return {
				title: goal.name,
				sources: [
					{ kind: 'goal', id },
					{ kind: 'plan', id }
				],
				complete: true,
				facts: [
					fact('Goal status', goal.status ?? 'Unavailable'),
					fact('Priority', goal.priority ?? 'Unset'),
					fact('Target date', goal.targetDate ?? 'Unset'),
					fact('Target', goal.targetPricePaise ? money(goal.targetPricePaise) : 'Unset'),
					fact('Assigned savings', money(plan.fundedPaise)),
					...(active
						? [
								fact('Remaining toward target', money(plan.projection.remainingPaise)),
								fact(
									'Planned monthly allocation',
									plan.profileReady
										? money(plan.projection.monthlyAllocatedPaise)
										: 'Profile required'
								),
								fact(
									'Estimated finish',
									plan.projection.remainingPaise === 0
										? 'Target reached'
										: (plan.projection.estimatedDate ?? 'Set a contribution')
								)
							]
						: [])
				],
				points: active
					? [
							plan.backingAtRisk
								? 'Some recorded earmarks may no longer be backed by available funds. Review the savings plan.'
								: 'BuyWise measures progress using contributions earmarked for this goal.',
							plan.profileReady
								? 'The funding date is an estimate based on the saved plan and monthly capacity.'
								: 'Set your monthly money plan to estimate a finish date.',
							'A saved price is not a live quote. Check the retailer before purchasing.'
						]
					: ['The goal is inactive. Its saved contribution history remains available.']
			};
		}
		case 'decision': {
			const id = request.goalId!;
			const [goal, assessment] = await Promise.all([
				read<Goal>(`/goals/${id}`),
				read<Decision>(`/goals/${id}/decision`)
			]);
			const basis =
				assessment.priceBasis === 'checkout_total'
					? 'Checkout total'
					: assessment.priceBasis === 'item_price'
						? 'Item price'
						: 'Saved price';
			const funds =
				assessment.finance.state === 'READY'
					? 'Funds ready'
					: assessment.finance.state === 'NOT_READY'
						? 'More savings needed'
						: 'Review savings';
			const price =
				assessment.price.state === 'ATTRACTIVE'
					? 'Within your price criteria'
					: assessment.price.state === 'NOT_ATTRACTIVE'
						? 'Outside your price criteria'
						: 'Price not confirmed';
			return {
				title: goal.name,
				sources: [
					{ kind: 'goal', id },
					{ kind: 'plan', id },
					...(goal.productId ? [{ kind: 'offers' as const, id: goal.productId }] : [])
				],
				complete: true,
				facts: [
					fact('Funds', funds),
					fact('Price', price),
					fact('Assigned savings', money(assessment.backedGoalPaise)),
					fact(basis, money(assessment.checkoutPaise)),
					fact('Price observed', assessment.selectedOffer?.observedOn || 'Date not recorded'),
					fact(
						'Price source',
						assessment.selectedOffer?.sourceLabel ||
							assessment.selectedOffer?.source ||
							'Saved product details'
					)
				],
				points: [
					funds + '. ' + price + '.',
					assessment.priceBasis === 'saved_price'
						? 'This uses a saved price, not a current retailer quote.'
						: `Price comparison uses ${basis.toLowerCase()}.`,
					...assessment.nextSteps.slice(0, 2)
				]
			};
		}
		case 'price': {
			const id = request.productId!;
			const { product, offers } = await read<{ product: Product; offers: Offer[] }>(
				`/products/${id}/offers`
			);
			if (offers.length === 0) {
				const stats = await read<ProductStats>(`/products/${id}/stats`);
				const hasPrices = stats.observationCount > 0;
				return {
					title: product.name,
					sources: [
						{ kind: 'product', id },
						{ kind: 'offers', id }
					],
					complete: hasPrices,
					facts: [
						fact('Product-level observations', String(stats.observationCount)),
						...(hasPrices
							? [
									fact('First observation date', stats.firstObservedOn || 'Unavailable'),
									fact('Last observation date', stats.lastObservedOn || 'Unavailable')
								]
							: [])
					],
					points: hasPrices
						? [
								'These older product-level observations do not verify a current retailer checkout price.',
								'Add a confirmed retailer offer for listing-specific price comparisons.'
							]
						: ['There are no recorded price observations for this product.']
				};
			}
			const histories = await Promise.all(
				offers
					.slice(0, 3)
					.map((offer) =>
						read<History>(`/products/${id}/offers/${encodeURIComponent(offer.id)}/history`)
					)
			);
			const facts = histories.flatMap(({ offer, freshness, stats, observations }) => {
				const label = offer.seller ? `${offer.retailer} (${offer.seller})` : offer.retailer;
				const latest = observations[0];
				return [
					fact(`${label} · observations`, String(stats.count)),
					...(latest
						? [
								fact(
									`${label} · last observed`,
									`${latest.observedOn}${freshness === 'stale' ? ' (stale)' : ''}`
								),
								fact(`${label} · last observed item price`, money(latest.itemPaise)),
								fact(`${label} · last observed checkout total`, money(latest.landedPaise)),
								fact(
									`${label} · historical item-price range`,
									`${money(stats.minimumPaise)} to ${money(stats.maximumPaise)}`
								)
							]
						: [])
				];
			});
			const observed = histories.some((entry) => entry.stats.count > 0);
			return {
				title: product.name,
				sources: [{ kind: 'offers', id }],
				complete: observed,
				facts: [
					...(offers.length > histories.length
						? [fact('Retailer offers shown', `${histories.length} of ${offers.length}`)]
						: []),
					...facts
				],
				points: observed
					? [
							'Historical ranges use observed item prices for each offer. Checkout totals require known taxes, delivery and discounts.',
							'Recorded offers may change. Check their latest date and availability before using them in a decision.',
							'Price history describes past observations. It does not predict future prices.'
						]
					: [
							'No price observations are recorded for the offers shown. Open the offer history to check or add observations.'
						]
			};
		}
	}
}
