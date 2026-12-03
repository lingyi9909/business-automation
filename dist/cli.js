import { readFileSync } from 'node:fs';
import { execute, validateConfig, loadReleasedConfig } from './runner.js';
import { MockBrowser } from './mock.js';
const args = process.argv.slice(2);
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
try {
    if (args[0] === 'validate-config' && args.length === 2) {
        validateConfig(read(args[1]));
        console.log(JSON.stringify({ valid: true, releaseVerified: false }));
    }
    else if (args[0] === 'demo' && args.length === 1) {
        const c = read('examples/pilot-business/config.json'), t = read('examples/pilot-business/task.json');
        const browser = new MockBrowser(read('examples/pilot-business/mock-page.json'));
        const r = await execute(c, t, browser);
        console.log(JSON.stringify({ ...r, adapter: 'mock' }, null, 2));
        if (r.executionStatus !== 'SUCCESS')
            process.exitCode = 1;
    }
    else if (args[0] === 'verify-release' && args.length === 3) {
        loadReleasedConfig(args[1], args[2]);
        console.log(JSON.stringify({ valid: true, digestVerified: true, trustDirectoryVerified: false }));
    }
    else {
        console.error('Usage: validate-config <json> | verify-release <json> <trusted-release.json> | demo');
        process.exitCode = 2;
    }
}
catch {
    console.error(JSON.stringify({ valid: false, error: 'INVALID_CONFIG_OR_INPUT' }));
    process.exitCode = 1;
}
