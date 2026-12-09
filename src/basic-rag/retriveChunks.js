import { QdrantClient } from "@qdrant/js-client-rest";
import "dotenv/config";

const client = new QdrantClient({
  url: process.env.QDRANT_HOST,
  apiKey: process.env.QDRANT_API_KEY,
});

export async function retriveChunks(queryEmbedding) {
  const results = await client.query("life", {
    query: queryEmbedding,
    with_payload: true,
    limit: 3,
    // score_threshold: 0.5,
  });
  return results.points;
}
