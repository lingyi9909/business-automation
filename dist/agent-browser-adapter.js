import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { types } from 'node:util';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { createHash, randomUUID } from 'node:crypto';
import { realpathSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { basename, isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { readLimited, validateConfig, validateTask, configDigest, parameterField } from './config.js';
import { RunnerError, fail } from './types.js';
import { validateComplexPlan, fixtureSelector } from './complex-fixture-plan.js';
const fixturePages = ['form', 'other', 'duplicate', 'form10', 'form20', 'form30', 'complex-menu'];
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
    #complex;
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
    #phase = "startup";
    #lastCommand = null;
    #lastTarget = null;
    #phaseDeadline = Infinity;
    #stateDeadline = Infinity;
    #stateTarget = null;
    #expectedState = null;
    #actualState = null;
    #stateStarted = null;
    #commandStarted = null;
    #commandDuration = null;
    #timeoutSource = null;
    #completedComplexStages = [];
    #observedStates = [];
    #started = performance.now();
    #progress;
    #metrics = { commands: 0, batchCalls: 0, batchCommands: 0, snapshots: 0, cliElapsedMs: 0, writeAttempts: 0, writeAcknowledged: 0, readbacks: 0, readbackPasses: 0, digestChecks: 0, digestElapsedMs: 0, processElapsedMs: 0, errors: 0, retries: 0 };
    constructor(raw, port, page, options = {}) {
        this.#approval = approval(raw);
        if (!Number.isInteger(port) || port < 1 || port > 65535 || !fixturePages.includes(page))
            err('PARAMETER_INVALID');
        this.#url = `http://127.0.0.1:${port}/${page}.html`;
        this.#complex = page === 'complex-menu';
        this.#timeout = bounded(options.operationTimeoutMs, 15000, 60000);
        this.#deadline = performance.now() + bounded(options.stageTimeoutMs, 180000, 600000);
        this.#signal = options.signal;
        this.#progress = options.progress;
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
    get diagnostic() { return { phase: this.#phase, command: this.#lastCommand, commandIndex: this.#metrics.commands, target: this.#lastTarget, elapsedMs: Math.round(performance.now() - this.#started), ...(this.#complex ? { stateTarget: this.#stateTarget, expectedState: this.#expectedState, actualState: this.#actualState, stateElapsedMs: this.#stateStarted === null ? null : Math.round(performance.now() - this.#stateStarted), commandDurationMs: this.#commandStarted === null ? this.#commandDuration : Math.round(performance.now() - this.#commandStarted), timeoutSource: this.#timeoutSource } : {}) }; }
    #notify() { this.#progress?.(this.diagnostic); }
    #setPhase(phase) { this.#phase = phase; this.#lastCommand = null; this.#lastTarget = null; this.#commandDuration = null; this.#stateTarget = null; this.#expectedState = null; this.#actualState = null; this.#stateStarted = null; this.#notify(); }
    get complexEvidence() { return this.#complex ? { completedStages: [...this.#completedComplexStages], stateObservations: this.#observedStates.map(x => ({ ...x })) } : null; }
    get metrics() { return Object.freeze({ ...this.#metrics, cliElapsedMs: Math.round(this.#metrics.cliElapsedMs), digestElapsedMs: Math.round(this.#metrics.digestElapsedMs), processElapsedMs: Math.round(this.#metrics.processElapsedMs) }); }
    recordFailure() { this.#metrics.errors++; }
    get closeAcknowledged() { return this.#closed; }
    get sessionMayExist() { return this.#opened; }
    #check(end = this.#deadline) {
        if (this.#signal?.aborted)
            err('CANCELLED');
        const stageEnd = Math.min(this.#deadline, this.#phaseDeadline);
        const limit = Math.min(stageEnd, this.#stateDeadline, end);
        if (performance.now() >= limit) {
            const code = this.#timeoutCode(end);
            err(code);
        }
        if (this.#stopped)
            err('ADAPTER_STOPPED');
    }
    #timeoutCode(end) {
        const stageEnd = Math.min(this.#deadline, this.#phaseDeadline);
        if (stageEnd <= end && stageEnd <= this.#stateDeadline) {
            this.#timeoutSource = this.#deadline <= this.#phaseDeadline ? 'FIXTURE' : 'STAGE';
            return 'STAGE_TIMEOUT';
        }
        if (this.#stateDeadline <= end) {
            this.#timeoutSource = 'STATE';
            return 'STATE_TIMEOUT';
        }
        this.#timeoutSource = 'COMMAND';
        return 'ACTION_TIMEOUT';
    }
    // 合成复杂页仅允许预设的非提交型操作。旧静态模式不开放点击/勾选/等待。
    #target(v) { return this.#complex && v.startsWith('#') ? fixtureSelector(v) : refToken(v); }
    // 私有结构化映射：没有任意 argv、eval、脚本或业务 URL 的入口。
    #args(c) {
        if (c.kind === 'version')
            return ['--config', this.#configPath, '--version'];
        const prefix = ['--config', this.#configPath, '--session', this.#session, '--allowed-domains', '127.0.0.1', '--json'];
        switch (c.kind) {
            case 'open': return [...prefix, 'open', this.#url];
            case 'snapshot': return [...prefix, 'snapshot'];
            case 'compact': return [...prefix, 'snapshot', '-c'];
            case 'url': return [...prefix, 'get', 'url'];
            case 'value': return [...prefix, 'get', 'value', this.#target(c.ref)];
            case 'fill':
            case 'select': return [...prefix, c.kind, this.#target(c.ref), literal(c.value)];
            case 'click':
            case 'check':
            case 'uncheck':
                if (!this.#complex)
                    return err('NATIVE_OPERATION_DENIED');
                return [...prefix, c.kind, refToken(c.ref)];
            case 'checked':
                if (!this.#complex)
                    return err('NATIVE_OPERATION_DENIED');
                return [...prefix, 'is', 'checked', refToken(c.ref)];
            case 'count':
                if (!this.#complex)
                    return err('NATIVE_OPERATION_DENIED');
                return [...prefix, 'get', 'count', fixtureSelector(c.ref)];
            case 'visible':
                if (!this.#complex)
                    return err('NATIVE_OPERATION_DENIED');
                return [...prefix, 'is', 'visible', fixtureSelector(c.ref)];
            case 'popover-open-count':
            case 'popover-closed-count':
                if (!this.#complex || c.ref !== '#fixture-popup')
                    return err('NATIVE_OPERATION_DENIED');
                return [...prefix, 'get', 'count', c.kind === 'popover-open-count' ? '#fixture-popup:popover-open' : '#fixture-popup:not(:popover-open)'];
            case 'close': return [...prefix, 'close'];
            default: return err('NATIVE_OPERATION_DENIED');
        }
    }
    async #command(c, batch, expectedFailure = false) {
        this.#check();
        if (this.#running)
            return err('ADAPTER_BUSY');
        this.#running = true;
        const start = performance.now(), end = start + this.#timeout;
        this.#commandStarted = start;
        this.#commandDuration = null;
        try {
            // Batch 只接收内部结构化操作，复用原白名单；JSON stdin 不经过 shell。
            const items = batch?.map(x => { if (!['url', 'snapshot', 'compact', 'value', 'fill', 'select'].includes(x.kind))
                return err('NATIVE_OPERATION_DENIED'); return this.#args(x).slice(7); });
            if (batch && (!items?.length || items.length > 100))
                return err('PARAMETER_INVALID');
            const args = items ? [...this.#args({ kind: 'url' }).slice(0, 7), 'batch', '--bail'] : this.#args(c);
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
            this.#lastCommand = batch ? "batch" : c.kind;
            this.#metrics.commands++;
            this.#notify();
            this.#check(end);
            if (batch) {
                this.#metrics.batchCalls++;
                this.#metrics.batchCommands += batch.length;
            }
            for (const cmd of batch ?? [c]) {
                if (cmd.kind === 'snapshot' || cmd.kind === 'compact')
                    this.#metrics.snapshots++;
                if (cmd.kind === 'open')
                    this.#opened = true;
                if (['fill', 'select', 'click', 'check', 'uncheck'].includes(cmd.kind))
                    this.#metrics.writeAttempts++;
            }
            // batch 中 writeAttempts 是已派发的写意图数，实际执行数在失败时可能未知。
            const processStart = performance.now();
            const output = await new Promise((resolve, reject) => {
                const child = spawn(this.#approval.path, args, { shell: false, windowsHide: true, windowsVerbatimArguments: false, cwd: this.#dir, env: childEnv(), stdio: [items ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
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
                catch { } child.stdout?.destroy(); child.stderr?.destroy(); grace = setTimeout(() => { child.unref(); finish(code); }, 1000); };
                const abort = () => stop('CANCELLED');
                // 根据实际限制本次调用的截止时间分类，避免定时器毫秒舍入导致阶段超时误标。
                const stageEnd = Math.min(this.#deadline, this.#phaseDeadline);
                const timer = setTimeout(() => stop(this.#timeoutCode(end)), Math.max(1, Math.ceil(Math.min(end, stageEnd, this.#stateDeadline) - performance.now())));
                this.#signal?.addEventListener('abort', abort, { once: true });
                if (this.#signal?.aborted)
                    abort();
                child.stdout?.on('data', (b) => { if (reason)
                    return; size += b.length; if (size > MAX_OUTPUT)
                    stop('CLI_OUTPUT_LIMIT');
                else
                    chunks.push(b); });
                child.stderr?.on('data', (b) => { if (reason)
                    return; size += b.length; if (size > MAX_OUTPUT)
                    stop('CLI_OUTPUT_LIMIT'); });
                child.on('error', () => stop('CLI_START_FAILED'));
                child.on('close', code => finish(reason ?? (code === 0 || (expectedFailure && code === 1) ? undefined : 'CLI_EXIT_FAILED')));
                if (items && child.stdin) {
                    child.stdin.on('error', () => stop('CLI_START_FAILED'));
                    child.stdin.end(JSON.stringify(items));
                }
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
            this.#commandDuration = Math.round(performance.now() - start);
            this.#commandStarted = null;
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
    async #batch(commands, expectedFailure = false) {
        try {
            const text = await this.#command({ kind: 'url' }, commands, expectedFailure);
            let rows;
            try {
                rows = JSON.parse(text);
            }
            catch {
                return err('CLI_OUTPUT_UNSUPPORTED');
            }
            if (!Array.isArray(rows) || rows.length !== (expectedFailure ? 2 : commands.length))
                return err(expectedFailure ? 'BATCH_BAIL_UNVERIFIED' : 'CLI_OUTPUT_UNSUPPORTED');
            return rows.map((r, i) => {
                const expected = this.#args(commands[i]).slice(7);
                if (!cleanObject(r) || !Array.isArray(r.command) || JSON.stringify(r.command) !== JSON.stringify(expected))
                    return err('CLI_OUTPUT_UNSUPPORTED');
                if (expectedFailure && i === 1) {
                    if (r.success !== false)
                        return err('BATCH_BAIL_UNVERIFIED');
                    return {};
                }
                if (r.success !== true)
                    return err('CLI_REJECTED');
                if (!cleanObject(r.result))
                    return err('CLI_OUTPUT_UNSUPPORTED');
                return r.result;
            });
        }
        catch (e) {
            this.#stopped = true;
            throw e;
        }
    }
    #assertUrl(data) { if (data.url !== this.#url)
        err('PAGE_MISMATCH'); }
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
        this.#setPhase("open");
        this.#versionChecked = true;
        await this.#data({ kind: 'open' });
        await this.#guardUrl();
    }
    async resetForWarm() { await this.#data({ kind: 'open' }); await this.#guardUrl(); }
    async #capture(locators, batch = false, compact = false) {
        if (!this.#versionChecked || !this.#opened || this.#closed)
            err('ADAPTER_STOPPED');
        let map;
        if (batch) {
            const rows = await this.#batch([{ kind: 'url' }, { kind: compact ? 'compact' : 'snapshot' }, { kind: 'url' }]);
            this.#assertUrl(rows[0]);
            this.#assertUrl(rows[2]);
            map = refs(rows[1]);
        }
        else {
            await this.#guardUrl();
            map = refs(await this.#data({ kind: compact ? 'compact' : 'snapshot' }));
            await this.#guardUrl();
        }
        const result = Object.create(null), seen = new Set();
        for (const [k, l] of Object.entries(locators)) {
            this.#lastTarget = k;
            const ref = resolveUnique(map, l);
            if (seen.has(ref))
                err('LOCATOR_AMBIGUOUS');
            seen.add(ref);
            result[k] = ref;
        }
        this.#lastTarget = null;
        return Object.freeze(result);
    }
    /** 独立合成验收：前后 URL + 唯一快照；不声称原子性，也不接受业务 URL、任意命令或外部任务。 */
    async verifyForm(rawConfig, rawData, strategy, fieldCount) {
        try {
            this.#setPhase("configuration");
            const c = validateConfig(rawConfig);
            // 固定合成页的安全范围。可选字段本轮明确排除在验证范围；页面无持久化。
            // 独立固定定位约束，不能用同一个可编辑配置自证正确性。
            const allowed = { heading: '合成业务表单', marker: '测试区域 A', code: '业务编号', name: '业务名称', category: '业务类型' };
            for (let i = 4; i <= fieldCount; i++)
                allowed[`extra${i}`] = `合成字段 ${i}`;
            const role = (k) => k === 'heading' || k === 'marker' ? 'heading' : k === 'category' || (/^extra\d+$/.test(k) && Number(k.slice(5)) % 5 === 0) ? 'combobox' : 'textbox';
            if (c.businessType !== 'synthetic-fixture' || Object.keys(c.locators).length !== fieldCount + 2 || Object.keys(c.fields).length !== fieldCount || c.pageFeatures.length !== 2 || !c.pageFeatures.includes('heading') || !c.pageFeatures.includes('marker'))
                err('FIXTURE_CONFIG_ONLY');
            for (const [k, v] of Object.entries(c.locators))
                if (!Object.hasOwn(allowed, k) || allowed[k] !== v.name || v.role !== role(k))
                    err('FIXTURE_CONFIG_ONLY');
            for (const [k, f] of Object.entries(c.fields))
                if (!Object.hasOwn(allowed, k) || role(k) === 'heading' || f.target !== k || !f.required || f.derivedFrom !== undefined)
                    err('FIXTURE_CONFIG_ONLY');
            if (c.steps.length !== fieldCount || new Set(c.steps.map(s => s.target)).size !== fieldCount)
                err('FIXTURE_CONFIG_ONLY');
            for (const s of c.steps)
                if ((s.action !== 'fill' && s.action !== 'select') || s.action !== (role(s.target) === 'combobox' ? 'select' : 'fill') || !Object.hasOwn(c.fields, s.target) || parameterField(s.value) !== s.target)
                    err('FIXTURE_CONFIG_ONLY');
            const task = validateTask({ taskId: 'fixture', browserSession: 'business-fixture', businessType: c.businessType, configVersion: c.version, configDigest: configDigest(c), environment: 'test', stage: 'prepare-create', businessData: rawData }, c);
            for (const s of c.steps)
                if (s.action !== 'fill' && s.action !== 'select')
                    err('NATIVE_OPERATION_DENIED');
            for (const v of Object.values(task.businessData))
                literal(v);
            if (!['enterprise', 'individual'].includes(task.businessData.category))
                err('UNSUPPORTED_LITERAL');
            const optimized = strategy === 'batch' || strategy === 'batch-probe';
            if (strategy === 'compact-probe') {
                await this.#capture(c.locators, false, true);
                await this.#capture(c.locators);
            }
            if (optimized) {
                // 仅固定无脚本静态页。批内原生 --bail 只处理 CLI 失败；值/URL 比对在批次边界执行，非原子保证。
                this.#setPhase("initial-snapshot");
                const initial = await this.#capture(c.locators, true);
                if (strategy === 'batch-probe') {
                    // 专用只读预探测：不存在的 ref 失败后必须停止，第三条为无副作用读取。
                    const rows = await this.#batch([{ kind: 'url' }, { kind: 'value', ref: '@e999999999' }, { kind: 'value', ref: initial.code }], true);
                    this.#assertUrl(rows[0]);
                }
                const writes = c.steps.map(s => { if (s.action !== 'fill' && s.action !== 'select')
                    return err('NATIVE_OPERATION_DENIED'); return { kind: s.action, ref: initial[s.target], value: task.businessData[parameterField(s.value)] }; });
                this.#setPhase("write-batch");
                await this.#guardUrl();
                await this.#batch(writes);
                this.#metrics.writeAcknowledged += writes.length;
                await this.#guardUrl();
                this.#setPhase("post-write-snapshot");
                const before = await this.#capture(c.locators, true);
                if (Object.keys(initial).some(k => initial[k] !== before[k]))
                    err('STALE_REFERENCE');
                let current = before;
                for (let pass = 0; pass < 2; pass++) {
                    this.#setPhase(`readback-${pass + 1}`);
                    const fields = Object.entries(task.businessData);
                    const rows = await this.#batch([{ kind: 'url' }, ...fields.map(([field]) => ({ kind: 'value', ref: current[c.fields[field].target] })), { kind: 'url' }]);
                    this.#assertUrl(rows[0]);
                    this.#assertUrl(rows.at(-1));
                    for (let i = 0; i < fields.length; i++) {
                        this.#lastTarget = fields[i][0];
                        if (typeof rows[i + 1].value !== 'string')
                            err('CLI_OUTPUT_UNSUPPORTED');
                        if (rows[i + 1].value !== fields[i][1])
                            err('VALIDATION_FAILED');
                        this.#metrics.readbacks++;
                    }
                    const after = await this.#capture(c.locators, true);
                    if (Object.keys(before).some(k => before[k] !== after[k]))
                        err('STALE_REFERENCE');
                    current = after;
                    this.#metrics.readbackPasses++;
                }
            }
            else {
                // 第一次统一预检所有字段；后续每次写前重新获取引用，绝不复用旧引用。
                for (const [index, s] of c.steps.entries()) {
                    this.#setPhase(`write-${index + 1}`);
                    if (s.action !== 'fill' && s.action !== 'select')
                        return err('NATIVE_OPERATION_DENIED');
                    const current = await this.#capture(c.locators);
                    this.#lastTarget = s.target;
                    await this.#guardUrl();
                    await this.#data({ kind: s.action, ref: current[s.target], value: task.businessData[parameterField(s.value)] });
                    this.#metrics.writeAcknowledged++;
                    await this.#guardUrl();
                }
                // R18：两轮完整回读各自与原始输入严格比较，并检查快照引用。
                // 只能发现持续变化，不能证明字段在同一时刻一致；禁止据此授权真实业务。
                this.#setPhase("post-write-snapshot");
                const before = await this.#capture(c.locators);
                let current = before;
                for (let pass = 0; pass < 2; pass++) {
                    this.#setPhase(`readback-${pass + 1}`);
                    for (const [field, value] of Object.entries(task.businessData)) {
                        this.#lastTarget = field;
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
            }
            this.#check();
            return { verified: true, configDigest: task.configDigest };
        }
        catch (e) {
            this.#stopped = true;
            throw e;
        }
    }
    // 每阶段重新解析可访问性快照；日期/时间等原生控件以受限固定 selector + count 定位。
    async #complexCapture(stage) {
        await this.#guardUrl();
        const map = refs(await this.#data({ kind: 'snapshot' }));
        await this.#guardUrl();
        const found = Object.create(null), seen = new Set();
        for (const [key, locator] of Object.entries(stage.locators)) {
            this.#lastTarget = key;
            if ('selector' in locator) {
                const count = await this.#data({ kind: 'count', ref: locator.selector });
                if (typeof count.count !== 'number')
                    err('CLI_OUTPUT_UNSUPPORTED');
                if (count.count !== 1)
                    err(count.count === 0 ? 'LOCATOR_NOT_FOUND' : 'LOCATOR_AMBIGUOUS');
                found[key] = fixtureSelector(locator.selector);
            }
            else
                found[key] = resolveUnique(map, locator);
            if (seen.has(found[key]))
                err('LOCATOR_AMBIGUOUS');
            seen.add(found[key]);
        }
        this.#lastTarget = null;
        await this.#guardUrl();
        return Object.freeze(found);
    }
    // 固定本地状态条件：只接受原生 count/is visible/get url/snapshot 的结构化结果。
    // Popover 关闭必须仍存在且匹配 :not(:popover-open)，不能用找不到元素或异常代替。
    async #waitState(condition, stage) {
        this.#stateStarted = performance.now();
        this.#stateDeadline = this.#stateStarted + condition.timeoutMs;
        this.#stateTarget = condition.target;
        this.#lastTarget = condition.target;
        this.#expectedState = condition.expected;
        this.#actualState = 'NOT_OBSERVED';
        this.#notify();
        const count = async (kind, ref) => {
            const r = await this.#data({ kind, ref });
            if (typeof r.count !== 'number' || !Number.isSafeInteger(r.count) || r.count < 0)
                err('CLI_OUTPUT_UNSUPPORTED');
            return r.count;
        };
        for (;;) {
            this.#check();
            let matched = false;
            if (condition.expected === 'page') {
                const r = await this.#data({ kind: 'url' });
                if (typeof r.url !== 'string')
                    err('CLI_OUTPUT_UNSUPPORTED');
                if (r.url === this.#url) {
                    this.#actualState = 'PAGE_MATCHED';
                    matched = true;
                }
                else if (r.url === new URL('/complex-menu.html', this.#url).href)
                    this.#actualState = 'PAGE_PENDING';
                else {
                    this.#actualState = 'PAGE_UNEXPECTED';
                    err('PAGE_MISMATCH');
                }
            }
            else {
                await this.#guardUrl();
                const n = await count('count', condition.target);
                if (n > 1) {
                    this.#actualState = 'AMBIGUOUS';
                    err('LOCATOR_AMBIGUOUS');
                }
                if (condition.expected === 'hidden') {
                    if (n !== 1) {
                        this.#actualState = 'MISSING';
                        err('LOCATOR_NOT_FOUND');
                    }
                    this.#actualState = 'PRESENT';
                    const open = await count('popover-open-count', condition.target);
                    this.#actualState = open === 1 ? 'OPEN_OBSERVED' : open === 0 ? 'NOT_OPEN_OBSERVED' : 'INCONSISTENT';
                    const closed = await count('popover-closed-count', condition.target);
                    if (open + closed !== 1 || open > 1 || closed > 1) {
                        this.#actualState = 'INCONSISTENT';
                        err('STATE_INCONSISTENT');
                    }
                    this.#actualState = open === 1 ? 'VISIBLE' : 'CLOSED';
                    if (closed === 1) {
                        const map = refs(await this.#data({ kind: 'snapshot' }));
                        for (const key of stage.features) {
                            const l = stage.locators[key];
                            if ('selector' in l)
                                err('COMPLEX_CONFIG_INVALID');
                            else
                                resolveUnique(map, l);
                        }
                        if (Object.values(map).some(l => l.role === 'heading' && l.name === '合成确认框')) {
                            this.#actualState = 'INCONSISTENT';
                            err('STATE_INCONSISTENT');
                        }
                        // 快照之后再取得正向关闭证据，拒绝弹窗在观察期间重新开启。
                        const stillClosed = await count('popover-closed-count', condition.target);
                        if (stillClosed !== 1) {
                            this.#actualState = 'INCONSISTENT';
                            err('STATE_INCONSISTENT');
                        }
                        matched = true;
                    }
                }
                else if (n === 0)
                    this.#actualState = 'MISSING';
                else {
                    const r = await this.#data({ kind: 'visible', ref: condition.target });
                    if (typeof r.visible !== 'boolean')
                        err('CLI_OUTPUT_UNSUPPORTED');
                    this.#actualState = r.visible ? 'VISIBLE' : 'HIDDEN';
                    matched = r.visible === true;
                }
                await this.#guardUrl();
            }
            this.#check();
            this.#notify();
            if (matched) {
                this.#observedStates.push({ phase: this.#phase, target: condition.target, expected: condition.expected, actual: this.#actualState, elapsedMs: Math.round(performance.now() - this.#stateStarted) });
                this.#stateDeadline = Infinity;
                this.#stateStarted = null;
                this.#lastTarget = null;
                return;
            }
            try {
                await delay(Math.min(200, Math.max(1, this.#stateDeadline - performance.now())), undefined, { signal: this.#signal });
            }
            catch {
                err('CANCELLED');
            }
        }
    }
    // 配置定义页面、阶段依赖、稳定批次、结构变化及两轮最终回读；仅供合成页候选验证。
    async verifyComplex() {
        if (!this.#complex)
            err('FIXTURE_CONFIG_ONLY');
        this.#setPhase('complex-configuration');
        const plan = validateComplexPlan(readLimited(fileURLToPath(new URL('../examples/native-fixture/complex-plan.json', import.meta.url)), 64000).toString('utf8'));
        // 路径从固定本地资源取得；不接受外部业务地址、脚本、任意命令。
        const completed = new Set();
        for (const stage of plan.stages) {
            this.#phaseDeadline = performance.now() + stage.timeoutMs;
            this.#setPhase('complex-' + stage.id);
            if (stage.dependsOn.some(id => !completed.has(id)) || new URL(this.#url).pathname !== `/${stage.page}.html`)
                err('PAGE_MISMATCH');
            if (stage.waitState)
                await this.#waitState(stage.waitState, stage);
            const current = await this.#complexCapture(stage);
            if (stage.mode === 'verify') {
                // 两轮均重新定位，且各轮前后检查引用；不声称原子一致性。
                let before = current;
                for (let i = 0; i < 2; i++) {
                    for (const r of stage.reads) {
                        this.#lastTarget = r.target;
                        await this.#guardUrl();
                        const actual = await this.#data({ kind: r.kind, ref: before[r.target] });
                        const value = r.kind === 'checked' ? actual.checked : actual.value;
                        if (typeof value !== typeof plan.data[r.parameter])
                            err('CLI_OUTPUT_UNSUPPORTED');
                        if (value !== plan.data[r.parameter])
                            err('VALIDATION_FAILED');
                        this.#metrics.readbacks++;
                    }
                    const after = await this.#complexCapture(stage);
                    if (Object.keys(before).some(k => before[k] !== after[k]))
                        err('STALE_REFERENCE');
                    before = after;
                    this.#metrics.readbackPasses++;
                }
                if (stage.waitState)
                    await this.#waitState(stage.waitState, stage);
            }
            else {
                const actions = stage.actions.map(a => a.kind === 'fill' || a.kind === 'select' ? { kind: a.kind, ref: current[a.target], value: literal(plan.data[a.parameter]) } : { kind: a.kind, ref: current[a.target] });
                await this.#guardUrl();
                if (stage.mode === 'batch')
                    await this.#batch(actions);
                else
                    await this.#data(actions[0]);
                this.#metrics.writeAcknowledged += actions.length;
                // 只有配置声明的本地导航能够变更预期 URL。等待后再重新定位，绝不沿用前页引用。
                if (stage.nextPage)
                    this.#url = new URL(`/${stage.nextPage}.html`, this.#url).href;
                if (stage.afterState)
                    await this.#waitState(stage.afterState, stage);
                await this.#guardUrl();
            }
            this.#check();
            completed.add(stage.id);
            this.#completedComplexStages.push(stage.id);
            this.#phaseDeadline = Infinity;
        }
        this.#check();
        return { verified: true, configDigest: createHash('sha256').update(JSON.stringify(plan)).digest('hex') };
    }
    async closeAfterSuccess() { this.#setPhase("close"); await this.#data({ kind: 'close' }); this.#check(); this.#closed = true; this.#stopped = true; }
    // 失败时不再发浏览器指令；终止 CLI 不代表 daemon 停止。专用会话需人工隔离清理。
    dispose() { this.#stopped = true; try {
        rmSync(this.#dir, { recursive: true, force: true });
    }
    catch { /* 本地临时文件由操作员清理 */ } }
}
/** 同一个模块创建测试服务，外部不能传入任意端口/URL、会话、命令或业务数据。 */
export function createFixtureServer() {
    const pages = ['/form.html', '/other.html', '/duplicate.html', '/complex-menu.html', '/complex-form.html'];
    const routes = new Map(pages.map(path => [path, readFileSync(new URL('../examples/native-fixture' + path, import.meta.url))]));
    for (const n of [10, 20, 30])
        routes.set(`/form${n}.html`, Buffer.from(fixtureDefinition(n).html));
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
        // 复杂页只用本地声明式 CSS 展示联动区域，脚本和表单提交仍严格禁止。
        const h = req.url === '/complex-form.html' ? { ...headers, 'Content-Security-Policy': headers['Content-Security-Policy'] + "; style-src 'unsafe-inline'" } : headers;
        res.writeHead(200, h).end(req.method === 'HEAD' ? undefined : content);
    });
}
const sample = Object.freeze({ code: 'TEST001', name: '合成 中文 "A&B" 100% (测试)', category: 'enterprise' });
// 扩展页由固定合成定义生成，只有文本和下拉框；没有脚本、提交、联动或动态插入。
function fixtureDefinition(n) {
    const config = JSON.parse(readFileSync(new URL('../examples/native-fixture/config.json', import.meta.url), 'utf8'));
    const data = { ...sample };
    if (n === 3)
        return { config, data, html: undefined };
    if (![10, 20, 30].includes(n))
        return err('FIXTURE_CONFIG_ONLY');
    let html = readFileSync(new URL('../examples/native-fixture/form.html', import.meta.url), 'utf8');
    let additions = '';
    for (let i = 4; i <= n; i++) {
        const key = `extra${i}`, name = `合成字段 ${i}`, select = i % 5 === 0;
        config.fields[key] = { required: true, maxLength: 40, target: key, ...(select ? { enum: ['a', 'b'] } : {}) };
        config.locators[key] = { role: select ? 'combobox' : 'textbox', name, match: 'exact', requiredMatches: 1 };
        config.steps.push({ action: select ? 'select' : 'fill', target: key, value: '${businessData.' + key + '}' });
        data[key] = select ? 'b' : `TEST-${i}`;
        additions += `<label for="${key}">${name}</label>` + (select ? `<select id="${key}" aria-label="${name}"><option value="a">A</option><option value="b">B</option></select>` : `<input id="${key}" aria-label="${name}" type="text" autocomplete="off">`);
    }
    html = html.replace('</body>', additions + '</body>');
    return { config, data, html };
}
export async function runFixture(rawApproval, page = 'form', options = {}) {
    const start = performance.now();
    let adapter, server, verified = false, digest, error = null;
    const samples = [];
    let strategy = 'baseline';
    try {
        if (typeof page !== 'string' || !fixturePages.includes(page))
            return err('FIXTURE_CONFIG_ONLY');
        strategy = options.strategy ?? 'baseline';
        if (!['baseline', 'batch', 'batch-probe', 'compact-probe'].includes(strategy))
            return err('PARAMETER_INVALID');
        const warm = options.warmRuns ?? 0;
        if (!Number.isInteger(warm) || warm < 0 || warm > 10 || (warm > 0 && (page !== 'form' || !['baseline', 'batch'].includes(strategy))))
            return err('PARAMETER_INVALID');
        if (page === 'complex-menu' && (warm !== 0 || strategy !== 'baseline'))
            return err('FIXTURE_CONFIG_ONLY');
        const count = page === 'form10' ? 10 : page === 'form20' ? 20 : page === 'form30' ? 30 : 3;
        const approved = approval(rawApproval);
        const { config, data } = fixtureDefinition(count);
        server = createFixtureServer();
        const local = server;
        await new Promise((resolve, reject) => { local.once('error', reject); local.listen(0, '127.0.0.1', resolve); });
        const addr = local.address();
        if (!addr || typeof addr === 'string' || addr.address !== '127.0.0.1')
            return err('FIXTURE_SERVER_FAILED');
        adapter = new AgentBrowserAdapter(approved, addr.port, page, options);
        for (let i = 0; i <= warm; i++) {
            const begin = performance.now(), before = adapter.metrics;
            if (i === 0)
                await adapter.start();
            else
                await adapter.resetForWarm();
            const r = page === 'complex-menu' ? await adapter.verifyComplex() : await adapter.verifyForm(config, data, strategy, count);
            digest = r.configDigest;
            const after = adapter.metrics;
            samples.push({ durationMs: Math.round(performance.now() - begin), metrics: Object.fromEntries(Object.keys(after).map(k => [k, after[k] - before[k]])) });
        }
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
    return { mode: 'native-fixture-candidate', strategy, samples, status: verified ? 'FIXTURE_VERIFIED' : 'FAILED', checkpoint: 'NONE', businessStatus: 'NOT_CONFIRMED', executeAuthorized: false, atomicityVerified: false, fieldConsistency: verified ? 'REPEATED_READBACK_ONLY' : 'NOT_VERIFIED', configDigest: digest, error, session: adapter?.session, sessionCloseAcknowledged: adapter?.closeAcknowledged ?? false, cleanupStatus: adapter?.sessionMayExist ? 'UNCONFIRMED' : 'NOT_NEEDED', modelCallsFromProgram: 0, externalModelCalls: 'NOT_OBSERVED', diagnostic: adapter?.diagnostic ?? { phase: "setup", command: null, commandIndex: 0, elapsedMs: 0, target: null }, durationMs: Math.round(performance.now() - start), metrics: adapter?.metrics ?? null, complexEvidence: adapter?.complexEvidence ?? null };
}
