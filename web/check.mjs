// Opens texts locked by the program with web/pow.wasm, the way pow.js does. Run from the root, after both builds.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const module = await WebAssembly.compile(readFileSync("web/pow.wasm"));
if (WebAssembly.Module.imports(module).length) throw new Error("pow.wasm must import nothing");
globalThis.postMessage = () => {};

// A worker is only a function here: Node has no Worker made from a Blob.
let run;
globalThis.Worker = class {
  constructor() { this.scope = {}; }
  terminate() {}
  postMessage(data) { globalThis.postMessage = (m) => this.onmessage({ data: m }); run({ data }); }
};
globalThis.Blob = class { constructor([code]) { run = new Function(`return (${code.replace("onmessage=", "")})`)(); } };
URL.createObjectURL = () => "";
URL.revokeObjectURL = () => {};
const bloodPow = new Function(`${readFileSync("web/pow.js", "utf8")}; return bloodPow`)();
const wasm = readFileSync("web/pow.wasm");

for (const [text, bits] of [["hello@example.com", 18], ["x", 1], ["مرحبا, Grüße", 10], ["a".repeat(1024), 8]]) {
  const locked = execFileSync("./blood_pow", ["lock", String(bits)], { input: text, stdio: ["pipe", "pipe", "ignore"] }).toString();
  const got = await bloodPow(locked, { wasm });
  if (got.text !== text || got.tries < 1 || got.tries > 2 ** bits) throw new Error(`wrong: ${JSON.stringify(got)}`);
  // One letter changed in the sealed part.
  const [a, b, c] = locked.trim().split(".");
  const changed = [a, b, c.slice(0, 50) + (c[50] === "A" ? "B" : "A") + c.slice(51)].join(".");
  const why = await bloodPow(changed, { wasm }).then(() => "", (e) => e.message);
  if (why !== "the locked text is damaged") throw new Error(`a changed text gave: ${why || "an answer"}`);
}
for (const text of ["", "hello", "pow1.40.AAAA"]) {
  const why = await bloodPow(text, { wasm }).then(() => "", (e) => e.message);
  if (why !== "this is no locked text") throw new Error(`"${text}" gave: ${why || "an answer"}`);
}
console.log("web: 4 texts opened, 4 changed ones and 3 wrong ones refused");
