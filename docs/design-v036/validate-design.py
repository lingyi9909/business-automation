"""Offline design probes only; not production compiler or browser code."""
import copy
import hashlib
import json
from pathlib import Path
from jsonschema import Draft202012Validator as V
p=Path(__file__).resolve().parent
s=json.loads((p/'knowledge.schema.json').read_text(encoding='utf-8'))
w=json.loads((p/'workspace-example.json').read_text(encoding='utf-8'))
V.check_schema(s)
v=V(s)
def check(k,x):V({'$schema':s['$schema'],'$defs':s['$defs'],'$ref':'#/$defs/'+k}).validate(x)
def hash_asset(a):return hashlib.sha256((json.dumps(a,ensure_ascii=False,indent=2)+'\n').encode()).hexdigest()
idx={(a['kind'],a['id'],a['revision']):a for a in w['assets']}
sel={(x['kind'],x['id']):x['revision'] for x in w['candidateSelection']}
assert len(idx)==len(w['assets']) and len(sel)==len(w['candidateSelection'])
assert all((k,i,r) in idx for (k,i),r in sel.items())
assert w['catalog']['active']==w['catalog']['verifiedBusinesses']==[]
for a in w['assets']:
 v.validate(a)
 assert a['systemId']==w['catalog']['systemId'] and a['verification']['gaps']
for k in ['catalog','workspace']:check(k,w[k])
print('PASS schema meta,',len(idx),'assets, workspace/catalog, empty stable catalog')
def get(k,i,r=None):return idx[(k,i,r if r is not None else sel[(k,i)])]
def deref(r):
 a=get(r['kind'],r['id'],r.get('revision'))
 if 'contentHash' in r:assert hash_asset(a)==r['contentHash']
 return a
def refs(x):
 if isinstance(x,dict):
  if set(x) in [{'kind','id'},{'kind','id','revision'},{'kind','id','revision','contentHash'}]:deref(x)
  else:
   for val in x.values():refs(val)
 elif isinstance(x,list):
  for val in x:refs(val)
def marker(page,m):assert m['target'] in deref(page)['data']['locators']
for a in w['assets']:
 d=a['data'];refs(d)
 if a['kind']=='auth':
  l=d['login'];assert all(x in deref(l['page'])['data']['locators'] for x in l['controls'].values())
  if 'captchaReady' in l:marker(l['page'],l['captchaReady'])
  for k in ['success','failure','expired']:
   if k in l:marker(l[k]['page'],l[k]['marker'])
  if d['logout']:
   o=d['logout'];assert o['control'] in deref(o['page'])['data']['locators'];marker(o['success']['page'],o['success']['marker'])
 if a['kind']=='navigation':
  prev=d['entry']
  for n in d['steps']:
   assert n['from']==prev and n['target'] in deref(n['from'])['data']['locators']
   if 'wait' in n:marker(n['to'],n['wait'])
   prev=n['to']
  assert prev==d['exit']
def business_probe(d,inputs):
 page=deref(d['auth'])['data']['login']['success']['page']
 for r in d['navigation']:
  n=deref(r)['data'];assert n['entry']==page;page=n['exit']
 assert page==d['preparePage']
 fs={f['id']:f for f in d['fields']};assert len(fs)==len(d['fields'])
 writes={i for i,f in fs.items() if f['mode']=='write'}
 lookup={x['id'] for x in d.get('lookupInputs',[])}
 expected={x['id'] for x in d.get('expectedInputs',[])}
 assert len(writes|lookup|expected)==len(writes)+len(lookup)+len(expected)
 assert not (lookup|expected)&set(fs) and set(inputs)==writes|lookup|expected
 for f in fs.values():
  if f['mode']=='write':
   c=deref(f['component'])['data'];slots={**c.get('slotDefaults',{}),**f['slots']}
   assert set(slots)==set(c['slots']) and f['type'] in c['fieldTypes']
   assert c['targetSlot'] in slots and c['readback']['targetSlot'] in slots
   if 'dynamic' in c:
    dy=c['dynamic'];assert all(dy[k] in slots for k in ['associationSlot','searchSlot'] if k in dy)
    if dy.get('commitEvidence')=='verified-exact-input':
     assert c['readback']['targetSlot']!=dy['searchSlot']
     assert all(dy['exactInput'][k] in slots for k in ['readySlot','rejectSlot','loadingSlot'] if k in dy['exactInput'])
  else:
   ex=f['observation']['expected']
   if ex['source']!='literal':
    q=ex['parameter'];assert q in inputs
    if q in writes:assert q in f['dependsOn']
    if ex['source']=='mapped':assert sum(m['input']==inputs[q] for m in ex['mapping'])==1
 done,prior,aliases,used=set(),set(),set(),set();pending=None
 stages=d.get('stages') or [{'id':f['id'],'kind':'field','field':f['id'],'page':page,'dependsOn':[]} for f in d['fields']]+[{'id':'verify','kind':'final-readback','fields':list(fs),'page':page,'dependsOn':[]}]
 assert len({st['id'] for st in stages})==len(stages)
 for i,st in enumerate(stages):
  k=st['kind'];assert set(st['dependsOn'])<=prior and st['page']==page
  if pending:assert k=='wait-row' and st['addStage']==pending['id'] and pending['id'] in st['dependsOn']
  if k in ['field','batch']:
   ids=[st['field']] if k=='field' else st['fields']
   assert len(set(ids))==len(ids) and not done.intersection(ids)
   for ident in ids:
    f=fs[ident];assert set(f['dependsOn'])<=done and f.get('page',d['preparePage'])==page
    if k=='batch':assert f['mode']=='write'
    if f.get('rowRef'):assert f['rowRef'] in aliases
   done.update(ids)
  elif k=='click':
   assert st['target'] in deref(page)['data']['locators'];page=st.get('to',page);marker(page,st['wait'])
  elif k=='add-row':
   pd=deref(page)['data'];assert st['target'] in pd['locators'] and st['rowSet'] in pd['formRows']
   assert pd['formRows'][st['rowSet']]['table'] in pd['locators'] and st['alias'] not in used
   used.add(st['alias']);pending=st
  elif k=='wait-row':
   assert pending;aliases.add(pending['alias']);pending=None
  elif k=='final-readback':
   assert i==len(stages)-1 and len(st['fields'])==len(fs) and set(st['fields'])==done==set(fs)
   assert all(f.get('page',d['preparePage'])==page and (not f.get('rowRef') or f['rowRef'] in aliases) for f in fs.values())
  prior.add(st['id'])
 assert pending is None and stages[-1]['kind']=='final-readback'
a,b=(get('business','register-'+i)['data'] for i in ['a','b'])
for name,data in [('register-a',a),('register-b',b)]:business_probe(data,w['exampleInputs'][name]['businessData'])
assert a['auth']==b['auth'] and a['navigation'][0]==b['navigation'][0]
assert {f['component']['id'] for f in a['fields'] if f['mode']=='write'}=={f['component']['id'] for f in b['fields'] if f['mode']=='write'}
print('PASS reference closure, three auth modes, route continuity, shared refs, observation sources, add/wait/row bindings/final coverage')
count=0
def bad(k,i,mutate):
 global count
 x=copy.deepcopy(get(k,i,1));mutate(x);assert not v.is_valid(x),(k,i,'negative accepted');count+=1
def field(x):return next(f for f in x['data']['fields'] if f['id']=='category-name')
def dyn(x):return x['data']['dynamic']
bad('business','register-a',lambda x:x['data'].update(rawCommand='eval'))
bad('business','register-a',lambda x:x['verification'].update(status='VERIFIED'))
bad('business','register-a',lambda x:x['data']['auth'].update(kind='page'))
bad('component','select-type-enter',lambda x:dyn(x).update(inputMode='fill'))
bad('component','select-type-enter',lambda x:dyn(x).update(commitEvidence='unique-exact-active-owner'))
bad('page','form-a',lambda x:x['data'].pop('parent'))
bad('auth','default',lambda x:x['data']['login']['controls'].pop('captcha'))
bad('component','select-type-enter',lambda x:dyn(x).update(closeMode='verified-blur'))
bad('business','register-a',lambda x:field(x).update(component={'kind':'component','id':'text-fill'}))
bad('business','register-a',lambda x:field(x).update(slots={}))
bad('business','register-a',lambda x:field(x)['observation'].update(method='visible'))
bad('business','register-a',lambda x:field(x)['observation'].pop('expected'))
bad('business','register-a',lambda x:field(x)['observation']['expected'].update(mapping=[]))
bad('business','register-a',lambda x:x['data']['stages'][5].update(effect='persistent'))
bad('business','register-a',lambda x:x['data']['stages'][5].pop('alias'))
bad('business','register-a',lambda x:x['data']['stages'][6].update(kind='row-click'))
bad('page','form-a',lambda x:x['data']['formRows']['details']['identity'].update(mode='last-row'))
bad('component','select-exact-input',lambda x:dyn(x).pop('ownerCss'))
bad('component','select-exact-input',lambda x:dyn(x).pop('exactInput'))
bad('component','select-exact-input',lambda x:dyn(x).update(strategy='keyboard'))
bad('component','select-exact-input',lambda x:dyn(x).update(multiple=True))
bad('component','select-exact-input',lambda x:dyn(x)['exactInput'].update(readyMode='marker'))
bad('auth','password-only',lambda x:x['data']['login']['controls'].update(captcha='captcha'))
bad('auth','fixed-captcha',lambda x:x['data']['login']['controls'].update(captchaRequest='captcha-request'))
bad('auth','default',lambda x:x['data']['login'].pop('captchaReady'))
bad('experience','example-note',lambda x:x['data'].update(outcome='SUCCESS'))
bad('experience','example-note',lambda x:x['data']['subject'].pop('contentHash'))
print('PASS',count,'structural negative probes')
for ident in [{'mode':'cell-text-difference','keyCellCss':'.row-id'},{'mode':'unique-feature','featureCss':'.new-line'}]:
 x=copy.deepcopy(get('page','form-a'));x['data']['formRows']['details']['identity']=ident;v.validate(x)
x=copy.deepcopy(get('component','select-exact-input'));dyn(x)['exactInput']={'readyMode':'marker','readySlot':'ready'};x['data']['slots'].append('ready');x['data']['slotDefaults']['ready']={'testid':'ready'};v.validate(x)
print('PASS 3 additional legal structural variants')
def invalid(mutator):
 x=copy.deepcopy(a);mutator(x);check('businessData',x)
 try:business_probe(x,w['exampleInputs']['register-a']['businessData'])
 except (AssertionError,KeyError):return
 raise AssertionError('invalid semantic business accepted')
invalid(lambda x:x['fields'][2]['observation']['expected'].update(parameter='unknown-input'))
invalid(lambda x:x['fields'][2].update(dependsOn=[]))
invalid(lambda x:x['stages'].pop(6))
invalid(lambda x:x['stages'][-1]['fields'].remove('category-name'))
invalid(lambda x:x['fields'][-1].update(rowRef='unbound'))
invalid(lambda x:x['stages'][7].update(fields=['category-name','line-name']))
print('PASS 6 cross-object negative probes')
# Synthetic hash/manifest algebra only; NOT actual evidence.
def digest(x):return hashlib.sha256(json.dumps(x,sort_keys=True,separators=(',',':')).encode()).hexdigest()
asset=get('business','register-a')
content={'kind':'business','id':asset['id'],'revision':asset['revision'],'contentHash':hash_asset(asset)}
ex={'kind':'experience','id':'synthetic-exploration','revision':1,'contentHash':'a'*64}
plan=digest({'compilerVersion':'design-probe','assets':[content],'ir':'synthetic'})
admission=digest({'planDigest':plan,'explorationEvidence':[ex]})
manifest={'schemaVersion':2,'systemId':'demo-system','businessId':'register-a','assets':[content],'explorationEvidence':[ex],'compilerVersion':'design-probe','planDigest':plan,'admissionDigest':admission}
check('candidateManifest',manifest)
check('stableProof',{'businessId':'register-a','admissionDigest':admission,'proof':{'kind':'experience','id':'synthetic-proof','revision':1,'contentHash':'b'*64}})
assert digest({'planDigest':plan,'explorationEvidence':[ex]})==admission and hash_asset(asset)==content['contentHash']
assert digest({'planDigest':plan,'explorationEvidence':[{**ex,'contentHash':'c'*64}]})!=admission
changed=copy.deepcopy(asset);changed['revision']+=1;assert hash_asset(changed)!=content['contentHash']
try:check('candidateManifest',{**manifest,'explorationEvidence':[]})
except Exception:pass
else:raise AssertionError('empty admission evidence accepted')
print('PASS synthetic manifest/proof shape, empty admission rejected, immutable digest input separation')
print('DESIGN PROBES ONLY; no runtime/browser acceptance.')
# Explicit R60 success evidence shape, using synthetic test data only.
ev=copy.deepcopy(get('experience','example-note',1))
ev['verification']={'status':'VERIFIED','gaps':[]}
ev['data'].update({'subject':content,'outcome':'SUCCESS','mode':'DETERMINISTIC','coverage':[{'target':content,'parts':[{'kind':'binding','id':'category-name'},{'kind':'happy-path'}]}],'observedAt':'2026-12-16T00:00:00Z','cliVersion':'synthetic','reportRef':'synthetic-report','reportHash':'d'*64,'planDigest':plan,'admissionDigest':admission})
v.validate(ev)
for key in ['reportHash','admissionDigest','planDigest','coverage']:
 x=copy.deepcopy(ev);x['data'].pop(key);assert not v.is_valid(x)
print('PASS synthetic success evidence structure and 4 missing-proof-field negatives')
