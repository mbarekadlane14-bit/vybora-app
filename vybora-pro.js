(function(){
  const U='https://'+'wruceyzbwfntqzguskgb'+'.supabase.co';
  const K='sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';
  const EM={like:'👍',love:'❤️',haha:'😂',wow:'😮',sad:'😢',angry:'😡'};
  const RX_AR={like:'أعجبني',love:'أحببته',haha:'أضحكني',wow:'واو',sad:'أحزنني',angry:'أغضبني'};

  function getAuth(){
    for(let i=0;i<localStorage.length;i++){
      try{
        let v=JSON.parse(localStorage.getItem(localStorage.key(i)));
        if(v?.access_token&&v?.user?.id)return v;
        if(v?.session?.access_token)return v.session;
      }catch(e){}
    }
    return null;
  }

  async function keepSessionAlive(){
    let s=getAuth();if(!s?.refresh_token)return;
    try{
      let r=await fetch(U+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:s.refresh_token})});
      if(r.ok){
        let fresh=await r.json();
        for(let i=0;i<localStorage.length;i++){
          let k=localStorage.key(i);
          try{let old=JSON.parse(localStorage.getItem(k));if(old?.access_token)localStorage.setItem(k,JSON.stringify(fresh));}catch(e){}
        }
      }
    }catch(e){}
  }
  keepSessionAlive();
  setInterval(keepSessionAlive,10*60*1000);

  async function sb(path,opts={}){
    let s=getAuth();
    let h=Object.assign({apikey:K,'Content-Type':'application/json'},opts.headers||{});
    if(s?.access_token)h.Authorization='Bearer '+s.access_token;
    let r=await fetch(U+'/rest/v1'+path,Object.assign({},opts,{headers:h}));
    let t=await r.text();
    try{return t?JSON.parse(t):null}catch(e){return null}
  }

  function openVyComposer(){
    let s=getAuth(),host=document.getElementById('vyShHost');if(!host)return;
    let myName=document.querySelector('#profileName,aside b')?.textContent.trim()||'مبارك عدلان';
    const bgs=['','linear-gradient(135deg,#7557e8,#4f46e5)','linear-gradient(135deg,#ec4899,#8b5cf6)','linear-gradient(135deg,#059669,#10b981)','linear-gradient(135deg,#f59e0b,#ef4444)','linear-gradient(135deg,#111827,#374151)'];
    let curBg='',curFeel='',curLoc='',curPrv='public';

    host.innerHTML=`<div class="vy-sh-bg" style="align-items:center" onclick="if(event.target===this)this.remove()">
      <div class="vy-sh" style="border-radius:20px;max-width:500px;padding:0;overflow:hidden">
        <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid var(--line,#eee)">
          <button onclick="this.closest('.vy-sh-bg').remove()" style="border:0;background:none;font-size:20px;cursor:pointer">✕</button>
          <b>إنشاء منشور</b>
          <button id="vyPubGo" style="background:var(--accent,#7557e8);color:#fff;border:0;padding:7px 16px;border-radius:9px;font-weight:700;cursor:pointer">نشر</button>
        </div>
        <div style="padding:16px">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
            <div style="width:42px;height:42px;border-radius:50%;background:var(--accent,#7557e8);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700">${myName.slice(0,1)}</div>
            <div>
              <b id="vyCompTitle">${myName}</b><br>
              <select id="vyCompPrv" style="font-size:12px;padding:3px 8px;border-radius:6px;border:1px solid #ccc;margin-top:3px">
                <option value="public">🌍 العامة</option>
                <option value="friends">👥 الأصدقاء</option>
                <option value="private">🔒 أنا فقط</option>
              </select>
            </div>
          </div>
          <div id="vyTextWrap" style="border-radius:14px;transition:.2s">
            <textarea id="vyCompTxt" rows="4" placeholder="شارك لحظة بارزة من يومك..." style="width:100%;border:0;background:transparent;font-size:17px;resize:none;outline:none;padding:10px;color:inherit"></textarea>
          </div>
          <div id="vyCompPrev" style="margin-top:8px"></div>
          <div style="display:flex;gap:8px;margin:10px 0;overflow-x:auto;padding-bottom:4px">
            ${bgs.map(g=>`<span data-bg="${g}" style="min-width:28px;height:28px;border-radius:8px;border:1px solid #ccc;cursor:pointer;background:${g||'#f3f4f6'}"></span>`).join('')}
          </div>
          <div style="border:1px solid var(--line,#e5e7eb);border-radius:12px;overflow:hidden;margin-top:10px">
            <label style="display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid #eee;cursor:pointer">
              <span>🖼️</span><span>صور / مقاطع فيديو من الجهاز</span>
              <input id="vyCompFile" type="file" accept="image/*,video/*" hidden>
            </label>
            <div id="vyAddFeel" style="display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid #eee;cursor:pointer"><span>😊</span><span>شعور / نشاط</span></div>
            <div id="vyAddLoc" style="display:flex;align-items:center;gap:10px;padding:11px 14px;cursor:pointer"><span>📍</span><span>إضافة موقع</span></div>
          </div>
        </div>
      </div>
    </div>`;

    host.querySelectorAll('[data-bg]').forEach(sp=>sp.onclick=()=>{
      curBg=sp.dataset.bg;let w=document.getElementById('vyTextWrap');
      w.style.background=curBg||'transparent';w.style.color=curBg?'#fff':'inherit';w.style.padding=curBg?'22px 12px':'0';
    });
    document.getElementById('vyCompFile').onchange=e=>{
      let f=e.target.files.item(0),pv=document.getElementById('vyCompPrev');
      if(!f){pv.innerHTML='';return}
      let u=URL.createObjectURL(f);
      pv.innerHTML=f.type.startsWith('video')?`<video src="${u}" controls style="width:100%;max-height:240px;border-radius:10px"></video>`:`<img src="${u}" style="width:100%;max-height:240px;object-fit:cover;border-radius:10px">`;
    };
    document.getElementById('vyAddFeel').onclick=()=>{let f=prompt('بماذا تشعر؟ (مثال: سعيد، متحمس، ممتن)');if(f){curFeel=' — يشعر بـ '+f;document.getElementById('vyCompTitle').textContent=myName+curFeel}};
    document.getElementById('vyAddLoc').onclick=()=>{let l=prompt('أين أنت الآن؟');if(l){curLoc=' 📍 '+l;document.getElementById('vyCompTitle').textContent=myName+curFeel+curLoc}};
    document.getElementById('vyPubGo').onclick=async()=>{
      let txt=document.getElementById('vyCompTxt').value.trim(),f=document.getElementById('vyCompFile').files.item(0);
      curPrv=document.getElementById('vyCompPrv').value;
      if(!txt&&!f)return alert('اكتب نصاً أو اختر صورة/فيديو');
      let btn=document.getElementById('vyPubGo');btn.textContent='جاري النشر...';btn.disabled=true;
      let media_url=null,media_type=null;
      if(f&&s?.access_token){
        let pth=s.user.id+'/'+Date.now()+'.'+f.name.split('.').pop();
        let ur=await fetch(U+'/storage/v1/object/media/'+pth,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s.access_token,'Content-Type':f.type},body:f});
        if(ur.ok){media_url=U+'/storage/v1/object/public/media/'+pth;media_type=f.type.startsWith('video')?'video':'image';}
      }
      await sb('/posts',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({user_id:s?.user?.id,content:txt+(curFeel||'')+(curLoc||''),image_url:media_type==='image'?media_url:null,video_url:media_type==='video'?media_url:null,media_url,media_type,privacy:curPrv,bg_style:curBg})});
      host.innerHTML='';location.reload();
    };
  }
  document.addEventListener('click',e=>{
    let btn=e.target.closest('button');
    if(btn&&btn.textContent.trim()==='•••'){
      window._vyActiveCom=btn.parentElement;
      window._vyActiveCid=btn.parentElement?.dataset?.commentId||btn.parentElement?.id?.replace(/\D+/g,'')||('c_'+Math.abs(btn.parentElement.textContent.split('').reduce((a,b)=>a+b.charCodeAt(0),0)));
    }
  },true);

  document.addEventListener('click',async e=>{
    let rb=e.target.closest('.vcr');if(!rb)return;
    e.stopImmediatePropagation();
    let k=rb.dataset.k,s=getAuth(),host=document.getElementById('vyShHost');
    let cm=window._vyActiveCom,cid=window._vyActiveCid;
    if(host)host.innerHTML='';
    if(cm&&cid&&s?.user?.id){
      let existing=await sb('/comment_likes?comment_id=eq.'+cid+'&user_id=eq.'+s.user.id+'&select=reaction');
      let same=Array.isArray(existing)&&existing.length&&existing.at(0).reaction===k;
      await sb('/comment_likes?comment_id=eq.'+cid+'&user_id=eq.'+s.user.id,{method:'DELETE'});
      if(!same){
        await sb('/comment_likes',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({comment_id:String(cid),user_id:s.user.id,reaction:k})});
      }
      let rows=await sb('/comment_likes?comment_id=eq.'+cid+'&select=reaction,user_id');
      rows=Array.isArray(rows)?rows:[];
      let box=cm.querySelector('.vy-crx');
      if(!rows.length){if(box)box.remove();return}
      if(!box){box=document.createElement('div');box.className='vy-crx';cm.appendChild(box)}
      let cnt={};rows.forEach(r=>{cnt[r.reaction]=(cnt[r.reaction]||0)+1});
      box.style.cursor='pointer';
      box.innerHTML=Object.entries(cnt).map(([rk,n])=>`<span>${EM[rk]||'👍'} ${n}</span>`).join(' ');
      box.onclick=async()=>{
        let uids=rows.map(r=>r.user_id).filter(Boolean);
        let profs=uids.length?(await sb('/profiles?id=in.('+uids.join(',')+')&select=id,first_name,last_name,full_name')):[];
        profs=Array.isArray(profs)?profs:[];
        let list=rows.map(r=>{
          let p=profs.find(x=>x.id===r.user_id)||{};
          let nm=(p.full_name||((p.first_name||'')+' '+(p.last_name||''))).trim()||'عضو VYBORA';
          return `<div class="vy-opt"><b>${nm}</b><span>${EM[r.reaction]||'👍'} ${RX_AR[r.reaction]||''}</span></div>`;
        }).join('');
        host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh"><h3>المتفاعلون مع التعليق (${rows.length})</h3>${list}<button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;margin-top:10px;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff">إغلاق</button></div></div>`;
      };
    }
  },true);

  document.addEventListener('click',async e=>{
    let b=e.target.closest('button');if(!b)return;
    let aiSec=b.closest('#page-ai,section,main');
    if(aiSec&&aiSec.innerText.includes('VYBORA AI')&&(b.textContent.trim()==='Send'||b.textContent.trim()==='إرسال')){
      let inp=aiSec.querySelector('input,textarea');
      let box=aiSec.querySelector('#aiMessages,.messages,div[style*="overflow"]');
      if(inp&&box&&inp.value.trim()){
        e.stopImmediatePropagation();
        box.style.cssText+=';display:flex;flex-direction:column;gap:10px;';
        let q=inp.value.trim();inp.value='';
        box.insertAdjacentHTML('beforeend',`<div dir="auto" style="align-self:flex-start;background:var(--accent,#7557e8);color:#fff;padding:10px 14px;border-radius:16px 16px 4px 16px;max-width:78%;white-space:pre-wrap;line-height:1.7">${q}</div>`);
        let id='ai_'+Date.now();
        box.insertAdjacentHTML('beforeend',`<div id="${id}" dir="auto" style="align-self:flex-end;background:var(--card,#fff);color:var(--text,#111);border:1px solid var(--line,#ddd);padding:10px 14px;border-radius:16px 16px 16px 4px;max-width:82%;white-space:pre-wrap;line-height:1.7">جاري التفكير...</div>`);
        box.scrollTop=box.scrollHeight;
        try{
          let r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:q})});
          let d=await r.json();
          document.getElementById(id).textContent=d.reply||'أعد المحاولة.';
        }catch(err){document.getElementById(id).textContent='تعذر الاتصال بالخادم.'}
        box.scrollTop=box.scrollHeight;
      }
    }
  },true);
  async function syncSettingsUI(){
    let existing=document.getElementById('vyProSettings');
    let mainEl=document.querySelector('main');
    let inSettings=document.querySelector('#page-settings.active')||(mainEl&&mainEl.innerText.includes('وضع السمة')&&mainEl.innerText.includes('اللون الرئيسي'));
    if(!inSettings){if(existing)existing.remove();return}
    if(existing)return;

    let targetContainer=document.querySelector('#page-settings')||mainEl;
    let s=getAuth();
    let profRows=s?.user?.id?(await sb('/profiles?id=eq.'+s.user.id+'&select=*')):[];
    let prof=(Array.isArray(profRows)&&profRows.at(0))||{};

    let box=document.createElement('div');
    box.id='vyProSettings';
    box.style.cssText='margin-top:16px;background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:16px;padding:16px';
    box.innerHTML=`
      <div style="display:flex;gap:8px;border-bottom:1px solid var(--line,#eee);padding-bottom:12px;margin-bottom:14px">
        <button id="tabGen" style="flex:1;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff;font-weight:700;cursor:pointer">⚙️ إعدادات عامة</button>
        <button id="tabPriv" style="flex:1;padding:10px;border:1px solid var(--line,#ddd);border-radius:10px;background:none;color:var(--text,#111);font-weight:700;cursor:pointer">🔐 إعدادات خاصة والحساب</button>
      </div>

      <div id="secGen" style="display:flex;flex-direction:column;gap:14px">
        <div>
          <h4 style="margin:0 0 8px">🛡️ الخصوصية والإشعارات</h4>
          <label style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eee"><span>إظهار حالة النشاط (متصل الآن 🟢)</span><input type="checkbox" checked></label>
          <label style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eee"><span>إشعارات التفاعلات والتعليقات</span><input type="checkbox" checked></label>
          <label style="display:flex;justify-content:space-between;padding:8px 0"><span>أصوات التنبيه داخل التطبيق</span><input type="checkbox" checked></label>
        </div>
        <div>
          <h4 style="margin:0 0 8px">🚫 إدارة الحظر (الرسائل أو VYBORA)</h4>
          <div id="vyBlockManager" class="small muted">جاري التحميل...</div>
        </div>
        <div>
          <h4 style="margin:0 0 8px">📦 البيانات والمحفوظات</h4>
          <button id="vyDlData" style="padding:9px 14px;border:1px solid var(--accent,#7557e8);background:none;color:var(--accent,#7557e8);border-radius:10px;cursor:pointer">📥 تنزيل نسخة من بياناتي</button>
        </div>
      </div>

      <div id="secPriv" style="display:none;flex-direction:column;gap:16px">
        <div style="padding:12px;border:1px solid var(--line,#eee);border-radius:12px">
          <h4 style="margin:0 0 6px">👤 تغيير الاسم (متاح مرة واحدة كل 30 يوماً)</h4>
          <div style="display:flex;gap:8px">
            <input id="vyFnIn" value="${prof.first_name||''}" placeholder="الاسم الأول" style="flex:1;padding:9px;border-radius:9px;border:1px solid #ccc">
            <input id="vyLnIn" value="${prof.last_name||''}" placeholder="اسم العائلة" style="flex:1;padding:9px;border-radius:9px;border:1px solid #ccc">
          </div>
          <p id="vyNameNote" style="font-size:12px;color:var(--muted,#666);margin:6px 0"></p>
          <button id="vySaveName" style="padding:9px 14px;border:0;border-radius:9px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">حفظ الاسم الجديد</button>
        </div>

        <div style="padding:12px;border:1px solid var(--line,#eee);border-radius:12px">
          <h4 style="margin:0 0 6px">🔐 تغيير كلمة السر</h4>
          <input id="vyOldPw" type="password" placeholder="كلمة السر الحالية" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-bottom:6px">
          <input id="vyNewPw1" type="password" placeholder="كلمة السر الجديدة (6 أحرف فأكثر)" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-bottom:6px">
          <input id="vyNewPw2" type="password" placeholder="تأكيد كلمة السر الجديدة" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-bottom:8px">
          <button id="vySavePw" style="padding:9px 14px;border:0;border-radius:9px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">تحديث كلمة السر</button>
        </div>

        <div style="padding:12px;border:1px solid var(--line,#eee);border-radius:12px">
          <h4 style="margin:0 0 6px">📧 البريد الإلكتروني ورقم الهاتف</h4>
          <input id="vyMailIn" value="${s?.user?.email||''}" placeholder="البريد الإلكتروني" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-bottom:6px">
          <input id="vyPhoneIn" value="${prof.phone||''}" placeholder="رقم الهاتف (مثال: +213...)" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-bottom:6px">
          <input id="vyAltIn" value="${prof.secondary_contact||''}" placeholder="إضافة بريد إلكتروني أو رقم هاتف احتياطي" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-bottom:8px">
          <button id="vySaveContact" style="padding:9px 14px;border:0;border-radius:9px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">حفظ معلومات الاتصال</button>
        </div>

        <div style="padding:12px;border:1px solid #fecaca;border-radius:12px">
          <h4 style="margin:0 0 8px;color:#ef4444">⚠️ تعطيل أو حذف الحساب</h4>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button id="vyDeactBtn" style="padding:9px 13px;border:1px solid #f59e0b;background:none;color:#d97706;border-radius:9px;cursor:pointer">⏸ تعطيل الحساب مؤقتاً</button>
            <button id="vyDelAccBtn" style="padding:9px 13px;border:0;background:#ef4444;color:#fff;border-radius:9px;cursor:pointer">🗑 حذف الحساب نهائياً</button>
          </div>
        </div>
      </div>
    `;
    targetContainer.appendChild(box);

    const tG=document.getElementById('tabGen'),tP=document.getElementById('tabPriv'),sG=document.getElementById('secGen'),sP=document.getElementById('secPriv');
    tG.onclick=()=>{sG.style.display='flex';sP.style.display='none';tG.style.background='var(--accent,#7557e8)';tG.style.color='#fff';tP.style.background='none';tP.style.color='var(--text,#111)'};
    tP.onclick=()=>{sP.style.display='flex';sG.style.display='none';tP.style.background='var(--accent,#7557e8)';tP.style.color='#fff';tG.style.background='none';tG.style.color='var(--text,#111)'};

    let lastNameChange=prof.name_updated_at?new Date(prof.name_updated_at).getTime():0;
    let daysPassed=(Date.now()-lastNameChange)/(1000*60*60*24);
    let canChangeName=!lastNameChange||daysPassed>=30;
    let noteEl=document.getElementById('vyNameNote'),saveNameBtn=document.getElementById('vySaveName');
    if(!canChangeName){
      let rem=Math.ceil(30-daysPassed);
      noteEl.textContent='⏳ لقد قمت بتغيير اسمك مؤخراً. يمكنك تغييره مرة أخرى بعد '+rem+' يوماً.';
      saveNameBtn.disabled=true;saveNameBtn.style.opacity='0.5';
    }else{
      noteEl.textContent='ملاحظة: بعد تغيير الاسم لن تتمكن من تغييره مرة أخرى إلا بعد مرور 30 يوماً.';
    }
    saveNameBtn.onclick=async()=>{
      if(!canChangeName)return;
      let fn=document.getElementById('vyFnIn').value.trim(),ln=document.getElementById('vyLnIn').value.trim();
      if(!fn)return alert('أدخل الاسم الأول');
      let full=(fn+' '+ln).trim();
      await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({first_name:fn,last_name:ln,full_name:full,username:full,name_updated_at:new Date().toISOString()})});
      alert('✅ تم تغيير اسمك بنجاح! لن تتمكن من تغييره قبل 30 يوماً.');location.reload();
    };

    document.getElementById('vySavePw').onclick=async()=>{
      let oldPw=document.getElementById('vyOldPw').value,p1=document.getElementById('vyNewPw1').value,p2=document.getElementById('vyNewPw2').value;
      if(!oldPw)return alert('أدخل كلمة السر الحالية أولاً');
      if(p1.length<6)return alert('كلمة السر الجديدة يجب أن تكون 6 أحرف فأكثر');
      if(p1!==p2)return alert('كلمة السر الجديدة وتأكيدها غير متطابقين');
      let chk=await fetch(U+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({email:s?.user?.email,password:oldPw})});
      if(!chk.ok)return alert('❌ كلمة السر الحالية غير صحيحة');
      let r=await fetch(U+'/auth/v1/user',{method:'PUT',headers:{apikey:K,Authorization:'Bearer '+s?.access_token,'Content-Type':'application/json'},body:JSON.stringify({password:p1})});
      if(r.ok){alert('✅ تم تحديث كلمة السر بنجاح');document.getElementById('vyOldPw').value='';document.getElementById('vyNewPw1').value='';document.getElementById('vyNewPw2').value='';}
    };

    document.getElementById('vySaveContact').onclick=async()=>{
      let email=document.getElementById('vyMailIn').value.trim(),phone=document.getElementById('vyPhoneIn').value.trim(),alt=document.getElementById('vyAltIn').value.trim();
      await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({phone,secondary_contact:alt})});
      if(email&&email!==s?.user?.email){
        await fetch(U+'/auth/v1/user',{method:'PUT',headers:{apikey:K,Authorization:'Bearer '+s?.access_token,'Content-Type':'application/json'},body:JSON.stringify({email})});
      }
      alert('✅ تم حفظ معلومات الاتصال بنجاح');
    };

    document.getElementById('vyDlData').onclick=async()=>{
      let psts=await sb('/posts?user_id=eq.'+s?.user?.id);
      let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({profile:prof,posts:psts},null,2)],{type:'application/json'}));a.download='vybora-data.json';a.click();
    };
    let [users,blocks]=await Promise.all([sb('/profiles?id=neq.'+s?.user?.id+'&select=id,first_name,last_name,full_name&limit=30'),sb('/blocked_users?blocker_id=eq.'+s?.user?.id+'&select=blocked_id,block_type')]);
    users=Array.isArray(users)?users:[];blocks=Array.isArray(blocks)?blocks:[];
    let mgr=document.getElementById('vyBlockManager');
    mgr.innerHTML=users.length?users.map(u=>{
      let nm=(u.full_name||((u.first_name||'')+' '+(u.last_name||''))).trim()||'عضو';
      let blk=blocks.find(b=>b.blocked_id===u.id);
      if(blk)return `<div style="display:flex;justify-content:space-between;padding:6px 0"><span>${nm} (${blk.block_type==='messages'?'حظر رسائل':'حظر كلي'})</span><button onclick="fetch('${U}/rest/v1/blocked_users?blocker_id=eq.${s.user.id}&blocked_id=eq.${u.id}',{method:'DELETE',headers:{apikey:'${K}',Authorization:'Bearer ${s.access_token}'}}).then(()=>location.reload())">فك الحظر</button></div>`;
      return `<div style="display:flex;justify-content:space-between;padding:6px 0"><span>${nm}</span><div><button onclick="fetch('${U}/rest/v1/blocked_users',{method:'POST',headers:{apikey:'${K}',Authorization:'Bearer ${s.access_token}','Content-Type':'application/json'},body:JSON.stringify({blocker_id:'${s.user.id}',blocked_id:'${u.id}',block_type:'messages'})}).then(()=>location.reload())">حظر رسائل</button> <button onclick="fetch('${U}/rest/v1/blocked_users',{method:'POST',headers:{apikey:'${K}',Authorization:'Bearer ${s.access_token}','Content-Type':'application/json'},body:JSON.stringify({blocker_id:'${s.user.id}',blocked_id:'${u.id}',block_type:'full'})}).then(()=>location.reload())">حظر كلي</button></div></div>`;
    }).join(''):'لا يوجد أعضاء آخرون حالياً.';

    const accReasons=['أحتاج إلى استراحة مؤقتة','لدي حساب آخر','مخاوف تتعلق بالخصوصية','تلقيت إزعاجاً','سبب آخر'];
    const openAcc=mode=>{
      let host=document.getElementById('vyShHost');
      host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh"><h3>${mode==='delete'?'🗑 حذف الحساب نهائياً':'⏸ تعطيل الحساب مؤقتاً'}</h3>${accReasons.map(r=>`<button class="vy-opt" data-r="${r}"><span>${r}</span><span>‹</span></button>`).join('')}<button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;margin-top:8px;padding:9px;border:1px solid #ccc;border-radius:9px;background:none">إلغاء</button></div></div>`;
      host.querySelectorAll('[data-r]').forEach(b=>b.onclick=async()=>{
        await sb('/reports',{method:'POST',body:JSON.stringify({reporter_id:s?.user?.id,target_type:'account_'+mode,target_id:String(s?.user?.id),reason:b.dataset.r})});
        if(mode==='delete')await sb('/profiles?id=eq.'+s?.user?.id,{method:'DELETE'});
        else await sb('/profiles?id=eq.'+s?.user?.id,{method:'PATCH',body:JSON.stringify({account_status:'deactivated'})});
        localStorage.clear();location.reload();
      });
    };
    document.getElementById('vyDeactBtn').onclick=()=>openAcc('deactivate');
    document.getElementById('vyDelAccBtn').onclick=()=>openAcc('delete');
  }

  function smartLoop(){
    syncSettingsUI();
    document.querySelectorAll('textarea,input').forEach(el=>{
      if((el.placeholder.includes('بماذا تفكر')||el.placeholder.includes('mind'))&&!el.dataset.vyComp){
        el.dataset.vyComp='1';el.readOnly=true;el.style.cursor='pointer';el.onclick=openVyComposer;
      }
    });
    let backBtn=document.getElementById('vyBack');
    if(backBtn){
      let isHome=document.querySelector('#page-home.active')||document.querySelector('[data-vy-comp]');
      backBtn.style.display=isHome?'none':'inline-flex';
    }
  }
  setInterval(smartLoop,700);
  setTimeout(smartLoop,200);
})();

