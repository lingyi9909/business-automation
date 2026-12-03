import { spawn } from 'node:child_process';
import { isAbsolute } from 'node:path';
// 仅探测版本/帮助，不执行浏览器页面操作；真实适配层待 T00 完成后落地。
export async function probeAgentBrowser(executable, option, timeoutMs = 5000) {
    if (!isAbsolute(executable) || (process.platform === 'win32' && !executable.toLowerCase().endsWith('.exe')))
        throw Error('需要绝对路径，Windows 仅接受原生 exe');
    return new Promise((resolve, reject) => {
        const child = spawn(executable, [option], { shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        let out = '', size = 0, stopped = false;
        const abort = (reason) => { if (stopped)
            return; stopped = true; clearTimeout(timer); child.kill(); reject(Error(reason)); };
        const timer = setTimeout(() => abort('探测超时'), timeoutMs);
        child.stdout.on('data', (v) => { size += v.length; if (size > 65536) {
            abort('输出超限');
            return;
        } out += v.toString(); });
        child.stderr.on('data', (v) => { size += v.length; if (size > 65536)
            abort('输出超限'); });
        child.on('error', () => abort('无法启动可执行文件'));
        child.on('close', (code) => { if (stopped)
            return; clearTimeout(timer); if (code !== 0) {
            reject(Error('探测失败'));
            return;
        } resolve({ exitCode: code, stdout: out }); });
    });
}
