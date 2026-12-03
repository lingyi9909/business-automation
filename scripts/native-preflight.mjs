// 专用本地诊断命令，仅允许由授权操作人员运行。不是业务执行入口。
import { readLimited } from '../dist/config.js';
import { collectNativeHelp } from '../dist/native-preflight.js';
import { isAbsolute } from 'node:path';
import { lstatSync } from 'node:fs';
const args = process.argv.slice(2);
try {
  if (args.length !== 1 || !isAbsolute(args[0]) || !args[0].endsWith('.local.json') || !lstatSync(args[0]).isFile()) throw Error('policy');
  const policy = JSON.parse(readLimited(args[0], 8192).toString('utf8'));
  const result = await collectNativeHelp(policy);
  // 输出包含帮助原文，只能在本地保存；不生成可上传的能力认证。
  console.log(JSON.stringify({localOnly:true, capabilityCertification:false, ...result},null,2));
  if (result.status !== 'PROBED') process.exitCode = 1;
} catch {
  console.error(JSON.stringify({error:'LOCAL_APPROVAL_REQUIRED',executeAuthorized:false}));
  process.exitCode = 2;
}
