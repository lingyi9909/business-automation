/** 仅合成页候选契约，不实现 mock BrowserAdapter 的原子快照接口。 */
export type FixturePage = 'form' | 'other' | 'duplicate' | 'form10' | 'form20' | 'form30' | 'complex-menu';
type FixtureStrategy = 'baseline' | 'batch' | 'batch-probe' | 'compact-probe';
export type FixtureProgress = {
    phase: string;
    command: string | null;
    commandIndex: number;
    elapsedMs: number;
    target: string | null;
    expectedState?: string | null;
    actualState?: string | null;
    stateTarget?: string | null;
    stateElapsedMs?: number | null;
    commandDurationMs?: number | null;
    timeoutSource?: string | null;
};
export type OperatorApproval = {
    path: string;
    sha256: string;
    versionOutput: string;
    fixtureOnly: true;
};
export type FixtureOptions = {
    operationTimeoutMs?: number;
    stageTimeoutMs?: number;
    signal?: AbortSignal;
    page?: FixturePage;
    strategy?: FixtureStrategy;
    warmRuns?: number;
    progress?: (event: FixtureProgress) => void;
};
/** 同一个模块创建测试服务，外部不能传入任意端口/URL、会话、命令或业务数据。 */
export declare function createFixtureServer(): import("http").Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse>;
export declare function runFixture(rawApproval: unknown, page?: unknown, options?: FixtureOptions): Promise<{
    mode: string;
    strategy: FixtureStrategy;
    samples: {
        durationMs: number;
        metrics: Record<string, number>;
    }[];
    status: string;
    checkpoint: string;
    businessStatus: string;
    executeAuthorized: boolean;
    atomicityVerified: boolean;
    fieldConsistency: string;
    configDigest: string | undefined;
    error: string | null;
    session: string | undefined;
    sessionCloseAcknowledged: boolean;
    cleanupStatus: string;
    modelCallsFromProgram: number;
    externalModelCalls: string;
    diagnostic: FixtureProgress;
    durationMs: number;
    metrics: Readonly<{
        cliElapsedMs: number;
        digestElapsedMs: number;
        processElapsedMs: number;
        commands: number;
        batchCalls: number;
        batchCommands: number;
        snapshots: number;
        writeAttempts: number;
        writeAcknowledged: number;
        readbacks: number;
        readbackPasses: number;
        digestChecks: number;
        errors: number;
        retries: 0;
    }> | null;
    complexEvidence: {
        completedStages: string[];
        stateObservations: {
            phase: string;
            target: string;
            expected: string;
            actual: string;
            elapsedMs: number;
        }[];
    } | null;
}>;
export {};
