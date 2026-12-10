import {
	apiRequest,
	type Account,
	type BudgetReport,
	type Category,
	type Decision,
	type Goal,
	type Transaction
} from '#lib/server/api.js';
import { apiUrl } from '#lib/server/config.js';
import { checkHealth } from '#lib/server/health.js';
import { currentMonth, todayInIndia } from '#lib/dates.js';
import { expenseSummary } from '#lib/financialCharts.js';
import type { ActivityPage, Foundation } from '#lib/workspace.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch }) => {
	const base = apiUrl();
	const [health, goalsRes, accountsRes, budgetsRes, categoriesRes, foundation, activity] =
		await Promise.all([
			checkHealth(fetch, base),
			apiRequest<Goal[]>(fetch, base, '/goals'),
			apiRequest<Account[]>(fetch, base, '/accounts?includeSavings=true'),
			apiRequest<BudgetReport>(fetch, base, '/budgets'),
			apiRequest<Category[]>(fetch, base, '/categories'),
			apiRequest<Foundation>(fetch, base, '/financial-profile'),
			apiRequest<ActivityPage>(fetch, base, '/activity')
		]);

	const goals = goalsRes.ok ? goalsRes.data.filter((goal) => goal.status === 'active') : [];
	const now = new Date();
	const today = todayInIndia(now);
	const hour = Number(
		new Intl.DateTimeFormat('en-GB', {
			hour: '2-digit',
			hourCycle: 'h23',
			timeZone: 'Asia/Kolkata'
		}).format(now)
	);
	const milestone =
		goals
			.filter((goal) => goal.targetDate && goal.targetDate >= today)
			.sort((a, b) => a.targetDate!.localeCompare(b.targetDate!))[0] ??
		goals[0] ??
		null;
	const decision = milestone
		? await apiRequest<Decision>(fetch, base, `/goals/${encodeURIComponent(milestone.id)}/decision`)
		: null;
	const ledgerAccounts = accountsRes.ok ? accountsRes.data : [];
	const accounts = ledgerAccounts.filter((account) => !account.reportedSavings);
	const budgetReport = budgetsRes.ok ? budgetsRes.data : null;
	const categories = categoriesRes.ok ? categoriesRes.data : [];

	// Fetch transactions from accounts to show real recent activity
	let allTransactions: (Transaction & { accountName: string })[] = [];
	let ledgerComplete = accountsRes.ok;
	if (ledgerAccounts.length > 0) {
		const txResults = await Promise.all(
			ledgerAccounts.map(async (acc) => {
				const res = await apiRequest<Transaction[]>(
					fetch,
					base,
					`/accounts/${acc.id}/transactions`
				);
				if (res.ok) {
					return res.data.map((tx) => ({ ...tx, accountName: acc.name }));
				}
				ledgerComplete = false;
				return [];
			})
		);
		allTransactions = txResults.flat().filter((t) => !t.voided);
	}

	const currentMonthPrefix = budgetReport?.month || currentMonth();

	const summary = expenseSummary(allTransactions, categories, currentMonthPrefix, today);
	const weeks = summary.weeks;
	const monthlyIncomePaise = summary.incomePaise;
	const monthlyExpensePaise = summary.expensePaise;

	const totalSavingsPaise = goals.reduce((sum, g) => sum + (g.savedAmountPaise || 0), 0);
	const totalLiquidBalancePaise = accounts.reduce((sum, a) => sum + a.balancePaise, 0);

	return {
		today,
		hour,
		weeks: ledgerComplete ? weeks : null,
		expenseBreakdown: ledgerComplete ? summary.items : null,
		futureExpensePaise: ledgerComplete ? summary.futurePaise : null,
		accountsAvailable: accountsRes.ok,
		goalsAvailable: goalsRes.ok,
		foundation: foundation.ok ? foundation.data : null,
		activity: activity.ok ? activity.data.events.slice(0, 6) : null,
		milestone,
		decision: decision?.ok ? decision.data : null,
		loadIncomplete:
			!goalsRes.ok || !ledgerComplete || !budgetsRes.ok || !foundation.ok || !activity.ok,
		health,
		goals,
		accounts,
		budgetReport,
		categories,
		monthlyIncomePaise,
		monthlyExpensePaise,
		totalSavingsPaise,
		totalLiquidBalancePaise,
		currentMonthPrefix
	};
};
