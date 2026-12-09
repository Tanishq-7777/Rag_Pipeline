export function buildContext(chunks) {
  return chunks
    .map((chunk, idx) => {
      const payload = chunk.payload;

      return `
Source: ${payload.collection}
Page: ${payload.startPage ?? payload.pageNumber ?? "Unknown"}
Content:
${payload.text}
      `.trim();
    })
    .join("\n\n");
}
