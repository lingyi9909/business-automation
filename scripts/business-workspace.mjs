// Local-only immutable workspace, full-byte migration/backup. No browser or model.
import * as fs from 'node:fs';
import path from 'node:path';
import {homedir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {fail,validateStructure,validateAsset} from './business-knowledge-schema.mjs';
export const hash=b=>createHash('sha256').update(b).digest('hex');
export const idOk=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(s)&&! /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(s);
export const assetDirs={auth:'auth',navigation:'navigation',page:'pages',component:'components',business:'businesses',experience:'experience'};
const MAX=16*1024*1024;
const canonical=p=>path.resolve(p);
const inside=(a,b)=>{const rel=path.relative(a,b);return rel===''||!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)};
function segment(s){if(!s||s==='.'||s==='..'||/[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(s)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s))fail('UNSAFE_ASSET_PATH')}
export function safePath(p){p=canonical(p);const root=path.parse(p).root;let cur=root;for(const s of p.slice(root.length).split(path.sep).filter(Boolean)){segment(s);cur=path.join(cur,s);try{if(fs.lstatSync(cur).isSymbolicLink())fail('UNSAFE_ASSET_PATH')}catch(e){if(e.code!=='ENOENT')throw e}}return p}
const exists=p=>fs.existsSync(p);
function directory(p){p=safePath(p);if(!fs.lstatSync(p).isDirectory())fail('UNSAFE_ASSET_PATH');return p}
export function readBytes(p){p=safePath(p);const st=fs.lstatSync(p);if(!st.isFile()||st.size>MAX)fail('UNSAFE_ASSET_PATH');return fs.readFileSync(p)}
// JSON.parse silently accepts duplicate keys. Reject duplicates with a bounded structural scan.
export function parseJson(bytes){if(bytes.length>2*1024*1024)fail('KNOWLEDGE_JSON_TOO_LARGE');let s;try{s=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{fail('KNOWLEDGE_JSON_INVALID')}let i=0;const ws=()=>{while(/\s/.test(s[i]??'')&&i<s.length)i++};
 const str=()=>{const start=i++;while(i<s.length){const c=s[i++];if(c==='\\')i++;else if(c==='"')return JSON.parse(s.slice(start,i))}fail('KNOWLEDGE_JSON_INVALID')};
 function scan(depth){if(depth>60)fail('KNOWLEDGE_DEPTH_EXCEEDED');ws();if(s[i]==='{'){i++;const seen=new Set();ws();if(s[i]==='}'){i++;return}while(i<s.length){ws();if(s[i]!=='"')fail('KNOWLEDGE_JSON_INVALID');const k=str();if(seen.has(k))fail('KNOWLEDGE_CONFLICT');seen.add(k);ws();if(s[i++]!==':')fail('KNOWLEDGE_JSON_INVALID');scan(depth+1);ws();const c=s[i++];if(c==='}')return;if(c!==',')fail('KNOWLEDGE_JSON_INVALID')}}else if(s[i]==='['){i++;ws();if(s[i]===']'){i++;return}while(i<s.length){scan(depth+1);ws();const c=s[i++];if(c===']')return;if(c!==',')fail('KNOWLEDGE_JSON_INVALID')}}else if(s[i]==='"')str();else{const m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(s.slice(i));if(!m)fail('KNOWLEDGE_JSON_INVALID');i+=m[0].length}}
 try{scan(0);ws();if(i!==s.length)fail('KNOWLEDGE_JSON_INVALID');return JSON.parse(s)}catch(e){if(e.code)throw e;fail('KNOWLEDGE_JSON_INVALID')}
}
export const readJson=p=>parseJson(readBytes(p));
const json=o=>Buffer.from(JSON.stringify(o,null,2)+'\n','utf8');
const mkdir=p=>{safePath(p);fs.mkdirSync(p,{recursive:true});directory(p)};
function writeNew(p,b){mkdir(path.dirname(p));safePath(p);const temp=p+'.tmp-'+randomUUID();try{fs.writeFileSync(temp,b,{flag:'wx',mode:0o600});fs.linkSync(temp,p)}finally{if(exists(temp))fs.unlinkSync(temp)}}
// A single local writer; no silent stale-lock removal. Backup excludes the lock itself.
function withLock(root,fn){const lock=path.join(requireWorkspace(root),'.maintenance-lock');try{fs.mkdirSync(lock)}catch(e){if(e.code==='EEXIST')fail('WORKSPACE_BUSY');throw e}try{return fn()}finally{fs.rmdirSync(lock)}}
export function workspacePath(env=process.env){return safePath(env.BA_WORKSPACE||(process.platform==='win32'?path.join(env.LOCALAPPDATA||homedir(),'BusinessAutomation','workspace'):path.join(homedir(),'.business-automation','workspace')))}
export function initWorkspace(root,installation){root=safePath(root);if(installation&&(inside(canonical(installation),root)||inside(root,canonical(installation))))fail('WORKSPACE_INSIDE_INSTALLATION');if(exists(root)){directory(root);if(exists(path.join(root,'workspace.json')))return requireWorkspace(root);if(fs.readdirSync(root).length)fail('WORKSPACE_NOT_EMPTY')}mkdir(root);writeNew(path.join(root,'workspace.json'),json({schemaVersion:2}));for(const dir of ['systems','legacy','reports','backups'])mkdir(path.join(root,dir));return root}
export function requireWorkspace(root){root=directory(root);validateStructure(readJson(path.join(root,'workspace.json')),'workspace');return root}
export function activeWorkspace(base,env=process.env){const p=workspacePath(env);if(env.BA_WORKSPACE||exists(path.join(p,'workspace.json'))){const root=requireWorkspace(p);if(inside(canonical(base),root)||inside(root,canonical(base)))fail('WORKSPACE_INSIDE_INSTALLATION');return root}return null}
export function legacyBase(base,env=process.env){const w=activeWorkspace(base,env);if(!w)return base;const legacy=path.join(w,'legacy');if(!exists(path.join(legacy,'business-assets','local')))fail('LEGACY_ASSETS_NOT_MIGRATED');return legacy}
export function workspaceStatus(root){root=requireWorkspace(root);return {status:'WORKSPACE_READY',root,schemaVersion:2,legacyPresent:exists(path.join(root,'legacy','business-assets','local')),systems:exists(path.join(root,'systems'))?fs.readdirSync(directory(path.join(root,'systems'))).filter(idOk):[],executionAuthorized:false}}
function walk(root,{exclude=[]}={}){root=directory(root);const out=[],dirs=[],fold=new Set();let total=0;function recurse(dir,rel=''){for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))){segment(entry.name);const name=rel?rel+'/'+entry.name:entry.name;if(exclude.includes(name))continue;const key=name.normalize('NFC').toLowerCase();if(fold.has(key))fail('WORKSPACE_PATH_CONFLICT');fold.add(key);const p=path.join(dir,entry.name);safePath(p);if(entry.isDirectory()){dirs.push(name);recurse(p,name)}else if(entry.isFile()){const b=readBytes(p);total+=b.length;if(out.length>=10000||total>512*1024*1024)fail('WORKSPACE_SIZE_LIMIT');out.push({path:name,size:b.length,sha256:hash(b)})}else fail('UNSAFE_ASSET_PATH')}}recurse(root);return {files:out.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0),dirs:dirs.sort()}}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function transfer(src,dst,manifest){mkdir(dst);for(const rel of manifest.dirs)mkdir(path.join(dst,...rel.split('/')));for(const f of manifest.files){const b=readBytes(path.join(src,...f.path.split('/')));if(hash(b)!==f.sha256||b.length!==f.size)fail('WORKSPACE_SOURCE_CHANGED');writeNew(path.join(dst,...f.path.split('/')),b)}if(!equal(walk(dst),manifest))fail('WORKSPACE_HASH_MISMATCH')}
function atomicCopy(src,dst,manifest){dst=safePath(dst);if(inside(src,dst)||inside(dst,src))fail('WORKSPACE_PATH_CONFLICT');if(exists(dst))fail('WORKSPACE_DESTINATION_EXISTS');mkdir(path.dirname(dst));const temp=dst+'.tmp-'+randomUUID();try{transfer(src,temp,manifest);if(!equal(walk(src),manifest))fail('WORKSPACE_SOURCE_CHANGED');if(exists(dst))fail('WORKSPACE_DESTINATION_EXISTS');fs.renameSync(temp,dst)}finally{if(exists(temp))fs.rmSync(temp,{recursive:true,force:true})}}
export function migrateLegacy(root,source,options={}){return withLock(root,()=>migrateLegacyLocked(root,source,options))}
function migrateLegacyLocked(root,source,{dryRun=false}={}){root=requireWorkspace(root);source=directory(source);const target=path.join(root,'legacy','business-assets','local');if(inside(root,source)||inside(source,root))fail('WORKSPACE_PATH_CONFLICT');const m=walk(source);const result={files:m.files.length,markdown:m.files.filter(f=>/\.md$/i.test(f.path)).length,manifest:m,executionAuthorized:false};if(exists(target)){if(!equal(walk(target),m))fail('WORKSPACE_MIGRATION_CONFLICT');return {...result,status:'ALREADY_MIGRATED'}}if(dryRun)return {...result,status:'MIGRATION_PREVIEW'};atomicCopy(source,target,m);return {...result,status:'MIGRATED'}}
export function migrateNotes(root,source,name){return withLock(root,()=>migrateNotesLocked(root,source,name))}
function migrateNotesLocked(root,source,name){root=requireWorkspace(root);if(!idOk(name))fail('INVALID_ASSET_ID');source=directory(source);if(inside(root,source)||inside(source,root))fail('WORKSPACE_PATH_CONFLICT');const dst=path.join(root,'legacy','notes',name),m=walk(source);if(exists(dst)){if(!equal(walk(dst),m))fail('WORKSPACE_MIGRATION_CONFLICT');return {status:'ALREADY_MIGRATED',manifest:m}}atomicCopy(source,dst,m);return {status:'NOTES_MIGRATED',manifest:m}}
export function backupWorkspace(root,dst){return withLock(root,()=>backupWorkspaceLocked(root,dst))}
function backupWorkspaceLocked(root,dst){root=requireWorkspace(root);dst=safePath(dst);if(inside(root,dst)&&(!inside(path.join(root,'backups'),dst)||dst===path.join(root,'backups'))||inside(dst,root))fail('WORKSPACE_PATH_CONFLICT');if(exists(dst))fail('WORKSPACE_DESTINATION_EXISTS');const m=walk(root,{exclude:['backups','.maintenance-lock']});mkdir(path.dirname(dst));const temp=dst+'.tmp-'+randomUUID();try{mkdir(temp);transfer(root,path.join(temp,'data'),m);writeNew(path.join(temp,'manifest.json'),json(m));if(!equal(walk(root,{exclude:['backups','.maintenance-lock']}),m))fail('WORKSPACE_SOURCE_CHANGED');if(exists(dst))fail('WORKSPACE_DESTINATION_EXISTS');fs.renameSync(temp,dst)}finally{if(exists(temp))fs.rmSync(temp,{recursive:true,force:true})}return {status:'BACKUP_CREATED',files:m.files.length}}
export function restoreWorkspace(backup,dst,installation){backup=directory(backup);dst=safePath(dst);if(installation&&(inside(canonical(installation),dst)||inside(dst,canonical(installation))))fail('WORKSPACE_INSIDE_INSTALLATION');const source=directory(path.join(backup,'data')),m=walk(source);if(!equal(m,readJson(path.join(backup,'manifest.json'))))fail('WORKSPACE_HASH_MISMATCH');requireWorkspace(source);atomicCopy(source,dst,m);return {status:'RESTORED',files:m.files.length,root:dst}}
export function systemRoot(root,id){if(!idOk(id))fail('INVALID_ASSET_ID');return safePath(path.join(requireWorkspace(root),'systems',id))}
export function readCatalog(root,id){const p=path.join(systemRoot(root,id),'catalog.json'),c=readJson(p);validateStructure(c,'catalog');if(c.systemId!==id)fail('KNOWLEDGE_CROSS_SYSTEM');const keys=c.active.map(x=>x.kind+':'+x.id);if(new Set(keys).size!==keys.length||new Set(c.verifiedBusinesses.map(x=>x.businessId)).size!==c.verifiedBusinesses.length||new Set((c.revokedEvidence??[]).map(x=>x.id+':'+x.revision)).size!==(c.revokedEvidence??[]).length||c.verifiedBusinesses.some(x=>!c.active.some(y=>y.kind==='business'&&y.id===x.businessId)))fail('KNOWLEDGE_CONFLICT');return c}
export function initSystem(root,id){return withLock(root,()=>initSystemLocked(root,id))}
function initSystemLocked(root,id){const p=systemRoot(root,id);mkdir(p);const c=path.join(p,'catalog.json');if(!exists(c))writeNew(c,json({schemaVersion:2,systemId:id,generation:1,active:[],verifiedBusinesses:[]}));return readCatalog(root,id)}
export function revisionPath(root,system,kind,id,rev,candidate=false){if(!Object.hasOwn(assetDirs,kind)||!idOk(id)||!Number.isSafeInteger(rev)||rev<1||rev>2147483647)fail('INVALID_ASSET_ID');return safePath(path.join(systemRoot(root,system),...(candidate?['candidates']:[]),assetDirs[kind],id,'r'+rev+'.json'))}
export function putCandidate(root,system,bytes){return withLock(root,()=>putCandidateLocked(root,system,bytes))}
function putCandidateLocked(root,system,bytes){const a=validateAsset(parseJson(bytes));if(a.systemId!==system)fail('KNOWLEDGE_CROSS_SYSTEM');initSystemLocked(root,system);const target=revisionPath(root,system,a.kind,a.id,a.revision,a.kind!=='experience'),other=revisionPath(root,system,a.kind,a.id,a.revision,false);for(const p of new Set([target,other]))if(exists(p)&&!readBytes(p).equals(bytes))fail('KNOWLEDGE_REVISION_IMMUTABLE');if(!exists(target)&&!exists(other))writeNew(target,bytes);return {status:'CANDIDATE_STORED',kind:a.kind,id:a.id,revision:a.revision,contentHash:hash(bytes),executionAuthorized:false}}

// M4 immutable local record storage. Reuses the existing writer lock and byte policy.
export function putLocalRecord(root,system,kind,id,bytes,{exclusive=false}={}){
 if(!['manifest','report'].includes(kind)||kind==='manifest'&&!/^[a-f0-9]{64}$/.test(id)||kind==='report'&&!idOk(id))fail('INVALID_ASSET_ID');
 return withLock(root,()=>{
  requireWorkspace(root);
  const p=kind==='manifest'?path.join(systemRoot(root,system),'manifests',id+'.json'):path.join(root,'reports',id+'.json');
  const b=Buffer.from(bytes);const v=parseJson(b);
  if(kind==='manifest'){validateStructure(v,'candidateManifest');if(v.systemId!==system||v.admissionDigest!==id)fail('KNOWLEDGE_CONFLICT')}
  else if(v.systemId!==system)fail('KNOWLEDGE_CROSS_SYSTEM');
  if(exists(p)){if(exclusive)fail('KNOWLEDGE_RECORD_ALREADY_EXISTS');if(!readBytes(p).equals(b))fail('KNOWLEDGE_REVISION_IMMUTABLE')}else writeNew(p,b);
  return {contentHash:hash(b)};
 })
}

// Atomically replace the active pointer only after all immutable bytes exist.
// Failed writes may leave unreferenced history, never a partially active Catalog.
function commitCatalogLocked(root,system,{expectedGeneration,expectedHash,next,refs=[]}){
  const dir=systemRoot(root,system),p=path.join(dir,'catalog.json'),raw=readBytes(p),current=readCatalog(root,system);
  if(current.generation!==expectedGeneration||hash(raw)!==expectedHash)fail('KNOWLEDGE_CATALOG_CHANGED');
  validateStructure(next,'catalog');
  if(next.systemId!==system||next.generation!==current.generation+1)fail('KNOWLEDGE_CONFLICT');
  const keys=next.active.map(x=>x.kind+':'+x.id);
  if(new Set(keys).size!==keys.length||new Set(next.verifiedBusinesses.map(x=>x.businessId)).size!==next.verifiedBusinesses.length||next.verifiedBusinesses.some(x=>!next.active.some(y=>y.kind==='business'&&y.id===x.businessId)))fail('KNOWLEDGE_CONFLICT');
  for(const ref of refs){
   validateStructure(ref,'contentRef');
   if(!next.active.some(x=>x.kind===ref.kind&&x.id===ref.id&&x.revision===ref.revision))fail('KNOWLEDGE_CONFLICT');
   const dst=revisionPath(root,system,ref.kind,ref.id,ref.revision),src=revisionPath(root,system,ref.kind,ref.id,ref.revision,true);
   const paths=[dst,src].filter(exists);if(!paths.length)fail('KNOWLEDGE_REFERENCE_MISSING');
   const bytes=readBytes(paths[0]);if(hash(bytes)!==ref.contentHash||paths.some(x=>!readBytes(x).equals(bytes)))fail('KNOWLEDGE_HASH_MISMATCH');
   const a=validateAsset(parseJson(bytes));if(a.systemId!==system||a.kind!==ref.kind||a.id!==ref.id||a.revision!==ref.revision)fail('KNOWLEDGE_CONFLICT');
   if(!exists(dst))writeNew(dst,bytes);
  }
  // Ensure every active revision has a real stable file, including unchanged references.
  for(const r of next.active){const a=validateAsset(readJson(revisionPath(root,system,r.kind,r.id,r.revision)));if(a.systemId!==system||a.kind!==r.kind||a.id!==r.id||a.revision!==r.revision)fail('KNOWLEDGE_CONFLICT')}
  const history=path.join(dir,'catalog-history','g'+current.generation+'.json');
  if(exists(history)){if(!readBytes(history).equals(raw))fail('KNOWLEDGE_REVISION_IMMUTABLE')}else writeNew(history,raw);
  const temp=p+'.tmp-'+randomUUID();try{
   fs.writeFileSync(temp,json(next),{flag:'wx',mode:0o600});
   const fd=fs.openSync(temp,'r+');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
   if(!readBytes(p).equals(raw))fail('KNOWLEDGE_CATALOG_CHANGED');
   fs.renameSync(temp,p);
  }finally{if(exists(temp))fs.unlinkSync(temp)}
  return readCatalog(root,system);
}
export function updateCatalog(root,system,spec){return withLock(root,()=>commitCatalogLocked(root,system,spec))}

// V0.3.7-lite: minimal per-business verified closure index. Unlike M4's
// manifest/proof/experience chain, this holds only exact contentRefs that have
// already passed deterministic execution, plus a pending flag for shared reuse.
export function litePath(root,system){return path.join(systemRoot(root,system),'lite.json')}
export function readLite(root,system){
 const p=litePath(root,system);
 if(!exists(p))return {schemaVersion:3,systemId:system,generation:1,businesses:{}};
 const v=parseJson(readBytes(p));
 if(!v||typeof v!=='object'||v.schemaVersion!==3||v.systemId!==system||!Number.isSafeInteger(v.generation)||v.generation<1||!v.businesses||typeof v.businesses!=='object'||Array.isArray(v.businesses))fail('KNOWLEDGE_LITE_INVALID');
 return v;
}
const writeAtomic=(p,b)=>{const temp=p+'.tmp-'+randomUUID();try{
 fs.writeFileSync(temp,b,{flag:'wx',mode:0o600});
 const fd=fs.openSync(temp,'r+');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 fs.renameSync(temp,p);
}finally{if(exists(temp))fs.unlinkSync(temp)}};
export function updateLite(root,system,{expectedGeneration,lite,refs=[]}){
 return withLock(root,()=>{
  const dir=systemRoot(root,system),p=path.join(dir,'catalog.json'),raw=readBytes(p),current=readCatalog(root,system);
  const lp=litePath(root,system),lraw=exists(lp)?readBytes(lp):null,stored=lraw?parseJson(lraw):null;
  if(current.generation!==expectedGeneration)fail('KNOWLEDGE_CATALOG_CHANGED');
  if(lite.systemId!==system||lite.schemaVersion!==3)fail('KNOWLEDGE_LITE_INVALID');
  if(stored&&stored.generation!==expectedGeneration)fail('KNOWLEDGE_LITE_INVALID');
  const active=new Map(current.active.map(x=>[x.kind+':'+x.id,x]));
  for(const ref of refs){validateStructure(ref,'contentRef');active.set(ref.kind+':'+ref.id,{kind:ref.kind,id:ref.id,revision:ref.revision})}
  const next={...current,generation:current.generation+1,active:[...active.values()].sort((a,b)=>(a.kind+':'+a.id)<(b.kind+':'+b.id)?-1:1)};
  const nextLite={...lite,generation:current.generation+1};
  // 先把 Lite 新字节落临时文件，再提交 Catalog；若任一保存环节失败，
  // 回滚 Catalog 到原有效字节，保证 Catalog 与 Lite 不会处于半生效状态。
  const temp=lp+'.tmp-'+randomUUID();
  try{
   fs.writeFileSync(temp,json(nextLite),{flag:'wx',mode:0o600});
   const fd=fs.openSync(temp,'r+');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  }catch(e){if(exists(temp))fs.unlinkSync(temp);throw e}
  let updated;
  try{
   updated=commitCatalogLocked(root,system,{expectedGeneration,expectedHash:hash(raw),next,refs});
   if(lraw&&!readBytes(lp).equals(lraw))fail('KNOWLEDGE_LITE_INVALID');
   fs.renameSync(temp,lp);
  }catch(e){
   try{if(!readBytes(p).equals(raw))writeAtomic(p,raw)}
   catch{fail('KNOWLEDGE_LITE_ROLLBACK_FAILED')}
   throw e;
  }finally{if(exists(temp))fs.unlinkSync(temp)}
  return {catalog:updated,lite:readLite(root,system)};
 })
}
export function readHistoricalCatalog(root,system,generation){
 if(!Number.isSafeInteger(generation)||generation<1)fail('INVALID_ARGUMENTS');
 const c=readJson(path.join(systemRoot(root,system),'catalog-history','g'+generation+'.json'));
 validateStructure(c,'catalog');if(c.systemId!==system||c.generation!==generation)fail('KNOWLEDGE_CONFLICT');return c;
}
