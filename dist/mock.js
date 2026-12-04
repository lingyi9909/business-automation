import { fail } from './types.js';
export class MockBrowser {
    elements;
    failAfter;
    mode = 'mock';
    context;
    calls = [];
    page = 1;
    generation = 0;
    cancelled = false;
    fingerprint = "";
    constructor(elements, context, failAfter) {
        this.elements = elements;
        this.failAfter = failAfter;
        this.context = Object.freeze({ ...context });
        Object.defineProperty(this, 'context', { writable: false, configurable: false });
    }
    navigate() { this.page++; this.generation++; }
    invalidate() { this.generation++; }
    check(signal, scope) {
        signal.throwIfAborted();
        if (this.cancelled)
            fail('CANCELLED', '模拟会话已取消');
        if (scope && (scope.pageId !== String(this.page) || scope.generation !== String(this.generation) || this.fingerprint !== JSON.stringify(this.elements)))
            fail('STALE_REFERENCE', '页面或引用已变化');
    }
    async capture(locators, signal) {
        this.check(signal);
        this.calls.push({ action: 'capture' });
        this.generation++;
        this.fingerprint = JSON.stringify(this.elements);
        const matches = Object.create(null);
        for (const [k, l] of Object.entries(locators)) {
            matches[k] = Object.freeze(this.elements.flatMap((e, i) => e.role === l.role && e.name === l.name ? [Object.freeze({ ref: `@e${i + 1}`, value: e.value })] : []));
        }
        return Object.freeze({ scope: Object.freeze({ pageId: String(this.page), generation: String(this.generation) }), matches: Object.freeze(matches) });
    }
    async confirm(scope, signal) { this.check(signal, scope); this.calls.push({ action: 'confirm' }); }
    update(ref, value, scope, signal) {
        this.check(signal, scope);
        const i = Number(ref.slice(2)) - 1;
        if (!this.elements[i])
            fail('STALE_REFERENCE', '无效引用');
        if (this.failAfter !== undefined && this.calls.filter(x => ['fill', 'select'].includes(x.action)).length > this.failAfter)
            throw Error('mock failure');
        this.elements[i].value = value;
        this.invalidate();
    }
    async fill(ref, value, scope, signal) { this.calls.push({ action: 'fill', ref }); this.update(ref, value, scope, signal); }
    async select(ref, value, scope, signal) { this.calls.push({ action: 'select', ref }); this.update(ref, value, scope, signal); }
    async wait(l, scope, signal) { this.check(signal, scope); this.calls.push({ action: 'wait' }); if (!this.elements.some(e => e.role === l.role && e.name === l.name))
        fail('ACTION_TIMEOUT', '等待失败'); }
    async cancel() { this.cancelled = true; this.invalidate(); this.calls.push({ action: 'cancel' }); return true; }
}
