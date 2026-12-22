import { Config } from './types.js';
export declare function inspectReleaseDigest(configPath: string, releasePath: string): Config;
export declare function createReleaseVerifier(policy: Readonly<{
    root: string;
    publicKeyPem: string;
}>): Readonly<{
    verify(businessType: string, version: string): Readonly<{
        config: Config;
        contentDigest: string;
        configDigest: string;
        signatureVerified: true;
    }>;
}>;
