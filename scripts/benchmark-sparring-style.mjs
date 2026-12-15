import { readFile } from "node:fs/promises";
import { compareStyle } from "../src/styleSparring.ts";

const [filename, cap] = process.argv.slice(2);
if (!filename || cap === undefined || !cap.trim())
  throw Error("Usage: npm run benchmark:sparring -- held-out.json max-loss-cp");
const rows = JSON.parse(await readFile(filename, "utf8"));
if (!Array.isArray(rows) || rows.length === 0)
  throw Error("Expected an array of held-out positions.");
const budget = Number(cap);
const result = compareStyle(rows, budget);
console.log(JSON.stringify({ budget, ...result }, null, 2));
