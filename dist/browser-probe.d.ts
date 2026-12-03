export declare function probeAgentBrowser(executable: string, option: '--version' | '--help', timeoutMs?: number): Promise<{
    exitCode: number;
    stdout: string;
}>;
