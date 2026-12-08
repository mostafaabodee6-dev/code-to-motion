import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import { Client } from '../npm/node_modules/@modelcontextprotocol/sdk/dist/esm/client/index.js';
import { StdioClientTransport } from '../npm/node_modules/@modelcontextprotocol/sdk/dist/esm/client/stdio.js';
import { ElicitRequestSchema } from '../npm/node_modules/@modelcontextprotocol/sdk/dist/esm/types.js';
const CLI=path.resolve('npm/skilo.mjs'), ID='01-skill-skills-pdf-skill-md';
async function session({approve,dir=fs.mkdtempSync(path.join(os.tmpdir(),'skilo-mcp-')),capable=true,packed=false}={}) {
 const client=new Client({name:'skilo-test',version:'1.0.0'},{capabilities:capable?{elicitation:{form:{}}}:{}});
 let prompts=[];
 if(capable)client.setRequestHandler(ElicitRequestSchema,async request=>{prompts.push(request.params);return approve?await approve(request,dir):{action:'decline'};});
 const transport=new StdioClientTransport({command:packed?'npx':process.execPath,args:packed?['--yes','--ignore-scripts','--package='+path.resolve('cli/getskilo-2.1.0.tgz'),'skilo','mcp','--project',dir]:[CLI,'mcp','--project',dir],env:{...process.env,SKILO_URL:process.env.SKILO_URL||'http://localhost:8799'},stderr:'pipe'});
 let errors='';transport.stderr?.on('data',chunk=>{errors=(errors+chunk.toString()).slice(-4000);});
 try{await client.connect(transport);}catch(error){throw Error(error.message+' '+errors);}
 return {client,dir,prompts,call:(name,args={})=>client.callTool({name,arguments:args}),close:()=>client.close()};
}
const exists=(dir)=>fs.existsSync(path.join(dir,'.agents/skills/pdf/SKILL.md'));
test('local stdio combines nine catalog tools with approval-gated write tools; model arguments cannot authorize writes',async()=>{
 const s=await session();try {
  const tools=(await s.client.listTools()).tools;
  assert.equal(tools.length,14);assert.equal(tools.find(t=>t.name==='install_skill').annotations.readOnlyHint,false);
  assert.equal((await s.call('search_skills',{query:'pdf',limit:1})).isError,false);
  const plan=await s.call('preview_local_change',{action:'install',id:ID,tool:'cursor'});
  assert.equal(plan.isError,false);assert.match(plan.structuredContent.plan_sha256,/^[a-f0-9]{64}$/);assert.equal(exists(s.dir),false);
  assert.equal((await s.call('install_skill',{id:ID,tool:'cursor',approve:true})).isError,true);
  assert.equal(s.prompts.length,0);assert.equal(exists(s.dir),false);
  for(const result of [{action:'decline'},{action:'cancel'},{action:'accept',content:{approve:false}}]) {
   await s.close();const next=await session({dir:s.dir,approve:()=>result});
   try{const r=await next.call('install_skill',{id:ID,tool:'cursor'});assert.equal(r.structuredContent.cancelled,true);assert.equal(exists(next.dir),false);}finally{await next.close();}
  }
 }finally{await s.close();}
});
test('actual install/update/remove require a new exact-plan form approval and preserve backups',async()=>{
 const s=await session({approve:async(request,dir)=>{
  const plan=JSON.parse(request.params.message.slice(request.params.message.indexOf('{')));
  assert.equal(plan.project,dir);assert.equal(plan.approval_required,true);
  assert.equal(request.params.requestedSchema.properties.approve.default,false);
  return {action:'accept',content:{approve:true}};
 }});
 try {
  let r=await s.call('install_skill',{id:ID,tool:'cursor'});assert.equal(r.isError,false);assert.equal(r.structuredContent.changed,true);assert.equal(r.structuredContent.scripts_executed,false);assert.equal(exists(s.dir),true);
  const file=path.join(s.dir,'.agents/skills/pdf/SKILL.md');const original=fs.readFileSync(file,'utf8');
  r=await s.call('list_installed_skills');assert.equal(r.structuredContent.installed[0].status,'current');
  fs.writeFileSync(file,'# Local edits');assert.equal((await s.call('list_installed_skills')).structuredContent.installed[0].status,'edited');
  r=await s.call('update_skill',{id:ID});assert.equal(r.isError,false);assert.equal(fs.readFileSync(file,'utf8'),original);assert.equal(fs.readFileSync(path.join(s.dir,r.structuredContent.backup),'utf8'),'# Local edits');
  r=await s.call('remove_skill',{id:ID});assert.equal(r.isError,false);assert.equal(exists(s.dir),false);assert.equal(fs.readFileSync(path.join(s.dir,r.structuredContent.backup),'utf8'),original);
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(path.join(s.dir,'skilo-lock.json'),'utf8')).items).length,0);assert.equal(s.prompts.length,3);
 }finally{await s.close();}
});
test('clients without form approval cannot write; traversal, altered destinations, links and stale plans fail closed',async()=>{
 const s=await session({capable:false});try{const r=await s.call('install_skill',{id:ID,tool:'cursor'});assert.equal(r.isError,true);assert.match(r.content[0].text,/does not advertise/);assert.equal(exists(s.dir),false);assert.equal((await s.call('install_skill',{id:'../../outside',tool:'cursor'})).isError,true);}finally{await s.close();}
 const stale=await session({approve:async(request,dir)=>{fs.writeFileSync(path.join(dir,'skilo-lock.json'),'{"version":1,"items":{}}');return {action:'accept',content:{approve:true}};}});
 try {const r=await stale.call('install_skill',{id:ID,tool:'cursor'});assert.equal(r.isError,true);assert.match(r.content[0].text,/changed after review/);assert.equal(exists(stale.dir),false);}finally{await stale.close();}
 for(const hard of [false,true]) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skilo-link-')),outside=fs.mkdtempSync(path.join(os.tmpdir(),'skilo-victim-'));fs.writeFileSync(path.join(outside,'victim'),'keep');
  if(hard){fs.mkdirSync(path.join(dir,'.agents/skills/pdf'),{recursive:true});fs.linkSync(path.join(outside,'victim'),path.join(dir,'.agents/skills/pdf/SKILL.md'));}else fs.symlinkSync(outside,path.join(dir,'.agents'));
  const linked=await session({dir,approve:()=>({action:'accept',content:{approve:true}})});
  try{const r=await linked.call('install_skill',{id:ID,tool:'cursor',replace:true});assert.equal(r.isError,true);assert.equal(linked.prompts.length,0);assert.equal(fs.readFileSync(path.join(outside,'victim'),'utf8'),'keep');}finally{await linked.close();}
 }
});

test('published-format tarball starts through the exact npx package flow and installs only after native approval',async()=>{
 const s=await session({packed:true,approve:()=>({action:'accept',content:{approve:true}})});
 try{assert.equal((await s.client.listTools()).tools.length,14);const result=await s.call('install_skill',{id:ID,tool:'cursor'});assert.equal(result.isError,false);assert.equal(exists(s.dir),true);assert.equal(s.prompts.length,1);}finally{await s.close();}
});
