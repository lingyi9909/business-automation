export declare class RunnerError extends Error {
    readonly code: string;
    constructor(code: string, message: string);
}
export declare function fail(code: string, message: string): never;
export type Locator = {
    role: 'textbox' | 'combobox' | 'button' | 'heading';
    name: string;
    match: 'exact';
    requiredMatches: 1;
};
export type Action = {
    action: 'fill' | 'select';
    target: string;
    value: string;
} | {
    action: 'assert' | 'wait' | 'read';
    target: string;
};
export type Field = {
    required: boolean;
    maxLength: number;
    enum?: string[];
    target: string;
    derivedFrom?: string;
};
export type Config = {
    businessType: string;
    version: string;
    environment: 'test';
    stage: 'prepare-create';
    pageFeatures: string[];
    fields: Record<string, Field>;
    locators: Record<string, Locator>;
    steps: Action[];
};
export type Task = {
    taskId: string;
    businessType: string;
    configVersion: string;
    configDigest: string;
    environment: 'test';
    stage: 'prepare-create';
    browserSession: string;
    businessData: Record<string, string>;
};
export type Context = Readonly<Omit<Task, 'businessData'>>;
export type Scope = Readonly<{
    pageId: string;
    generation: string;
}>;
export type Match = Readonly<{
    ref: string;
    value?: string;
}>;
export type Snapshot = Readonly<{
    scope: Scope;
    matches: Readonly<Record<string, readonly Match[]>>;
}>;
export interface BrowserAdapter {
    readonly mode: 'mock';
    readonly context: Context;
    capture(locators: Readonly<Record<string, Locator>>, signal: AbortSignal): Promise<Snapshot>;
    confirm(scope: Scope, signal: AbortSignal): Promise<void>;
    fill(ref: string, value: string, scope: Scope, signal: AbortSignal): Promise<void>;
    select(ref: string, value: string, scope: Scope, signal: AbortSignal): Promise<void>;
    wait(locator: Locator, scope: Scope, signal: AbortSignal): Promise<void>;
    cancel(): Promise<boolean>;
}
export type Evidence = {
    target: string;
    action: string;
    status: 'ATTEMPTED' | 'EXECUTED' | 'VERIFIED';
    verified: boolean;
};
export type Result = {
    taskId: string;
    stage: 'prepare-create';
    mode: 'mock';
    adapter: 'mock';
    configDigest?: string;
    executionStatus: 'SUCCESS' | 'FAILED';
    businessStatus: 'NOT_CONFIRMED';
    checkpoint: 'FORM_READY' | 'NONE';
    modelCalls: 0;
    durationMs: number;
    evidence: Evidence[];
    cleanupStatus: 'NOT_NEEDED' | 'CONFIRMED' | 'UNCONFIRMED';
    error: {
        code: string;
        message: string;
    } | null;
};
