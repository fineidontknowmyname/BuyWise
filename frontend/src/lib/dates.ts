const indiaZone = 'Asia/Kolkata';

export function todayInIndia(now: Date = new Date()): string {
	return new Intl.DateTimeFormat('en-CA', {
		timeZone: indiaZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(now);
}

export function currentMonth(now: Date = new Date()): string {
	return todayInIndia(now).slice(0, 7);
}

export function marketDate(now = new Date()): string {
	return todayInIndia(now);
}

export function monthDayRanges(month: string): { start: number; end: number; label: string }[] {
	if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
	const [year, monthNumber] = month.split('-').map(Number);
	const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
	return Array.from({ length: Math.ceil(days / 7) }, (_, index) => {
		const start = index * 7 + 1;
		const end = Math.min(days, start + 6);
		return { start, end, label: start === end ? `Day ${start}` : `Days ${start}–${end}` };
	});
}
