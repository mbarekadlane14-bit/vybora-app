/* VYBORA Real-Time Global Search (Profiles, Posts, Media, Keywords) */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';

  let timer = null;
  let lastQuery = '';
  let seq = 0;
  let activeTab = 'all';
  let cache = null;

  function extractKeywords(q, people, posts) {
    const qLower = q.toLowerCase();
    const seen = new Map();
    const addKw = (word, boost = 1) => {
      const clean = String(word || '').replace(/[.,!?;:"'()\[\]{}<>«»]/g, '').trim();
      if (clean.length < 2) return;
      const key = clean.toLowerCase();
      seen.set(key, { label: clean, score: (seen.get(key)?.score || 0) + boost });
    };
    posts.forEach(p => {
      const txt = String(p.content || '');
      (txt.match(/#[\p{L}\p{N}_-]+/gu) || []).forEach(tag => addKw(tag, 4));
      txt.split(/\s+/).forEach(w => { if (w.toLowerCase().includes(qLower)) addKw(w, 2); });
      if (p.location && p.location.toLowerCase().includes(qLower)) addKw(p.location, 3);
      if (p.feeling && p.feeling.toLowerCase().includes(qLower)) addKw(p.feeling, 2);
    });
    people.forEach(u => {
      if (u.location && u.location.toLowerCase().includes(qLower)) addKw(u.location, 2);
      if (u.username && u.username.toLowerCase().includes(qLower)) addKw('@' + u.username, 3);
      String(u.bio || '').split(/\s+/).forEach(w => {
        if (w.startsWith('#') || w.toLowerCase().includes(qLower)) addKw(w, 2);
      });
    });
    return [...seen.values()].sort((a, b) => b.score - a.score).slice(0, 18).map(x => x.label);
  }

  function install(bridge) {
    if (!bridge || bridge._searchInstalled) return;
    bridge._searchInstalled = true;

    const $ = id => document.getElementById(id);
    const { state, safe, tr, modal, vyAvatar, vyProfileLink, vyLoadProfileMap, vyBadgeIf } = bridge;

    // Social action labels for search-result rows (Follow / Add friend / Message).
    const SOC = {
      ar: { follow: 'متابعة', addFriend: 'إضافة صديق', message: 'مراسلة' },
      en: { follow: 'Follow', addFriend: 'Add friend', message: 'Message' },
      fr: { follow: 'Suivre', addFriend: 'Ajouter', message: 'Message' },
      tr: { follow: 'Takip et', addFriend: 'Arkadaş ekle', message: 'Mesaj' }
    }[String(document.documentElement.lang || 'en').slice(0, 2)] || { follow: 'Follow', addFriend: 'Add friend', message: 'Message' };

    async function querySupabase(path) {
      if (typeof bridge.api === 'function') return bridge.api(path);
      const token = state.session?.access_token || SUPABASE_KEY;
      const res = await fetch(SUPABASE_URL + path, {
        headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
      });
      const data = await res.json().catch(() => []);
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);
      return data;
    }

    function renderView(q, data) {
      const box = $('searchResults');
      if (!box || !data) return;
      const { people, posts, photos, keywords } = data;
      const tab = activeTab;
      const tabs = [
        ['all', `${tr('searchAll')} (${people.length + posts.length + photos.length + keywords.length})`],
        ['users', `👥 ${tr('searchUsers')} (${people.length})`],
        ['posts', `📝 ${tr('searchPosts')} (${posts.length})`],
        ['photos', `🖼️ ${tr('searchPhotos')} (${photos.length})`],
        ['keywords', `🏷️ ${tr('searchKeywords')} (${keywords.length})`]
      ];

      const usersHtml = `<section><h3>👥 ${safe(tr('searchUsers'))} (${people.length})</h3>${
        people.map(p => `<div class="person">${vyAvatar(p.avatar_url, p.full_name, p.id)}<div class="meta">${vyProfileLink(p.id, `<b>${safe(p.full_name || p.username || 'VYBORA User')}</b>`)}${vyBadgeIf ? vyBadgeIf(p) : ''}<small class="muted">${safe(p.username ? '@' + p.username : '')}${p.location ? ' · ' + safe(p.location) : ''}${p.bio ? ' · ' + safe(p.bio.slice(0, 60)) : ''}</small></div><button class="btn secondary" data-profile-id="${safe(p.id)}">${safe(tr('view'))}</button><div class="vy-social-actions"><button type="button" class="btn" data-vx-stranger-follow="${safe(p.id)}">${safe(SOC.follow)}</button><button type="button" class="btn secondary" data-vx-add="${safe(p.id)}">${safe(SOC.addFriend)}</button><button type="button" class="btn secondary" data-vx-msg="${safe(p.id)}" data-name="${safe(p.full_name || p.username || '')}">${safe(SOC.message)}</button></div></div>`).join('')
        || `<p class="muted">${safe(tr('noUsersFound'))}</p>`
      }</section>`;

      const postsHtml = `<section><h3>📝 ${safe(tr('searchPosts'))} (${posts.length})</h3>${
        posts.map(p => {
          const pr = p.profiles || {};
          const author = pr.full_name || 'VYBORA member';
          const img = p.image_url || (p.media_type !== 'video' ? p.media_url : '');
          const vid = p.video_url || (p.media_type === 'video' ? p.media_url : '');
          return `<article class="card vy-search-post"><div class="post-head">${vyAvatar(pr.avatar_url, author, p.user_id)}<div class="meta">${vyProfileLink(p.user_id, `<b>${safe(author)}</b>`)}${vyBadgeIf ? vyBadgeIf(pr) : ''}<div class="small muted">${p.created_at ? new Date(p.created_at).toLocaleString() : ''}${p.location ? ' · ' + safe(p.location) : ''}</div></div></div>${p.content ? `<p dir="auto">${safe(p.content)}</p>` : ''}${img ? `<img src="${safe(img)}" loading="lazy" alt="">` : ''}${vid ? `<video src="${safe(vid)}" controls playsinline loading="lazy"></video>` : ''}</article>`;
        }).join('')
        || `<p class="muted">${safe(tr('noPostsFound'))}</p>`
      }</section>`;

      const photosHtml = `<section><h3>🖼️ ${safe(tr('searchPhotos'))} (${photos.length})</h3>${
        photos.length
          ? `<div class="vy-photo-grid">${photos.map(ph => {
              const src = ph.image_url || ph.media_url || ph.video_url;
              const isVid = ph.media_type === 'video' || !!ph.video_url;
              return `<div class="vy-photo-card" data-photo-idx="${safe(ph.id)}">${isVid ? `<video src="${safe(src)}" muted playsinline preload="metadata"></video>` : `<img src="${safe(src)}" loading="lazy" alt="">`}<small>${safe(ph.content || ph.text_content || ph.profiles?.full_name || 'VYBORA')}</small></div>`;
            }).join('')}</div>`
          : `<p class="muted">${safe(tr('noPhotosFound'))}</p>`
      }</section>`;

      const keywordsHtml = `<section><h3>🏷️ ${safe(tr('searchKeywords'))} (${keywords.length})</h3>${
        keywords.length
          ? `<div class="vy-keyword-list">${keywords.map(k => `<button type="button" class="vy-keyword-chip" data-kw="${safe(k)}">${safe(k)}</button>`).join('')}</div>`
          : `<p class="muted">${safe(tr('noKeywordsFound'))}</p>`
      }</section>`;

      box.classList.remove('empty');
      box.innerHTML = `<div class="vy-search-tabs">${tabs.map(([id, lbl]) => `<button type="button" class="vy-search-tab ${tab === id ? 'active' : ''}" data-stab="${id}">${safe(lbl)}</button>`).join('')}</div><div class="vy-search-groups">${
        tab === 'all' ? usersHtml + postsHtml + photosHtml + keywordsHtml
          : tab === 'users' ? usersHtml
          : tab === 'posts' ? postsHtml
          : tab === 'photos' ? photosHtml
          : keywordsHtml
      }</div>`;

      box.querySelectorAll('[data-stab]').forEach(b => {
        b.onclick = () => { activeTab = b.dataset.stab; renderView(q, data); };
      });
      box.querySelectorAll('[data-kw]').forEach(b => {
        b.onclick = () => {
          const kw = b.dataset.kw;
          const inp = $('globalSearch');
          if (inp) inp.value = kw;
          lastQuery = '';
          runSearch(kw, { force: true });
        };
      });
      box.querySelectorAll('[data-photo-idx]').forEach(card => {
        card.onclick = () => {
          const item = photos.find(x => String(x.id) === card.dataset.photoIdx);
          if (!item) return;
          const src = item.image_url || item.media_url || item.video_url;
          const isVid = item.media_type === 'video' || !!item.video_url;
          modal(`<div class="modal-head"><h3>${safe(item.profiles?.full_name || 'VYBORA')}</h3><button class="iconbtn" type="button" onclick="closeModal()">×</button></div>${isVid ? `<video src="${safe(src)}" controls style="width:100%;max-height:70vh;border-radius:12px;margin-top:10px"></video>` : `<img src="${safe(src)}" style="width:100%;max-height:70vh;object-fit:contain;border-radius:12px;margin-top:10px">`}${item.content ? `<p dir="auto">${safe(item.content)}</p>` : ''}`);
        };
      });
    }

    async function runSearch(rawQ, { force = false } = {}) {
      const q = String(rawQ || '').trim();
      const box = $('searchResults');
      if (!q) {
        lastQuery = '';
        cache = null;
        if (box) {
          box.classList.add('empty');
          box.textContent = tr('searchEmptyHint');
        }
        return;
      }
      if (!force && q === lastQuery && cache) return;
      lastQuery = q;
      const mySeq = ++seq;
      if (state.page !== 'search') bridge.navigate('search');
      if (box) {
        box.classList.remove('empty');
        box.innerHTML = `<div class="empty">${safe(tr('searching'))}</div>`;
      }

      try {
        const clean = q.replace(/[%()*,"'\\]/g, ' ').trim() || q;
        const enc = encodeURIComponent(clean);
        const mediaKeywords = /^(photo|photos|pic|pics|image|images|video|videos|media|صورة|صور|فيديو|مقطع|وسائط|foto|resim|vidéo)$/i.test(clean);

        const peopleReq = querySupabase(`/rest/v1/profiles?or=(full_name.ilike.*${enc}*,username.ilike.*${enc}*,bio.ilike.*${enc}*,location.ilike.*${enc}*)&select=id,full_name,username,avatar_url,bio,location,is_verified&limit=25`)
          .catch(() => querySupabase(`/rest/v1/profiles?full_name=ilike.*${enc}*&select=id,full_name,avatar_url,bio&limit=25`))
          .catch(() => []);

        const postsReq = querySupabase(`/rest/v1/posts?or=(content.ilike.*${enc}*,location.ilike.*${enc}*,feeling.ilike.*${enc}*)&is_archived=eq.false&select=id,user_id,content,image_url,video_url,media_url,media_type,location,feeling,created_at&order=created_at.desc&limit=40`)
          .catch(() => querySupabase(`/rest/v1/posts?content=ilike.*${enc}*&select=id,user_id,content,image_url,video_url,media_url,media_type,created_at&order=created_at.desc&limit=40`))
          .catch(() => []);

        const mediaReq = (mediaKeywords
          ? querySupabase(`/rest/v1/posts?or=(media_url.not.is.null,image_url.not.is.null,video_url.not.is.null)&is_archived=eq.false&select=id,user_id,content,image_url,video_url,media_url,media_type,location,created_at&order=created_at.desc&limit=30`)
          : querySupabase(`/rest/v1/posts?and=(or(content.ilike.*${enc}*,location.ilike.*${enc}*,media_url.ilike.*${enc}*,image_url.ilike.*${enc}*,video_url.ilike.*${enc}*),or(media_url.not.is.null,image_url.not.is.null,video_url.not.is.null))&is_archived=eq.false&select=id,user_id,content,image_url,video_url,media_url,media_type,location,created_at&order=created_at.desc&limit=30`)
        ).catch(() => querySupabase(`/rest/v1/posts?and=(content.ilike.*${enc}*,or(media_url.not.is.null,image_url.not.is.null))&select=id,user_id,content,image_url,video_url,media_url,media_type,created_at&order=created_at.desc&limit=30`))
         .catch(() => []);

        const storiesReq = (mediaKeywords
          ? querySupabase(`/rest/v1/stories?media_url=not.is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=id,user_id,text_content,media_url,media_type,created_at&order=created_at.desc&limit=15`)
          : querySupabase(`/rest/v1/stories?text_content=ilike.*${enc}*&media_url=not.is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=id,user_id,text_content,media_url,media_type,created_at&order=created_at.desc&limit=15`)
        ).catch(() => []);

        const [peopleRaw, postsRaw, mediaRaw, storiesRaw] = await Promise.all([peopleReq, postsReq, mediaReq, storiesReq]);
        if (mySeq !== seq) return;

        const people = Array.isArray(peopleRaw) ? peopleRaw : [];
        const posts = await vyLoadProfileMap(Array.isArray(postsRaw) ? postsRaw : []);
        const mediaMapped = await vyLoadProfileMap(Array.isArray(mediaRaw) ? mediaRaw : []);
        const storiesMapped = await vyLoadProfileMap(Array.isArray(storiesRaw) ? storiesRaw : []);
        if (mySeq !== seq) return;

        const photoMap = new Map();
        [...posts, ...mediaMapped].forEach(p => {
          const src = p.image_url || p.media_url || p.video_url;
          if (src && !photoMap.has('p-' + p.id)) photoMap.set('p-' + p.id, p);
        });
        storiesMapped.forEach(s => {
          if (s.media_url && !photoMap.has('s-' + s.id)) {
            photoMap.set('s-' + s.id, { ...s, id: 'story-' + s.id, content: s.text_content || '' });
          }
        });

        const photos = [...photoMap.values()];
        const keywords = extractKeywords(clean, people, posts);
        cache = { people, posts, photos, keywords };
        renderView(q, cache);
      } catch (err) {
        if (mySeq !== seq) return;
        if (box) box.textContent = err.message;
        lastQuery = '';
      }
    }

    const input = $('globalSearch');
    if (input) {
      // Replace inline search listeners cleanly using capture/cloned node or flag
      const fresh = input.cloneNode(true);
      fresh.value = input.value;
      input.parentNode.replaceChild(fresh, input);
      fresh.addEventListener('input', e => {
        clearTimeout(timer);
        const q = e.target.value.trim();
        if (!q) {
          lastQuery = '';
          cache = null;
          if (state.page === 'search' && $('searchResults')) {
            $('searchResults').classList.add('empty');
            $('searchResults').textContent = tr('searchEmptyHint');
          }
          return;
        }
        timer = setTimeout(() => runSearch(q), 280);
      });
      fresh.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          clearTimeout(timer);
          runSearch(e.target.value, { force: true });
        }
      });
    }

    window.VYBORA_SEARCH.run = runSearch;
    window.VYBORA_SEARCH.rerenderIfActive = () => {
      if (state.page === 'search' && cache && lastQuery) {
        renderView(lastQuery, cache);
      }
    };
  }

  window.VYBORA_SEARCH = {
    install,
    run: () => {},
    rerenderIfActive: () => {}
  };
})();
