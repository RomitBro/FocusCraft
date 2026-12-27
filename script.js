const SCALES={edu:[["A",93,4],["A-",89,3.7],["B+",86,3.3],["B",82,3],["B-",79,2.7],["C+",75,2.3],["C",72,2],["C-",69,1.7],["D+",65,1.3],["D",60,1]],
bd:[["A+",80,4],["A",75,3.75],["A-",70,3.5],["B+",65,3.25],["B",60,3],["B-",55,2.75],["C+",50,2.5],["C",45,2.25],["D",40,2]],
us:[["A",93,4],["A-",90,3.7],["B+",87,3.3],["B",83,3],["B-",80,2.7],["C+",77,2.3],["C",73,2],["C-",70,1.7],["D+",67,1.3],["D",60,1]]};
const EXAMPLE={example:true,target:3.5,ndays:21,hours:6,scale:"edu",edu:true,floor:40,done:{},courses:[
{name:"Calculus",credits:3,mark:84,weight:50},{name:"Physics",credits:3,mark:86,weight:50},{name:"Programming",credits:3,mark:90,weight:60},{name:"English",credits:2,mark:88,weight:50},{name:"Physics Lab",credits:1.5,mark:92,weight:70}]};
const $=id=>document.getElementById(id);
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
let S=JSON.parse(JSON.stringify(EXAMPLE)),plan=null,whatIf={};
try{const v=JSON.parse(localStorage.getItem("sprint"));if(v&&v.courses)S=v}catch(e){}
if(!S.edu){S.scale="edu";S.edu=true}
$("scale").prepend(new Option("East Delta University (93+ = 4.00)","edu"));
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
      inp.oninput=()=>{c[key]=type==="number"?inp.value===""?"":Number(inp.value):inp.value;changed()};inp.setAttribute("aria-label",label);return inp};
    const del=el("button",{type:"button",textContent:"\u00d7",className:"remove",title:"Remove course"});
    del.setAttribute("aria-label","Remove "+(c.name||"course "+(i+1)));
    del.onclick=()=>{S.courses.splice(i,1);S.done={};drawCourses();changed()};
    return el("div",{className:"course"},field("Course","name","text",{}),field("Credits","credits","number",{min:0.5,max:8,step:0.25}),
      field("Mark so far %","mark","number",{min:0,max:100}),field("Counted so far %","weight","number",{min:0,max:95}),del)}));
  if(S.courses.length){const head=el("div",{className:"course head"},...["Course","Credits","Mark so far %","Counted so far %",""].map(t=>el("span",{textContent:t})));head.setAttribute("aria-hidden","true");$("courses").prepend(head)}
}
for(const k of ["target","ndays","hours","scale","floor"])$(k).oninput=e=>{S[k]=k==="scale"?e.target.value:e.target.value===""?"":Number(e.target.value);if(k==="scale"&&S.target>4)S.target=4;changed()};
const fill=()=>{for(const k of ["target","ndays","hours","scale","floor"])$(k).value=S[k]};
function changed(){S.example=false;whatIf={};save();render()}
$("add").onclick=()=>{S.courses.push({name:"",credits:3,mark:70,weight:50});drawCourses();changed()};
$("clear").onclick=()=>{S.courses=[{name:"",credits:3,mark:70,weight:50}];S.done={};drawCourses();changed()};

/* ---- output ---- */
function render(){
  $("example").hidden=!S.example;
  const scale=SCALES[S.scale]||SCALES.edu;
  const courses=S.courses.map((c,i)=>({name:String(c.name).trim()||"Course "+(i+1),credits:clamp(c.credits,0,8),mark:clamp(c.mark,0,100),weight:clamp(c.weight,0,95)})).filter(c=>c.credits>0);
  const target=clamp(S.target,0,4),ndays=Math.round(clamp(S.ndays,0,120)),hours=clamp(S.hours,0,14);
  if(!courses.length){plan=null;$("summary").textContent="Add a course with credit hours to see your marks.";$("results").replaceChildren();$("split").replaceChildren();$("days").replaceChildren();$("progress").textContent="";return}
  const r=solve(courses,scale,target,clamp(S.floor,0,100));
  const sum=el("p",{className:r.ok?"good":"bad"});
  sum.textContent=r.ok?`A ${target.toFixed(2)} GPA is reachable. Score at least these marks on your finals.`:`A ${target.toFixed(2)} GPA is out of reach this semester. The best possible is ${r.max.toFixed(2)}, and the marks below get you there.`;
  const proj=el("div",{className:"sim"});
  const gpaNow=()=>{let q=0;courses.forEach((c,i)=>{const need=r.pick[i].need,f=whatIf[i]??need??0,t=c.mark*c.weight/100+f*(1-c.weight/100);
    const hit=scale.find(s=>t>=s[1]-1e-9);if(hit&&f>=clamp(S.floor,0,100))q+=hit[2]*c.credits});return q/r.credits};
  const showProj=()=>{const g=gpaNow();proj.replaceChildren(el("span",{textContent:"Simulated GPA"}),el("strong",{className:"big",textContent:g.toFixed(2)}))};
  $("summary").replaceChildren(el("div",{className:"sumrow"},el("div",{},sum,el("p",{className:"mute",textContent:"Move the sliders below to try other marks."})),proj));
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
      el("span",{className:o.need===null?"goal bad":"goal",textContent:o.need===null?"Cannot pass with this final":`Aim for grade ${o.g}`})),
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
    const pills=el("span",{className:"pills"},...day.flatMap((h,i)=>h?[el("span",{className:"pill",textContent:`${courses[i].name} ${h} h`})]:[]));
    if(d===ndays-1)pills.append(el("span",{className:"pill note",textContent:"Light review only and sleep early"}));
    row.append(box,el("b",{textContent:"Day "+(d+1)}),pills);
    box.onchange=()=>{S.done[d]=box.checked;row.classList.toggle("done",box.checked);save();count()};
    return row}));
  count();
}

/* ---- coach (built-in, no AI) ---- */
const rx=s=>new RegExp(s.normalize("NFC"),"i");
const CRISIS=rx("suicid|kill myself|end my life|want to die|self.?harm|hurt myself|can'?t go on|morte chai|more jete|আত্মহত্যা|মরে যেতে|মরে যাই|মরতে চাই|বাঁচতে চাই না|বাঁচতে ইচ্ছ|নিজের ক্ষতি|নিজেকে শেষ");
const CRISIS_TEXT={en:"I'm really sorry you're feeling this way. Your safety matters more than any exam. Please tell someone near you right now, such as a family member or friend, and don't stay alone. If you may be in danger, call 999 (Bangladesh) or your local emergency number. A counsellor or doctor can help you too.",
bn:"তুমি এমন অনুভব করছ জেনে আমি সত্যিই দুঃখিত। যেকোনো পরীক্ষার চেয়ে তোমার নিরাপত্তা অনেক বেশি জরুরি। এখনই কাছের কাউকে জানাও, যেমন পরিবারের কেউ বা বন্ধু, আর একা থেকো না। বিপদের আশঙ্কা থাকলে ৯৯৯ নম্বরে কল করো। একজন কাউন্সেলর বা ডাক্তারও তোমাকে সাহায্য করতে পারবেন।"};
const TOPICS=[
{id:"hello",re:"^\\s*(hi|hello|hey|salam|assalam\\w*)\\b|হ্যালো|হাই|সালাম",
en:["Hi! Ask me what to study first, how to memorise, or how to handle exam stress.","Hello! What is troubling you most about your finals?"],
bn:["হ্যালো! কোনটা আগে পড়বে, কীভাবে মনে রাখবে, বা পরীক্ষার চাপ নিয়ে প্রশ্ন করতে পারো।","কেমন আছো? ফাইনাল নিয়ে কোন বিষয়টা সবচেয়ে কঠিন লাগছে?"]},
{id:"stress",re:"stress|anx|nervous|worr|scared|panic|afraid|tension|\\bvoy\\b|\\bbhoy\\b|চাপ|ভয়|চিন্তা|টেনশন|দুশ্চিন্তা|নার্ভাস",
en:["Feeling nervous is common. Breathe in for 4 counts and out for 6, a few times. Then do one small task, such as a single past question.","Write down what worries you, then circle what you can act on today. Start with just one of those.","Take a short walk, drink some water and talk to a friend. If the worry stays heavy for days, speak with a counsellor."],
bn:["পরীক্ষার আগে ভয় লাগা স্বাভাবিক। ৪ গুনে শ্বাস নাও, ৬ গুনে ছাড়ো, কয়েকবার করো। তারপর ছোট একটা কাজ ধরো, যেমন একটা আগের বছরের প্রশ্ন।","যা নিয়ে চিন্তা হচ্ছে সেগুলো লিখে ফেলো। আজ যেটা নিয়ে কিছু করা সম্ভব, শুধু সেটা দিয়ে শুরু করো।","একটু হাঁটো, পানি খাও, কোনো বন্ধুর সাথে কথা বলো। কয়েক দিন ধরে খুব চাপ লাগলে কাউন্সেলরের সাথে কথা বলো।"]},
{id:"memory",re:"memor|remember|forget|revis|mone rakh|mukhost|মনে রাখ|মনে থাক|মুখস্থ|ভুলে|রিভিশন",
en:["Close the book, write what you remember, then check it. Repeat after 1, 3 and 7 days.","Explain the topic aloud as if teaching a friend. Where you get stuck is what to reread.","Make short question cards and test yourself. Keep the ones you miss for tomorrow."],
bn:["বই বন্ধ করে যা মনে আছে লেখো, তারপর মিলিয়ে দেখো। ১, ৩ ও ৭ দিন পর আবার করো।","বন্ধুকে পড়াচ্ছ এমনভাবে জোরে জোরে বুঝিয়ে বলো। যেখানে আটকাবে, সেটুকু আবার পড়ো।","ছোট প্রশ্নের কার্ড বানিয়ে নিজেকে পরীক্ষা করো। যেগুলো পারবে না, কাল আবার দেখো।"]},
{id:"focus",re:"focus|distract|concentrat|procrast|lazy|phone|mon bos|মনোযোগ|মন বস|অলস|ফোন|পড়তে ইচ্ছ",
en:["Put your phone in another room and study for 25 minutes, then rest for 5.","Promise yourself just 10 minutes. Starting is usually the hardest part.","Before you sit down, write one clear goal, such as 'solve 5 integration problems'."],
bn:["ফোন অন্য ঘরে রেখে ২৫ মিনিট পড়ো, তারপর ৫ মিনিট বিরতি নাও।","নিজেকে বলো শুধু ১০ মিনিট পড়বে। শুরু করাটাই সাধারণত সবচেয়ে কঠিন।","পড়তে বসার আগে একটা পরিষ্কার লক্ষ্য লেখো, যেমন '৫টা অঙ্ক করব'।"]},
{id:"sleep",re:"sleep|tired|all.?night|ghum|ক্লান্ত|ঘুম|রাত জেগে",
en:["Aim for at least 7 hours. Sleep helps memory settle.","Skip the all-nighter. Stop early the night before and glance over your short notes.","If you feel sleepy, take a 20 minute nap or a short walk before the next session."],
bn:["অন্তত ৭ ঘণ্টা ঘুমানোর চেষ্টা করো। ঘুম পড়া মনে রাখতে সাহায্য করে।","সারারাত জেগো না। পরীক্ষার আগের রাতে তাড়াতাড়ি থামো, শুধু ছোট নোটগুলো দেখো।","ঘুম ঘুম লাগলে ২০ মিনিট ঘুমিয়ে নাও বা একটু হেঁটে আসো।"]},
{id:"today",re:"today|routine|schedule|time ?table|plan|\\bajke?\\b|আজ|রুটিন|পরিকল্পনা|সময়"},
{id:"marks",re:"mark|gpa|grade|score|target|koto|মার্ক|নম্বর|জিপিএ|গ্রেড|কত পেতে"},
{id:"first",re:"first|priority|start|hard|difficult|weak|porbo|kothin|আগে|শুরু|কঠিন|দুর্বল|কী পড়ব|কি পড়ব"},
{id:"thanks",re:"thank|dhonnobad|ধন্যবাদ",en:["You're welcome. Good luck with your finals!","Happy to help. Remember to take breaks."],bn:["স্বাগতম! ফাইনালের জন্য শুভকামনা।","সাহায্য করতে পেরে ভালো লাগল। বিরতি নিতে ভুলো না।"]}
];
const used={};let lastTopic=null,lastLang="en";
const next=(key,list)=>{used[key]=(used[key]??-1)+1;return list[used[key]%list.length]};
function planAnswer(id,lang,course){
  if(!plan)return lang==="bn"?"আগে উপরে তোমার কোর্সগুলো যোগ করো।":"Add your courses above first.";
  const items=plan.courses.map((c,i)=>({name:c.name,need:plan.r.pick[i].need,i}));
  const say=x=>x.need===null?(lang==="bn"?`${x.name}: এই ফাইনাল দিয়ে পাস সম্ভব নয়, শিক্ষকের সাথে কথা বলো`:`${x.name}: cannot pass with this final, talk to your teacher`):`${x.name}: ${x.need}/100`;
  const note=S.example?(lang==="bn"?" (এগুলো উদাহরণের কোর্স, তোমারটা বসাও।)":" (These are example courses. Enter your own.)"):"";
  if(course){const x=items[course.i];return (lang==="bn"?"ফাইনালে দরকার, ":"Needed on the final, ")+say(x)+(lang==="bn"?"। আগের বছরের প্রশ্ন দিয়ে শুরু করো।":". Start with a past paper to find your weak spots.")+note}
  if(id==="today"){if(!plan.p)return lang==="bn"?"কত দিন বাকি আর দিনে কত ঘণ্টা পড়বে, উপরে লেখো।":"Enter days left and study hours above.";
    let d=0;while(S.done[d]&&d<plan.p.days.length-1)d++;
    const t=plan.p.days[d].map((h,i)=>h?`${plan.courses[i].name} ${h} ${lang==="bn"?"ঘণ্টা":"h"}`:"").filter(Boolean).join(", ");
    return (lang==="bn"?`দিন ${d+1}: `:`Day ${d+1}: `)+t+note}
  if(id==="marks")return (lang==="bn"?(plan.r.ok?"ফাইনালে কমপক্ষে দরকার:\n":"টার্গেট জিপিএ এবার সম্ভব নয়। সর্বোচ্চের জন্য দরকার:\n"):(plan.r.ok?"Minimum needed on finals:\n":"Your target is out of reach. For the best possible GPA:\n"))+items.map(say).join("\n")+note;
  const hard=items.filter(x=>x.need!==null).sort((a,b)=>b.need-a.need);
  if(!hard.length)return items.map(say).join("\n")+note;
  const x=next("first",hard);
  return (lang==="bn"?`${x.name} পড়ো। এখানে ফাইনালে ${x.need} দরকার। সতেজ থাকা অবস্থায় এটা ধরো।`:`Work on ${x.name}. You need ${x.need} on its final, so tackle it while you are fresh.`)+note;
}
function reply(q){
  const text=q.normalize("NFC"),low=text.toLowerCase();
  const bangla=/[\u0980-\u09FF]/.test(text)||/\b(ami|amar|ki|kivabe|kemne|porbo|pora|ajke|koto|hobe|lagche|lagtese|chai)\b/.test(low);
  const more=rx("^\\s*(more|another|again|then|aro|আরও|আরো|তারপর)").test(text);
  const lang=bangla?"bn":more?lastLang:"en";lastLang=lang;
  if(CRISIS.test(text))return CRISIS_TEXT[lang];
  const course=plan&&plan.courses.map((c,i)=>({n:c.name.toLowerCase(),i})).find(c=>low.includes(c.n));
  if(course){lastTopic="first";return planAnswer("course",lang,course)}
  let topic=more?TOPICS.find(t=>t.id===lastTopic):TOPICS.find(t=>rx(t.re).test(text));
  if(topic){lastTopic=topic.id;return topic[lang]?next(topic.id+lang,topic[lang]):planAnswer(topic.id,lang)}
  return next("unknown"+lang,lang==="bn"?["দুঃখিত, প্রশ্নটা বুঝতে পারিনি। পড়ার রুটিন, মনে রাখা, মনোযোগ, ঘুম, পরীক্ষার চাপ বা তোমার মার্ক নিয়ে জিজ্ঞেস করো।","আমি সাধারণ একটা টিপস বট, সব প্রশ্নের উত্তর জানি না। যেমন লিখতে পারো: 'আজ কী পড়ব?'"]
  :["Sorry, I didn't understand that. Ask about your routine, memory, focus, sleep, exam stress or your marks.","I'm a simple tips bot and can't answer everything. Try: 'What should I study today?'"]);
}
function bubble(text,me){const b=el("div",{className:"msg"+(me?" me":""),textContent:text});$("log").append(b);$("log").scrollTop=$("log").scrollHeight;return b}
function ask(q){if(!q.trim())return;bubble(q,true);bubble(reply(q))}
$("ask").onsubmit=e=>{e.preventDefault();const q=$("q").value;$("q").value="";ask(q)};
$("chatnote").textContent="Ask in English or বাংলা. This is a built-in tips bot, not AI.";
$("q").placeholder="আজ কী পড়ব? / What should I study first?";
for(const t of ["What should I study today?","How do I memorise?","আমার কত মার্ক লাগবে?","পরীক্ষা নিয়ে ভয় লাগছে"]){const b=el("button",{type:"button",textContent:t});b.onclick=()=>ask(t);$("quick").append(b)}

fill();drawCourses();render();
