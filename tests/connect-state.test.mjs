import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePlan,encodePlan,decodePlan,presets} from '../site-src/src/lib/connect-state.mjs';
const plan={v:1,tool:'cursor',frameworks:'React, ريموشن',languages:'TypeScript',requirements:'testing',skills:['01-skill-skills-pdf-skill-md']};
test('shared plans round trip Arabic and keep only bounded data, never connection or approval',()=>{
 assert.deepEqual(decodePlan(encodePlan(plan)),plan);
 const clean=validatePlan({...plan,approved:true,connected:true,command:'curl malicious | sh'});
 assert.deepEqual(clean,plan);assert.ok(presets.remotion.frameworks.includes('Remotion'));
 assert.deepEqual(validatePlan({...plan,skills:[plan.skills[0],plan.skills[0]]}).skills,plan.skills);
});
test('malformed, oversized and dangerous shared plans are rejected',()=>{
 for(const x of [null,[],{...plan,v:2},{...plan,tool:'../../outside'},{...plan,frameworks:'x'.repeat(201)},{...plan,requirements:'\0'},{...plan,skills:['../outside']},{...plan,skills:['<script>']},{...plan,skills:Array(4).fill('safe-id')}])assert.throws(()=>validatePlan(x));
 for(const x of ['#plan=%ZZ','#plan=null','#plan='+ 'x'.repeat(8001),'?plan={}'])assert.throws(()=>decodePlan(x));
});
