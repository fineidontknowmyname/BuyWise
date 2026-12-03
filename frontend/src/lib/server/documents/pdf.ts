export async function createPdfParser(buffer: Buffer) {
	const { CanvasFactory, getData } = await import('pdf-parse/worker');
	const { PDFParse } = await import('pdf-parse');
	PDFParse.setWorker(getData());
	return new PDFParse({
		data: new Uint8Array(buffer),
		isEvalSupported: false,
		CanvasFactory
	});
}
