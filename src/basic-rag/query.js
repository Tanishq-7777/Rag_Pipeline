import { buildContext } from "./buildContext.js";
import { createEmbeddings } from "./createEmbeddings.js";
import { generateResponse } from "./generateResponse.js";
import { retriveChunks } from "./retriveChunks.js";

const query = "What is Japan fav dish?";
const [embedding] = await createEmbeddings([{ text: query }]);

const releventChunks = await retriveChunks(embedding);
const context = buildContext(releventChunks);
const response = await generateResponse(query, context);
console.log("Response : " + response);
