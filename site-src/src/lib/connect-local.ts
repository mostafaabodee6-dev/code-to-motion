// Project paths never leave this form. No filesystem reads or installation in the browser.
const ar=()=>document.documentElement.lang==='ar';
const tr=(en:string,arabic:string)=>ar()?arabic:en;
export function initLocalConnect() {
 const project=document.querySelector<HTMLInputElement>('#local-project')!;
 const client=document.querySelector<HTMLSelectElement>('#local-client')!;
 const os=document.querySelector<HTMLSelectElement>('#local-os')!;
 const output=document.querySelector<HTMLElement>('#local-config')!;
 const status=document.querySelector<HTMLElement>('#local-status')!;
 const copy=document.querySelector<HTMLButtonElement>('#local-copy')!;
 const health=document.querySelector<HTMLElement>('#local-package-health')!;
 const digest=document.querySelector<HTMLElement>('#local-package-hash')!;
 let verified=false;
 const packageUrl='https://skilo.site/cli/getskilo-2.1.0.tgz';
 const emptyHint=output.textContent||'';
 function generate() {
  copy.disabled=true;output.textContent=emptyHint;
  const value=project.value.trim();
  const valid=os.value==='windows'?/^[a-zA-Z]:[\\/].+/.test(value):/^\/.+/.test(value);
  if(!valid||value.length>500||/[\u0000-\u001f\u007f]/.test(value)) {status.textContent=tr('Enter your actual absolute project directory to generate configuration.','اكتب المسار الكامل الفعلي لمجلد مشروعك لتوليد الإعداد.');return;}
  if(!verified){status.textContent=tr('Package integrity has not been verified; configuration is disabled.','لم نتحقق من سلامة الحزمة؛ توليد الإعداد معطّل.');return;}
  const command=os.value==='windows'?'npx.cmd':'npx';
  const args=['--yes','--ignore-scripts','--package='+packageUrl,'skilo','mcp','--project',value];
  const env={npm_config_ignore_scripts:'true'};
  const config={command,args,env};
  if(client.value==='codex')output.textContent=`[mcp_servers.skilo_local]\ncommand = ${JSON.stringify(command)}\nargs = ${JSON.stringify(args)}\nstartup_timeout_sec = 120\ntool_timeout_sec = 180\n\n[mcp_servers.skilo_local.env]\nnpm_config_ignore_scripts = "true"`;
  else if(client.value==='vscode')output.textContent=JSON.stringify({servers:{skilo_local:{type:'stdio',...config}}},null,2);
  else output.textContent=JSON.stringify({mcpServers:{skilo_local:config}},null,2);
  status.textContent=tr('Merge into your existing client settings. This starts a local process; approve its package download first, then each skill change separately. Native client end-to-end testing is incomplete.','ادمج الإعداد مع إعدادات أداتك. يشغّل عملية محلية؛ وافق أولًا على تنزيل الحزمة، ثم على كل تغيير سكل بشكل منفصل. الاختبار الكامل للعملاء الأصليين غير مكتمل.');
  copy.disabled=false;
 }
 for(const input of [project,client,os])input.addEventListener('input',generate);
 copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(output.textContent||'');status.textContent=tr('Configuration copied. Your project path was not uploaded.','تم نسخ الإعداد. لم يُرفع مسار مشروعك.');}catch{status.textContent=tr('Select and copy the configuration manually.','حدد الإعداد وانسخه يدويًا.');}});
 (async()=>{try {
  const r=await fetch('/mcp/health',{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const data=await r.json();const local=data.cli?.local_mcp;
  if(!local?.available||local.version!=='2.1.0'||local.url!==packageUrl||! /^[a-f0-9]{64}$/.test(local.sha256))throw Error();
  verified=true;health.textContent=tr('Official 2.1.0 package is available and its SHA-256 matches the release manifest.','الحزمة الرسمية 2.1.0 متاحة وSHA-256 مطابق لبيانات الإصدار.');digest.textContent=local.sha256;generate();
 }catch{health.textContent=tr('Could not verify the local MCP package. Configuration copying is disabled. Retry by reloading this page.','تعذر التحقق من حزمة MCP المحلية. نسخ الإعداد معطّل؛ جرّب إعادة تحميل الصفحة.');}})();
 generate();
}
