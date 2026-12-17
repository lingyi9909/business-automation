import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
const out=mkdtempSync(join(tmpdir(),'business-build-'));
function hashes(root,sub='') {
  const result={};
  for(const e of readdirSync(join(root,sub),{withFileTypes:true})) {
    const p=join(sub,e.name);
    if(e.isDirectory())Object.assign(result,hashes(root,p));
    else if(e.isFile())result[p.replaceAll('\\','/')]=createHash('sha256').update(readFileSync(join(root,p))).digest('hex');
    else throw Error('unexpected file type');
  }
  return result;
}
try {
  const p=spawnSync(process.execPath,[resolve('node_modules/typescript/bin/tsc'),'-p','tsconfig.json','--outDir',out],{stdio:'inherit'});
  if(p.status!==0)throw Error('independent build failed');
  const a=hashes('dist'),b=hashes(out),all=[...new Set([...Object.keys(a),...Object.keys(b)])].sort();
  let mismatch=0;
  for(const path of all) {
    if(a[path]!==b[path]){mismatch++;console.error('DIFF',path);}
    else console.log('MATCH',path,a[path]);
  }
  console.log(`Build consistency: ${all.length-mismatch}/${all.length} files match; ${mismatch} differences`);
  if(mismatch)process.exitCode=1;
} finally {rmSync(out,{recursive:true,force:true});}
