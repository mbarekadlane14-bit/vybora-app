/* VYBORA Mobile Responsive Layout, OTP Stacking, Searchbar & AI Icon Cleanup */
(() => {
  'use strict';

  function injectLayoutStyles() {
    if (document.getElementById('vyLayoutFixStyles')) return;
    const style = document.createElement('style');
    style.id = 'vyLayoutFixStyles';
    style.textContent = `
      /* Clean stacked email + Send Code above 8 OTP boxes */
      #vyOfficialSignup .vy-su-email-row {
        display: flex !important;
        flex-direction: column !important;
        align-items: stretch !important;
        gap: 8px !important;
        width: 100% !important;
        margin-bottom: 12px !important;
      }
      #vyOfficialSignup .vy-su-email-row input,
      #vyOfficialSignup .vy-su-email-row button {
        width: 100% !important;
        min-width: 0 !important;
        box-sizing: border-box !important;
      }
      #vyOfficialSignup #otpBoxes {
        display: grid !important;
        grid-template-columns: repeat(8, minmax(0, 1fr)) !important;
        gap: 5px !important;
        width: 100% !important;
        direction: ltr !important;
        margin: 0 auto 10px !important;
      }
      #vyOfficialSignup .otp-digit {
        width: 100% !important;
        min-width: 0 !important;
        height: 44px !important;
        padding: 0 !important;
        text-align: center !important;
      }
      /* Keep AI mascot speech bubble inside viewport in both RTL and LTR */
      #vxAiMascot .vx-ai-bubble {
        right: 0;
        left: auto;
      }
      #vxAiMascot .vx-ai-bubble:after {
        right: 20px;
        left: auto;
      }
      /* Topbar & searchbox stability across breakpoints */
      @media (max-width: 1200px) and (min-width: 901px) {
        .top-left { min-width: auto !important; }
        .topnav button { width: 54px !important; }
        .searchbox { max-width: 280px !important; min-width: 140px !important; }
      }
      @media (max-width: 900px) {
        .topbar {
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          gap: 8px !important;
          padding: 0 10px !important;
          height: 58px !important;
        }
        .top-left { min-width: 0 !important; flex: 0 0 auto !important; }
        .top-left .brand-name { display: none !important; }
        .searchbox {
          flex: 1 1 0% !important;
          min-width: 0 !important;
          max-width: none !important;
          width: auto !important;
          height: 38px !important;
          padding: 0 10px !important;
          gap: 6px !important;
        }
        .searchbox input {
          flex: 1 1 0% !important;
          min-width: 0 !important;
          width: 100% !important;
          font-size: 14px !important;
        }
        .topnav { display: none !important; }
        .top-actions { flex: 0 0 auto !important; gap: 5px !important; margin-inline-start: 0 !important; }
      }
      @media (max-width: 420px) {
        #vyOfficialSignup #otpBoxes { gap: 3px !important; }
        #vyOfficialSignup .otp-digit { height: 38px !important; font-size: 15px !important; border-radius: 8px !important; }
        .top-actions .iconbtn { width: 34px !important; height: 34px !important; }
        .top-actions .avatar { width: 34px !important; height: 34px !important; }
      }
    `;
    document.head.appendChild(style);
  }

  function removeDuplicateAiIcons() {
    document.querySelectorAll('#vyTopAI, .topbar [data-ai], .top-actions [data-ai]').forEach(el => el.remove());
    const mascots = document.querySelectorAll('#vxAiMascot');
    for (let i = 1; i < mascots.length; i++) {
      mascots[i].remove();
    }
  }

  function applyFixes() {
    injectLayoutStyles();
    removeDuplicateAiIcons();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyFixes);
  } else {
    applyFixes();
  }
  window.addEventListener('load', applyFixes);

  window.VYBORA_LAYOUT = { applyFixes, removeDuplicateAiIcons };
})();
