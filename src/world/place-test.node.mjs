// Run the production worker entry in a fresh isolate. Bridge only the two
// messaging primitives, including the worker's real transfer list.
import { parentPort, workerData } from 'node:worker_threads';
import { tsImport } from 'tsx/esm/api';

globalThis.self = globalThis;
globalThis.postMessage = (value, options) => parentPort.postMessage(value, options?.transfer);
await tsImport('./place-thread.ts', import.meta.url);
self.onmessage({ data: workerData });
