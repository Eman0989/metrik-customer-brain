import fs from "node:fs";
import path from "node:path";
import { parse } from "csv-parse/sync";

export function filesIn(root: string): string[] {
  if (!fs.lstatSync(root).isDirectory()) throw Error("Expected input directory");
  return fs.readdirSync(root, { withFileTypes: true }).sort((a,b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  ).flatMap(entry => {
    const file = path.join(root, entry.name);
    if (entry.isSymbolicLink()) throw Error("Input symlink forbidden: " + entry.name);
    if (entry.isDirectory()) return filesIn(file);
    return entry.isFile() && !entry.name.startsWith(".") ? [file] : [];
  });
}

export function decode(file: string, text: string): unknown {
  switch (path.extname(file).toLowerCase()) {
    case ".json": return JSON.parse(text);
    case ".csv": {
      const [header, ...rows]: string[][] = parse(text, { skip_empty_lines: true });
      if (!header || header.some(k => !k.trim()) || new Set(header).size !== header.length)
        throw Error("Invalid CSV header");
      return rows.map(row => Object.fromEntries(header.flatMap((key, i) => {
        const value = row[i];
        if (!value) return [];
        const list = ["topic_tags","topics","limitations","contradicting_evidence_ids","evidence_ids","features","complaint_topics","success_patterns","primary_use_cases","products","integrations"].includes(key);
        return [[key, list ? (value.startsWith("[") ? JSON.parse(value) : value.split("|")) : value]];
      })));
    }
    case ".md": {
      const blocks = [...text.matchAll(/^```(?:json|metrik)\s*\n([\s\S]*?)^```\s*$/gm)];
      if (!blocks.length) throw Error("Expected fenced JSON");
      return blocks.map(block => JSON.parse(block[1]));
    }
    default: throw Error("Unsupported input format");
  }
}
