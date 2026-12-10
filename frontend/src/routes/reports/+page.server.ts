import {
	apiRequest,
	type Account,
	type Goal,
	type BudgetReport,
	type Category
} from '#lib/server/api.js';
import { apiUrl } from '#lib/server/config.js';
import { currentMonth, todayInIndia } from '#lib/dates.js';
import { expenseSummary } from '#lib/financialCharts.js';
import { monthlyTransactions } from '#lib/server/monthlyTransactions.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch }) => {
	const month = currentMonth();

	const [accountsRes, budgetRes, goalsRes, categoriesRes] = await Promise.all([
		apiRequest<Account[]>(fetch, apiUrl(), '/accounts?includeSavings=true'),
		apiRequest<BudgetReport>(fetch, apiUrl(), `/budgets?month=${month}`),
		apiRequest<Goal[]>(fetch, apiUrl(), '/goals'),
		apiRequest<Category[]>(fetch, apiUrl(), '/categories')
	]);

	const ledgerAccounts = accountsRes.ok ? accountsRes.data : [];
	const accounts = ledgerAccounts.filter((account) => !account.reportedSavings);
	const categories = categoriesRes.ok ? categoriesRes.data : [];

	const ledger = await monthlyTransactions(fetch, apiUrl(), ledgerAccounts, month);
	const allTransactions = ledger.transactions;

	const totalLiquidPaise = accounts.reduce((acc: number, a: Account) => acc + a.balancePaise, 0);
	const ledgerComplete = accountsRes.ok && ledger.complete;
	const today = todayInIndia();
	const summary = expenseSummary(allTransactions, categories, month, today);

	return {
		month,
		today,
		expenseBreakdown: ledgerComplete ? summary.items : null,
		weeks: ledgerComplete ? summary.weeks : null,
		futureExpensePaise: ledgerComplete ? summary.futurePaise : null,
		accountsAvailable: accountsRes.ok,
		goalsAvailable: goalsRes.ok,
		loadIncomplete:
			!accountsRes.ok || !budgetRes.ok || !goalsRes.ok || !categoriesRes.ok || !ledger.complete,
		accounts,
		categories,
		totalLiquidPaise,
		budget: budgetRes.ok ? budgetRes.data : null,
		goals: goalsRes.ok && Array.isArray(goalsRes.data) ? goalsRes.data : []
	};
};
