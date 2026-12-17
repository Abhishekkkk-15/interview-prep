import { AGENT_DIR } from "../config.ts";
import { jsonRead, type TEnhancedNote, type TSimpleNote } from "../tools/memory.ts";
import { batchAIScoring } from "./llm-as-judge.ts";

export async function memoryCompletenessSimpleNotes(expectedData: Record<string, string>, results: { key: string, value: string }[] | null, mode:'ai' | 'manual' = 'manual') {
    if (!results) {
        let compelte_storage_path = `${AGENT_DIR}/simple_note.json`;
        let simpleNotes = await jsonRead<TSimpleNote[]>(compelte_storage_path);
        results = simpleNotes;
    }
    let correctPairs:{key:string, value:string}[] ;
    let expectedDataKeys:string[] = Object.keys(expectedData) ;
    if(mode == "ai"){
        const llmRes =  await batchAIScoring(expectedData, results);
        correctPairs = llmRes.filter(r => r.match);
        
    }else if(mode == "manual"){
        correctPairs = results.filter(r => expectedDataKeys.includes(r.key) && r.value.toLowerCase() == expectedData[r.key]?.toLowerCase())
    }
    const score = (correctPairs!.length / expectedDataKeys.length) * 100;
    return score
}

export async function memoryCompletenessEnhancedNotes(expectedNotes: string[], results: TEnhancedNote[] | null) {
    if (!results) {
        let compelte_storage_path = `${AGENT_DIR}/enhanced_note.json`;
        let enhancedNotes = await jsonRead<TEnhancedNote[]>(compelte_storage_path);
        results = enhancedNotes;
    }

    const keyPairs: Record<string, number> = Object.fromEntries(expectedNotes.map((s) => [s, 0]));
    const enhancedNotesStrings = results.map((r) => r.paragraph);
    for (let s of enhancedNotesStrings) {
        for (let e of expectedNotes) {
            if (keyPairs[e] == 0 && s.toLowerCase().includes(e.toLowerCase())) {
                keyPairs[e] = 1;
            }
        }
    }
    const positiveCount = Object.values(keyPairs).reduce((acc, cur) => acc + cur, 0);
    const score = (positiveCount / expectedNotes.length) * 100
    return score
}
