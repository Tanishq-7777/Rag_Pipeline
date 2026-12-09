import { QdrantClient } from "@qdrant/js-client-rest";
import { createHash } from "crypto";
import "dotenv/config";

const client = new QdrantClient({
  url: process.env.QDRANT_HOST,
  apiKey: process.env.QDRANT_API_KEY,
});

const COLLECTION = "Introspect";

async function initializeCollection() {
  const { exists } = await client.collectionExists(COLLECTION);

  if (!exists) {
    await client.createCollection(COLLECTION, {
      vectors: {
        size: 1536,
        distance: "Cosine",
      },
    });
  }
}

await initializeCollection();

function generatePointId(bookId, chunkIndex) {
  const hash = createHash("sha256")
    .update(`${bookId}:${chunkIndex}`)
    .digest("hex")
    .slice(0, 32)
    .split("");

  hash[12] = "5";
  hash[16] = ((parseInt(hash[16], 16) & 3) | 8).toString(16);

  const hex = hash.join("");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}

export async function storeEmbeddings(chunks, embeddings, filePath, bookId) {
  if (chunks.length !== embeddings.length) {
    throw new Error("Chunks and embeddings count mismatch");
  }

  const points = chunks.map((chunk, idx) => ({
    id: generatePointId(bookId, idx),

    vector: embeddings[idx],

    payload: {
      text: chunk.text,
      bookId,
      chunkIndex: idx,
      startPage: chunk.metadata.startPage,
      endPage: chunk.metadata.endPage,
      source: filePath,
    },
  }));

  await client.upsert(COLLECTION, {
    points,
    wait: true,
  });

  return points.length;
}
