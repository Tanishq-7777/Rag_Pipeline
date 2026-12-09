export function chunkDocument(text) {
  const pages = [
    ...text.matchAll(
      /===== PAGE (\d+) =====([\s\S]*?)(?===== PAGE \d+ =====|$)/g,
    ),
  ];
  let chunks = [];
  for (const page of pages) {
    const pageNumber = page[1];
    const pageContent = page[2].trim();
    chunks.push({ text: pageContent, metadata: pageNumber });
  }
  return chunks;
}
