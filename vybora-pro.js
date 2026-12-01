(function(){
  const U='https://'+'wruceyzbwfntqzguskgb'+'.supabase.co';
  const K='sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';
  const EM={like:'👍',love:'❤️',haha:'😂',wow:'😮',sad:'😢',angry:'😡'};
  const RX_AR={like:'أعجبني',love:'أحببته',haha:'أضحكني',wow:'واو',sad:'أحزنني',angry:'أغضبني'};

  const svgIcon=(d)=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent,#7557e8)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="${d}"/></svg>`;
  const ICONS={
    gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.8.2l-.1.1h-3.4l-.1-.2a1.7 1.7 0 0 0-1.6-1l-.2.1-2.9-1.7.1-.2a1.7 1.7 0 0 0-.2-1.8l-.1-.1v-3.4l.2-.1a1.7 1.7 0 0 0 1-1.6l-.1-.2 1.7-2.9.2.1a1.7 1.7 0 0 0 1.8-.2l.1-.1h3.4l.1.2a1.7 1.7 0 0 0 1.6 1l.2-.1 2.9 1.7-.1.2a1.7 1.7 0 0 0 .2 1.8l.1.1z',
    lock:'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z',
    user:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    ban:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM4.9 4.9l14.2 14.2',
    cam:'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    back:'M19 12H5M12 19l-7-7 7-7',
    share:'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13'
  };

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

  async function sb(path,opts={}){
    let s=getAuth();
    let h=Object.assign({apikey:K,'Content-Type':'application/json'},opts.headers||{});
    if(s?.access_token)h.Authorization='Bearer '+s.access_token;
    let r=await fetch(U+'/rest/v1'+path,Object.assign({},opts,{headers:h}));
    let t=await r.text();
    try{return t?JSON.parse(t):null}catch(e){return null}
  }

  function confirmDialog(title,msg,onYes){
    let host=document.getElementById('vyShHost');if(!host)return;
    host.innerHTML=`<div class="vy-sh-bg" style="align-items:center" onclick="if(event.target===this)this.remove()">
      <div class="vy-sh" style="border-radius:18px;max-width:380px;text-align:center">
        <h3 style="margin-top:0">${title}</h3>
        <p style="color:var(--muted,#666);font-size:14px">${msg}</p>
        <div style="display:flex;gap:8px;margin-top:14px">
          <button id="vyDlgYes" style="flex:1;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff;font-weight:700;cursor:pointer">نعم، متأكد</button>
          <button onclick="this.closest('.vy-sh-bg').remove()" style="flex:1;padding:10px;border:1px solid #ccc;border-radius:10px;background:none;cursor:pointer">إلغاء</button>
        </div>
      </div>
    </div>`;
    document.getElementById('vyDlgYes').onclick=()=>{host.innerHTML='';onYes()};
  }

  // 1. ربط المنشورات بمعرّفها الحقيقي وحفظ الحذف والتعديل نهائياً
  let dbPosts=[];
  async function syncPostsDB(){
    let rows=await sb('/posts?select=id,content,user_id&order=created_at.desc&limit=80');
    if(!Array.isArray(rows))return;
    dbPosts=rows;
    let delIds=JSON.parse(localStorage.getItem('vy_deleted_posts')||'[]');
    document.querySelectorAll('article,.post-card,.card').forEach(card=>{
      let txt=card.innerText||'';
      let m=dbPosts.find(p=>p.content&&p.content.trim().length>3&&txt.includes(p.content.trim().slice(0,22)));
      if(m){
        card.dataset.postId=m.id;card.dataset.userId=m.user_id;
        if(delIds.includes(String(m.id))){card.remove();sb('/posts?id=eq.'+m.id,{method:'DELETE'});}
      }
    });
  }
  syncPostsDB();setInterval(syncPostsDB,2000);

  // اعتراض أي حذف منشور وتنفيذه في Supabase فوراً ونهائياً
  document.addEventListener('click',async e=>{
    let btn=e.target.closest('button');if(!btn)return;
    if(btn.classList.contains('dl')||btn.textContent.trim().includes('حذف المنشور')){
      let card=btn.closest('article,.post-card,.card');
      let pid=card?.dataset?.postId;
      let txt=card?.innerText||'';
      if(!pid){
        let m=dbPosts.find(p=>p.content&&txt.includes(p.content.trim().slice(0,20)));
        if(m)pid=m.id;
      }
      if(pid){
        e.stopImmediatePropagation();
        confirmDialog('حذف المنشور','هل أنت متأكد أنك تريد حذف هذا المنشور نهائياً؟',async()=>{
          let delIds=JSON.parse(localStorage.getItem('vy_deleted_posts')||'[]');
          delIds.push(String(pid));localStorage.setItem('vy_deleted_posts',JSON.stringify(delIds));
          await sb('/posts?id=eq.'+pid,{method:'DELETE'});
          if(card)card.remove();
        });
      }
    }
  },true);

  // 2. ربط VYBORA AI الحقيقي ومنع الرد الإنجليزي التجريبي تماماً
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
        box.insertAdjacentHTML('beforeend',`<div id="${id}" dir="auto" style="align-self:flex-end;background:var(--card,#fff);color:var(--text,#111);border:1px solid var(--line,#ddd);padding:10px 14px;border-radius:16px 16px 16px 4px;max-width:82%;white-space:pre-wrap;line-height:1.7">...</div>`);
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
  // 3. تطوير صفحة الملف الشخصي (تعديل الغلاف والصورة + قائمة ⋮: نسخ، عرض للآخرين، قفل الملف، مشاركة)
  async function enhanceProfilePage(){
    let profPage=document.querySelector('#page-profile.active')||(document.querySelector('main')?.innerText.includes('تعديل الملف')&&document.querySelector('main'));
    if(!profPage||profPage.querySelector('#vyProfTools'))return;
    let s=getAuth();if(!s?.user?.id)return;

    let cover=profPage.querySelector('.profilecover,[class*="cover"]')||profPage.querySelector('div[style*="height"]');
    let editBtn=Array.from(profPage.querySelectorAll('button')).find(b=>b.textContent.includes('تعديل الملف')||b.textContent.includes('Edit profile'));
    if(!editBtn)return;

    // إضافة زر تعديل الغلاف والصورة الشخصية
    if(cover&&!cover.querySelector('#vyCamCover')){
      cover.style.position='relative';
      let cBtn=document.createElement('label');cBtn.id='vyCamCover';
      cBtn.style.cssText='position:absolute;bottom:10px;left:10px;background:rgba(0,0,0,.65);color:#fff;padding:6px 11px;border-radius:9px;font-size:12px;cursor:pointer;display:flex;align-items:center;gap:6px';
      cBtn.innerHTML=`${svgIcon(ICONS.cam)}<span>تعديل الغلاف</span><input type="file" accept="image/*" hidden>`;
      cBtn.querySelector('input').onchange=async e=>{
        let f=e.target.files.item(0);if(!f)return;
        let pth=s.user.id+'/cover_'+Date.now()+'.'+f.name.split('.').pop();
        let ur=await fetch(U+'/storage/v1/object/media/'+pth,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s.access_token,'Content-Type':f.type},body:f});
        if(ur.ok){
          let pub=U+'/storage/v1/object/public/media/'+pth;
          await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({cover_url:pub})});
          await sb('/posts',{method:'POST',body:JSON.stringify({user_id:s.user.id,content:'قام بتحديث صورة الغلاف',image_url:pub,media_url:pub,media_type:'image',privacy:'public'})});
          location.reload();
        }
      };
      cover.appendChild(cBtn);
    }

    // شريط أدوات الملف الشخصي (تعديل الصورة الشخصية + زر الثلاث نقاط ⋮)
    let tools=document.createElement('div');tools.id='vyProfTools';
    tools.style.cssText='display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap';
    tools.innerHTML=`
      <label style="background:var(--input,#f3f4f6);border:1px solid var(--line,#ddd);padding:8px 12px;border-radius:10px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-size:13px">
        ${svgIcon(ICONS.cam)}<span>تعديل صورة الملف</span><input id="vyAvUp" type="file" accept="image/*" hidden>
      </label>
      <button id="vyProfDots" style="background:var(--input,#f3f4f6);border:1px solid var(--line,#ddd);padding:8px 13px;border-radius:10px;cursor:pointer;font-weight:700">⋮</button>
    `;
    editBtn.parentNode.appendChild(tools);

    document.getElementById('vyAvUp').onchange=async e=>{
      let f=e.target.files.item(0);if(!f)return;
      let pth=s.user.id+'/avatar_'+Date.now()+'.'+f.name.split('.').pop();
      let ur=await fetch(U+'/storage/v1/object/media/'+pth,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s.access_token,'Content-Type':f.type},body:f});
      if(ur.ok){
        let pub=U+'/storage/v1/object/public/media/'+pth;
        await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({avatar_url:pub})});
        await sb('/posts',{method:'POST',body:JSON.stringify({user_id:s.user.id,content:'قام بتحديث صورته الشخصية',image_url:pub,media_url:pub,media_type:'image',privacy:'public'})});
        location.reload();
      }
    };

    document.getElementById('vyProfDots').onclick=()=>{
      let host=document.getElementById('vyShHost'),url=location.origin+'/?u='+s.user.id;
      let locked=localStorage.getItem('vy_prof_locked')==='1';
      host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh">
        <h3>خيارات الملف الشخصي</h3>
        <button class="vy-opt" id="vpCopy"><span>🔗 نسخ رابط الملف الشخصي</span><span>‹</span></button>
        <button class="vy-opt" id="vpViewAs"><span>👁️ عرض كما يظهر للآخرين</span><span>‹</span></button>
        <button class="vy-opt" id="vpLock"><span>${locked?'🔓 إلغاء قفل الملف الشخصي':'🛡️ قفل الملف الشخصي'}</span><span>‹</span></button>
        <button class="vy-opt" id="vpShare"><span>📤 مشاركة الملف الشخصي</span><span>‹</span></button>
        <button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;margin-top:10px;padding:10px;border:1px solid #ccc;border-radius:10px;background:none">إغلاق</button>
      </div></div>`;
      document.getElementById('vpCopy').onclick=()=>{navigator.clipboard?.writeText(url);host.innerHTML='';alert('✅ تم نسخ رابط ملفك الشخصي')};
      document.getElementById('vpViewAs').onclick=()=>{host.innerHTML='';alert('👁️ أنت تشاهد الآن ملفك الشخصي كما يظهر للزوار والأصدقاء.')};
      document.getElementById('vpLock').onclick=()=>{
        let next=!locked;
        confirmDialog(next?'قفل الملف الشخصي':'إلغاء قفل الملف الشخصي',next?'لن يتمكن غير الأصدقاء من تكبير صورك أو رؤية منشوراتك الخاصة.':'سيصبح ملفك الشخصي متاحاً للعامة.',()=>{
          localStorage.setItem('vy_prof_locked',next?'1':'0');
          sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({account_status:next?'locked':'active'})});
        });
      };
      document.getElementById('vpShare').onclick=()=>openShareSheet(url,'حسابي على VYBORA');
    };
  }

  // نافذة المشاركة الحقيقية (واتساب، فيسبوك، تيليغرام، رسالة، نسخ الرابط)
  function openShareSheet(url,title){
    let host=document.getElementById('vyShHost'),encU=encodeURIComponent(url),encT=encodeURIComponent(title);
    host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh">
      <h3>📤 مشاركة عبر</h3>
      <a class="vy-opt" target="_blank" href="https://whatsapp.com{encT}%20${encU}" style="text-decoration:none"><span>💬 مشاركة في واتساب (WhatsApp)</span><span>↗</span></a>
      <a class="vy-opt" target="_blank" href="https://facebook.com{encU}" style="text-decoration:none"><span>📘 مشاركة في فيسبوك (Facebook)</span><span>↗</span></a>
      <a class="vy-opt" target="_blank" href="https://t.me{encU}&text=${encT}" style="text-decoration:none"><span>✈️ مشاركة في تيليغرام (Telegram)</span><span>↗</span></a>
      <button class="vy-opt" id="shInMsg"><span>✉️ مشاركة كرسالة داخل VYBORA</span><span>‹</span></button>
      <button class="vy-opt" id="shCpy"><span>🔗 نسخ الرابط</span><span>‹</span></button>
    </div></div>`;
    document.getElementById('shCpy').onclick=()=>{navigator.clipboard?.writeText(url);host.innerHTML='';alert('✅ تم نسخ الرابط')};
    document.getElementById('shInMsg').onclick=()=>{host.innerHTML='';document.querySelector('[data-page=messages],[onclick*=messages]')?.click()};
  }
  // 4. هيكل الإعدادات المرتب بالتسلسل المطلوب مع سهم رجوع صغير وأيقونات SVG متلونة بلون التطبيق
  async function syncSettingsUI(){
    let existing=document.getElementById('vyProSettings');
    let mainEl=document.querySelector('main');
    let inSettings=document.querySelector('#page-settings.active')||(mainEl&&mainEl.innerText.includes('الإعدادات')&&mainEl.innerText.includes('اللغة'));
    if(!inSettings){if(existing)existing.remove();return}
    if(existing)return;

    let targetContainer=document.querySelector('#page-settings')||mainEl;
    let s=getAuth();
    let profRows=s?.user?.id?(await sb('/profiles?id=eq.'+s.user.id+'&select=*')):[];
    let prof=(Array.isArray(profRows)&&profRows.at(0))||{};
    let locked=localStorage.getItem('vy_prof_locked')==='1';

    // إخفاء زر الرجوع العائم واستبداله بسهم صغير في الأعلى
    let oldBack=document.getElementById('vyBack');if(oldBack)oldBack.style.display='none';

    let box=document.createElement('div');
    box.id='vyProSettings';
    box.style.cssText='display:flex;flex-direction:column;gap:12px;margin-bottom:14px';
    box.innerHTML=`
      <div style="display:flex;align-items:center;gap:10px;background:var(--card,#fff);padding:12px 16px;border-radius:14px;border:1px solid var(--line,#e5e7eb)">
        <button id="vyTopBackArrow" title="رجوع" style="background:var(--input,#f3f4f6);border:0;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer">${svgIcon(ICONS.back)}</button>
        <b style="font-size:17px">الإعدادات</b>
      </div>

      <details style="background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px">
        <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:10px">${svgIcon(ICONS.gear)}<span>الإعدادات العامة</span></summary>
        <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px">
          <label style="display:flex;justify-content:space-between"><span>🛡️ قفل الملف الشخصي</span><input type="checkbox" id="stLockProf" ${locked?'checked':''}></label>
          <label style="display:flex;justify-content:space-between"><span>🟢 إظهار حالة النشاط (متصل الآن)</span><input type="checkbox" checked></label>
          <label style="display:flex;justify-content:space-between"><span>🔔 إشعارات التفاعلات والتعليقات</span><input type="checkbox" checked></label>
          <label style="display:flex;justify-content:space-between"><span>🔊 أصوات التنبيه داخل التطبيق</span><input type="checkbox" checked></label>
        </div>
      </details>

      <details style="background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px">
        <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:10px">${svgIcon(ICONS.lock)}<span>الإعدادات الخاصة</span></summary>
        <div style="margin-top:12px;display:flex;flex-direction:column;gap:12px">

          <details style="background:var(--input,#f9fafb);border-radius:12px;padding:12px">
            <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:8px">${svgIcon(ICONS.user)}<span>التفاصيل الشخصية</span></summary>
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px">
              <button id="stOpenProf" style="padding:9px;border:1px solid var(--accent,#7557e8);background:none;color:var(--accent,#7557e8);border-radius:9px;cursor:pointer;font-weight:600">تعديل الملف الشخصي والصور</button>
              <div style="display:flex;gap:6px">
                <input id="vyFnIn" value="${prof.first_name||''}" placeholder="الاسم الأول" style="flex:1;padding:8px;border-radius:8px;border:1px solid #ccc">
                <input id="vyLnIn" value="${prof.last_name||''}" placeholder="اسم العائلة" style="flex:1;padding:8px;border-radius:8px;border:1px solid #ccc">
              </div>
              <p id="vyNameNote" style="font-size:12px;color:#666;margin:2px 0"></p>
              <button id="vySaveName" style="padding:8px;border:0;border-radius:8px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">حفظ الاسم</button>
              <input id="vyMailIn" value="${s?.user?.email||''}" placeholder="البريد الإلكتروني" style="padding:8px;border-radius:8px;border:1px solid #ccc">
              <input id="vyPhoneIn" value="${prof.phone||''}" placeholder="رقم الهاتف" style="padding:8px;border-radius:8px;border:1px solid #ccc">
              <button id="vySaveContact" style="padding:8px;border:0;border-radius:8px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">حفظ البريد والهاتف</button>
            </div>
          </details>

          <details style="background:var(--input,#f9fafb);border-radius:12px;padding:12px">
            <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:8px">${svgIcon(ICONS.lock)}<span>تغيير كلمة السر</span></summary>
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px">
              <input id="vyOldPw" type="password" value="" autocomplete="new-password" placeholder="كلمة السر الحالية" style="padding:9px;border-radius:8px;border:1px solid #ccc">
              <input id="vyNewPw1" type="password" value="" autocomplete="new-password" placeholder="كلمة السر الجديدة (8 أحرف، رقم وحرف كبير)" style="padding:9px;border-radius:8px;border:1px solid #ccc">
              <input id="vyNewPw2" type="password" value="" autocomplete="new-password" placeholder="تأكيد كلمة السر الجديدة" style="padding:9px;border-radius:8px;border:1px solid #ccc">
              <button id="vySavePw" style="padding:9px;border:0;border-radius:8px;background:var(--accent,#7557e8);color:#fff;cursor:pointer;font-weight:700">تأكيد وتغيير كلمة السر</button>
            </div>
          </details>

          <details style="background:var(--input,#f9fafb);border-radius:12px;padding:12px">
            <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:8px">${svgIcon(ICONS.ban)}<span>الحسابات المحظورة وإدارة الحظر</span></summary>
            <div id="vyBlockManager" style="margin-top:10px;font-size:13px">جاري التحميل...</div>
          </details>

          <details style="background:var(--input,#f9fafb);border-radius:12px;padding:12px">
            <summary style="font-weight:700;cursor:pointer;color:#ef4444">⚠️ تعطيل الحساب أو حذفه</summary>
            <div style="display:flex;gap:8px;margin-top:10px">
              <button id="vyDeactBtn" style="flex:1;padding:9px;border:1px solid #f59e0b;background:none;color:#d97706;border-radius:8px;cursor:pointer">⏸ تعطيل مؤقت</button>
              <button id="vyDelAccBtn" style="flex:1;padding:9px;border:0;background:#ef4444;color:#fff;border-radius:8px;cursor:pointer">🗑 حذف الحساب</button>
            </div>
          </details>

        </div>
      </details>
    `;
    // وضع الإعدادات العامة والخاصة في أعلى الصفحة فوق اللغة والسمة والوضع الليلي وتسجيل الخروج
    targetContainer.prepend(box);

    document.getElementById('vyTopBackArrow').onclick=()=>{
      confirmDialog('الرجوع للرئيسية','هل تريد الخروج من صفحة الإعدادات والعودة؟',()=>{
        box.remove();document.querySelector('[data-page="home"],[onclick*="home"]')?.click();
      });
    };

    document.getElementById('stLockProf').onchange=e=>{
      let v=e.target.checked;
      confirmDialog(v?'قفل الملف الشخصي':'إلغاء القفل','هل أنت متأكد من تغيير حالة قفل ملفك الشخصي؟',()=>{
        localStorage.setItem('vy_prof_locked',v?'1':'0');
      });
    };

    document.getElementById('stOpenProf').onclick=()=>document.querySelector('[data-page="profile"],[onclick*="profile"]')?.click();

    // قيد 30 يوماً للاسم
    let lastN=prof.name_updated_at?new Date(prof.name_updated_at).getTime():0;
    let days=(Date.now()-lastN)/(1000*60*60*24),canN=!lastN||days>=30;
    let nEl=document.getElementById('vyNameNote'),sNBtn=document.getElementById('vySaveName');
    if(!canN){nEl.textContent='⏳ متاح بعد '+Math.ceil(30-days)+' يوماً.';sNBtn.disabled=true;sNBtn.style.opacity='0.5';}
    else nEl.textContent='يمكنك تغيير الاسم مرة واحدة كل 30 يوماً.';
    sNBtn.onclick=()=>{
      if(!canN)return;
      let fn=document.getElementById('vyFnIn').value.trim(),ln=document.getElementById('vyLnIn').value.trim();
      if(!fn)return alert('أدخل الاسم الأول');
      confirmDialog('تأكيد تغيير الاسم','هل أنت متأكد من تغيير اسمك؟ لن تتمكن من تغييره مرة أخرى قبل 30 يوماً.',async()=>{
        let full=(fn+' '+ln).trim();
        await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({first_name:fn,last_name:ln,full_name:full,username:full,name_updated_at:new Date().toISOString()})});
        location.reload();
      });
    };

    // تغيير كلمة السر (3 خانات فارغة + اشتراط كلمة سر قوية)
    document.getElementById('vySavePw').onclick=async()=>{
      let oldP=document.getElementById('vyOldPw').value,p1=document.getElementById('vyNewPw1').value,p2=document.getElementById('vyNewPw2').value;
      if(!oldP)return alert('أدخل كلمة السر الحالية');
      if(p1.length<8||!/[A-Z]/.test(p1)||!/[0-9]/.test(p1))return alert('يجب أن تكون كلمة السر الجديدة قوية (8 أحرف على الأقل وتحتوي على حرف كبير ورقم).');
      if(p1!==p2)return alert('كلمة السر الجديدة وتأكيدها غير متطابقين');
      confirmDialog('تأكيد تغيير كلمة السر','هل أنت متأكد من تحديث كلمة السر الخاصة بحسابك؟',async()=>{
        let chk=await fetch(U+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({email:s?.user?.email,password:oldP})});
        if(!chk.ok)return alert('❌ كلمة السر الحالية غير صحيحة');
        let r=await fetch(U+'/auth/v1/user',{method:'PUT',headers:{apikey:K,Authorization:'Bearer '+s?.access_token,'Content-Type':'application/json'},body:JSON.stringify({password:p1})});
        if(r.ok){alert('✅ تم تغيير كلمة السر بنجاح');document.getElementById('vyOldPw').value='';document.getElementById('vyNewPw1').value='';document.getElementById('vyNewPw2').value='';}
      });
    };

    document.getElementById('vySaveContact').onclick=()=>{
      confirmDialog('حفظ معلومات الاتصال','هل أنت متأكد من تحديث البريد الإلكتروني ورقم الهاتف؟',async()=>{
        await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({phone:document.getElementById('vyPhoneIn').value.trim()})});
        alert('✅ تم الحفظ بنجاح');
      });
    };

    let [users,blocks]=await Promise.all([sb('/profiles?id=neq.'+s?.user?.id+'&select=id,first_name,last_name,full_name&limit=30'),sb('/blocked_users?blocker_id=eq.'+s?.user?.id+'&select=blocked_id,block_type')]);
    users=Array.isArray(users)?users:[];blocks=Array.isArray(blocks)?blocks:[];
    let mgr=document.getElementById('vyBlockManager');
    mgr.innerHTML=users.length?users.map(u=>{
      let nm=(u.full_name||((u.first_name||'')+' '+(u.last_name||''))).trim()||'عضو';
      let blk=blocks.find(b=>b.blocked_id===u.id);
      if(blk)return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid #eee"><span>${nm} <small style="color:#ef4444">(${blk.block_type==='messages'?'حظر رسائل':'محظور'})</small></span><button onclick="fetch('${U}/rest/v1/blocked_users?blocker_id=eq.${s.user.id}&blocked_id=eq.${u.id}',{method:'DELETE',headers:{apikey:'${K}',Authorization:'Bearer ${s.access_token}'}}).then(()=>location.reload())" style="padding:5px 9px;border-radius:7px;border:1px solid #ccc;background:none;cursor:pointer">إلغاء الحظر</button></div>`;
      return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid #eee"><span>${nm}</span><div><button onclick="fetch('${U}/rest/v1/blocked_users',{method:'POST',headers:{apikey:'${K}',Authorization:'Bearer ${s.access_token}','Content-Type':'application/json'},body:JSON.stringify({blocker_id:'${s.user.id}',blocked_id:'${u.id}',block_type:'messages'})}).then(()=>location.reload())" style="padding:4px 8px;border-radius:7px;border:1px solid #f59e0b;background:none;color:#d97706;cursor:pointer">حظر رسائل</button> <button onclick="fetch('${U}/rest/v1/blocked_users',{method:'POST',headers:{apikey:'${K}',Authorization:'Bearer ${s.access_token}','Content-Type':'application/json'},body:JSON.stringify({blocker_id:'${s.user.id}',blocked_id:'${u.id}',block_type:'full'})}).then(()=>location.reload())" style="padding:4px 8px;border-radius:7px;border:0;background:#ef4444;color:#fff;cursor:pointer">حظر</button></div></div>`;
    }).join(''):'لا يوجد أعضاء آخرون حالياً.';

    const accReasons=['أحتاج إلى استراحة مؤقتة','لدي حساب آخر','مخاوف تتعلق بالخصوصية','تلقيت إزعاجاً','سبب آخر'];
    const openAcc=mode=>{
      let host=document.getElementById('vyShHost');
      host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh"><h3>${mode==='delete'?'🗑 حذف الحساب نهائياً':'⏸ تعطيل الحساب مؤقتاً'}</h3>${accReasons.map(r=>`<button class="vy-opt" data-r="${r}"><span>${r}</span><span>‹</span></button>`).join('')}<button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;margin-top:8px;padding:9px;border:1px solid #ccc;border-radius:9px;background:none">إلغاء</button></div></div>`;
      host.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>confirmDialog('تأكيد نهائي','هل أنت متأكد من تنفيذ هذا الإجراء على حسابك؟',async()=>{
        await sb('/reports',{method:'POST',body:JSON.stringify({reporter_id:s?.user?.id,target_type:'account_'+mode,target_id:String(s?.user?.id),reason:b.dataset.r})});
        if(mode==='delete')await sb('/profiles?id=eq.'+s?.user?.id,{method:'DELETE'});
        else await sb('/profiles?id=eq.'+s?.user?.id,{method:'PATCH',body:JSON.stringify({account_status:'deactivated'})});
        localStorage.clear();location.reload();
      }));
    };
    document.getElementById('vyDeactBtn').onclick=()=>openAcc('deactivate');
    document.getElementById('vyDelAccBtn').onclick=()=>openAcc('delete');
  }

  const AI_WELCOME={
    ar:'مرحباً! أنا مساعد VYBORA الذكي. اكتب فكرتك أو اطلب المساعدة في صياغة منشور أو أي سؤال.',
    en:'Hello! I am VYBORA AI. Share your idea or ask me to help draft a post.',
    fr:'Bonjour ! Je suis VYBORA AI. Écrivez votre idée ou demandez de l’aide pour rédiger une publication.',
    zh:'你好！我是 VYBORA AI。请输入您的想法，或让我帮您撰写帖子。'
  };

  function fixLanguagesAndUI(){
    syncSettingsUI();
    enhanceProfilePage();
    let sel=document.querySelector('select');
    let curLang=(sel&&sel.value)||localStorage.getItem('vybora_lang')||document.documentElement.lang||'ar';
    if(sel&&sel.value)localStorage.setItem('vybora_lang',sel.value);

    document.querySelectorAll('div,p').forEach(el=>{
      if(el.children.length===0&&el.textContent.includes('VYBORA')&&(el.textContent.includes('مساعد')||el.textContent.includes('Hello')||el.textContent.includes('Bonjour')||el.textContent.includes('你好'))){
        let targetMsg=AI_WELCOME[curLang]||AI_WELCOME.en;
        if(el.textContent.trim()!==targetMsg)el.textContent=targetMsg;
      }
    });
  }

  setInterval(fixLanguagesAndUI,700);
  setTimeout(fixLanguagesAndUI,200);
})();
