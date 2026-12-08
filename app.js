// 1) ضع رابط مشروع Supabase ومفتاح anon/public من إعدادات مشروعك هنا.
const SUPABASE_URL = "https://yhtyvcnrfbssvqkfuyia.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_OE9B4e7Mc72ULsue4fcwMg_dIH4_LRn";
const configured = !SUPABASE_URL.includes("YOUR_") && !SUPABASE_ANON_KEY.includes("YOUR_");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { apikey: SUPABASE_ANON_KEY } } }) : null;
const $ = id => document.getElementById(id);
let questionCount = 0, currentActivity = null;
const QUESTION_TIME_SECONDS = 60;
let questionTimer = null, questionTimeLefts = [], participantAnswers = [], currentQuestionIndex = 0, submissionInProgress = false;

function msg(id, text, error=false){$(id).textContent=text;$(id).style.color=error?"#fca5a5":"#86efac"}
function show(el){$(el).classList.remove("hidden")} function hide(el){$(el).classList.add("hidden")}
function needConfig(){if(!db){alert("قبل الاستخدام، أضف رابط Supabase ومفتاح anon إلى app.js ثم نفّذ تعليمات README.");return false}return true}
$("adminOpen").onclick=()=>{show("adminArea");hide("activityArea");$("adminArea").scrollIntoView({behavior:"smooth"})};
$("addQuestion").onclick=()=>addQuestion();
function addQuestion(){
 questionCount++;const n=questionCount,box=document.createElement("div");box.className="question-card builder-question";box.dataset.q=n;
 box.innerHTML=`<div class="qtop"><b>السؤال ${n}</b><button class="outline small remove">حذف</button></div>
 <label>نص السؤال</label><input class="qtext" placeholder="اكتب السؤال هنا">
 <label>نوع السؤال</label><select class="question-type"><option value="choice">اختياري</option><option value="written">كتابي</option></select>
 <div class="choice-fields"><div class="options"></div><button class="outline small addopt" type="button">＋ خيار</button><div class="answerwrap"><label>الإجابة الصحيحة</label><select class="correct"><option value="0">الخيار الأول</option></select></div></div>
 <div class="written-fields hidden"><label>الإجابة النموذجية التي ستظهر بعد التصحيح</label><textarea class="model-answer" rows="2" placeholder="اكتب الإجابة الصحيحة النموذجية"></textarea></div>`;
 box.querySelector(".remove").onclick=()=>box.remove();
 const opts=box.querySelector(".options");
 function addOpt(){let i=opts.children.length;let inp=document.createElement("input");inp.className="option-input";inp.placeholder=`الخيار ${i+1}`;opts.append(inp);let o=document.createElement("option");o.value=i;o.textContent=`الخيار ${i+1}`;box.querySelector(".correct").append(o)}
 box.querySelector(".addopt").onclick=addOpt;
 box.querySelector(".question-type").onchange=()=>{const written=box.querySelector(".question-type").value==="written";box.querySelector(".choice-fields").classList.toggle("hidden",written);box.querySelector(".written-fields").classList.toggle("hidden",!written)};
 addOpt();addOpt();$("questions").append(box);if(typeof $("newType").onchange==="function")$("newType").onchange();
}
addQuestion();
$("newType").onchange=()=>{
 const poll=$("newType").value==="poll";
 document.querySelectorAll(".builder-question").forEach(box=>{
  if(poll){box.querySelector(".question-type").value="choice";box.querySelector(".question-type").disabled=true;box.querySelector(".choice-fields").classList.remove("hidden");box.querySelector(".written-fields").classList.add("hidden");box.querySelector(".answerwrap").classList.add("hidden");}
  else{box.querySelector(".question-type").disabled=false;box.querySelector(".answerwrap").classList.remove("hidden");}
 });
};
$("newType").onchange();
$("loginBtn").onclick=async()=>{
 if(!needConfig())return;msg("loginMsg","جارٍ تسجيل الدخول...");
 const {error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});
 if(error){msg("loginMsg",error.message,true);return} await loadAdmin();
};
$("logoutBtn").onclick=async()=>{if(db)await db.auth.signOut();hide("adminDashboard");show("adminLogin");msg("loginMsg","تم تسجيل الخروج")};
async function loadAdmin(){
 const {data:{user}}=await db.auth.getUser();if(!user)return;
 const {data:admin,error}=await db.from("admins").select("user_id").eq("user_id",user.id).maybeSingle();
 if(error||!admin){await db.auth.signOut();msg("loginMsg","هذا الحساب غير مفعّل كمشرف. راجع إعدادات المسؤول.",true);return}
 hide("adminLogin");show("adminDashboard");await listActivities();
}
$("createBtn").onclick=async()=>{
 if(!needConfig())return;const title=$("newTitle").value.trim();if(!title){msg("createMsg","اكتب عنوان النشاط.",true);return}
 const names=$("participantNames").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(!names.length){msg("createMsg","أضف اسم مشارك واحداً على الأقل، كل اسم بسطر.",true);return}
 if(new Set(names.map(x=>x.toLowerCase())).size!==names.length){msg("createMsg","يوجد اسم مكرر؛ احذف التكرار.",true);return}
 const type=$("newType").value, blocks=[...$("questions").querySelectorAll(".builder-question")];
 if(!blocks.length){msg("createMsg","أضف سؤالاً واحداً على الأقل.",true);return}
 const questions=[];
 for(const b of blocks){
  const prompt=b.querySelector(".qtext").value.trim();
  const questionType=b.querySelector(".question-type").value;
  if(!prompt){msg("createMsg","اكتب نص كل سؤال.",true);return}
  if(questionType==="written"){
   const model=b.querySelector(".model-answer").value.trim();
   if(type==="poll"){msg("createMsg","الأسئلة الكتابية المتطلبة للتصحيح متاحة في اللغز والامتحان فقط.",true);return}
   if(!model){msg("createMsg","اكتب الإجابة النموذجية لكل سؤال كتابي.",true);return}
   questions.push({prompt,question_type:"written",options:[],correct_index:null,model_answer:model});
  }else{
   const opts=[...b.querySelectorAll(".option-input")].map(x=>x.value.trim()).filter(Boolean);
   if(opts.length<2){msg("createMsg","كل سؤال اختياري يحتاج خيارين على الأقل.",true);return}
   const correct=type==="poll"?null:Number(b.querySelector(".correct").value);
   questions.push({prompt,question_type:"choice",options:opts,correct_index:correct,model_answer:null});
  }
 }
 msg("createMsg","جارٍ إنشاء النشاط والأكواد الشخصية...");
 const makeCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),x=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x%32]).join("");
 const {data:{user}}=await db.auth.getUser();
 const {data:activity,error}=await db.from("activities").insert({owner_id:user.id,title,description:$("newDesc").value.trim(),kind:type,access_code:makeCode()}).select().single();
 if(error){msg("createMsg",error.message,true);return}
 const rows=questions.map((q,i)=>({activity_id:activity.id,position:i+1,prompt:q.prompt,question_type:q.question_type,options:q.options,correct_index:q.correct_index,model_answer:q.model_answer}));
 const {error:qerr}=await db.from("questions").insert(rows);
 if(qerr){await db.from("activities").delete().eq("id",activity.id);msg("createMsg","تعذر حفظ الأسئلة: "+qerr.message,true);return}
 const people=names.map(name=>({activity_id:activity.id,display_name:name,access_code:makeCode()}));
 const {data:createdPeople,error:perr}=await db.from("participants").insert(people).select("display_name,access_code");
 if(perr){await db.from("activities").delete().eq("id",activity.id);msg("createMsg","تعذر إنشاء أكواد المشاركين. تأكد أنك نفذت migration.sql: "+perr.message,true);return}
 let out=`<b>تم إنشاء ${kindName(type)} بنجاح!</b><p>أكواد الدخول الخاصة:</p>`;
 createdPeople.forEach(p=>{out+=`<div class="activity-item"><span>${escapeHtml(p.display_name)}</span><span class="code">${p.access_code}</span><button class="outline small copy-person" data-code="${p.access_code}">نسخ</button></div>`});
 $("createMsg").innerHTML=out;
 $("createMsg").querySelectorAll(".copy-person").forEach(b=>b.onclick=()=>navigator.clipboard.writeText(b.dataset.code));
 $("newTitle").value="";$("newDesc").value="";$("participantNames").value="";$("questions").innerHTML="";questionCount=0;addQuestion();await listActivities();
};
async function listActivities(){
 const {data:activities,error}=await db.from("activities")
  .select("id,title,description,kind,is_active,created_at")
  .order("created_at",{ascending:false});
 if(error){$("myActivities").textContent=error.message;return}
 const ids=(activities||[]).map(a=>a.id);
 let participants=[];
 if(ids.length){
  const result=await db.from("participants").select("id,activity_id,display_name,access_code").in("activity_id",ids);
  if(result.error){$("myActivities").textContent="تعذر تحميل المشاركين: "+result.error.message;return}
  participants=result.data||[];
 }
 $("myActivities").innerHTML=activities.length?"":"لا توجد أنشطة بعد.";
 activities.forEach(a=>{
  const people=participants.filter(p=>p.activity_id===a.id);
  const el=document.createElement("div");el.className="activity-item";
  const info=document.createElement("div");
  const peopleHtml=people.map(p=>`<div>${escapeHtml(p.display_name)}: <span class="code">${escapeHtml(p.access_code)}</span></div>`).join("");
  info.innerHTML=`<b>${escapeHtml(a.title)}</b><p>${kindName(a.kind)} · ${a.is_active?"نشط":"متوقف"}</p><small>${peopleHtml}</small>`;
  const actions=document.createElement("div");actions.className="activity-actions";
  const toggle=document.createElement("button");toggle.className="outline small";toggle.textContent=a.is_active?"إيقاف":"تفعيل";
  toggle.onclick=async()=>{const {error}=await db.from("activities").update({is_active:!a.is_active}).eq("id",a.id);if(error)alert(error.message);else await listActivities()};
  const edit=document.createElement("button");edit.className="outline small";edit.textContent="تعديل";
  edit.onclick=()=>editActivity(a);
  const results=document.createElement("button");results.className="outline small";results.textContent="النتائج";
  results.onclick=()=>showResults(a);
  const del=document.createElement("button");del.className="danger small";del.textContent="حذف";
  del.onclick=()=>deleteActivity(a);
  const peopleBtn=document.createElement("button");peopleBtn.className="outline small";peopleBtn.textContent="إدارة المشاركين";peopleBtn.onclick=()=>manageParticipants(a,people);
  actions.append(toggle,edit,peopleBtn,results,del);el.append(info,actions);$("myActivities").append(el);
 });
}
async function editActivity(activity){
 const {data:questions,error}=await db.from("questions").select("id,position,prompt,options,correct_index,question_type,model_answer").eq("activity_id",activity.id).order("position");
 if(error){alert("تعذر تحميل الأسئلة: "+error.message);return}
 const modal=document.createElement("div");modal.className="editor-backdrop";
 modal.innerHTML=`<div class="editor-modal"><div class="sectionhead"><h2>تعديل النشاط</h2><button class="outline small cancel">إغلاق</button></div><label>عنوان النشاط</label><input class="ed-title"><label>الوصف</label><textarea class="ed-desc" rows="2"></textarea><label>نوع النشاط</label><select class="ed-kind"><option value="poll">استطلاع رأي</option><option value="quiz">لغز</option><option value="exam">امتحان</option></select><div class="sectionhead"><h3>الأسئلة</h3><button class="outline small add-q">＋ إضافة سؤال</button></div><div class="ed-questions"></div><div class="editor-footer"><button class="primary save">إتمام التغييرات</button><button class="outline cancel">إلغاء</button></div><small class="ed-msg"></small></div>`;
 document.body.append(modal);const $m=sel=>modal.querySelector(sel);
 $m('.ed-title').value=activity.title;$m('.ed-desc').value=activity.description||'';$m('.ed-kind').value=activity.kind;
 const addEditorQuestion=q=>{const card=document.createElement('div');card.className='question-card ed-q';card.innerHTML=`<div class="qtop"><b>سؤال</b><button type="button" class="danger small remove-q">حذف السؤال</button></div><label>نص السؤال</label><input class="ed-prompt"><label>نوع السؤال</label><select class="ed-type"><option value="choice">اختياري</option><option value="written">كتابي</option></select><div class="ed-choice"><label>الخيارات (كل خيار بسطر)</label><textarea class="ed-options" rows="3"></textarea><label>رقم الإجابة الصحيحة</label><input class="ed-correct" type="number" min="1"></div><div class="ed-written"><label>الإجابة النموذجية</label><textarea class="ed-model" rows="2"></textarea></div>`;
 card.dataset.id=q?.id||'';card.querySelector('.ed-prompt').value=q?.prompt||'';card.querySelector('.ed-type').value=q?.question_type||'choice';card.querySelector('.ed-options').value=(q?.options||[]).join('\n');card.querySelector('.ed-correct').value=q?.correct_index==null?'1':Number(q.correct_index)+1;card.querySelector('.ed-model').value=q?.model_answer||'';
 const sync=()=>{const written=card.querySelector('.ed-type').value==='written';card.querySelector('.ed-choice').classList.toggle('hidden',written||$m('.ed-kind').value==='poll');card.querySelector('.ed-written').classList.toggle('hidden',!written);if($m('.ed-kind').value==='poll'){card.querySelector('.ed-type').value='choice';card.querySelector('.ed-type').disabled=true}else card.querySelector('.ed-type').disabled=false};
 card.querySelector('.ed-type').onchange=sync;card.querySelector('.remove-q').onclick=()=>card.remove();$m('.ed-questions').append(card);sync();};
 questions.forEach(addEditorQuestion);$m('.add-q').onclick=()=>addEditorQuestion(null);$m('.ed-kind').onchange=()=>[...modal.querySelectorAll('.ed-q')].forEach(c=>{const t=c.querySelector('.ed-type');if($m('.ed-kind').value==='poll'){t.value='choice';t.disabled=true}else t.disabled=false;c.querySelector('.ed-choice').classList.toggle('hidden',$m('.ed-kind').value==='poll');c.querySelector('.ed-written').classList.toggle('hidden',t.value!=='written')});
 modal.querySelectorAll('.cancel').forEach(b=>b.onclick=()=>modal.remove());
 $m('.save').onclick=async()=>{const title=$m('.ed-title').value.trim(),description=$m('.ed-desc').value.trim(),kind=$m('.ed-kind').value,cards=[...modal.querySelectorAll('.ed-q')];if(!title||!cards.length){$m('.ed-msg').textContent='أدخل عنواناً وسؤالاً واحداً على الأقل.';return}
 const rows=[];for(let i=0;i<cards.length;i++){const c=cards[i],promptText=c.querySelector('.ed-prompt').value.trim(),type=c.querySelector('.ed-type').value;if(!promptText){$m('.ed-msg').textContent=`اكتب نص السؤال ${i+1}.`;return}if(type==='written'){const model=c.querySelector('.ed-model').value.trim();if(kind==='poll'||!model){$m('.ed-msg').textContent='السؤال الكتابي يحتاج إجابة نموذجية ولا يُسمح به في الاستطلاع.';return}rows.push({id:c.dataset.id||undefined,activity_id:activity.id,position:i+1,prompt:promptText,question_type:'written',options:[],correct_index:null,model_answer:model})}else{const opts=c.querySelector('.ed-options').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);const ci=Number(c.querySelector('.ed-correct').value)-1;if(opts.length<2){$m('.ed-msg').textContent=`أضف خيارين على الأقل للسؤال ${i+1} كل واحد بسطر.`;return}if(kind!=='poll'&&(!Number.isInteger(ci)||ci<0||ci>=opts.length)){$m('.ed-msg').textContent=`رقم الإجابة الصحيحة غير صالح للسؤال ${i+1}.`;return}rows.push({id:c.dataset.id||undefined,activity_id:activity.id,position:i+1,prompt:promptText,question_type:'choice',options:opts,correct_index:kind==='poll'?null:ci,model_answer:null})}}
 const {count}=await db.from('submissions').select('id',{count:'exact',head:true}).eq('activity_id',activity.id);if((count||0)>0&&!confirm('تنبيه: تعديل الأسئلة سيؤثر على عرض وتصحيح المشاركات السابقة. هل تريد إتمام التغييرات؟'))return;
 $m('.save').disabled=true;$m('.ed-msg').textContent='جارٍ حفظ التغييرات...';
 let {error:ae}=await db.from('activities').update({title,description,kind}).eq('id',activity.id);if(ae){$m('.ed-msg').textContent=ae.message;$m('.save').disabled=false;return}
 // Move current positions temporarily to avoid unique(activity_id, position) conflicts when a middle question is removed.
 const existingIds=questions.map(q=>q.id),keepIds=rows.filter(r=>r.id).map(r=>r.id);
 for(let i=0;i<questions.length;i++){const {error:tempError}=await db.from('questions').update({position:-10000-(i+1)}).eq('id',questions[i].id);if(tempError){$m('.ed-msg').textContent='تعذر تجهيز ترتيب الأسئلة: '+tempError.message;$m('.save').disabled=false;return}}
 for(const r of rows){let err;if(r.id){const {id,...payload}=r;({error:err}=await db.from('questions').update(payload).eq('id',id).eq('activity_id',activity.id))}else{({error:err}=await db.from('questions').insert(r))}if(err){$m('.ed-msg').textContent='تعذر حفظ سؤال: '+err.message;$m('.save').disabled=false;return}}
 const removed=existingIds.filter(id=>!keepIds.includes(id));if(removed.length){const {error:de}=await db.from('questions').delete().in('id',removed);if(de){$m('.ed-msg').textContent='تم حفظ بعض التعديلات لكن تعذر حذف الأسئلة المحذوفة: '+de.message;$m('.save').disabled=false;return}}
 modal.remove();alert('تم إتمام التغييرات بنجاح.');await listActivities();};
}
async function manageParticipants(activity,people){
 const modal=document.createElement('div');modal.className='editor-backdrop';modal.innerHTML=`<div class="editor-modal"><div class="sectionhead"><h2>إدارة المشاركين</h2><button class="outline small close">إغلاق</button></div><p class="muted">إضافة مشاركين جدد أو حذف مشارك أو إعادة المحاولة لشخص محدد.</p><label>إضافة أسماء جديدة (كل اسم بسطر)</label><textarea class="new-people" rows="3" placeholder="اسم المشارك"></textarea><button class="primary add-people">إضافة وتوليد الأكواد</button><small class="people-msg"></small><hr><h3>المشاركون الحاليون</h3><div class="people-list"></div></div>`;document.body.append(modal);const $m=s=>modal.querySelector(s);$m('.close').onclick=()=>modal.remove();
 const render=()=>{$m('.people-list').innerHTML='';people.forEach(p=>{const row=document.createElement('div');row.className='activity-item';row.innerHTML=`<div><b>${escapeHtml(p.display_name)}</b><div>الكود: <span class="code">${escapeHtml(p.access_code)}</span></div></div><div class="activity-actions"><button class="outline small reset">إعادة الامتحان</button><button class="danger small remove">حذف</button></div>`;row.querySelector('.reset').onclick=async()=>{if(!confirm(`إعادة المحاولة لـ ${p.display_name}؟ سيتم حذف تسليمه السابق فقط ليتمكن من الحل من جديد.`))return;const {error}=await db.rpc('admin_reset_participant_attempt',{p_participant_id:p.id});if(error){alert('تعذر إعادة المحاولة: '+error.message);return}alert('تمت إعادة المحاولة. الكود نفسه صالح الآن.');};row.querySelector('.remove').onclick=async()=>{if(!confirm(`حذف ${p.display_name} وكود دخوله وتسليمه؟`))return;const {error}=await db.rpc('admin_remove_participant',{p_participant_id:p.id});if(error){alert('تعذر الحذف: '+error.message);return}people=people.filter(x=>x.id!==p.id);render();await listActivities()};$m('.people-list').append(row)})};render();
 $m('.add-people').onclick=async()=>{const names=$m('.new-people').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!names.length){$m('.people-msg').textContent='اكتب اسماً واحداً على الأقل.';return}const rows=names.map(display_name=>({activity_id:activity.id,display_name,access_code:Array.from(crypto.getRandomValues(new Uint8Array(5)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('')}));const {data,error}=await db.from('participants').insert(rows).select('id,display_name,access_code');if(error){$m('.people-msg').textContent='تعذر الإضافة: '+error.message;return}people.push(...data);$m('.new-people').value='';$m('.people-msg').innerHTML='تمت الإضافة:<br>'+data.map(x=>`${escapeHtml(x.display_name)}: <b class="code">${escapeHtml(x.access_code)}</b>`).join('<br>');render();await listActivities()};
}
async function deleteActivity(activity){
 if(!confirm(`هل أنت متأكد من حذف "${activity.title}"؟ سيتم حذف الأسئلة وأكواد المشاركين والمشاركات المرتبطة به نهائياً.`))return;
 const {error}=await db.from("activities").delete().eq("id",activity.id);
 if(error){alert("تعذر حذف النشاط: "+error.message);return}
 alert("تم حذف النشاط بنجاح.");
 await listActivities();
}

async function showResults(activity){
 const host=document.getElementById("resultsPanel") || document.createElement("div");
 host.id="resultsPanel";host.className="panel results-panel";
 const list=document.getElementById("myActivities");
 if(!document.getElementById("resultsPanel"))list.parentNode.insertBefore(host,list.nextSibling);
 host.innerHTML=`<h3>نتائج: ${escapeHtml(activity.title)}</h3><p>جارٍ تحميل النتائج...</p>`;
 host.scrollIntoView({behavior:"smooth",block:"start"});
 const [sr,qr]=await Promise.all([
  db.from("submissions").select("id,participant_name,answers,score,total,created_at,written_grades,reviewed").eq("activity_id",activity.id).order("created_at",{ascending:false}),
  db.from("questions").select("position,prompt,options,correct_index,question_type,model_answer").eq("activity_id",activity.id).order("position")
 ]);
 if(sr.error||qr.error){host.innerHTML=`<h3>تعذر تحميل النتائج</h3><p>${escapeHtml((sr.error||qr.error).message)}</p>`;return}
 const submissions=sr.data||[],questions=qr.data||[];
 if(!submissions.length){host.innerHTML=`<h3>نتائج: ${escapeHtml(activity.title)}</h3><p>لا توجد مشاركات حتى الآن.</p><button class="outline small" id="closeResults">إغلاق النتائج</button>`;host.querySelector("#closeResults").onclick=()=>host.remove();return}
 let html=`<h3>نتائج: ${escapeHtml(activity.title)}</h3><p><b>عدد المشاركات: ${submissions.length}</b></p>`;
 if(activity.kind==="poll"){
  html+="<h4>ملخص التصويت</h4>";
  questions.forEach((q,i)=>{const counts=(q.options||[]).map(()=>0);submissions.forEach(s=>{const v=Number(s.answers?.[i]);if(Number.isInteger(v)&&v>=0&&v<counts.length)counts[v]++});html+=`<div class="question-card"><b>${i+1}. ${escapeHtml(q.prompt)}</b>`;counts.forEach((n,j)=>{const pct=Math.round(n/submissions.length*100);html+=`<p>${escapeHtml(q.options[j])} — <b>${n}</b> صوت (${pct}%)</p><div class="pollbar"><div style="width:${pct}%"></div></div>`});html+="</div>"});
 }
 html+="<h4>تفاصيل المشاركات والتصحيح</h4>";
 submissions.forEach((sub,idx)=>{
  const who=sub.participant_name||`مشارك ${idx+1}`;const grades=sub.written_grades||{};
  html+=`<div class="question-card"><b>${escapeHtml(who)}</b>`;
  if(activity.kind!=="poll"){const hasWritten=questions.some(q=>q.question_type==="written");html+=`<p>النتيجة الحالية: <b>${sub.score??0} من ${sub.total}</b> ${!hasWritten||sub.reviewed?'<span class="graded-pill">تم التصحيح تلقائياً</span>':'<span class="pending-pill">بانتظار تصحيح الأسئلة الكتابية</span>'}</p>`;}
  questions.forEach((q,i)=>{
   const raw=Array.isArray(sub.answers)?sub.answers[i]:null;
   if(q.question_type==="written"){
    const grade=grades[String(q.position)];
    html+=`<div class="question-card"><b>${i+1}. ${escapeHtml(q.prompt)} — <span class="written-tag">كتابي</span></b><p>إجابة المشارك:</p><div class="answer-box">${escapeHtml(raw||"لم يكتب إجابة")}</div><p>الإجابة النموذجية: <b>${escapeHtml(q.model_answer||"غير محددة")}</b></p>`;
    if(activity.kind!=="poll")html+=`<label>نتيجة التصحيح</label><select class="grade-select" data-pos="${q.position}" data-sub="${sub.id}"><option value="" ${grade===undefined?'selected':''}>لم يتم التصحيح</option><option value="true" ${grade===true?'selected':''}>✓ صحيحة</option><option value="false" ${grade===false?'selected':''}>✗ خاطئة</option></select>`;
    html+=`</div>`;
   }else{
    const v=Number(raw),answer=(q.options||[])[v],ci=q.correct_index==null?-1:Number(q.correct_index),correct=(q.options||[])[ci];
    const ok=v===ci&&ci>=0;
    html+=`<div class="question-card"><b>${i+1}. ${escapeHtml(q.prompt)} — <span class="written-tag">اختياري</span></b><p>إجابة المشارك: ${answer===undefined?"لم يجب":escapeHtml(answer)} ${activity.kind==="poll"?"":`<b class="${ok?'good-text':'bad-text'}">${ok?'✓ صحيحة':'✗ خاطئة'}</b>`}</p>${activity.kind==="poll"?"":`<p>الإجابة الصحيحة: <b class="good-text">${correct===undefined?'غير محددة':escapeHtml(correct)}</b></p>`}</div>`;
   }
  });
  if(activity.kind!=="poll"&&questions.some(q=>q.question_type==="written"))html+=`<button class="primary small save-grades" data-sub="${sub.id}">حفظ التصحيح لهذا المشارك</button><small class="grade-msg" data-sub="${sub.id}"></small>`;
  html+="</div>";
 });
 html+="<button class='outline small' id='closeResults'>إغلاق النتائج</button>";
 host.innerHTML=html;
 host.querySelectorAll(".save-grades").forEach(btn=>btn.onclick=async()=>{
  const subId=btn.dataset.sub,grades={};
  host.querySelectorAll(`.grade-select[data-sub="${subId}"]`).forEach(sel=>{if(sel.value!=="")grades[sel.dataset.pos]=sel.value==="true"});
  const msgEl=host.querySelector(`.grade-msg[data-sub="${subId}"]`);
  btn.disabled=true;btn.textContent="جارٍ حفظ التصحيح...";
  const {data,error}=await db.rpc("grade_written_submission",{p_submission_id:subId,p_grades:grades});
  btn.disabled=false;btn.textContent="حفظ التصحيح لهذا المشارك";
  if(error){msgEl.textContent="تعذر الحفظ: "+error.message;msgEl.style.color="#fca5a5";return}
  msgEl.textContent="تم حفظ التصحيح والنتيجة النهائية.";msgEl.style.color="#86efac";
  await showResults(activity);
 });
 host.querySelector("#closeResults").onclick=()=>host.remove();
}
function kindName(k){return ({poll:"استطلاع رأي",quiz:"لغز",exam:"امتحان"})[k]||k}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("joinBtn").onclick=join;
if($("reviewBtn"))$("reviewBtn").onclick=reviewByCode;
$("joinCode").addEventListener("keydown",e=>{if(e.key==="Enter")join()});
async function join(){
 if(!needConfig())return;const code=$("joinCode").value.trim().toUpperCase();if(!code){msg("joinMsg","أدخل الرمز أولاً.",true);return}
 msg("joinMsg","جارٍ البحث عن النشاط...");
 const {data,error}=await db.rpc("get_activity_by_code",{p_code:code});
 if(error||!data){msg("joinMsg","الرمز غير صحيح أو النشاط غير متاح.",true);return}
 if(data.already_submitted){msg("joinMsg","هذا الرمز سلّم النشاط مسبقاً. استخدم زر مراجعة التصحيح.",true);return}
 currentActivity=data;renderActivity(data);show("activityArea");hide("adminArea");$("activityArea").scrollIntoView({behavior:"smooth"});msg("joinMsg","");
}
async function reviewByCode(){
 if(!needConfig())return;const code=$("joinCode").value.trim().toUpperCase();if(!code){msg("joinMsg","أدخل الرمز نفسه الذي استخدمته في الحل.",true);return}
 msg("joinMsg","جارٍ تحميل التصحيح...");
 const {data,error}=await db.rpc("get_submission_review_by_code",{p_code:code});
 if(error||!data){msg("joinMsg","لم نعثر على تسليم بهذا الرمز. تأكد من الرمز وأنك سلّمت النشاط أولاً.",true);return}
 const area=$("activityArea");show("activityArea");hide("adminArea");
 if(data.is_poll){area.innerHTML=`<h2>تم استلام مشاركتك</h2><p>هذا استطلاع رأي ولا يحتوي على تصحيح إجابات.</p>`;}
 else if((data.questions||[]).some(q=>q.question_type==="written")&&!data.reviewed){area.innerHTML=`<div class="result">تم استلام إجاباتك بنجاح</div><p class="pending-pill">إجاباتك الكتابية ما زالت بانتظار تصحيح المشرف.</p><p class="muted">ارجع إلى هذا المكان لاحقاً واستخدم الرمز نفسه لمراجعة التصحيح.</p>`;}
 else{
  let html=`<h2>مراجعة التصحيح</h2><p>الاسم: <b>${escapeHtml(data.participant_name)}</b></p><p>النشاط: <b>${escapeHtml(data.activity_title)}</b></p><h3>النتيجة النهائية: ${data.score} من ${data.total}</h3>`;
  (data.questions||[]).forEach((q,i)=>{html+=`<div class="question-card"><b>${i+1}. ${escapeHtml(q.prompt)}</b><p>إجابتك: <b>${escapeHtml(q.answer||"لم تجب")}</b></p>`;if(q.question_type==="written"){html+=`<p class="${q.is_correct?'good-text':'bad-text'}">${q.is_correct?'✓ إجابة صحيحة':'✗ إجابة خاطئة'}</p><p>الإجابة النموذجية: <b>${escapeHtml(q.model_answer||'غير محددة')}</b></p>`}else{html+=`<p class="${q.is_correct?'good-text':'bad-text'}">${q.is_correct?'✓ إجابة صحيحة':'✗ إجابة خاطئة'}</p><p>الإجابة الصحيحة: <b class="good-text">${escapeHtml(q.correct_answer||'غير محددة')}</b></p>`}html+=`</div>`});
  area.innerHTML=html;
 }
 area.scrollIntoView({behavior:"smooth"});msg("joinMsg","");
}
function renderActivity(a){
 if(questionTimer){clearInterval(questionTimer);questionTimer=null;}
 currentActivity=a;
 currentQuestionIndex=0;
 submissionInProgress=false;
 participantAnswers=(a.questions||[]).map(q=>q.question_type==="written"?"":-1);
 questionTimeLefts=(a.questions||[]).map(()=>QUESTION_TIME_SECONDS);
 const area=$("activityArea");
 area.innerHTML=`<div class="eyebrow">${kindName(a.kind)}</div><h2>نورت ${escapeHtml(a.participant_name)}! 👋</h2><p class="muted">بدأ ${kindName(a.kind)}: <b>${escapeHtml(a.title)}</b></p><p class="muted">${escapeHtml(a.description||"")}</p><div class="question-card" style="margin-top:18px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap"><b id="questionProgress"></b><b id="questionTimer" style="color:#fbbf24">⏱ 60 ثانية</b></div><div style="height:7px;background:#263449;border-radius:9px;overflow:hidden;margin:12px 0"><div id="questionProgressBar" style="height:100%;width:0%;background:#8b5cf6;transition:width .25s"></div></div><div id="participantQuestions"></div><div style="display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;margin-top:18px"><button id="prevQuestion" class="outline">السابق</button><button id="nextQuestion" class="primary">التالي ←</button><button id="submitAnswers" class="primary" style="display:none">تسليم الإجابات</button></div><small id="submitMsg"></small></div>`;
 $("prevQuestion").onclick=()=>{if(currentQuestionIndex>0){currentQuestionIndex--;renderCurrentQuestion()}};
 $("nextQuestion").onclick=()=>{if(currentQuestionIndex<a.questions.length-1){currentQuestionIndex++;renderCurrentQuestion()}else submitAnswers()};
 $("submitAnswers").onclick=submitAnswers;
 renderCurrentQuestion();
}
function renderCurrentQuestion(){
 if(!currentActivity)return;
 if(questionTimer){clearInterval(questionTimer);questionTimer=null;}
 const questions=currentActivity.questions||[];
 if(!questions.length){msg("submitMsg","هذا النشاط لا يحتوي على أسئلة.",true);return;}
 const q=questions[currentQuestionIndex];
 const host=$("participantQuestions");
 host.innerHTML="";
 const h=document.createElement("h3");h.textContent=`${currentQuestionIndex+1}. ${q.prompt}`;host.append(h);
 if(q.question_type==="written"){
  const ta=document.createElement("textarea");ta.rows=5;ta.maxLength=5000;ta.placeholder="اكتب إجابتك هنا...";ta.value=participantAnswers[currentQuestionIndex]||"";ta.oninput=()=>{participantAnswers[currentQuestionIndex]=ta.value};host.append(ta);
 }else{
  (q.options||[]).forEach((op,j)=>{
   const l=document.createElement("label");l.className="choice";
   const r=document.createElement("input");r.type="radio";r.name="currentQuestionAnswer";r.value=j;r.checked=participantAnswers[currentQuestionIndex]===j;
   r.onchange=()=>{participantAnswers[currentQuestionIndex]=j;};
   l.append(r,document.createTextNode(op));host.append(l);
  });
 }
 $("questionProgress").textContent=`السؤال ${currentQuestionIndex+1} من ${questions.length}`;
 $("questionProgressBar").style.width=`${((currentQuestionIndex+1)/questions.length)*100}%`;
 $("prevQuestion").disabled=currentQuestionIndex===0;
 $("prevQuestion").style.opacity=currentQuestionIndex===0?".45":"1";
 $("nextQuestion").style.display=currentQuestionIndex===questions.length-1?"none":"inline-flex";
 $("submitAnswers").style.display=currentQuestionIndex===questions.length-1?"inline-flex":"none";
 updateQuestionTimerDisplay();
 if(questionTimeLefts[currentQuestionIndex]<=0){handleQuestionTimeout();return;}
 questionTimer=setInterval(()=>{
  if(!currentActivity||submissionInProgress){clearInterval(questionTimer);questionTimer=null;return;}
  questionTimeLefts[currentQuestionIndex]=Math.max(0,questionTimeLefts[currentQuestionIndex]-1);
  updateQuestionTimerDisplay();
  if(questionTimeLefts[currentQuestionIndex]===0)handleQuestionTimeout();
 },1000);
}
function updateQuestionTimerDisplay(){
 const el=$("questionTimer");if(!el)return;
 const left=questionTimeLefts[currentQuestionIndex]||0;
 el.textContent=`⏱ ${left} ثانية`;
 el.style.color=left<=10?"#f87171":"#fbbf24";
}
function handleQuestionTimeout(){
 if(questionTimer){clearInterval(questionTimer);questionTimer=null;}
 if(participantAnswers[currentQuestionIndex]===undefined)participantAnswers[currentQuestionIndex]=-1;
 if(currentQuestionIndex<(currentActivity.questions.length-1)){
  currentQuestionIndex++;
  renderCurrentQuestion();
 }else{
  msg("submitMsg","انتهى وقت آخر سؤال، جارٍ تسليم إجاباتك...");
  submitAnswers();
 }
}
async function submitAnswers(){
 if(!currentActivity||submissionInProgress)return;
 if(questionTimer){clearInterval(questionTimer);questionTimer=null;}
 submissionInProgress=true;
 const button=$("submitAnswers");if(button){button.disabled=true;button.textContent="جارٍ التسليم...";}
 const answers=participantAnswers.map(v=>typeof v==="string"?v:(Number.isInteger(v)?v:-1));
 const {data,error}=await db.rpc("submit_activity_answers",{p_code:$("joinCode").value.trim().toUpperCase(),p_name:"",p_answers:answers});
 if(error){
  submissionInProgress=false;
  if(button){button.disabled=false;button.textContent="تسليم الإجابات";}
  const already=error.message.includes("Already submitted");
  msg("submitMsg",already?"هذا الكود سلّم الإجابات مسبقاً ولا يمكن استخدامه مرة ثانية.":"تعذر إرسال الإجابات: "+error.message,true);
  return;
 }
 $("activityArea").innerHTML=data.awaiting_written_review
  ?`<div class="result"><h2>بانتظار تصحيح الإجابات الكتابية</h2><p class="muted">تم تصحيح الاختياري تلقائياً. استخدم الرمز نفسه لاحقاً لمراجعة النتيجة النهائية بعد تصحيح الكتابي.</p><p class="muted">نتيجة الاختياري: ${data.score??0} من ${data.total}</p></div>`
  : data.score===null
    ?`<div class="result"><h2>شكراً لمشاركتك!</h2><p class="muted">تم تسجيل إجاباتك.</p></div>`
    :`<div class="result"><h2>نتيجتك: ${data.score} من ${data.total}</h2><p class="muted">تم تصحيح إجاباتك الاختيارية تلقائياً.</p></div>`;
}
(async()=>{if(!configured)return;const {data:{session}}=await db.auth.getSession();if(session)await loadAdmin()})();
