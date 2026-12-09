export function chunkDocument(text, { chunkSize = 300, overlap = 50 } = {}) {
  // Step 1: Normalize text
  text = text.replace(/\f/g, "\n");

  // Step 2: Detect standalone page numbers
  const lines = text.split(/\r?\n/);

  let currentPage = 1;
  const paragraphs = [];
  let currentParagraph = [];

  function saveParagraph() {
    const content = currentParagraph.join(" ").trim();

    if (content) {
      paragraphs.push({
        text: content,
        page: currentPage,
      });
    }

    currentParagraph = [];
  }

  for (const line of lines) {
    const trimmed = line.trim();

    // Standalone page number
    if (/^\d+$/.test(trimmed)) {
      saveParagraph();
      currentPage = Number(trimmed);
      continue;
    }

    // Blank line indicates paragraph boundary
    if (!trimmed) {
      saveParagraph();
      continue;
    }

    // Preserve text within paragraph
    currentParagraph.push(trimmed);
  }

  saveParagraph();

  // Step 3: Build chunks from paragraphs
  const chunks = [];
  let currentChunk = [];
  let wordCount = 0;
  let startPage = null;
  let endPage = null;

  function saveChunk() {
    if (!currentChunk.length) return;

    chunks.push({
      text: currentChunk.map((p) => p.text).join("\n\n"),
      metadata: {
        startPage,
        endPage,
      },
    });
  }

  for (const paragraph of paragraphs) {
    const words = paragraph.text.split(/\s+/);

    // Add paragraph to current chunk
    if (startPage === null) {
      startPage = paragraph.page;
    }

    currentChunk.push(paragraph);
    wordCount += words.length;
    endPage = paragraph.page;

    if (wordCount >= chunkSize) {
      saveChunk();

      // Keep paragraph-level overlap
      let overlapWords = 0;
      const overlapParagraphs = [];

      for (let i = currentChunk.length - 1; i >= 0; i--) {
        const p = currentChunk[i];
        const count = p.text.split(/\s+/).length;

        if (overlapWords + count > overlap && overlapParagraphs.length > 0)
          break;

        overlapParagraphs.unshift(p);
        overlapWords += count;

        if (overlapWords >= overlap) break;
      }

      currentChunk = overlapParagraphs;
      wordCount = overlapWords;
      startPage = currentChunk.length ? currentChunk[0].page : null;
    }
  }

  // Step 4: Save remaining content
  saveChunk();

  return chunks;
}
