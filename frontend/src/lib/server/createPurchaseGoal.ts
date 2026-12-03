import { fail, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { apiRequest, type Goal } from '#lib/server/api.js';
import { apiUrl } from '#lib/server/config.js';
import { parseRupees } from '#lib/money.js';
import { todayInIndia } from '#lib/dates.js';
import { addSavingMonths } from '#lib/reverseEmi.js';
import type { Action } from '@sveltejs/kit';

export const createPurchaseGoal: Action = async ({ request, fetch }) => {
	const form = await request.formData();
	const field = (key: string) => String(form.get(key) ?? '').trim();
	const values = Object.fromEntries(
		[...form.entries()].filter((entry): entry is [string, string] => typeof entry[1] === 'string')
	);
	const invalid = (status: number, error: string) =>
		fail(status, { name: field('name'), error, values });
	const targetPricePaise = field('targetPrice') ? parseRupees(field('targetPrice')) : 0;
	const monthlyPaise = field('monthlyContribution') ? parseRupees(field('monthlyContribution')) : 0;
	const savingsPaise = field('savingsNow') ? parseRupees(field('savingsNow')) : 0;
	const firstSavingOn = field('firstSavingOn');
	if (!field('name') || targetPricePaise === null)
		return invalid(400, 'Enter a goal name and a valid target price.');
	if (
		monthlyPaise === null ||
		savingsPaise === null ||
		(savingsPaise > 0 && !field('savingsAccount')) ||
		(monthlyPaise > 0 && (!addSavingMonths(firstSavingOn, 0) || firstSavingOn < todayInIndia()))
	)
		return invalid(400, 'Check your saving amounts, source and first saving date.');
	if (savingsPaise > targetPricePaise)
		return invalid(400, 'Existing savings cannot exceed the purchase target.');
	const productId = field('productId');
	const productUrl = field('productUrl');
	const productName = field('productName');
	const result = await apiRequest<Goal>(fetch, apiUrl(), '/journey/goals', {
		method: 'POST',
		body: JSON.stringify({
			idempotencyKey: field('creationKey'),
			name: field('name'),
			targetPricePaise,
			targetDate: field('targetDate') || null,
			priority: field('priority') || 'medium',
			productId,
			product:
				!productId && (productUrl || productName)
					? {
							name: productName || field('name'),
							brand: field('brand'),
							imageUrl: field('imageUrl'),
							variant: field('variant'),
							notes: field('notes'),
							offer: productUrl
								? {
										listingUrl: productUrl,
										variant: field('variant'),
										variantConfirmed: field('variantConfirmed') === 'yes'
									}
								: null
						}
					: null,
			monthlyPaise,
			firstSavingOn,
			savingsPaise,
			accountId: field('savingsAccount')
		})
	});
	if (!result.ok) return invalid(result.status, result.error.message);
	redirect(303, resolve('/goals/[id]/plan', { id: result.data.id }));
};
