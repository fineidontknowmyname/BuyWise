export function parseTable(
	text: string,
	maxRows = 200
): {
	headers: string[];
	rows: Record<string, string>[];
} {
	if (text.includes('\0')) throw new Error('This does not look like a text CSV file.');
	text = text.replace(/^\uFEFF/, '');
	const first = text.split(/\r?\n/, 1)[0];
	const delimiter = first.includes('\t')
		? '\t'
		: first.includes(';') && !first.includes(',')
			? ';'
			: ',';
	const records: string[][] = [];
	let row: string[] = [],
		cell = '',
		quoted = false,
		closed = false;
	for (let i = 0; i < text.length; i++) {
		const char = text[i];
		if (quoted) {
			if (char === '"' && text[i + 1] === '"') {
				cell += '"';
				i++;
			} else if (char === '"') {
				quoted = false;
				closed = true;
			} else cell += char;
		} else if (char === '"' && !cell.trim() && !closed) {
			quoted = true;
			cell = '';
		} else if (char === delimiter) {
			row.push(cell.trim());
			cell = '';
			closed = false;
		} else if (char === '\n' || char === '\r') {
			if (char === '\r' && text[i + 1] === '\n') i++;
			row.push(cell.trim());
			if (row.some(Boolean)) records.push(row);
			row = [];
			cell = '';
			closed = false;
			if (records.length > maxRows + 1)
				throw new Error(`Import no more than ${maxRows} rows at a time.`);
		} else {
			if (closed && char.trim()) throw new Error('The CSV has text outside a quoted field.');
			if (char === '"') throw new Error('The CSV contains an unescaped quote.');
			cell += char;
		}
	}
	if (quoted) throw new Error('The CSV has an unfinished quoted field.');
	row.push(cell.trim());
	if (row.some(Boolean)) records.push(row);
	if (records.length < 2 || records.length > maxRows + 1)
		throw new Error(`Include a header and between 1 and ${maxRows} data rows.`);
	const headers = records.shift()!;
	if (
		headers.some((header) => !header || header.length > 100) ||
		new Set(headers.map((header) => header.toLowerCase())).size !== headers.length
	)
		throw new Error('Use unique, non-empty column headings (up to 100 characters).');
	return {
		headers,
		rows: records.map((cells, index) => {
			if (cells.length > headers.length)
				throw new Error(
					`Row ${index + 2} has too many columns. Quote amounts that contain commas.`
				);
			return Object.fromEntries(headers.map((header, column) => [header, cells[column] ?? '']));
		})
	};
}
