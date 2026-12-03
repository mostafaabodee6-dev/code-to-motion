// Official SDK transport integration, deliberately separate from native editor certification.
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const url=(process.argv[2] || 'http://localhost:8799').replace(/\/$/,'');
const client=new Client({name:'skilo-connect-integration',version:'1.0.0'});
try {
 await client.connect(new StreamableHTTPClientTransport(new URL(url+'/mcp')));
 assert.equal(client.getServerVersion().version,'2.0.0');
 const tools=(await client.listTools()).tools.map(t=>t.name);
 for(const name of ['search_skills','recommend_skills','get_skill','check_compatibility','scan_skill','install_plan','search_agents','search_prompts','check_updates']) assert.ok(tools.includes(name),name);
 const id='01-skill-skills-pdf-skill-md';
 const requests=[['search_skills',{query:'pdf'}],['recommend_skills',{tool:'cursor',frameworks:['React']}],['get_skill',{id}],['check_compatibility',{id}],['scan_skill',{id}],['install_plan',{id,tool:'cursor'}],['search_agents',{query:'code'}],['search_prompts',{query:'design'}],['check_updates',{installed:[{id,sha256:'0'.repeat(64)}]}]];
 for(const [name,args] of requests){const r=await client.callTool({name,arguments:args}); assert.equal(r.isError,false,name); assert.ok(r.structuredContent,name); console.log('PASS SDK',name);}
 const bad=await client.callTool({name:'get_skill',arguments:{id:'../../etc'}}); assert.equal(bad.isError,true);
 console.log('PASS SDK initialize, listTools, all nine tools, invalid path');
} finally { await client.close(); }
