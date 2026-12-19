import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fk,point} from '../src/kinematics.js'
import {benchmark,check,replan} from '../src/engine.js'
test('Forward kinematics against all recorded KUKA tool positions',()=>{
 const rows=readFileSync('tests/kuka_main_run.csv','utf8').trim().split(/\r?\n/).slice(1)
 assert.equal(rows.length,466)
 let worst=0
 for(const row of rows){
  const a=row.split(',').map(Number)
  const p=point(fk(a.slice(1,7))[6],-.0943).multiplyScalar(1000)
  worst=Math.max(worst,Math.hypot(p.x-a[7],p.y-a[8],p.z-a[9]))
 }
 console.log('Largest tool-position error (mm)',worst)
 assert.ok(worst<.001)
})
test('Five controls, five planted faults',()=>{
 const rows=benchmark();console.table(rows)
 assert.equal(rows.length,10);assert.ok(rows.every(r=>r.match))
})
test('New plan is checked again, start and end do not change',()=>{
 for(const scenario of [{},{dual:true,hand:null},{fault:'table',hand:null}]){
 const r=check(scenario),n=replan(r)
 assert.ok(!r.ok && n.ok && check(n.plan).ok)
 for(const index of [0,-1])for(const [j,a] of r.frames.at(index).arms.entries())
 assert.ok(a.tip.distanceTo(n.frames.at(index).arms[j].tip)<1e-6)
 }
})
test('Cannot replan an invalid joint or overlapping start',()=>{
 assert.equal(replan(check({fault:'joint'})),null)
 assert.equal(replan(check({hand:check({}).frames[0].arms[0].tip.toArray()})),null)
 assert.throws(()=>check({hand:[1,NaN,1]}))
})
