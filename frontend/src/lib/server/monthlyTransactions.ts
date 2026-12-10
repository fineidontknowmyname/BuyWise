import { apiRequest, type Account, type Transaction } from './api.js';

export async function monthlyTransactions(
	fetchFn: typeof fetch,
	base: string,
	accounts: Pick<Account, 'id'>[],
	month: string
) {
	const batches: Transaction[][] = new Array(accounts.length);
	let cursor = 0;
	let complete = true;
	await Promise.all(
		Array.from({ length: Math.min(4, accounts.length) }, async () => {
			while (cursor < accounts.length) {
				const index = cursor++;
				const result = await apiRequest<Transaction[]>(
					fetchFn,
					base,
					`/accounts/${encodeURIComponent(accounts[index].id)}/transactions?month=${encodeURIComponent(month)}`
				);
				batches[index] = result.ok ? result.data : [];
				if (!result.ok) complete = false;
			}
		})
	);
	return { transactions: batches.flat(), complete };
}
