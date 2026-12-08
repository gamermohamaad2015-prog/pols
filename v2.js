/* M7MD Polls 2.0 - dashboard, points, badges, daily challenge, bank, reports, notices, certificates */
(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const code = () => ($('joinCode')?.value || '').trim().toUpperCase();
 const say = (id,t,bad=false) => { const e=$(id); if(e){e.textContent=t;e.style.color=bad?'#fca5a5':'#86efac';} };
 const panel = () => $('activityArea');
 async function studentDashboard(){
  if(!window.supabase || typeof db==='undefined'){say('joinMsg','تعذر الاتصال بقاعدة البيانات.',true);return;}
  if(!code()){say('joinMsg','أدخل الرمز الشخصي أولاً.',true);return;}
  say('joinMsg','جارٍ تحميل لوحة إنجازك...');
  const [{data,error},{data:leaders,error:le}] = await Promise.all([
   db.rpc('get_student_dashboard',{p_code:code()}), db.rpc('get_student_leaderboard',{p_code:code()})
  ]);
  if(error||!data){say('joinMsg','لم نتمكن من العثور على هذا الرمز. '+(error?.message||''),true);return;}
  const badges=(data.badges||[]).map(b=>`<span class="v2-badge">${esc(b.icon)} ${esc(b.name)}</span>`).join('')||'<span class="muted">لا توجد أوسمة بعد، ابدأ بالمشاركة!</span>';
  const recent=(data.recent||[]).map(r=>`<div class="activity-item"><div><b>${esc(r.title)}</b><p>${esc(({exam:'امتحان',quiz:'لغز',poll:'استطلاع'})[r.kind]||r.kind)} · ${new Date(r.created_at).toLocaleDateString('ar')}</p></div><b>${r.score==null?'مشاركة':`${r.score} / ${r.total}`}</b></div>`).join('')||'<p class="muted">لا توجد نتائج مسجلة حتى الآن.</p>';
  const notices=(data.notifications||[]).map(n=>`<div class="activity-item"><div><b>${esc(n.title)}</b><p>${esc(n.body)}</p></div><small>${new Date(n.created_at).toLocaleDateString('ar')}</small></div>`).join('')||'<p class="muted">لا توجد إشعارات حالياً.</p>';
  const leaderboard=(leaders||[]).map(x=>`<div class="activity-item ${x.is_me?'v2-me':''}"><span>${x.rank===1?'🥇':x.rank===2?'🥈':x.rank===3?'🥉':'#'+x.rank} ${esc(x.name)} ${x.is_me?'<b>(أنت)</b>':''}</span><b>${x.points} نقطة</b></div>`).join('')||'<p class="muted">لا يوجد ترتيب بعد.</p>';
  panel().classList.remove('hidden');
  panel().innerHTML=`<div class="sectionhead"><div><div class="eyebrow">STUDENT SPACE</div><h2>لوحة إنجاز ${esc(data.name)}</h2></div><button class="outline small" id="v2CloseStudent">إغلاق</button></div>
   <div class="v2-stats"><div class="v2-stat"><strong>${data.points}</strong><span>نقاطك</span></div><div class="v2-stat"><strong>${data.rank||'—'}</strong><span>ترتيبك</span></div><div class="v2-stat"><strong>${data.submissions_count}</strong><span>مشاركاتك</span></div></div>
   <h3>أوسمتك</h3><div class="v2-badges">${badges}</div><div class="sectionhead"><h3>آخر النتائج</h3><button id="v2Certificate" class="primary small">شهادة إنجاز PNG / PDF</button></div>${recent}
   <h3>🏆 لوحة الأوائل</h3>${leaderboard}<h3>🔔 الإشعارات والإعلانات</h3>${notices}`;
  $('v2CloseStudent').onclick=()=>panel().classList.add('hidden');
  $('v2Certificate').onclick=()=>certificate(data);
  say('joinMsg','');
 }
 function certificate(d){
  const w=window.open('','_blank','width=1000,height=850');
  if(!w){alert('اسمح بالنوافذ المنبثقة لفتح الشهادة.');return;}
  const name=esc(d.name), points=esc(d.points), rank=esc(d.rank||'—');
  const date=esc(new Date().toLocaleDateString('ar'));
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>شهادة إنجاز - M7MD Polls</title><style>
   *{box-sizing:border-box}body{margin:0;padding:22px;background:#f3efff;color:#241b3c;font-family:Tahoma,Arial,sans-serif;text-align:center}
   .actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin:0 auto 18px}.actions button{border:0;border-radius:10px;padding:12px 20px;font-size:16px;font-weight:bold;cursor:pointer}.png{background:#7047c4;color:white}.pdf{background:#fff;color:#56349c;border:1px solid #b8a2e8!important}
   .sheet{display:block;width:min(100%,1000px);height:auto;margin:auto;background:white;box-shadow:0 12px 35px #38245b22;border-radius:8px}
   @media print{body{padding:0;background:white}.actions{display:none}.sheet{width:100%;max-width:none;box-shadow:none;border-radius:0}}
  </style></head><body>
  <div class="actions"><button class="png" id="downloadPng">تنزيل الشهادة PNG</button><button class="pdf" onclick="window.print()">طباعة / حفظ PDF</button></div>
  <svg id="certificateSvg" class="sheet" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="1100" viewBox="0 0 1600 1100" role="img" aria-label="شهادة إنجاز">
   <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf9ff"/><stop offset="1" stop-color="#f0eaff"/></linearGradient><linearGradient id="accent" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9b7be5"/><stop offset="1" stop-color="#6840b5"/></linearGradient></defs>
   <rect width="1600" height="1100" fill="url(#bg)"/><rect x="35" y="35" width="1530" height="1030" rx="18" fill="#fff" stroke="#7047c4" stroke-width="12"/><rect x="58" y="58" width="1484" height="984" rx="10" fill="none" stroke="#c6b3ef" stroke-width="3"/>
   <path d="M95 210 Q800 80 1505 210" fill="none" stroke="#e6dcfa" stroke-width="5"/><path d="M95 890 Q800 1020 1505 890" fill="none" stroke="#e6dcfa" stroke-width="5"/>
   <circle cx="150" cy="150" r="35" fill="#7047c4" opacity=".12"/><circle cx="1450" cy="150" r="35" fill="#7047c4" opacity=".12"/><circle cx="150" cy="950" r="35" fill="#7047c4" opacity=".12"/><circle cx="1450" cy="950" r="35" fill="#7047c4" opacity=".12"/>
   <text x="800" y="190" text-anchor="middle" font-family="Tahoma,Arial,sans-serif" font-size="42" font-weight="bold" fill="#7651c7" letter-spacing="3">M7MD POLLS</text>
   <rect x="570" y="235" width="460" height="7" rx="4" fill="url(#accent)"/>
   <text x="800" y="355" text-anchor="middle" font-family="Tahoma,Arial,sans-serif" font-size="78" font-weight="bold" fill="#2b2044" direction="rtl" unicode-bidi="plaintext">شهادة إنجاز وتقدير</text>
   <text x="800" y="455" text-anchor="middle" font-family="Tahoma,Arial,sans-serif" font-size="38" fill="#665b78" direction="rtl" unicode-bidi="plaintext">تُمنح هذه الشهادة إلى</text>
   <text x="800" y="570" text-anchor="middle" font-family="Tahoma,Arial,sans-serif" font-size="68" font-weight="bold" fill="#7047c4" direction="rtl" unicode-bidi="plaintext">${name}</text>
   <text x="800" y="665" text-anchor="middle" font-family="Tahoma,Arial,sans-serif" font-size="34" fill="#514565" direction="rtl" unicode-bidi="plaintext">تقديراً لمشاركته وإنجازاته في منصة M7MD Polls</text>
   <rect x="340" y="725" width="920" height="112" rx="22" fill="#f3efff" stroke="#d6c8f3" stroke-width="3"/>
   <text x="800" y="795" text-anchor="middle" font-family="Tahoma,Arial,sans-serif" font-size="36" font-weight="bold" fill="#56349c" direction="rtl" unicode-bidi="plaintext">مجموع النقاط: ${points} نقطة   ·   الترتيب: ${rank}</text>
   <text x="800" y="930" text-anchor="middle" font-family="Tahoma,Arial,sans-serif" font-size="25" fill="#81778f" direction="rtl" unicode-bidi="plaintext">تاريخ الإصدار: ${date}</text>
   <text x="800" y="985" text-anchor="middle" font-family="Tahoma,Arial,sans-serif" font-size="22" fill="#9a91a8">© 2026 M7MD Polls</text>
  </svg>
  <script>
   document.getElementById('downloadPng').addEventListener('click',function(){
    var button=this;button.disabled=true;button.textContent='جارٍ تجهيز الصورة...';
    try{
     var svg=document.getElementById('certificateSvg').cloneNode(true);
     svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
     var source=new XMLSerializer().serializeToString(svg);
     var blob=new Blob([source],{type:'image/svg+xml;charset=utf-8'});
     var url=URL.createObjectURL(blob);var img=new Image();
     img.onload=function(){
      try{var canvas=document.createElement('canvas');canvas.width=1600;canvas.height=1100;var ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
       canvas.toBlob(function(png){URL.revokeObjectURL(url);if(!png){alert('تعذر إنشاء صورة PNG. جرّب الطباعة أو حفظ PDF.');button.disabled=false;button.textContent='تنزيل الشهادة PNG';return;}var link=document.createElement('a');link.href=URL.createObjectURL(png);link.download='M7MD-Polls-Certificate.png';document.body.appendChild(link);link.click();link.remove();setTimeout(function(){URL.revokeObjectURL(link.href);},1500);button.disabled=false;button.textContent='تنزيل الشهادة PNG';},'image/png');
      }catch(err){URL.revokeObjectURL(url);alert('تعذر تجهيز الصورة: '+err.message);button.disabled=false;button.textContent='تنزيل الشهادة PNG';}
     };
     img.onerror=function(){URL.revokeObjectURL(url);alert('تعذر تحويل الشهادة إلى صورة. جرّب الطباعة أو حفظ PDF.');button.disabled=false;button.textContent='تنزيل الشهادة PNG';};
     img.src=url;
    }catch(err){alert('حدث خطأ أثناء تجهيز الشهادة: '+err.message);button.disabled=false;button.textContent='تنزيل الشهادة PNG';}
   });
  <\/script></body></html>`);
  w.document.close();
 }
 async function dailyChallenge(){
  if(!code()){say('joinMsg','أدخل الرمز الشخصي أولاً لتسجيل نقاط التحدي.',true);return;}
  say('joinMsg','جارٍ تحميل تحدي اليوم...');
  const {data,error}=await db.rpc('get_daily_challenge',{p_code:code()});
  if(error||!data){say('joinMsg','تعذر تحميل التحدي: '+(error?.message||'تحقق من الرمز.'),true);return;}
  panel().classList.remove('hidden');
  if(!data.available){panel().innerHTML=`<h2>🧩 تحدي اليوم</h2><p>${esc(data.message||'لا يوجد تحدٍ منشور حالياً.')}</p>`;return;}
  if(data.attempted){panel().innerHTML=`<h2>🧩 تحدي اليوم</h2><p>لقد شاركت في تحدي اليوم مسبقاً.</p><p>${data.is_correct?'إجابة صحيحة!':'المحاولة مسجلة.'} النقاط المكتسبة: ${data.points}</p>`;return;}
  panel().innerHTML=`<div class="eyebrow">DAILY CHALLENGE</div><h2>🧩 تحدي اليوم</h2><div class="question-card"><h3>${esc(data.prompt)}</h3>${(data.options||[]).map((o,i)=>`<label class="choice"><input type="radio" name="dailyAnswer" value="${i}"> ${esc(o)}</label>`).join('')}<button id="dailySubmit" class="primary full">إرسال الإجابة</button><small id="dailyMsg"></small></div>`;
  $('dailySubmit').onclick=async()=>{const chosen=panel().querySelector('input[name="dailyAnswer"]:checked');if(!chosen){say('dailyMsg','اختر إجابة أولاً.',true);return;} $('dailySubmit').disabled=true;const {data:r,error:e}=await db.rpc('submit_daily_challenge',{p_code:code(),p_answer:Number(chosen.value)});if(e){say('dailyMsg','تعذر تسجيل الإجابة: '+e.message,true);$('dailySubmit').disabled=false;return;}say('dailyMsg',r.already_attempted?'لقد شاركت مسبقاً.':(r.is_correct?`إجابة صحيحة! ربحت ${r.points} نقاط. 🎉`:`ليست صحيحة. الإجابة الصحيحة: ${r.correct_answer}`));};
  say('joinMsg','');
 }
 async function loadBank(){
  if(typeof db==='undefined')return;
  const {data,error}=await db.from('question_bank').select('id,prompt,options,correct_index,subject,created_at').order('created_at',{ascending:false});
  if(error){say('bankMsg','تعذر تحميل البنك: '+error.message,true);return;}
  const list=$('bankList'),sel=$('dailyQuestionSelect'); if(!list||!sel)return;
  list.innerHTML=(data||[]).map(q=>`<div class="activity-item"><div><b>${esc(q.prompt)}</b><p>${esc(q.subject)} · ${q.options.length} خيارات</p></div><div class="activity-actions"><button class="outline small bank-use" data-id="${q.id}">إضافة للامتحان</button><button class="danger small bank-delete" data-id="${q.id}">حذف</button></div></div>`).join('')||'<p class="muted">بنك الأسئلة فارغ.</p>';
  sel.innerHTML='<option value="">اختر سؤالاً للتحدي</option>'+(data||[]).map(q=>`<option value="${q.id}">${esc(q.subject)} — ${esc(q.prompt)}</option>`).join('');
  list.querySelectorAll('.bank-use').forEach(b=>b.onclick=()=>{const q=(data||[]).find(x=>x.id===b.dataset.id);if(!q)return;$('addQuestion').click();const card=[...document.querySelectorAll('.builder-question')].at(-1);card.querySelector('.qtext').value=q.prompt;card.querySelector('.question-type').value='choice';card.querySelector('.question-type').dispatchEvent(new Event('change'));const opts=card.querySelector('.options');while(opts.children.length<q.options.length)card.querySelector('.addopt').click();while(opts.children.length>q.options.length)opts.lastElementChild.remove();[...opts.querySelectorAll('.option-input')].forEach((inp,i)=>inp.value=q.options[i]||'');card.querySelector('.correct').value=String(q.correct_index);document.getElementById('questionBuilder').scrollIntoView({behavior:'smooth'});});
  list.querySelectorAll('.bank-delete').forEach(b=>b.onclick=async()=>{if(!confirm('حذف هذا السؤال من بنك الأسئلة؟'))return;const {error:e}=await db.from('question_bank').delete().eq('id',b.dataset.id);if(e){say('bankMsg','تعذر الحذف: '+e.message,true);return;}await loadBank();});
 }
 async function adminReports(){
  const host=$('v2Reports');if(!host||typeof db==='undefined')return;
  const [a,s,p]=await Promise.all([db.from('activities').select('id,kind,is_active'),db.from('submissions').select('id,activity_id,answers,score,total,reviewed'),db.from('participants').select('id')]);
  const err=a.error||s.error||p.error;if(err){host.textContent='تعذر تحميل الإحصائيات: '+err.message;return;}
  const acts=a.data||[],subs=s.data||[],people=p.data||[];const scored=subs.filter(x=>x.score!==null&&x.reviewed!==false);const avg=scored.length?(scored.reduce((n,x)=>n+(x.total?x.score/x.total*100:0),0)/scored.length).toFixed(1):'0';
  const {data:qs}=await db.from('questions').select('activity_id,position,prompt,correct_index,question_type');const hard=[];(qs||[]).filter(q=>q.question_type!=='written'&&q.correct_index!==null).forEach(q=>{const related=subs.filter(x=>x.activity_id===q.activity_id);let attempted=0,wrong=0;related.forEach(x=>{const v=Number(Array.isArray(x.answers)?x.answers[q.position-1]:-1);if(Number.isInteger(v)&&v>=0){attempted++;if(v!==Number(q.correct_index))wrong++;}});if(attempted)hard.push({prompt:q.prompt,rate:Math.round(wrong/attempted*100),attempted});});hard.sort((x,y)=>y.rate-x.rate);
  host.innerHTML=`<div class="v2-stats"><div class="v2-stat"><strong>${acts.length}</strong><span>الأنشطة</span></div><div class="v2-stat"><strong>${people.length}</strong><span>المشاركون</span></div><div class="v2-stat"><strong>${subs.length}</strong><span>التسليمات</span></div><div class="v2-stat"><strong>${avg}%</strong><span>متوسط نسبة العلامات</span></div></div><p class="muted">النشطة: ${acts.filter(x=>x.is_active).length} · الاستطلاعات: ${acts.filter(x=>x.kind==='poll').length} · الألغاز: ${acts.filter(x=>x.kind==='quiz').length} · الامتحانات: ${acts.filter(x=>x.kind==='exam').length}</p><h4>أصعب الأسئلة حسب نسبة الإجابات الخاطئة</h4>${hard.slice(0,5).map(q=>`<div class="activity-item"><span>${esc(q.prompt)}<small>${q.attempted} إجابات</small></span><b>${q.rate}% خطأ</b></div>`).join('')||'<p class="muted">لا توجد إجابات كافية للتحليل بعد.</p>'}`;
 }
 async function setupAdmin(){
  if(typeof db==='undefined'||!$('adminDashboard')||$('adminDashboard').classList.contains('hidden'))return;
  await Promise.all([loadBank(),adminReports()]);
 }
 // خيار تنبيه صوتي اختياري لمؤقّت كل سؤال.
 let soundOn=localStorage.getItem('m7md-polls-question-sound')!=='off',lastBeep=-1;
 function shortBeep(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const ctx=new C(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=740;gain.gain.value=.045;osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.09);osc.onended=()=>ctx.close();}catch(_){}}
 const examArea=$('activityArea');
 if(examArea){
  const examObserver=new MutationObserver(()=>{
   const timer=$('questionTimer');
   if(!timer || !timer.parentElement)return;
   let toggle=$('v2SoundToggle');
   if(!toggle){
    toggle=document.createElement('button');
    toggle.id='v2SoundToggle';
    toggle.type='button';
    toggle.className='outline small';
    toggle.style.marginInlineStart='8px';
    toggle.addEventListener('click',()=>{
     soundOn=!soundOn;
     localStorage.setItem('m7md-polls-question-sound',soundOn?'on':'off');
     const nextLabel=soundOn?'🔔 الصوت مفعّل':'🔕 الصوت متوقف';
     if(toggle.textContent!==nextLabel)toggle.textContent=nextLabel;
    });
    timer.parentElement.append(toggle);
   }
   const label=soundOn?'🔔 الصوت مفعّل':'🔕 الصوت متوقف';
   // Avoid writing identical text: this observer watches child-list mutations too.
   if(toggle.textContent!==label)toggle.textContent=label;
   const match=timer.textContent.match(/\d+/);
   if(match){
    const seconds=Number(match[0]);
    if(seconds===60)lastBeep=-1;
    if(soundOn&&[10,5,4,3,2,1].includes(seconds)&&seconds!==lastBeep){
     lastBeep=seconds;
     shortBeep();
    }
   }
  });
  examObserver.observe(examArea,{subtree:true,childList:true,characterData:true});
 }
 $('studentDashboardBtn')?.addEventListener('click',studentDashboard);
 $('dailyChallengeBtn')?.addEventListener('click',dailyChallenge);
 $('bankAddBtn')?.addEventListener('click',async()=>{
  const subject=$('bankSubject').value.trim()||'عام',prompt=$('bankPrompt').value.trim(),options=$('bankOptions').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),correct=Number($('bankCorrect').value);
  if(!prompt||options.length<2||options.length>4||correct>=options.length){say('bankMsg','أدخل السؤال من خيارين إلى أربعة خيارات وحدد إجابة صحيحة موجودة.',true);return;}
  const {data:{user}}=await db.auth.getUser();const {error}=await db.from('question_bank').insert({owner_id:user.id,subject,prompt,options,correct_index:correct});if(error){say('bankMsg','تعذر الحفظ: '+error.message,true);return;}
  $('bankPrompt').value='';$('bankOptions').value='';say('bankMsg','تم حفظ السؤال في بنك الأسئلة.');await loadBank();
 });
 $('publishDailyBtn')?.addEventListener('click',async()=>{
  const id=$('dailyQuestionSelect').value;if(!id){say('dailyAdminMsg','اختر سؤالاً أولاً.',true);return;}
  const {data:{user}}=await db.auth.getUser();const {error}=await db.from('daily_challenges').upsert({challenge_date:new Date().toISOString().slice(0,10),bank_question_id:id,created_by:user.id},{onConflict:'challenge_date'});
  say('dailyAdminMsg',error?'تعذر النشر: '+error.message:'تم نشر تحدي اليوم بنجاح.',!!error);
 });
 $('noticeAddBtn')?.addEventListener('click',async()=>{
  const title=$('noticeTitle').value.trim(),body=$('noticeBody').value.trim();if(!title||!body){say('noticeMsg','اكتب عنوان الإشعار ونصه.',true);return;}
  const {data:{user}}=await db.auth.getUser();const {error}=await db.from('notifications').insert({owner_id:user.id,title,body});say('noticeMsg',error?'تعذر النشر: '+error.message:'تم نشر الإشعار للمشاركين.',!!error);if(!error){$('noticeTitle').value='';$('noticeBody').value='';}
 });
 const dash=$('adminDashboard');if(dash){new MutationObserver(()=>{if(!dash.classList.contains('hidden'))setupAdmin();}).observe(dash,{attributes:true,attributeFilter:['class']});$('loginBtn')?.addEventListener('click',()=>setTimeout(setupAdmin,1200));}
})();
