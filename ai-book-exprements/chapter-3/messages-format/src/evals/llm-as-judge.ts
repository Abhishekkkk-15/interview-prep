import OpenAI from "openai";
import { AGENT_DIR, loadConfig } from "../config.ts";
import { z } from "zod";
import { jsonRead, type TSimpleNote } from "../tools/memory.ts";
import { zodTextFormat } from "openai/helpers/zod.js";

const SimpleNotesSchemaZ = z.object({
  results: z.array(
    z.object({
      key: z.string(),
      value: z.string(),
      match: z.union([z.literal(0), z.literal(1)]),
    })
  ),
});

function getBatchingPrompt(
  datasetKeys: string[],
  dataset: Record<string, string>,
  llOutput: { key: string; value: string }[]
) {
  const flatenDataset = datasetKeys
    .map((n) => `- ${n} : ${dataset[n]}`)
    .join("\n");

  const flatenLLMOuput = llOutput
    .map((item) => `- ${item.key} : ${item.value}`)
    .join("\n");

  return `
You are evaluation agent (LLM as Judge).
Your job is to check whether dataset values match the generated values from the LLM.

### Constraints & Rules
- If keys and values match 1:1 (exact), return 1, else 0.
- If the keys differ slightly but are semantically equivalent and the values are also correct, return 1, else 0.

Examples:
- city : Banglore , location : Banglore -> return 1.
- user_name : rahul, user : rahul -> return 1.
- role : full-stack, employeer : x company -> return 0.

### Dataset
${flatenDataset}

### LLM output
${flatenLLMOuput}
`;
}

export async function batchAIScoring(
  dataset: Record<string, string>,
  llmoutput?: { key: string; value: string }[],
  batchSize: number = 5
) {
  const config = await loadConfig();
  const baseURL = config.baseURL;
  const batches: string[][] = [];

  if (!llmoutput) {
    const compelte_storage_path = `${AGENT_DIR}/simple_note.json`;
    llmoutput = await jsonRead<TSimpleNote[]>(compelte_storage_path);
  }

  const client = new OpenAI({
    apiKey: config.apiKey,
    ...(baseURL ? { baseURL } : {}),
  });

  const datasetKeys = Object.keys(dataset);

  for (let i = 0; i < datasetKeys.length; i += batchSize) {
    batches.push(datasetKeys.slice(i, i + batchSize));
  }

  const allScored: { key: string; value: string; match: boolean }[] = [];

  for (const b of batches) {
    const prompt = getBatchingPrompt(b, dataset, llmoutput);
    const res = await client.responses.parse({
      model: config.model!,
      input: [{ role: "system", content: prompt }],
      text: {
        format: zodTextFormat(SimpleNotesSchemaZ, "simpleNotesScore"),
      },
    });

    const parsed = res.output_parsed?.results ?? [];
    const normalized = parsed.map((item) => ({
      ...item,
      match: Boolean(item.match),
    }));

    allScored.push(...normalized);
    console.log(normalized);
  }

  return allScored;
}