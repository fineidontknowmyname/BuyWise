import { marketDate } from '#lib/dates.js';
import {
	parseCSV,
	parseExcel,
	parsePDF,
	parseDocx,
	parseImageWithVision,
	parseScannedPdfWithOcr
} from './parsers.js';
import {
	detectColumnMappings,
	evaluateProductIdentity,
	type ColumnMappingResult
} from './aiMapper.js';
import { extractProductDetails } from './productExtraction.js';
import type { DocumentPreviewResult, ParsedPriceRow } from './types.js';
import { formatRupees, parseRupees } from '#lib/money.js';
import { expenseDate } from '#lib/expenseImport.js';

export async function processDocumentUpload(
	fileBuffer: Buffer,
	filename: string,
	mimeType: string,
	goalId: string,
	goalProductName: string,
	fetchFn: typeof fetch = fetch,
	options: { allowAI?: boolean } = {}
): Promise<DocumentPreviewResult> {
	const ext = filename.split('.').pop()?.toLowerCase() || '';
	const allowAI = options.allowAI === true;
	if (!fileBuffer.length) throw new Error('The document has no readable text or data.');
	if (fileBuffer.length > 10 * 1024 * 1024)
		throw new Error('Choose a document smaller than 10 MB.');
	if (!['csv', 'xlsx', 'xls', 'pdf', 'docx', 'png', 'jpg', 'jpeg', 'webp'].includes(ext))
		throw new Error('Use CSV, Excel, PDF, DOCX or a product image.');
	if (ext === 'pdf' && fileBuffer.subarray(0, 5).toString() !== '%PDF-')
		throw new Error('The file is not a valid PDF.');
	if (['docx', 'xlsx'].includes(ext) && fileBuffer.subarray(0, 2).toString() !== 'PK')
		throw new Error('The file does not match its document format.');
	if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
		const valid =
			ext === 'png'
				? fileBuffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
				: ext === 'webp'
					? fileBuffer.subarray(0, 4).toString() === 'RIFF' &&
						fileBuffer.subarray(8, 12).toString() === 'WEBP'
					: fileBuffer[0] === 255 && fileBuffer[1] === 216 && fileBuffer[2] === 255;
		if (!valid) throw new Error('The file is not a valid product image.');
		if (!allowAI)
			throw new Error('Enable AI reading to extract an image, or use a text PDF or CSV.');
	}

	let fileType: DocumentPreviewResult['fileType'] = 'csv';
	if (['xlsx', 'xls'].includes(ext)) fileType = 'xlsx';
	else if (ext === 'pdf') fileType = 'pdf';
	else if (ext === 'docx') fileType = 'docx';
	else if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) fileType = 'image';

	// 1. Extract raw data according to format
	let rawDoc = { rawText: '', headers: [] as string[], rows: [] as Array<Record<string, string>> };

	if (fileType === 'csv') {
		rawDoc = parseCSV(fileBuffer.toString('utf-8'));
	} else if (fileType === 'xlsx') {
		rawDoc = parseExcel(fileBuffer);
	} else if (fileType === 'pdf') {
		const pdfRes = await parsePDF(fileBuffer);
		if (pdfRes.isScanned) {
			if (!allowAI)
				throw new Error('Enable AI reading for a scanned PDF, or use a text PDF or CSV.');
			rawDoc = await parseScannedPdfWithOcr(fileBuffer, fetchFn);
		} else {
			rawDoc = {
				rawText: pdfRes.rawText,
				headers: pdfRes.headers,
				rows: pdfRes.rows
			};
		}
	} else if (fileType === 'docx') {
		rawDoc = await parseDocx(fileBuffer);
	} else if (fileType === 'image') {
		rawDoc = await parseImageWithVision(fileBuffer, mimeType, fetchFn);
	}

	if (rawDoc.rows.length === 0 && rawDoc.rawText.trim().length === 0) {
		throw new Error('The uploaded document contains no readable text or table data.');
	}

	// 2. Detect column mappings & purpose
	const historyOnly =
		['csv', 'xlsx'].includes(fileType) &&
		rawDoc.headers.some((header) => /date|observed|recorded/i.test(header)) &&
		!rawDoc.headers.some((header) => /product|brand|model|variant|specification/i.test(header));
	const extracted = historyOnly
		? { details: undefined, warnings: [] as string[] }
		: await extractProductDetails(
				rawDoc.rawText,
				fetchFn,
				allowAI && !['csv', 'xlsx'].includes(fileType)
			);

	let mappingResult: ColumnMappingResult = { purpose: 'specifications' };
	if (
		(!extracted.details ||
			rawDoc.headers.some((header) => /date|observed|recorded/i.test(header))) &&
		rawDoc.headers.length &&
		rawDoc.rows.some((row) => Object.values(row).some(Boolean))
	) {
		try {
			mappingResult = await detectColumnMappings(
				rawDoc.headers,
				rawDoc.rows,
				rawDoc.rawText,
				fetchFn,
				allowAI && !['csv', 'xlsx'].includes(fileType)
			);
		} catch (err) {
			if (!extracted.details) throw err;
			extracted.warnings.push(
				'Price columns could not be identified. Product details can still be reviewed.'
			);
		}
	}
	const productDetails = extracted.details;

	// 3. Product identity matching
	const identityMatch = evaluateProductIdentity(goalProductName, productDetails?.name);

	// 4. Deterministic row validation & normalization
	const validRows: ParsedPriceRow[] = [];
	const errorRows: Array<{ line: number; raw: string; error: string }> = [];
	const seenDates = new Set<string>();
	let duplicateCount = 0;
	let detectedCurrency = 'INR';

	const dateCol = mappingResult.dateColumn || 'Date';
	const priceCol = mappingResult.priceColumn || 'Price';
	const origPriceCol = mappingResult.originalPriceColumn;
	const retailerCol = mappingResult.retailerColumn;
	const notesCol = mappingResult.notesColumn;

	let lineNum = 1;
	for (const row of rawDoc.rows) {
		lineNum++;
		const rawDate = row[dateCol] || '';
		const rawPrice = row[priceCol] || '';
		const rawOrig = origPriceCol ? row[origPriceCol] : '';
		const rawRetailer = retailerCol ? row[retailerCol] : '';
		const rawNotes = notesCol ? row[notesCol] : '';

		if (!rawDate && !rawPrice) {
			continue;
		}

		// Normalize Date
		const normalizedDate = normalizeDateString(rawDate);
		if (!normalizedDate || normalizedDate > marketDate()) {
			errorRows.push({
				line: lineNum,
				raw: JSON.stringify(row),
				error: `Use a valid observation date on or before today: "${rawDate}"`
			});
			continue;
		}

		// Normalize Price
		const parsedPrice = normalizePricePaise(rawPrice);
		if (!parsedPrice || parsedPrice <= 0) {
			errorRows.push({
				line: lineNum,
				raw: JSON.stringify(row),
				error: `Invalid or zero price value: "${rawPrice}"`
			});
			continue;
		}

		const currency = /(?:USD|\$)/i.test(rawPrice)
			? 'USD'
			: /(?:EUR|€)/i.test(rawPrice)
				? 'EUR'
				: /(?:GBP|£)/i.test(rawPrice)
					? 'GBP'
					: 'INR';
		const duplicateKey = `${normalizedDate}|${rawRetailer.trim().toLowerCase()}|${currency}|${parsedPrice}`;
		if (seenDates.has(duplicateKey)) {
			duplicateCount++;
			continue;
		}
		seenDates.add(duplicateKey);
		detectedCurrency = currency;

		// Price type
		let priceType: ParsedPriceRow['priceType'] = 'regular';
		if (rawOrig) {
			const parsedOrig = normalizePricePaise(rawOrig);
			if (parsedOrig && parsedOrig > parsedPrice) {
				priceType = 'discounted';
			}
		}

		validRows.push({
			line: lineNum,
			observedOn: normalizedDate,
			pricePaise: parsedPrice,
			priceFormatted:
				currency === 'INR'
					? formatRupees(parsedPrice)
					: new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(
							parsedPrice / 100
						),
			currency,
			priceType,
			retailer: rawRetailer.trim(),
			source: rawRetailer.trim() || 'document_upload',
			notes: rawNotes.trim(),
			isValid: true
		});
	}

	// Sort observations chronologically
	validRows.sort((a, b) => a.observedOn.localeCompare(b.observedOn));

	const previewResult: DocumentPreviewResult = {
		id: crypto.randomUUID(),
		goalId,
		filename,
		fileType,
		fileSize: fileBuffer.length,
		purpose: productDetails
			? validRows.length
				? 'mixed'
				: 'specifications'
			: mappingResult.purpose,
		detectedColumns: rawDoc.headers,
		columnMappings: {
			dateColumn: dateCol,
			priceColumn: priceCol,
			originalPriceColumn: origPriceCol,
			retailerColumn: retailerCol,
			notesColumn: notesCol
		},
		productDetails,
		warnings: extracted.warnings,
		identityMatch,
		validRows,
		errorRows,
		duplicateCount,
		summary: {
			totalRows: rawDoc.rows.length,
			validCount: validRows.length,
			errorCount: errorRows.length,
			detectedCurrency,
			dateRange:
				validRows.length > 0
					? { from: validRows[0].observedOn, to: validRows[validRows.length - 1].observedOn }
					: undefined
		}
	};

	return previewResult;
}

export function normalizeDateString(raw: string): string | null {
	const clean = raw.trim();
	const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(clean);
	const value = iso ? `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}` : clean;
	return expenseDate(value, 'DMY') || null;
}

export function normalizePricePaise(raw: string): number | null {
	const clean = raw
		.trim()
		.replace(/^(?:rs\.?|inr|usd|eur|gbp)\s*/i, '')
		.replace(/^[₹$€£]\s*/, '');
	const amount = parseRupees(clean);
	return amount && amount > 0 ? amount : null;
}
