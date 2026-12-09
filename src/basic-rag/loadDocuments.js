import { readFile } from "node:fs/promises";

async function loadDocuments(filePath) {
  const data = await readFile(filePath, "utf8");
  return data;
}

export default loadDocuments;
