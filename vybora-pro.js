(function(){
  const U='https://'+'wruceyzbwfntqzguskgb'+'.supabase.co';
  const K='sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';
  const EM={like:'👍',love:'❤️',haha:'😂',wow:'😮',sad:'😢',angry:'😡'};
  const RX_AR={like:'أعجبني',love:'أحببته',haha:'أضحكني',wow:'واو',sad:'أحزنني',angry:'أغضبني'};

  const svgIcon=d=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent,#7557e8)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="${d}"/></svg>`;
  const IC={
    gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.8.2l-.1.1h-3.4l-.1-.2a1.7 1.7 0 0 0-1.6-1l-.2.1-2.9-1.7.1-.2a1.7 1.7 0 0 0-.2-1.8l-.1-.1v-3.4l.2-.1a1.7 1.7 0 0 0 1-1.6l-.1-.2 1.7-2.9.2.1a1.7 1.7 0 0 0 1.8-.2l.1-.1h3.4l.1.2a1.7 1.7 0 0 0 1.6 1l.2-.1 2.9 1.7-.1.2a1.7 1.7 0 0 0 .2 1.8l.1.1z',
    lock:'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z',
    user:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    ban:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM4.9 4.9l14.2 14.2',
    cam:'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    back:'M19 12H5M12 19l-7-7 7-7',
    box:'M21 8v13H3V8M1 3h22v5H1zM10 12h4'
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

  function confirmBox(title,msg,onYes){
    let host=document.getElementById('vyShHost');if(!host)return;
    host.innerHTML=`<div class="vy-sh-bg" style="align-items:center" onclick="if(event.target===this)this.remove()">
      <div class="vy-sh" style="border-radius:18px;max-width:380px;text-align:center">
        <h3 style="margin-top:0">${title}</h3><p style="color:#666;font-size:14px">${msg}</p>
        <div style="display:flex;gap:8px;margin-top:14px">
          <button id="vyYes" style="flex:1;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff;font-weight:700;cursor:pointer">نعم، متأكد</button>
          <button onclick="this.closest('.vy-sh-bg').remove()" style="flex:1;padding:10px;border:1px solid #ccc;border-radius:10px;background:none;cursor:pointer">إلغاء</button>
        </div>
      </div>
    </div>`;
    document.getElementById('vyYes').onclick=()=>{host.innerHTML='';onYes()};
  }

  // 1. نظام الأرشيف الشامل (المحادثات، المنشورات، القصص)
  async function archiveItem(type,origId,title,payload){
    let s=getAuth();if(!s?.user?.id)return;
    await sb('/vy_archive',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({
      user_id:s.user.id,item_type:type,original_id:String(origId||''),title,payload
    })});
  }

  async function openArchiveModal(tab='chat'){
    let s=getAuth(),host=document.getElementById('vyShHost');if(!host||!s?.user?.id)return;
    let rows=await sb('/vy_archive?user_id=eq.'+s.user.id+'&order=created_at.desc')||[];
    rows=Array.isArray(rows)?rows:[];
    let filtered=rows.filter(r=>r.item_type===tab);
    host.innerHTML=`<div class="vy-sh-bg" style="align-items:center" onclick="if(event.target===this)this.remove()">
      <div class="vy-sh" style="border-radius:20px;max-width:500px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <b>📦 أرشيف VYBORA</b>
          <button onclick="this.closest('.vy-sh-bg').remove()" style="border:0;background:none;font-size:18px;cursor:pointer">✕</button>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:12px">
          <button onclick="window._vyOpenArc('chat')" style="flex:1;padding:8px;border-radius:9px;border:1px solid #ddd;background:${tab==='chat'?'var(--accent,#7557e8)':'none'};color:${tab==='chat'?'#fff':'inherit'};cursor:pointer">💬 المحادثات</button>
          <button onclick="window._vyOpenArc('post')" style="flex:1;padding:8px;border-radius:9px;border:1px solid #ddd;background:${tab==='post'?'var(--accent,#7557e8)':'none'};color:${tab==='post'?'#fff':'inherit'};cursor:pointer">📝 المنشورات</button>
          <button onclick="window._vyOpenArc('story')" style="flex:1;padding:8px;border-radius:9px;border:1px solid #ddd;background:${tab==='story'?'var(--accent,#7557e8)':'none'};color:${tab==='story'?'#fff':'inherit'};cursor:pointer">⏱️ القصص</button>
        </div>
        <div style="max-height:320px;overflow-y:auto">
          ${filtered.length?filtered.map(item=>`
            <div style="display:flex;justify-content:space-between;align-items:center;padding:10px;border-bottom:1px solid #eee;gap:8px">
              <div style="overflow:hidden">
                <b style="font-size:14px">${item.title||'عنصر مؤرشف'}</b>
                <div style="font-size:11px;color:#888">${new Date(item.created_at).toLocaleString()}</div>
              </div>
              <div style="display:flex;gap:6px;flex-shrink:0">
                <button data-rest="${item.id}" style="padding:6px 10px;border:0;border-radius:8px;background:var(--accent,#7557e8);color:#fff;cursor:pointer;font-size:12px">↩ استرجاع</button>
                <button data-perm="${item.id}" style="padding:6px 9px;border:1px solid #ef4444;border-radius:8px;background:none;color:#ef4444;cursor:pointer;font-size:12px">🗑</button>
              </div>
            </div>
          `).join(''):'<p style="text-align:center;color:#888;padding:20px">الأرشيف فارغ في هذا القسم.</p>'}
        </div>
      </div>
    </div>`;
    window._vyOpenArc=openArchiveModal;

    host.querySelectorAll('[data-rest]').forEach(btn=>btn.onclick=async()=>{
      let it=rows.find(x=>String(x.id)===btn.dataset.rest);if(!it)return;
      if(it.item_type==='post'&&it.payload){
        let p=it.payload;delete p.id;
        await sb('/posts',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(p)});
      }else if(it.item_type==='story'&&it.payload){
        let st=it.payload;delete st.id;
        await sb('/stories',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(st)});
      }else if(it.item_type==='chat'&&Array.isArray(it.payload)){
        for(let m of it.payload){delete m.id;await sb('/messages',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(m)});}
      }
      await sb('/vy_archive?id=eq.'+it.id,{method:'DELETE'});
      alert('✅ تم استرجاع العنصر بنجاح!');location.reload();
    });

    host.querySelectorAll('[data-perm]').forEach(btn=>btn.onclick=async()=>{
      await sb('/vy_archive?id=eq.'+btn.dataset.perm,{method:'DELETE'});
      openArchiveModal(tab);
    });
  }
  window.openVyArchive=openArchiveModal;

  // 2. ربط المنشورات بـ UUID الحقيقي ونقلها للأرشيف عند الحذف + إزالة أيقونة النسخ المكررة
  let dbPosts=[];
  async function syncRealPosts(){
    let rows=await sb('/posts?select=*,profiles(id,first_name,last_name,full_name,avatar_url)&order=created_at.desc&limit=100');
    if(!Array.isArray(rows))return;
    dbPosts=rows;
    document.querySelectorAll('article,.post-card,.card').forEach(card=>{
      // إخفاء زر النسخ الزائد بجانب الثلاث نقاط
      card.querySelectorAll('button').forEach(b=>{
        if(b.innerHTML.includes('rect')&&b.parentElement?.querySelector('.vy-mw'))b.style.display='none';
      });
      let txt=(card.innerText||'').replace(/\s+/g,' ').trim();
      let found=dbPosts.find(p=>{
        let c=(p.content||'').replace(/\s+/g,' ').trim();
        return c.length>2&&txt.includes(c.slice(0,28));
      });
      if(found){
        card.dataset.realPostId=String(found.id);
        card.dataset.realUserId=String(found.user_id);
        // جعل اسم الناشر وصورته قابلين للضغط للانتقال لملفه الشخصي
        let hd=card.firstElementChild;
        if(hd&&!hd.dataset.vyLink){
          hd.dataset.vyLink='1';
          hd.style.cursor='pointer';
          hd.onclick=e=>{
            if(e.target.closest('.vy-mw'))return;
            document.querySelector('[data-page="profile"],[onclick*="profile"]')?.click();
          };
        }
      }
    });
  }
  syncRealPosts();setInterval(syncRealPosts,1800);

  // عند حذف منشور: يُحفظ في الأرشيف أولاً ثم يُحذف نهائياً من جدول المنشورات
  document.addEventListener('click',async e=>{
    let btn=e.target.closest('button');if(!btn)return;
    let card=btn.closest('article,.post-card,.card');
    let pid=card?.dataset?.realPostId;
    if(!pid&&card){
      let txt=(card.innerText||'').replace(/\s+/g,' ');
      let m=dbPosts.find(p=>p.content&&txt.includes(p.content.replace(/\s+/g,' ').slice(0,22)));
      if(m)pid=String(m.id);
    }
    if(pid&&(btn.classList.contains('dl')||btn.textContent.trim().includes('حذف المنشور'))){
      e.stopImmediatePropagation();
      confirmBox('حذف ونقل للأرشيف','سيتم نقل هذا المنشور إلى الأرشيف ويمكنك استرجاعه لاحقاً. هل تريد المتابعة؟',async()=>{
        let pObj=dbPosts.find(x=>String(x.id)===pid);
        if(pObj){
          let cleanP={user_id:pObj.user_id,content:pObj.content,image_url:pObj.image_url,video_url:pObj.video_url,media_url:pObj.media_url,media_type:pObj.media_type,privacy:pObj.privacy};
          await archiveItem('post',pid,(pObj.content||'منشور مصور').slice(0,45),cleanP);
        }
        await sb('/likes?post_id=eq.'+pid,{method:'DELETE'});
        await sb('/comments?post_id=eq.'+pid,{method:'DELETE'});
                await sb('/posts?id=eq.'+pid,{method:'DELETE'});
        if(card)card.remove();
        syncRealPosts();
      });
    }
  },true);
  // 3. تطوير الملف الشخصي: أزرار الكاميرا داخل صورة الغلاف والصورة الشخصية + تطبيق الغلاف فوراً
  async function enhanceProfilePage(){
    let s=getAuth();if(!s?.user?.id)return;
    let profRows=await sb('/profiles?id=eq.'+s.user.id+'&select=*');
    let prof=(Array.isArray(profRows)&&profRows.at(0))||{};
    let myName=(prof.full_name||((prof.first_name||'')+' '+(prof.last_name||''))).trim()||'مبارك عدلان';

    let profPage=document.querySelector('#page-profile.active')||(document.querySelector('main')?.innerText.includes('تعديل الملف')&&document.querySelector('main'));
    if(!profPage)return;

    // تطبيق صورة الغلاف المحفوظة في قاعدة البيانات على خلفية الغلاف فوراً
    let cover=profPage.querySelector('.profilecover,[class*="cover"]')||profPage.querySelector('div[style*="height: 150px"],div[style*="height: 140px"],div[style*="height:160px"],div[style*="linear-gradient"]');
    if(cover&&prof.cover_url){
      cover.style.backgroundImage=`url('${prof.cover_url}')`;
      cover.style.backgroundSize='cover';
      cover.style.backgroundPosition='center';
    }

    if(profPage.querySelector('#vyCamCover'))return;

    // زر الكاميرا داخل صورة الغلاف (في الزاوية السفلية مثل فيسبوك)
    if(cover){
      cover.style.position='relative';
      let cLbl=document.createElement('label');cLbl.id='vyCamCover';
      cLbl.style.cssText='position:absolute;bottom:12px;left:12px;background:rgba(0,0,0,.72);color:#fff;padding:7px 12px;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;display:flex;align-items:center;gap:6px;z-index:20';
      cLbl.innerHTML=`${svgIcon(IC.cam)}<span>تعديل صورة الغلاف</span><input type="file" accept="image/*" hidden>`;
      cLbl.querySelector('input').onchange=e=>uploadProfileMedia(e.target.files.item(0),'cover_url',`قام ${myName} بتحديث صورة الغلاف الخاصة به.`);
      cover.appendChild(cLbl);
    }

    // زر الكاميرا داخل الصورة الشخصية الدائرية
    let avEl=profPage.querySelector('#profileAvatar,.avatar');
    if(avEl){
      avEl.style.position='relative';avEl.style.overflow='visible';
      let aLbl=document.createElement('label');
      aLbl.style.cssText='position:absolute;bottom:-2px;left:-2px;background:var(--card,#fff);border:1px solid #ccc;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.2);z-index:25';
      aLbl.title='تعديل الصورة الشخصية';
      aLbl.innerHTML=`${svgIcon(IC.cam)}<input type="file" accept="image/*" hidden>`;
      aLbl.querySelector('input').onchange=e=>uploadProfileMedia(e.target.files.item(0),'avatar_url',`قام ${myName} بتحديث صورته الشخصية.`);
      avEl.appendChild(aLbl);
    }

    // زر الثلاث نقاط ⋮ بجانب زر "تعديل الملف"
    let editBtn=Array.from(profPage.querySelectorAll('button')).find(b=>b.textContent.includes('تعديل الملف')||b.textContent.includes('Edit profile'));
    if(editBtn&&!profPage.querySelector('#vyProfDots')){
      let dots=document.createElement('button');dots.id='vyProfDots';dots.textContent='⋮';
      dots.style.cssText='background:var(--input,#f3f4f6);border:1px solid var(--line,#ddd);padding:8px 13px;border-radius:10px;cursor:pointer;font-weight:700;margin-inline-start:6px';
      editBtn.after(dots);
      dots.onclick=()=>{
        let host=document.getElementById('vyShHost'),url=location.origin+'/?u='+s.user.id;
        let locked=localStorage.getItem('vy_prof_locked')==='1';
        host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh">
          <h3>خيارات الملف الشخصي</h3>
          <button class="vy-opt" id="vpCopy"><span>🔗 نسخ رابط الملف الشخصي</span><span>‹</span></button>
          <button class="vy-opt" id="vpViewAs"><span>👁️ عرض كما يظهر للآخرين</span><span>‹</span></button>
          <button class="vy-opt" id="vpLock"><span>${locked?'🔓 إلغاء قفل الملف الشخصي':'🛡️ قفل الملف الشخصي'}</span><span>‹</span></button>
          <button class="vy-opt" id="vpArc"><span>📦 الأرشيف (المحادثات والمنشورات والقصص)</span><span>‹</span></button>
          <a class="vy-opt" target="_blank" href="https://whatsapp.com{encodeURIComponent(url)}" style="text-decoration:none"><span>💬 مشاركة في واتساب</span><span>↗</span></a>
          <a class="vy-opt" target="_blank" href="https://facebook.com{encodeURIComponent(url)}" style="text-decoration:none"><span>📘 مشاركة في فيسبوك</span><span>↗</span></a>
          <button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;margin-top:10px;padding:10px;border:1px solid #ccc;border-radius:10px;background:none">إغلاق</button>
        </div></div>`;
        document.getElementById('vpCopy').onclick=()=>{navigator.clipboard?.writeText(url);host.innerHTML='';alert('✅ تم نسخ الرابط')};
        document.getElementById('vpViewAs').onclick=()=>{host.innerHTML='';alert('👁️ أنت تشاهد ملفك كما يظهر للآخرين.')};
        document.getElementById('vpLock').onclick=()=>{localStorage.setItem('vy_prof_locked',!locked?'1':'0');host.innerHTML='';};
        document.getElementById('vpArc').onclick=()=>{host.innerHTML='';openArchiveModal('chat')};
      };
    }

    async function uploadProfileMedia(file,col,postTitle){
      if(!file)return;
      let pth=s.user.id+'/'+col+'_'+Date.now()+'.'+file.name.split('.').pop();
      let ur=await fetch(U+'/storage/v1/object/media/'+pth,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s.access_token,'Content-Type':file.type},body:file});
      if(ur.ok){
        let pub=U+'/storage/v1/object/public/media/'+pth;
        await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({[col]:pub})});
        await sb('/posts',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({
          user_id:s.user.id,content:postTitle,image_url:pub,media_url:pub,media_type:'image',privacy:'public'
        })});
        location.reload();
      }
    }
  }
  // 4. إضافة زر الأرشيف في القائمة الجانبية وفي صفحة المحادثات (لأرشفة واسترجاع الرسائل المحذوفة)
  function injectArchiveButtons(){
    let nav=document.getElementById('sidenav')||document.querySelector('aside');
    if(nav&&!document.getElementById('vyNavArc')){
      let b=document.createElement('button');b.id='vyNavArc';b.className='navitem';
      b.style.cssText='width:100%;padding:10px 12px;border-radius:10px;border:0;background:transparent;color:var(--text,#111);cursor:pointer;font-size:15px;display:flex;align-items:center;gap:10px;margin-top:4px';
      b.innerHTML=`${svgIcon(IC.box)}<span>الأرشيف</span>`;
      b.onclick=()=>openArchiveModal('chat');
      nav.appendChild(b);
    }

    // زر أرشفة المحادثة الحالية في صفحة المحادثات
    let msgSec=document.querySelector('#page-messages.active')||(document.querySelector('main')?.innerText.includes('المحادثات')&&document.querySelector('main'));
    if(msgSec&&!document.getElementById('vyChatArcTools')){
      let bar=document.createElement('div');bar.id='vyChatArcTools';
      bar.style.cssText='display:flex;gap:8px;margin-bottom:10px;justify-content:flex-end';
      bar.innerHTML=`
        <button id="vyArcCurChat" style="padding:7px 12px;border:1px solid #f59e0b;background:none;color:#d97706;border-radius:9px;cursor:pointer;font-size:12px">📥 أرشفة المحادثة</button>
        <button onclick="window.openVyArchive('chat')" style="padding:7px 12px;border:0;background:var(--accent,#7557e8);color:#fff;border-radius:9px;cursor:pointer;font-size:12px">📦 المحادثات المؤرشفة</button>
      `;
      msgSec.prepend(bar);
      document.getElementById('vyArcCurChat').onclick=()=>confirmBox('أرشفة المحادثة','سيتم نقل رسائل هذه المحادثة إلى الأرشيف ويمكنك استرجاعها في أي وقت.',async()=>{
        let s=getAuth();if(!s?.user?.id)return;
        let msgs=await sb('/messages?sender_id=eq.'+s.user.id+'&select=*&limit=50')||[];
        if(Array.isArray(msgs)&&msgs.length){
          await archiveItem('chat',Date.now(),'محادثة مؤرشفة ('+msgs.length+' رسالة)',msgs);
          for(let m of msgs)await sb('/messages?id=eq.'+m.id,{method:'DELETE'});
        }
        location.reload();
      });
    }
  }

  // 5. الإعدادات المنظمة بالتسلسل + زر الأرشيف بداخلها
  async function syncSettingsUI(){
    let existing=document.getElementById('vyProSettings');
    let mainEl=document.querySelector('main');
    let inSettings=document.querySelector('#page-settings.active')||(mainEl&&mainEl.innerText.includes('الإعدادات')&&mainEl.innerText.includes('اللغة'));
    if(!inSettings){if(existing)existing.remove();return}
    if(existing)return;

    let target=document.querySelector('#page-settings')||mainEl,s=getAuth();
    let profRows=s?.user?.id?(await sb('/profiles?id=eq.'+s.user.id+'&select=*')):[];
    let prof=(Array.isArray(profRows)&&profRows.at(0))||{};
    let locked=localStorage.getItem('vy_prof_locked')==='1';

    let box=document.createElement('div');box.id='vyProSettings';
    box.style.cssText='display:flex;flex-direction:column;gap:12px;margin-bottom:14px';
    box.innerHTML=`
      <div style="display:flex;align-items:center;justify-content:space-between;background:var(--card,#fff);padding:12px 16px;border-radius:14px;border:1px solid var(--line,#e5e7eb)">
        <div style="display:flex;align-items:center;gap:10px">
          <button id="vyTopBackArrow" style="background:var(--input,#f3f4f6);border:0;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer">${svgIcon(IC.back)}</button>
          <b style="font-size:17px">الإعدادات</b>
        </div>
        <button onclick="window.openVyArchive('chat')" style="background:var(--input,#f3f4f6);border:1px solid var(--line,#ddd);padding:7px 12px;border-radius:9px;cursor:pointer;display:flex;align-items:center;gap:6px;font-size:13px">${svgIcon(IC.box)}<span>الأرشيف</span></button>
      </div>
      <details style="background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px">
        <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:10px">${svgIcon(IC.gear)}<span>الإعدادات العامة</span></summary>
        <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px">
          <label style="display:flex;justify-content:space-between"><span>🛡️ قفل الملف الشخصي</span><input type="checkbox" id="stLockProf" ${locked?'checked':''}></label>
          <label style="display:flex;justify-content:space-between"><span>🟢 إظهار حالة النشاط (متصل الآن)</span><input type="checkbox" checked></label>
          <label style="display:flex;justify-content:space-between"><span>🔔 إشعارات التفاعلات والتعليقات</span><input type="checkbox" checked></label>
        </div>
      </details>
      <details style="background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px">
        <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:10px">${svgIcon(IC.lock)}<span>الإعدادات الخاصة</span></summary>
        <div style="margin-top:12px;display:flex;flex-direction:column;gap:12px">
          <details style="background:var(--input,#f9fafb);border-radius:12px;padding:12px">
            <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:8px">${svgIcon(IC.user)}<span>التفاصيل الشخصية</span></summary>
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px">
              <div style="display:flex;gap:6px"><input id="vyFnIn" value="${prof.first_name||''}" placeholder="الاسم الأول" style="flex:1;padding:8px;border-radius:8px;border:1px solid #ccc"><input id="vyLnIn" value="${prof.last_name||''}" placeholder="اسم العائلة" style="flex:1;padding:8px;border-radius:8px;border:1px solid #ccc"></div>
              <p id="vyNameNote" style="font-size:12px;color:#666;margin:2px 0"></p>
              <button id="vySaveName" style="padding:8px;border:0;border-radius:8px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">حفظ الاسم</button>
              <input id="vyPhoneIn" value="${prof.phone||''}" placeholder="رقم الهاتف" style="padding:8px;border-radius:8px;border:1px solid #ccc">
              <button id="vySaveContact" style="padding:8px;border:0;border-radius:8px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">حفظ رقم الهاتف</button>
            </div>
          </details>
          <details style="background:var(--input,#f9fafb);border-radius:12px;padding:12px">
            <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:8px">${svgIcon(IC.lock)}<span>تغيير كلمة السر</span></summary>
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px">
              <input id="vyOldPw" type="password" value="" autocomplete="new-password" placeholder="كلمة السر الحالية" style="padding:9px;border-radius:8px;border:1px solid #ccc">
              <input id="vyNewPw1" type="password" value="" autocomplete="new-password" placeholder="كلمة السر الجديدة (8 أحرف، حرف كبير ورقم)" style="padding:9px;border-radius:8px;border:1px solid #ccc">
              <input id="vyNewPw2" type="password" value="" autocomplete="new-password" placeholder="تأكيد كلمة السر الجديدة" style="padding:9px;border-radius:8px;border:1px solid #ccc">
              <button id="vySavePw" style="padding:9px;border:0;border-radius:8px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">تأكيد تغيير كلمة السر</button>
            </div>
          </details>
          <details style="background:var(--input,#f9fafb);border-radius:12px;padding:12px">
            <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:8px">${svgIcon(IC.ban)}<span>الحسابات المحظورة</span></summary>
            <div id="vyBlockManager" style="margin-top:10px;font-size:13px">جاري التحميل...</div>
          </details>
        </div>
      </details>
    `;
    target.prepend(box);

    document.getElementById('vyTopBackArrow').onclick=()=>confirmBox('الرجوع','هل تريد الخروج من الإعدادات والعودة للرئيسية؟',()=>{box.remove();document.querySelector('[data-page="home"],[onclick*="home"]')?.click()});
    document.getElementById('stLockProf').onchange=e=>localStorage.setItem('vy_prof_locked',e.target.checked?'1':'0');

    let lastN=prof.name_updated_at?new Date(prof.name_updated_at).getTime():0,days=(Date.now()-lastN)/(1000*60*60*24),canN=!lastN||days>=30;
    let nEl=document.getElementById('vyNameNote'),sNBtn=document.getElementById('vySaveName');
    if(!canN){nEl.textContent='⏳ متاح بعد '+Math.ceil(30-days)+' يوماً.';sNBtn.disabled=true;sNBtn.style.opacity='0.5';}
    else nEl.textContent='يمكنك تغيير الاسم مرة واحدة كل 30 يوماً.';
    sNBtn.onclick=()=>{if(!canN)return;confirmBox('تغيير الاسم','هل أنت متأكد؟ لن تتمكن من تغييره قبل 30 يوماً.',async()=>{let fn=document.getElementById('vyFnIn').value.trim(),ln=document.getElementById('vyLnIn').value.trim(),full=(fn+' '+ln).trim();await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({first_name:fn,last_name:ln,full_name:full,username:full,name_updated_at:new Date().toISOString()})});location.reload()})};

    document.getElementById('vySavePw').onclick=()=>{
      let oldP=document.getElementById('vyOldPw').value,p1=document.getElementById('vyNewPw1').value,p2=document.getElementById('vyNewPw2').value;
      if(!oldP||p1.length<8||!/[A-Z]/.test(p1)||!/[0-9]/.test(p1)||p1!==p2)return alert('تأكد من كلمة السر الحالية وقوة الجديدة وتطابقها');
      confirmBox('تغيير كلمة السر','هل أنت متأكد من تحديث كلمة السر؟',async()=>{
        let chk=await fetch(U+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({email:s?.user?.email,password:oldP})});
        if(!chk.ok)return alert('❌ كلمة السر الحالية غير صحيحة');
        let r=await fetch(U+'/auth/v1/user',{method:'PUT',headers:{apikey:K,Authorization:'Bearer '+s?.access_token,'Content-Type':'application/json'},body:JSON.stringify({password:p1})});
        if(r.ok)alert('✅ تم تحديث كلمة السر');
      });
    };

    document.getElementById('vySaveContact').onclick=()=>confirmBox('حفظ الهاتف','هل أنت متأكد من حفظ رقم الهاتف؟',async()=>{await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({phone:document.getElementById('vyPhoneIn').value.trim()})});alert('✅ تم الحفظ')});
  }

  // إصلاح التعليق الصوتي الحقيقي + إزالة ••• من No comments yet
  function fixCommentsAndVoice(){
    document.querySelectorAll('.comment,[class*="comment"]').forEach(el=>{
      let txt=el.textContent.trim();
      if(txt.includes('No comments')||txt.includes('لا توجد تعليقات')||txt.startsWith('comments ')){
        el.querySelectorAll('button').forEach(b=>{if(b.textContent.trim()==='•••')b.remove()});
        el.querySelectorAll('.vy-crx').forEach(x=>x.remove());
      }
    });

    document.querySelectorAll('button').forEach(micBtn=>{
      let hasMic=micBtn.innerHTML.includes('mic')||micBtn.title?.toLowerCase().includes('voice')||micBtn.parentElement?.innerText.includes('Recording');
      if(hasMic&&!micBtn.dataset.vyVoice){
        micBtn.dataset.vyVoice='1';
        micBtn.style.cssText='background:var(--input,#f3f4f6);color:var(--accent,#7557e8);border:1px solid var(--accent,#7557e8);width:36px;height:36px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0';
        micBtn.innerHTML='🎙️';

        let recorder=null,chunks=[],recording=false;
        micBtn.onclick=async e=>{
          e.stopImmediatePropagation();e.preventDefault();
          let card=micBtn.closest('article,.post-card,.card'),pid=card?.dataset?.realPostId,s=getAuth();
          if(!recording){
            try{
              let stream=await navigator.mediaDevices.getUserMedia({audio:true});
              chunks=[];recorder=new MediaRecorder(stream);
              recorder.ondataavailable=ev=>{if(ev.data.size>0)chunks.push(ev.data)};
              recorder.onstop=async()=>{
                stream.getTracks().forEach(t=>t.stop());
                let blob=new Blob(chunks,{type:'audio/webm'});
                if(s?.access_token&&pid){
                  let pth=s.user.id+'/voice_'+Date.now()+'.webm';
                  let ur=await fetch(U+'/storage/v1/object/media/'+pth,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s.access_token,'Content-Type':'audio/webm'},body:blob});
                  if(ur.ok){
                    let pub=U+'/storage/v1/object/public/media/'+pth;
                    await sb('/comments',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({post_id:pid,user_id:s.user.id,content:'🎤 تعليق صوتي: '+pub})});
                    location.reload();
                  }
                }
              };
              recorder.start();recording=true;
              micBtn.innerHTML='⏹️';micBtn.style.background='#ef4444';micBtn.style.color='#fff';
            }catch(err){alert('يرجى السماح بالوصول إلى الميكروفون للتسجيل الصوتي.');}
          }else{
            recorder?.stop();recording=false;
            micBtn.innerHTML='🎙️';micBtn.style.background='var(--input,#f3f4f6)';micBtn.style.color='var(--accent,#7557e8)';
          }
        };
      }
    });

    document.querySelectorAll('div,p,span').forEach(el=>{
      if(el.children.length===0&&el.textContent.includes('🎤 تعليق صوتي: http')){
        let url=el.textContent.split('🎤 تعليق صوتي: ').pop().trim();
        el.innerHTML=`<div style="margin-top:4px"><small>🎤 تعليق صوتي</small><br><audio controls src="${url}" style="max-width:100%;height:34px;margin-top:4px"></audio></div>`;
      }
    });
  }

  function mainLoop(){
    syncSettingsUI();
    enhanceProfilePage();
    injectArchiveButtons();
    fixCommentsAndVoice();
    let oldBack=document.getElementById('vyBack');
    if(oldBack)oldBack.style.display='none';
  }
  setInterval(mainLoop,700);
  setTimeout(mainLoop,200);
})();
