import { buildContext } from "./buildContext.js";
import { createEmbeddings } from "./createEmbeddings.js";
import { generateResponse } from "./generateResponse.js";
import { retriveChunks } from "./retriveChunks.js";

const query = "What is Life?";
const [embedding] = await createEmbeddings([{ text: query }]);
const relevantChunks = await retriveChunks(embedding);
console.log(relevantChunks);
const context = buildContext(relevantChunks);
const response = await generateResponse(query, context);

console.log("Response:", response);
