import OpenAI from "openai";
import "dotenv/config";
const openai = new OpenAI({
  apiKey: process.env.OPEN_AI_API_KEY,
});
export async function createEmbeddings(chunks) {
  const inputTexts = chunks.map((chunk) => chunk.text);
  const embeddings = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: inputTexts,
    dimensions: 1536,
    encoding_format: "float",
  });
  return embeddings.data.map((item) => item.embedding);
}
