/** 仅合成页候选契约，不实现 mock BrowserAdapter 的原子快照接口。 */
export type FixturePage = 'form' | 'other' | 'duplicate';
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
};
/** 同一个模块创建测试服务，外部不能传入任意端口/URL、会话、命令或业务数据。 */
export declare function createFixtureServer(): import("http").Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse>;
export declare function runFixture(rawApproval: unknown, page?: unknown, options?: FixtureOptions): Promise<{
    mode: string;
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
    durationMs: number;
    metrics: Readonly<{
        cliElapsedMs: number;
        digestElapsedMs: number;
        processElapsedMs: number;
        commands: number;
        snapshots: number;
        writeAttempts: number;
        writeAcknowledged: number;
        readbacks: number;
        readbackPasses: number;
        digestChecks: number;
        errors: number;
        retries: 0;
    }> | null;
}>;
