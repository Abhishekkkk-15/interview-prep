import { mkdir, readFile, writeFile } from "node:fs/promises";
import { v4 as uuidv4, v7 as uuidv7 } from 'uuid';

const OPERATIONS = ['add', 'read', 'read_all', 'update', 'delete'] as const

export type TOperation = typeof OPERATIONS[number];
export type TSimpleNote = { key: string, value: string };
export type TEnhancedNote = { id: string, paragraph: string };
// type Notes = 


export function FlatenArrayObject<T>(data: T): string {
    if (!data) throw Error("")
    let str = ""
    if (Array.isArray(data)) {
        for (let index = 0; index < data.length; index++) {
            const element = data[index] as any;
            if (typeof element != "object") {
                str += ` ${element} ,`
            } else {
                let flatn = FlatenArrayObject(element);
                str += ` ${flatn}`
            }
        }
        str += '\n'
    } else if (typeof data == "object") {
        let keys = Object.keys(data as object);
        for (let key of keys) {

            const element = data[key];
            if (typeof element != "object") {
                str += ` ${key}: ${element}`
            } else {
                let flatn = FlatenArrayObject(element);
                str += ` ${key} : ${flatn}`
            }
        }
        str += '\n'
    }
    return str
}

let writeConfig = {
    flag: "w",
    encoding: "utf-8"
} as const;

export async function jsonRead<T>(path: string): Promise<T> {
    try {
        let raw = await readFile(path, { encoding: 'utf-8', flag: 'a+' })
        let notes = JSON.parse(raw || "[]") as T;
        return notes
    } catch (error) {
        throw Error(`rror in JSON read ${error}`)
    }
}


export async function jsonWrite<T>(path: string, data: T[]): Promise<string> {
    try {
        await writeFile(path, JSON.stringify(data), writeConfig)
        return "Write successfully"
    } catch (error) {
        throw Error(`Error in JSON write function ${error}`)
    }
}

export class MemoryTools {
    private storagePath: string = ""
    constructor(storagePath: string) {
        this.storagePath = storagePath
    }

    async simpleNote(mode: TOperation, key: string, value: string = ""): Promise<string> {
        let compelte_storage_path = `${this.storagePath}/simple_note.json`;

        try {
            let notes = await jsonRead<TSimpleNote[]>(compelte_storage_path);
            if (mode == "read") {
                let note = notes.filter((n) => n.key == key)[0];
                return note ? `${note.key}: ${note.value}` : `Notes not found for key : [${key}]`
            } else if (mode == "add") {
                const foundExisting = notes.filter((n) => n.key == key);
                if (foundExisting.length > 0) {
                    return `${foundExisting[0]?.key}: ${foundExisting[0]?.value} already exist`
                };
                let new_note: TSimpleNote = { key, value };
                notes.push(new_note);
                console.log(notes);
                await jsonWrite<TSimpleNote>(compelte_storage_path, notes);
            } else if (mode == "update") {
                let foundNote = notes.findIndex(n => n.key == key);
                if (foundNote == -1) throw Error(`Key does not exist for ${key}, maybe create it in add mode`)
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

    async enhancedNotes(mode: TOperation, id: string, value: string): Promise<TEnhancedNote[]> {
        let compelte_storage_path = `${this.storagePath}/enhanced_note.json`;

        try {
            let notes = await jsonRead<TEnhancedNote[]>(compelte_storage_path);
            if (mode == "read_all") {
                return notes
            } else if (mode == "read") {
                let note = notes.filter((n) => n.id == id);
                if (note.length == 0) {
                    throw Error(`Note not found for id : ${id} `)
                }
                return note
            } else if (mode == "add") {
                notes.push({ id: uuidv4(), paragraph: value })
                await jsonWrite(compelte_storage_path, notes)
                return notes
            } else if (mode == "update") {
                let noteIdx = notes.findIndex(n => n.id == id);
                if (noteIdx == -1) throw Error(`Note not found for id : ${id} `)
                const updatedNotes = notes.map(n => n.id == id ? { id, paragraph: value } : n);
                await jsonWrite(compelte_storage_path, updatedNotes)
                return updatedNotes
            } else if (mode == "delete") {
                let noteIdx = notes.findIndex(n => n.id == id);
                if (noteIdx == -1) throw Error(`Note not found for id : ${id} `)
                const updatedNotes = notes.filter(n => n.id !== id);
                await jsonWrite(compelte_storage_path, updatedNotes)
                return updatedNotes
            } else {
                throw Error(`Invalid mode ${mode}`)
            }
        } catch (error) {
            throw Error(`[Error]  enhanced notes : ${error}`)
        }

    }


}