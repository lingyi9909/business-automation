export type ProbeOption = '--version' | '--help';
export type ProbeApproval = {
    path: string;
    sha256: string;
};
export declare function createApprovedProbe(approved: readonly ProbeApproval[]): (executable: string, option: ProbeOption, timeoutMs?: number) => Promise<{
    exitCode: number;
    stdout: string;
}>;
export declare const probeAgentBrowser: (executable: string, option: ProbeOption, timeoutMs?: number) => Promise<{
    exitCode: number;
    stdout: string;
}>;
