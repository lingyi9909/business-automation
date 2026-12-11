import { executeMock, validateConfig, taskContext, validateTask, inspectReleaseDigest } from './runner.js';
import { readJson } from './config.js';
import { MockBrowser } from './mock.js';
const args = process.argv.slice(2);
try {
    if (args[0] === 'validate-config' && args.length === 2) {
        validateConfig(readJson(args[1]));
        console.log(JSON.stringify({ valid: true, releaseVerified: false }));
    }
    else if (args[0] === 'demo' && args.length === 1) {
        const c = validateConfig(readJson('examples/pilot-business/config.json'));
        const t = validateTask(readJson('examples/pilot-business/task.json'), c);
        const b = new MockBrowser(readJson('examples/pilot-business/mock-page.json'), taskContext(t));
        const r = await executeMock(c, t, b);
        console.log(JSON.stringify(r, null, 2));
        if (r.executionStatus !== 'SUCCESS')
            process.exitCode = 1;
    }
    else if (args[0] === 'inspect-release-digest' && args.length === 3) {
        inspectReleaseDigest(args[1], args[2]);
        console.log(JSON.stringify({ digestMatches: true, releaseVerified: false, executionAuthorized: false }));
    }
    else if (['execute', 'resume', 'verify-release'].includes(args[0])) {
        console.error(JSON.stringify({ error: 'EXECUTE_MODE_DISABLED', executionAuthorized: false }));
        process.exitCode = 2;
    }
    else {
        console.error('Usage: validate-config <json> | inspect-release-digest <json> <release.json> | demo');
        process.exitCode = 2;
    }
}
catch {
    console.error(JSON.stringify({ valid: false, error: 'INVALID_CONFIG_OR_INPUT' }));
    process.exitCode = 1;
}
