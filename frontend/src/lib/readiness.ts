export async function waitForService(
	fetchFn: typeof fetch,
	readinessUrl: string,
	signal?: AbortSignal,
	budgetMs = 40_000
): Promise<boolean> {
	const deadline = AbortSignal.timeout(budgetMs);
	const stopped = signal ? AbortSignal.any([signal, deadline]) : deadline;
	while (!stopped.aborted) {
		try {
			const response = await fetchFn(readinessUrl, {
				cache: 'no-store',
				signal: AbortSignal.any([stopped, AbortSignal.timeout(5000)])
			});
			await response.body?.cancel();
			if (response.ok) return true;
			if (![502, 503, 504].includes(response.status)) return false;
		} catch {
			if (stopped.aborted) return false;
		}
		await new Promise<void>((resolve) => {
			const finish = () => {
				clearTimeout(timer);
				stopped.removeEventListener('abort', finish);
				resolve();
			};
			const timer = setTimeout(finish, 750);
			stopped.addEventListener('abort', finish, { once: true });
			if (stopped.aborted) finish();
		});
	}
	return false;
}
