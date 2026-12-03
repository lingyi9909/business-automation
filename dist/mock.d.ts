import { BrowserAdapter, Context, Locator, Scope, Snapshot } from './types.js';
export type Element = {
    role: Locator['role'];
    name: string;
    value?: string;
};
export declare class MockBrowser implements BrowserAdapter {
    elements: Element[];
    failAfter?: number | undefined;
    readonly mode: "mock";
    readonly context: Context;
    readonly calls: {
        action: string;
        ref?: string;
    }[];
    private page;
    private generation;
    private cancelled;
    private fingerprint;
    constructor(elements: Element[], context: Context, failAfter?: number | undefined);
    navigate(): void;
    invalidate(): void;
    private check;
    capture(locators: Readonly<Record<string, Locator>>, signal: AbortSignal): Promise<Snapshot>;
    confirm(scope: Scope, signal: AbortSignal): Promise<void>;
    private update;
    fill(ref: string, value: string, scope: Scope, signal: AbortSignal): Promise<void>;
    select(ref: string, value: string, scope: Scope, signal: AbortSignal): Promise<void>;
    wait(l: Locator, scope: Scope, signal: AbortSignal): Promise<void>;
    cancel(): Promise<boolean>;
}
