(function(){
  const U='https://'+'wruceyzbwfntqzguskgb'+'.supabase.co';
  const K='sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';
  const EM={like:'👍',love:'❤️',haha:'😂',wow:'😮',sad:'😢',angry:'😡'};
  const RX_AR={like:'أعجبني',love:'أحببته',haha:'أضحكني',wow:'واو',sad:'أحزنني',angry:'أغضبني'};

  const svgIcon=d=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="var(--accent,#7557e8)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="${d}"/></svg>`;
  const IC={
    gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.8.2l-.1.1h-3.4l-.1-.2a1.7 1.7 0 0 0-1.6-1l-.2.1-2.9-1.7.1-.2a1.7 1.7 0 0 0-.2-1.8l-.1-.1v-3.4l.2-.1a1.7 1.7 0 0 0 1-1.6l-.1-.2 1.7-2.9.2.1a1.7 1.7 0 0 0 1.8-.2l.1-.1h3.4l.1.2a1.7 1.7 0 0 0 1.6 1l.2-.1 2.9 1.7-.1.2a1.7 1.7 0 0 0 .2 1.8l.1.1z',
    lock:'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z',
    user:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    ban:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM4.9 4.9l14.2 14.2',
    cam:'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    back:'M19 12H5M12 19l-7-7 7-7'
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

  // 1. ربط المنشورات بـ UUID الحقيقي في Supabase لضمان الحفظ الدائم 100%
  let dbPosts=[];
  async function syncRealPosts(){
    let rows=await sb('/posts?select=id,content,user_id&order=created_at.desc&limit=100');
    if(!Array.isArray(rows))return;
    dbPosts=rows;
    document.querySelectorAll('article,.post-card,.card').forEach(card=>{
      let txt=(card.innerText||'').replace(/\s+/g,' ').trim();
      let found=dbPosts.find(p=>{
        let c=(p.content||'').replace(/\s+/g,' ').trim();
        return c.length>2&&txt.includes(c.slice(0,30));
      });
      if(found){
        card.dataset.realPostId=String(found.id);
        card.dataset.realUserId=String(found.user_id);
      }
    });
  }
  syncRealPosts();setInterval(syncRealPosts,1800);

  // اعتراض الحذف والتعديل وتنفيذهما بـ UUID الكامل في Supabase
  document.addEventListener('click',async e=>{
    let btn=e.target.closest('button');if(!btn)return;
    let card=btn.closest('article,.post-card,.card');
    let pid=card?.dataset?.realPostId;
    if(!pid&&card){
      let txt=(card.innerText||'').replace(/\s+/g,' ');
      let m=dbPosts.find(p=>p.content&&txt.includes(p.content.replace(/\s+/g,' ').slice(0,25)));
      if(m)pid=String(m.id);
    }
    if(pid&&(btn.classList.contains('dl')||btn.textContent.trim().includes('حذف المنشور'))){
      e.stopImmediatePropagation();
      confirmBox('حذف المنشور','هل أنت متأكد من حذف هذا المنشور نهائياً؟',async()=>{
        await sb('/likes?post_id=eq.'+pid,{method:'DELETE'});
        await sb('/comments?post_id=eq.'+pid,{method:'DELETE'});
        await sb('/posts?id=eq.'+pid,{method:'DELETE'});
        if(card)card.remove();
        syncRealPosts();
      });
    }
  },true);

  // 2. زر "اقتراح ذكي" يفتح نافذة منبثقة بقوالب اهتماماتك + الذكاء الاصطناعي دون الخروج من الصفحة
  document.addEventListener('click',e=>{
    let el=e.target.closest('button,span,div');
    if(el&&el.children.length===0&&(el.textContent.includes('اقتراح ذكي')||el.textContent.includes('Smart suggestion'))){
      e.stopImmediatePropagation();e.preventDefault();
      let host=document.getElementById('vyShHost');
      const presets=[
        '💡 فكرة مشروع إنساني: كل خطوة صغيرة في مساعدة الآخرين تصنع أثراً كبيراً في مجتمعنا.',
        '🌅 بداية يوم جديد بطاقة إيجابية وطموح لا يتوقف نحو النجاح والتطوير.',
        '🚀 التقنية الحديثة ليست مجرد أدوات، بل جسر يقرّب الناس ويصنع فرصاً جديدة للجميع.',
        '📚 قراءة صفحة واحدة كل يوم تغيّر طريقة تفكيرك بعد عام كامل.'
      ];
      host.innerHTML=`<div class="vy-sh-bg" style="align-items:center" onclick="if(event.target===this)this.remove()">
        <div class="vy-sh" style="border-radius:20px;max-width:460px">
          <div style="display:flex;justify-content:space-between;align-items:center"><b>✨ مساعد المنشورات الذكي</b><button onclick="this.closest('.vy-sh-bg').remove()" style="border:0;background:none;font-size:18px;cursor:pointer">✕</button></div>
          <p style="font-size:12px;color:#666;margin:6px 0">اختر رسالة جاهزة حسب اهتماماتك أو اطلب من VYBORA AI صياغة منشور مخصص:</p>
          <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px">
            ${presets.map(p=>`<button class="vy-opt vy-pre" style="font-size:13px;background:var(--input,#f3f4f6);border-radius:9px;padding:8px 10px">${p}</button>`).join('')}
          </div>
          <div style="display:flex;gap:6px">
            <input id="vyAiPrompt" placeholder="اكتب فكرتك هنا ليصيغها الذكاء الاصطناعي..." style="flex:1;padding:9px;border-radius:9px;border:1px solid #ccc">
            <button id="vyAiAskBtn" style="padding:9px 14px;border:0;border-radius:9px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">توليد</button>
          </div>
          <textarea id="vyAiResBox" rows="3" placeholder="سيظهر النص هنا لتعديله قبل النشر..." style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-top:8px"></textarea>
          <button id="vyAiPublishNow" style="width:100%;margin-top:8px;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff;font-weight:700;cursor:pointer">نشر المنشور الآن</button>
        </div>
      </div>`;
      host.querySelectorAll('.vy-pre').forEach(b=>b.onclick=()=>{document.getElementById('vyAiResBox').value=b.textContent.trim()});
      document.getElementById('vyAiAskBtn').onclick=async()=>{
        let q=document.getElementById('vyAiPrompt').value.trim();if(!q)return;
        let box=document.getElementById('vyAiResBox');box.value='جاري الكتابة...';
        let r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'اكتب منشوراً اجتماعياً جميلاً ومختصراً باللغة العربية حول: '+q})});
        let d=await r.json();box.value=d.reply||q;
      };
      document.getElementById('vyAiPublishNow').onclick=async()=>{
        let txt=document.getElementById('vyAiResBox').value.trim(),s=getAuth();if(!txt)return;
        await sb('/posts',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({user_id:s?.user?.id,content:txt,privacy:'public'})});
        host.innerHTML='';location.reload();
      };
    }
  },true);
  // 3. نافذة إنشاء منشور مثل فيسبوك عند الضغط على "بماذا تفكر؟"
  function openVyComposer(){
    let s=getAuth(),host=document.getElementById('vyShHost');if(!host)return;
    let myName=document.querySelector('#profileName,aside b')?.textContent.trim()||'مبارك عدلان';
    const bgs=['','linear-gradient(135deg,#7557e8,#4f46e5)','linear-gradient(135deg,#ec4899,#8b5cf6)','linear-gradient(135deg,#059669,#10b981)','linear-gradient(135deg,#f59e0b,#ef4444)'];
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
          <div id="vyTextWrap" style="border-radius:14px"><textarea id="vyCompTxt" rows="4" placeholder="بماذا تفكر الآن يا ${myName}؟" style="width:100%;border:0;background:transparent;font-size:16px;resize:none;outline:none;padding:10px;color:inherit"></textarea></div>
          <div id="vyCompPrev" style="margin-top:8px"></div>
          <div style="display:flex;gap:8px;margin:10px 0">${bgs.map(g=>`<span data-bg="${g}" style="min-width:28px;height:28px;border-radius:8px;border:1px solid #ccc;cursor:pointer;background:${g||'#f3f4f6'}"></span>`).join('')}</div>
          <div style="border:1px solid var(--line,#e5e7eb);border-radius:12px;overflow:hidden;margin-top:10px">
            <label style="display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid #eee;cursor:pointer"><span>🖼️</span><span>إضافة صورة أو فيديو من الجهاز</span><input id="vyCompFile" type="file" accept="image/*,video/*" hidden></label>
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

  // 4. محادثة VYBORA AI (جهة مقابل جهة)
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

  // 5. تفاعلات التعليقات (تبديل وإلغاء وعرض المتفاعلين)
  document.addEventListener('click',e=>{
    let btn=e.target.closest('button');
    if(btn&&btn.textContent.trim()==='•••'){
      window._vyActiveCom=btn.parentElement;
      window._vyActiveCid=btn.parentElement?.dataset?.commentId||('c_'+Math.abs(btn.parentElement.textContent.split('').reduce((a,b)=>a+b.charCodeAt(0),0)));
    }
  },true);

  document.addEventListener('click',async e=>{
    let rb=e.target.closest('.vcr');if(!rb)return;
    e.stopImmediatePropagation();
    let k=rb.dataset.k,s=getAuth(),host=document.getElementById('vyShHost'),cm=window._vyActiveCom,cid=window._vyActiveCid;
    if(host)host.innerHTML='';
    if(cm&&cid&&s?.user?.id){
      let ex=await sb('/comment_likes?comment_id=eq.'+cid+'&user_id=eq.'+s.user.id+'&select=reaction');
      let same=Array.isArray(ex)&&ex.length&&ex.at(0).reaction===k;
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
    }
  },true);
  // 6. تنسيق الملف الشخصي دون تداخل مع الاسم
  async function enhanceProfilePage(){
    let profPage=document.querySelector('#page-profile.active')||(document.querySelector('main')?.innerText.includes('تعديل الملف')&&document.querySelector('main'));
    if(!profPage||profPage.querySelector('#vyProfBar'))return;
    let s=getAuth();if(!s?.user?.id)return;
    let editBtn=Array.from(profPage.querySelectorAll('button')).find(b=>b.textContent.includes('تعديل الملف')||b.textContent.includes('Edit profile'));
    if(!editBtn)return;

    let bar=document.createElement('div');bar.id='vyProfBar';
    bar.style.cssText='display:flex;gap:8px;align-items:center;margin:10px 0;flex-wrap:wrap;width:100%';
    bar.innerHTML=`
      <label style="background:var(--input,#f3f4f6);border:1px solid var(--line,#ddd);padding:7px 12px;border-radius:9px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-size:13px">
        ${svgIcon(IC.cam)}<span>تعديل الصورة الشخصية</span><input id="vyAvUp" type="file" accept="image/*" hidden>
      </label>
      <label style="background:var(--input,#f3f4f6);border:1px solid var(--line,#ddd);padding:7px 12px;border-radius:9px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-size:13px">
        ${svgIcon(IC.cam)}<span>تعديل الغلاف</span><input id="vyCvUp" type="file" accept="image/*" hidden>
      </label>
      <button id="vyProfDots" style="background:var(--input,#f3f4f6);border:1px solid var(--line,#ddd);padding:7px 13px;border-radius:9px;cursor:pointer;font-weight:700">⋮</button>
    `;
    editBtn.parentNode.after(bar);

    const uploadProfImg=async(file,col,msg)=>{
      if(!file)return;
      let pth=s.user.id+'/'+col+'_'+Date.now()+'.'+file.name.split('.').pop();
      let ur=await fetch(U+'/storage/v1/object/media/'+pth,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s.access_token,'Content-Type':file.type},body:file});
      if(ur.ok){
        let pub=U+'/storage/v1/object/public/media/'+pth;
        await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({[col]:pub})});
        await sb('/posts',{method:'POST',body:JSON.stringify({user_id:s.user.id,content:msg,image_url:pub,media_url:pub,media_type:'image',privacy:'public'})});
        location.reload();
      }
    };
    document.getElementById('vyAvUp').onchange=e=>uploadProfImg(e.target.files.item(0),'avatar_url','قام بتحديث صورته الشخصية');
    document.getElementById('vyCvUp').onchange=e=>uploadProfImg(e.target.files.item(0),'cover_url','قام بتحديث صورة الغلاف');

    document.getElementById('vyProfDots').onclick=()=>{
      let host=document.getElementById('vyShHost'),url=location.origin+'/?u='+s.user.id;
      let locked=localStorage.getItem('vy_prof_locked')==='1';
      host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh">
        <h3>خيارات الملف الشخصي</h3>
        <button class="vy-opt" id="vpCopy"><span>🔗 نسخ رابط الملف الشخصي</span><span>‹</span></button>
        <button class="vy-opt" id="vpViewAs"><span>👁️ عرض كما يظهر للآخرين</span><span>‹</span></button>
        <button class="vy-opt" id="vpLock"><span>${locked?'🔓 إلغاء قفل الملف الشخصي':'🛡️ قفل الملف الشخصي'}</span><span>‹</span></button>
        <a class="vy-opt" target="_blank" href="https://whatsapp.com{encodeURIComponent(url)}" style="text-decoration:none"><span>💬 مشاركة في واتساب</span><span>↗</span></a>
        <a class="vy-opt" target="_blank" href="https://facebook.com{encodeURIComponent(url)}" style="text-decoration:none"><span>📘 مشاركة في فيسبوك</span><span>↗</span></a>
        <button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;margin-top:10px;padding:10px;border:1px solid #ccc;border-radius:10px;background:none">إغلاق</button>
      </div></div>`;
      document.getElementById('vpCopy').onclick=()=>{navigator.clipboard?.writeText(url);host.innerHTML='';alert('✅ تم نسخ الرابط')};
      document.getElementById('vpViewAs').onclick=()=>{host.innerHTML='';alert('👁️ أنت تشاهد ملفك كما يظهر للآخرين.')};
      document.getElementById('vpLock').onclick=()=>{localStorage.setItem('vy_prof_locked',!locked?'1':'0');host.innerHTML='';};
    };
  }

  // 7. الإعدادات المنظمة مع سهم رجوع صغير في الأعلى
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
      <div style="display:flex;align-items:center;gap:10px;background:var(--card,#fff);padding:12px 16px;border-radius:14px;border:1px solid var(--line,#e5e7eb)">
        <button id="vyTopBackArrow" style="background:var(--input,#f3f4f6);border:0;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer">${svgIcon(IC.back)}</button>
        <b style="font-size:17px">الإعدادات</b>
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

    let [users,blocks]=await Promise.all([sb('/profiles?id=neq.'+s?.user?.id+'&select=id,first_name,last_name,full_name&limit=30'),sb('/blocked_users?blocker_id=eq.'+s?.user?.id+'&select=blocked_id,block_type')]);
    users=Array.isArray(users)?users:[];blocks=Array.isArray(blocks)?blocks:[];
    let mgr=document.getElementById('vyBlockManager');
    mgr.innerHTML=users.length?users.map(u=>{
      let nm=(u.full_name||((u.first_name||'')+' '+(u.last_name||''))).trim()||'عضو',blk=blocks.find(b=>b.blocked_id===u.id);
      if(blk)return `<div style="display:flex;justify-content:space-between;padding:6px 0"><span>${nm}</span><button onclick="fetch('${U}/rest/v1/blocked_users?blocker_id=eq.${s.user.id}&blocked_id=eq.${u.id}',{method:'DELETE',headers:{apikey:'${K}',Authorization:'Bearer ${s.access_token}'}}).then(()=>location.reload())">إلغاء الحظر</button></div>`;
      return `<div style="display:flex;justify-content:space-between;padding:6px 0"><span>${nm}</span><button onclick="fetch('${U}/rest/v1/blocked_users',{method:'POST',headers:{apikey:'${K}',Authorization:'Bearer ${s.access_token}','Content-Type':'application/json'},body:JSON.stringify({blocker_id:'${s.user.id}',blocked_id:'${u.id}',block_type:'full'})}).then(()=>location.reload())">حظر</button></div>`;
    }).join(''):'لا يوجد أعضاء آخرون.';
  }

  const fullAr={"Welcome to VYBORA":"الرئيسية","Friends":"الأصدقاء","Reels":"ريلز","Messenger":"المحادثات","Notifications":"الإشعارات","Profile":"ملفي الشخصي","Settings":"الإعدادات","Your profile":"ملفك الشخصي","Customize appearance":"تخصيص المظهر","Discover people on VYBORA":"اكتشف أصدقاء على VYBORA","Suggestions":"اقتراحات","Connect. Create. Discover.":"تواصل. أبدع. اكتشف.","Like":"أعجبني","Comment":"تعليق","Share":"مشاركة","Send":"إرسال","Refresh":"تحديث","Publish":"نشر","Edit profile":"تعديل الملف","Log out":"تسجيل الخروج"};

  function mainLoop(){
    syncSettingsUI();
    enhanceProfilePage();

    document.querySelectorAll('textarea,input').forEach(el=>{
      if(el.placeholder?.includes('Image URL'))el.style.display='none';
      if((el.placeholder?.includes('بماذا تفكر')||el.placeholder?.includes('mind'))&&!el.dataset.vyComp){
        el.dataset.vyComp='1';el.readOnly=true;el.style.cursor='pointer';el.onclick=openVyComposer;
      }
    });

    let oldBack=document.getElementById('vyBack');
    if(oldBack)oldBack.style.display='none';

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
  }
  setInterval(mainLoop,700);
  setTimeout(mainLoop,200);
})();


