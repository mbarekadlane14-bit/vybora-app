/* VYBORA — Unified Monochrome Icon System (v33)
   A single, consistent, professional SVG/vector icon set for the messaging UI.
   Additive module. Exposes window.VYBORA_ICONS.
   Usage:
     el.innerHTML = VYBORA_ICONS.ico('mic', 18);
     VYBORA_ICONS.set(btn, 'trash', 18);        // replace a button's content
     VYBORA_ICONS.hydrate(root);                // fill [data-ico="name"] placeholders
   All icons are monochrome (currentColor), 24x24 viewBox, consistent stroke. */
(() => {
  'use strict';
  if (window.VYBORA_ICONS) return;

  // Inner markup per icon — viewBox is always 0 0 24 24.
  const I = {
    'back':        '<path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/>',
    'chevron-left':'<path d="M15 5l-7 7 7 7"/>',
    'chevron-right':'<path d="M9 5l7 7-7 7"/>',
    'chevron-down':'<path d="M6 9l6 6 6-6"/>',
    'chevron-up':  '<path d="M6 15l6-6 6 6"/>',
    'search':      '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    'more':        '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    'more-v':      '<circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none"/>',
    'close':       '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
    'plus':        '<path d="M12 5v14"/><path d="M5 12h14"/>',
    'check':       '<path d="M4 12.5l5 5L20 6.5"/>',
    'check-double':'<path d="M3 12l4 4L17 6"/><path d="M11 15.5L12.6 17 22 7.5"/>',
    'clock':       '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
    'phone':       '<path d="M22 16.9v2.6a2 2 0 0 1-2.2 2 19.5 19.5 0 0 1-8.5-3 19.2 19.2 0 0 1-5.9-5.9 19.5 19.5 0 0 1-3-8.6A2 2 0 0 1 4.4 2h2.6a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    'phone-off':   '<path d="M10.7 13.3a16 16 0 0 0 3.4 2.6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2v2.6a2 2 0 0 1-2.2 2 19.5 19.5 0 0 1-8.5-3 19.2 19.2 0 0 1-5.9-5.9 19.5 19.5 0 0 1-3-8.6A2 2 0 0 1 4.4 2h2.6a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9"/><path d="M2 2l20 20"/>',
    'video':       '<rect x="2" y="6" width="13" height="12" rx="2.5"/><path d="M15 10.5l6-3.5v10l-6-3.5"/>',
    'video-off':   '<path d="M15 10.5l6-3.5v10l-3.2-1.9"/><rect x="2" y="6" width="13" height="12" rx="2.5"/><path d="M2 2l20 20"/>',
    'camera':      '<path d="M4 8h2.8l1.6-2.2h7.2L17.2 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/>',
    'screenshot':  '<path d="M4 8V6a2 2 0 0 1 2-2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M20 16v2a2 2 0 0 1-2 2h-2"/><path d="M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3.2"/>',
    'info':        '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    'send':        '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>',
    'mic':         '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/><path d="M9 21h6"/>',
    'mic-off':     '<path d="M15 5a3 3 0 0 0-6 0v4"/><path d="M9 12.5V14a3 3 0 0 0 4.2 2.7"/><path d="M5 11a7 7 0 0 0 10.5 6"/><path d="M12 18v3"/><path d="M9 21h6"/><path d="M3 3l18 18"/>',
    'attach':      '<path d="M21 12.2l-8.2 8.2a5 5 0 0 1-7.1-7.1l7.6-7.6a3.4 3.4 0 0 1 4.8 4.8l-7.8 7.8a1.7 1.7 0 0 1-2.4-2.4l7-7"/>',
    'image':       '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 16l-5-5-6 6-3-3-4 4"/>',
    'file':        '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    'smile':       '<circle cx="12" cy="12" r="9"/><path d="M8.4 14a4.6 4.6 0 0 0 7.2 0"/><path d="M9 9.5h.01"/><path d="M15 9.5h.01"/>',
    'heart':       '<path d="M12 20s-6.6-4.4-9-8.6A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 9 5C18.6 15.6 12 20 12 20z"/>',
    'thumb':       '<path d="M7 11v9H4.5A1.5 1.5 0 0 1 3 18.5V12A1 1 0 0 1 4 11z"/><path d="M7 11l4.3-7.6a2 2 0 0 1 3.5 1.8L13.6 9H19a2 2 0 0 1 2 2.4l-1.2 6A2 2 0 0 1 17.9 19H7"/>',
    'pin':         '<path d="M9.5 4h5"/><path d="M10 4l-.7 6L7.2 12.1a1 1 0 0 0 .7 1.7h8.2a1 1 0 0 0 .7-1.7L14 10l-.7-6"/><path d="M12 14v6"/>',
    'pin-off':     '<path d="M9.5 4h5"/><path d="M10 4l-.7 6L7.2 12.1a1 1 0 0 0 .7 1.7h6"/><path d="M12 14v6"/><path d="M3 3l18 18"/>',
    'bell':        '<path d="M18 8.5a6 6 0 1 0-12 0c0 6.5-2.5 8.5-2.5 8.5h17S18 15 18 8.5"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    'bell-off':    '<path d="M8.7 3.9A6 6 0 0 1 18 8.5c0 2.2.4 4 .9 5.4"/><path d="M5.3 9.4C5.4 14.7 3.5 17 3.5 17h13"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/><path d="M3 3l18 18"/>',
    'archive':     '<rect x="3" y="4" width="18" height="4" rx="1.2"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8"/><path d="M10 12h4"/>',
    'trash':       '<path d="M4 7h16"/><path d="M10 4h4"/><path d="M6.5 7l.9 13a1 1 0 0 0 1 1h7.2a1 1 0 0 0 1-1l.9-13"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    'reply':       '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6v1"/>',
    'forward':     '<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 0 0-6 6v1"/>',
    'copy':        '<rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/>',
    'edit':        '<path d="M4 20h4L20 8l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    'user':        '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    'group':       '<circle cx="9" cy="8" r="3.4"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2a3 3 0 0 1 0 5.6"/><path d="M17.5 14.7A5.5 5.5 0 0 1 21 20"/>',
    'block':       '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
    'download':    '<path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M5 21h14"/>',
    'upload':      '<path d="M12 21V9"/><path d="M7 13l5-5 5 5"/><path d="M5 3h14"/>',
    'speaker':     '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9.2a3.6 3.6 0 0 1 0 5.6"/><path d="M18.6 6.6a7 7 0 0 1 0 10.8"/>',
    'speaker-off': '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 9.5l5 5"/><path d="M21.5 9.5l-5 5"/>',
    'switch-cam':  '<path d="M3 12a9 9 0 0 1 15.2-6.5L21 8"/><path d="M21 3.5V8h-4.5"/><path d="M21 12a9 9 0 0 1-15.2 6.5L3 16"/><path d="M3 20.5V16h4.5"/>',
    'minimize':    '<path d="M6 9l6 6 6-6"/>',
    'link':        '<path d="M9.5 14.5l5-5"/><path d="M10.8 6.8l1.4-1.4a4 4 0 0 1 5.7 5.7l-1.4 1.4"/><path d="M13.2 17.2l-1.4 1.4a4 4 0 0 1-5.7-5.7l1.4-1.4"/>',
    'eye':         '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off':     '<path d="M9.9 5.2A9.6 9.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.9"/><path d="M6.2 6.2A17 17 0 0 0 2 12s3.6 7 10 7a9.5 9.5 0 0 0 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/>',
    'lock':        '<rect x="4" y="10" width="16" height="10" rx="2.2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    'mark-unread': '<circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/>',
    'mark-read':   '<path d="M2 12.5l4.5 4.5L15 8.5"/><path d="M9 15l1.8 1.8L20 8"/>',
    'play':        '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
    'pause':       '<rect x="7" y="5" width="3.4" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.6" y="5" width="3.4" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
    'expand':      '<path d="M4 9V4h5"/><path d="M20 15v5h-5"/><path d="M15 4h5v5"/><path d="M9 20H4v-5"/>',
    'sticker':     '<path d="M22 12A10 10 0 1 1 12 2a10 10 0 0 1 10 10z"/><path d="M22 12H13.5A1.5 1.5 0 0 0 12 13.5V22"/><path d="M14.5 9.5h.01"/><path d="M9.5 9.5h.01"/><path d="M8.5 14a4.4 4.4 0 0 0 5.5.4"/>',
    'bookmark':    '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.2L5 21V4a1 1 0 0 1 1-1z"/>',
    'note':        '<path d="M4 5a2 2 0 0 1 2-2h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M14 3v5h5"/><path d="M8 13h8"/><path d="M8 17h5"/>',
    'folder':      '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'globe':       '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.6 2.6 15.4 0 18"/><path d="M12 3c-2.6 2.6-2.6 15.4 0 18"/>',
    'calendar':    '<rect x="3" y="4.5" width="18" height="16" rx="2.2"/><path d="M3 9.5h18"/><path d="M8 2.5v4"/><path d="M16 2.5v4"/>',
    'palette':     '<path d="M12 3a9 9 0 0 0 0 18c1.4 0 2-1 2-2 0-1.6-1.4-1.8-1.4-3.2 0-1 .8-1.8 1.9-1.8H18a3 3 0 0 0 3-3c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="10.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="7.8" r="1.2" fill="currentColor" stroke="none"/><circle cx="16.3" cy="10.5" r="1.2" fill="currentColor" stroke="none"/>',
    'timer':       '<path d="M9 2h6"/><path d="M12 2v3"/><circle cx="12" cy="13.5" r="8"/><path d="M12 10v4l2.5 1.8"/>',
    'translate':   '<path d="M4 5h9"/><path d="M8.5 3.5V5c0 4-1.6 7.4-4.5 9.5"/><path d="M6.5 9.5C8 12 10.4 13.6 13 14.5"/><path d="M13 21l3.8-9 3.8 9"/><path d="M14.4 17.5h4.8"/>',
    'sparkles':    '<path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z"/><path d="M19 14l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/>',
    'shield':      '<path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4.5"/>',
    'settings':    '<circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a7.9 7.9 0 0 0 0-3l1.9-1.4-2-3.4-2.2.9a7.9 7.9 0 0 0-2.6-1.5L14.2 2h-4l-.3 2.2A7.9 7.9 0 0 0 7.3 5.6l-2.2-.9-2 3.4L5 9.5a7.9 7.9 0 0 0 0 3l-1.9 1.4 2 3.4 2.2-.9a7.9 7.9 0 0 0 2.6 1.5l.3 2.1h4l.3-2.1a7.9 7.9 0 0 0 2.6-1.5l2.2.9 2-3.4z"/>',
    'attachment':  '<path d="M21 12.2l-8.2 8.2a5 5 0 0 1-7.1-7.1l7.6-7.6a3.4 3.4 0 0 1 4.8 4.8l-7.8 7.8a1.7 1.7 0 0 1-2.4-2.4l7-7"/>'
  };
  // Aliases
  I['attach-file'] = I['attach'];
  I['magnifier'] = I['search'];
  I['paperclip'] = I['attach'];
  I['pencil'] = I['edit'];
  I['ban'] = I['block'];
  I['save'] = I['download'];

  function ico(name, size, opts) {
    opts = opts || {};
    const inner = I[name] || I['more'];
    const s = size || 20;
    const sw = opts.stroke || 1.75;
    const cls = 'vy-ico' + (opts.class ? ' ' + opts.class : '');
    return '<svg class="' + cls + '" viewBox="0 0 24 24" width="' + s + '" height="' + s +
      '" fill="none" stroke="currentColor" stroke-width="' + sw +
      '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  // Replace the content of an element with an icon.
  function set(el, name, size, opts) {
    if (!el) return;
    el.innerHTML = ico(name, size, opts);
  }

  // Fill any [data-ico="name"] placeholders (optionally scoped to root).
  function hydrate(root) {
    (root || document).querySelectorAll('[data-ico]').forEach(el => {
      const name = el.getAttribute('data-ico');
      const size = parseInt(el.getAttribute('data-ico-size') || '20', 10);
      el.innerHTML = ico(name, size);
    });
  }

  function names() { return Object.keys(I); }

  window.VYBORA_ICONS = { ico, set, hydrate, names };

  // Shared styling for icons + consistent icon buttons with hover/press + tooltips.
  try {
    if (!document.getElementById('vyIconStyles')) {
      const st = document.createElement('style');
      st.id = 'vyIconStyles';
      st.textContent = `
        .vy-ico{display:inline-block;vertical-align:middle;line-height:0;flex:0 0 auto}
        .vy-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;padding:0;border:0;border-radius:12px;background:transparent;color:var(--muted);cursor:pointer;transition:background .16s ease,color .16s ease,transform .1s ease}
        .vy-iconbtn:hover{background:rgba(var(--accent-rgb),.12);color:var(--accent)}
        .vy-iconbtn:active{transform:scale(.92)}
        .vy-iconbtn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
        .vy-iconbtn.danger:hover{background:rgba(239,68,68,.14);color:#ef4444}
        .vy-iconbtn.active{background:var(--accent);color:#fff}
        @media (pointer:coarse){.vy-iconbtn{width:42px;height:42px}}
      `;
      document.head.appendChild(st);
    }
  } catch (e) { /* styling is best-effort */ }
})();
