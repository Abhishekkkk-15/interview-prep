import { mkdir, readFile, writeFile } from "node:fs/promises";

export type TOperation = 'add' | 'read' | 'update' | 'delete';
export type TSimpleNote = { key: string, value: string };
// type Notes = 
export class MemoryTools {
    private storagePath: string = ""
    constructor(storagePath: string) {
        this.storagePath = storagePath
    }

    async simpleNote(mode: TOperation, key: string, value: string = ""): Promise<string> {
        let compelte_storage_path = `${this.storagePath}/simple_note.json`;
        console.log(compelte_storage_path);
        let writeConfig = {
            flag: "w",
            encoding: "utf-8"
        } as const;
        try {
            let raw = await readFile(compelte_storage_path, { encoding: 'utf-8', flag: 'a+' })
            let notes = JSON.parse(raw || "[]") as Array<TSimpleNote>;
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
                await writeFile(compelte_storage_path, JSON.stringify(notes), writeConfig)
            } else if (mode == "update") {
                let updatedNotes = notes.map((n) => n.key == key ? { key: n.key, value } : n);
                await writeFile(compelte_storage_path, JSON.stringify(updatedNotes), writeConfig)
            } else if (mode == "delete") {
                let updatedNotes = notes.filter((n) => n.key !== key);
                await writeFile(compelte_storage_path, JSON.stringify(updatedNotes), writeConfig)
            } else {
                throw ("Invalid operation")
            }
            return "Simple note operation success"
        } catch (error) {
            console.log("Error in simple notes tool", error);
            throw (`got an error in simpele note ${error}`);
        }
    }

}