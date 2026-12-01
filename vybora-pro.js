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
    let t=await r.text();return t?JSON.parse(t):null;
  }

  // 1. ضبط محادثة VYBORA AI (أنت في جهة والذكاء الاصطناعي في الجهة المقابلة)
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
  // 2. حل مشكلة 409 في تفاعل التعليقات + إظهار المتفاعلين وتفاعل كل شخص
  document.addEventListener('click',async e=>{
    let rb=e.target.closest('.vcr');
    if(!rb)return;
    e.stopImmediatePropagation();
    let k=rb.dataset.k,s=getAuth();
    let host=document.getElementById('vyShHost');
    let cm=window._vyActiveCom,cid=window._vyActiveCid;
    if(host)host.innerHTML='';
    if(cm&&cid&&s?.user?.id){
      await sb('/comment_likes?comment_id=eq.'+cid+'&user_id=eq.'+s.user.id,{method:'DELETE'});
      await sb('/comment_likes',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({comment_id:String(cid),user_id:s.user.id,reaction:k})});
      let rows=await sb('/comment_likes?comment_id=eq.'+cid+'&select=reaction,user_id,profiles(first_name,last_name,full_name)')||[];
      let box=cm.querySelector('.vy-crx');
      if(!box){box=document.createElement('div');box.className='vy-crx';cm.appendChild(box)}
      let cnt={};rows.forEach(r=>{cnt[r.reaction]=(cnt[r.reaction]||0)+1});
      box.style.cursor='pointer';
      box.innerHTML=Object.entries(cnt).map(([rk,n])=>`<span>${EM[rk]||'👍'} ${n}</span>`).join(' ');
      box.onclick=()=>{
        let list=rows.map(r=>{let nm=r.profiles?.full_name||r.profiles?.first_name||'عضو VYBORA';return `<div class="vy-opt"><b>${nm}</b><span>${EM[r.reaction]||'👍'} ${RX_AR[r.reaction]||''}</span></div>`}).join('');
        host.innerHTML=`<div class="vy-sh-bg" onclick="if(event.target===this)this.remove()"><div class="vy-sh"><h3>المتفاعلون مع التعليق (${rows.length})</h3>${list}<button onclick="this.closest('.vy-sh-bg').remove()" style="width:100%;margin-top:10px;padding:10px;border:0;border-radius:10px;background:var(--accent,#7557e8);color:#fff">إغلاق</button></div></div>`;
      };
    }
  },true);

  document.addEventListener('click',e=>{
    let btn=e.target.closest('button');
    if(btn&&btn.textContent.trim()==='•••'){
      window._vyActiveCom=btn.parentElement;
      window._vyActiveCid=btn.parentElement?.dataset?.commentId||btn.parentElement?.id?.replace(/\D+/g,'')||('c_'+Math.abs(btn.parentElement.textContent.split('').reduce((a,b)=>a+b.charCodeAt(0),0)));
    }
  },true);

  // 3. الترجمة الشاملة لكل الكلمات الإنجليزية المتبقية + إظهار زر الرجوع فقط خارج الرئيسية
  const fullAr={
    "Welcome to VYBORA":"الرئيسية","Friends":"الأصدقاء","Reels":"ريلز","Messenger":"المحادثات",
    "Notifications":"الإشعارات","Profile":"ملفي الشخصي","Settings":"الإعدادات","Your profile":"ملفك الشخصي",
    "Customize appearance":"تخصيص المظهر","Discover people on VYBORA":"اكتشف أصدقاء على VYBORA",
    "Suggestions":"اقتراحات","Connect. Create. Discover.":"تواصل. أبدع. اكتشف.","Like":"أعجبني","Comment":"تعليق","Share":"مشاركة",
    "No conversations yet.":"لا توجد محادثات بعد.","No notifications yet.":"لا توجد إشعارات بعد.","Posts":"المنشورات","About":"حول",
    "Send":"إرسال","Refresh":"تحديث","Publish":"نشر","Edit profile":"تعديل الملف","Log out":"تسجيل الخروج"
  };

  function smartLoop(){
    // إخفاء زر الرجوع في الصفحة الرئيسية وإظهاره في الصفحات الفرعية فقط
    let backBtn=document.getElementById('vyBack');
    if(backBtn){
      let isHome=document.querySelector('#page-home.active')||document.querySelector('.composer');
      backBtn.style.display=isHome?'none':'inline-flex';
    }

    // ترجمة كل النصوص المتبقية
    let lang=localStorage.getItem('vybora_lang')||document.documentElement.lang||'ar';
    if(lang==='ar'){
      document.documentElement.dir='rtl';
      document.querySelectorAll('button,a,span,h1,h2,h3,p,div,label').forEach(el=>{
        if(el.children.length===0){
          let t=el.textContent.trim().replace(/^\./,'');
          if(fullAr[t])el.textContent=fullAr[t];
          if(t.startsWith('comments '))el.textContent=t.replace('comments','التعليقات');
          if(t.startsWith('Posts '))el.textContent=t.replace('Posts','المنشورات');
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
  setTimeout(smartLoop,200);
})();
