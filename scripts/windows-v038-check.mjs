// V0.3.8-playwright Windows 内网离线环境检查（只读，不下载、不联网）。
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromeExecutable,launchOptions} from './chrome-path.mjs';
const base=process.cwd();
const pkg=JSON.parse(readFileSync(join(base,'package.json'),'utf8'));
const expected={playwright:pkg.dependencies.playwright,'playwright-core':pkg.overrides['playwright-core'],'@playwright/cli':pkg.dependencies['@playwright/cli']};
const versionOf=name=>{try{return JSON.parse(readFileSync(join(base,'node_modules',name,'package.json'),'utf8')).version}catch{return null}};
const chrome=chromeExecutable();
const nodeOk=()=>{const [maj,min]=process.versions.node.split('.').map(Number);return maj>22||maj===22&&min>=16};
const deps=Object.fromEntries(Object.entries(expected).map(([k,v])=>[k,{expected:v,installed:versionOf(k),ok:versionOf(k)===v}]));
const checks={
 node:{ok:nodeOk(),installed:process.versions.node,required:'>=22.16.0'},
 chrome:{ok:!!chrome,path:chrome??null,launchOptions:launchOptions(),note:'优先复用内网已有 Chrome，不下载浏览器'},
 playwrightVersions:{ok:Object.values(deps).every(d=>d.ok),deps},
 cliConfig:{ok:existsSync(join(base,'.playwright','cli.config.json'))},
 opencodeConfig:{ok:existsSync(join(base,'opencode.json'))},
 knowledgeSchema:{ok:existsSync(join(base,'docs','design-v036','knowledge.schema.json'))},
 officialSkill:{ok:existsSync(join(base,'.opencode','skills','playwright-cli','SKILL.md'))},
 businessSkill:{ok:existsSync(join(base,'.opencode','skills','business-lite','SKILL.md'))},
 openCodeCommand:{ok:existsSync(join(base,'.opencode','commands','business-automate.md'))},
 runtime:{ok:existsSync(join(base,'scripts','playwright-runtime.mjs'))&&existsSync(join(base,'scripts','business-lite.mjs'))&&existsSync(join(base,'scripts','chrome-path.mjs'))}
};
if(chrome){try{checks.chrome.version=execFileSync(chrome,['--version'],{encoding:'utf8'}).trim()}catch{checks.chrome.ok=false}}
const ok=Object.values(checks).every(c=>c.ok);
console.log(JSON.stringify({status:ok?'V038_OFFLINE_READY':'V038_OFFLINE_INCOMPLETE',version:'0.3.8-playwright',platform:process.platform,checks},null,2));
process.exitCode=ok?0:1;
