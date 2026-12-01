(function(){
  const U='https://'+'wruceyzbwfntqzguskgb'+'.supabase.co';
  const K='sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';
  const EM={like:'👍',love:'❤️',haha:'😂',wow:'😮',sad:'😢',angry:'😡'};

  const stTag=document.createElement('style');
  stTag.textContent=`.vy-sw{position:relative;display:inline-block;width:44px;height:24px}.vy-sw input{opacity:0;width:0;height:0}.vy-sl{position:absolute;cursor:pointer;inset:0;background:#cbd5e1;border-radius:99px;transition:.25s}.vy-sl:before{position:absolute;content:"";height:18px;width:18px;left:3px;bottom:3px;background:#fff;border-radius:50%;transition:.25s}.vy-sw input:checked+.vy-sl{background:var(--accent,#7557e8)}.vy-sw input:checked+.vy-sl:before{transform:translateX(20px)}`;
  document.head.appendChild(stTag);

  const svgIcon=d=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent,#7557e8)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="${d}"/></svg>`;
  const IC={
    gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-1.8.2l-.1.1h-3.4l-.1-.2a1.7 1.7 0 0 0-1.6-1l-.2.1-2.9-1.7.1-.2a1.7 1.7 0 0 0-.2-1.8l-.1-.1v-3.4l.2-.1a1.7 1.7 0 0 0 1-1.6l-.1-.2 1.7-2.9.2.1a1.7 1.7 0 0 0 1.8-.2l.1-.1h3.4l.1.2a1.7 1.7 0 0 0 1.6 1l.2-.1 2.9 1.7-.1.2a1.7 1.7 0 0 0 .2 1.8l.1.1z',
    lock:'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z',
    user:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    cam:'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    back:'M19 12H5M12 19l-7-7 7-7',
    box:'M21 8v13H3V8M1 3h22v5H1zM10 12h4'
  };

  function getAuth(){
    for(let i=0;i<localStorage.length;i++){
      try{let v=JSON.parse(localStorage.getItem(localStorage.key(i)));if(v?.access_token&&v?.user?.id)return v;if(v?.session?.access_token)return v.session;}catch(e){}
    }
    return null;
  }
  async function sb(path,opts={}){
    let s=getAuth(),h=Object.assign({apikey:K,'Content-Type':'application/json'},opts.headers||{});
    if(s?.access_token)h.Authorization='Bearer '+s.access_token;
    let r=await fetch(U+'/rest/v1'+path,Object.assign({},opts,{headers:h}));
    let t=await r.text();try{return t?JSON.parse(t):null}catch(e){return null}
  }

  function openFacebookStoryModal(){
    let s=getAuth(),host=document.getElementById('vyShHost');if(!host)return;
    const grads=['linear-gradient(135deg,#7557e8,#4f46e5)','linear-gradient(135deg,#ec4899,#8b5cf6)','linear-gradient(135deg,#059669,#10b981)','linear-gradient(135deg,#f59e0b,#ef4444)','linear-gradient(135deg,#111827,#374151)'];
    let curGrad=grads,selectedMusic='';
    host.innerHTML=`<div class="vy-sh-bg" style="align-items:center" onclick="if(event.target===this)this.remove()">
      <div class="vy-sh" style="border-radius:20px;max-width:440px;padding:0;overflow:hidden">
        <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid var(--line,#eee)">
          <button onclick="this.closest('.vy-sh-bg').remove()" style="border:0;background:none;font-size:20px;cursor:pointer">✕</button>
          <b>قصة جديدة</b>
          <button id="vyPubStory" style="background:var(--accent,#7557e8);color:#fff;border:0;padding:7px 14px;border-radius:9px;font-weight:700;cursor:pointer">مشاركة</button>
        </div>
        <div style="padding:14px">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px">
            <button id="stModeTxt" type="button" style="padding:14px 8px;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--input,#f3f4f6);cursor:pointer;font-weight:700">Aa<br><small>نص</small></button>
            <button id="stModeMusic" type="button" style="padding:14px 8px;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--input,#f3f4f6);cursor:pointer;font-weight:700">🎵<br><small>موسيقى</small></button>
            <label style="padding:14px 8px;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--input,#f3f4f6);cursor:pointer;font-weight:700;text-align:center">📷<br><small>كاميرا / صور</small><input id="stMediaFile" type="file" accept="image/*,video/*" hidden></label>
          </div>
          <div id="stPreviewCard" style="min-height:190px;border-radius:16px;background:${curGrad};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;position:relative;overflow:hidden">
            <textarea id="stTextIn" rows="3" placeholder="اكتب نص القصة هنا..." style="width:100%;border:0;background:transparent;color:#fff;font-size:19px;font-weight:700;text-align:center;resize:none;outline:none"></textarea>
            <div id="stMusicTag" style="font-size:12px;margin-top:6px;background:rgba(0,0,0,.35);padding:4px 10px;border-radius:99px;display:none"></div>
          </div>
          <div style="display:flex;gap:8px;margin-top:10px;justify-content:center">${grads.map(g=>`<span data-sg="${g}" style="width:28px;height:28px;border-radius:50%;background:${g};cursor:pointer;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.25)"></span>`).join('')}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:10px;border-top:1px solid var(--line,#eee)">
            <span style="font-size:13px;font-weight:600">🔒 الخصوصية</span>
            <select id="stPrivSel" style="padding:6px 10px;border-radius:8px;border:1px solid #ccc;font-size:13px"><option value="public">🌍 العامة</option><option value="friends">👥 الأصدقاء فقط</option><option value="private">🔒 أنا فقط</option></select>
          </div>
        </div>
      </div>
    </div>`;
    host.querySelectorAll('[data-sg]').forEach(sp=>sp.onclick=()=>{curGrad=sp.dataset.sg;let c=document.getElementById('stPreviewCard');c.style.backgroundImage='';c.style.background=curGrad});
    document.getElementById('stModeTxt').onclick=()=>{document.getElementById('stTextIn').focus()};
    document.getElementById('stModeMusic').onclick=()=>{let m=prompt('اسم المقطع الصوتي للقصة:');if(m){selectedMusic='🎵 '+m;let tg=document.getElementById('stMusicTag');tg.textContent=selectedMusic;tg.style.display='inline-block'}};
    document.getElementById('stMediaFile').onchange=e=>{let f=e.target.files.item(0);if(!f)return;let u=URL.createObjectURL(f),c=document.getElementById('stPreviewCard');if(f.type.startsWith('image')){c.style.backgroundImage=`url('${u}')`;c.style.backgroundSize='cover';c.style.backgroundPosition='center'}};
    document.getElementById('vyPubStory').onclick=async()=>{
      let txt=document.getElementById('stTextIn').value.trim(),f=document.getElementById('stMediaFile').files.item(0);
      if(!txt&&!f)return alert('اكتب نصاً أو اختر صورة');
      let btn=document.getElementById('vyPubStory');btn.textContent='جاري النشر...';btn.disabled=true;
      let imgUrl=null;
      if(f&&s?.access_token){let pth=s.user.id+'/story_'+Date.now()+'.'+f.name.split('.').pop();let ur=await fetch(U+'/storage/v1/object/media/'+pth,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s.access_token,'Content-Type':f.type},body:f});if(ur.ok)imgUrl=U+'/storage/v1/object/public/media/'+pth}
      await sb('/stories',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({user_id:s?.user?.id,content:(txt+(selectedMusic?' '+selectedMusic:'')).trim(),image_url:imgUrl,media_url:imgUrl})});
      host.innerHTML='';location.reload();
    };
  }
  // === END PART 1 ===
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
      if(f&&s?.access_token){let pth=s.user.id+'/'+Date.now()+'.'+f.name.split('.').pop();let ur=await fetch(U+'/storage/v1/object/media/'+pth,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s.access_token,'Content-Type':f.type},body:f});if(ur.ok){media_url=U+'/storage/v1/object/public/media/'+pth;media_type=f.type.startsWith('video')?'video':'image'}}
      await sb('/posts',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({user_id:s?.user?.id,content:txt+(curFeel||'')+(curLoc||''),image_url:media_type==='image'?media_url:null,video_url:media_type==='video'?media_url:null,media_url,media_type,privacy:prv,bg_style:curBg})});
      host.innerHTML='';location.reload();
    };
  }

  document.addEventListener('click',async e=>{
    let stCard=e.target.closest('.story,[onclick*="addStory"]');
    if(stCard&&(stCard.innerText.includes('أضف قصة')||stCard.innerText.includes('Add story'))){
      e.stopImmediatePropagation();e.preventDefault();openFacebookStoryModal();return;
    }
    let el=e.target.closest('button,span,div');
    if(el&&el.children.length===0&&(el.textContent.includes('اقتراح ذكي')||el.textContent.includes('Smart suggestion'))){
      e.stopImmediatePropagation();e.preventDefault();
      let host=document.getElementById('vyShHost');
      const presets=['💡 كل خطوة صغيرة في مساعدة الآخرين تصنع أثراً كبيراً في مجتمعنا.','🌅 بداية يوم جديد بطاقة إيجابية وطموح لا يتوقف نحو النجاح.','🚀 التقنية جسر يقرّب الناس ويصنع فرصاً جديدة للجميع.'];
      host.innerHTML=`<div class="vy-sh-bg" style="align-items:center" onclick="if(event.target===this)this.remove()">
        <div class="vy-sh" style="border-radius:20px;max-width:460px">
          <div style="display:flex;justify-content:space-between;align-items:center"><b>✨ مساعد المنشورات الذكي</b><button onclick="this.closest('.vy-sh-bg').remove()" style="border:0;background:none;font-size:18px">✕</button></div>
          <div style="display:flex;flex-direction:column;gap:6px;margin:10px 0">${presets.map(p=>`<button class="vy-opt vy-pre" style="font-size:13px;background:var(--input,#f3f4f6);border-radius:9px;padding:8px 10px">${p}</button>`).join('')}</div>
          <div style="display:flex;gap:6px"><input id="vyAiPrompt" placeholder="اطلب من VYBORA AI كتابة منشور..." style="flex:1;padding:9px;border-radius:9px;border:1px solid #ccc"><button id="vyAiAskBtn" style="padding:9px 14px;border:0;border-radius:9px;background:var(--accent,#7557e8);color:#fff">توليد</button></div>
          <textarea id="vyAiResBox" rows="3" style="width:100%;padding:9px;border-radius:9px;border:1px solid #ccc;margin-top:8px"></textarea>
          <button id="vyAiPublishNow" style="width:100%;margin-top:8px;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff;font-weight:700">نشر المنشور الآن</button>
        </div>
      </div>`;
      host.querySelectorAll('.vy-pre').forEach(b=>b.onclick=()=>{document.getElementById('vyAiResBox').value=b.textContent.trim()});
      document.getElementById('vyAiAskBtn').onclick=async()=>{let q=document.getElementById('vyAiPrompt').value.trim();if(!q)return;let box=document.getElementById('vyAiResBox');box.value='جاري الكتابة...';let r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'اكتب منشوراً اجتماعياً جميلاً باللغة العربية حول: '+q})});let d=await r.json();box.value=d.reply||q};
      document.getElementById('vyAiPublishNow').onclick=async()=>{let txt=document.getElementById('vyAiResBox').value.trim(),s=getAuth();if(!txt)return;await sb('/posts',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({user_id:s?.user?.id,content:txt,privacy:'public'})});host.innerHTML='';location.reload()};
    }
    let b=e.target.closest('button'),aiSec=b?.closest('#page-ai,section,main');
    if(aiSec&&aiSec.innerText.includes('VYBORA AI')&&!aiSec.innerText.includes('المحادثات')&&(b.textContent.trim()==='Send'||b.textContent.trim()==='إرسال')){
      let inp=aiSec.querySelector('input,textarea'),box=aiSec.querySelector('#aiMessages,.messages,div[style*="overflow"]');
      if(inp&&box&&inp.value.trim()){
        e.stopImmediatePropagation();box.style.cssText+=';display:flex;flex-direction:column;gap:10px;';
        let q=inp.value.trim();inp.value='';
        box.insertAdjacentHTML('beforeend',`<div dir="auto" style="align-self:flex-start;background:var(--accent,#7557e8);color:#fff;padding:10px 14px;border-radius:16px 16px 4px 16px;max-width:78%;white-space:pre-wrap;line-height:1.7">${q}</div>`);
        let id='ai_'+Date.now();
        box.insertAdjacentHTML('beforeend',`<div id="${id}" dir="auto" style="align-self:flex-end;background:var(--card,#fff);color:var(--text,#111);border:1px solid var(--line,#ddd);padding:10px 14px;border-radius:16px 16px 16px 4px;max-width:82%;white-space:pre-wrap;line-height:1.7">...</div>`);
        let r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:q})});
        let d=await r.json();document.getElementById(id).textContent=d.reply||'أعد المحاولة.';
      }
    }
  },true);
  // === END PART 2 ===
  async function openArchiveModal(tab='chat'){
    let s=getAuth(),host=document.getElementById('vyShHost');if(!host||!s?.user?.id)return;
    let rows=await sb('/vy_archive?user_id=eq.'+s.user.id+'&order=created_at.desc')||[];
    rows=Array.isArray(rows)?rows:[];
    let filtered=rows.filter(r=>r.item_type===tab);
    host.innerHTML=`<div class="vy-sh-bg" style="align-items:center" onclick="if(event.target===this)this.remove()">
      <div class="vy-sh" style="border-radius:20px;max-width:500px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><b>📦 أرشيف VYBORA</b><button onclick="this.closest('.vy-sh-bg').remove()" style="border:0;background:none;font-size:18px">✕</button></div>
        <div style="display:flex;gap:6px;margin-bottom:12px">
          <button onclick="window._vyOpenArc('chat')" style="flex:1;padding:8px;border-radius:9px;border:1px solid #ddd;background:${tab==='chat'?'var(--accent,#7557e8)':'none'};color:${tab==='chat'?'#fff':'inherit'}">💬 المحادثات</button>
          <button onclick="window._vyOpenArc('post')" style="flex:1;padding:8px;border-radius:9px;border:1px solid #ddd;background:${tab==='post'?'var(--accent,#7557e8)':'none'};color:${tab==='post'?'#fff':'inherit'}">📝 المنشورات</button>
          <button onclick="window._vyOpenArc('story')" style="flex:1;padding:8px;border-radius:9px;border:1px solid #ddd;background:${tab==='story'?'var(--accent,#7557e8)':'none'};color:${tab==='story'?'#fff':'inherit'}">⏱️ القصص</button>
        </div>
        <div style="max-height:300px;overflow-y:auto">
          ${filtered.length?filtered.map(it=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:10px;border-bottom:1px solid #eee"><div><b>${it.title||'عنصر'}</b><div style="font-size:11px;color:#888">${new Date(it.created_at).toLocaleString()}</div></div><button data-rest="${it.id}" style="padding:6px 10px;border:0;border-radius:8px;background:var(--accent,#7557e8);color:#fff">↩ استرجاع</button></div>`).join(''):'<p style="text-align:center;color:#888;padding:20px">الأرشيف فارغ.</p>'}
        </div>
      </div>
    </div>`;
    window._vyOpenArc=openArchiveModal;
    host.querySelectorAll('[data-rest]').forEach(btn=>btn.onclick=async()=>{
      let it=rows.find(x=>String(x.id)===btn.dataset.rest);if(!it)return;
      if(it.item_type==='post'&&it.payload){let p=it.payload;delete p.id;await sb('/posts',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(p)})}
      await sb('/vy_archive?id=eq.'+it.id,{method:'DELETE'});location.reload();
    });
  }
  window.openVyArchive=openArchiveModal;

  let dbPosts=[];
  async function syncRealPosts(){
    let rows=await sb('/posts?select=*&order=created_at.desc&limit=100');
    if(!Array.isArray(rows))return;
    dbPosts=rows;
    document.querySelectorAll('article,.post-card,.card').forEach(card=>{
      let txt=(card.innerText||'').replace(/\s+/g,' ').trim();
      let found=dbPosts.find(p=>{let c=(p.content||'').replace(/\s+/g,' ').trim();return c.length>2&&txt.includes(c.slice(0,28))});
      if(found){
        card.dataset.realPostId=String(found.id);
        let hd=card.firstElementChild;
        if(hd&&!hd.dataset.vyLink){hd.dataset.vyLink='1';hd.style.cursor='pointer';hd.onclick=e=>{if(!e.target.closest('.vy-mw'))document.querySelector('[data-page="profile"],[onclick*="profile"]')?.click()}}
      }
    });
  }
  syncRealPosts();setInterval(syncRealPosts,1800);

  document.addEventListener('click',async e=>{
    let btn=e.target.closest('button');if(!btn)return;
    let card=btn.closest('article,.post-card,.card'),pid=card?.dataset?.realPostId;
    if(pid&&(btn.classList.contains('dl')||btn.textContent.trim().includes('حذف المنشور'))){
      e.stopImmediatePropagation();
      let pObj=dbPosts.find(x=>String(x.id)===pid);
      if(pObj)await sb('/vy_archive',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({user_id:getAuth()?.user?.id,item_type:'post',original_id:pid,title:(pObj.content||'منشور').slice(0,45),payload:{user_id:pObj.user_id,content:pObj.content,image_url:pObj.image_url,media_url:pObj.media_url,media_type:pObj.media_type,privacy:pObj.privacy}})});
      await sb('/likes?post_id=eq.'+pid,{method:'DELETE'});
      await sb('/comments?post_id=eq.'+pid,{method:'DELETE'});
      await sb('/posts?id=eq.'+pid,{method:'DELETE'});
      if(card)card.remove();
    }
  },true);

  async function enhanceProfilePage(){
    let s=getAuth();if(!s?.user?.id)return;
    let profRows=await sb('/profiles?id=eq.'+s.user.id+'&select=*');
    let prof=(Array.isArray(profRows)&&profRows.at(0))||{};
    let myName=(prof.full_name||((prof.first_name||'')+' '+(prof.last_name||''))).trim()||'مبارك عدلان';
    let profPage=document.querySelector('#page-profile.active')||(document.querySelector('main')?.innerText.includes('تعديل الملف')&&document.querySelector('main'));
    if(!profPage)return;

    let cover=profPage.querySelector('.profilecover,[class*="cover"]')||profPage.querySelector('div[style*="height"]');
    if(cover&&prof.cover_url){cover.style.backgroundImage=`url('${prof.cover_url}')`;cover.style.backgroundSize='cover';cover.style.backgroundPosition='center';}
    if(cover&&!cover.querySelector('#vyCamCover')){
      cover.style.position='relative';
      let cLbl=document.createElement('label');cLbl.id='vyCamCover';
      cLbl.style.cssText='position:absolute;bottom:10px;left:10px;background:rgba(0,0,0,.72);color:#fff;padding:6px 11px;border-radius:9px;font-size:12px;cursor:pointer;display:flex;align-items:center;gap:6px;z-index:20';
      cLbl.innerHTML=`${svgIcon(IC.cam)}<span>تعديل صورة الغلاف</span><input type="file" accept="image/*" hidden>`;
      cLbl.querySelector('input').onchange=e=>uploadProfMedia(e.target.files.item(0),'cover_url',`قام ${myName} بتحديث صورة الغلاف الخاصة به.`);
      cover.appendChild(cLbl);
    }

    let avEl=profPage.querySelector('#profileAvatar,.avatar');
    if(avEl&&!avEl.querySelector('#vyAvCamBtn')){
      avEl.style.position='relative';avEl.style.overflow='visible';
      let aLbl=document.createElement('label');aLbl.id='vyAvCamBtn';
      aLbl.style.cssText='position:absolute;bottom:-4px;left:-4px;background:var(--card,#fff);border:1px solid #ccc;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.25);z-index:30';
      aLbl.innerHTML=`${svgIcon(IC.cam)}<input type="file" accept="image/*" hidden>`;
      aLbl.querySelector('input').onchange=e=>uploadProfMedia(e.target.files.item(0),'avatar_url',`قام ${myName} بتحديث صورته الشخصية.`);
      avEl.appendChild(aLbl);
    }

    async function uploadProfMedia(file,col,title){
      if(!file)return;
      let pth=s.user.id+'/'+col+'_'+Date.now()+'.'+file.name.split('.').pop();
      let ur=await fetch(U+'/storage/v1/object/media/'+pth,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+s.access_token,'Content-Type':file.type},body:file});
      if(ur.ok){let pub=U+'/storage/v1/object/public/media/'+pth;await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({[col]:pub})});await sb('/posts',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({user_id:s.user.id,content:title,image_url:pub,media_url:pub,media_type:'image',privacy:'public'})});location.reload()}
    }
  }
  // === END PART 3 ===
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
    const sw=(id,chk)=>`<label class="vy-sw"><input type="checkbox" id="${id}" ${chk?'checked':''}><span class="vy-sl"></span></label>`;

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
        <div style="margin-top:12px;display:flex;flex-direction:column;gap:12px">
          <div style="display:flex;justify-content:space-between;align-items:center"><span>🛡️ قفل الملف الشخصي</span>${sw('stLockProf',locked)}</div>
          <div style="display:flex;justify-content:space-between;align-items:center"><span>🟢 إظهار حالة النشاط (متصل الآن)</span>${sw('stOnline',true)}</div>
          <div style="display:flex;justify-content:space-between;align-items:center"><span>🔔 إشعارات التفاعلات والتعليقات</span>${sw('stNotif',true)}</div>
        </div>
      </details>
      <details style="background:var(--card,#fff);border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px">
        <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:10px">${svgIcon(IC.lock)}<span>الإعدادات الخاصة</span></summary>
        <div style="margin-top:12px;display:flex;flex-direction:column;gap:12px">
          <details style="background:var(--input,#f9fafb);border-radius:12px;padding:12px">
            <summary style="font-weight:700;cursor:pointer;display:flex;align-items:center;gap:8px">${svgIcon(IC.user)}<span>التفاصيل الشخصية</span></summary>
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px">
              <div style="display:flex;gap:6px"><input id="vyFnIn" value="${prof.first_name||''}" placeholder="الاسم الأول" style="flex:1;padding:8px;border-radius:8px;border:1px solid #ccc"><input id="vyLnIn" value="${prof.last_name||''}" placeholder="اسم العائلة" style="flex:1;padding:8px;border-radius:8px;border:1px solid #ccc"></div>
              <button id="vySaveName" style="padding:8px;border:0;border-radius:8px;background:var(--accent,#7557e8);color:#fff;cursor:pointer">حفظ الاسم (مرة كل 30 يوماً)</button>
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
        </div>
      </details>
    `;
    target.prepend(box);
    document.getElementById('vyTopBackArrow').onclick=()=>{box.remove();document.querySelector('[data-page="home"],[onclick*="home"]')?.click()};
    document.getElementById('stLockProf').onchange=e=>localStorage.setItem('vy_prof_locked',e.target.checked?'1':'0');
    document.getElementById('vySaveName').onclick=async()=>{let fn=document.getElementById('vyFnIn').value.trim(),ln=document.getElementById('vyLnIn').value.trim(),full=(fn+' '+ln).trim();if(fn){await sb('/profiles?id=eq.'+s.user.id,{method:'PATCH',body:JSON.stringify({first_name:fn,last_name:ln,full_name:full,username:full,name_updated_at:new Date().toISOString()})});location.reload()}};
    document.getElementById('vySavePw').onclick=async()=>{let oldP=document.getElementById('vyOldPw').value,p1=document.getElementById('vyNewPw1').value,p2=document.getElementById('vyNewPw2').value;if(!oldP||p1.length<8||p1!==p2)return alert('تأكد من كلمة السر');let chk=await fetch(U+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({email:s?.user?.email,password:oldP})});if(!chk.ok)return alert('❌ كلمة السر الحالية خطأ');let r=await fetch(U+'/auth/v1/user',{method:'PUT',headers:{apikey:K,Authorization:'Bearer '+s?.access_token,'Content-Type':'application/json'},body:JSON.stringify({password:p1})});if(r.ok)alert('✅ تم التحديث')};
  }

  const fullAr={"Welcome to VYBORA":"الرئيسية","Friends":"الأصدقاء","Reels":"ريلز","Messenger":"المحادثات","Notifications":"الإشعارات","Profile":"ملفي الشخصي","Settings":"الإعدادات","Your profile":"ملفك الشخصي","Customize appearance":"تخصيص المظهر","Discover people on VYBORA":"اكتشف أصدقاء على VYBORA","Suggestions":"اقتراحات","Connect. Create. Discover.":"تواصل. أبدع. اكتشف.","Like":"أعجبني","Comment":"تعليق","Share":"مشاركة","Send":"إرسال","Refresh":"تحديث","Publish":"نشر","Edit profile":"تعديل الملف","Log out":"تسجيل الخروج"};

  function mainLoop(){
    syncSettingsUI();
    enhanceProfilePage();

    let nav=document.getElementById('sidenav')||document.querySelector('aside');
    if(nav&&!document.getElementById('vyNavArc')){
      let b=document.createElement('button');b.id='vyNavArc';b.className='navitem';
      b.style.cssText='width:100%;padding:10px 12px;border-radius:10px;border:0;background:transparent;color:var(--text,#111);cursor:pointer;font-size:15px;display:flex;align-items:center;gap:10px;margin-top:4px';
      b.innerHTML=`${svgIcon(IC.box)}<span>الأرشيف</span>`;
      b.onclick=()=>openArchiveModal('chat');
      nav.appendChild(b);
    }

    document.querySelectorAll('textarea,input').forEach(el=>{
      if(el.placeholder?.includes('Image URL'))el.style.display='none';
      if((el.placeholder?.includes('بماذا تفكر')||el.placeholder?.includes('mind'))&&!el.dataset.vyComp){
        el.dataset.vyComp='1';el.readOnly=true;el.style.cursor='pointer';el.onclick=openVyComposer;
      }
    });

    let myName=document.querySelector('#profileName,aside b')?.textContent.trim()||'مبارك عدلان';
    document.querySelectorAll('div,p,span,b').forEach(el=>{
      if(el.children.length===0){
        let t=el.textContent.trim();
        if(t==='You'||t==='You 4')el.textContent=myName;
        if(t.includes('تعليق صوتي:')&&t.includes('http')){
          let m=t.match(/https?:\/\/[^\s]+/);
          if(m)el.innerHTML=`<div style="margin-top:4px"><small>🎤 تعليق صوتي</small><br><audio controls src="${m.at(0)}" style="max-width:100%;height:34px;margin-top:4px"></audio></div>`;
        }
      }
    });

    document.querySelectorAll('.comment,[class*="comment"]').forEach(el=>{
      if(el.textContent.includes('No comments'))el.querySelectorAll('button').forEach(b=>{if(b.textContent.trim()==='•••')b.remove()});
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
