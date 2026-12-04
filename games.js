
/* VYBORA Games Module — standalone client-side game engines.
   Online friend rooms are intentionally not faked; they require verified Realtime/RLS setup. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const lang = () => document.documentElement.lang || 'ar';
  const ar = () => lang() === 'ar';
  const tr = (a,e) => ar() ? a : e;
  const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let timers = [];
  function clearTimers(){ timers.forEach(clearInterval); timers.forEach(clearTimeout); timers=[]; }
  function score(game, n){ sfx('score'); try { const a=JSON.parse(localStorage.getItem('vybora_arcade_scores')||'[]'); a.push({game,score:n,date:Date.now()}); localStorage.setItem('vybora_arcade_scores',JSON.stringify(a.slice(-100))); } catch{} }
  let gameOverlay=null, soundOn=true, audioCtx=null;
  function sfx(kind='tap'){
    if(!soundOn) return;
    try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==='suspended')audioCtx.resume();
      const o=audioCtx.createOscillator(), gain=audioCtx.createGain(), now=audioCtx.currentTime;
      const tones={tap:[520,.045],score:[760,.12],bad:[180,.16],start:[620,.10],win:[880,.22]};
      const t=tones[kind]||tones.tap;o.type=kind==='bad'?'triangle':'sine';o.frequency.setValueAtTime(t[0],now);if(kind==='score'||kind==='win')o.frequency.exponentialRampToValueAtTime(t[0]*1.45,now+t[1]);
      gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.12,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+t[1]);
      o.connect(gain);gain.connect(audioCtx.destination);o.start(now);o.stop(now+t[1]+.02);
    }catch(e){}
  }
  function installGameStyles(){
    if(document.getElementById('vxgImmersiveStyles'))return;
    const st=document.createElement('style');st.id='vxgImmersiveStyles';st.textContent=`
      #vxgFullscreen{position:fixed;inset:0;z-index:99999;background:radial-gradient(ellipse at top,#263b70 0%,#111827 56%,#080d18 100%);color:#fff;display:flex;flex-direction:column;overflow:hidden;padding:clamp(10px,2vw,24px);padding-top:env(safe-area-inset-top,12px);padding-bottom:env(safe-area-inset-bottom,12px)}
      #vxgFullscreen .vxg-head{display:flex;align-items:center;gap:12px;min-height:52px;border-bottom:1px solid #ffffff26;padding-bottom:10px;margin-bottom:12px}
      #vxgFullscreen .vxg-head h3{flex:1;text-align:center;margin:0;font-size:clamp(18px,3vw,26px)}
      #vxgFullscreen .vxg-head button,#vxgFullscreen .vxg-sound{border:1px solid #ffffff38;background:#ffffff16;color:#fff;border-radius:14px;padding:10px 14px;font-weight:800}
      #vxgFullscreen .vxg-game-content{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;overflow:auto}
      #vxgFullscreen .vxg-stats{width:min(900px,100%);display:flex;justify-content:space-between;align-items:center;padding:10px 16px;border-radius:16px;background:#ffffff16;color:#fff}
      #vxgFullscreen .vxg-stats b{font-size:clamp(24px,5vw,38px);color:#ffe082}
      #vxgFullscreen button{cursor:pointer;touch-action:manipulation}
      #vxgFullscreen .btn{border:0;border-radius:16px;padding:12px 22px;background:linear-gradient(135deg,#7c5cff,#13b8a6);color:white;font-weight:900;font-size:16px}
      #vxgFullscreen .btn.secondary{background:#ffffff18;color:#fff;border:1px solid #ffffff38}
      #vxgFullscreen .vxg-piano{width:min(620px,94vw);height:min(62vh,600px);min-height:260px;background:#dbeafe;border:8px solid #fff;border-radius:20px;position:relative;overflow:hidden;display:flex}
      #vxgFullscreen .vxg-lane{flex:1;border-inline-end:2px solid #94a3b8;background:#f8fafc}
      #vxgFullscreen .vxg-tile{position:absolute;width:25%;height:80px;background:linear-gradient(#1e293b,#020617);border:2px solid #64748b;border-radius:0 0 10px 10px;z-index:2}
      #vxgFullscreen .vxg-fruitfield,#vxgFullscreen .vxg-race{width:min(680px,94vw);height:min(62vh,600px);min-height:260px;position:relative;overflow:hidden;border:2px solid #ffffff45;border-radius:24px;background:linear-gradient(180deg,#0ea5e955,#312e8155),repeating-linear-gradient(0deg,#ffffff0a 0 2px,transparent 2px 44px)}
      #vxgFullscreen .vxg-fruit{position:absolute;font-size:clamp(30px,6vw,54px);background:transparent;border:0}
      #vxgFullscreen .vxg-player{position:absolute;bottom:8%;font-size:44px;left:50%;transform:translateX(-50%);z-index:2}
      #vxgFullscreen .vxg-obstacle{position:absolute;font-size:34px}
      #vxgFullscreen .vxg-match{width:min(620px,94vw);display:grid;grid-template-columns:repeat(8,1fr);gap:5px}
      #vxgFullscreen .vxg-match button{aspect-ratio:1;border:0;border-radius:12px;background:#ffffff20;font-size:clamp(16px,4vw,30px)}
      #vxgFullscreen .vxg-bubbles{width:min(620px,94vw);display:grid;grid-template-columns:repeat(9,1fr);gap:5px;padding:12px;border-radius:22px;background:#ffffff14}
      #vxgFullscreen .vxg-bubbles button{aspect-ratio:1;border:0;border-radius:50%;background:#ffffff15;font-size:clamp(13px,3vw,24px)}
      #vxgFullscreen .vxg-tictac{display:grid;grid-template-columns:repeat(3,min(24vw,120px));gap:9px}
      #vxgFullscreen .vxg-tictac button{aspect-ratio:1;border:0;border-radius:18px;background:#ffffff20;color:#fff;font-size:clamp(38px,10vw,72px)}
      #vxgFullscreen .vxg-c4{display:grid;grid-template-columns:repeat(7,min(12vw,64px));gap:5px;background:#2563eb;padding:12px;border-radius:18px}
      #vxgFullscreen .vxg-c4 button{aspect-ratio:1;border:0;border-radius:50%;background:#dbeafe}
      #vxgFullscreen .vxg-c4 .p1{background:#ef4444}.vxg-c4 .p2{background:#facc15}
      #vxFullscreen .vxg-answers button{padding:14px;border-radius:14px}
      @media(max-width:600px){#vxgFullscreen{padding:8px}#vxgFullscreen .vxg-match{gap:3px}#vxgFullscreen .vxg-match button{border-radius:7px}#vxgFullscreen .vxg-fruitfield,#vxgFullscreen .vxg-race{height:58vh}}
    `;document.head.append(st);
  }
  function shell(stage,title,body){
    clearTimers(); stage.innerHTML=`<div class="vxg-head"><button class="btn secondary" id="vxgBack">${tr('← عودة للألعاب','← Back to games')}</button><h3>${title}</h3><button class="vxg-sound" id="vxgSound" aria-label="Sound">${soundOn?'🔊':'🔇'}</button></div><div class="vxg-game-content">${body}</div>`;
    const back=$('vxgBack');if(back)back.onclick=()=>window.VYBORA_GAMES.showHome();
    const snd=$('vxgSound');if(snd)snd.onclick=()=>{soundOn=!soundOn;snd.textContent=soundOn?'🔊':'🔇';if(soundOn)sfx('start')};
    stage.addEventListener('click',e=>{if(e.target.closest('button'))sfx('tap')},{once:true});
  }
  function showHome(){
    clearTimers();if(gameOverlay){gameOverlay.remove();gameOverlay=null;document.body.style.overflow='';}
    const stage=$('vxGameStage');if(stage)stage.innerHTML=`<div class="empty">${tr('اختر لعبة من القائمة أعلاه','Choose a game above')}</div>`;
  }
  function piano(stage){
    shell(stage,tr('Piano Tiles','Piano Tiles'),`<div class="vxg-stats"><b id="pgScore">0</b><span id="pgState">${tr('اضغط البلاطات السوداء','Tap the black tiles')}</span></div><div class="vxg-piano" id="pgBoard"><div class="vxg-lane"></div><div class="vxg-lane"></div><div class="vxg-lane"></div><div class="vxg-lane"></div></div><button class="btn secondary" id="pgStart">${tr('ابدأ','Start')}</button>`);
    let points=0,active=false,rows=[],tick=null,speed=650;
    const board=$('pgBoard');
    function add(){const lane=Math.floor(Math.random()*4),tile=document.createElement('button');tile.className='vxg-tile';tile.style.left=`${lane*25}%`;tile.style.top='-74px';tile.dataset.lane=lane;tile.onclick=()=>{if(!active||tile.dataset.hit)return;tile.dataset.hit='1';tile.remove();points++;$('pgScore').textContent=points;if(points%8===0)speed=Math.max(260,speed-35);};board.append(tile);rows.push(tile);}
    function end(msg){active=false;clearInterval(tick);$('pgState').textContent=msg;score('piano',points);$('pgStart').textContent=tr('إعادة اللعب','Play again');}
    $('pgStart').onclick=()=>{sfx('start');clearInterval(tick);board.querySelectorAll('.vxg-tile').forEach(x=>x.remove());rows=[];points=0;speed=650;active=true;$('pgScore').textContent='0';$('pgState').textContent=tr('لا تفوّت أي بلاطة','Do not miss a tile');$('pgStart').textContent=tr('إعادة','Restart');add();tick=setInterval(()=>{rows=rows.filter(t=>t.isConnected);rows.forEach(t=>t.style.top=(parseFloat(t.style.top)+18)+'px');if(rows.some(t=>parseFloat(t.style.top)>board.clientHeight-20)){end(tr('انتهت اللعبة','Game over'));return;}if(Math.random()<.9)add();},speed);};
  }
  function fruit(stage){
    shell(stage,tr('تقطيع الفواكه','Fruit Slice'),`<div class="vxg-stats"><b id="frScore">0</b><span id="frLives">❤️❤️❤️</span></div><div class="vxg-fruitfield" id="frField"><span>${tr('اضغط على الفواكه قبل سقوطها','Tap fruits before they fall')}</span></div><button class="btn" id="frStart">${tr('ابدأ','Start')}</button>`);
    let points=0,lives=3,active=false,tick=null,items=[];
    const field=$('frField');
    function end(){active=false;clearInterval(tick);$('frLives').textContent=tr('انتهت اللعبة','Game over');score('fruit',points);$('frStart').textContent=tr('إعادة اللعب','Play again');}
    $('frStart').onclick=()=>{sfx('start');clearInterval(tick);items.forEach(x=>x.el.remove());items=[];points=0;lives=3;active=true;$('frScore').textContent='0';$('frLives').textContent='❤️❤️❤️';$('frStart').textContent=tr('إعادة','Restart');tick=setInterval(()=>{if(Math.random()<.65){let el=document.createElement('button');el.className='vxg-fruit';el.textContent=['🍉','🍊','🍎','🍓','🍍','🥝'][Math.floor(Math.random()*6)];el.style.left=(5+Math.random()*85)+'%';el.style.top='0%';field.append(el);const item={el,y:0};items.push(item);el.onclick=()=>{if(!active)return;points++;$('frScore').textContent=points;el.remove();items=items.filter(i=>i!==item)};}items.forEach(i=>{i.y+=4.5;i.el.style.top=i.y+'%';if(i.y>90){i.el.remove();items=items.filter(x=>x!==i);lives--;$('frLives').textContent='❤️'.repeat(lives);if(lives<=0)end();}});},100);};
  }
  function racer(stage,runner=false){
    const title=runner?tr('الجري والمغامرات','Runner Adventure'):tr('سباق السيارات','Car Racing');
    shell(stage,title,`<div class="vxg-stats"><b id="raScore">0</b><span id="raMsg">${tr('تجنب العوائق','Avoid obstacles')}</span></div><div class="vxg-race" id="raField"><div class="vxg-player" id="raPlayer">${runner?'🏃':'🚗'}</div></div><div class="vxg-lanes"><button data-l="-1">◀</button><button data-l="1">▶</button><button id="raJump">${tr('قفز','Jump')}</button></div><button class="btn" id="raStart">${tr('ابدأ','Start')}</button>`);
    let lane=1,pts=0,active=false,obs=[],tick=null;const f=$('raField'),p=$('raPlayer');
    function move(d){lane=Math.max(0,Math.min(2,lane+d));p.style.left=(lane*33+17)+'%';}
    function end(){active=false;clearInterval(tick);$('raMsg').textContent=tr('انتهت اللعبة','Game over');score(runner?'runner':'racing',pts);$('raStart').textContent=tr('إعادة اللعب','Play again');}
    stage.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>move(+b.dataset.l));
    $('raJump').onclick=()=>{p.classList.add('jump');setTimeout(()=>p.classList.remove('jump'),450)};
    $('raStart').onclick=()=>{sfx('start');clearInterval(tick);obs.forEach(o=>o.remove());obs=[];lane=1;pts=0;active=true;p.style.left='50%';$('raScore').textContent='0';$('raMsg').textContent=tr('انطلق!','Go!');tick=setInterval(()=>{if(Math.random()<.08){let o=document.createElement('div');o.className='vxg-obstacle';o.textContent=runner?'🪨':'🚙';o.style.left=(Math.floor(Math.random()*3)*33+17)+'%';o.style.top='-35px';f.append(o);obs.push(o);}obs.forEach(o=>{let y=parseFloat(o.style.top)+7;o.style.top=y+'px';if(y>f.clientHeight-65&&y<f.clientHeight-5&&Math.abs(parseFloat(o.style.left)-parseFloat(p.style.left))<10&&!p.classList.contains('jump'))end();if(y>f.clientHeight+30){o.remove();obs=obs.filter(x=>x!==o);pts++;$('raScore').textContent=pts;}});},120);};
  }
  function match3(stage){
    shell(stage,tr('المطابقة والألغاز','Match Puzzle'),`<div class="vxg-stats"><b id="m3Score">0</b><span>${tr('بدّل قطعتين لتكوين 3 متشابهة','Swap two tiles to match 3')}</span></div><div class="vxg-match" id="m3Board"></div>`);
    const colors=['🍇','🍋','🍒','🍏','🍊','💎'];let board=Array.from({length:64},()=>colors[Math.floor(Math.random()*colors.length)]),selected=-1,pts=0;const el=$('m3Board');
    function draw(){el.innerHTML=board.map((x,i)=>`<button data-i="${i}" class="${selected===i?'sel':''}">${x}</button>`).join('');el.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>tap(+b.dataset.i));}
    function tap(i){if(selected<0){selected=i;draw();return;}let a=selected;selected=-1;if(Math.abs(a-i)===1||Math.abs(a-i)===8){[board[a],board[i]]=[board[i],board[a]];let hit=new Set();for(let r=0;r<8;r++)for(let c=0;c<8;c++){let k=r*8+c;if(c<6&&board[k]===board[k+1]&&board[k]===board[k+2]){hit.add(k);hit.add(k+1);hit.add(k+2)}if(r<6&&board[k]===board[k+8]&&board[k]===board[k+16]){hit.add(k);hit.add(k+8);hit.add(k+16)}}if(hit.size){pts+=hit.size*10;hit.forEach(k=>board[k]=colors[Math.floor(Math.random()*colors.length)]);$('m3Score').textContent=pts;score('match3',pts)}else{[board[a],board[i]]=[board[i],board[a]]}}draw();}
    draw();
  }
  function bubble(stage){
    shell(stage,tr('Bubble Shooter','Bubble Shooter'),`<div class="vxg-stats"><b id="buScore">0</b><span>${tr('اختر فقاعة ثم أطلقها على اللون نفسه','Tap a color to shoot bubbles')}</span></div><div class="vxg-bubbles" id="buBoard"></div><div class="vxg-bubble-pick" id="buPick"></div>`);
    const colors=['🔴','🟡','🔵','🟢','🟣'];let cells=Array.from({length:45},()=>Math.random()<.58?colors[Math.floor(Math.random()*5)]:''),pts=0,chosen=colors[0];const b=$('buBoard'),pick=$('buPick');
    function draw(){b.innerHTML=cells.map((c,i)=>`<button data-i="${i}" class="${c?'':'empty'}">${c}</button>`).join('');pick.innerHTML=colors.map(c=>`<button data-c="${c}">${c}</button>`).join('');pick.querySelectorAll('[data-c]').forEach(x=>x.onclick=()=>{chosen=x.dataset.c;shoot()});}
    function shoot(){let i=cells.findIndex(x=>x===chosen);if(i<0){chosen=colors[Math.floor(Math.random()*5)];return}let queue=[i],seen=new Set([i]);while(queue.length){let k=queue.shift(),r=Math.floor(k/9),c=k%9;[k-9,k+9,c>0?k-1:-1,c<8?k+1:-1].forEach(n=>{if(n>=0&&n<45&&!seen.has(n)&&cells[n]===chosen){seen.add(n);queue.push(n)}})}if(seen.size>=3){seen.forEach(k=>cells[k]='');pts+=seen.size*10;$('buScore').textContent=pts;score('bubble',pts)}else{let j=cells.findIndex(x=>!x);if(j>=0)cells[j]=chosen}draw();}
    b.onclick=e=>{let x=e.target.closest('[data-i]');if(x){chosen=colors[Math.floor(Math.random()*5)];shoot()}};draw();
  }
  function tic(stage,bot=true){
    shell(stage,'XO / Tic Tac Toe',`<div class="vxg-stats"><b id="ttStatus">${tr('دورك X','Your turn X')}</b><span>${bot?tr('ضد الروبوت','Vs robot'):tr('لاعبان محلياً','Local 2 players')}</span></div><div class="vxg-tictac" id="ttBoard">${Array.from({length:9},(_,i)=>`<button data-i="${i}"></button>`).join('')}</div><button class="btn secondary" id="ttReset">${tr('إعادة اللعب','Restart')}</button>`);
    let b=Array(9).fill(''),turn='X',done=false;const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]],buttons=[...stage.querySelectorAll('[data-i]')];
    function win(p){return wins.some(w=>w.every(i=>b[i]===p))}
    function finish(){if(win('X')){$('ttStatus').textContent=tr('فزت!','You win!');score('tic',1)}else if(win('O'))$('ttStatus').textContent=tr('فاز الروبوت','Bot wins');else if(b.every(Boolean))$('ttStatus').textContent=tr('تعادل','Draw');else return false;done=true;return true}
    function play(i,p){if(done||b[i])return;b[i]=p;buttons[i].textContent=p;buttons[i].classList.add(p==='X'?'x':'o');if(finish())return;turn=p==='X'?'O':'X';$('ttStatus').textContent=turn==='X'?tr('دورك','Your turn'):tr('دور الروبوت','Bot turn');}
    function ai(){let options=b.map((v,i)=>v?null:i).filter(x=>x!==null);for(const p of ['O','X'])for(const i of options){b[i]=p;let w=win(p);b[i]='';if(w){play(i,'O');return}}if(options.length)play(options[Math.floor(Math.random()*options.length)],'O')}
    buttons.forEach(x=>x.onclick=()=>{if(done||(bot&&turn!=='X'))return;const p=turn;play(+x.dataset.i,p);if(bot&&!done&&p==='X'){turn='O';setTimeout(ai,260)}});$('ttReset').onclick=()=>tic(stage,bot);
  }
  function connect4(stage,bot=true){
    shell(stage,'Connect Four',`<div class="vxg-stats"><b id="c4Status">${tr('دورك الأحمر','Your red turn')}</b><span>${bot?tr('ضد الروبوت','Vs bot'):tr('لاعبان محلياً','Local 2 players')}</span></div><div class="vxg-c4" id="c4Board"></div><button class="btn secondary" id="c4Reset">${tr('إعادة','Restart')}</button>`);
    let b=Array(42).fill(0),turn=1,done=false;const el=$('c4Board');
    function draw(){el.innerHTML=Array.from({length:42},(_,i)=>`<button data-i="${i}" class="p${b[i]}"></button>`).join('');el.querySelectorAll('[data-i]').forEach(x=>x.onclick=()=>{if(!bot)move(+x.dataset.i,turn);else if(turn===1)move(+x.dataset.i,1)})}
    function win(p){for(let r=0;r<6;r++)for(let c=0;c<7;c++){let i=r*7+c;for(let [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){let cells=[0,1,2,3].map(n=>(r+dr*n)*7+c+dc*n);if(cells.every(k=>k>=0&&k<42&&b[k]===p))return true}}return false}
    function drop(c,p){for(let r=5;r>=0;r--){let i=r*7+c;if(!b[i]){b[i]=p;return i}}return -1}
    function move(i,p){if(done)return;let c=i%7,k=drop(c,p);if(k<0)return;if(win(p)){done=true;$('c4Status').textContent=p===1?tr('فزت!','You win!'):tr('فاز الروبوت','Bot wins');if(p===1)score('connect4',1);draw();return}if(b.every(Boolean)){done=true;$('c4Status').textContent=tr('تعادل','Draw');draw();return}draw();if(bot&&p===1){setTimeout(()=>{let cols=[0,1,2,3,4,5,6].filter(x=>b[x]===0);let c=cols[Math.floor(Math.random()*cols.length)];if(c!==undefined)move(c,2)},260)}else if(!bot){turn=p===1?2:1;$('c4Status').textContent=p===1?tr('دور الأصفر','Yellow turn'):tr('دور الأحمر','Red turn')}else $('c4Status').textContent=tr('دور الروبوت','Bot turn')}
    draw();$('c4Reset').onclick=()=>connect4(stage,bot);
  }
  function quiz(stage){
    const qs=[['ما عاصمة الجزائر؟','الجزائر','وهران','قسنطينة',0],['كم عدد أضلاع المثلث؟','3','4','5',0],['ما الكوكب الأحمر؟','المريخ','الزهرة','زحل',0],['كم يساوي 9×7؟','63','72','56',0],['ما أكبر محيط؟','الهادئ','الأطلسي','الهندي',0]];
    let q=qs[Math.floor(Math.random()*qs.length)],pts=0;
    shell(stage,tr('مسابقة الأسئلة','Quiz Challenge'),`<div class="vxg-stats"><b id="qzScore">0</b><span>${tr('تحدَّ الروبوت في الأسئلة','Challenge the quiz bot')}</span></div><h3 id="qzQuestion">${q[0]}</h3><div class="vxg-answers">${q.slice(1,4).map((x,i)=>`<button data-a="${i}">${x}</button>`).join('')}</div><p id="qzFeedback" class="muted"></p><button class="btn secondary" id="qzNext">${tr('سؤال آخر','Next question')}</button>`);
    stage.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{let ok=+b.dataset.a===q[4];$('qzFeedback').textContent=ok?tr('إجابة صحيحة! +10','Correct! +10'):tr('إجابة خاطئة','Incorrect');if(ok){pts+=10;$('qzScore').textContent=pts;score('quiz',pts)}stage.querySelectorAll('[data-a]').forEach(x=>x.disabled=true)});$('qzNext').onclick=()=>quiz(stage);
  }
  function domino(stage){
    const vals=()=>Math.floor(Math.random()*7);let hand=Array.from({length:7},()=>[vals(),vals()]),table=[],bot=Array.from({length:7},()=>[vals(),vals()]);
    shell(stage,tr('الدومينو','Dominoes'),`<div class="vxg-stats"><b id="dmStatus">${tr('اختر قطعة للعب','Choose a tile')}</b><span>${tr('العب ضد الروبوت','Play against bot')}</span></div><div id="dmTable" class="vxg-domino-row"></div><div id="dmHand" class="vxg-domino-row"></div>`);
    function draw(){ $('dmTable').innerHTML=table.map(x=>`<span class="vxg-domino">${x[0]} | ${x[1]}</span>`).join(' ')||tr('ابدأ بقطعة','Play a tile');$('dmHand').innerHTML=hand.map((x,i)=>`<button data-dm="${i}" class="vxg-domino">${x[0]} | ${x[1]}</button>`).join('');$('dmHand').querySelectorAll('[data-dm]').forEach(b=>b.onclick=()=>play(+b.dataset.dm));}
    function play(i){let t=hand[i];if(table.length&&t[0]!==table[table.length-1][1]&&t[1]!==table[table.length-1][1])return $('dmStatus').textContent=tr('لا تطابق الطرف','No matching end');if(table.length&&t[1]===table[table.length-1][1])t=[t[1],t[0]];table.push(t);hand.splice(i,1);if(!hand.length){$('dmStatus').textContent=tr('فزت!','You win!');score('domino',1);draw();return}let end=table[table.length-1][1],j=bot.findIndex(x=>x[0]===end||x[1]===end);if(j>=0){let z=bot.splice(j,1)[0];if(z[1]===end)z.reverse();table.push(z);$('dmStatus').textContent=tr('لعب الروبوت','Bot played')}else $('dmStatus').textContent=tr('الروبوت مرّر دوره','Bot passed');draw();}
    draw();
  }
  function chess(stage){
    shell(stage,tr('الشطرنج','Chess'),`<div class="vxg-stats"><b id="chStatus">${tr('الأبيض يبدأ','White moves first')}</b><span>${tr('نسخة لعب محلي: تحريك القطع','Local play: move pieces')}</span></div><div class="vxg-chess" id="chBoard"></div><button class="btn secondary" id="chReset">${tr('إعادة','Restart')}</button>`);
    const start=['♜♞♝♛♚♝♞♜','♟♟♟♟♟♟♟♟','','','','','','♙♙♙♙♙♙♙♙','♖♘♗♕♔♗♘♖'];let b=Array.from({length:64},(_,i)=>start[Math.floor(i/8)]?.[i%8]||''),white=true,sel=-1;const whitePieces='♙♖♘♗♕♔';
    function draw(){const el=$('chBoard');el.innerHTML=b.map((x,i)=>`<button data-ch="${i}" class="${(Math.floor(i/8)+i%8)%2?'dark':''} ${sel===i?'sel':''}">${x}</button>`).join('');el.querySelectorAll('[data-ch]').forEach(x=>x.onclick=()=>tap(+x.dataset.ch))}
    function tap(i){if(sel<0){if(!b[i]||whitePieces.includes(b[i])!==white)return;sel=i;draw();return}if(i===sel){sel=-1;draw();return}if(!b[i]||whitePieces.includes(b[i])!==white){b[i]=b[sel];b[sel]='';white=!white;sel=-1;$('chStatus').textContent=white?tr('دور الأبيض','White turn'):tr('دور الأسود','Black turn')}else sel=i;draw()}
    draw();$('chReset').onclick=()=>chess(stage);
  }
  function drawGuess(stage){
    const words=['سيارة','قطة','شجرة','منزل','قمر','تفاحة','طائرة'];let word=words[Math.floor(Math.random()*words.length)];
    shell(stage,tr('ارسم وخمّن','Draw & Guess'),`<div class="vxg-stats"><b>${tr('ارسم الكلمة ثم دع صديقك يخمّن','Draw a word for a friend to guess')}</b><span id="dgWord">${tr('الكلمة: ','Word: ')}${word}</span></div><canvas id="dgCanvas" width="600" height="300" class="vxg-canvas"></canvas><div class="vxg-lanes"><button class="btn secondary" id="dgClear">${tr('مسح','Clear')}</button><button class="btn" id="dgNew">${tr('كلمة جديدة','New word')}</button></div><p class="small muted">${tr('الرسم محلي في هذه النسخة؛ مشاركة الرسم عن بعد تتطلب تفعيل غرف اللعب الآمنة.','Drawing is local in this build; remote sharing needs secure game rooms.')}</p>`);
    const c=$('dgCanvas'),ctx=c.getContext('2d');ctx.lineWidth=5;ctx.lineCap='round';let down=false;
    function pos(e){const r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]}
    c.onpointerdown=e=>{down=true;c.setPointerCapture(e.pointerId);let [x,y]=pos(e);ctx.beginPath();ctx.moveTo(x,y)};c.onpointermove=e=>{if(!down)return;let [x,y]=pos(e);ctx.lineTo(x,y);ctx.stroke()};c.onpointerup=()=>down=false;$('dgClear').onclick=()=>ctx.clearRect(0,0,c.width,c.height);$('dgNew').onclick=()=>drawGuess(stage);
  }
  function ludo(stage){
    shell(stage,tr('لودو','Ludo'),`<div class="vxg-stats"><b id="ldStatus">${tr('اضغط النرد','Roll the dice')}</b><span id="ldDice">🎲</span></div><div class="vxg-ludo" id="ldBoard"><div class="ld-home">🔴</div><div class="ld-home">🟢</div><div class="ld-home">🟡</div><div class="ld-home">🔵</div></div><button class="btn" id="ldRoll">${tr('ارمِ النرد','Roll dice')}</button>`);
    let pos=0,turn=0;const colors=['🔴','🟢','🟡','🔵'];$('ldRoll').onclick=()=>{let n=1+Math.floor(Math.random()*6);$('ldDice').textContent='🎲 '+n;pos+=n;$('ldStatus').textContent=pos>=30?tr('فزت في الجولة!','You won the round!'):tr(`تقدمت ${pos} خطوة` ,`Advanced ${pos} steps`);if(pos>=30){score('ludo',pos);pos=0}};
  }
  function mount(key,stage){
    installGameStyles();if(gameOverlay)gameOverlay.remove();
    gameOverlay=document.createElement('section');gameOverlay.id='vxgFullscreen';gameOverlay.setAttribute('role','dialog');gameOverlay.setAttribute('aria-modal','true');
    document.body.append(gameOverlay);document.body.style.overflow='hidden';
    switch(key){case'piano':piano(gameOverlay);break;case'fruit':fruit(gameOverlay);break;case'racing':racer(gameOverlay);break;case'runner':racer(gameOverlay,true);break;case'match3':match3(gameOverlay);break;case'bubble':bubble(gameOverlay);break;case'tic':tic(gameOverlay,true);break;case'tic2':tic(gameOverlay,false);break;case'connect4':connect4(gameOverlay,true);break;case'connect4local':connect4(gameOverlay,false);break;case'chess':chess(gameOverlay);break;case'domino':domino(gameOverlay);break;case'quiz':quiz(gameOverlay);break;case'draw':drawGuess(gameOverlay);break;case'ludo':ludo(gameOverlay);break;default:showHome()}
  }
  window.VYBORA_GAMES={mount,showHome};
})();
