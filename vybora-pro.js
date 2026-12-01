(function(){
  const U='https://'+'wruceyzbwfntqzguskgb'+'.supabase.co';
  const K='sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';
  const EM={like:'👍',love:'❤️',haha:'😂',wow:'😮',sad:'😢',angry:'😡'};

  function getS(){try{return JSON.parse(localStorage.getItem('vybora_session')||'null')}catch(e){return null}}

  // 1. تجديد الجلسة تلقائياً لمنع JWT expired وحفظ كل شيء دائماً
  async function refreshSession(){
    let s=getS();if(!s?.refresh_token)return;
    try{
      let r=await fetch(U+'/auth/v1/token?grant_type=refresh_token',{
        method:'POST',headers:{apikey:K,'Content-Type':'application/json'},
        body:JSON.stringify({refresh_token:s.refresh_token})
      });
      if(r.ok){let d=await r.json();localStorage.setItem('vybora_session',JSON.stringify(d));}
    }catch(e){}
  }
  refreshSession();
  setInterval(refreshSession, 15*60*1000);

  async function sb(path,opts={}){
    let s=getS();
    let h=Object.assign({apikey:K,'Content-Type':'application/json'},opts.headers||{});
    if(s?.access_token)h.Authorization='Bearer '+s.access_token;
    let r=await fetch(U+'/rest/v1'+path,Object.assign({},opts,{headers:h}));
    let t=await r.text();return t?JSON.parse(t):null;
  }

  // 2. ربط VYBORA AI بالخادم الحقيقي /api/ai (يرد بالعربية وبكل اللغات)
  document.addEventListener('click',async e=>{
    let b=e.target.closest('button');if(!b)return;
    let aiSec=b.closest('#page-ai,section,main');
    if(aiSec&&aiSec.innerText.includes('VYBORA AI')&&(b.textContent.trim()==='Send'||b.textContent.trim()==='إرسال')){
      let inp=aiSec.querySelector('input,textarea');
      let box=aiSec.querySelector('#aiMessages,.messages,div[style*="overflow"]');
      if(inp&&box&&inp.value.trim()){
        e.stopImmediatePropagation();
        let q=inp.value.trim();inp.value='';
        box.insertAdjacentHTML('beforeend',`<div class="msg mine" dir="auto">${q}</div>`);
        let id='ai_'+Date.now();
        box.insertAdjacentHTML('beforeend',`<div class="msg" id="${id}" dir="auto">جاري التفكير...</div>`);
        box.scrollTop=box.scrollHeight;
        try{
          let r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:q})});
          let d=await r.json();
          document.getElementById(id).textContent=d.reply||'أعد المحاولة.';
        }catch(err){document.getElementById(id).textContent='خطأ في الاتصال بالخادم.'}
        box.scrollTop=box.scrollHeight;
      }
    }
  },true);

  // 3. الترجمة الشاملة لكل نصوص الواجهة المتبقية
  const extraAr={
    "Welcome to VYBORA":"الرئيسية","Friends":"الأصدقاء","Reels":"ريلز","Messenger":"المحادثات",
    "Notifications":"الإشعارات","Profile":"ملفي الشخصي","Settings":"الإعدادات","Your profile":"ملفك الشخصي",
    "Customize appearance":"تخصيص المظهر","Discover people on VYBORA":"اكتشف أصدقاء على VYBORA",
    "Suggestions":"اقتراحات","Connect. Create. Discover.":"تواصل. أبدع. اكتشف.","Like":"أعجبني","Comment":"تعليق","Share":"مشاركة"
  };

  function fixUI(){
    let lang=localStorage.getItem('vybora_lang')||document.documentElement.lang||'ar';
    if(lang==='ar'){
      document.documentElement.dir='rtl';
      document.querySelectorAll('button,a,span,h1,h2,h3,p,div,label').forEach(el=>{
        if(el.children.length===0){let t=el.textContent.trim();if(extraAr[t])el.textContent=extraAr[t];}
      });
      document.querySelectorAll('input[placeholder],textarea[placeholder]').forEach(i=>{
        if(i.placeholder.includes('mind'))i.placeholder='بماذا تفكر الآن؟';
        if(i.placeholder.includes('Search'))i.placeholder='ابحث في VYBORA...';
        if(i.placeholder.includes('comment'))i.placeholder='اكتب تعليقاً...';
        if(i.placeholder.includes('Ask VYBORA'))i.placeholder='اسأل VYBORA AI أي شيء...';
        if(i.placeholder.includes('Image URL'))i.placeholder='رابط صورة (اختياري)';
      });
    }

    // تصحيح رموز التفاعلات تحت التعليقات
    document.querySelectorAll('.vy-crx span').forEach(sp=>{
      Object.entries(EM).forEach(([k,em])=>{if(sp.textContent.includes(k))sp.textContent=sp.textContent.replace(k,em)});
    });
  }

  setInterval(fixUI,1000);
  setTimeout(fixUI,300);
})();
