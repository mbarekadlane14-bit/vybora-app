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

  async function sb(path,opts={}){
    let s=getAuth();
    let h=Object.assign({apikey:K,'Content-Type':'application/json'},opts.headers||{});
    if(s?.access_token)h.Authorization='Bearer '+s.access_token;
    let r=await fetch(U+'/rest/v1'+path,Object.assign({},opts,{headers:h}));
    let t=await r.text();
    try{return t?JSON.parse(t):null}catch(e){return null}
  }

  // 1. ربط كل بطاقة منشور بمعرّفها الحقيقي في قاعدة البيانات لضمان الحفظ الدائم للحذف والتعديل والتفاعل
  let cachedPosts=[];
  async function syncRealPostIds(){
    let rows=await sb('/posts?select=id,content,user_id&order=created_at.desc&limit=60');
    if(!Array.isArray(rows))return;
    cachedPosts=rows;
    document.querySelectorAll('article,.post-card,.card').forEach(card=>{
      if(card.dataset.postId)return;
      let txt=card.innerText||'';
      let match=cachedPosts.find(p=>p.content&&p.content.trim().length>4&&txt.includes(p.content.trim().slice(0,25)));
      if(match){card.dataset.postId=match.id;card.dataset.userId=match.user_id;}
    });
  }
  syncRealPostIds();
  setInterval(syncRealPostIds,2500);

  // 2. حفظ معلومات تسجيل الدخول للدخول السريع مثل Facebook Lite
  function checkQuickLogin(){
    let savedAcc=JSON.parse(localStorage.getItem('vy_quick_acc')||'null');
    let authBox=document.querySelector('#loginView,form,.auth-box');
    if(savedAcc&&authBox&&!document.getElementById('vyQuickCard')&&!getAuth()){
      let card=document.createElement('div');
      card.id='vyQuickCard';
      card.style.cssText='background:var(--input,#f3f4f6);border:1px solid var(--accent,#7557e8);border-radius:14px;padding:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center';
      card.innerHTML=`<div><b>👤 ${savedAcc.name}</b><div style="font-size:12px;color:#666">${savedAcc.email}</div></div>
        <div style="display:flex;gap:6px">
          <button type="button" id="vyFastIn" style="background:var(--accent,#7557e8);color:#fff;border:0;padding:8px 12px;border-radius:9px;cursor:pointer;font-weight:700">دخول سريع</button>
          <button type="button" id="vyForgetAcc" style="background:none;border:1px solid #ccc;padding:8px;border-radius:9px;cursor:pointer">✕</button>
        </div>`;
      authBox.prepend(card);
      document.getElementById('vyFastIn').onclick=async()=>{
        let r=await fetch(U+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({email:savedAcc.email,password:atob(savedAcc.pw)})});
        if(r.ok){let d=await r.json();localStorage.setItem('vybora_session',JSON.stringify(d));location.reload();}
        else alert('تغيرت كلمة السر، يرجى إدخالها يدوياً.');
      };
      document.getElementById('vyForgetAcc').onclick=()=>{localStorage.removeItem('vy_quick_acc');card.remove()};
    }
  }

  // اعتراض تسجيل الدخول لحفظ الحساب إذا وافق المستخدم
  document.addEventListener('click',e=>{
    let b=e.target.closest('button');if(!b)return;
    let txt=b.textContent.trim();
    if(txt==='تسجيل الدخول'||txt==='Log in'||txt==='Connexion'){
      let em=document.querySelector('input[type="email"],#loginEmail')?.value.trim();
      let pw=document.querySelector('input[type="password"],#loginPass')?.value;
      if(em&&pw&&!localStorage.getItem('vy_quick_acc')){
        localStorage.setItem('vy_pending_save',JSON.stringify({email:em,pw:btoa(pw)}));
      }
    }
    // تأكيد تسجيل الخروج الذكي
    if(txt==='تسجيل الخروج'||txt==='Log out'||txt==='Déconnexion'){
      e.stopImmediatePropagation();
      let host=document.getElementById('vyShHost');
      let alreadySaved=!!localStorage.getItem('vy_quick_acc');
      host.innerHTML=`<div class="vy-sh-bg" style="align-items:center" onclick="if(event.target===this)this.remove()">
        <div class="vy-sh" style="border-radius:18px;max-width:380px;text-align:center">
          <h3>تسجيل الخروج</h3>
          <p style="color:#666">هل تريد بالتأكيد تسجيل الخروج من حسابك؟</p>
          ${!alreadySaved?'<label style="display:flex;align-items:center;justify-content:center;gap:8px;margin:10px 0;font-size:13px"><input type="checkbox" id="vySaveOnOut" checked> حفظ معلومات الدخول للدخول بلمسة واحدة لاحقاً</label>':''}
          <div style="display:flex;gap:8px;margin-top:12px">
            <button id="vyConfirmOut" style="flex:1;padding:10px;border:0;border-radius:10px;background:#ef4444;color:#fff;cursor:pointer">نعم، خروج</button>
            <button onclick="this.closest('.vy-sh-bg').remove()" style="flex:1;padding:10px;border:1px solid #ccc;border-radius:10px;background:none;cursor:pointer">إلغاء</button>
          </div>
        </div>
      </div>`;
      document.getElementById('vyConfirmOut').onclick=()=>{
        let pend=JSON.parse(localStorage.getItem('vy_pending_save')||'null');
        let nm=document.querySelector('#profileName,aside b')?.textContent.trim()||'مبارك عدلان';
        if(!alreadySaved&&document.getElementById('vySaveOnOut')?.checked&&pend){
          localStorage.setItem('vy_quick_acc',JSON.stringify({name:nm,email:pend.email,pw:pend.pw}));
        }
        let keep=localStorage.getItem('vy_quick_acc');
        localStorage.clear();
        if(keep)localStorage.setItem('vy_quick_acc',keep);
        location.reload();
      };
    }
  },true);

  // 3. زر "اقتراح ذكي" يولد منشوراً حقيقياً عبر VYBORA AI حسب وصفك
  document.addEventListener('click',e=>{
    let b=e.target.closest('button,span,div');
    if(b&&b.children.length===0&&b.textContent.trim().includes('اقتراح ذكي')){
      e.stopImmediatePropagation();
      let host=document.getElementById('vyShHost');
      host.innerHTML=`<div class="vy-sh-bg" style="align-items:center" onclick="if(event.target===this)this.remove()">
        <div class="vy-sh" style="border-radius:18px;max-width:440px">
          <h3>✨ اقتراح منشور ذكي عبر VYBORA AI</h3>
          <input id="vyAiTopic" placeholder="اكتب فكرتك أو موضوع المنشور (مثال: حكمة صباحية، مشروع خيري...)" style="width:100%;padding:10px;border-radius:10px;border:1px solid #ccc;margin:8px 0">
          <div id="vyAiDraft" style="background:var(--input,#f3f4f6);padding:10px;border-radius:10px;min-height:60px;font-size:14px;white-space:pre-wrap;margin-bottom:10px">سيظهر المنشور المقترح هنا...</div>
          <div style="display:flex;gap:8px">
            <button id="vyGenPost" style="flex:1;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">توليد المنشور</button>
            <button id="vyUsePost" style="flex:1;padding:10px;border:1px solid #ccc;border-radius:10px;background:none;cursor:pointer">اعتماد ونشر</button>
          </div>
        </div>
      </div>`;
      document.getElementById('vyGenPost').onclick=async()=>{
        let topic=document.getElementById('vyAiTopic').value.trim()||'منشور ملهم وإيجابي';
        let box=document.getElementById('vyAiDraft');box.textContent='جاري صياغة المنشور...';
        let r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'اكتب لي منشوراً اجتماعياً جذاباً وجاهزاً للنشر باللغة العربية حول: '+topic})});
        let d=await r.json();box.textContent=d.reply||topic;
      };
      document.getElementById('vyUsePost').onclick=()=>{
        let txt=document.getElementById('vyAiDraft').textContent;
        host.innerHTML='';openVyComposer(txt);
      };
    }
  },true);
  function openVyComposer(prefillText=''){
    let s=getAuth(),host=document.getElementById('vyShHost');if(!host)return;
    let myName=document.querySelector('#profileName,aside b')?.textContent.trim()||'مبارك عدلان';
    const bgs=['','linear-gradient(135deg,#7557e8,#4f46e5)','linear-gradient(135deg,#ec4899,#8b5cf6)','linear-gradient(135deg,#059669,#10b981)','linear-gradient(135deg,#f59e0b,#ef4444)','linear-gradient(135deg,#111827,#374151)'];
    let curBg='',curFeel='',curLoc='';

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
            <div><b id="vyCompTitle">${myName}</b><br><select id="vyCompPrv" style="font-size:12px;padding:3px 8px;border-radius:6px;border:1px solid #ccc;margin-top:3px"><option value="public">🌍 العامة</option><option value="friends">👥 الأصدقاء</option><option value="private">🔒 أنا فقط</option></select></div>
          </div>
          <div id="vyTextWrap" style="border-radius:14px"><textarea id="vyCompTxt" rows="4" placeholder="شارك لحظة بارزة من يومك..." style="width:100%;border:0;background:transparent;font-size:16px;resize:none;outline:none;padding:10px;color:inherit">${prefillText}</textarea></div>
          <div id="vyCompPrev" style="margin-top:8px"></div>
          <div style="display:flex;gap:8px;margin:10px 0">${bgs.map(g=>`<span data-bg="${g}" style="min-width:28px;height:28px;border-radius:8px;border:1px solid #ccc;cursor:pointer;background:${g||'#f3f4f6'}"></span>`).join('')}</div>
          <div style="border:1px solid var(--line,#e5e7eb);border-radius:12px;overflow:hidden;margin-top:10px">
            <label style="display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid #eee;cursor:pointer"><span>🖼️</span><span>صور / مقاطع فيديو من الجهاز</span><input id="vyCompFile" type="file" accept="image/*,video/*" hidden></label>
            <div id="vyAddFeel" style="display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid #eee;cursor:pointer"><span>😊</span><span>شعور / نشاط</span></div>
            <div id="vyAddLoc" style="display:flex;align-items:center;gap:10px;padding:11px 14px;cursor:pointer"><span>📍</span><span>إضافة موقع</span></div>
          </div>
        </div>
      </div>
    </div>`;

    host.querySelectorAll('[data-bg]').forEach(sp=>sp.onclick=()=>{curBg=sp.dataset.bg;let w=document.getElementById('vyTextWrap');w.style.background=curBg||'transparent';w.style.color=curBg?'#fff':'inherit';w.style.padding=curBg?'22px 12px':'0'});
    document.getElementById('vyCompFile').onchange=e=>{let f=e.target.files.item(0),pv=document.getElementById('vyCompPrev');if(!f){pv.innerHTML='';return}let u=URL.createObjectURL(f);pv.innerHTML=f.type.startsWith('video')?`<video src="${u}" controls style="width:100%;max-height:240px;border-radius:10px"></video>`:`<img src="${u}" style="width:100%;max-height:240px;object-fit:cover;border-radius:10px">`};
    document.getElementById('vyAddFeel').onclick=()=>{let f=prompt('بماذا تشعر؟');if(f){curFeel=' — يشعر بـ '+f;document.getElementById('vyCompTitle').textContent=myName+curFeel}};
    document.getElementById('vyAddLoc').onclick=()=>{let l=prompt('أين أنت الآن؟');if(l){curLoc=' 📍 '+l;document.getElementById('vyCompTitle').textContent=myName+curFeel+curLoc}};
    document.getElementById('vyPubGo').onclick=async()=>{
      let txt=document.getElementById('vyCompTxt').value.trim(),f=document.getElementById('vyCompFile').files.item(0),prv=document.getElementById('vyCompPrv').value;
      if(!txt&&!f)return alert('اكتب نصاً أو اختر صورة/فيديو');
      let btn=document.getElementById('vyPubGo');btn.textContent='جاري النشر...';btn.disabled=true;
      let media_url=null,media_type=null;
      if(f&&s?.access_token){
        let pth=s.user.id+'/'+Date.now()+'.'+f.name.split('.').pop();
        let ur=await fetch(U+'/storage/v1/object/media/'+pth,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s.access_token,'Content-Type':f.type},body:f});
        if(ur.ok){media_url=U+'/storage/v1/object/public/media/'+pth;media_type=f.type.startsWith('video')?'video':'image';}
      }
      await sb('/posts',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({user_id:s?.user?.id,content:txt+(curFeel||'')+(curLoc||''),image_url:media_type==='image'?media_url:null,video_url:media_type==='video'?media_url:null,media_url,media_type,privacy:prv,bg_style:curBg})});
      host.innerHTML='';location.reload();
    };
  }

  // تفاعلات التعليقات (تبديل وإلغاء)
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
      if(!same)await sb('/comment_likes',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({comment_id:String(cid),user_id:s.user.id,reaction:k})});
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
        let list=rows.map(r=>{let p=profs.find(x=>x.id===r.user_id)||{};let nm=(p.full_name||((p.first_name||'')+' '+(p.last_name||''))).trim()||'عضو VYBORA';return `<div class="vy-opt"><b>${nm}</b><span>${EM[r.reaction]||'👍'} ${RX_AR[r.reaction]||''}</span></div>`}).join('');
        host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh"><h3>المتفاعلون مع التعليق (${rows.length})</h3>${list}<button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;margin-top:10px;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff">إغلاق</button></div></div>`;
      };
    }
  },true);
  // 4. الإعدادات العمودية المنظمة مع زر خروج واضح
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
    box.style.cssText='margin-top:14px;display:flex;flex-direction:column;gap:12px';
    box.innerHTML=`
      <div style="display:flex;justify-content:space-between;align-items:center;background:var(--card,#fff);padding:12px 16px;border-radius:14px;border:1px solid var(--line,#e5e7eb)">
        <b>⚙️ مركز إعدادات VYBORA</b>
        <button id="vyExitSettings" style="background:var(--accent,#7557e8);color:#fff;border:0;padding:7px 14px;border-radius:9px;cursor:pointer;font-weight:700">↩ خروج من الإعدادات</button>
      </div>

      <details open style="background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px">
        <summary style="font-weight:700;cursor:pointer;font-size:15px">🌐 1. الإعدادات العامة والخصوصية</summary>
        <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px">
          <label style="display:flex;justify-content:space-between"><span>إظهار حالة النشاط (متصل الآن 🟢)</span><input type="checkbox" checked></label>
          <label style="display:flex;justify-content:space-between"><span>إشعارات التفاعلات والتعليقات</span><input type="checkbox" checked></label>
          <label style="display:flex;justify-content:space-between"><span>أصوات التنبيه داخل التطبيق</span><input type="checkbox" checked></label>
        </div>
      </details>

      <details style="background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px">
        <summary style="font-weight:700;cursor:pointer;font-size:15px">🔐 2. الإعدادات الخاصة والحساب</summary>
        <div style="margin-top:12px;display:flex;flex-direction:column;gap:14px">
          <div>
            <b>👤 تغيير الاسم (مرة واحدة كل 30 يوماً)</b>
            <div style="display:flex;gap:8px;margin-top:6px">
              <input id="vyFnIn" value="${prof.first_name||''}" placeholder="الاسم الأول" style="flex:1;padding:9px;border-radius:9px;border:1px solid #ccc">
              <input id="vyLnIn" value="${prof.last_name||''}" placeholder="اسم العائلة" style="flex:1;padding:9px;border-radius:9px;border:1px solid #ccc">
            </div>
            <p id="vyNameNote" style="font-size:12px;color:#666;margin:5px 0"></p>
            <button id="vySaveName" style="padding:8px 14px;border:0;border-radius:9px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">حفظ الاسم</button>
          </div>
          <hr style="border:0;border-top:1px solid #eee">
          <div>
            <b>🔑 تغيير كلمة السر</b>
            <input id="vyOldPw" type="password" placeholder="كلمة السر الحالية" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-top:6px">
            <input id="vyNewPw1" type="password" placeholder="كلمة السر الجديدة" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-top:6px">
            <input id="vyNewPw2" type="password" placeholder="تأكيد كلمة السر الجديدة" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin:6px 0">
            <button id="vySavePw" style="padding:8px 14px;border:0;border-radius:9px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">تحديث كلمة السر</button>
          </div>
          <hr style="border:0;border-top:1px solid #eee">
          <div>
            <b>📧 البريد الإلكتروني ورقم الهاتف</b>
            <input id="vyMailIn" value="${s?.user?.email||''}" placeholder="البريد الإلكتروني" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-top:6px">
            <input id="vyPhoneIn" value="${prof.phone||''}" placeholder="رقم الهاتف" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-top:6px">
            <input id="vyAltIn" value="${prof.secondary_contact||''}" placeholder="بريد أو رقم هاتف احتياطي" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin:6px 0">
            <button id="vySaveContact" style="padding:8px 14px;border:0;border-radius:9px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">حفظ معلومات الاتصال</button>
          </div>
          <hr style="border:0;border-top:1px solid #eee">
          <div>
            <b style="color:#ef4444">⚠️ تعطيل أو حذف الحساب</b>
            <div style="display:flex;gap:8px;margin-top:8px">
              <button id="vyDeactBtn" style="padding:8px 12px;border:1px solid #f59e0b;background:none;color:#d97706;border-radius:9px;cursor:pointer">⏸ تعطيل مؤقت</button>
              <button id="vyDelAccBtn" style="padding:8px 12px;border:0;background:#ef4444;color:#fff;border-radius:9px;cursor:pointer">🗑 حذف الحساب نهائياً</button>
            </div>
          </div>
        </div>
      </details>

      <details style="background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px">
        <summary style="font-weight:700;cursor:pointer;font-size:15px">🚫 3. إدارة الحظر وفك الحظر</summary>
        <div id="vyBlockManager" style="margin-top:10px;font-size:14px">جاري التحميل...</div>
      </details>

      <details style="background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px">
        <summary style="font-weight:700;cursor:pointer;font-size:15px">🤖 4. إعدادات الذكاء الاصطناعي (VYBORA AI)</summary>
        <div style="margin-top:10px;font-size:13px;color:#555">
          <p>المساعد الذكي VYBORA AI مفعّل ومتصل بالخادم لدعم اللغة العربية وجميع اللغات وصياغة المنشورات.</p>
          <button onclick="document.querySelector('[data-page=ai],[onclick*=ai]')?.click()" style="padding:8px 14px;border:0;border-radius:9px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">فتح محادثة VYBORA AI</button>
        </div>
      </details>

      <details style="background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px">
        <summary style="font-weight:700;cursor:pointer;font-size:15px">📜 5. سياسة الخصوصية والمساعدة والدعم</summary>
        <div style="margin-top:10px;font-size:13px;line-height:1.8;color:#555">
          <p>نلتزم في VYBORA بحماية بياناتك وخصوصيتك الكاملة، ويمكنك تنزيل نسخة من بياناتك أو التواصل مع الدعم في أي وقت.</p>
          <button id="vyDlData" style="padding:8px 13px;border:1px solid #ccc;background:none;border-radius:9px;cursor:pointer">📥 تنزيل نسخة من بياناتي</button>
        </div>
      </details>
    `;
    targetContainer.appendChild(box);

    document.getElementById('vyExitSettings').onclick=()=>{
      box.remove();
      let homeBtn=document.querySelector('[data-page="home"],[onclick*="home"]');
      if(homeBtn)homeBtn.click();
    };

    let lastNameChange=prof.name_updated_at?new Date(prof.name_updated_at).getTime():0;
    let daysPassed=(Date.now()-lastNameChange)/(1000*60*60*24);
    let canChangeName=!lastNameChange||daysPassed>=30;
    let noteEl=document.getElementById('vyNameNote'),saveNameBtn=document.getElementById('vySaveName');
    if(!canChangeName){noteEl.textContent='⏳ يمكنك تغيير اسمك مرة أخرى بعد '+Math.ceil(30-daysPassed)+' يوماً.';saveNameBtn.disabled=true;saveNameBtn.style.opacity='0.5';}
    else noteEl.textContent='متاح التغيير الآن (مرة كل 30 يوماً).';

    saveNameBtn.onclick=async()=>{
      if(!canChangeName)return;
      let fn=document.getElementById('vyFnIn').value.trim(),ln=document.getElementById('vyLnIn').value.trim();
      if(!fn)return alert('أدخل الاسم الأول');
      let full=(fn+' '+ln).trim();
      await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({first_name:fn,last_name:ln,full_name:full,username:full,name_updated_at:new Date().toISOString()})});
      alert('✅ تم تغيير الاسم بنجاح');location.reload();
    };

    document.getElementById('vySavePw').onclick=async()=>{
      let oldPw=document.getElementById('vyOldPw').value,p1=document.getElementById('vyNewPw1').value,p2=document.getElementById('vyNewPw2').value;
      if(!oldPw||p1.length<6||p1!==p2)return alert('تحقق من كلمة السر الحالية وتطابق الجديدة (6 أحرف فأكثر)');
      let chk=await fetch(U+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({email:s?.user?.email,password:oldPw})});
      if(!chk.ok)return alert('❌ كلمة السر الحالية غير صحيحة');
      let r=await fetch(U+'/auth/v1/user',{method:'PUT',headers:{apikey:K,Authorization:'Bearer '+s?.access_token,'Content-Type':'application/json'},body:JSON.stringify({password:p1})});
      if(r.ok)alert('✅ تم تحديث كلمة السر بنجاح');
    };

    document.getElementById('vySaveContact').onclick=async()=>{
      await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({phone:document.getElementById('vyPhoneIn').value.trim(),secondary_contact:document.getElementById('vyAltIn').value.trim()})});
      alert('✅ تم حفظ معلومات الاتصال');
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

  const fullAr={"Welcome to VYBORA":"الرئيسية","Friends":"الأصدقاء","Reels":"ريلز","Messenger":"المحادثات","Notifications":"الإشعارات","Profile":"ملفي الشخصي","Settings":"الإعدادات","Your profile":"ملفك الشخصي","Customize appearance":"تخصيص المظهر","Discover people on VYBORA":"اكتشف أصدقاء على VYBORA","Suggestions":"اقتراحات","Connect. Create. Discover.":"تواصل. أبدع. اكتشف.","Like":"أعجبني","Comment":"تعليق","Share":"مشاركة","Send":"إرسال","Refresh":"تحديث","Publish":"نشر","Edit profile":"تعديل الملف","Log out":"تسجيل الخروج"};

  function smartLoop(){
    checkQuickLogin();
    syncSettingsUI();
    document.querySelectorAll('textarea,input').forEach(el=>{
      if(el.placeholder?.includes('Image URL'))el.style.display='none';
      if((el.placeholder?.includes('بماذا تفكر')||el.placeholder?.includes('mind'))&&!el.dataset.vyComp){
        el.dataset.vyComp='1';el.readOnly=true;el.style.cursor='pointer';el.onclick=()=>openVyComposer('');
      }
    });
    let lang=localStorage.getItem('vybora_lang')||document.documentElement.lang||'ar';
    if(lang==='ar'){
      document.documentElement.dir='rtl';
      document.querySelectorAll('button,a,span,h1,h2,h3,p,div,label').forEach(el=>{
        if(el.children.length===0){let t=el.textContent.trim().replace(/^\./,'');if(fullAr[t])el.textContent=fullAr[t];}
      });
      document.querySelectorAll('input[placeholder],textarea[placeholder]').forEach(i=>{
        if(i.placeholder.includes('mind'))i.placeholder='بماذا تفكر الآن؟';
        if(i.placeholder.includes('Search'))i.placeholder='ابحث في VYBORA...';
        if(i.placeholder.includes('comment'))i.placeholder='اكتب تعليقاً...';
        if(i.placeholder.includes('Ask VYBORA'))i.placeholder='اسأل VYBORA AI أي شيء...';
      });
    }
    let backBtn=document.getElementById('vyBack');
    if(backBtn){let isHome=document.querySelector('#page-home.active')||document.querySelector('[data-vy-comp]');backBtn.style.display=isHome?'none':'inline-flex';}
  }
  setInterval(smartLoop,700);
  setTimeout(smartLoop,200);
})();

