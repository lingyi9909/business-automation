import { createHash } from 'node:crypto';
import { openSync, closeSync, fstatSync, readSync, lstatSync, constants } from 'node:fs';
import { types } from 'node:util';
import { fail } from './types.js';
const own = (v, k) => Object.hasOwn(v, k);
const control = /[\u0000-\u001f\u007f]/;
const reserved = new Set(['constructor', 'prototype', '__proto__']);
export const MAX_BYTES = 256_000;
// 在第一个 await 前复制纯 JSON 数据，拒绝访问器、原型、循环、稀疏数组及过大输入。
function immutableJson(raw, code) {
    let budget = MAX_BYTES;
    const active = new Set();
    function copy(v, depth) {
        if (depth > 16 || --budget < 0)
            return fail(code, '数据结构超限');
        if (v === null || typeof v === 'boolean')
            return v;
        if (typeof v === 'number' && Number.isFinite(v))
            return v;
        if (typeof v === 'string') {
            budget -= Buffer.byteLength(v);
            if (budget < 0)
                return fail(code, '数据大小超限');
            return v;
        }
        if (!v || typeof v !== 'object' || types.isProxy(v) || active.has(v))
            return fail(code, '只允许无循环 JSON 数据');
        const array = Array.isArray(v);
        const proto = Object.getPrototypeOf(v);
        if (array ? proto !== Array.prototype : proto !== Object.prototype && proto !== null)
            return fail(code, '非法对象类型');
        const ds = Object.getOwnPropertyDescriptors(v);
        if (Reflect.ownKeys(ds).some(k => typeof k !== 'string'))
            return fail(code, '非法属性');
        const names = Object.keys(ds).filter(k => !array || k !== 'length');
        if (names.length > 1000 || (array && v.length !== names.length))
            return fail(code, '属性数量异常');
        active.add(v);
        const result = array ? [] : Object.create(null);
        for (const k of names) {
            const d = ds[k];
            if (!d.enumerable || !own(d, 'value') || reserved.has(k) || (array && k !== String(result.length)))
                return fail(code, '非法数据属性');
            budget -= Buffer.byteLength(k);
            if (budget < 0)
                return fail(code, '数据大小超限');
            if (array)
                result.push(copy(d.value, depth + 1));
            else
                result[k] = copy(d.value, depth + 1);
        }
        active.delete(v);
        return Object.freeze(result);
    }
    return copy(raw, 0);
}
function object(v, code = 'CONFIG_INVALID') {
    if (!v || typeof v !== 'object' || Array.isArray(v))
        return fail(code, '必须为对象');
    return v;
}
function keys(v, allowed, code = 'CONFIG_INVALID') {
    if (Object.keys(v).some(k => !allowed.includes(k)))
        fail(code, '未知属性');
}
function text(v, max = 200, code = 'CONFIG_INVALID') {
    if (typeof v !== 'string' || !v.length || v.length > max || control.test(v))
        return fail(code, '无效字符串');
    return v;
}
export function identifier(v, code = 'CONFIG_INVALID') {
    const s = text(v, 80, code);
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(s) || reserved.has(s))
        fail(code, '标识非法');
    return s;
}
export function parameterField(v) {
    const m = /^\$\{businessData\.([a-zA-Z0-9_.-]+)\}$/.exec(text(v));
    if (!m)
        return fail('CONFIG_INVALID', '仅允许已声明业务参数引用');
    return identifier(m[1]);
}
const locatorRoles = ['textbox', 'combobox', 'button', 'heading'];
export function validateConfig(raw) {
    const c = object(immutableJson(raw, 'CONFIG_INVALID'));
    keys(c, ['businessType', 'version', 'environment', 'stage', 'pageFeatures', 'fields', 'locators', 'steps']);
    identifier(c.businessType);
    identifier(c.version);
    if (c.environment !== 'test' || c.stage !== 'prepare-create')
        fail('CONFIG_INVALID', '仅支持测试环境 prepare-create');
    const fields = object(c.fields), locators = object(c.locators);
    if (!Object.keys(fields).length || Object.keys(fields).length > 100 || Object.keys(locators).length > 200)
        fail('CONFIG_INVALID', '字段或定位器数量异常');
    // 不同逻辑名称也不得指向同一已知语义控件。
    const semantics = new Set();
    for (const [k, v] of Object.entries(locators)) {
        identifier(k);
        const l = object(v);
        keys(l, ['role', 'name', 'match', 'requiredMatches']);
        if (typeof l.role !== 'string' || !locatorRoles.includes(l.role) || l.match !== 'exact' || l.requiredMatches !== 1)
            fail('CONFIG_INVALID', '定位器规则无效');
        const signature = JSON.stringify([l.role, text(l.name)]);
        if (semantics.has(signature))
            fail('CONFIG_INVALID', '重复语义定位器');
        semantics.add(signature);
    }
    const boundTargets = new Set();
    for (const [k, v] of Object.entries(fields)) {
        identifier(k);
        const f = object(v);
        keys(f, ['required', 'maxLength', 'enum', 'target', 'derivedFrom']);
        if (typeof f.required !== 'boolean' || typeof f.maxLength !== 'number' || !Number.isInteger(f.maxLength) || f.maxLength < 1 || f.maxLength > 4096)
            fail('CONFIG_INVALID', '字段约束无效');
        const t = identifier(f.target);
        if (!own(locators, t) || !['textbox', 'combobox'].includes(object(locators[t]).role) || boundTargets.has(t))
            fail('CONFIG_INVALID', '字段绑定冲突或无效');
        boundTargets.add(t);
        if (f.derivedFrom !== undefined) {
            const source = identifier(f.derivedFrom);
            if (source === k || !own(fields, source))
                fail('CONFIG_INVALID', '联动字段来源无效');
        }
        if (f.enum !== undefined) {
            if (!Array.isArray(f.enum) || !f.enum.length || f.enum.length > 100)
                fail('CONFIG_INVALID', '枚举数量异常');
            const values = f.enum.map(x => text(x, f.maxLength));
            if (new Set(values).size !== values.length)
                fail('CONFIG_INVALID', '枚举值重复');
        }
    }
    // 页面至少两个独立标识，且不得将表单输入框本身当成唯一页面身份。
    if (!Array.isArray(c.pageFeatures) || c.pageFeatures.length < 2 || c.pageFeatures.length > 10)
        fail('CONFIG_INVALID', '页面身份特征不足或超限');
    const features = c.pageFeatures.map(x => identifier(x));
    if (new Set(features).size !== features.length || features.some(k => !own(locators, k) || !['heading', 'button'].includes(object(locators[k]).role)))
        fail('CONFIG_INVALID', '页面身份特征非法');
    if (!Array.isArray(c.steps) || !c.steps.length || c.steps.length > 100)
        fail('CONFIG_INVALID', '步骤数量无效');
    const covered = new Set();
    for (const rawStep of c.steps) {
        const s = object(rawStep);
        const a = text(s.action), t = identifier(s.target);
        if (!['assert', 'wait', 'fill', 'select', 'read'].includes(a))
            fail('UNSUPPORTED_ACTION', '当前版本不支持该操作');
        if (!own(locators, t))
            fail('CONFIG_INVALID', '未定义定位器');
        if (a === 'fill' || a === 'select') {
            keys(s, ['action', 'target', 'value']);
            const role = object(locators[t]).role;
            const field = parameterField(s.value);
            if (role !== (a === 'fill' ? 'textbox' : 'combobox') || !own(fields, field) || object(fields[field]).target !== t || object(fields[field]).derivedFrom !== undefined)
                fail('CONFIG_INVALID', '字段映射与控件类型不匹配');
            covered.add(field);
        }
        else
            keys(s, ['action', 'target']);
    }
    if (!covered.size)
        fail('CONFIG_INVALID', '缺少必要表单填写步骤');
    // 联动字段必须显式指向一个实际填写的源字段，不能把任意漏填声明为联动。
    for (const [k, rawField] of Object.entries(fields)) {
        const f = object(rawField);
        if (f.derivedFrom !== undefined) {
            if (!covered.has(f.derivedFrom))
                fail('CONFIG_INVALID', '联动字段来源未实际填写');
        }
        else if (f.required === true && !covered.has(k))
            fail('CONFIG_INVALID', '缺少必要表单填写步骤');
    }
    return c;
}
function canonical(v) {
    if (Array.isArray(v))
        return '[' + v.map(canonical).join(',') + ']';
    if (v !== null && typeof v === 'object')
        return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
    return JSON.stringify(v);
}
export function configDigest(config) {
    return createHash('sha256').update(canonical(validateConfig(config))).digest('hex');
}
export function validateTask(raw, c) {
    const t = object(immutableJson(raw, 'PARAMETER_INVALID'), 'PARAMETER_INVALID');
    keys(t, ['taskId', 'businessType', 'configVersion', 'configDigest', 'environment', 'stage', 'browserSession', 'businessData'], 'PARAMETER_INVALID');
    identifier(t.taskId, 'PARAMETER_INVALID');
    if (t.browserSession !== `business-${t.taskId}` || t.businessType !== c.businessType || t.configVersion !== c.version || t.configDigest !== configDigest(c) || t.environment !== 'test' || t.stage !== c.stage)
        fail('PARAMETER_INVALID', '任务与配置摘要、版本或会话不匹配');
    const data = object(t.businessData, 'PARAMETER_INVALID');
    if (Object.keys(data).some(k => !own(c.fields, k)))
        fail('PARAMETER_INVALID', '输入包含未声明字段');
    const referenced = new Set(c.steps.flatMap(s => s.action === 'fill' || s.action === 'select' ? [parameterField(s.value)] : []));
    for (const [k, f] of Object.entries(c.fields)) {
        if (!own(data, k)) {
            if (f.required || referenced.has(k))
                fail('PARAMETER_INVALID', '缺少必要业务参数');
            continue;
        }
        const v = data[k];
        if ((!referenced.has(k) && f.derivedFrom === undefined) || typeof v !== 'string' || v.length > f.maxLength || (f.required && !v.trim()) || control.test(v) || (f.enum && !f.enum.includes(v)))
            fail('PARAMETER_INVALID', '字段校验失败');
    }
    return t;
}
export function taskContext(t) {
    return Object.freeze({ taskId: t.taskId, businessType: t.businessType, configVersion: t.configVersion, configDigest: t.configDigest, environment: t.environment, stage: t.stage, browserSession: t.browserSession });
}
// 同一文件描述符限量读取，避免 stat 后文件变大导致无界内存使用。
export function readLimited(path, max = MAX_BYTES) {
    const before = lstatSync(path);
    if (!before.isFile() || before.isSymbolicLink() || before.size > max)
        fail('CONFIG_INVALID', '文件类型或大小无效');
    // POSIX 避免 FIFO/符号链接竞态导致阻塞；Windows 仍依赖受保护目录权限。
    const flags = process.platform === 'win32' ? constants.O_RDONLY : constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW;
    const fd = openSync(path, flags);
    try {
        const st = fstatSync(fd);
        if (!st.isFile() || st.size > max)
            fail('CONFIG_INVALID', '文件类型或大小无效');
        const chunks = [];
        let total = 0;
        while (total <= max) {
            const chunk = Buffer.alloc(Math.min(65536, max + 1 - total));
            const n = readSync(fd, chunk, 0, chunk.length, null);
            if (!n)
                break;
            total += n;
            chunks.push(chunk.subarray(0, n));
        }
        if (total > max)
            fail('CONFIG_INVALID', '文件超限');
        return Buffer.concat(chunks, total);
    }
    finally {
        closeSync(fd);
    }
}
export function readJson(path) { return JSON.parse(readLimited(path).toString('utf8')); }
