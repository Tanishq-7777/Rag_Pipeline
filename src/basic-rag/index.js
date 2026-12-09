import { chunkDocument } from "./chunkDocument.js";
import loadDocuments from "./loadDocuments.js";
import { createEmbeddings } from "./createEmbeddings.js";
import { storeEmbeddings } from "./storeEmbeddings.js";

const filePath = "./src/docs/Rude.txt";
const data = await loadDocuments(filePath);
const chunks = chunkDocument(data);
const embeddings = await createEmbeddings(chunks);
await storeEmbeddings(chunks, embeddings, filePath);
