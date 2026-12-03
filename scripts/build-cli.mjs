// Build a reviewable, script-free npm tarball from canonical source. Never publishes.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {execFileSync} from 'node:child_process';
const root=path.resolve(import.meta.dirname,'..'), pkg=JSON.parse(fs.readFileSync(path.join(root,'npm/package.json'),'utf8'));
for(const file of ['skilo.mjs','mcp-local.mjs']) {
 const source=fs.readFileSync(path.join(root,'site-src/public/cli',file));
 for(const dest of ['npm','cli']) {fs.mkdirSync(path.join(root,dest),{recursive:true});fs.writeFileSync(path.join(root,dest,file),source);}
}
if(!fs.readFileSync(path.join(root,'npm/skilo.mjs'),'utf8').includes(`const VERSION = '${pkg.version}'`))throw Error('CLI version mismatch');
if(pkg.scripts)throw Error('Lifecycle scripts are not permitted in the release package');
const result=JSON.parse(execFileSync('npm',['pack','--ignore-scripts','--json'],{cwd:path.join(root,'npm'),encoding:'utf8'}))[0];
const allowed=['package.json','skilo.mjs','mcp-local.mjs','README.md','LICENSE'];
if(result.files.length!==allowed.length||result.files.some(f=>!allowed.includes(f.path)))throw Error('Unexpected package contents');
const bytes=fs.readFileSync(path.join(root,'npm',result.filename));
const release={version:pkg.version,tarball:`/cli/${result.filename}`,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),integrity:result.integrity,size:bytes.length,npm:{available:false,reason:'Publication and registry ownership verification are pending. Do not use npx skilo.'}};
for(const dest of ['cli','site-src/public/cli']) {
 fs.mkdirSync(path.join(root,dest),{recursive:true});fs.writeFileSync(path.join(root,dest,result.filename),bytes);fs.writeFileSync(path.join(root,dest,'release.json'),JSON.stringify(release,null,2)+'\n');
}
console.log(JSON.stringify({version:pkg.version,file:result.filename,size:bytes.length,files:result.files.map(f=>f.path),integrity:result.integrity}));
