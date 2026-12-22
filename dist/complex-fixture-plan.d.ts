export type ComplexPage = 'complex-menu' | 'complex-form';
export type ComplexLocator = {
    role: string;
    name: string;
} | {
    selector: string;
};
export type ComplexAction = {
    kind: 'fill' | 'select';
    target: string;
    parameter: string;
} | {
    kind: 'click' | 'check' | 'uncheck';
    target: string;
    parameter?: string;
};
export type ComplexRead = {
    kind: 'value' | 'checked';
    target: string;
    parameter: string;
};
export type StateCondition = {
    target: string;
    expected: 'visible' | 'hidden' | 'page';
    timeoutMs: number;
};
export type ComplexStage = {
    id: string;
    page: ComplexPage;
    dependsOn: string[];
    features: string[];
    locators: Record<string, ComplexLocator>;
    mode: 'single' | 'batch' | 'verify';
    timeoutMs: number;
    actions: ComplexAction[];
    reads: ComplexRead[];
    waitState?: StateCondition;
    afterState?: StateCondition;
    nextPage?: ComplexPage;
};
export type ComplexPlan = {
    schemaVersion: 1;
    fixtureOnly: true;
    data: Record<string, string | boolean>;
    stages: ComplexStage[];
};
export declare function fixtureSelector(v: unknown): string;
export declare function validateComplexPlan(raw: string): Readonly<ComplexPlan>;
