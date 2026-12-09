import { QdrantClient } from "@qdrant/js-client-rest";
import "dotenv/config";
const client = new QdrantClient({
  url: process.env.QDRANT_HOST,
  apiKey: process.env.QDRANT_API_KEY,
});

const { exists } = await client.collectionExists("life");

if (!exists) {
  await client.createCollection("life", {
    vectors: { size: 1536, distance: "Cosine" },
  });
}

export async function storeEmbeddings(chunks, embeddings, filePath) {
  const points = chunks.map((chunk, idx) => ({
    id: idx + 1,
    vector: embeddings[idx],
    payload: {
      text: chunk.text,
      pageNumber: chunk.metadata,
      source: filePath,
    },
  }));
  await client.upsert("life", { points });
}
