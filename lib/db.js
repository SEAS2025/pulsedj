import fs from "node:fs";
import path from "node:path";

const DATA = path.join(process.cwd(), "data", "store.json");

function empty() {
  return { events: {}, attendees: {}, orders: {}, samples: [] };
}

function load() {
  try {
    return JSON.parse(fs.readFileSync(DATA, "utf8"));
  } catch {
    return empty();
  }
}

let state = load();
let writing = Promise.resolve();

function persist() {
  writing = writing.then(() => {
    fs.mkdirSync(path.dirname(DATA), { recursive: true });
    const tmp = `${DATA}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
    fs.renameSync(tmp, DATA);
  });
  return writing;
}

export function db() {
  return state;
}

export function save() {
  return persist();
}

export function nowSec() {
  return Math.floor(Date.now() / 1000);
}
