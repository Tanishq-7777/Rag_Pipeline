export function buildContext(chunks) {
  const context = chunks
    .map((chunk, idx) => {
      return `${idx + 1} - ${chunk.payload.text}`;
    })
    .join("\n\n");
  return context;
}
