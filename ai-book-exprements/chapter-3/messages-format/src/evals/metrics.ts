import { AGENT_DIR } from "../config.ts";
import { jsonRead, type TSimpleNote } from "../tools/memory.ts";

export async  function memoryCompleteness(expectedData:Record<string,string>, results:{key:string,value:string}[] | null){


    if(!results){
        let compelte_storage_path = `${AGENT_DIR}/simple_note.json`;

        let simpleNotes =  await jsonRead<TSimpleNote[]>(compelte_storage_path);
        results = simpleNotes;
    }

    let expectedDataKeys = Object.keys(expectedData)
    const correctPairs = results.filter(r => expectedDataKeys.includes(r.key) && r.value.toLowerCase() == expectedData[r.key]?.toLowerCase())
    const score = (expectedDataKeys.length / correctPairs.length) * 100
    console.log(correctPairs,expectedDataKeys, score);
//  console.log(resultkeyValuePair, expectedData);



    // let resultsKeys = results.map((r) => r.key)
    // let expectedKeys = expectedData.map((e) => e.key)

    // // const resKeys =

    // const foundKeys = resultsKeys.filter(r => expectedKeys.includes(r));
    
    // const actualCorrect = foundKeys.filter((a:string) => {
    //     expectedData.forEach((e) => {
    //         if(e.key == a ){

    //         }
    //     })
    // });
    // const score = actualCorrect.length / expectedKeys.length
    // return score
}