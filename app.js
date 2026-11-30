/* VYBORA frontend. Uses the Supabase publishable key only; privileged keys stay server-side. */
(() => {
  'use strict';
  const cfg = window.VYBORA_CONFIG || {};
  if (!window.supabase?.createClient) {
    document.body.innerHTML = '<p style="padding:30px;font-family:Arial">تعذر تحميل مكتبة Supabase. تحقق من اتصال الإنترنت ثم أعد تحميل الصفحة.</p>';
    return;
  }
  const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const $ = (id) => document.getElementById(id);
  const state = { user:null, profile:null, page:'home', posts:[], profiles:[], pendingEmail:null, activeConversation:null, aiConversation:null, storyList:[] };
  const MEDIA_BUCKET = 'vybora-media';
  let toastTimer;
  const esc = (s='') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const showToast = (message) => { const el=$('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),3800); };
  const fallbackName = () => state.profile?.full_name || state.user?.email || 'عضو VYBORA';
  const avatar = (name,url,size='') => url ? `<img class="avatar ${size}" src="${esc(url)}" alt="">` : `<span class="avatar ${size}">${esc((name||'?').trim().charAt(0).toUpperCase())}</span>`;
  const fileExt = (file) => (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g,'') || 'bin';
  const getPublicUrl = (path) => db.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
  async function uploadMedia(file, folder='posts') {
    if (!file) return null;
    const max = file.type.startsWith('video/') ? 120*1024*1024 : file.type.startsWith('audio/') ? 35*1024*1024 : 18*1024*1024;
    if (file.size > max) throw new Error('حجم الملف أكبر من الحد المسموح لهذه النسخة.');
    const path = `${state.user.id}/${folder}/${Date.now()}-${crypto.randomUUID()}.${fileExt(file)}`;
    const {error} = await db.storage.from(MEDIA_BUCKET).upload(path,file,{upsert:false,cacheControl:'3600',contentType:file.type || 'application/octet-stream'});
    if(error) throw error;
    return getPublicUrl(path);
  }
  function setAuthMode(mode) {
    $('loginForm').classList.toggle('hidden',mode!=='login');
    $('signupForm').classList.toggle('hidden',mode!=='signup');
    $('verifyForm').classList.toggle('hidden',mode!=='verify');
    $('authTitle').textContent = mode==='signup' ? 'إنشاء حساب جديد' : mode==='verify' ? 'تأكيد البريد الإلكتروني' : 'مرحباً بعودتك';
    $('authSubtitle').textContent = mode==='signup' ? 'أنشئ حسابك في VYBORA.' : mode==='verify' ? 'أكمل تأكيد حسابك للمتابعة.' : 'سجّل الدخول لمتابعة مجتمع VYBORA.';
  }
  async function signIn(event) {
    event.preventDefault();
    const email=$('loginEmail').value.trim(), password=$('loginPassword').value;
    const {error}=await db.auth.signInWithPassword({email,password});
    if(error) return showToast('تعذر تسجيل الدخول: '+error.message);
    await boot();
  }
  async function signUp(event) {
    event.preventDefault();
    const first=$('firstName').value.trim(), last=$('lastName').value.trim();
    const email=$('signupEmail').value.trim(), password=$('signupPassword').value;
    const birth=$('birthDate').value;
    if(!first || !last || !birth) return showToast('أكمل بيانات الحساب.');
    if(password.length<8) return showToast('كلمة السر يجب أن تكون 8 أحرف على الأقل.');
    const {error}=await db.auth.signUp({email,password,options:{data:{full_name:`${first} ${last}`,birth_date:birth}}});
    if(error) return showToast('تعذر إنشاء الحساب: '+error.message);
    state.pendingEmail=email;
    setAuthMode('verify');
    showToast('تم إرسال رمز أو رابط التأكيد إلى بريدك الإلكتروني.');
  }
  async function verifyEmail(event) {
    event.preventDefault();
    const email=state.pendingEmail || $('signupEmail').value.trim();
    const token=$('verifyCode').value.trim();
    const {error}=await db.auth.verifyOtp({email,token,type:'signup'});
    if(error) return showToast('تعذر تأكيد الرمز: '+error.message);
    await boot();
  }
  async function resendCode() {
    const email=state.pendingEmail || $('signupEmail').value.trim();
    if(!email) return showToast('أدخل البريد الإلكتروني أولاً.');
    const {error}=await db.auth.resend({type:'signup',email});
    showToast(error ? 'تعذرت إعادة الإرسال: '+error.message : 'أُعيد إرسال رسالة التأكيد.');
  }
  async function forgotPassword() {
    const email=$('loginEmail').value.trim();
    if(!email) return showToast('اكتب بريدك الإلكتروني في خانة تسجيل الدخول أولاً.');
    const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
    showToast(error ? 'تعذر إرسال رابط الاستعادة: '+error.message : 'أرسلنا رابط استعادة كلمة السر إلى بريدك.');
  }
  async function boot() {
    const {data:{session}}=await db.auth.getSession();
    if(!session) { $('authView').classList.remove('hidden'); $('appView').classList.add('hidden'); return; }
    state.user=session.user;
    $('authView').classList.add('hidden'); $('appView').classList.remove('hidden');
    await loadMyProfile();
    renderIdentity();
    await navigate('home');
    await refreshNotificationDot();
  }
  async function loadMyProfile() {
    const {data,error}=await db.from('profiles').select('*').eq('id',state.user.id).maybeSingle();
    if(error) { showToast('تعذر تحميل الملف الشخصي: '+error.message); state.profile={id:state.user.id,full_name:state.user.user_metadata?.full_name || state.user.email}; return; }
    state.profile=data;
    if(!data) {
      const {data:created,error:createError}=await db.from('profiles').insert({id:state.user.id,full_name:state.user.user_metadata?.full_name || state.user.email,bio:''}).select().single();
      if(createError) showToast('الحساب موجود لكن إنشاء الملف الشخصي تعذر: '+createError.message);
      else state.profile=created;
    }
  }
  function renderIdentity() {
    const name=fallbackName();
    $('sideName').textContent=name; $('topName').textContent=name;
    $('sideAvatar').replaceWith(Object.assign(document.createElement('span'),{id:'sideAvatar',className:'avatar',innerHTML:esc(name.charAt(0).toUpperCase())}));
    $('topAvatar').textContent=name.charAt(0).toUpperCase();
    if(state.profile?.avatar_url) { $('sideAvatar').outerHTML=avatar(name,state.profile.avatar_url).replace('class="avatar"','id="sideAvatar" class="avatar"'); $('topAvatar').outerHTML=avatar(name,state.profile.avatar_url,'mini').replace('class="avatar mini"','id="topAvatar" class="avatar mini"'); }
  }
  async function navigate(page) {
    state.page=page;
    const views={home:renderHome,profile:renderProfile,friends:renderFriends,messenger:renderMessenger,reels:renderReels,music:renderMusic,groups:renderGroups,pages:renderPages,ai:renderAI,notifications:renderNotifications,settings:renderSettings};
    const fn=views[page] || renderHome;
    try { await fn(); } catch(e) { console.error(e); $('mainContent').innerHTML=`<section class="card"><h2>تعذر فتح القسم</h2><p class="muted">${esc(e.message)}</p></section>`; }
  }
  function section(title,subtitle='') { return `<section class="card"><h2 class="section-title">${esc(title)}</h2>${subtitle?`<p class="muted">${esc(subtitle)}</p>`:''}</section>`; }
  async function renderHome() {
    $('mainContent').innerHTML=`<section class="card"><h2 class="section-title">القصص</h2><div id="storiesStrip" class="stories-strip"><button class="story-tile add" data-action="new-story">＋<span>إضافة قصة</span></button></div></section>
      <section class="card composer"><div class="composer-head">${avatar(fallbackName(),state.profile?.avatar_url)}<strong>${esc(fallbackName())}، بماذا تفكر؟</strong></div><textarea id="postText" placeholder="شارك فكرة أو لحظة مع مجتمع VYBORA..."></textarea><div class="composer-tools"><label class="file-label">▧ صورة/فيديو <input id="postFile" type="file" accept="image/*,video/*"></label><label class="file-label">♫ موسيقى <input id="postMusicFile" type="file" accept="audio/*"></label><button class="btn primary" data-action="publish-post">نشر</button></div><small class="muted">ارفع فقط الملفات التي تملك حق استخدامها.</small></section><div id="feedList"><section class="card empty">جاري تحميل المنشورات...</section></div>`;
    await Promise.all([loadStories(),loadFeed()]);
  }
  async function loadFeed() {
    const {data,error}=await db.from('posts').select('*').order('created_at',{ascending:false}).limit(50);
    if(error) { $('feedList').innerHTML=`<section class="card empty">تعذر تحميل المنشورات: ${esc(error.message)}</section>`; return; }
    state.posts=data||[];
    const ids=[...new Set(state.posts.map(p=>p.user_id).filter(Boolean))];
    if(ids.length) { const {data:people}=await db.from('profiles').select('id,full_name,avatar_url').in('id',ids); state.profiles=people||[]; }
    $('feedList').innerHTML=state.posts.length?state.posts.map(postCard).join(''):`<section class="card empty">لا توجد منشورات بعد. كن أول من ينشر في VYBORA.</section>`;
  }
  function personFor(id) { return state.profiles.find(x=>x.id===id) || (id===state.user.id?state.profile:{full_name:'عضو VYBORA'}); }
  function postCard(p) {
    const owner=personFor(p.user_id); const media=p.image_url || p.media_url || '';
    const isVideo=/\.(mp4|webm|mov)(\?|$)/i.test(media);
    return `<article class="card post-card" id="post-${esc(p.id)}"><div class="post-head">${avatar(owner?.full_name,owner?.avatar_url)}<div class="post-meta"><strong>${esc(owner?.full_name||'عضو')}</strong><small>${p.created_at?new Date(p.created_at).toLocaleString('ar'):'الآن'}</small></div><span class="badge">منشور</span></div><div class="post-text">${esc(p.content||'')}</div>${media?(isVideo?`<video class="post-media" controls playsinline src="${esc(media)}"></video>`:`<img class="post-media" src="${esc(media)}" loading="lazy" alt="مرفق المنشور">`):''}<div class="post-actions"><button data-action="like" data-id="${esc(p.id)}">♡ إعجاب</button><button data-action="toggle-comments" data-id="${esc(p.id)}">تعليق</button><button data-action="share-post" data-id="${esc(p.id)}">مشاركة</button><button data-action="save-post" data-id="${esc(p.id)}">حفظ</button></div><div id="comments-${esc(p.id)}" class="hidden"></div></article>`;
  }
  async function publishPost() {
    const content=$('postText')?.value.trim()||''; const file=$('postFile')?.files?.[0]; const music=$('postMusicFile')?.files?.[0];
    if(!content && !file && !music) return showToast('اكتب منشوراً أو اختر ملفاً.');
    try {
      let mediaUrl=null, musicUrl=null;
      if(file) mediaUrl=await uploadMedia(file,file.type.startsWith('video/')?'videos':'posts');
      if(music) musicUrl=await uploadMedia(music,'music');
      const payload={user_id:state.user.id,content,image_url:mediaUrl};
      const {error}=await db.from('posts').insert(payload);
      if(error) throw error;
      if(musicUrl) showToast('نُشر المنشور. تم رفع الصوت أيضاً، ويمكن إضافته إلى مكتبة الموسيقى من قسم الموسيقى.');
      await loadFeed(); $('postText').value=''; $('postFile').value=''; $('postMusicFile').value=''; showToast('تم نشر المنشور.');
    } catch(e) { showToast('تعذر النشر: '+e.message); }
  }
  async function likePost(id) {
    const {data:existingRows,error:readError}=await db.from('likes').select('post_id').eq('post_id',id).eq('user_id',state.user.id).limit(1);
    if(readError) return showToast(readError.message);
    const existing=existingRows?.length>0;
    const result=existing ? await db.from('likes').delete().eq('post_id',id).eq('user_id',state.user.id) : await db.from('likes').insert({post_id:id,user_id:state.user.id,reaction:'like'});
    if(result.error) return showToast('تعذر تسجيل الإعجاب: '+result.error.message);
    showToast(existing?'أزلت إعجابك.':'أعجبك المنشور.');
  }
  async function toggleComments(id) {
    const target=$(`comments-${id}`); if(!target) return;
    target.classList.toggle('hidden');
    if(target.dataset.loaded==='1') return;
    const {data,error}=await db.from('comments').select('*').eq('post_id',id).order('created_at');
    if(error) { target.innerHTML=`<p class="muted">تعذر تحميل التعليقات: ${esc(error.message)}</p>`; return; }
    target.innerHTML=(data||[]).map(c=>`<div class="comment-line">${esc(c.content||'')}</div>`).join('')+`<form class="inline-form" data-form="comment" data-id="${esc(id)}"><input name="content" required placeholder="اكتب تعليقاً..."><button class="btn primary">إرسال</button></form>`;
    target.dataset.loaded='1';
  }
  async function addComment(event,id) {
    event.preventDefault(); const content=new FormData(event.currentTarget).get('content')?.toString().trim(); if(!content)return;
    const {error}=await db.from('comments').insert({post_id:id,user_id:state.user.id,content});
    if(error) return showToast('تعذر إرسال التعليق: '+error.message);
    const target=$(`comments-${id}`); target.dataset.loaded='0'; target.classList.remove('hidden');
    const refreshed=await db.from('comments').select('*').eq('post_id',id).order('created_at');
    target.innerHTML=(refreshed.data||[]).map(c=>`<div class="comment-line">${esc(c.content||'')}</div>`).join('')+`<form class="inline-form" data-form="comment" data-id="${esc(id)}"><input name="content" required placeholder="اكتب تعليقاً..."><button class="btn primary">إرسال</button></form>`; target.dataset.loaded='1'; showToast('تم إرسال التعليق.');
  }
  async function sharePost(id) {
    const url=`${location.origin}${location.pathname}#post-${id}`;
    try { await navigator.clipboard.writeText(url); showToast('تم نسخ رابط المنشور.'); } catch { showToast(url); }
  }
  async function savePost(id) {
    const {error}=await db.from('saved_posts').upsert({user_id:state.user.id,post_id:id},{onConflict:'user_id,post_id'});
    showToast(error?'تعذر حفظ المنشور: '+error.message:'حُفظ المنشور في محفوظاتك.');
  }
  async function loadStories() {
    const {data,error}=await db.from('stories').select('*').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(50);
    if(error) { showToast('تعذر تحميل القصص: '+error.message); return; }
    state.storyList=data||[];
    const users=[...new Set(state.storyList.map(s=>s.user_id))];
    let people=[]; if(users.length){const r=await db.from('profiles').select('id,full_name,avatar_url').in('id',users);people=r.data||[];}
    const strip=$('storiesStrip'); if(!strip) return;
    strip.innerHTML=`<button class="story-tile add" data-action="new-story">＋<span>إضافة قصة</span></button>`+state.storyList.map(s=>{
      const u=people.find(p=>p.id===s.user_id); const bg=s.media_type==='image'&&s.media_url?`style="background-image:linear-gradient(#0002,#0007),url('${esc(s.media_url)}')"`:'';
      return `<button class="story-tile" ${bg} data-action="view-story" data-id="${esc(s.id)}"><span>${avatar(u?.full_name,u?.avatar_url,'story-avatar')}</span><strong>${esc(u?.full_name||'عضو')}<br>${esc(s.text_content||'قصة جديدة').slice(0,36)}</strong></button>`;
    }).join('');
  }
  async function newStory() {
    const content=prompt('اكتب نص القصة (يمكن تركه فارغاً إذا اخترت صورة أو فيديو):')||'';
    const mediaInput=document.createElement('input'); mediaInput.type='file'; mediaInput.accept='image/*,video/*';
    const musicInput=document.createElement('input'); musicInput.type='file'; musicInput.accept='audio/*';
    const saveStory=async(mediaFile,musicFile)=>{
      try {
        if(!mediaFile&&!musicFile&&!content.trim()) return showToast('اكتب نصاً أو اختر صورة/فيديو.');
        const mediaUrl=mediaFile?await uploadMedia(mediaFile,'stories'):null;
        const musicUrl=musicFile?await uploadMedia(musicFile,'music'):null;
        const type=mediaFile?(mediaFile.type.startsWith('video/')?'video':'image'):'text';
        const {error}=await db.from('stories').insert({user_id:state.user.id,media_type:type,text_content:content.trim()||null,media_url:mediaUrl,music_url:musicUrl,expires_at:new Date(Date.now()+24*60*60*1000).toISOString()});
        if(error) throw error; await loadStories(); showToast('نُشرت قصتك مع الوسائط المختارة.');
      } catch(e){showToast('تعذر نشر القصة: '+e.message);}
    };
    mediaInput.onchange=async()=>{
      const mediaFile=mediaInput.files?.[0]||null;
      let musicFile=null;
      if(confirm('هل تريد إضافة موسيقى خلفية للقصة؟ اضغط موافق لاختيار ملف صوتي تملكه.')) {
        musicInput.onchange=()=>saveStory(mediaFile,musicInput.files?.[0]||null);
        musicInput.click();
      } else await saveStory(mediaFile,null);
    };
    if(content.trim()) {
      if(confirm('هل تريد إرفاق صورة أو فيديو بالقصة؟')) mediaInput.click();
      else {
        let musicFile=null;
        if(confirm('هل تريد إضافة موسيقى خلفية؟ اضغط موافق لاختيار ملف صوتي تملكه.')) {
          musicInput.onchange=()=>saveStory(null,musicInput.files?.[0]||null);
          musicInput.click();
        } else await saveStory(null,null);
      }
    } else mediaInput.click();
  }
  async function viewStory(id) {
    const story=state.storyList.find(s=>s.id===id); if(!story)return;
    const {data:user}=await db.from('profiles').select('full_name').eq('id',story.user_id).maybeSingle();
    let media=''; if(story.media_url){if(story.media_type==='video') media=`<video controls autoplay playsinline src="${esc(story.media_url)}"></video>`;else if(story.media_type==='audio')media=`<audio controls autoplay src="${esc(story.media_url)}"></audio>`;else media=`<img src="${esc(story.media_url)}" alt="القصة">`;} if(story.music_url) media+=`<audio controls autoplay class="audio-player" src="${esc(story.music_url)}"></audio>`;
    $('storyViewer').innerHTML=`<h3>${esc(user?.full_name||'عضو VYBORA')}</h3>${media}<p>${esc(story.text_content||'')}</p>`;
    $('storyDialog').showModal();
    if(story.user_id!==state.user.id) { const seen=await db.from('story_views').select('story_id').eq('story_id',id).eq('viewer_id',state.user.id).limit(1); if(!seen.error && !seen.data?.length) await db.from('story_views').insert({story_id:id,viewer_id:state.user.id}); }
  }
  async function renderProfile() {
    const p=state.profile||{};
    $('mainContent').innerHTML=`<section class="card"><div class="profile-cover" style="height:150px;border-radius:13px;background:linear-gradient(120deg,#1769e0,#7c3aed)"></div><div class="person-row">${avatar(fallbackName(),p.avatar_url)}<div class="grow"><strong>${esc(fallbackName())}</strong><small class="muted">عضو في VYBORA</small></div></div><form id="profileForm"><label class="field-label">الاسم الظاهر<input name="full_name" value="${esc(p.full_name||'')}" required></label><label class="field-label">النبذة<textarea name="bio">${esc(p.bio||'')}</textarea></label><label class="field-label">الصورة الشخصية<input name="avatar" type="file" accept="image/*"></label><label class="field-label">صورة الغلاف<input name="cover" type="file" accept="image/*"></label><button class="btn primary">حفظ الملف الشخصي</button></form></section><section class="card"><h2 class="section-title">منشوراتي</h2><div id="myPosts" class="muted">جاري التحميل...</div></section>`;
    const {data,error}=await db.from('posts').select('*').eq('user_id',state.user.id).order('created_at',{ascending:false}).limit(50);
    $('myPosts').innerHTML=error?esc(error.message):(data||[]).map(postCard).join('')||'<p class="empty">لا توجد منشورات بعد.</p>';
  }
  async function saveProfile(event) {
    event.preventDefault(); const fd=new FormData(event.currentTarget); let avatarUrl=state.profile?.avatar_url||null,coverUrl=state.profile?.cover_url||null;
    try { if(fd.get('avatar')?.size) avatarUrl=await uploadMedia(fd.get('avatar'),'avatars'); if(fd.get('cover')?.size) coverUrl=await uploadMedia(fd.get('cover'),'covers');
      const patch={full_name:fd.get('full_name').toString().trim(),bio:fd.get('bio').toString().trim(),avatar_url:avatarUrl,cover_url:coverUrl};
      const {data,error}=await db.from('profiles').upsert({id:state.user.id,...patch}).select().single(); if(error)throw error; state.profile=data; renderIdentity(); await renderProfile(); showToast('تم تحديث الملف الشخصي.');
    } catch(e){showToast('تعذر حفظ الملف: '+e.message);}
  }
  async function renderFriends() {
    $('mainContent').innerHTML=`<section class="card"><h2 class="section-title">البحث عن أشخاص</h2><form id="peopleSearch" class="inline-form"><input name="q" placeholder="اكتب اسماً للبحث..."><button class="btn primary">بحث</button></form><div id="peopleResults"></div></section><section class="card"><h2 class="section-title">طلبات الصداقة الواردة</h2><div id="incomingRequests" class="muted">جاري التحميل...</div></section><section class="card"><h2 class="section-title">متابعوني</h2><div id="followersList"></div></section>`;
    const {data,error}=await db.from('friend_requests').select('*').eq('receiver_id',state.user.id).eq('status','pending').order('created_at',{ascending:false});
    if(error)$('incomingRequests').textContent=error.message; else $('incomingRequests').innerHTML=(data||[]).length?(data||[]).map(r=>`<div class="person-row"><span class="grow">طلب صداقة وارد</span><button class="btn primary" data-action="accept-friend" data-id="${r.id}">قبول</button><button class="btn secondary" data-action="reject-friend" data-id="${r.id}">رفض</button></div>`).join(''):'<p class="muted">لا توجد طلبات جديدة.</p>';
    const followers=await db.from('follows').select('follower_id').eq('following_id',state.user.id).limit(50);
    $('followersList').innerHTML=followers.error?esc(followers.error.message):`<p class="muted">عدد المتابعين الظاهرين: ${(followers.data||[]).length}</p>`;
  }
  async function searchPeople(event) {
    event.preventDefault(); const q=new FormData(event.currentTarget).get('q').toString().trim(); if(!q)return;
    const {data,error}=await db.from('profiles').select('id,full_name,bio,avatar_url').ilike('full_name',`%${q}%`).neq('id',state.user.id).limit(20);
    $('peopleResults').innerHTML=error?esc(error.message):(data||[]).map(p=>`<div class="person-row">${avatar(p.full_name,p.avatar_url)}<div class="grow"><strong>${esc(p.full_name)}</strong><small>${esc(p.bio||'')}</small></div><button class="btn primary" data-action="send-friend" data-id="${p.id}">إضافة صديق</button><button class="btn secondary" data-action="follow" data-id="${p.id}">متابعة</button></div>`).join('')||'<p class="muted">لا توجد نتائج.</p>';
  }
  async function sendFriend(id) { const {error}=await db.from('friend_requests').insert({sender_id:state.user.id,receiver_id:id,status:'pending'}); showToast(error?'تعذر إرسال الطلب: '+error.message:'تم إرسال طلب الصداقة.'); }
  async function answerFriend(id,status) { const {error}=await db.from('friend_requests').update({status}).eq('id',id).eq('receiver_id',state.user.id); showToast(error?'تعذر تحديث الطلب: '+error.message:'تم تحديث طلب الصداقة.'); await renderFriends(); }
  async function followUser(id) { const check=await db.from('follows').select('follower_id').eq('follower_id',state.user.id).eq('following_id',id).limit(1); if(check.error)return showToast(check.error.message); if(check.data?.length)return showToast('أنت تتابع هذا المستخدم بالفعل.'); const {error}=await db.from('follows').insert({follower_id:state.user.id,following_id:id}); showToast(error?'تعذرت المتابعة: '+error.message:'أصبحت تتابع هذا المستخدم.'); }
  async function renderMessenger() {
    $('mainContent').innerHTML=`<section class="card"><h2 class="section-title">Messenger</h2><form id="newChatForm" class="inline-form"><input name="emailOrName" placeholder="ابحث عن اسم المستخدم لبدء محادثة"><button class="btn primary">بدء محادثة</button></form><div id="chatThreads"></div></section><section id="chatPanel" class="card hidden"></section>`;
    const {data:members,error}=await db.from('conversation_members').select('conversation_id').eq('user_id',state.user.id).limit(100);
    if(error){$('chatThreads').textContent=error.message;return;}
    const ids=[...new Set((members||[]).map(x=>x.conversation_id))];
    if(!ids.length){$('chatThreads').innerHTML='<p class="empty">لا توجد محادثات. ابحث عن عضو لبدء محادثة.</p>';return;}
    const {data:convs,error:convError}=await db.from('conversations').select('*').in('id',ids).order('created_at',{ascending:false});
    $('chatThreads').innerHTML=convError?esc(convError.message):(convs||[]).map(c=>`<button class="thread-row" style="width:100%;border:0;background:transparent;text-align:start" data-action="open-chat" data-id="${c.id}"><span class="avatar">✉</span><span class="grow"><strong>${esc(c.title||'محادثة VYBORA')}</strong><small class="muted">افتح المحادثة</small></span></button>`).join('');
  }
  async function startChat(event) {
    event.preventDefault(); const q=new FormData(event.currentTarget).get('emailOrName').toString().trim(); if(!q)return;
    const {data:users,error}=await db.from('profiles').select('id,full_name').ilike('full_name',`%${q}%`).neq('id',state.user.id).limit(5);
    if(error)return showToast(error.message); if(!users?.length)return showToast('لم نعثر على عضو بهذا الاسم.');
    if(users.length>1){$('dialogContent').innerHTML='<h3>اختر الشخص</h3>'+users.map(u=>`<button class="btn secondary" style="margin:5px" data-action="create-chat" data-id="${u.id}">${esc(u.full_name)}</button>`).join('');$('genericDialog').showModal();return;}
    await createChat(users[0].id,users[0].full_name);
  }
  async function createChat(otherId,otherName) {
    const {data:conv,error}=await db.from('conversations').insert({created_by:state.user.id,title:otherName,is_group:false}).select().single();
    if(error)return showToast('تعذر إنشاء المحادثة: '+error.message);
    const {error:memberError}=await db.from('conversation_members').insert([{conversation_id:conv.id,user_id:state.user.id},{conversation_id:conv.id,user_id:otherId}]);
    if(memberError)return showToast('أُنشئت المحادثة لكن تعذرت إضافة المشاركين: '+memberError.message+' — راجع سياسة conversation_members في ملف SQL.');
    $('genericDialog').close(); await renderMessenger(); await openChat(conv.id,otherName);
  }
  async function openChat(id,title='محادثة') {
    state.activeConversation=id; const panel=$('chatPanel'); panel.classList.remove('hidden'); panel.innerHTML=`<h3>${esc(title)}</h3><div id="chatMessages" class="chat-messages"></div><form id="sendMessageForm" class="chat-compose"><input name="body" placeholder="اكتب رسالة..." required><button class="btn primary">إرسال</button></form>`;
    await loadMessages();
  }
  async function loadMessages() {
    const {data,error}=await db.from('messages').select('*').eq('conversation_id',state.activeConversation).order('created_at',{ascending:true}).limit(100);
    if(error){$('chatMessages').textContent=error.message;return;}
    $('chatMessages').innerHTML=(data||[]).map(m=>`<div class="bubble ${m.sender_id===state.user.id?'mine':'theirs'}">${esc(m.body||'')}${m.media_url?`<br><a href="${esc(m.media_url)}" target="_blank" rel="noopener">فتح المرفق</a>`:''}</div>`).join('')||'<p class="muted">ابدأ المحادثة برسالة.</p>';
    $('chatMessages').scrollTop=$('chatMessages').scrollHeight;
  }
  async function sendMessage(event) {
    event.preventDefault(); const body=new FormData(event.currentTarget).get('body').toString().trim(); if(!body)return;
    const {error}=await db.from('messages').insert({conversation_id:state.activeConversation,sender_id:state.user.id,message_type:'text',body});
    if(error)return showToast('تعذر إرسال الرسالة: '+error.message);
    event.currentTarget.reset(); await loadMessages();
  }
  async function renderReels() {
    $('mainContent').innerHTML=`<section class="card"><h2 class="section-title">Reels — مقاطع الفيديو القصيرة</h2><form id="reelForm" class="form-stack"><label>وصف المقطع<input name="caption" placeholder="اكتب وصفاً للمقطع"></label><label>ملف الفيديو<input name="video" type="file" accept="video/*" required></label><button class="btn primary">رفع ونشر المقطع</button></form></section><div id="reelList"></div>`;
    const {data,error}=await db.from('reels').select('*').order('created_at',{ascending:false}).limit(30);
    $('reelList').innerHTML=error?`<section class="card">${esc(error.message)}</section>`:(data||[]).map(r=>`<article class="card"><video class="post-media" controls playsinline src="${esc(r.media_url)}"></video><p>${esc(r.caption||'')}</p><small class="muted">${new Date(r.created_at).toLocaleString('ar')}</small></article>`).join('')||'<section class="card empty">لا توجد مقاطع بعد.</section>';
  }
  async function publishReel(event) {
    event.preventDefault(); const fd=new FormData(event.currentTarget); const file=fd.get('video');
    try {const url=await uploadMedia(file,'reels'); const {error}=await db.from('reels').insert({user_id:state.user.id,caption:fd.get('caption').toString(),media_url:url}); if(error)throw error; showToast('تم نشر المقطع.'); await renderReels();}catch(e){showToast('تعذر نشر المقطع: '+e.message);}
  }
  async function renderMusic() {
    $('mainContent').innerHTML=`<section class="card"><h2 class="section-title">مكتبة الموسيقى</h2><p class="muted small">ارفع ملفات صوتية تملكها أو لديك ترخيص لاستخدامها. لا ترفع موسيقى محمية دون إذن.</p><form id="musicForm" class="form-stack"><label>اسم المقطع<input name="title" required></label><label>اسم الفنان<input name="artist"></label><label>ملف صوتي<input name="audio" type="file" accept="audio/*" required></label><button class="btn primary">إضافة إلى المكتبة</button></form></section><section class="card"><h2 class="section-title">المقاطع المتاحة</h2><div id="musicList"></div></section>`;
    const {data,error}=await db.from('music_tracks').select('*').order('created_at',{ascending:false}).limit(60);
    $('musicList').innerHTML=error?esc(error.message):(data||[]).map(t=>`<div class="track-row"><span class="avatar">♫</span><div class="grow"><strong>${esc(t.title)}</strong><small>${esc(t.artist||'فنان غير محدد')}</small><audio class="audio-player" controls preload="none" src="${esc(t.media_url)}"></audio></div></div>`).join('')||'<p class="muted">المكتبة فارغة حالياً.</p>';
  }
  async function addTrack(event) {
    event.preventDefault(); const fd=new FormData(event.currentTarget);
    try {const url=await uploadMedia(fd.get('audio'),'music'); const {error}=await db.from('music_tracks').insert({user_id:state.user.id,title:fd.get('title').toString(),artist:fd.get('artist').toString(),media_url:url}); if(error)throw error; showToast('أضيف المقطع إلى المكتبة.'); await renderMusic();}catch(e){showToast('تعذرت إضافة المقطع: '+e.message);}
  }
  async function renderGroups() {
    $('mainContent').innerHTML=`<section class="card"><h2 class="section-title">المجموعات</h2><form id="groupForm" class="inline-form"><input name="name" required placeholder="اسم المجموعة الجديدة"><button class="btn primary">إنشاء مجموعة</button></form></section><section class="card"><div id="groupsList"></div></section>`;
    const {data,error}=await db.from('social_groups').select('*').order('created_at',{ascending:false}).limit(50);
    $('groupsList').innerHTML=error?esc(error.message):(data||[]).map(g=>`<div class="person-row"><span class="avatar">◫</span><div class="grow"><strong>${esc(g.name)}</strong><small>${esc(g.description||'مجموعة VYBORA')}</small></div><button class="btn secondary" data-action="join-group" data-id="${g.id}">انضمام</button></div>`).join('')||'<p class="empty">لا توجد مجموعات بعد.</p>';
  }
  async function createGroup(event) {
    event.preventDefault(); const name=new FormData(event.currentTarget).get('name').toString().trim();
    const {data,error}=await db.from('social_groups').insert({name,created_by:state.user.id,is_public:true}).select().single();
    if(error)return showToast('تعذر إنشاء المجموعة: '+error.message);
    const {error:memberError}=await db.from('group_members').insert({group_id:data.id,user_id:state.user.id,role:'admin'});
    if(memberError)showToast('تم إنشاء المجموعة لكن تعذرت إضافة العضوية: '+memberError.message); else showToast('تم إنشاء المجموعة.');
    await renderGroups();
  }
  async function joinGroup(id) {const check=await db.from('group_members').select('group_id').eq('group_id',id).eq('user_id',state.user.id).limit(1); if(check.error)return showToast(check.error.message); if(check.data?.length)return showToast('أنت عضو في هذه المجموعة بالفعل.'); const {error}=await db.from('group_members').insert({group_id:id,user_id:state.user.id,role:'member'});showToast(error?'تعذر الانضمام: '+error.message:'أصبحت عضواً في المجموعة.');}
  async function renderPages() {
    $('mainContent').innerHTML=`<section class="card"><h2 class="section-title">صفحات VYBORA</h2><form id="pageForm" class="form-stack"><label>اسم الصفحة<input name="name" required></label><label>وصف الصفحة<input name="description"></label><button class="btn primary">إنشاء صفحة</button></form></section><section class="card"><div id="pagesList"></div></section>`;
    const {data,error}=await db.from('social_pages').select('*').order('created_at',{ascending:false}).limit(50);
    $('pagesList').innerHTML=error?esc(error.message):(data||[]).map(p=>`<div class="person-row"><span class="avatar">▣</span><div class="grow"><strong>${esc(p.name)}</strong><small>${esc(p.description||'')}</small></div><button class="btn secondary" data-action="join-page" data-id="${p.id}">متابعة الصفحة</button></div>`).join('')||'<p class="empty">لا توجد صفحات بعد.</p>';
  }
  async function createPage(event) {event.preventDefault();const fd=new FormData(event.currentTarget);const {data,error}=await db.from('social_pages').insert({name:fd.get('name').toString(),description:fd.get('description').toString(),created_by:state.user.id}).select().single();if(error)return showToast(error.message);const m=await db.from('page_members').insert({page_id:data.id,user_id:state.user.id,role:'admin'});showToast(m.error?'أُنشئت الصفحة لكن تعذرت عضويتك: '+m.error.message:'تم إنشاء الصفحة.');await renderPages();}
  async function followPage(id){const check=await db.from('page_members').select('page_id').eq('page_id',id).eq('user_id',state.user.id).limit(1); if(check.error)return showToast(check.error.message); if(check.data?.length)return showToast('أنت تتابع هذه الصفحة بالفعل.'); const {error}=await db.from('page_members').insert({page_id:id,user_id:state.user.id,role:'follower'});showToast(error?error.message:'بدأت متابعة الصفحة.');}
  async function ensureAIConversation() {
    const {data,error}=await db.from('ai_conversations').select('*').eq('user_id',state.user.id).order('updated_at',{ascending:false}).limit(1);
    if(error)throw error;
    if(data?.length){state.aiConversation=data[0];return data[0];}
    const {data:created,error:createError}=await db.from('ai_conversations').insert({user_id:state.user.id,title:'محادثة VYBORA الأولى'}).select().single();
    if(createError)throw createError; state.aiConversation=created; return created;
  }
  async function renderAI() {
    $('mainContent').innerHTML=`<section class="card"><h2 class="section-title">✧ Chat VYBORA AI</h2><p class="muted small">مساعدك الذكي داخل VYBORA. يتطلب إضافة مفتاح OpenAI في إعدادات Vercel كما هو موضح في README.</p><div class="chat-window"><div id="aiMessages" class="chat-messages">جاري تحميل المحادثة...</div><form id="aiForm" class="chat-compose"><input name="prompt" placeholder="اكتب سؤالك..." required><button class="btn primary">إرسال</button></form></div></section>`;
    try {const conv=await ensureAIConversation();const {data,error}=await db.from('ai_messages').select('*').eq('conversation_id',conv.id).order('created_at').limit(100);if(error)throw error;$('aiMessages').innerHTML=(data||[]).map(m=>`<div class="bubble ${m.role==='user'?'mine':'theirs'}">${esc(m.content)}</div>`).join('')||'<p class="muted">ابدأ أول محادثة مع مساعد VYBORA.</p>';}
    catch(e){$('aiMessages').textContent='تعذر تحميل المحادثة: '+e.message;}
  }
  async function sendAI(event) {
    event.preventDefault();const prompt=new FormData(event.currentTarget).get('prompt').toString().trim();if(!prompt)return;
    const conv=state.aiConversation||await ensureAIConversation();
    const {error:saveError}=await db.from('ai_messages').insert({conversation_id:conv.id,role:'user',content:prompt});if(saveError)return showToast(saveError.message);
    $('aiMessages').insertAdjacentHTML('beforeend',`<div class="bubble mine">${esc(prompt)}</div><div class="bubble theirs" id="aiThinking">يفكر...</div>`);event.currentTarget.reset();
    try {
      const {data:{session}}=await db.auth.getSession();
      const response=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${session.access_token}`},body:JSON.stringify({conversationId:conv.id,prompt})});
      const payload=await response.json();if(!response.ok)throw new Error(payload.error||'تعذر الاتصال بالمساعد.');
      $('aiThinking')?.remove();$('aiMessages').insertAdjacentHTML('beforeend',`<div class="bubble theirs">${esc(payload.reply)}</div>`);$('aiMessages').scrollTop=$('aiMessages').scrollHeight;
    } catch(e) {$('aiThinking')?.remove();$('aiMessages').insertAdjacentHTML('beforeend',`<div class="bubble theirs">تعذر الرد: ${esc(e.message)}</div>`);}
  }
  async function renderNotifications() {
    $('mainContent').innerHTML=`<section class="card"><h2 class="section-title">الإشعارات</h2><div id="notificationList">جاري التحميل...</div></section>`;
    const {data,error}=await db.from('notifications').select('*').eq('recipient_id',state.user.id).order('created_at',{ascending:false}).limit(60);
    $('notificationList').innerHTML=error?esc(error.message):(data||[]).map(n=>`<div class="list-row"><span class="avatar">♢</span><div class="grow"><strong>${esc(n.message||n.notification_type)}</strong><small class="muted">${new Date(n.created_at).toLocaleString('ar')}</small></div>${n.is_read?'':'<span class="tag">جديد</span>'}</div>`).join('')||'<p class="empty">لا توجد إشعارات.</p>';
    await db.from('notifications').update({is_read:true}).eq('recipient_id',state.user.id).eq('is_read',false);$('notificationDot').classList.add('hidden');
  }
  async function refreshNotificationDot() {const {count}=await db.from('notifications').select('id',{count:'exact',head:true}).eq('recipient_id',state.user.id).eq('is_read',false);$('notificationDot').classList.toggle('hidden',!count);}
  function renderSettings() {
    $('mainContent').innerHTML=`<section class="card"><h2 class="section-title">الإعدادات</h2><div class="list-row"><div class="grow"><strong>المظهر</strong><small class="muted">التبديل بين الوضع الفاتح والليلي</small></div><button class="btn secondary" data-action="toggle-theme">تغيير</button></div><div class="list-row"><div class="grow"><strong>تسجيل الخروج</strong><small class="muted">إنهاء الجلسة الحالية على هذا الجهاز</small></div><button class="btn danger" data-action="logout">خروج</button></div><p class="muted small">خيارات الحظر والإبلاغ التفصيلية وإدارة جلسات الأجهزة تحتاج واجهة وسياسات إضافية قبل فتح التطبيق للجمهور.</p></section>`;
  }
  async function toggleTheme() {const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;localStorage.setItem('vybora_theme',next);}
  async function logout() {await db.auth.signOut();state.user=null;state.profile=null;$('appView').classList.add('hidden');$('authView').classList.remove('hidden');setAuthMode('login');}
  async function globalSearch() {const q=$('globalSearch').value.trim();if(!q)return;const {data,error}=await db.from('posts').select('*').ilike('content',`%${q}%`).order('created_at',{ascending:false}).limit(30);$('mainContent').innerHTML=`<section class="card"><h2 class="section-title">نتائج البحث: ${esc(q)}</h2>${error?esc(error.message):(data||[]).map(postCard).join('')||'<p class="empty">لا توجد نتائج.</p>'}</section>`;}

  document.addEventListener('submit',async e=>{
    try {
      if(e.target.id==='loginForm') return await signIn(e);
      if(e.target.id==='signupForm') return await signUp(e);
      if(e.target.id==='verifyForm') return await verifyEmail(e);
      if(e.target.id==='profileForm') return await saveProfile(e);
      if(e.target.id==='peopleSearch') return await searchPeople(e);
      if(e.target.id==='newChatForm') return await startChat(e);
      if(e.target.id==='sendMessageForm') return await sendMessage(e);
      if(e.target.id==='reelForm') return await publishReel(e);
      if(e.target.id==='musicForm') return await addTrack(e);
      if(e.target.id==='groupForm') return await createGroup(e);
      if(e.target.id==='pageForm') return await createPage(e);
      if(e.target.id==='aiForm') return await sendAI(e);
      if(e.target.dataset.form==='comment') return await addComment(e,e.target.dataset.id);
    } catch(err) { console.error(err); showToast(err.message||'حدث خطأ غير متوقع.'); }
  });
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-action]'); if(!b)return;
    const a=b.dataset.action,id=b.dataset.id,page=b.dataset.page;
    try {
      if(a==='show-signup')setAuthMode('signup');
      else if(a==='show-login')setAuthMode('login');
      else if(a==='forgot-password')await forgotPassword();
      else if(a==='resend-code')await resendCode();
      else if(a==='navigate')await navigate(page);
      else if(a==='toggle-theme')await toggleTheme();
      else if(a==='logout')await logout();
      else if(a==='publish-post')await publishPost();
      else if(a==='new-story')await newStory();
      else if(a==='view-story')await viewStory(id);
      else if(a==='like')await likePost(id);
      else if(a==='toggle-comments')await toggleComments(id);
      else if(a==='share-post')await sharePost(id);
      else if(a==='save-post')await savePost(id);
      else if(a==='send-friend')await sendFriend(id);
      else if(a==='accept-friend')await answerFriend(id,'accepted');
      else if(a==='reject-friend')await answerFriend(id,'rejected');
      else if(a==='follow')await followUser(id);
      else if(a==='open-chat')await openChat(id);
      else if(a==='create-chat') { const {data}=await db.from('profiles').select('full_name').eq('id',id).maybeSingle(); await createChat(id,data?.full_name||'محادثة'); }
      else if(a==='join-group')await joinGroup(id);
      else if(a==='join-page')await followPage(id);
      else if(a==='search')await globalSearch();
    } catch(err) { console.error(err); showToast(err.message||'حدث خطأ.'); }
  });
  $('globalSearch').addEventListener('keydown',e=>{if(e.key==='Enter')globalSearch().catch(err=>showToast(err.message));});
  db.auth.onAuthStateChange((_event,session)=>{ if(session && !state.user) setTimeout(()=>boot().catch(e=>showToast(e.message)),0); });
  document.documentElement.dataset.theme=localStorage.getItem('vybora_theme')||'light';
  setAuthMode('login');
  boot().catch(e=>{console.error(e);showToast(e.message);});
})();
