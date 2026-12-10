import { resolve } from "node:path";
import type { memoryTools } from "../agent.ts";
import { jsonRead, type TOperation } from "../tools/memory.ts";

type TTools = (typeof memoryTools)[number]["function"]["name"]


type TSessionDataset = {
    id:string,
    level:number,
    sessions:string[][],
    expected_memory:{simple_notes:Record<string, string>},
    final_question:string,
    reference_answer:string,
    exprected_tool_calls:{tool:TTools,mode:TOperation, key:string}[]
};

export async function loadSessionDataset():Promise<TSessionDataset>{
    let s = await jsonRead<TSessionDataset>("/mnt/data/projects/interview-prep/ai-book-exprements/chapter-3/messages-format/src/evals/session-dataset.json");
    return s
}