import { monthDayRanges } from './dates.js';
import type { Transaction, Category, PriceObservation } from './server/api.js';

export type ChartItem = { id: string; label: string; valuePaise: number };
export type TrendPoint = { date: string; valuePaise: number; label: string };

export function expenseSummary(
	transactions: Transaction[],
	categories: Pick<Category, 'id' | 'name'>[],
	month: string,
	today: string
) {
	const groups = new Map<string, ChartItem>();
	const names = new Map(categories.map((category) => [category.id, category.name]));
	const weeks = monthDayRanges(month).map(({ label }) => ({ label, income: 0, expenses: 0 }));
	let futurePaise = 0;
	let incomePaise = 0;
	let expensePaise = 0;
	const seen = new Set<string>();
	for (const tx of transactions) {
		if (seen.has(tx.id) || tx.voided || !tx.occurredOn.startsWith(month + '-')) continue;
		seen.add(tx.id);
		if (tx.occurredOn > today) {
			if (tx.kind === 'expense') futurePaise += tx.amountPaise;
			continue;
		}
		const week = weeks[Math.floor((Number(tx.occurredOn.slice(8, 10)) - 1) / 7)];
		if (!week) continue;
		if (tx.kind === 'income') {
			incomePaise += tx.amountPaise;
			week.income += tx.amountPaise;
		} else if (tx.kind === 'expense') {
			expensePaise += tx.amountPaise;
			week.expenses += tx.amountPaise;
			const group = groups.get(tx.categoryId) ?? {
				id: tx.categoryId,
				label: names.get(tx.categoryId) ?? 'Unknown category (' + tx.categoryId + ')',
				valuePaise: 0
			};
			group.valuePaise += tx.amountPaise;
			groups.set(tx.categoryId, group);
		}
	}
	return {
		items: [...groups.values()].sort(
			(a, b) => b.valuePaise - a.valuePaise || a.id.localeCompare(b.id)
		),
		weeks,
		incomePaise,
		expensePaise,
		futurePaise
	};
}

export function doughnutSegments(items: ChartItem[]) {
	const positive = items.filter(
		(item) => Number.isSafeInteger(item.valuePaise) && item.valuePaise > 0
	);
	const total = positive.reduce((sum, item) => sum + item.valuePaise, 0);
	let offset = 0;
	return {
		total,
		segments: positive.map((item) => {
			const percent = (item.valuePaise / total) * 100;
			const segment = { ...item, percent, offset };
			offset += percent;
			return segment;
		})
	};
}

export function trendGeometry(points: TrendPoint[], targetPaise = 0) {
	const sorted = points
		.map((point) => ({ ...point, timestamp: Date.parse(point.date) }))
		.filter((point) => Number.isSafeInteger(point.valuePaise) && Number.isFinite(point.timestamp))
		.sort((a, b) => a.timestamp - b.timestamp);
	const low = sorted.reduce(
		(minimum, point) => Math.min(minimum, point.valuePaise),
		Math.min(0, targetPaise)
	);
	const high = sorted.reduce(
		(maximum, point) => Math.max(maximum, point.valuePaise),
		Math.max(1, targetPaise)
	);
	const first = sorted[0]?.timestamp ?? 0;
	const last = sorted.at(-1)?.timestamp ?? 0;
	const y = (value: number) => 168 - ((value - low) / (high - low)) * 140;
	return {
		low,
		high,
		targetY: y(targetPaise),
		points: sorted.map((point) => ({
			...point,
			x: last === first ? 300 : 90 + ((point.timestamp - first) / (last - first)) * 450,
			y: y(point.valuePaise)
		}))
	};
}

export function sampleTrend<T extends { valuePaise: number }>(points: T[], limit = 300) {
	if (points.length <= limit) return points.map((point, index) => ({ point, index }));
	const result = [{ point: points[0], index: 0 }];
	const size = Math.ceil((points.length - 2) / Math.max(1, Math.floor((limit - 2) / 2)));
	for (let start = 1; start < points.length - 1; start += size) {
		let low = start;
		let high = start;
		for (let i = start + 1; i < Math.min(points.length - 1, start + size); i++) {
			if (points[i].valuePaise < points[low].valuePaise) low = i;
			if (points[i].valuePaise > points[high].valuePaise) high = i;
		}
		for (const index of [...new Set([low, high])].sort((a, b) => a - b)) {
			result.push({ point: points[index], index });
		}
	}
	result.push({ point: points[points.length - 1], index: points.length - 1 });
	return result;
}

export function contributionTrend(
	contributions: { amountPaise: number; createdAt: string }[],
	fundedPaise: number,
	today: string
): TrendPoint[] {
	const entries = [...contributions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
	let balance = fundedPaise - entries.reduce((sum, entry) => sum + entry.amountPaise, 0);
	const points: TrendPoint[] = [];
	if (entries.length) {
		points.push({
			date: entries[0].createdAt,
			valuePaise: balance,
			label: 'Opening reserved balance'
		});
		for (const entry of entries) {
			balance += entry.amountPaise;
			points.push({
				date: entry.createdAt,
				valuePaise: balance,
				label: 'After recorded savings change'
			});
		}
	}
	points.push({
		date: today + 'T23:59:59+05:30',
		valuePaise: fundedPaise,
		label: 'Current reserved savings'
	});
	return points;
}

export function priceChartSeries(prices: PriceObservation[], today: string) {
	const accepted = prices.filter(
		(price) =>
			(!price.currency || price.currency === 'INR') &&
			Number.isSafeInteger(price.pricePaise) &&
			price.pricePaise > 0 &&
			/^\d{4}-\d{2}-\d{2}$/.test(price.observedOn) &&
			Number.isFinite(Date.parse(price.observedOn)) &&
			price.observedOn <= today
	);
	const types = [...new Set(accepted.map((price) => price.priceType || 'regular'))].sort();
	return { accepted, types, excluded: prices.length - accepted.length };
}
