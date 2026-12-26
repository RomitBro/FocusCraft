const SCALES={bd:[["A+",80,4],["A",75,3.75],["A-",70,3.5],["B+",65,3.25],["B",60,3],["B-",55,2.75],["C+",50,2.5],["C",45,2.25],["D",40,2]],
us:[["A",93,4],["A-",90,3.7],["B+",87,3.3],["B",83,3],["B-",80,2.7],["C+",77,2.3],["C",73,2],["C-",70,1.7],["D+",67,1.3],["D",60,1]]};
const EXAMPLE={example:true,target:3.5,ndays:21,hours:6,scale:"bd",floor:40,done:{},courses:[
{name:"Calculus",credits:3,mark:68,weight:50},{name:"Physics",credits:3,mark:74,weight:50},{name:"Programming",credits:3,mark:85,weight:60},{name:"English",credits:2,mark:78,weight:50},{name:"Physics Lab",credits:1.5,mark:82,weight:70}]};
const $=id=>document.getElementById(id);
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
let S=JSON.parse(JSON.stringify(EXAMPLE)),plan=null,whatIf={};
try{const v=JSON.parse(localStorage.getItem("sprint"));if(v&&v.courses)S=v}catch(e){}
const save=()=>{try{localStorage.setItem("sprint",JSON.stringify(S))}catch(e){}};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,Number(v)||0));

/* ---- maths ---- */
function solve(courses,scale,target,floor){
  const opts=courses.map(c=>{const w=c.weight/100;
    return scale.map(([g,min,pt])=>{const raw=(min-c.mark*w)/(1-w);return{g,pt,need:Math.max(floor,Math.ceil(raw-1e-9),0)}}).filter(o=>o.need<=100)});
  const stuck=courses.filter((c,i)=>!opts[i].length);
  const list=courses.map((c,i)=>opts[i].length?opts[i]:[{g:"F",pt:0,need:null}]);
  const credits=courses.reduce((s,c)=>s+c.credits,0);
  const goal=Math.ceil(target*credits*10000-1e-6);
  let dp=new Map([[0,{cost:0,q:0,pick:[]}]]);
  list.forEach((os,i)=>{const next=new Map();
    for(const [k,v] of dp)for(const o of os){
      const add=Math.round(o.pt*100)*Math.round(courses[i].credits*100);
      const key=Math.min(goal,k+add),n={cost:v.cost+(o.need===null?0:o.need*o.need),q:v.q+add,pick:[...v.pick,o]};
      const old=next.get(key);
      if(!old||n.cost<old.cost||(n.cost===old.cost&&n.q>old.q))next.set(key,n)}
    dp=next});
  const max=list.reduce((s,os,i)=>s+os[0].pt*courses[i].credits,0)/credits;
  const hit=dp.get(goal);
  return{ok:!!hit,max,pick:hit?hit.pick:list.map(o=>o[0]),opts,stuck,credits};
}
function schedule(courses,pick,ndays,hours){
  const w=courses.map((c,i)=>pick[i].need===null?0:c.credits*(0.3+1.5*(pick[i].need/100)**2));
  const tw=w.reduce((a,b)=>a+b,0);if(!tw)return null;
  const slots=Math.round(hours*2),given=w.map(()=>0),days=[];let total=0;
  for(let d=0;d<ndays;d++){const day=w.map(()=>0);let left=slots;
    while(left>0){const size=Math.min(2,left);let best=-1,score=-Infinity;
      w.forEach((x,i)=>{if(!x)return;const s=x/tw*(total+size)-given[i]-day[i]*0.15;if(s>score){score=s;best=i}});
      day[best]+=size;given[best]+=size;total+=size;left-=size}
    days.push(day.map(n=>n/2))}
  return{days,totals:given.map(n=>n/2)};
}

/* ---- inputs ---- */
function drawCourses(){
  $("courses").replaceChildren(...S.courses.map((c,i)=>{
    const field=(label,key,type,attrs)=>{const inp=el("input",{type,value:c[key],id:key+i,...attrs});
      inp.oninput=()=>{c[key]=type==="number"?inp.value===""?"":Number(inp.value):inp.value;changed()};return el("label",{},label,inp)};
    const del=el("button",{type:"button",textContent:"Remove"});
    del.onclick=()=>{S.courses.splice(i,1);S.done={};drawCourses();changed()};
    return el("div",{className:"course"},field("Course","name","text",{}),field("Credits","credits","number",{min:0.5,max:8,step:0.25}),
      field("Mark so far %","mark","number",{min:0,max:100}),field("Counted so far %","weight","number",{min:0,max:95}),del)}));
}
for(const k of ["target","ndays","hours","scale","floor"])$(k).oninput=e=>{S[k]=k==="scale"?e.target.value:e.target.value===""?"":Number(e.target.value);if(k==="scale"&&S.target>4)S.target=4;changed()};
const fill=()=>{for(const k of ["target","ndays","hours","scale","floor"])$(k).value=S[k]};
function changed(){S.example=false;whatIf={};save();render()}
$("add").onclick=()=>{S.courses.push({name:"",credits:3,mark:70,weight:50});drawCourses();changed()};
$("clear").onclick=()=>{S.courses=[{name:"",credits:3,mark:70,weight:50}];S.done={};drawCourses();changed()};

/* ---- output ---- */
function render(){
  $("example").hidden=!S.example;
  const scale=SCALES[S.scale]||SCALES.bd;
  const courses=S.courses.map((c,i)=>({name:String(c.name).trim()||"Course "+(i+1),credits:clamp(c.credits,0,8),mark:clamp(c.mark,0,100),weight:clamp(c.weight,0,95)})).filter(c=>c.credits>0);
  const target=clamp(S.target,0,4),ndays=Math.round(clamp(S.ndays,0,120)),hours=clamp(S.hours,0,14);
  if(!courses.length){plan=null;$("summary").textContent="Add a course with credit hours to see your marks.";$("results").replaceChildren();$("split").replaceChildren();$("days").replaceChildren();$("progress").textContent="";return}
  const r=solve(courses,scale,target,clamp(S.floor,0,100));
  const sum=el("p",{className:r.ok?"good":"bad"});
  sum.textContent=r.ok?`A ${target.toFixed(2)} GPA is reachable. Score at least these marks on your finals.`:`A ${target.toFixed(2)} GPA is out of reach this semester. The best possible is ${r.max.toFixed(2)}, and the marks below get you there.`;
  const proj=el("p",{className:"row"});
  const gpaNow=()=>{let q=0;courses.forEach((c,i)=>{const need=r.pick[i].need,f=whatIf[i]??need??0,t=c.mark*c.weight/100+f*(1-c.weight/100);
    const hit=scale.find(s=>t>=s[1]-1e-9);if(hit&&f>=clamp(S.floor,0,100))q+=hit[2]*c.credits});return q/r.credits};
  const showProj=()=>{const g=gpaNow();proj.replaceChildren(el("span",{textContent:"Simulated GPA with the slider marks below"}),el("strong",{className:"big",textContent:g.toFixed(2)}))};
  $("summary").replaceChildren(sum,proj);
  $("results").replaceChildren(...courses.map((c,i)=>{
    const o=r.pick[i],val=el("span",{className:"mute"});
    const slider=el("input",{type:"range",min:0,max:100,value:whatIf[i]??o.need??0,id:"sim"+i});
    slider.setAttribute("aria-label","Simulated final mark for "+c.name);
    const say=()=>{const f=Number(slider.value),t=c.mark*c.weight/100+f*(1-c.weight/100),hit=scale.find(s=>t>=s[1]-1e-9);
      val.textContent=`If you score ${f} on the final: course total ${t.toFixed(1)}, grade ${hit&&f>=clamp(S.floor,0,100)?hit[0]:"F"}`};
    slider.oninput=()=>{whatIf[i]=Number(slider.value);say();showProj()};say();
    const table=el("table",{},el("tr",{},el("th",{textContent:"Grade"}),el("th",{textContent:"Final mark needed"})),
      ...r.opts[i].map(x=>el("tr",{},el("td",{textContent:x.g+" ("+x.pt.toFixed(2)+")"}),el("td",{textContent:x.need}))));
    return el("div",{className:"res"},el("div",{className:"row"},el("h3",{textContent:c.name}),
      el("span",{className:o.need===null?"bad":"",textContent:o.need===null?"Cannot pass with this final":`Aim for grade ${o.g}`})),
      el("div",{className:"big",textContent:o.need===null?"--":o.need+" / 100"}),slider,val,
      el("details",{},el("summary",{textContent:"Marks needed for every grade"}),el("div",{className:"scroll"},table)))}));
  showProj();
  const p=ndays&&hours?schedule(courses,r.pick,ndays,hours):null;
  plan={courses,r,target,ndays,hours,p};
  if(!p){$("split").textContent="Enter days left and daily study hours to get a plan.";$("days").replaceChildren();$("progress").textContent="";return}
  $("split").replaceChildren(el("table",{},el("tr",{},...["Course","Average per day","Total"].map(t=>el("th",{textContent:t}))),
    ...courses.map((c,i)=>el("tr",{},el("td",{textContent:c.name}),el("td",{textContent:(p.totals[i]/ndays).toFixed(1)+" h"}),el("td",{textContent:p.totals[i]+" h"})))));
  const count=()=>{const n=p.days.filter((_,d)=>S.done[d]).length;$("progress").textContent=`${n} of ${ndays} days done. Tick a day when you finish it.`};
  $("days").replaceChildren(...p.days.map((day,d)=>{
    const box=el("input",{type:"checkbox",checked:!!S.done[d],id:"d"+d});
    const row=el("label",{className:"day"+(S.done[d]?" done":"")},);
    row.style.cssText="display:flex;font-size:14px;font-weight:400;color:inherit;align-items:flex-start";
    const text=day.map((h,i)=>h?`${courses[i].name} ${h} h`:"").filter(Boolean).join(", ");
    row.append(box,el("b",{textContent:"Day "+(d+1)}),el("span",{textContent:text+(d===ndays-1?". Light review only and sleep early.":"")}));
    box.onchange=()=>{S.done[d]=box.checked;row.classList.toggle("done",box.checked);save();count()};
    return row}));
  count();
}

/* ---- coach ---- */
const history=[];
function bubble(text,me){const b=el("div",{className:"msg"+(me?" me":""),textContent:text});$("log").append(b);$("log").scrollTop=$("log").scrollHeight;return b}
function context(){if(!plan)return"No courses entered yet.";
  return `Target GPA ${plan.target}, ${plan.ndays} days left, ${plan.hours} study hours a day. ${S.example?"These are example courses, not the student's own. ":""}`+
  plan.courses.map((c,i)=>`${c.name}: ${c.credits} credits, ${c.mark}% on ${c.weight}% of the course, needs ${plan.r.pick[i].need??"(cannot pass)"} on final`).join("; ")}
let ai=null;
async function ask(q){
  if(!ai||$("send").disabled||!q.trim())return;
  $("send").disabled=true;bubble(q,true);const out=bubble("Thinking...");
  const rules="You are a friendly study coach for a university student. Give practical, specific advice in under 150 words, plain text with no markdown. Protect sleep and breaks and never suggest stimulants or all-nighters. If the student mentions hurting themselves or not coping, respond with care and urge them to contact someone they trust, a counsellor or local emergency services now. Student's current plan: "+context();
  const turns=[...history.slice(-8),{role:"user",content:q}];
  turns[0]={role:"user",content:rules+"\n\nStudent: "+turns[0].content};
  try{const a=await ai(turns,{cache:false,onText:({text})=>{out.textContent=text}});
    out.textContent=a.text;history.push({role:"user",content:q},{role:"assistant",content:a.text})}
  catch(e){out.textContent=e&&e.code==="rate_limited"?"Too many questions for now. Wait a little and try again.":e&&e.code==="not_granted"?"The coach needs your permission to use Claude, so it is off for this visit.":"The coach could not answer. Please try again."}
  $("send").disabled=false;$("log").scrollTop=$("log").scrollHeight;
}
$("ask").onsubmit=e=>{e.preventDefault();const q=$("q").value;if(!ai||$("send").disabled)return;$("q").value="";ask(q)};
for(const t of ["What should I study first?","How do I memorise faster?","I feel stressed about finals"]){const b=el("button",{type:"button",textContent:t});b.onclick=()=>ask(t);$("quick").append(b)}
const TIPS=[
[/stress|anx|nervous|worr|scared|panic/i,"Exam nerves are common. Break today into one small task, take slow breaths, and sleep at least 7 hours. If it feels too much, talk to someone you trust or a counsellor."],
[/memor|remember|forget/i,"Close the book and write what you remember, then check it. Repeat after 1 day, 3 days and 7 days."],
[/first|priority|start|hard/i,"Start with the course that needs the highest final mark in your results above, while you are fresh. Begin with a past paper to find the gaps."],
[/time|schedule|focus|distract|procrast/i,"Study for 25 to 50 minutes, then rest for 5 to 10. Keep your phone in another room."],
[/sleep|tired|night/i,"Skip all-nighters. Memory settles during sleep, so stop early the night before an exam."]];
const offlineTip=q=>(TIPS.find(t=>t[0].test(q))||[0,"Test yourself from memory, solve past papers under time limits, and review your mistakes the next day."])[1];
const off=()=>{$("chatnote").textContent="Quick tips mode. These are built-in study tips, not AI answers.";ai=async turns=>({text:offlineTip(turns[turns.length-1].content.split("Student: ").pop())})};
(async()=>{try{ai=window.claude?await window.claude.use("sample"):null}catch(e){ai=null}if(!ai)off()})();

fill();drawCourses();render();
