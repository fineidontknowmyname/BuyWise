import type { Product } from './server/api.js';

type Observation = {
	itemPaise: number;
	landedPaise: number | null;
	observedOn: string;
	source: string;
	sourceLabel?: string;
};

export function productPriceSummary(product: Product, latest?: Observation | null) {
	const sources: Record<string, string> = {
		document_upload: 'Imported document',
		manual: 'Entered price',
		imported: 'Recorded price history',
		serpapi: 'Retailer lookup'
	};
	return latest
		? {
				amountPaise: latest.itemPaise,
				basis: 'Item price',
				date: latest.observedOn,
				source: latest.sourceLabel || sources[latest.source] || latest.source,
				checkoutPaise: latest.landedPaise
			}
		: {
				amountPaise: product.currentPricePaise > 0 ? product.currentPricePaise : null,
				basis: 'Saved item price',
				date: product.lastRetrievedAt?.slice(0, 10) || null,
				source: sources[product.source ?? 'manual'] || 'Saved product details',
				checkoutPaise: null
			};
}
