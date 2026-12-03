export class MockBrowser {
    elements;
    failAfter;
    calls = [];
    constructor(elements, failAfter) {
        this.elements = elements;
        this.failAfter = failAfter;
    }
    async find(l) { this.calls.push({ action: 'find' }); return this.elements.flatMap((e, i) => e.role === l.role && e.name === l.name ? [{ ref: `@e${i + 1}`, value: e.value }] : []); }
    update(ref, value) { const i = Number(ref.slice(2)) - 1; if (!this.elements[i])
        throw Error('invalid ref'); if (this.failAfter !== undefined && this.calls.filter(x => ['fill', 'select'].includes(x.action)).length > this.failAfter)
        throw Error('mock timeout'); this.elements[i].value = value; }
    async fill(ref, value) { this.calls.push({ action: 'fill', ref }); this.update(ref, value); }
    async select(ref, value) { this.calls.push({ action: 'select', ref }); this.update(ref, value); }
    async wait(l) { this.calls.push({ action: 'wait' }); if (!(await this.find(l)).length)
        throw Error('timeout'); }
}
