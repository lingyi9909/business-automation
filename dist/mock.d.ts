import type { BrowserAdapter, Locator, Match } from './runner.js';
export type Element = {
    role: Locator['role'];
    name: string;
    value?: string;
};
export declare class MockBrowser implements BrowserAdapter {
    elements: Element[];
    failAfter?: number | undefined;
    calls: {
        action: string;
        ref?: string;
    }[];
    constructor(elements: Element[], failAfter?: number | undefined);
    find(l: Locator): Promise<Match[]>;
    private update;
    fill(ref: string, value: string): Promise<void>;
    select(ref: string, value: string): Promise<void>;
    wait(l: Locator): Promise<void>;
}
