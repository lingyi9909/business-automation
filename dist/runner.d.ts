import { BrowserAdapter, Result } from './types.js';
export * from './types.js';
export { validateConfig, validateTask, configDigest, taskContext } from './config.js';
export { inspectReleaseDigest, createReleaseVerifier } from './release.js';
export type RunOptions = {
    operationTimeoutMs?: number;
    stageTimeoutMs?: number;
    cleanupTimeoutMs?: number;
    signal?: AbortSignal;
};
export declare function executeMock(config: unknown, task: unknown, browser: BrowserAdapter, options?: RunOptions): Promise<Result>;
export declare const execute: typeof executeMock;
