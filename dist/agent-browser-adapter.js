import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { types } from 'node:util';
import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { realpathSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { basename, isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { readLimited, validateConfig, validateTask, configDigest, parameterField } from './config.js';
import { RunnerError, fail } from './types.js';
const cleanObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x) && !types.isProxy(x) && (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null);
const err = (code) => fail(code, code);
const MAX_OUTPUT = 256 * 1024;
function bounded(n, d, max) {
    if (n === undefined)
        return d;
    if (!Number.isInteger(n) || n < 1 || n > max)
        return err('PARAMETER_INVALID');
    return n;
}
function approval(raw) {
    // 仅固定合成页：兼容旧诊断入口，也接受已确认的本机工具；绝非正式执行授权。
    if (!cleanObject(raw))
        return err('LOCAL_APPROVAL_REQUIRED');
    const desc = Object.getOwnPropertyDescriptors(raw);
    if (Reflect.ownKeys(desc).some(k => typeof k !== 'string') || Object.values(desc).some(d => !Object.hasOwn(d, 'value')))
        return err('LOCAL_APPROVAL_REQUIRED');
    if (Object.keys(raw).sort().join(',') === 'fixtureOnly,path' && raw.fixtureOnly === true && typeof raw.path === 'string' && isAbsolute(raw.path) && raw.path.length <= 4096 && !/[\u0000-\u001f\u007f]/.test(raw.path))
        return Object.freeze({ path: raw.path, fixtureOnly: true });
    if (Object.keys(raw).sort().join(',') !== 'fixtureOnly,path,sha256,versionOutput' ||
        raw.fixtureOnly !== true || typeof raw.path !== 'string' || !isAbsolute(raw.path) || raw.path.length > 4096 || /[\u0000-\u001f\u007f]/.test(raw.path) ||
        typeof raw.sha256 !== 'string' || !(/^[0-9a-f]{64}$/).test(raw.sha256) || typeof raw.versionOutput !== 'string' || !raw.versionOutput.trim() || raw.versionOutput.length > 200 || /[\u0000-\u001f\u007f]/.test(raw.versionOutput))
        return err('LOCAL_APPROVAL_REQUIRED');
    return Object.freeze({ path: raw.path, sha256: raw.sha256, versionOutput: raw.versionOutput, fixtureOnly: true });
}
function verifyExecutable(a) {
    const p = realpathSync(a.path);
    if (p !== a.path || basename(p).toLowerCase() !== (process.platform === 'win32' ? 'agent-browser.exe' : 'agent-browser'))
        err('NATIVE_EXECUTABLE_DENIED');
    if ('sha256' in a && createHash('sha256').update(readLimited(p, 128 * 1024 * 1024)).digest('hex') !== a.sha256)
        err('NATIVE_DIGEST_MISMATCH');
}
function refToken(v) {
    if (typeof v !== 'string' || !/^@e[1-9][0-9]{0,8}$/.test(v))
        return err('STALE_REFERENCE');
    return v;
}
function literal(v) {
    // 当前只支持已声明的合成参数；不猜测前导 '-' 或空值的 CLI 选项解析语义。
    if (typeof v !== 'string' || !v.length || v.length > 256 || v.startsWith('-') || /[\u0000-\u001f\u007f]/.test(v))
        return err('UNSUPPORTED_LITERAL');
    return v;
}
function decode(stdout) {
    let value;
    try {
        value = JSON.parse(stdout);
    }
    catch {
        return err('CLI_OUTPUT_UNSUPPORTED');
    }
    if (!cleanObject(value) || typeof value.success !== 'boolean')
        return err('CLI_OUTPUT_UNSUPPORTED');
    if (!value.success)
        return err('CLI_REJECTED');
    if (!cleanObject(value.data))
        return err('CLI_OUTPUT_UNSUPPORTED');
    return value.data;
}
function refs(data) {
    if (typeof data.snapshot !== 'string' || !cleanObject(data.refs) || Object.keys(data.refs).length > 1000)
        return err('CLI_OUTPUT_UNSUPPORTED');
    const out = Object.create(null);
    for (const [k, v] of Object.entries(data.refs)) {
        refToken('@' + k);
        if (!cleanObject(v) || typeof v.role !== 'string' || typeof v.name !== 'string' || v.role.length > 80 || v.name.length > 4096)
            return err('CLI_OUTPUT_UNSUPPORTED');
        out['@' + k] = Object.freeze({ role: v.role, name: v.name });
    }
    return Object.freeze(out);
}
function resolveUnique(map, l) {
    const m = Object.keys(map).filter(k => map[k].role === l.role && map[k].name === l.name);
    if (m.length !== 1)
        return err(m.length ? 'LOCATOR_AMBIGUOUS' : 'LOCATOR_NOT_FOUND');
    return m[0];
}
// 仅传递操作系统/Chrome 发现所需的最小环境，不继承 AGENT_BROWSER_*、代理、模型或 Node 注入变量。
function childEnv() {
    const out = {};
    const names = new Set(['path', 'systemroot', 'windir', 'systemdrive', 'programfiles', 'programfiles(x86)', 'programw6432', 'localappdata', 'appdata', 'userprofile', 'home', 'tmp', 'temp', 'tmpdir', 'lang', 'lc_all', 'display', 'xauthority']);
    for (const [k, v] of Object.entries(process.env))
        if (names.has(k.toLowerCase()) && v !== undefined)
            out[k] = v;
    return out;
}
/** 只支持专用、无凭证、与业务网络隔离的测试账户；不允许使用已有会话。 */
class AgentBrowserAdapter {
    #approval;
    #url;
    #dir;
    #configPath;
    #session = 'ba-fixture-' + randomUUID();
    #deadline;
    #timeout;
    #signal;
    #stopped = false;
    #running = false;
    #opened = false;
    #closed = false;
    #versionChecked = false;
    #metrics = { commands: 0, snapshots: 0, cliElapsedMs: 0, writeAttempts: 0, writeAcknowledged: 0, readbacks: 0, readbackPasses: 0, digestChecks: 0, digestElapsedMs: 0, processElapsedMs: 0, errors: 0, retries: 0 };
    constructor(raw, port, page, options = {}) {
        this.#approval = approval(raw);
        if (!Number.isInteger(port) || port < 1 || port > 65535 || !['form', 'other', 'duplicate'].includes(page))
            err('PARAMETER_INVALID');
        this.#url = `http://127.0.0.1:${port}/${page}.html`;
        this.#timeout = bounded(options.operationTimeoutMs, 15000, 60000);
        this.#deadline = performance.now() + bounded(options.stageTimeoutMs, 180000, 600000);
        this.#signal = options.signal;
        this.#dir = mkdtempSync(join(tmpdir(), 'ba-native-fixture-'));
        this.#configPath = join(this.#dir, 'agent-browser.json');
        try {
            writeFileSync(this.#configPath, '{}', { flag: 'wx', mode: 0o600 });
        }
        catch (e) {
            rmSync(this.#dir, { recursive: true, force: true });
            throw e;
        }
    }
    get session() { return this.#session; }
    get metrics() { return Object.freeze({ ...this.#metrics, cliElapsedMs: Math.round(this.#metrics.cliElapsedMs), digestElapsedMs: Math.round(this.#metrics.digestElapsedMs), processElapsedMs: Math.round(this.#metrics.processElapsedMs) }); }
    recordFailure() { this.#metrics.errors++; }
    get closeAcknowledged() { return this.#closed; }
    get sessionMayExist() { return this.#opened; }
    #check(end = this.#deadline) {
        if (this.#signal?.aborted)
            err('CANCELLED');
        if (performance.now() >= this.#deadline)
            err('STAGE_TIMEOUT');
        if (performance.now() >= end)
            err('ACTION_TIMEOUT');
        if (this.#stopped)
            err('ADAPTER_STOPPED');
    }
    // 私有映射：没有传入任意 argv 的公开入口；不执行 eval、click、submit、batch 或外部 URL。
    #args(c) {
        if (c.kind === 'version')
            return ['--config', this.#configPath, '--version'];
        const prefix = ['--config', this.#configPath, '--session', this.#session, '--allowed-domains', '127.0.0.1', '--json'];
        switch (c.kind) {
            case 'open': return [...prefix, 'open', this.#url];
            case 'snapshot': return [...prefix, 'snapshot'];
            case 'url': return [...prefix, 'get', 'url'];
            case 'value': return [...prefix, 'get', 'value', refToken(c.ref)];
            case 'fill':
            case 'select': return [...prefix, c.kind, refToken(c.ref), literal(c.value)];
            case 'close': return [...prefix, 'close'];
            default: return err('NATIVE_OPERATION_DENIED');
        }
    }
    async #command(c) {
        this.#check();
        if (this.#running)
            return err('ADAPTER_BUSY');
        this.#running = true;
        const start = performance.now(), end = start + this.#timeout;
        try {
            const args = this.#args(c);
            // 普通合成测试只核对原生文件路径；旧诊断模式保留原摘要门禁。
            if ('sha256' in this.#approval) {
                const digestStart = performance.now();
                this.#metrics.digestChecks++;
                try {
                    verifyExecutable(this.#approval);
                }
                finally {
                    this.#metrics.digestElapsedMs += performance.now() - digestStart;
                }
            }
            else
                verifyExecutable(this.#approval);
            this.#check(end);
            this.#metrics.commands++;
            if (c.kind === 'snapshot')
                this.#metrics.snapshots++;
            if (c.kind === 'open')
                this.#opened = true; // 即使启动失败，daemon 是否出现仍未知。
            if (c.kind === 'fill' || c.kind === 'select')
                this.#metrics.writeAttempts++;
            const processStart = performance.now();
            const output = await new Promise((resolve, reject) => {
                const child = spawn(this.#approval.path, args, { shell: false, windowsHide: true, windowsVerbatimArguments: false, cwd: this.#dir, env: childEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
                const chunks = [];
                let size = 0, reason, settled = false, grace;
                const finish = (code) => { if (settled)
                    return; settled = true; clearTimeout(timer); if (grace)
                    clearTimeout(grace); this.#signal?.removeEventListener('abort', abort); if (code)
                    reject(new RunnerError(code, code));
                else
                    resolve(Buffer.concat(chunks).toString('utf8')); };
                const stop = (code) => { if (settled || reason)
                    return; reason = code; try {
                    child.kill('SIGKILL');
                }
                catch { } child.stdout.destroy(); child.stderr.destroy(); grace = setTimeout(() => { child.unref(); finish(code); }, 1000); };
                const abort = () => stop('CANCELLED');
                // 根据实际限制本次调用的截止时间分类，避免定时器毫秒舍入导致阶段超时误标。
                const timer = setTimeout(() => stop(this.#deadline <= end || performance.now() >= this.#deadline ? 'STAGE_TIMEOUT' : 'ACTION_TIMEOUT'), Math.max(1, Math.ceil(Math.min(end, this.#deadline) - performance.now())));
                this.#signal?.addEventListener('abort', abort, { once: true });
                if (this.#signal?.aborted)
                    abort();
                child.stdout.on('data', (b) => { if (reason)
                    return; size += b.length; if (size > MAX_OUTPUT)
                    stop('CLI_OUTPUT_LIMIT');
                else
                    chunks.push(b); });
                child.stderr.on('data', (b) => { if (reason)
                    return; size += b.length; if (size > MAX_OUTPUT)
                    stop('CLI_OUTPUT_LIMIT'); });
                child.on('error', () => stop('CLI_START_FAILED'));
                child.on('close', code => finish(reason ?? (code === 0 ? undefined : 'CLI_EXIT_FAILED')));
            }).finally(() => { this.#metrics.processElapsedMs += performance.now() - processStart; });
            this.#check(end);
            return output;
        }
        catch (e) {
            this.#stopped = true;
            throw e;
        }
        finally {
            this.#running = false;
            this.#metrics.cliElapsedMs += performance.now() - start;
        }
    }
    async #data(c) { try {
        return decode(await this.#command(c));
    }
    catch (e) {
        this.#stopped = true;
        throw e;
    } }
    async #guardUrl() { const data = await this.#data({ kind: 'url' }); if (data.url !== this.#url)
        err('PAGE_MISMATCH'); }
    async start() {
        if (this.#versionChecked || this.#opened)
            err('ADAPTER_STOPPED');
        if ('versionOutput' in this.#approval) {
            const version = await this.#command({ kind: 'version' });
            if (version.trim() !== this.#approval.versionOutput) {
                this.#stopped = true;
                err('CLI_VERSION_MISMATCH');
            }
        }
        this.#versionChecked = true;
        await this.#data({ kind: 'open' });
        await this.#guardUrl();
    }
    async #capture(locators) {
        if (!this.#versionChecked || !this.#opened || this.#closed)
            err('ADAPTER_STOPPED');
        await this.#guardUrl();
        const map = refs(await this.#data({ kind: 'snapshot' }));
        await this.#guardUrl();
        const result = Object.create(null), seen = new Set();
        for (const [k, l] of Object.entries(locators)) {
            const ref = resolveUnique(map, l);
            if (seen.has(ref))
                err('LOCATOR_AMBIGUOUS');
            seen.add(ref);
            result[k] = ref;
        }
        return Object.freeze(result);
    }
    /** 独立合成验收：前后 URL + 唯一快照；不声称原子性，也不接受业务 URL、任意命令或外部任务。 */
    async verifyForm(rawConfig, rawData) {
        try {
            const c = validateConfig(rawConfig);
            // 固定合成页的安全范围。可选字段本轮明确排除在验证范围；页面无持久化。
            const allowed = { 'heading': '合成业务表单', 'marker': '测试区域 A', 'code': '业务编号', 'name': '业务名称', 'category': '业务类型' };
            if (c.businessType !== 'synthetic-fixture' || Object.keys(c.locators).length !== 5 || Object.keys(c.fields).sort().join(',') !== 'category,code,name' || c.pageFeatures.length !== 2 || !c.pageFeatures.includes('heading') || !c.pageFeatures.includes('marker'))
                err('FIXTURE_CONFIG_ONLY');
            for (const [k, v] of Object.entries(c.locators))
                if (allowed[k] !== v.name || v.role !== (k === 'heading' || k === 'marker' ? 'heading' : k === 'category' ? 'combobox' : 'textbox'))
                    err('FIXTURE_CONFIG_ONLY');
            for (const [k, f] of Object.entries(c.fields))
                if (f.target !== k || !f.required || f.derivedFrom !== undefined)
                    err('FIXTURE_CONFIG_ONLY');
            const task = validateTask({ taskId: 'fixture', browserSession: 'business-fixture', businessType: c.businessType, configVersion: c.version, configDigest: configDigest(c), environment: 'test', stage: 'prepare-create', businessData: rawData }, c);
            for (const s of c.steps)
                if (s.action !== 'fill' && s.action !== 'select')
                    err('NATIVE_OPERATION_DENIED');
            for (const v of Object.values(task.businessData))
                literal(v);
            if (!['enterprise', 'individual'].includes(task.businessData.category))
                err('UNSUPPORTED_LITERAL');
            // 第一次统一预检所有字段；后续每次写前重新获取引用，绝不复用旧引用。
            for (const s of c.steps) {
                if (s.action !== 'fill' && s.action !== 'select')
                    return err('NATIVE_OPERATION_DENIED');
                const current = await this.#capture(c.locators);
                await this.#guardUrl();
                await this.#data({ kind: s.action, ref: current[s.target], value: task.businessData[parameterField(s.value)] });
                this.#metrics.writeAcknowledged++;
                await this.#guardUrl();
            }
            // R18：两轮完整回读各自与原始输入严格比较，并检查快照引用。
            // 只能发现持续变化，不能证明字段在同一时刻一致；禁止据此授权真实业务。
            const before = await this.#capture(c.locators);
            let current = before;
            for (let pass = 0; pass < 2; pass++) {
                for (const [field, value] of Object.entries(task.businessData)) {
                    await this.#guardUrl();
                    const actual = await this.#data({ kind: 'value', ref: current[c.fields[field].target] });
                    if (typeof actual.value !== 'string')
                        err('CLI_OUTPUT_UNSUPPORTED');
                    if (actual.value !== value)
                        err('VALIDATION_FAILED');
                    this.#metrics.readbacks++;
                }
                const after = await this.#capture(c.locators);
                if (Object.keys(before).some(k => before[k] !== after[k]))
                    err('STALE_REFERENCE');
                current = after;
                this.#metrics.readbackPasses++;
            }
            this.#check();
            return { verified: true, configDigest: task.configDigest };
        }
        catch (e) {
            this.#stopped = true;
            throw e;
        }
    }
    async closeAfterSuccess() { await this.#data({ kind: 'close' }); this.#check(); this.#closed = true; this.#stopped = true; }
    // 失败时不再发浏览器指令；终止 CLI 不代表 daemon 停止。专用会话需人工隔离清理。
    dispose() { this.#stopped = true; try {
        rmSync(this.#dir, { recursive: true, force: true });
    }
    catch { /* 本地临时文件由操作员清理 */ } }
}
/** 同一个模块创建测试服务，外部不能传入任意端口/URL、会话、命令或业务数据。 */
export function createFixtureServer() {
    const pages = ['/form.html', '/other.html', '/duplicate.html'];
    const routes = new Map(pages.map(path => [path, readFileSync(new URL('../examples/native-fixture' + path, import.meta.url))]));
    const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; script-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'", 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    return createServer((req, res) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            res.writeHead(405, { 'Allow': 'GET, HEAD' }).end();
            return;
        }
        const content = routes.get(req.url ?? '');
        if (!content) {
            res.writeHead(404).end();
            return;
        }
        res.writeHead(200, headers).end(req.method === 'HEAD' ? undefined : content);
    });
}
const sample = Object.freeze({ code: 'TEST001', name: '合成 中文 "A&B" 100% (测试)', category: 'enterprise' });
export async function runFixture(rawApproval, page = 'form', options = {}) {
    const start = performance.now();
    let adapter, server, verified = false, digest, error = null;
    try {
        if (page !== 'form' && page !== 'other' && page !== 'duplicate')
            return err('FIXTURE_CONFIG_ONLY');
        const approved = approval(rawApproval);
        const config = JSON.parse(readFileSync(new URL('../examples/native-fixture/config.json', import.meta.url), 'utf8'));
        server = createFixtureServer();
        const local = server;
        await new Promise((resolve, reject) => { local.once('error', reject); local.listen(0, '127.0.0.1', resolve); });
        const addr = local.address();
        if (!addr || typeof addr === 'string' || addr.address !== '127.0.0.1')
            return err('FIXTURE_SERVER_FAILED');
        adapter = new AgentBrowserAdapter(approved, addr.port, page, options);
        await adapter.start();
        const r = await adapter.verifyForm(config, sample);
        digest = r.configDigest;
        await adapter.closeAfterSuccess();
        verified = true;
    }
    catch (e) {
        adapter?.recordFailure();
        error = e instanceof RunnerError ? e.code : 'FIXTURE_RUN_FAILED';
    }
    finally {
        adapter?.dispose();
        if (server?.listening) {
            const local = server;
            await new Promise(resolve => { local.close(() => resolve()); local.closeAllConnections(); });
        }
    }
    return { mode: 'native-fixture-candidate', status: verified ? 'FIXTURE_VERIFIED' : 'FAILED', checkpoint: 'NONE', businessStatus: 'NOT_CONFIRMED', executeAuthorized: false, atomicityVerified: false, fieldConsistency: verified ? 'REPEATED_READBACK_ONLY' : 'NOT_VERIFIED', configDigest: digest, error, session: adapter?.session, sessionCloseAcknowledged: adapter?.closeAcknowledged ?? false, cleanupStatus: adapter?.sessionMayExist ? 'UNCONFIRMED' : 'NOT_NEEDED', modelCallsFromProgram: 0, externalModelCalls: 'NOT_OBSERVED', durationMs: Math.round(performance.now() - start), metrics: adapter?.metrics ?? null };
}
