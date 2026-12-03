import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
export class RunnerError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
const fail = (code, message) => { throw new RunnerError(code, message); };
const obj = (v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v))
        return fail('CONFIG_INVALID', '必须为对象');
    return v;
};
const keys = (v, allowed) => {
    for (const k of Object.keys(v))
        if (!allowed.includes(k))
            fail('CONFIG_INVALID', `未知属性: ${k}`);
};
const str = (v, max = 200) => {
    if (typeof v !== 'string' || !v.length || v.length > max || /[\u0000-\u001f\u007f]/.test(v))
        return fail('CONFIG_INVALID', '无效字符串');
    return v;
};
const id = (v) => { const s = str(v, 80); if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(s) || ['constructor', 'prototype', '__proto__'].includes(s))
    fail('CONFIG_INVALID', '标识非法'); return s; };
const own = (v, k) => Object.hasOwn(v, k);
// V0.1 只允许表单准备动作；所有实际提交、审批及任意点击均拒绝。
export function validateConfig(raw) {
    const c = obj(raw);
    keys(c, ['businessType', 'version', 'environment', 'stage', 'page', 'fields', 'locators', 'steps']);
    id(c.businessType);
    id(c.version);
    if (c.environment !== 'test' || c.stage !== 'prepare-create')
        fail('CONFIG_INVALID', '仅支持测试环境 prepare-create');
    const fields = obj(c.fields), locators = obj(c.locators);
    if (!Object.keys(fields).length || Object.keys(fields).length > 100 || Object.keys(locators).length > 200)
        fail('CONFIG_INVALID', '字段或定位器数量异常');
    for (const [k, v] of Object.entries(fields)) {
        id(k);
        const f = obj(v);
        keys(f, ['required', 'maxLength', 'enum']);
        if (typeof f.required !== 'boolean' || !Number.isInteger(f.maxLength) || Number(f.maxLength) < 1 || Number(f.maxLength) > 4096)
            fail('CONFIG_INVALID', '字段约束无效');
        if (f.enum !== undefined) {
            if (!Array.isArray(f.enum) || !f.enum.length)
                fail('CONFIG_INVALID', '枚举无效');
            for (const x of f.enum)
                str(x, 4096);
        }
    }
    for (const [k, v] of Object.entries(locators)) {
        id(k);
        const l = obj(v);
        keys(l, ['role', 'name', 'match', 'requiredMatches']);
        if (!['textbox', 'combobox', 'button', 'heading'].includes(String(l.role)) || l.match !== 'exact' || l.requiredMatches !== 1)
            fail('CONFIG_INVALID', '定位器规则无效');
        str(l.name);
    }
    const page = id(c.page);
    if (!own(locators, page) || obj(locators[page]).role !== 'heading')
        fail('CONFIG_INVALID', '缺少页面特征');
    if (!Array.isArray(c.steps) || !c.steps.length || c.steps.length > 100)
        fail('CONFIG_INVALID', '步骤数量无效');
    for (const rawStep of c.steps) {
        const s = obj(rawStep);
        keys(s, ['action', 'target', 'value', 'output']);
        const a = str(s.action), t = id(s.target);
        if (!['assert', 'wait', 'fill', 'select', 'read'].includes(a))
            fail('UNSUPPORTED_ACTION', '当前版本不支持该操作');
        if (!own(locators, t))
            fail('CONFIG_INVALID', '未定义定位器');
        const role = obj(locators[t]).role;
        if (a === 'fill' || a === 'select') {
            if (role !== (a === 'fill' ? 'textbox' : 'combobox'))
                fail('CONFIG_INVALID', '控件类型不匹配');
            const v = str(s.value);
            const m = /^\$\{businessData\.([a-zA-Z0-9_.-]+)\}$/.exec(v);
            if (!m || !own(fields, m[1]))
                fail('CONFIG_INVALID', '仅允许已声明业务参数引用');
            if (s.output !== undefined)
                fail('CONFIG_INVALID', '不支持输出变量');
        }
        else if (s.value !== undefined || s.output !== undefined)
            fail('CONFIG_INVALID', '该操作不接受参数');
    }
    return c;
}
export function validateTask(raw, c) {
    const t = obj(raw);
    keys(t, ['taskId', 'businessType', 'configVersion', 'environment', 'stage', 'browserSession', 'businessData']);
    id(t.taskId);
    if (t.browserSession !== `business-${t.taskId}` || t.businessType !== c.businessType || t.configVersion !== c.version || t.environment !== 'test' || t.stage !== c.stage)
        fail('PARAMETER_INVALID', '任务与配置或会话不匹配');
    const data = obj(t.businessData);
    for (const k of Object.keys(data))
        if (!own(c.fields, k))
            fail('PARAMETER_INVALID', '输入包含未声明字段');
    for (const [k, f] of Object.entries(c.fields)) {
        const v = data[k];
        if (!own(data, k)) {
            if (f.required)
                fail('PARAMETER_INVALID', `缺少字段 ${k}`);
            continue;
        }
        if (typeof v !== 'string' || v.length > f.maxLength || (f.required && !v.trim()) || /[\u0000-\u001f\u007f]/.test(v) || (f.enum && !f.enum.includes(v)))
            fail('PARAMETER_INVALID', `字段校验失败 ${k}`);
    }
    return t;
}
// 发布摘要必须来自独立可信目录；不能信任业务包中的自报摘要。
export function loadReleasedConfig(configPath, trustedReleasePath) {
    const cp = realpathSync(configPath), rp = realpathSync(trustedReleasePath);
    if (cp === rp)
        fail('CONFIG_INVALID', '配置与发布清单不能为同一文件');
    if (statSync(cp).size > 256_000 || statSync(rp).size > 256_000)
        fail('CONFIG_INVALID', '文件超限');
    const bytes = readFileSync(cp), c = validateConfig(JSON.parse(bytes.toString('utf8')));
    const release = obj(JSON.parse(readFileSync(rp, 'utf8')));
    keys(release, ['businessType', 'version', 'environment', 'status', 'sha256']);
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (release.status !== 'RELEASED' || release.businessType !== c.businessType || release.version !== c.version || release.environment !== c.environment || release.sha256 !== digest)
        fail('CONFIG_INVALID', '配置未发布或摘要不匹配');
    return c;
}
async function unique(b, l) { const m = await b.find(l); if (m.length === 0)
    return fail('LOCATOR_NOT_FOUND', '未找到元素'); if (m.length !== 1)
    return fail('LOCATOR_AMBIGUOUS', '元素匹配不唯一'); if (!/^@e[0-9]+$/.test(m[0].ref))
    return fail('CONFIG_INVALID', '浏览器引用格式错误'); return m[0]; }
export async function execute(config, task, browser) {
    const start = performance.now(), evidence = [];
    let taskId = 'UNVALIDATED';
    try {
        const c = validateConfig(config), t = validateTask(task, c);
        taskId = t.taskId;
        // 所有步骤引用在首次浏览器调用前完成校验。
        for (const s of c.steps) {
            if (s.action === 'fill' || s.action === 'select') {
                const k = /^\$\{businessData\.([a-zA-Z0-9_.-]+)\}$/.exec(s.value)[1];
                if (!own(t.businessData, k))
                    fail('PARAMETER_INVALID', '步骤引用缺失参数');
            }
        }
        await unique(browser, c.locators[c.page]);
        const expected = new Map();
        for (const s of c.steps) {
            // 每个动作重新核验页面及定位，不跨页面持久化动态引用。
            await unique(browser, c.locators[c.page]);
            const l = c.locators[s.target];
            if (s.action === 'wait') {
                await browser.wait(l);
                await unique(browser, l);
                continue;
            }
            const m = await unique(browser, l);
            if (s.action === 'fill' || s.action === 'select') {
                const k = /^\$\{businessData\.([a-zA-Z0-9_.-]+)\}$/.exec(s.value)[1];
                if (!own(t.businessData, k))
                    fail('PARAMETER_INVALID', '步骤引用缺失参数');
                const v = t.businessData[k];
                if (s.action === 'fill')
                    await browser.fill(m.ref, v);
                else
                    await browser.select(m.ref, v);
                expected.set(s.target, v);
            }
            else
                evidence.push({ target: s.target, verified: true });
        }
        // 统一回读，防止后续联动控件覆盖之前的字段。
        await unique(browser, c.locators[c.page]);
        for (const [target, value] of expected) {
            const m = await unique(browser, c.locators[target]);
            if (m.value !== value)
                fail('VALIDATION_FAILED', '表单回读不一致');
            evidence.push({ target, verified: true });
        }
        return { taskId, stage: 'prepare-create', executionStatus: 'SUCCESS', businessStatus: 'NOT_CONFIRMED', checkpoint: 'FORM_READY', modelCalls: 0, durationMs: Math.round(performance.now() - start), evidence, error: null };
    }
    catch (e) {
        return { taskId, stage: 'prepare-create', executionStatus: 'FAILED', businessStatus: 'NOT_CONFIRMED', checkpoint: 'NONE', modelCalls: 0, durationMs: Math.round(performance.now() - start), evidence, error: e instanceof RunnerError ? { code: e.code, message: e.message } : { code: 'ADAPTER_ERROR', message: '执行失败，检查适配器与环境' } };
    }
}
