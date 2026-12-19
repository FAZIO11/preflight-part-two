import {Vector3, Line3} from 'three'
import {fk,point,limits,vmax} from './kinematics.js'
export const STEPS=180
export const baseline={fault:'none',hand:[.738,0,.06],duration:1.5,dual:false,lift:0,delay:0}
export const examples=[
 ['Hand nearby',{}],['Two arms',{dual:true,hand:null}],['Table strike',{fault:'table',hand:null}],['Joint limit',{fault:'joint',hand:null}],['Clear path',{hand:null}]
]
export function angles(plan,t,other=false){
 const u=Math.max(0,Math.min(1,(t-(other?plan.delay:0))/plan.duration))
 const swing=42*Math.cos(Math.PI*u), bump=Math.sin(Math.PI*u)**2
 const b=-65+(other?0:((plan.fault==='table'?13:0)-plan.lift)*bump)
 return [swing,b,108,0,90-b-108,!other&&plan.fault==='joint'?225:swing]
}
const clamp=x=>Math.max(0,Math.min(1,x))
// Closest gap between two finite link capsules, including parallel segments.
function gap([p,a,r],[q,b,s]){
 const d=a.clone().sub(p),e=b.clone().sub(q),w=p.clone().sub(q)
 const A=d.lengthSq(), B=d.dot(e), C=e.lengthSq(), D=d.dot(w), E=e.dot(w)
 const det=A*C-B*B
 let u=det>1e-12?clamp((B*E-C*D)/det):0
 let v=C>0?(B*u+E)/C:0
 if(v<0||v>1){v=clamp(v);u=A>0?clamp((v*B-D)/A):0}
 return w.addScaledVector(d,u).addScaledVector(e,-v).length()-r-s
}
function pose(q,second){
 const m=fk(q,second), p=m.map(i=>point(i)), wrist=point(m[6],-.0943),end=point(m[6],-.229)
 return {q,tip:point(m[6],-.264),links:[
 [p[0],p[1],.135,'Base'],[p[1],p[2],.10,'Shoulder'],[p[2],p[3],.096,'Upper arm'],
 [p[3],p[4],.093,'Elbow'],[p[4],p[5],.082,'Forearm'],[p[5],p[6],.075,'Wrist'],
 [p[6],wrist,.067,'Wrist'],[wrist,end,.035,'Gripper']]}
}
export function check(input){
 const plan={...baseline,...input}
 if(!(plan.duration>=1&&plan.duration<=6)||!Number.isFinite(plan.duration)||!Number.isFinite(plan.delay)||plan.delay<0||plan.delay>6||!Number.isFinite(plan.lift)||plan.lift<0||plan.lift>42||!['joint','table','none'].includes(plan.fault))throw Error('Invalid trajectory')
 if(plan.hand!==null && (!Array.isArray(plan.hand)||plan.hand.length!==3||!plan.hand.every(Number.isFinite)))throw Error('Invalid hand input')
 const frames=[],hands=plan.hand?[new Vector3(...plan.hand)]:[]
 const issues={}, add=(type,i,text)=>{if(!issues[type])issues[type]={type,i,text}}
 const total=plan.duration+plan.delay, steps=Math.ceil(STEPS*total/plan.duration),dt=total/steps
 let nearest={hand:Infinity,table:Infinity,arms:Infinity},events={},maxSpeed=0
 function record(type,v,i,link,speed=0){if(v<nearest[type]){nearest[type]=v;events[type]={i,link,speed}}}
 for(let i=0;i<=steps;i++){
  const time=dt*i, arms=[pose(angles(plan,time),false)]
  if(plan.dual)arms.push(pose(angles(plan,time,true),true))
  const f={time,arms,blocked:false}
  for(const [j,arm] of arms.entries()){
   const prev=frames[i-1]?.arms[j],id=j?'B':'A'
   for(const [k,a] of arm.q.entries()){
    if(a<limits[k][0]||a>limits[k][1]){add('joint',i,'Arm '+id+' · J'+(k+1)+' at '+a.toFixed(0)+'° exceeds its position limit.');f.blocked=true}
    if(prev && Math.abs(a-prev.q[k])/dt>vmax[k]+1e-4){add('joint',i,'Arm '+id+' · J'+(k+1)+' exceeds its speed limit.');f.blocked=true}
   }
   for(const [k,[a,b,r,name]] of arm.links.entries()){
    const link=id+' · '+name
    const z=Math.min(a.z,b.z)-r
    if(k>0){
     record('table',z,i,link)
     if(z<=0){add('table',i,'The '+name.toLowerCase()+' intersects the worktable.');f.blocked=true}
    }
    const old=prev?.links[k],speed=old?Math.max(a.distanceTo(old[0]),b.distanceTo(old[1]))/dt:0
    maxSpeed=Math.max(maxSpeed,speed)
    for(const hand of hands){
     const dist=new Line3(a,b).closestPointToPoint(hand,true,new Vector3()).distanceTo(hand)-r-.065
     record('hand',dist,i,link,speed)
     if(dist<=0||(dist<.2&&speed>.25)){
      add('hand',i,'The '+name.toLowerCase()+(dist<=0?' overlaps the hand.':' passes too close to the hand at speed.'));f.blocked=true
     }
    }
   }
  }
  if(arms.length>1)for(const one of arms[0].links)for(const two of arms[1].links){
   const dist=gap(one,two)
   record('arms',dist,i,one[3]+' / '+two[3])
   if(dist<=.02){add('arms',i,'The two arms enter the same space at the same time.');f.blocked=true}
  }
  frames.push(f)
 }
 const first=Object.values(issues).sort((a,b)=>a.i-b.i)[0],focus=events[first?.type]?.i??first?.i??events[plan.dual?'arms':plan.hand?'hand':'table']?.i??0
 return {plan,frames,total,nearest,events,maxSpeed,issues,focus,ok:!first,first}
}
export function replan(r){
 if(r.ok||r.plan.fault==='joint')return null
 const trials=r.plan.dual?[.35,.7,1,1.5].map(x=>({delay:x*r.plan.duration})):[]
 for(const lift of [12,18,24,30,36,42])trials.push({lift})
 for(const test of trials){
  const next=check({...r.plan,...test})
  if(next.ok)return next
 }
 return null
}
export const cases=[
 ['Open station',{},'clear'],['Hand outside sweep',{hand:[1.08,0,.06]},'clear'],
 ['Low speed pass',{hand:baseline.hand,duration:6},'clear'],
 ['Raised transfer',{hand:baseline.hand,lift:24},'clear'],
 ['Staggered pair',{dual:true,delay:1.5},'clear'],
 ['Hand on path',{hand:[.64,0,.06]},'hand'],['Fast near pass',{hand:baseline.hand},'hand'],
 ['Low tool',{fault:'table'},'table'],['J6 overtravel',{fault:'joint'},'joint'],['Shared zone',{dual:true},'arms']
]
export function benchmark(){
 return cases.map(([name,p,expected])=>{
  const r=check({hand:null,...p}),actual=r.first?.type||'clear'
  return {name,expected,actual,match:expected===actual}
 })
}
