// Opens a text locked by blood_pow, in a worker, so the page stays usable meanwhile.
//
//   const { text, tries, ms } = await bloodPow(locked, { wasm: "pow.wasm", onTries: (n, all) => {} });
//
// `wasm` is an address or the bytes themselves. A damaged text or a missing file ends in an error.
async function bloodPow(locked, { wasm = "pow.wasm", onTries = () => {} } = {}) {
  let bytes = wasm;
  if (typeof wasm === "string") {
    const answer = await fetch(wasm);
    if (!answer.ok) throw new Error("pow.wasm could not be loaded");
    bytes = await answer.arrayBuffer();
  }
  const work = async ({ data: { locked, bytes } }) => {
    try {
      const e = (await WebAssembly.instantiate(bytes, {})).instance.exports;
      if (e.__wasm_call_ctors) e.__wasm_call_ctors();
      const room = (n) => { const at = e.blood_alloc(n, 16) >>> 0; if (!at) throw new Error("no memory"); return at; };
      const input = new TextEncoder().encode(locked);
      const [text, out, found] = [room(Math.max(input.length, 1)), room(1024), room(16)];
      new Uint8Array(e.memory.buffer).set(input, text);
      const all = e.pow_numbers(text, input.length) >>> 0;
      if (!all) throw new Error("this is no locked text");
      const start = performance.now();
      for (let from = 0, step = 50_000; from < all; from += step) {
        const n = e.pow_try(text, input.length, from, step, out, 1024, found, 1);
        if (n >= 0) {
          const at = new DataView(e.memory.buffer).getUint32(found, true);
          postMessage({ text: new TextDecoder().decode(new Uint8Array(e.memory.buffer, out, n)), tries: at + 1, ms: performance.now() - start });
          return;
        }
        if (n !== -1) break;
        postMessage({ so_far: Math.min(from + step, all), all });
      }
      throw new Error("the locked text is damaged");
    } catch (error) { postMessage({ error: String(error && error.message || error) }); }
  };
  const address = URL.createObjectURL(new Blob([`onmessage=${work}`], { type: "text/javascript" }));
  let worker;
  try {
    return await new Promise((done, failed) => {
      worker = new Worker(address);
      worker.onerror = () => failed(new Error("the worker could not start"));
      worker.onmessage = ({ data }) => {
        if (data.error) failed(new Error(data.error));
        else if (data.text !== undefined) done(data);
        else onTries(data.so_far, data.all);
      };
      worker.postMessage({ locked, bytes });
    });
  } finally {
    if (worker) worker.terminate();
    URL.revokeObjectURL(address);
  }
}
