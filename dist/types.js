export class RunnerError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
export function fail(code, message) { throw new RunnerError(code, message); }
