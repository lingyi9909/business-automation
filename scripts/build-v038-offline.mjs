// 构建 V0.3.8-playwright Windows 离线运行包：仅复制核心程序、固定版本依赖与运行配置。
// 绝不打包真实业务知识、测试凭证、报告或用户 Workspace 数据。
import {cpSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const base=process.cwd(),out=join(base,'release','v038-offline');
mkdirSync(out,{recursive:true});
const copy=(src,dst)=>{if(!existsSync(src))throw Error('MISSING_SOURCE:'+src);cpSync(src,dst,{recursive:true,force:true})};
const files=['package.json','package-lock.json','tsconfig.json','AGENTS.md','README.md','opencode.json'];
for(const f of files)copy(join(base,f),join(out,f));
copy(join(base,'scripts'),join(out,'scripts'));
copy(join(base,'dist'),join(out,'dist'));
copy(join(base,'.opencode'),join(out,'.opencode'));
copy(join(base,'.playwright'),join(out,'.playwright'));
copy(join(base,'docs','v038-playwright'),join(out,'docs','v038-playwright'));
// 编译器与资产校验直接读取 docs/design-v036/knowledge.schema.json，必须随包分发。
mkdirSync(join(out,'docs','design-v036'),{recursive:true});
copy(join(base,'docs','design-v036','knowledge.schema.json'),join(out,'docs','design-v036','knowledge.schema.json'));
for(const name of ['playwright','playwright-core','@playwright/cli']){
 copy(join(base,'node_modules',name),join(out,'node_modules',name));
}
// 仅按 package.json 固定版本清单校验，不写入任何真实数据。
const pkg=JSON.parse(readFileSync(join(out,'package.json'),'utf8'));
const manifest={version:'0.3.8-playwright',createdAt:new Date().toISOString(),
 engine:'PLAYWRIGHT_LIBRARY',exploration:'PLAYWRIGHT_CLI',
 pinnedVersions:{playwright:pkg.dependencies.playwright,'playwright-core':pkg.overrides['playwright-core'],'@playwright/cli':pkg.dependencies['@playwright/cli']},
 requires:['Node.js >=22.16.0','Windows 内网已有 Chrome（或 CHROME_PATH 指定）','OpenCode + 内网私有模型'],
 offline:true,windowsIntranetVerified:false};
writeFileSync(join(out,'VERSION.json'),JSON.stringify(manifest,null,2)+'\n');
writeFileSync(join(out,'使用说明.md'),[
 '# Business Automation V0.3.8-playwright Windows 离线运行包','',
 '1. 将本目录完整复制到 Windows 内网机器，保持 node_modules 与 scripts 同级。',
 '2. 确认 Node.js >= 22.16.0 与内网已有 Chrome；如不在默认安装路径，设置 CHROME_PATH（或 BA_CHROME_PATH），CLI 探索、Library 执行与 T01 预检自动使用同一路径。',
 '3. 运行 `scripts\\windows-v038-start.cmd version` 做离线环境检查，输出 V038_OFFLINE_READY 即通过。',
 '4. 通过 OpenCode 加载 `.opencode/commands/business-automate.md` 与 business-lite / playwright-cli Skill，',
 '   在 /business-automate 中提供业务名称、操作需求、测试数据与本次登录信息。',
 '5. 无需访问 GitHub、npm 公共仓库或外网模型 API；不下载浏览器。',
 '6. 仅操作授权测试环境，终点 FORM_READY；禁止保存、提交、审批。',
 '7. 真实知识与凭证仅存于内网 Workspace，不随本包分发。','',
 '> 已知待验证：本包尚未在真实 Windows 内网完成端到端验证，结果见 docs/v038-playwright/report.md。'
].join('\n')+'\n');
console.log(JSON.stringify({status:'OFFLINE_PACKAGE_BUILT',path:out,manifest},null,2));
