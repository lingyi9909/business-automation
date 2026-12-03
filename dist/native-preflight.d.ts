/** T15：只允许已批准原生程序的版本和帮助探测。页面动作尚无实际版本证据，默认关闭。 */
export type NativeProbeOperation = 'version' | 'help';
export type NativeOperationStatus = 'PROBE_ALLOWED' | 'CAPABILITY_UNVERIFIED' | 'DENIED';
export declare function classifyNativeOperation(value: unknown): NativeOperationStatus;
export type ProbeEvidence = Readonly<{
    operation: NativeProbeOperation;
    exitCode: 0;
    durationMs: number;
    localStdout: string;
}>;
export declare function createNativePreflight(approved: unknown): Readonly<{
    run: (operation: unknown) => Promise<ProbeEvidence>;
}>;
export declare function collectNativeHelp(approved: unknown): Promise<{
    status: "PROBED";
    attempts: number;
    evidence: Readonly<{
        operation: NativeProbeOperation;
        exitCode: 0;
        durationMs: number;
        localStdout: string;
    }>[];
    error: null;
    durationMs: number;
    pageOperations: number;
    executeAuthorized: false;
} | {
    status: "FAILED";
    attempts: number;
    evidence: Readonly<{
        operation: NativeProbeOperation;
        exitCode: 0;
        durationMs: number;
        localStdout: string;
    }>[];
    error: {
        code: string;
        cleanupUnconfirmed: boolean;
    };
    durationMs: number;
    pageOperations: number;
    executeAuthorized: false;
}>;
