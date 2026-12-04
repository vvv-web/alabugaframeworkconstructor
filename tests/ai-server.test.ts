import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer,type Server} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import lock from '../config/model-lock.json';
async function listen(s:Server){await new Promise<void>(r=>s.listen(0,'127.0.0.1',r));return (s.address() as {port:number}).port}
test('local service validates origin, budget, serial execution, installed model selection and default model pin',async()=>{
 let busyResponse=false,last:any,memoryError=false,pinned=false,defaultInstalled=true;
 const alternative='test-model:latest';
 const upstream=createServer(async(req,res)=>{
  res.setHeader('content-type','application/json');
  if(req.url==='/api/version'){res.end(JSON.stringify({version:pinned?lock.ollama:'test'}));return}
  if(req.url==='/api/tags'){res.end(JSON.stringify({models:[...(defaultInstalled?[{name:lock.model,digest:pinned?lock.digest:'test-only'}]:[]),{name:alternative,digest:'alternative-digest'}]}));return}
  if(req.url==='/api/ps'){res.end(JSON.stringify({models:[]}));return}
  let body='';for await(const b of req)body+=b;last=JSON.parse(body);if(memoryError){res.statusCode=500;res.end(JSON.stringify({error:'out of memory'}));return}busyResponse=true;await new Promise(r=>setTimeout(r,150));busyResponse=false;res.end(JSON.stringify({message:{content:'{"commands":[]}'},done_reason:'stop',prompt_eval_count:8,eval_count:8}));
 });
 const upstreamPort=await listen(upstream),probe=createServer(),port=await listen(probe);await new Promise<void>(r=>probe.close(()=>r()));const dir=await mkdtemp(join(tmpdir(),'af-ai-test-'));
 const child=spawn(process.execPath,['--import','tsx','apps/ai-server/src/ai-server.ts'],{windowsHide:true,stdio:['ignore','ignore','pipe'],env:{...process.env,AF_AI_ENFORCE_LOCK:'1',AF_AI_PORT:String(port),AF_OLLAMA_PORT:String(upstreamPort),AF_AI_ARTIFACT_DIR:dir,AF_AI_STATE_DIR:dir}}),base=`http://127.0.0.1:${port}`;
 let startupError='';child.stderr?.on('data',chunk=>startupError+=chunk.toString());
 const exited=new Promise<void>(resolve=>child.once('exit',()=>resolve()));
 try{
  for(let i=0;i<60;i++){if(child.exitCode!==null)throw new Error('AI test service exited: '+startupError);try{if((await fetch(base+'/api/ai/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,50))}
  assert.equal((await fetch(base+'/api/ai/health')).status,200);
  const mismatch=await (await fetch(base+'/api/ai/readiness')).json();
  assert.equal(mismatch.ready,false);
  assert.equal(mismatch.reason,'pin-mismatch');
  assert.deepEqual(mismatch.ollama,{reachable:true,version:'test'});
  assert.deepEqual(mismatch.models.map((m:{name:string})=>m.name),[lock.model,alternative]);
  const send=(body:unknown)=>fetch(base+'/api/ai/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await send({system:'ok',prompt:'x',format:{}})).status,502);
  const catalog=await (await fetch(base+'/api/ai/models')).json();
  assert.equal(catalog.defaultModel,lock.model);
  assert.equal(catalog.models[1].name,alternative);
  const chosen=await (await fetch(base+'/api/ai/readiness?model='+alternative)).json();
  assert.equal(chosen.ready,true);
  assert.equal(chosen.model,alternative);
  const altResponse=await send({system:'ok',prompt:'x',format:{},model:alternative});
  assert.equal(altResponse.status,200);
  assert.equal(last.model,alternative);
  assert.equal((await altResponse.json()).telemetry.digest,'alternative-digest');
  pinned=true;
  const ready=await (await fetch(base+'/api/ai/readiness')).json();
  assert.equal(ready.ready,true);
  assert.deepEqual(ready.ollama,{reachable:true,version:lock.ollama});
  assert.equal(ready.reason,undefined);
  assert.equal((await fetch(base+'/api/ai/status',{headers:{origin:'https://untrusted.invalid'}})).status,403);
  for(const body of ['{','','null','[]','true','42','"text"','{"system":"ok","prompt":"x","format":[]}']){
   const invalid=await fetch(base+'/api/ai/generate',{method:'POST',headers:{'content-type':'application/json'},body});
   assert.equal(invalid.status,400,`Invalid JSON request: ${body}`);
   assert.equal((await invalid.json()).error,'Некорректный запрос');
  }
  assert.equal((await send({system:'ok',prompt:'x',format:{},model:'other'})).status,400);
  for(const model of ['',null,42,{},'bad model'])assert.equal((await send({system:'ok',prompt:'x',format:{},model})).status,400);
  assert.equal((await send({system:'ok',prompt:'x',format:{},options:{num_ctx:99999}})).status,400);
  assert.equal((await fetch(base+'/api/ai/readiness?model=bad%20model')).status,400);
  const missing=await (await fetch(base+'/api/ai/readiness?model=other')).json();
  assert.equal(missing.ready,false);
  assert.equal(missing.reason,'model-missing');
  await writeFile(join(dir,'bootstrap.json'),JSON.stringify({stage:'downloading',message:'Preparing model'}));
  const initializing=await (await fetch(base+'/api/ai/readiness')).json();
  assert.equal(initializing.ready,false);
  assert.equal(initializing.activePreparation,'downloading');
  assert.equal(initializing.reason,'preparation');
  assert.equal((await send({system:'ok',prompt:'x',format:{}})).status,502);
  assert.equal((await (await fetch(base+'/api/ai/readiness?model='+alternative)).json()).ready,true);
  assert.equal((await send({system:'ok',prompt:'x',format:{},model:alternative})).status,200);
  await writeFile(join(dir,'bootstrap.json'),JSON.stringify({stage:'ready',message:'Ready'}));
  assert.equal((await send({system:'ok',prompt:'я'.repeat(12000),format:{}})).status,413);
  const first=send({system:'ok',prompt:'hello',format:{type:'object'}});for(let i=0;i<30&&!busyResponse;i++)await new Promise(r=>setTimeout(r,5));
  assert.equal((await send({system:'ok',prompt:'hello',format:{type:'object'}})).status,409);assert.equal((await first).status,200);
  assert.equal(last.model,'qwen3.5:2b');assert.equal(last.think,false);assert.equal(last.options.num_ctx,4096);assert.equal(last.options.num_gpu,99);assert.equal(last.stream,false);
  defaultInstalled=false;
  const noDefault=await (await fetch(base+'/api/ai/readiness')).json();
  assert.equal(noDefault.ready,false);
  assert.equal(noDefault.reason,'model-missing');
  assert.deepEqual(noDefault.models.map((m:{name:string})=>m.name),[alternative]);
  assert.equal((await send({system:'ok',prompt:'x',format:{},model:alternative})).status,200);
  assert.equal(last.model,alternative);
  defaultInstalled=true;
  assert.equal((await fetch(base+'/api/ai/unknown')).status,404);
  memoryError=true;const oom=await send({system:'ok',prompt:'hello',format:{type:'object'}});assert.equal(oom.status,502);assert.match((await oom.json()).error,/Недостаточно памяти/);
  upstream.closeAllConnections();await new Promise<void>(r=>upstream.close(()=>r()));const stopped=await fetch(base+'/api/ai/status');assert.equal(stopped.status,503);assert.match((await stopped.json()).error,/Ollama недоступна/);
  assert.equal((await fetch(base+'/api/ai/health')).status,200);
  const offline=await (await fetch(base+'/api/ai/readiness')).json();
  assert.equal(offline.ready,false);
  assert.equal(offline.reason,'ollama-unavailable');
  assert.deepEqual(offline.ollama,{reachable:false});
  assert.match(offline.error,/Ollama недоступна/);
  assert.doesNotMatch(offline.error,/TypeError|fetch failed/);
 }finally{if(child.exitCode===null)child.kill();await exited;upstream.closeAllConnections();await new Promise<void>(r=>upstream.close(()=>r()));await rm(dir,{recursive:true,force:true})}
});
