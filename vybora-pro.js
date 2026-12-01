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

  // 1. محادثة VYBORA AI (رسائلك في جهة وردود الذكاء الاصطناعي في الجهة المقابلة)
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

  // 2. تفاعل التعليقات وتغييره فوراً وعرض المتفاعلين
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
      await sb('/comment_likes?comment_id=eq.'+cid+'&user_id=eq.'+s.user.id,{method:'DELETE'});
      await sb('/comment_likes',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({comment_id:String(cid),user_id:s.user.id,reaction:k})});
      let rows=await sb('/comment_likes?comment_id=eq.'+cid+'&select=reaction,user_id');
      rows=Array.isArray(rows)?rows:[];
      let box=cm.querySelector('.vy-crx');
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
  // 3. لوحة الإعدادات الشاملة المتكاملة
  async function buildFullSettings(){
    let setPage=document.querySelector('#page-settings,.settings-page');
    let mainEl=document.querySelector('main');
    if(!setPage&&mainEl&&mainEl.innerText.includes('الإعدادات')&&mainEl.innerText.includes('وضع السمة'))setPage=mainEl;
    if(!setPage||setPage.querySelector('#vyProSettings'))return;

    let s=getAuth();
    let prefs=JSON.parse(localStorage.getItem('vy_prefs')||'{"online":true,"msgWho":"all","notifLikes":true,"notifMsgs":true,"sound":true}');
    const savePrefs=()=>localStorage.setItem('vy_prefs',JSON.stringify(prefs));

    let box=document.createElement('div');
    box.id='vyProSettings';
    box.style.cssText='margin-top:16px;display:flex;flex-direction:column;gap:14px';
    box.innerHTML=`
      <div class="card" style="padding:16px;border-radius:16px;border:1px solid var(--line,#e5e7eb);background:var(--card,#fff)">
        <h3 style="margin-top:0">👤 المعلومات الشخصية والملف</h3>
        <p style="font-size:13px;color:var(--muted,#666)">تعديل الاسم، النبذة التعريفية، الموقع الجغرافي، والصورة الشخصية وصورة الغلاف.</p>
        <button id="vyOpenProfEdit" style="padding:10px 16px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">تعديل البيانات الشخصية والصور</button>
      </div>

      <div class="card" style="padding:16px;border-radius:16px;border:1px solid var(--line,#e5e7eb);background:var(--card,#fff)">
        <h3 style="margin-top:0">🛡️ الخصوصية والظهور</h3>
        <label style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #eee">
          <span>إظهار حالة النشاط (متصل الآن 🟢)</span>
          <input type="checkbox" id="prOnline" ${prefs.online?'checked':''}>
        </label>
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0">
          <span>من يمكنه مراسلتي؟</span>
          <select id="prMsgWho" style="padding:6px 10px;border-radius:8px;border:1px solid #ccc">
            <option value="all" ${prefs.msgWho==='all'?'selected':''}>الجميع</option>
            <option value="friends" ${prefs.msgWho==='friends'?'selected':''}>الأصدقاء فقط</option>
          </select>
        </div>
      </div>

      <div class="card" style="padding:16px;border-radius:16px;border:1px solid var(--line,#e5e7eb);background:var(--card,#fff)">
        <h3 style="margin-top:0">🔔 تفضيلات الإشعارات والأصوات</h3>
        <label style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #eee">
          <span>إشعارات التفاعلات والتعليقات</span>
          <input type="checkbox" id="prNotifL" ${prefs.notifLikes?'checked':''}>
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #eee">
          <span>إشعارات الرسائل الجديدة</span>
          <input type="checkbox" id="prNotifM" ${prefs.notifMsgs?'checked':''}>
        </label>
        <label style="display:flex;justify-content:space-between;align-items:center;padding:8px 0">
          <span>أصوات التنبيه داخل التطبيق</span>
          <input type="checkbox" id="prSound" ${prefs.sound?'checked':''}>
        </label>
      </div>

      <div class="card" style="padding:16px;border-radius:16px;border:1px solid var(--line,#e5e7eb);background:var(--card,#fff)">
        <h3 style="margin-top:0">🔐 الأمان وكلمة السر والجلسات</h3>
        <input id="vyNewPw" type="password" placeholder="أدخل كلمة السر الجديدة (6 أحرف فأكثر)" style="width:100%;padding:10px;border-radius:10px;border:1px solid #ccc;margin-bottom:8px">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="vySavePw" style="padding:10px 16px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">تحديث كلمة السر</button>
          <button id="vyLogoutAll" style="padding:10px 14px;border:1px solid #ccc;background:none;border-radius:10px;cursor:pointer">💻 تسجيل الخروج من كل الأجهزة</button>
        </div>
      </div>

      <div class="card" style="padding:16px;border-radius:16px;border:1px solid var(--line,#e5e7eb);background:var(--card,#fff)">
        <h3 style="margin-top:0">🚫 إدارة الحظر والخصوصية</h3>
        <p style="font-size:13px;color:var(--muted,#666)">حظر أي عضو من الرسائل فقط أو من VYBORA بالكامل، أو فك الحظر:</p>
        <div id="vyBlockManager" style="font-size:14px">جاري تحميل القائمة...</div>
      </div>

      <div class="card" style="padding:16px;border-radius:16px;border:1px solid var(--line,#e5e7eb);background:var(--card,#fff)">
        <h3 style="margin-top:0">📦 بياناتك والمحفوظات</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="vyDownloadData" style="padding:10px 14px;border:1px solid var(--accent,#7557e8);background:none;color:var(--accent,#7557e8);border-radius:10px;cursor:pointer">📥 تنزيل نسخة من بياناتي</button>
          <button id="vyClearCache" style="padding:10px 14px;border:1px solid #ccc;background:none;border-radius:10px;cursor:pointer">🧹 مسح سجل البحث والذاكرة المؤقتة</button>
        </div>
      </div>

      <div class="card" style="padding:16px;border-radius:16px;border:1px solid var(--line,#e5e7eb);background:var(--card,#fff)">
        <h3 style="margin-top:0">ℹ️ المساعدة والسياسات</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="vyMyReports" style="padding:9px 13px;border:1px solid #ccc;background:none;border-radius:10px;cursor:pointer">📋 سجل بلاغاتي</button>
          <button id="vyPrivacyPolicy" style="padding:9px 13px;border:1px solid #ccc;background:none;border-radius:10px;cursor:pointer">📜 سياسة الخصوصية والشروط</button>
        </div>
      </div>

      <div class="card" style="padding:16px;border-radius:16px;border:1px solid var(--line,#e5e7eb);background:var(--card,#fff)">
        <h3 style="margin-top:0;color:#ef4444">⚠️ إدارة الحساب (تعطيل أو حذف)</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="vyDeactBtn" style="padding:10px 14px;border:1px solid #f59e0b;background:none;color:#d97706;border-radius:10px;cursor:pointer">⏸ تعطيل الحساب مؤقتاً</button>
          <button id="vyDelAccBtn" style="padding:10px 14px;border:0;background:#ef4444;color:#fff;border-radius:10px;cursor:pointer">🗑 حذف الحساب نهائياً</button>
        </div>
      </div>
    `;
    setPage.appendChild(box);
    document.getElementById('vyOpenProfEdit').onclick=()=>{if(typeof editProfile==='function')editProfile();else document.querySelector('[onclick*="editProfile"]')?.click()};
    document.getElementById('prOnline').onchange=e=>{prefs.online=e.target.checked;savePrefs()};
    document.getElementById('prMsgWho').onchange=e=>{prefs.msgWho=e.target.value;savePrefs()};
    document.getElementById('prNotifL').onchange=e=>{prefs.notifLikes=e.target.checked;savePrefs()};
    document.getElementById('prNotifM').onchange=e=>{prefs.notifMsgs=e.target.checked;savePrefs()};
    document.getElementById('prSound').onchange=e=>{prefs.sound=e.target.checked;savePrefs()};

    document.getElementById('vySavePw').onclick=async()=>{
      let pw=document.getElementById('vyNewPw').value;
      if(pw.length<6)return alert('كلمة السر يجب أن تكون 6 أحرف على الأقل');
      let r=await fetch(U+'/auth/v1/user',{method:'PUT',headers:{apikey:K,Authorization:'Bearer '+s?.access_token,'Content-Type':'application/json'},body:JSON.stringify({password:pw})});
      if(r.ok){document.getElementById('vyNewPw').value='';alert('✅ تم تحديث كلمة السر بنجاح');}else alert('أعد تسجيل الدخول ثم حاول.');
    };

    document.getElementById('vyLogoutAll').onclick=async()=>{
      await fetch(U+'/auth/v1/logout?scope=global',{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s?.access_token}});
      localStorage.clear();location.reload();
    };

    document.getElementById('vyDownloadData').onclick=async()=>{
      if(!s?.user?.id)return;
      let [prof,psts]=await Promise.all([sb('/profiles?id=eq.'+s.user.id),sb('/posts?user_id=eq.'+s.user.id)]);
      let blob=new Blob([JSON.stringify({profile:prof,posts:psts,exported_at:new Date().toISOString()},null,2)],{type:'application/json'});
      let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='vybora-my-data.json';a.click();
    };

    document.getElementById('vyClearCache').onclick=()=>{localStorage.removeItem('vy_search_hist');alert('✅ تم مسح سجل البحث والذاكرة المؤقتة.');};

    document.getElementById('vyMyReports').onclick=async()=>{
      let reps=await sb('/reports?reporter_id=eq.'+s?.user?.id+'&order=created_at.desc')||[];
      let host=document.getElementById('vyShHost');
      host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh"><h3>📋 سجل بلاغاتي (${reps.length})</h3>${reps.map(r=>`<div class="vy-opt"><span>${r.reason}</span><span style="color:#888">${new Date(r.created_at).toLocaleDateString()}</span></div>`).join('')||'<p>لا توجد بلاغات سابقة.</p>'}<button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;margin-top:10px;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff">إغلاق</button></div></div>`;
    };

    document.getElementById('vyPrivacyPolicy').onclick=()=>{
      let host=document.getElementById('vyShHost');
      host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh"><h3>📜 سياسة الخصوصية وشروط VYBORA</h3><p style="line-height:1.8;font-size:14px">نلتزم في شبكة VYBORA بحماية خصوصية بياناتك ومنشوراتك ومحادثاتك، ولك كامل الحق في تعديل بياناتك أو تنزيل نسخة منها أو حذف حسابك نهائياً في أي وقت.</p><button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff">موافق</button></div></div>`;
    };

    async function loadBlockUI(){
      let mgr=document.getElementById('vyBlockManager');if(!mgr||!s?.user?.id)return;
      let [users,blocks]=await Promise.all([
        sb('/profiles?id=neq.'+s.user.id+'&select=id,first_name,last_name,full_name&limit=40'),
        sb('/blocked_users?blocker_id=eq.'+s.user.id+'&select=blocked_id,block_type')
      ]);
      users=Array.isArray(users)?users:[];blocks=Array.isArray(blocks)?blocks:[];
      if(!users.length){mgr.innerHTML='<span style="color:#888">لا يوجد أعضاء آخرون حالياً.</span>';return}
      mgr.innerHTML=users.map(u=>{
        let nm=(u.full_name||((u.first_name||'')+' '+(u.last_name||''))).trim()||'عضو VYBORA';
        let blk=blocks.find(b=>b.blocked_id===u.id);
        if(blk){
          let lbl=blk.block_type==='messages'?'محظور من الرسائل فقط':'محظور كلياً من VYBORA';
          return `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #eee"><div><b>${nm}</b> <span style="font-size:12px;color:#ef4444">(${lbl})</span></div><button data-unblk="${u.id}" style="padding:6px 10px;border-radius:8px;border:1px solid #ccc;background:none;cursor:pointer">🔓 فك الحظر</button></div>`;
        }
        return `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #eee;gap:6px;flex-wrap:wrap"><b>${nm}</b><div style="display:flex;gap:6px"><button data-blk="${u.id}" data-tp="messages" style="padding:6px 9px;border-radius:8px;border:1px solid #f59e0b;background:none;color:#d97706;cursor:pointer;font-size:12px">حظر الرسائل</button><button data-blk="${u.id}" data-tp="full" style="padding:6px 9px;border-radius:8px;border:0;background:#ef4444;color:#fff;cursor:pointer;font-size:12px">حظر من VYBORA</button></div></div>`;
      }).join('');
      mgr.querySelectorAll('[data-blk]').forEach(btn=>btn.onclick=async()=>{await sb('/blocked_users',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({blocker_id:s.user.id,blocked_id:btn.dataset.blk,block_type:btn.dataset.tp})});loadBlockUI()});
      mgr.querySelectorAll('[data-unblk]').forEach(btn=>btn.onclick=async()=>{await sb('/blocked_users?blocker_id=eq.'+s.user.id+'&blocked_id=eq.'+btn.dataset.unblk,{method:'DELETE'});loadBlockUI()});
    }
    loadBlockUI();

    const accReasons=['أحتاج إلى استراحة مؤقتة','لدي حساب آخر على VYBORA','مخاوف تتعلق بالخصوصية','تلقيت إزعاجاً أو رسائل غير مرغوب فيها','لا أجد التطبيق مفيداً لي حالياً','سبب آخر'];
    function openAccountAction(mode){
      let host=document.getElementById('vyShHost');
      let title=mode==='delete'?'🗑 حذف الحساب نهائياً — اختر السبب':'⏸ تعطيل الحساب مؤقتاً — اختر السبب';
      let opts=accReasons.map(r=>`<button class="vy-opt" data-rs="${r}"><span>${r}</span><span>‹</span></button>`).join('');
      host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh"><h3>${title}</h3>${opts}<button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;margin-top:10px;padding:10px;border:1px solid #ccc;border-radius:10px;background:none">إلغاء</button></div></div>`;
      host.querySelectorAll('[data-rs]').forEach(b=>b.onclick=async()=>{
        let rsn=b.dataset.rs;
        await sb('/reports',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({reporter_id:s?.user?.id,target_type:'account_'+mode,target_id:String(s?.user?.id),reason:rsn})});
        if(mode==='delete'&&s?.user?.id){await sb('/posts?user_id=eq.'+s.user.id,{method:'DELETE'});await sb('/profiles?id=eq.'+s.user.id,{method:'DELETE'});}
        else if(s?.user?.id){await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({account_status:'deactivated'})});}
        localStorage.clear();alert(mode==='delete'?'تم حذف حسابك وبياناتك نهائياً.':'تم تعطيل حسابك مؤقتاً.');location.reload();
      });
    }
    document.getElementById('vyDeactBtn').onclick=()=>openAccountAction('deactivate');
    document.getElementById('vyDelAccBtn').onclick=()=>openAccountAction('delete');
  }

  // 4. الترجمة الشاملة وزر الرجوع الذكي
  const fullAr={
    "Welcome to VYBORA":"الرئيسية","Friends":"الأصدقاء","Reels":"ريلز","Messenger":"المحادثات",
    "Notifications":"الإشعارات","Profile":"ملفي الشخصي","Settings":"الإعدادات","Your profile":"ملفك الشخصي",
    "Customize appearance":"تخصيص المظهر","Discover people on VYBORA":"اكتشف أصدقاء على VYBORA",
    "Suggestions":"اقتراحات","Connect. Create. Discover.":"تواصل. أبدع. اكتشف.","Like":"أعجبني","Comment":"تعليق","Share":"مشاركة",
    "No conversations yet.":"لا توجد محادثات بعد.","No notifications yet.":"لا توجد إشعارات بعد.","Posts":"المنشورات","About":"حول",
    "Send":"إرسال","Refresh":"تحديث","Publish":"نشر","Edit profile":"تعديل الملف","Log out":"تسجيل الخروج"
  };

  function smartLoop(){
    buildFullSettings();
    let backBtn=document.getElementById('vyBack');
    if(backBtn){
      let isHome=document.querySelector('#page-home.active')||document.querySelector('.composer');
      backBtn.style.display=isHome?'none':'inline-flex';
    }
    let lang=localStorage.getItem('vybora_lang')||document.documentElement.lang||'ar';
    if(lang==='ar'){
      document.documentElement.dir='rtl';
      document.querySelectorAll('button,a,span,h1,h2,h3,p,div,label').forEach(el=>{
        if(el.children.length===0){
          let t=el.textContent.trim().replace(/^\./,'');
          if(fullAr[t])el.textContent=fullAr[t];
        }
      });
      document.querySelectorAll('input[placeholder],textarea[placeholder]').forEach(i=>{
        if(i.placeholder.includes('mind'))i.placeholder='بماذا تفكر الآن؟';
        if(i.placeholder.includes('Search'))i.placeholder='ابحث في VYBORA...';
        if(i.placeholder.includes('comment'))i.placeholder='اكتب تعليقاً...';
        if(i.placeholder.includes('Ask VYBORA'))i.placeholder='اسأل VYBORA AI أي شيء...';
        if(i.placeholder.includes('Image URL'))i.placeholder='رابط صورة (اختياري)';
      });
    }
  }

  setInterval(smartLoop,800);
  setTimeout(smartLoop,250);
})();
