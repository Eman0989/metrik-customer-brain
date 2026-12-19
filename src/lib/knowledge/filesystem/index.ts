import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { RelativeFilePathSchema } from "../../../types/knowledge";

export const hash = (text: string) => createHash("sha256").update(text).digest("hex");
export const encode = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

export function safePath(root: string, key: string) {
  RelativeFilePathSchema.parse(key);
  let current = path.resolve(root);
  for (const part of ["", ...key.split("/")]) {
    current = path.join(current, part);
    if (fs.lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink())
      throw Error("Symbolic link forbidden: " + key);
  }
  return current;
}

export function read(root: string, key: string): unknown {
  const file = safePath(root, key);
  if (!fs.existsSync(file)) throw Error("Missing knowledge document: " + key);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function write(root: string, key: string, value: unknown) {
  writeText(root,key,encode(value));
}

export function writeText(root:string,key:string,bytes:string) {
  const file = safePath(root, key);
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === bytes) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + "." + randomUUID();
  fs.writeFileSync(temp, bytes, { flag: "wx" });
  fs.renameSync(temp, file);
}
