import { spawn } from 'node:child_process';
import { isAbsolute, basename } from 'node:path';
import { realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readLimited } from './config.js';
// 审批清单仅可由可信启动层提供，不能来自业务配置。原型默认没有任何已批准程序。
export function createApprovedProbe(approved) {
    const allow = new Map(approved.map(a => [a.path, a.sha256]));
    return async function probe(executable, option, timeoutMs = 5000) {
        if (option !== '--version' && option !== '--help')
            throw Error('非法探测参数');
        if (typeof executable !== 'string' || !isAbsolute(executable))
            throw Error('需要绝对路径');
        if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000)
            throw Error('探测超时设置无效');
        if (!allow.has(executable))
            throw Error('未授权执行文件');
        const path = realpathSync(executable), name = basename(path).toLowerCase();
        if (path !== executable || name !== (process.platform === 'win32' ? 'agent-browser.exe' : 'agent-browser'))
            throw Error('未授权执行文件');
        const hash = createHash('sha256').update(readLimited(path, 128 * 1024 * 1024)).digest('hex');
        if (hash !== allow.get(path))
            throw Error('执行文件摘要不匹配');
        // 真实部署仍需用 ACL 保证校验与启动之间文件不被替换。
        return new Promise((resolve, reject) => {
            const child = spawn(path, [option], { shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
            const chunks = [];
            let size = 0, reason, finished = false;
            let grace;
            const finish = (error, code = 0) => { if (finished)
                return; finished = true; clearTimeout(timer); if (grace)
                clearTimeout(grace); if (error)
                reject(Error(error));
            else
                resolve({ exitCode: code, stdout: Buffer.concat(chunks).toString('utf8') }); };
            const stop = (why) => { if (reason || finished)
                return; reason = why; child.kill('SIGKILL'); child.stdout.destroy(); child.stderr.destroy(); grace = setTimeout(() => { child.unref(); finish(why + '；资源清理未确认'); }, 1000); };
            const timer = setTimeout(() => stop('探测超时'), timeoutMs);
            child.stdout.on('data', (b) => { if (reason)
                return; size += b.length; if (size > 65536)
                stop('输出超限');
            else
                chunks.push(b); });
            child.stderr.on('data', (b) => { if (reason)
                return; size += b.length; if (size > 65536)
                stop('输出超限'); });
            child.on('error', () => { stop('无法启动可执行文件'); });
            child.on('close', code => { finish(reason ?? (code !== 0 ? '探测失败' : undefined), code ?? -1); });
        });
    };
}
export const probeAgentBrowser = createApprovedProbe([]);
