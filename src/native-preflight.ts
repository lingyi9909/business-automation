import { isAbsolute } from 'node:path';
import { types } from 'node:util';
import { createApprovedProbe, ProbeApproval } from './browser-probe.js';
import { RunnerError, fail } from './types.js';

/** T15：只允许已批准原生程序的版本和帮助探测。页面动作尚无实际版本证据，默认关闭。 */
export type NativeProbeOperation = 'version' | 'help';
export type NativeOperationStatus = 'PROBE_ALLOWED' | 'CAPABILITY_UNVERIFIED' | 'DENIED';
export function classifyNativeOperation(value: unknown): NativeOperationStatus {
  if (value === 'version' || value === 'help') return 'PROBE_ALLOWED';
  switch (value) {
    case 'open': case 'capture': case 'confirm': case 'find': case 'fill':
    case 'select': case 'click': case 'wait': case 'read': case 'batch':
    case 'screenshot': case 'close':
      return 'CAPABILITY_UNVERIFIED';
    default: return 'DENIED';
  }
}

// 这里的批准记录只能由独立授权的操作人员或未来可信启动层提供，不能作为业务参数。
// 本地诊断入口不是生产执行授权，也不证明 Windows ACL、进程树或网络隔离已经落实。
function approvalSnapshot(raw: unknown): Readonly<ProbeApproval> {
  if (!raw || typeof raw !== 'object' || types.isProxy(raw) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) {
    return fail('NATIVE_APPROVAL_INVALID', '批准记录必须是普通对象');
  }
  const d = Object.getOwnPropertyDescriptors(raw);
  const names = Reflect.ownKeys(d);
  if (names.length !== 2 || !Object.hasOwn(d, 'path') || !Object.hasOwn(d, 'sha256') ||
      !Object.hasOwn(d.path, 'value') || !Object.hasOwn(d.sha256, 'value')) {
    return fail('NATIVE_APPROVAL_INVALID', '批准记录仅允许路径及摘要');
  }
  const path: unknown = d.path.value, sha256: unknown = d.sha256.value;
  if (typeof path !== 'string' || path.length > 4096 || /[\u0000-\u001f\u007f]/.test(path) ||
      !isAbsolute(path) || typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) {
    return fail('NATIVE_APPROVAL_INVALID', '批准路径或摘要格式无效');
  }
  return Object.freeze({path, sha256});
}

export type ProbeEvidence = Readonly<{
  operation: NativeProbeOperation; exitCode: 0; durationMs: number;
  // 原始帮助仅供本地操作人员阅读，严禁提交公开仓库。
  localStdout: string;
}>;

export function createNativePreflight(approved: unknown) {
  const approval = approvalSnapshot(approved);
  const probe = createApprovedProbe([approval]);
  const run = async (operation: unknown): Promise<ProbeEvidence> => {
    const status = classifyNativeOperation(operation);
    if (status === 'CAPABILITY_UNVERIFIED') {
      return fail('CAPABILITY_UNVERIFIED', '原生命令能力尚未验证，禁止调用');
    }
    if (status !== 'PROBE_ALLOWED') {
      return fail('NATIVE_OPERATION_DENIED', '禁止任意 CLI 命令、脚本或浏览器旁路');
    }
    // 不接收额外参数、路径、命令行、浏览器会话或来自业务配置的命令字符串。
    const name = operation as NativeProbeOperation;
    const start = performance.now();
    const result = await probe(approval.path, name === 'version' ? '--version' : '--help', 5000);
    if (result.exitCode !== 0) return fail('NATIVE_PROBE_FAILED', '原生探测失败');
    return Object.freeze({operation: name, exitCode: 0 as const,
      durationMs: Math.round(performance.now() - start), localStdout: result.stdout});
  };
  return Object.freeze({run});
}

// 不泄露路径、命令输出或原始异常；先探测版本，失败则不继续探测帮助。
export async function collectNativeHelp(approved: unknown) {
  const evidence: ProbeEvidence[] = [];
  let attempts = 0;
  const start = performance.now();
  try {
    const preflight = createNativePreflight(approved);
    for (const operation of ['version', 'help'] as const) {
      attempts++;
      evidence.push(await preflight.run(operation));
    }
    return {status:'PROBED' as const, attempts, evidence, error:null,
      durationMs:Math.round(performance.now()-start), pageOperations:0, executeAuthorized:false as const};
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const code = error instanceof RunnerError ? error.code :
      message.includes('摘要不匹配') ? 'NATIVE_DIGEST_MISMATCH' :
      message.includes('未授权') ? 'NATIVE_EXECUTABLE_DENIED' :
      message.includes('超时') ? 'NATIVE_PROBE_TIMEOUT' :
      message.includes('输出超限') ? 'NATIVE_OUTPUT_LIMIT' : 'NATIVE_PROBE_FAILED';
    return {status:'FAILED' as const, attempts, evidence, error:{code,
      cleanupUnconfirmed:message.includes('资源清理未确认')},
      durationMs:Math.round(performance.now()-start), pageOperations:0, executeAuthorized:false as const};
  }
}
