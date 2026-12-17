/* VYBORA — Unified Sticker Library (v34)
   Additive module. Exposes window.VYBORA_STICKERS.
   - 130+ ORIGINAL vector stickers (no external/licensed assets).
   - Categories, real-time search (AR / EN / FR), recents, favorites, packs, trending.
   - Used by private messages, group messages, post comments and comment replies.
   Usage:
     VYBORA_STICKERS.open({ onPick(payload) });       // open the picker
     VYBORA_STICKERS.svgFor(id, lang);                // render a sticker to SVG
     VYBORA_STICKERS.get(id);                         // sticker metadata */
(() => {
  'use strict';
  if (window.VYBORA_STICKERS) return;

  /* ------------------------------------------------------------------ */
  /* Palette + primitive component library (all original vector art)    */
  /* ------------------------------------------------------------------ */
  const FACES = ['smile','laugh','love','cry','angry','wow','cool','wink','shy','pray','sad','smirk','sleepy','star','kiss','neutral'];

  const SKINS = [
    ['#8b6eff','#b9a6ff'], ['#7257e8','#a48bff'], ['#ff7ac8','#ffb3e0'],
    ['#39d98a','#93f0c0'], ['#4aa8ff','#9cd0ff'], ['#ffb020','#ffd47a'],
    ['#ff6b8b','#ffa8bd'], ['#22c9d6','#8ee9f1'], ['#f0709b','#ffb0cc'],
    ['#7c8dff','#b7c1ff']
  ];

  // Small original SVG motifs (viewBox 0 0 24 24, drawn within 0..24).
  const MOTIF = {
    heart:   '<path d="M12 21C6 17 3 13.5 3 9.7A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 2.7C21 13.5 18 17 12 21z" fill="#ff4d6d"/>',
    star:    '<path d="M12 2l2.9 6.2 6.6.8-4.9 4.6 1.3 6.5L12 16.9 6.1 20l1.3-6.5L2.5 9l6.6-.8z" fill="#ffd23f"/>',
    flame:   '<path d="M12 2C8 7 6 10 6 14a6 6 0 0 0 12 0c0-2-1-3.5-2-5-.6 1.2-1.6 2-2.6 2.2C14.2 8.6 14 5 12 2z" fill="#ff8a2b"/>',
    diamond: '<path d="M6 3h12l3 6-9 12L3 9z" fill="#5ad1ff" stroke="#2aa8e0" stroke-width="1"/>',
    crown:   '<path d="M3 18h18l-1.5-9-4.5 4L12 6 8.5 13 4 9z" fill="#ffd23f" stroke="#e0ab17"/><rect x="3" y="18" width="18" height="3" rx="1.2" fill="#ffbe0b"/>',
    moon:    '<path d="M20 14A8.5 8.5 0 0 1 10 4a8.5 8.5 0 1 0 10 10z" fill="#ffe08a"/>',
    rose:    '<circle cx="12" cy="12" r="4.4" fill="#ff5d8f"/><circle cx="12" cy="12" r="2.2" fill="#ff97b5"/><path d="M12 16c0 3-2 5-4 5" fill="none" stroke="#2f9e44" stroke-width="1.6"/>',
    gift:    '<rect x="3" y="8" width="18" height="13" rx="1.6" fill="#ff6b8b"/><rect x="3" y="8" width="18" height="4" fill="#ff9ec4"/><rect x="10.6" y="8" width="2.8" height="13" fill="#ffd23f"/><path d="M12 8C10 4 5 4 6 8" fill="#ffd23f"/>',
    balloon: '<ellipse cx="12" cy="9" rx="6" ry="7" fill="#ff6b8b"/><path d="M12 16l-1 3 1 1 1-1z" fill="#c0416a"/>',
    sparkle: '<path d="M12 2l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill="#ffd23f"/>',
    bolt:    '<path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="#ffd23f" stroke="#e0ab17"/>',
    skull:   '<path d="M12 3a8 8 0 0 0-8 8c0 3 2 4 2 6h12c0-2 2-3 2-6a8 8 0 0 0-8-8z" fill="#e9edf5"/><circle cx="9" cy="11" r="2" fill="#2b2b3a"/><circle cx="15" cy="11" r="2" fill="#2b2b3a"/>',
    ring:    '<circle cx="12" cy="14" r="6" fill="none" stroke="#ffd23f" stroke-width="3"/><path d="M9 5l3-3 3 3-3 3z" fill="#5ad1ff"/>',
    cake:    '<rect x="4" y="12" width="16" height="8" rx="1.4" fill="#ff9ec4"/><rect x="4" y="12" width="16" height="3" fill="#ff6b8b"/><rect x="11" y="5" width="2" height="6" fill="#ffd23f"/><circle cx="12" cy="4" r="1.4" fill="#ff8a2b"/>',
    trophy:  '<path d="M7 4h10v3a5 5 0 0 1-10 0z" fill="#ffd23f"/><path d="M5 5H3a4 4 0 0 0 4 4M19 5h2a4 4 0 0 1-4 4" fill="none" stroke="#e0ab17" stroke-width="1.6"/><rect x="9" y="12" width="6" height="4" fill="#ffbe0b"/><rect x="7" y="16" width="10" height="3" rx="1" fill="#e0ab17"/>',
    rocket:  '<path d="M12 2c4 2 5 7 3 12H9C7 9 8 4 12 2z" fill="#e9edf5"/><circle cx="12" cy="8" r="2" fill="#4aa8ff"/><path d="M9 14l-2 6 3-2h4l3 2-2-6z" fill="#ff6b8b"/>',
    paw:     '<circle cx="12" cy="16" r="4" fill="#c98b5a"/><circle cx="7" cy="10" r="2.2" fill="#c98b5a"/><circle cx="11" cy="8" r="2.2" fill="#c98b5a"/><circle cx="15" cy="8" r="2.2" fill="#c98b5a"/><circle cx="19" cy="10" r="2.2" fill="#c98b5a"/>',
    gamepad: '<rect x="3" y="8" width="18" height="9" rx="4" fill="#5b5f7a"/><rect x="6" y="11" width="4" height="1.6" fill="#fff"/><rect x="7.2" y="9.8" width="1.6" height="4" fill="#fff"/><circle cx="16" cy="11" r="1.4" fill="#ff6b8b"/><circle cx="18.4" cy="13" r="1.4" fill="#4aa8ff"/>',
    check:   '<path d="M4 12.5l5 5L20 6.5" fill="none" stroke="#39d98a" stroke-width="3.4" stroke-linecap="round"/>',
    cross:   '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#ff5d6c" stroke-width="3.4" stroke-linecap="round"/>',
    hand:    '<path d="M8 11V5a2 2 0 0 1 4 0v5V4a2 2 0 0 1 4 0v6V6a2 2 0 0 1 4 0v7a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6v-2z" fill="#ffcf9e" stroke="#e0a56a"/>',
    peace:   '<circle cx="12" cy="12" r="9" fill="none" stroke="#7ad9ff" stroke-width="1.6"/><path d="M12 3v18M12 12l-6 7M12 12l6 7" fill="none" stroke="#7ad9ff" stroke-width="1.6"/>',
    orb:     '<circle cx="12" cy="12" r="8" fill="#8b6eff"/><circle cx="9" cy="9" r="3" fill="#c6b6ff" opacity=".8"/><circle cx="15" cy="15" r="2" fill="#5b3fd6" opacity=".6"/>',
    coin:    '<circle cx="12" cy="12" r="9" fill="#ffd23f" stroke="#e0ab17" stroke-width="1.4"/><text x="12" y="16.5" text-anchor="middle" font-size="11" font-weight="800" fill="#a9791a">$</text>',
    eyes:    '<path d="M4 13c2-4 5-4 7 0-2 4-5 4-7 0z" fill="#fff"/><circle cx="8" cy="12" r="1.4" fill="#2b2b3a"/><path d="M13 13c2-4 5-4 7 0-2 4-5 4-7 0z" fill="#fff"/>'
  };

  function motif(key, size) {
    const s = MOTIF[key] || MOTIF.sparkle;
    const k = size / 24;
    return `<g transform="scale(${k})">${s}</g>`;
  }

  function faceGroup(face, skin, cx, cy, rad) {
    const [c1, c2] = SKINS[skin] || SKINS[0];
    const gid = 'vg' + Math.random().toString(36).slice(2, 8);
    let eyes = '', mouth = '', brows = '', blush = '', extra = '';
    switch (face) {
      case 'love':   eyes = '<path d="M-22,-6c-5-6-13-3-13 3 0 5 7 8 13 12 6-4 13-7 13-12 0-6-8-9-13-3z" fill="#ff4d6d" transform="translate(-26,0) scale(.9)"/><path d="M-22,-6c-5-6-13-3-13 3 0 5 7 8 13 12 6-4 13-7 13-12 0-6-8-9-13-3z" fill="#ff4d6d" transform="translate(26,0) scale(.9)"/>'; mouth = '<path d="M-12,16q12,12 24,0" fill="none" stroke="#3a2b3a" stroke-width="3" stroke-linecap="round"/>'; blush = true; break;
      case 'laugh':  eyes = '<path d="M-30,-4q8,-10 16,0" fill="none" stroke="#2b2b3a" stroke-width="3.2" stroke-linecap="round"/><path d="M14,-4q8,-10 16,0" fill="none" stroke="#2b2b3a" stroke-width="3.2" stroke-linecap="round"/>'; mouth = '<path d="M-16,10q16,22 32,0q-16,8 -32,0z" fill="#5a2a3a"/><path d="M-8,14q8,6 16,0" fill="#ff8aa6"/>'; blush = true; break;
      case 'cry':    eyes = '<circle cx="-14" cy="-2" r="3.4" fill="#2b2b3a"/><circle cx="14" cy="-2" r="3.4" fill="#2b2b3a"/>'; mouth = '<path d="M-12,18q12,-12 24,0" fill="none" stroke="#3a2b3a" stroke-width="3" stroke-linecap="round"/>'; extra = '<path d="M-14,2q-2,10 1,16q4,-6 1,-16z" fill="#4aa8ff"/><path d="M14,2q2,10 -1,16q-4,-6 -1,-16z" fill="#4aa8ff"/>'; break;
      case 'angry':  eyes = '<circle cx="-14" cy="0" r="3.2" fill="#2b2b3a"/><circle cx="14" cy="0" r="3.2" fill="#2b2b3a"/>'; brows = '<path d="M-26,-14l16,6M26,-14l-16,6" stroke="#2b2b3a" stroke-width="3.4" stroke-linecap="round"/>'; mouth = '<path d="M-12,20q12,-12 24,0" fill="none" stroke="#3a2b3a" stroke-width="3" stroke-linecap="round"/>'; break;
      case 'wow':    eyes = '<circle cx="-14" cy="-2" r="5" fill="#fff"/><circle cx="-14" cy="-2" r="2.6" fill="#2b2b3a"/><circle cx="14" cy="-2" r="5" fill="#fff"/><circle cx="14" cy="-2" r="2.6" fill="#2b2b3a"/>'; mouth = '<ellipse cx="0" cy="18" rx="8" ry="10" fill="#5a2a3a"/>'; break;
      case 'cool':   eyes = '<rect x="-30" y="-8" width="60" height="14" rx="3" fill="#22223a"/><rect x="-30" y="-8" width="24" height="14" rx="3" fill="#33335a"/>'; mouth = '<path d="M-10,16q10,8 20,0" fill="none" stroke="#3a2b3a" stroke-width="3" stroke-linecap="round"/>'; break;
      case 'wink':   eyes = '<circle cx="-14" cy="-2" r="3.4" fill="#2b2b3a"/><path d="M8,-2q6,-6 12,0" fill="none" stroke="#2b2b3a" stroke-width="3.2" stroke-linecap="round"/>'; mouth = '<path d="M-12,14q12,12 24,0" fill="none" stroke="#3a2b3a" stroke-width="3" stroke-linecap="round"/>'; break;
      case 'shy':    eyes = '<path d="M-20,-4q6,-6 12,0M8,-4q6,-6 12,0" fill="none" stroke="#2b2b3a" stroke-width="3" stroke-linecap="round"/>'; mouth = '<path d="M-6,14h12" stroke="#3a2b3a" stroke-width="3" stroke-linecap="round"/>'; blush = true; break;
      case 'pray':   eyes = '<path d="M-20,-2q6,-8 12,0M8,-2q6,-8 12,0" fill="none" stroke="#2b2b3a" stroke-width="3" stroke-linecap="round"/>'; mouth = '<path d="M-8,14q8,6 16,0" fill="none" stroke="#3a2b3a" stroke-width="2.6" stroke-linecap="round"/>'; break;
      case 'sad':    eyes = '<circle cx="-14" cy="-2" r="3.2" fill="#2b2b3a"/><circle cx="14" cy="-2" r="3.2" fill="#2b2b3a"/>'; brows = '<path d="M-26,-16l16,8M26,-16l-16,8" stroke="#2b2b3a" stroke-width="3" stroke-linecap="round"/>'; mouth = '<path d="M-12,20q12,-12 24,0" fill="none" stroke="#3a2b3a" stroke-width="3" stroke-linecap="round"/>'; break;
      case 'smirk':  eyes = '<circle cx="-14" cy="-2" r="3.2" fill="#2b2b3a"/><circle cx="14" cy="-2" r="3.2" fill="#2b2b3a"/>'; mouth = '<path d="M-12,16q15,-2 22,-10" fill="none" stroke="#3a2b3a" stroke-width="3" stroke-linecap="round"/>'; break;
      case 'sleepy': eyes = '<path d="M-22,-2q8,8 16,0M6,-2q8,8 16,0" fill="none" stroke="#2b2b3a" stroke-width="3" stroke-linecap="round"/>'; mouth = '<ellipse cx="0" cy="16" rx="5" ry="7" fill="#5a2a3a"/>'; break;
      case 'star':   eyes = '<path d="M-14,-10l3,6 7,1-5,5 1,7-6-3-6,3 1-7-5-5 7-1z" fill="#ffd23f"/><path d="M14,-10l3,6 7,1-5,5 1,7-6-3-6,3 1-7-5-5 7-1z" fill="#ffd23f"/>'; mouth = '<path d="M-14,12q14,16 28,0q-14,8 -28,0z" fill="#5a2a3a"/>'; break;
      case 'kiss':   eyes = '<path d="M-20,-4q6,-6 12,0M8,-4q6,-6 12,0" fill="none" stroke="#2b2b3a" stroke-width="3" stroke-linecap="round"/>'; mouth = '<path d="M-8,14q8,10 16,0q-8,4 -16,0z" fill="#ff5d8f"/>'; blush = true; break;
      default:       eyes = '<circle cx="-14" cy="-2" r="3.4" fill="#2b2b3a"/><circle cx="14" cy="-2" r="3.4" fill="#2b2b3a"/>'; mouth = '<path d="M-12,14q12,12 24,0" fill="none" stroke="#3a2b3a" stroke-width="3" stroke-linecap="round"/>';
    }
    const blushMark = blush ? '<ellipse cx="-30" cy="8" rx="7" ry="4.5" fill="#ff7aa2" opacity=".55"/><ellipse cx="30" cy="8" rx="7" ry="4.5" fill="#ff7aa2" opacity=".55"/>' : '';
    return `<defs><radialGradient id="${gid}" cx="35%" cy="28%" r="80%">
        <stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></radialGradient></defs>
      <g transform="translate(${cx},${cy})">
        <ellipse cx="0" cy="${rad + 26}" rx="${rad - 6}" ry="16" fill="rgba(0,0,0,.12)"/>
        <circle r="${rad}" fill="url(#${gid})" stroke="rgba(255,255,255,.35)" stroke-width="2"/>
        <circle cx="${-rad * 0.42}" cy="${-rad * 0.42}" r="${rad * 0.22}" fill="rgba(255,255,255,.35)" opacity=".55"/>
        ${brows}${eyes}${mouth}${blushMark}${extra}
      </g>`;
  }

  /* ------------------------------------------------------------------ */
  /* Sticker metadata (categories + multilingual labels + keywords)     */
  /* ------------------------------------------------------------------ */
  const CATEGORIES = [
    { id: 'love',        ar: 'حب ورومانسية', en: 'Love & Romance',        fr: 'Amour & Romance',      c: [3, 2],   props: ['heart','rose','gift','balloon'], icon: 'heart' },
    { id: 'funny',       ar: 'ضحك وميمز',     en: 'Funny & Memes',         fr: 'Drôle & Mèmes',        c: [4, 5],   props: ['skull','sparkle','eyes','cross'], icon: 'smile' },
    { id: 'reactions',   ar: 'تفاعلات ومشاعر', en: 'Reactions & Emotions', fr: 'Réactions & Émotions', c: [2, 6],   props: ['check','cross','flame','sparkle'], icon: 'thumb' },
    { id: 'greetings',   ar: 'ترحيب',          en: 'Greetings',            fr: 'Salutations',          c: [0, 7],   props: ['sun','moon','peace','heart'], icon: 'hand' },
    { id: 'islamic',     ar: 'إسلامية وعربية', en: 'Islamic & Arabic',     fr: 'Islamique & Arabe',    c: [8, 3],   props: ['moon','star','orb','rose'], icon: 'moon' },
    { id: 'algerian',    ar: 'عبارات جزائرية', en: 'Algerian Expressions', fr: 'Expressions Algériennes', c: [6, 5], props: ['coin','hand','flame','check'], icon: 'flame' },
    { id: 'celebrations',ar: 'احتفالات',       en: 'Celebrations',         fr: 'Célébrations',         c: [5, 2],   props: ['cake','balloon','trophy','gift'], icon: 'trophy' },
    { id: 'cute',        ar: 'شخصيات لطيفة',   en: 'Cute Characters',      fr: 'Personnages Mignons',  c: [0, 6],   props: ['sparkle','heart','rose','star'], icon: 'heart' },
    { id: 'animals',     ar: 'حيوانات',        en: 'Animals',              fr: 'Animaux',              c: [3, 9],   props: ['paw','heart','star','sparkle'], icon: 'paw' },
    { id: 'gaming',      ar: 'ألعاب',          en: 'Gaming',               fr: 'Gaming',               c: [9, 0],   props: ['gamepad','trophy','skull','bolt'], icon: 'gamepad' },
    { id: 'anime',       ar: 'أنمي',           en: 'Anime-inspired',       fr: 'Style Anime',          c: [6, 7],   props: ['bolt','eyes','star','flame'], icon: 'sparkle' },
    { id: 'crystal',     ar: 'كريستال VYBORA', en: 'Crystal Exclusive',    fr: 'Exclusif Cristal',     c: [1, 9],   props: ['diamond','orb','crown','sparkle'], icon: 'diamond' }
  ];

  // Per-category sticker definitions: [ar, en, fr, keywords]
  const DEFS = {
    love: [
      ['قلبي لك','My heart is yours','Mon cœur est à toi','heart love حب'],
      ['أحبك','I love you','Je t\u2019aime','i love you حب amour'],
      ['قبلة لك','A kiss for you','Un bisou','kiss قبلة'],
      ['أنت الأغلى','You are precious','Tu es précieux','precious diamond'],
      ['وردة لك','A rose for you','Une rose pour toi','rose flower وردة'],
      ['غرام','Crush','Béguin','crush cupid'],
      ['قلبي ينبض لك','My heart beats for you','Mon cœur bat pour toi','heartbeat نبض'],
      ['عشق','Passion','Passion','passion عشق'],
      ['ورد أحمر','Red roses','Roses rouges','roses حب'],
      ['همسة حب','A love whisper','Un murmure d\u2019amour','whisper love'],
      ['معًا للأبد','Together forever','Ensemble pour toujours','forever love']
    ],
    funny: [
      ['هههه','Hahaha','Hahaha','laugh haha ضحك'],
      ['قاتلني الضحك','Dying of laughter','Mort de rire','lol laugh'],
      ['نكتة','Just a joke','C\u2019est une blague','joke funny مقلب'],
      ['مجنون','You are crazy','Tu es fou','crazy funny'],
      ['يا رجل','Oh man','Oh là là','funny sweat'],
      ['مصدوم','Shocked','Choqué','shocked wow'],
      ['توقف','Stop it','Arrête','stop funny'],
      ['منقلب','Facepalm','Facepalm','facepalm'],
      ['مهرج','Clown','Clown','clown funny'],
      ['طاح قلبي','My heart dropped','Mon cœur a chuté','oops'],
      ['موقف محرج','Awkward','Gênant','awkward funny']
    ],
    reactions: [
      ['موافق','Agreed','D\u2019accord','like agree موافق'],
      ['ممتاز','Excellent','Excellent','clap bravo ممتاز'],
      ['شكرًا','Thank you','Merci','thanks شكرا merci'],
      ['رائع','Awesome','Génial','fire awesome رائع'],
      ['مبروك','Congrats','Félicitations','congrats مبروك'],
      ['حزين','Sad','Triste','sad حزين'],
      ['غاضب','Angry','En colère','angry غاضب'],
      ['واو','Wow','Waouh','wow'],
      ['أفكر','Thinking','Je réfléchis','think فكر'],
      ['نعم','Yes','Oui','yes نعم'],
      ['لا','No','Non','no لا']
    ],
    greetings: [
      ['مرحبا','Hello','Bonjour','hello مرحبا bonjour'],
      ['صباح الخير','Good morning','Bonjour matin','morning صباح'],
      ['مساء الخير','Good evening','Bonsoir','evening مساء'],
      ['تصبح على خير','Good night','Bonne nuit','night تصبح'],
      ['سلام','Peace','Salut','peace سلام'],
      ['كيف حالك','How are you?','Comment ça va ?','how are you كيف'],
      ['إلى اللقاء','See you','À bientôt','bye وداعا'],
      ['أهلاً وسهلاً','Welcome','Bienvenue','welcome أهلا'],
      ['بالتوفيق','Good luck','Bonne chance','good luck توفيق'],
      ['تصفيق حار','Well done','Bien joué','clap'],
      ['تحية','Greetings','Salutations','hi تحية']
    ],
    islamic: [
      ['بسم الله','In the name of Allah','Au nom d\u2019Allah','bismillah بسم الله'],
      ['الحمد لله','Praise be to Allah','Louange à Allah','alhamdulillah الحمد لله'],
      ['إن شاء الله','God willing','Si Dieu le veut','inshallah إن شاء الله'],
      ['ما شاء الله','Mashallah','Mashallah','mashallah ما شاء الله'],
      ['سبحان الله','Glory be to Allah','Gloire à Allah','subhanallah سبحان الله'],
      ['الله أكبر','Allahu Akbar','Allahu Akbar','takbir الله أكبر'],
      ['جزاك الله خيرًا','May Allah reward you','Qu\u2019Allah te récompense','jazakallah جزاك الله'],
      ['رمضان كريم','Ramadan Kareem','Ramadan Kareem','ramadan رمضان'],
      ['عيد مبارك','Eid Mubarak','Aïd Moubarak','eid عيد'],
      ['اللهم صل على محمد','Peace be upon him','Paix sur lui','salawat الصلاة على النبي'],
      ['لا حول ولا قوة إلا بالله','There is no power but with Allah','Il n\u2019y a de force qu\u2019en Allah','hawqala']
    ],
    algerian: [
      ['صحيت','Thank you (DZ)','Merci (DZ)','sahit dz صحيت شكرا'],
      ['ياخي','Oh wow (DZ)','Oh la (DZ)','yekhi dz ياخي'],
      ['غاية','Great (DZ)','Top (DZ)','ghaya غاية'],
      ['مليح','Good (DZ)','Bien (DZ)','mlih dz مليح'],
      ['راك فالحة','You got this (DZ)','Tu gères (DZ)','falha dz فالحة'],
      ['شباب','Awesome (DZ)','Stylé (DZ)','chbab dz شباب'],
      ['واه','Yeah (DZ)','Ouais (DZ)','wah dz واه'],
      ['لا لا','No no (DZ)','Non non (DZ)','la la dz لا'],
      ['بالزاف','A lot (DZ)','Beaucoup (DZ)','bezzaf dz بالزاف'],
      ['روح','Go (DZ)','Vas-y (DZ)','rouh dz روح'],
      ['كاش','Cash money (DZ)','Cash (DZ)','kache dz كاش']
    ],
    celebrations: [
      ['مبروك!','Congratulations!','Félicitations !','congrats مبروك'],
      ['عيد ميلاد سعيد','Happy birthday','Joyeux anniversaire','birthday عيد ميلاد'],
      ['تهانينا','Best wishes','Meilleurs vœux','cheers تهانينا'],
      ['نجاح','Success','Réussite','success trophy نجاح'],
      ['خطوبة','Engagement','Fiançailles','ring engagement خطوبة'],
      ['تخرج','Graduation','Diplôme','graduation تخرج'],
      ['مولود جديد','New baby','Nouveau-né','baby مولود'],
      ['ترقية','Promotion','Promotion','promotion'],
      ['سنة جديدة','Happy New Year','Bonne année','new year سنة جديدة'],
      ['فوز','Victory','Victoire','win victory فوز'],
      ['احتفال','Celebrate','Célébrer','party celebrate احتفال']
    ],
    cute: [
      ['يحيا','Yay!','Youpi !','cute yay'],
      ['قلب كبير','Big love','Grand amour','cute love'],
      ['دبدوب','Teddy bear','Nounours','teddy cute'],
      ['بريق','Sparkles','Étincelles','sparkle cute'],
      ['ناعم','Soft vibes','Tout doux','soft cute'],
      ['غمزة','Wink','Clin d\u2019œil','wink cute'],
      ['خجول','Shy','Timide','shy cute'],
      ['دلال','Hug','Câlin','hug cute'],
      ['فرو فرو','Fluffy','Fluffy','fluffy cute'],
      ['حلو','Sweet','Sucré','sweet cute'],
      ['مشتاق','Miss you','Tu me manques','miss you cute']
    ],
    animals: [
      ['قطة','Cat','Chat','cat قط'],
      ['كلب','Dog','Chien','dog كلب'],
      ['أرنب','Rabbit','Lapin','rabbit أرنب'],
      ['باندا','Panda','Panda','panda'],
      ['أسد','Lion','Lion','lion أسد'],
      ['دب','Bear','Ours','bear دب'],
      ['ضفدع','Frog','Grenouille','frog ضفدع'],
      ['بومة','Owl','Hibou','owl بومة'],
      ['دلفين','Dolphin','Dauphin','dolphin'],
      ['فراشة','Butterfly','Papillon','butterfly'],
      ['حصان','Horse','Cheval','horse حصان']
    ],
    gaming: [
      ['جي جي','Good game','Bien joué','gg good game'],
      ['فوز!','Win!','Victoire !','win gg فوز'],
      ['هزيمة','Defeat','Défaite','lose gg هزيمة'],
      ['شعلان','On fire','En feu','fire gg'],
      ['نوب','Noob','Noob','noob'],
      ['برو','Pro player','Pro','pro'],
      ['مستوى جديد','Level up','Niveau supérieur','level up'],
      ['هيا نلعب','Let\u2019s play','On joue','lets play'],
      ['الزعيم','Boss fight','Boss','boss'],
      ['أفضل لاعب','MVP','MVP','mvp'],
      ['مباراة ثانية','Rematch','Revanche','rematch']
    ],
    anime: [
      ['سينباي','Senpai','Senpai','senpai anime'],
      ['قوة','Power up','Puissance','power anime'],
      ['مصدوم','Shocked','Choqué','shock anime'],
      ['متوتر','Nervous','Nerveux','sweat anime'],
      ['مقاتل','Fighter','Combattant','fighter anime'],
      ['نظرة قوية','Intense gaze','Regard intense','gaze anime'],
      ['إعجاب','Anime crush','Crush anime','anime love'],
      ['انحناء','Respectful bow','Salut anime','bow anime'],
      ['مستحيل','No way','Pas possible','no anime'],
      ['في الانتظار','Waiting','J\u2019attends','waiting anime'],
      ['انتصار','Shounen win','Victoire','shounen win season']
    ],
    crystal: [
      ['كريستال','Crystal','Cristal','crystal vybora diamond'],
      ['VYBORA','VYBORA','VYBORA','vybora brand'],
      ['برّاق','Dazzling','Éblouissant','dazzle crystal'],
      ['فخم','Premium','Premium','premium vybora'],
      ['نجمة','Superstar','Superstar','star crystal'],
      ['ماسة القلب','Diamond heart','Cœur de diamant','diamond heart'],
      ['لمعان','Shine bright','Brille','shine crystal'],
      ['تاج','Crown','Couronne','crown crystal'],
      ['ملكي','Royal','Royal','royal vybora'],
      ['سحري','Magical','Magique','magic crystal'],
      ['انطلاقة','Go VYBORA','Go VYBORA','vybora rocket go']
    ]
  };

  const STICKERS = [];
  const BY_ID = {};
  const FACE_BY_CAT = {
    love: ['love','kiss','wink','shy','smile'], funny: ['laugh','smirk','wow','neutral','sad'],
    reactions: ['smile','cool','pray','angry','cry'], greetings: ['smile','wink','pray','laugh','neutral'],
    islamic: ['pray','smile','shy','neutral','smile'], algerian: ['laugh','cool','smirk','wow','smile'],
    celebrations: ['laugh','star','wow','smile','cool'], cute: ['shy','love','wink','kiss','sleepy'],
    animals: ['smile','wow','sleepy','laugh','neutral'], gaming: ['cool','laugh','angry','star','smirk'],
    anime: ['shy','star','wow','wink','cool'], crystal: ['star','cool','love','wink','smile']
  };

  CATEGORIES.forEach((cat, ci) => {
    const defs = DEFS[cat.id] || [];
    defs.forEach((d, i) => {
      const face = (FACE_BY_CAT[cat.id] || FACES)[i % (FACE_BY_CAT[cat.id] || FACES).length];
      const skin = (cat.c[0] + i) % SKINS.length;
      const skin2 = cat.c[1];
      const prop = cat.props[i % cat.props.length];
      const id = cat.id + '_' + i;
      const s = {
        id, cat: cat.id, face, skin, skin2, prop, emoji: '',
        ar: d[0], en: d[1], fr: d[2],
        kw: ((d[3] || '') + ' ' + cat.ar + ' ' + cat.en + ' ' + cat.fr).toLowerCase()
      };
      STICKERS.push(s);
      BY_ID[id] = s;
    });
  });

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

  function svgFor(id, lang) {
    const s = BY_ID[id];
    if (!s) return '';
    const cat = CATEGORIES.find(c => c.id === s.cat) || CATEGORIES[0];
    const [c1, c2] = SKINS[s.skin] || SKINS[0];
    const cap = lang === 'ar' ? s.ar : (lang === 'fr' ? s.fr : s.en);
    const rtl = (lang === 'ar');
    const gid = 'sb' + Math.random().toString(36).slice(2, 8);
    return `<svg viewBox="0 0 240 240" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(cap)}">
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${c1}" stop-opacity=".22"/>
          <stop offset="1" stop-color="${c2}" stop-opacity=".14"/>
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="232" height="232" rx="34" fill="url(#${gid})" stroke="rgba(255,255,255,.14)" stroke-width="2"/>
      ${faceGroup(s.face, s.skin, 120, 104, 56)}
      <g transform="translate(186,182)">${motif(s.prop, 44)}</g>
      <g transform="translate(46,182)">${motif(cat.props[0], 34)}</g>
      <text x="120" y="222" text-anchor="middle" font-size="19" font-weight="800"
        font-family="'Segoe UI','Noto Sans Arabic',system-ui,sans-serif"
        fill="currentColor" direction="${rtl ? 'rtl' : 'ltr'}">${esc(cap)}</text>
    </svg>`;
  }

  /* ------------------------------------------------------------------ */
  /* Persistence (recents / favorites / packs)                          */
  /* ------------------------------------------------------------------ */
  const LS_REC = 'vybora_sticker_recents';
  const LS_FAV = 'vybora_sticker_favs';
  const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(d)); } catch { return d; } };
  const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
  let recents = readJSON(LS_REC, []);
  let favs = readJSON(LS_FAV, []);

  function pushRecent(id) {
    recents = [id].concat(recents.filter(x => x !== id)).slice(0, 24);
    writeJSON(LS_REC, recents);
  }
  function toggleFav(id) {
    if (favs.includes(id)) favs = favs.filter(x => x !== id);
    else favs = [id].concat(favs).slice(0, 200);
    writeJSON(LS_FAV, favs);
    return favs.includes(id);
  }

  /* ------------------------------------------------------------------ */
  /* Search (AR / EN / FR)                                              */
  /* ------------------------------------------------------------------ */
  function search(q) {
    const s = String(q || '').trim().toLowerCase();
    if (!s) return [];
    const terms = s.split(/\s+/);
    return STICKERS.filter(st => terms.every(term => st.kw.includes(term) || st.id.includes(term)));
  }

  /* ------------------------------------------------------------------ */
  /* Picker UI                                                          */
  /* ------------------------------------------------------------------ */
  let overlay = null;
  let onPickCb = null;
  let activeCat = 'all';
  let query = '';

  function lang() { return document.documentElement.lang || 'en'; }
  function lbl(o) { const l = lang(); return o[l] || o.en; }

  function tr(key, fb) {
    try { return (window.VYBORA_I18N && window.VYBORA_I18N.t(key, lang())) || fb; } catch { return fb; }
  }

  function close() {
    if (overlay) { overlay.remove(); overlay = null; }
    document.removeEventListener('keydown', onKey);
  }
  function onKey(e) { if (e.key === 'Escape') close(); }

  function ensureStyles() {
    if (document.getElementById('vyStickerStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyStickerStyles';
    st.textContent = `
      .vy-st-overlay{position:fixed;inset:0;z-index:2147483200;background:rgba(8,8,18,.5);display:flex;align-items:flex-end;justify-content:center;backdrop-filter:blur(2px)}
      @media(min-width:760px){.vy-st-overlay{align-items:center}}
      .vy-st-panel{width:100%;max-width:560px;max-height:82vh;display:flex;flex-direction:column;background:var(--surface,#1b1b28);color:var(--text,#fff);border-radius:22px 22px 0 0;border:1px solid var(--line,#2c2c3d);overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.45)}
      @media(min-width:760px){.vy-st-panel{border-radius:22px}}
      .vy-st-head{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--line,#2c2c3d)}
      .vy-st-head b{flex:1;font-size:15px}
      .vy-st-search{display:flex;align-items:center;gap:8px;flex:1;background:var(--surface2,#23232f);border:1px solid var(--line,#2c2c3d);border-radius:14px;padding:7px 11px}
      .vy-st-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:inherit;font-size:13.5px}
      .vy-st-tabs{display:flex;gap:6px;overflow-x:auto;padding:9px 12px;scrollbar-width:none;border-bottom:1px solid var(--line,#2c2c3d)}
      .vy-st-tabs::-webkit-scrollbar{display:none}
      .vy-st-tab{flex:0 0 auto;padding:6px 12px;border-radius:999px;background:var(--surface2,#23232f);color:var(--muted,#9aa);font-size:12px;font-weight:700;border:1px solid transparent}
      .vy-st-tab.active{background:var(--accent,#7257e8);color:#fff}
      .vy-st-body{flex:1;overflow-y:auto;padding:10px 12px 16px}
      .vy-st-sec-title{font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:var(--accent,#7257e8);margin:10px 4px 6px}
      .vy-st-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}
      .vy-st-cell{position:relative;aspect-ratio:1;border-radius:16px;background:var(--surface2,#23232f);border:1px solid var(--line,#2c2c3d);overflow:hidden;cursor:pointer;transition:transform .12s}
      .vy-st-cell:hover{transform:translateY(-2px);border-color:var(--accent,#7257e8)}
      .vy-st-cell svg{display:block;width:100%;height:100%;color:var(--text,#fff)}
      .vy-st-fav{position:absolute;top:3px;inset-inline-end:3px;width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,.32);color:#fff;display:grid;place-items:center;font-size:12px;opacity:0;transition:opacity .15s}
      .vy-st-cell:hover .vy-st-fav{opacity:1}
      .vy-st-fav.on{opacity:1;color:#ff5d8f}
      .vy-st-empty{text-align:center;color:var(--muted,#9aa);padding:26px 10px;font-size:13px}
      .vy-st-foot{padding:8px 12px calc(8px + env(safe-area-inset-bottom));border-top:1px solid var(--line,#2c2c3d);display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--muted,#9aa)}
    `;
    document.head.appendChild(st);
  }

  function cellsFor(list) {
    return list.map(s => `
      <div class="vy-st-cell" data-id="${s.id}" title="${esc(lbl(s))}">
        <button type="button" class="vy-st-fav ${favs.includes(s.id) ? 'on' : ''}" data-fav="${s.id}" aria-label="fav">♥</button>
        ${svgFor(s.id, lang())}
      </div>`).join('');
  }

  function render() {
    if (!overlay) return;
    const body = overlay.querySelector('.vy-st-body');
    const l = lang();
    let html = '';
    if (query.trim()) {
      const res = search(query);
      html = res.length
        ? `<div class="vy-st-sec-title">${esc(tr('stickerResults', 'Results'))} (${res.length})</div><div class="vy-st-grid">${cellsFor(res)}</div>`
        : `<div class="vy-st-empty">${esc(tr('stickerNoResults', 'No stickers found'))}</div>`;
    } else if (activeCat === 'all') {
      if (recents.length) html += `<div class="vy-st-sec-title">${esc(tr('stickerRecent', 'Recent'))}</div><div class="vy-st-grid">${cellsFor(recents.map(id => BY_ID[id]).filter(Boolean))}</div>`;
      if (favs.length) html += `<div class="vy-st-sec-title">${esc(tr('stickerFavorites', 'Favorites'))}</div><div class="vy-st-grid">${cellsFor(favs.map(id => BY_ID[id]).filter(Boolean))}</div>`;
      html += `<div class="vy-st-sec-title">${esc(tr('stickerTrending', 'Trending'))}</div><div class="vy-st-grid">${cellsFor(STICKERS.slice(0, 12))}</div>`;
      CATEGORIES.forEach(c => {
        const list = STICKERS.filter(s => s.cat === c.id);
        html += `<div class="vy-st-sec-title">${esc(lbl(c))}</div><div class="vy-st-grid">${cellsFor(list)}</div>`;
      });
    } else if (activeCat === 'fav') {
      html = favs.length ? `<div class="vy-st-grid">${cellsFor(favs.map(id => BY_ID[id]).filter(Boolean))}</div>` : `<div class="vy-st-empty">${esc(tr('stickerFavorites', 'Favorites'))}</div>`;
    } else {
      const cat = CATEGORIES.find(c => c.id === activeCat);
      html = cat ? `<div class="vy-st-sec-title">${esc(lbl(cat))}</div><div class="vy-st-grid">${cellsFor(STICKERS.filter(s => s.cat === cat.id))}</div>` : '';
    }
    body.innerHTML = html;
    body.onclick = (e) => {
      const favBtn = e.target.closest('[data-fav]');
      if (favBtn) {
        e.stopPropagation();
        toggleFav(favBtn.getAttribute('data-fav'));
        favBtn.classList.toggle('on');
        return;
      }
      const cell = e.target.closest('[data-id]');
      if (cell) {
        const id = cell.getAttribute('data-id');
        pushRecent(id);
        if (typeof onPickCb === 'function') {
          const s = BY_ID[id];
          onPickCb({ id, sticker: s, svg: svgFor(id, lang()), cat: s.cat, label: lbl(s) });
        }
        close();
      }
    };
  }

  function open(opts) {
    opts = opts || {};
    onPickCb = opts.onPick || null;
    ensureStyles();
    if (overlay) close();
    overlay = document.createElement('div');
    overlay.className = 'vy-st-overlay';
    overlay.innerHTML = `
      <div class="vy-st-panel" role="dialog" aria-label="Stickers">
        <div class="vy-st-head">
          <b>${esc(tr('stickers', 'Stickers'))}</b>
          <div class="vy-st-search">
            ${(window.VYBORA_ICONS ? window.VYBORA_ICONS.ico('search', 16) : '')}
            <input type="search" placeholder="${esc(tr('searchStickers', 'Search stickers…'))}" aria-label="search">
          </div>
          <button type="button" class="vy-iconbtn" data-close>${(window.VYBORA_ICONS ? window.VYBORA_ICONS.ico('close', 18) : '✕')}</button>
        </div>
        <div class="vy-st-tabs"></div>
        <div class="vy-st-body"></div>
        <div class="vy-st-foot"><span>${STICKERS.length}+ ${esc(tr('stickers', 'stickers'))}</span><span>VYBORA</span></div>
      </div>`;
    document.body.appendChild(overlay);

    const tabs = overlay.querySelector('.vy-st-tabs');
    const tabDefs = [{ id: 'all', label: tr('stickerAll', 'All') }, { id: 'fav', label: tr('stickerFavorites', 'Favorites') }]
      .concat(CATEGORIES.map(c => ({ id: c.id, label: lbl(c) })));
    tabs.innerHTML = tabDefs.map(t => `<button type="button" class="vy-st-tab ${t.id === activeCat ? 'active' : ''}" data-cat="${t.id}">${esc(t.label)}</button>`).join('');
    tabs.onclick = (e) => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      activeCat = b.getAttribute('data-cat');
      query = '';
      const inp = overlay.querySelector('.vy-st-search input');
      if (inp) inp.value = '';
      tabs.querySelectorAll('.vy-st-tab').forEach(x => x.classList.toggle('active', x === b));
      render();
    };
    const inp = overlay.querySelector('.vy-st-search input');
    let timer = null;
    inp.oninput = () => {
      clearTimeout(timer);
      const v = inp.value;
      timer = setTimeout(() => { query = v; render(); }, 120);
    };
    overlay.querySelector('[data-close]').onclick = close;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
    render();
    setTimeout(() => { try { inp.focus(); } catch { } }, 60);
  }

  /* ------------------------------------------------------------------ */
  /* Bridge install                                                     */
  /* ------------------------------------------------------------------ */
  function install(bridge) {
    BR = bridge || window.VYBORA_BRIDGE;
    // Dispatch due scheduled messages best-effort when the app loads.
    try { if (BR && BR.api) BR.api('/rest/v1/rpc/vybora_dispatch_due_scheduled_messages', { method: 'POST', body: '{}' }).catch(() => { }); } catch { }
  }
  let BR = null;

  window.VYBORA_STICKERS = {
    install, open, close, search, svgFor, toggleFav,
    get: (id) => BY_ID[id] || null,
    CATEGORIES: CATEGORIES.map(c => ({ id: c.id, ar: c.ar, en: c.en, fr: c.fr })),
    list: () => STICKERS.slice(),
    get recents() { return recents.slice(); },
    get favorites() { return favs.slice(); },
    count: () => STICKERS.length
  };

  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
