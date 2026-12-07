var KEY="studymate_v1", S={p:{n:"",b:"",s:"",h:4},subs:[],scores:[]}, tab="plan", quiz=null;
try{var raw=localStorage.getItem(KEY);if(raw)S=JSON.parse(raw)}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function $(s){return document.querySelector(s)}
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,5)}
function day0(d){d=new Date(d);d.setHours(0,0,0,0);return d}
function fmt(d){return d.toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short"})}
function prog(s){return s.topics.length?s.topics.filter(function(t){return t.d}).length/s.topics.length:0}

/* ---- profile ---- */
var pm={pn:"n",pb:"b",ps:"s",ph:"h"};
Object.keys(pm).forEach(function(id){var el=$("#"+id);el.value=S.p[pm[id]]||"";
 el.oninput=function(){S.p[pm[id]]=el.value;save();greet();if(tab==="plan")render()}});
function greet(){$("#greet").textContent=S.p.n?"Welcome, "+S.p.n+(S.p.b?" · "+S.p.b:"")+(S.p.s?" · Sem "+S.p.s:"")+". Let’s plan your week.":"Enter your details to personalise your plan."}

/* ---- nav ---- */
var tabs=[["plan","📅 Planner"],["topics","✅ Subjects & Topics"],["quiz","🧠 AI Quiz"],["prog","📈 Progress"]];
function nav(){$("#nav").innerHTML=tabs.map(function(t){return '<button class="'+(t[0]===tab?"on":"")+'" data-t="'+t[0]+'">'+t[1]+'</button>'}).join("");
 document.querySelectorAll("#nav button").forEach(function(b){b.onclick=function(){tab=b.dataset.t;render()}})}
function render(){nav();({plan:vPlan,topics:vTopics,quiz:vQuiz,prog:vProg})[tab]()}

/* ---- planner (priority = difficulty x urgency x weakness) ---- */
function planFor(d){
 var act=S.subs.filter(function(s){return s.exam&&day0(s.exam)>=d});
 var hrs=parseFloat(S.p.h)||4, ws=act.map(function(s){
  var left=Math.round((day0(s.exam)-d)/864e5);
  return {s:s,left:left,w:(+s.diff||2)*(1+10/(left+1))*(2-prog(s))}});
 var tot=ws.reduce(function(a,x){return a+x.w},0);
 return ws.map(function(x){x.h=Math.max(0.5,Math.round(hrs*x.w/tot*2)/2);return x});
}
function vPlan(){
 var t=day0(new Date()),h='<div class="card"><h2>7-day personalised study plan</h2>';
 if(!S.subs.some(function(s){return s.exam})){$("#view").innerHTML=h+'<p class="sub">Add subjects with exam dates in the “Subjects & Topics” tab to generate your plan.</p></div>';return}
 h+='<p class="sub">Nearer exams, harder subjects and weaker progress get more hours.</p><div class="sc"><table><tr><th>Day</th><th>Subject → hours</th></tr>';
 for(var i=0;i<7;i++){var d=new Date(t);d.setDate(t.getDate()+i);var p=planFor(d);
  h+='<tr><td>'+fmt(d)+'</td><td>'+(p.length?p.map(function(x){return '<span class="chip">'+esc(x.s.name)+' · '+x.h+'h</span>'}).join(""):'<span class="sub">No exams left</span>')+'</td></tr>'}
 $("#view").innerHTML=h+'</table></div></div>';
}

/* ---- subjects & topics ---- */
function vTopics(){
 var h='<div class="card"><h2>Add subject</h2><div class="row"><input id="sn" placeholder="Subject name"><input id="se" type="date">'+
 '<select id="sd"><option value="1">Easy</option><option value="2" selected>Medium</option><option value="3">Hard</option></select></div>'+
 '<input id="st" style="width:100%;margin-top:8px" placeholder="Topics, comma separated (e.g. Stack, Queue, Trees)">'+
 '<div style="margin-top:8px"><button id="add">Add subject</button></div></div>';
 S.subs.forEach(function(s){
  h+='<div class="card"><div class="row"><h2 style="flex:1;margin:0">'+esc(s.name)+'</h2><span class="sub">Exam: '+(s.exam?fmt(day0(s.exam)):"—")+'</span><button class="x" data-del="'+s.id+'">Delete</button></div>'+
  '<div class="bar" style="margin:8px 0"><i style="width:'+Math.round(prog(s)*100)+'%"></i></div>';
  s.topics.forEach(function(tp,i){h+='<label style="display:block"><input type="checkbox" style="flex:none" data-s="'+s.id+'" data-i="'+i+'"'+(tp.d?" checked":"")+'> '+esc(tp.t)+'</label>'});
  h+='</div>'});
 $("#view").innerHTML=h;
 $("#add").onclick=function(){var n=$("#sn").value.trim();if(!n)return;
  S.subs.push({id:uid(),name:n,exam:$("#se").value,diff:+$("#sd").value,topics:$("#st").value.split(",").map(function(x){return x.trim()}).filter(Boolean).map(function(x){return{t:x,d:false}})});save();render()};
 document.querySelectorAll("[data-del]").forEach(function(b){b.onclick=function(){S.subs=S.subs.filter(function(s){return s.id!==b.dataset.del});save();render()}});
 document.querySelectorAll("input[data-s]").forEach(function(c){c.onchange=function(){
  var s=S.subs.filter(function(x){return x.id===c.dataset.s})[0];s.topics[+c.dataset.i].d=c.checked;save();render()}});
}

/* ---- notes -> quiz (NLP: keyword blanking + distractors from the notes) ---- */
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
function mkQuiz(text){
 var sents=text.split(/(?<=[.!?])\s+|\n+/).map(function(s){return s.trim()}).filter(function(s){return s.split(/\s+/).length>=6});
 var pool={};(text.match(/[A-Za-z][A-Za-z-]{5,}/g)||[]).forEach(function(w){pool[w.toLowerCase()]=w});
 var all=Object.keys(pool),qs=[];
 shuffle(sents.slice()).slice(0,5).forEach(function(s){
  var ws=(s.match(/[A-Za-z][A-Za-z-]{5,}/g)||[]).sort(function(a,b){return b.length-a.length});if(!ws.length)return;
  var key=ws[0],opts=shuffle(all.filter(function(w){return w!==key.toLowerCase()})).slice(0,3).map(function(w){return pool[w]});
  if(opts.length<3)return;
  var o=shuffle(opts.concat([key]));
  qs.push({q:s.replace(key,"_____"),o:o,a:o.indexOf(key)})});
 return qs;
}
function vQuiz(){
 var h='<div class="card"><h2>Notes → Quiz</h2><p class="sub">Paste your notes (at least a few sentences). StudyMate turns them into fill-in-the-blank MCQs.</p>'+
 '<textarea id="nt" placeholder="Paste notes here…"></textarea><div style="margin-top:8px" class="row"><input id="qs" placeholder="Subject (for score tracking)"><button id="gen">Generate quiz</button></div></div>';
 if(quiz){h+='<div class="card"><h2>Quiz</h2>';
  quiz.q.forEach(function(q,i){h+='<div class="q"><b>'+(i+1)+'.</b> '+esc(q.q)+q.o.map(function(o,j){
   var fb="";if(quiz.done){fb=j===q.a?' class="good"':(quiz.ans[i]===j?' class="bad"':"")}
   return '<label'+fb+'><input type="radio" style="flex:none" name="q'+i+'" value="'+j+'"'+(quiz.ans[i]===j?" checked":"")+(quiz.done?" disabled":"")+'> '+esc(o)+'</label>'}).join("")+'</div>'});
  h+=quiz.done?'<p><b>Score: '+quiz.score+' / '+quiz.q.length+'</b></p>':'<button id="sub">Submit</button>';h+='</div>'}
 $("#view").innerHTML=h;
 $("#gen").onclick=function(){var q=mkQuiz($("#nt").value);
  if(!q.length){quiz=null;render();$("#view").insertAdjacentHTML("afterbegin",'<p class="bad">Please paste longer notes (several full sentences).</p>');return}
  quiz={q:q,ans:{},done:false,subj:$("#qs").value.trim()||"General"};render()};
 document.querySelectorAll("input[type=radio]").forEach(function(r){r.onchange=function(){quiz.ans[+r.name.slice(1)]=+r.value}});
 var sb=$("#sub");if(sb)sb.onclick=function(){quiz.score=quiz.q.filter(function(q,i){return quiz.ans[i]===q.a}).length;quiz.done=true;
  S.scores.push({d:new Date().toISOString(),s:quiz.subj,sc:quiz.score,t:quiz.q.length});save();render()};
}

/* ---- progress dashboard ---- */
function vProg(){
 var h='<div class="card"><h2>Syllabus completion</h2>';
 if(!S.subs.length)h+='<p class="sub">No subjects yet.</p>';
 S.subs.forEach(function(s){var p=Math.round(prog(s)*100);h+='<div style="margin:8px 0"><div class="row"><span style="flex:1">'+esc(s.name)+'</span><b>'+p+'%</b></div><div class="bar"><i style="width:'+p+'%"></i></div></div>'});
 h+='</div><div class="card"><h2>Quiz scores</h2>';
 if(!S.scores.length)h+='<p class="sub">Take a quiz to see your scores here.</p>';
 else{var avg=Math.round(S.scores.reduce(function(a,x){return a+x.sc/x.t},0)/S.scores.length*100);
  h+='<p>Average: <b>'+avg+'%</b> over '+S.scores.length+' quizzes</p>';
  S.scores.slice(-8).forEach(function(x){var p=Math.round(x.sc/x.t*100);h+='<div style="margin:6px 0"><div class="row"><span style="flex:1">'+esc(x.s)+' · '+new Date(x.d).toLocaleDateString()+'</span><b>'+x.sc+'/'+x.t+'</b></div><div class="bar"><i style="width:'+p+'%"></i></div></div>'})}
 h+='<div style="margin-top:10px"><button class="ghost" id="rs">Reset all data</button></div></div>';
 $("#view").innerHTML=h;
 var armed=false;$("#rs").onclick=function(){if(!armed){armed=true;this.textContent="Click again to confirm reset";return}
  S={p:{n:"",b:"",s:"",h:4},subs:[],scores:[]};save();location.reload()};
}
greet();render();
