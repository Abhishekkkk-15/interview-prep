import { randomUUID } from "node:crypto";
import { loadConfig } from "../config.ts";
import { loadSessionDataset, rmCurrentSessionData } from "./utils.ts";
import { JsonMemory } from "../memory.ts";
import { getSessionPath } from "../index.ts";
import OpenAI from "openai";
import { ReActAgent } from "../agent.ts";
import { memoryCompletenessEnhancedNotes, memoryCompletenessSimpleNotes } from "./metrics.ts";
import { batchAIScoring } from "./llm-as-judge.ts";

async function runner() {

  const config = await loadConfig();
  const apiKey = config.apiKey;
  if (!apiKey) {
    console.error("Missing OPENAI_API_KEY environment variable.");
    process.exit(1);
  }
  const model = config.model ?? "gpt-4o-mini";
  const baseURL = config.baseURL;
  const sessionDataSet = await loadSessionDataset()
  let allSessions = sessionDataSet?.sessions;
  for (let _ in Array.from({ length: sessionDataSet.passK })) {
    for (let subTasks of allSessions) {
      let sessionId = randomUUID().slice(0, 8);
      const memory = new JsonMemory(getSessionPath(sessionId));
      await memory.load();

      const client = new OpenAI({
        apiKey,
        ...(baseURL ? { baseURL } : {}),
      });
      const agent = new ReActAgent(client, memory, {
        model,
        ...(config.maxSteps !== undefined ? { maxSteps: config.maxSteps } : {}),
        ...(config.systemPrompt !== undefined
          ? { systemPrompt: config.systemPrompt }
          : {}),
      });
      for (let task of subTasks) {
        let res = await agent.run(task);
        console.log("AGENT RESPONSE ", res);
      }
    }
    let sessionId = randomUUID().slice(0, 8);
    const memory = new JsonMemory(getSessionPath(sessionId));
    await memory.load();

    const client = new OpenAI({
      apiKey,
      ...(baseURL ? { baseURL } : {}),
    });
    const agent = new ReActAgent(client, memory, {
      model,
      ...(config.maxSteps !== undefined ? { maxSteps: config.maxSteps } : {}),
      ...(config.systemPrompt !== undefined
        ? { systemPrompt: config.systemPrompt }
        : {}),
    });
    let finalQuestionResponse = await agent.run(sessionDataSet.final_question)
    const correctivenessScore = await memoryCompletenessSimpleNotes(sessionDataSet.expected_memory.simple_notes, null,'ai');
    const ehScore = await memoryCompletenessEnhancedNotes(sessionDataSet.expected_memory.enhanced_notes_contains, null);
    // batchAIScoring(sessionDataSet.expected_memory.simple_notes)
    console.log(`Final Agent Response : ${finalQuestionResponse} \n Expected Response : ${sessionDataSet.reference_answer} \n Simple Notes Score :  ${correctivenessScore} \n EnhancedNotes score : ${ehScore} `)
    if (sessionDataSet.cleanup) {
      await rmCurrentSessionData();
    }
  }
}
runner()