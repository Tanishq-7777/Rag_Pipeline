import { QdrantClient } from "@qdrant/js-client-rest";
import "dotenv/config";

const client = new QdrantClient({
  url: process.env.QDRANT_HOST,
  apiKey: process.env.QDRANT_API_KEY,
});

export async function retriveChunks(queryEmbedding) {
  // Search both collections simultaneously
  const results = await Promise.all([
    client.query("life", {
      query: queryEmbedding,
      with_payload: true,
      limit: 3,
    }),

    client.query("Introspect", {
      query: queryEmbedding,
      with_payload: true,
      limit: 3,
    }),
  ]);

  // Combine results
  const allChunks = results.flatMap((result) => result.points);

  // Sort by similarity score
  allChunks.sort((a, b) => b.score - a.score);

  // Return top 5 relevant chunks
  return allChunks.slice(0, 5);
}
