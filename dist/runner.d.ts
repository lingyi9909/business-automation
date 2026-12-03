export declare class RunnerError extends Error {
    readonly code: string;
    constructor(code: string, message: string);
}
export type Locator = {
    role: 'textbox' | 'combobox' | 'button' | 'heading';
    name: string;
    match: 'exact';
    requiredMatches: 1;
};
export type Action = {
    action: 'assert' | 'wait' | 'fill' | 'select' | 'read';
    target: string;
    value?: string;
    output?: string;
};
export type Field = {
    required: boolean;
    maxLength: number;
    enum?: string[];
};
export type Config = {
    businessType: string;
    version: string;
    environment: 'test';
    stage: 'prepare-create';
    page: string;
    fields: Record<string, Field>;
    locators: Record<string, Locator>;
    steps: Action[];
};
export type Task = {
    taskId: string;
    businessType: string;
    configVersion: string;
    environment: 'test';
    stage: 'prepare-create';
    browserSession: string;
    businessData: Record<string, string>;
};
export type Match = {
    ref: string;
    value?: string;
};
export interface BrowserAdapter {
    find(locator: Locator): Promise<Match[]>;
    fill(ref: string, value: string): Promise<void>;
    select(ref: string, value: string): Promise<void>;
    wait(locator: Locator): Promise<void>;
}
export type Result = {
    taskId: string;
    stage: string;
    executionStatus: 'SUCCESS' | 'FAILED';
    businessStatus: 'NOT_CONFIRMED';
    checkpoint: 'FORM_READY' | 'NONE';
    modelCalls: 0;
    durationMs: number;
    evidence: {
        target: string;
        verified: boolean;
    }[];
    error: {
        code: string;
        message: string;
    } | null;
};
export declare function validateConfig(raw: unknown): Config;
export declare function validateTask(raw: unknown, c: Config): Task;
export declare function loadReleasedConfig(configPath: string, trustedReleasePath: string): Config;
export declare function execute(config: unknown, task: unknown, browser: BrowserAdapter): Promise<Result>;
