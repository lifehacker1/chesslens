import { parentPort, workerData } from "node:worker_threads";
import stockfish from "stockfish";

// Isolate WASM so even a stalled synchronous search can be terminated.
const engine = stockfish(workerData.build, (line) =>
  parentPort.postMessage(line),
);
parentPort.on("message", (command) => engine.processCommand(command));
