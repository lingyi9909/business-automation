import { validateConfig, validateTask, parameterField, taskContext } from './config.js';
import { RunnerError, fail } from './types.js';
export * from './types.js';
export { validateConfig, validateTask, configDigest, taskContext } from './config.js';
export { inspectReleaseDigest, createReleaseVerifier } from './release.js';
function timeout(v, fallback, max) {
    if (v === undefined)
        return fallback;
    if (!Number.isInteger(v) || v < 1 || v > max)
        fail('PARAMETER_INVALID', '超时设置无效');
    return v;
}
// 单次与阶段取消均向 Adapter 传播，超时不能被解释成底层已停止。
class Deadline {
    opMs;
    controller = new AbortController();
    timer;
    signal;
    stageEnd;
    constructor(ms, opMs, start, external) {
        this.opMs = opMs;
        this.stageEnd = start + ms;
        this.timer = setTimeout(() => this.controller.abort(new RunnerError('STAGE_TIMEOUT', '阶段超时')), Math.max(0, this.stageEnd - performance.now()));
        this.signal = external ? AbortSignal.any([this.controller.signal, external]) : this.controller.signal;
    }
    reason(signal) {
        return signal.reason instanceof RunnerError ? signal.reason : new RunnerError('CANCELLED', '执行取消');
    }
    // 定时器可能因事件循环同步阻塞而尚未运行；单调时钟是实际截止时间的依据。
    check() {
        if (performance.now() >= this.stageEnd)
            this.controller.abort(new RunnerError('STAGE_TIMEOUT', '阶段超时'));
        if (this.signal.aborted)
            throw this.reason(this.signal);
    }
    async call(fn) {
        this.check();
        const op = new AbortController();
        const opEnd = performance.now() + this.opMs;
        const timer = setTimeout(() => op.abort(new RunnerError('ACTION_TIMEOUT', '操作超时')), this.opMs);
        const signal = AbortSignal.any([this.signal, op.signal]);
        const checkOperation = () => {
            // 两个截止时间均已过期时，优先报告阶段超时。
            this.check();
            if (performance.now() >= opEnd)
                op.abort(new RunnerError('ACTION_TIMEOUT', '操作超时'));
            if (signal.aborted)
                throw this.reason(signal);
        };
        let onAbort = () => { };
        const aborted = new Promise((_, reject) => { onAbort = () => reject(this.reason(signal)); signal.addEventListener('abort', onAbort, { once: true }); if (signal.aborted)
            onAbort(); });
        try {
            const value = await Promise.race([Promise.resolve().then(() => { checkOperation(); return fn(signal); }), aborted]);
            checkOperation();
            return value;
        }
        catch (e) {
            // 操作即使抛出其他异常，也不能掩盖已经发生的超时。
            checkOperation();
            throw e;
        }
        finally {
            clearTimeout(timer);
            signal.removeEventListener('abort', onAbort);
        }
    }
    close() { clearTimeout(this.timer); }
}
async function cleanup(b, ms) {
    let timer;
    try {
        const done = await Promise.race([Promise.resolve().then(() => b.cancel()), new Promise(resolve => { timer = setTimeout(() => resolve(false), ms); })]);
        return done === true ? 'CONFIRMED' : 'UNCONFIRMED';
    }
    catch {
        return 'UNCONFIRMED';
    }
    finally {
        if (timer)
            clearTimeout(timer);
    }
}
function sameContext(a, b) {
    return a !== null && typeof a === 'object' && Object.keys(b).every(k => Object.hasOwn(a, k) && a[k] === b[k]);
}
function unique(s, target) {
    const m = Object.hasOwn(s.matches, target) ? s.matches[target] : [];
    if (!Array.isArray(m) || m.length === 0)
        return fail('LOCATOR_NOT_FOUND', '未找到元素');
    if (m.length !== 1)
        return fail('LOCATOR_AMBIGUOUS', '元素匹配不唯一');
    if (typeof m[0]?.ref !== 'string' || !/^@e[0-9]+$/.test(m[0].ref))
        return fail('STALE_REFERENCE', '浏览器引用无效');
    return m[0];
}
// 仅提供显式 Mock 执行；正式 Execute Mode 在可信发布和运行身份隔离通过前始终关闭。
export async function executeMock(config, task, browser, options = {}) {
    const start = performance.now();
    const evidence = [];
    let taskId = 'UNVALIDATED', digest, deadline, engaged = false;
    let cleanupStatus = 'NOT_NEEDED', cleanupMs = 1000;
    const result = (ok, error) => ({ taskId, stage: 'prepare-create', mode: 'mock', adapter: 'mock', configDigest: digest, executionStatus: ok ? 'SUCCESS' : 'FAILED', businessStatus: 'NOT_CONFIRMED', checkpoint: ok ? 'FORM_READY' : 'NONE', modelCalls: 0, durationMs: Math.round(performance.now() - start), evidence, cleanupStatus, error });
    try {
        // 配置和输入均为独立冻结快照，之后不再读取调用方原始对象。
        const c = validateConfig(config), t = validateTask(task, c), ctx = taskContext(t);
        taskId = t.taskId;
        digest = t.configDigest;
        const adapterContext = browser.context;
        if (browser.mode !== 'mock' || !sameContext(adapterContext, ctx) || !Object.isFrozen(adapterContext))
            fail('SESSION_MISMATCH', '适配器上下文不匹配');
        cleanupMs = timeout(options.cleanupTimeoutMs, 1000, 10000);
        deadline = new Deadline(timeout(options.stageTimeoutMs, 60000, 600000), timeout(options.operationTimeoutMs, 5000, 60000), start, options.signal);
        const d = deadline;
        let pageId;
        async function call(fn) {
            d.check();
            if (browser.mode !== 'mock' || browser.context !== adapterContext || !sameContext(browser.context, ctx))
                fail('SESSION_MISMATCH', '适配器上下文发生变化');
            engaged = true;
            const value = await d.call(fn);
            if (browser.mode !== 'mock' || browser.context !== adapterContext || !sameContext(browser.context, ctx))
                fail('SESSION_MISMATCH', '适配器上下文发生变化');
            return value;
        }
        // 每次获取同一代次的页面身份及目标；允许后续动作重新获取新代次，但不允许切换页面。
        async function capture(targets) {
            const locators = Object.create(null);
            for (const k of [...c.pageFeatures, ...targets])
                locators[k] = c.locators[k];
            const raw = await call(signal => browser.capture(Object.freeze(locators), signal));
            if (typeof raw?.scope?.pageId !== 'string' || !raw.scope.pageId || typeof raw.scope.generation !== 'string' || !raw.scope.generation || !raw.matches || typeof raw.matches !== 'object')
                fail('PAGE_MISMATCH', '页面上下文无效');
            // 复制定位上下文，避免异步 Adapter 复用可变对象导致旧引用被伪装成新代次。
            const matches = Object.create(null);
            for (const k of Object.keys(locators)) {
                if (!Object.hasOwn(raw.matches, k))
                    continue;
                const list = raw.matches[k];
                if (!Array.isArray(list) || list.length > 1000)
                    fail('LOCATOR_AMBIGUOUS', '定位结果异常');
                matches[k] = Object.freeze(list.map(m => {
                    if (typeof m?.ref !== 'string' || (m.value !== undefined && typeof m.value !== 'string'))
                        fail('STALE_REFERENCE', '定位结果类型无效');
                    return Object.freeze({ ref: m.ref, value: m.value });
                }));
            }
            const s = Object.freeze({ scope: Object.freeze({ pageId: raw.scope.pageId, generation: raw.scope.generation }), matches: Object.freeze(matches) });
            if (pageId !== undefined && s.scope.pageId !== pageId)
                fail('PAGE_MISMATCH', '页面身份已变化');
            pageId = s.scope.pageId;
            // 所有在同一快照内使用的语义定位必须映射到独立元素。
            const refs = new Set();
            for (const k of Object.keys(locators)) {
                if (!c.pageFeatures.includes(k) && !Object.hasOwn(s.matches, k))
                    continue;
                const m = unique(s, k);
                if (refs.has(m.ref))
                    fail('LOCATOR_AMBIGUOUS', '不同定位器匹配同一元素');
                refs.add(m.ref);
            }
            return s;
        }
        for (const s of c.steps) {
            if (s.action === 'wait') {
                const snap = await capture([]);
                await call(signal => browser.wait(c.locators[s.target], snap.scope, signal));
                const after = await capture([s.target]);
                unique(after, s.target);
                await call(signal => browser.confirm(after.scope, signal));
                evidence.push({ target: s.target, action: s.action, status: 'VERIFIED', verified: true });
                continue;
            }
            const snap = await capture([s.target]);
            const m = unique(snap, s.target);
            if (s.action === 'fill' || s.action === 'select') {
                const v = t.businessData[parameterField(s.value)];
                const record = { target: s.target, action: s.action, status: 'ATTEMPTED', verified: false };
                evidence.push(record);
                await call(signal => s.action === 'fill' ? browser.fill(m.ref, v, snap.scope, signal) : browser.select(m.ref, v, snap.scope, signal));
                record.status = 'EXECUTED';
            }
            else {
                await call(signal => browser.confirm(snap.scope, signal));
                evidence.push({ target: s.target, action: s.action, status: 'VERIFIED', verified: true });
            }
        }
        // 独立验收：以原始业务输入及字段绑定为准，而不是以实际执行过哪些步骤为准。
        const expected = Object.entries(t.businessData).map(([k, v]) => ({ target: c.fields[k].target, value: v }));
        if (!expected.length)
            fail('VALIDATION_FAILED', '没有需要验收的表单字段');
        const final = await capture(expected.map(x => x.target));
        for (const { target, value } of expected) {
            if (unique(final, target).value !== value)
                fail('VALIDATION_FAILED', '表单回读不一致');
        }
        // 最后一次确认同一页面及代次，所有字段同时通过才形成 FORM_READY。
        await call(signal => browser.confirm(final.scope, signal));
        d.check();
        for (const { target } of expected)
            evidence.push({ target, action: 'final-read', status: 'VERIFIED', verified: true });
        d.check();
        return result(true, null);
    }
    catch (e) {
        if (engaged)
            cleanupStatus = await cleanup(browser, cleanupMs);
        const known = e instanceof RunnerError ? e : new RunnerError('ADAPTER_ERROR', '执行失败，检查适配器与环境');
        // 对外仅返回预定义错误类型与固定消息，避免 Adapter 或输入泄露数据。
        const messages = { CONFIG_INVALID: '配置无效', PARAMETER_INVALID: '任务参数无效', UNSUPPORTED_ACTION: '不支持的操作', SESSION_MISMATCH: '会话上下文不匹配', PAGE_MISMATCH: '页面身份不一致', LOCATOR_NOT_FOUND: '未找到元素', LOCATOR_AMBIGUOUS: '元素匹配不唯一', STALE_REFERENCE: '定位引用已失效', ACTION_TIMEOUT: '操作超时', STAGE_TIMEOUT: '阶段超时', CANCELLED: '任务已取消', VALIDATION_FAILED: '业务字段验证失败', ADAPTER_ERROR: '适配器执行失败' };
        const code = Object.hasOwn(messages, known.code) ? known.code : 'ADAPTER_ERROR';
        return result(false, { code, message: messages[code] });
    }
    finally {
        deadline?.close();
    }
}
// 兼容原型测试调用，语义仍仅为 Mock；不是正式执行入口。
export const execute = executeMock;
