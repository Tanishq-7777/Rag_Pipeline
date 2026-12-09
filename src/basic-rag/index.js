import { chunkDocument } from "./chunkDocument.js";
import loadDocuments from "./loadDocuments.js";
import { createEmbeddings } from "./createEmbeddings.js";
import { storeEmbeddings } from "./storeEmbeddings.js";

const filePath = "./src/docs/Energy.txt";

// Unique ID for this book
const bookId = "energy_001";

// 1. Load document
const data = await loadDocuments(filePath);

// 2. Create chunks
const chunks = chunkDocument(data);

console.log("Total chunks:", chunks.length);

// 3. Generate embeddings
const embeddings = await createEmbeddings(chunks);

// 4. Store in Qdrant
await storeEmbeddings(chunks, embeddings, filePath, bookId);

console.log("Document successfully stored!");
