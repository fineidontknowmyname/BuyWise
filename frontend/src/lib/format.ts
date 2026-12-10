export const indiaZone = 'Asia/Kolkata';

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1, style: 'percent' });
const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: indiaZone });
const dateTime = new Intl.DateTimeFormat('en-IN', {
	dateStyle: 'medium',
	timeStyle: 'short',
	timeZone: indiaZone
});

export function formatNumber(value: number): string {
	return Number.isFinite(value) ? number.format(value) : 'Unavailable';
}

export function formatPercent(value: number): string {
	return Number.isFinite(value) ? percent.format(value / 100) : 'Unavailable';
}

export function formatDate(value: string | Date, style: 'medium' | 'full' = 'medium'): string {
	const parsed = typeof value === 'string' ? new Date(value) : value;
	if (Number.isNaN(parsed.getTime())) return 'Unknown date';
	return style === 'medium'
		? date.format(parsed)
		: new Intl.DateTimeFormat('en-IN', { dateStyle: style, timeZone: indiaZone }).format(parsed);
}

export function formatDateTime(value: string | Date): string {
	const parsed = typeof value === 'string' ? new Date(value) : value;
	return Number.isNaN(parsed.getTime()) ? 'Unknown date' : dateTime.format(parsed);
}
