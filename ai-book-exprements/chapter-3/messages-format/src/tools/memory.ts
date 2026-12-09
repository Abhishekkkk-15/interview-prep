import { mkdir, readFile, writeFile } from "node:fs/promises";

export type TOperation = 'add' | 'read' | 'update' | 'delete';
export type TSimpleNote = { key: string, value: string };
// type Notes = 

let writeConfig = {
            flag: "w",
            encoding: "utf-8"
    } as const;

async function jsonRead<T>(path:string):Promise<T[]> {
    try {
        let raw = await readFile(path, { encoding: 'utf-8', flag: 'a+' })
        let notes = JSON.parse(raw || "[]") as Array<T>;
        return notes
    } catch (error) {
        throw Error(`rror in JSON read ${error}`)
    }
}

async function jsonWrite<T>(path:string, data:T[]):Promise<string> {
    try {
        await writeFile(path, JSON.stringify(data), writeConfig)    
        return "Write successfully"
    } catch (error) {
        throw Error(`Error in JSON write function ${error}` )
    }
}

export class MemoryTools {
    private storagePath: string = ""
    constructor(storagePath: string) {
        this.storagePath = storagePath
    }

    async simpleNote(mode: TOperation, key: string, value: string = ""): Promise<string> {
        let compelte_storage_path = `${this.storagePath}/simple_note.json`;
        console.log(compelte_storage_path);
        
        try {
            let notes =await jsonRead<TSimpleNote>(compelte_storage_path);
            if (mode == "read") {
                let note = notes.filter((n) => n.key == key)[0];
                return note ? `${note.key}: ${note.value}` : `Notes not found for key : [${key}]`
            } else if (mode == "add") {
                const foundExisting = notes.filter((n) => n.key == key);
                if (foundExisting.length > 0){
                    return `${foundExisting[0]?.key}: ${foundExisting[0]?.value} already exist`
                };
                let new_note: TSimpleNote = { key, value };
                notes.push(new_note);
                await jsonWrite<TSimpleNote>(compelte_storage_path, notes);
            } else if (mode == "update") {
                let updatedNotes = notes.map((n) => n.key == key ? { key: n.key, value } : n);
                await jsonWrite<TSimpleNote>(compelte_storage_path, updatedNotes);

            } else if (mode == "delete") {
                let updatedNotes = notes.filter((n) => n.key !== key);
                await jsonWrite<TSimpleNote>(compelte_storage_path, updatedNotes);
            } else {
                throw Error("Invalid operation")
            }
            return "Simple note operation success"
        } catch (error) {
            console.log("Error in simple notes tool", error);
            throw Error(`got an error in simpele note ${error}`);
        }
    }

    // async enhancedNotes(mode: TOperation, id:string, value:string):Promise<string>{

    // }


}