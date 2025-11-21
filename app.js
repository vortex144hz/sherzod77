/* app.js
   Premium front-end interactions:
   - Premium multi-layer canvas background (Stark-like)
   - Preferences (palette + animation speed)
   - Lazy-loading with blur-up
   - Modal lightbox for projects
   - Copy chips + vCard
   - Contact form POST -> /api/contact (if available; fallback demo)
   - Accessibility: keyboard, reduced-motion, focus-visible
   - Performance: DPR cap, visibility pause, requestAnimationFrame
*/
(function(){
  'use strict';

  /* ---------- Helpers ---------- */
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  const noop = ()=>{};
  const isReducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Toast ---------- */
  const toastEl = $('#toast');
  function showToast(msg, ok=true, ms=3000){
    if(!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = `toast show ${ok ? 'ok' : 'err'}`;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(()=> toastEl.classList.remove('show'), ms);
  }

  /* ---------- Year ---------- */
  const yearEl = $('#year');
  if(yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Nav / Burger ---------- */
  (function navInit(){
    const burger = $('#burger'), nav = $('#nav');
    if(!burger || !nav) return;
    burger.addEventListener('click', ()=>{
      const open = nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
    });
  })();

  /* ---------- Preferences (palette + animation speed) ---------- */
  (function prefsInit(){
    const prefsBtn = $('#prefsBtn'), prefs = $('#prefs'), palButtons = $$('.pal'), speedRange = $('#speedRange');
    if(!prefsBtn || !prefs) return;
    // toggle
    prefsBtn.addEventListener('click', ()=> {
      const visible = prefs.getAttribute('aria-hidden') === 'false';
      prefs.setAttribute('aria-hidden', visible ? 'true' : 'false');
      prefsBtn.setAttribute('aria-expanded', String(!visible));
    });
    // palette
    palButtons.forEach(b=>{
      b.addEventListener('click', ()=>{
        palButtons.forEach(x=>x.classList.remove('active'));
        b.classList.add('active');
        const pal = b.dataset.pal || 'default';
        applyPalette(pal);
        localStorage.setItem('sz_palette', pal);
      });
    });
    // speed
    const saved = localStorage.getItem('sz_anim_speed') || '420';
    if(speedRange){
      speedRange.value = saved;
      applySpeed(saved);
      speedRange.addEventListener('input', ()=> { applySpeed(speedRange.value); localStorage.setItem('sz_anim_speed', speedRange.value); });
    }
    // load saved
    const loadedPal = localStorage.getItem('sz_palette') || 'default';
    const btn = document.querySelector(`.pal[data-pal="${loadedPal}"]`);
    if(btn){ $$('.pal').forEach(x=>x.classList.remove('active')); btn.classList.add('active'); applyPalette(loadedPal); }

    function applyPalette(name){
      const root = document.documentElement;
      if(name === 'warm'){ root.style.setProperty('--accent','#ff8a00'); root.style.setProperty('--accent-2','#ff2d95'); }
      else if(name === 'cold'){ root.style.setProperty('--accent','#7afcff'); root.style.setProperty('--accent-2','#00a3ff'); }
      else { root.style.setProperty('--accent','#00e5ff'); root.style.setProperty('--accent-2','#6b6bff'); }
      showToast('Rang palitrasi qo‘llandi');
    }
    function applySpeed(ms){
      document.documentElement.style.setProperty('--smooth-dur', `${ms}ms`);
      // store multiplier for canvas (smaller ms -> faster animations)
      const multiplier = Math.max(0.35, 420 / Number(ms));
      localStorage.setItem('sz_canvas_speed', String(multiplier));
      showToast('Animatsiya tezligi o‘zgartirildi');
      // inform canvas
      if(window.__SZ && typeof window.__SZ.setCanvasSpeed === 'function') window.__SZ.setCanvasSpeed(multiplier);
    }
  })();

  /* ---------- Copy chips & vCard ---------- */
  (function copyAndVcard(){
    document.addEventListener('click', async (e)=>{
      const btn = e.target.closest('[data-copy]');
      if(!btn) return;
      const text = btn.getAttribute('data-copy');
      if(!text) return;
      try{
        await navigator.clipboard.writeText(text);
        showToast('Nusxalandi: ' + text);
      }catch(err){
        const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
        try{ document.execCommand('copy'); showToast('Nusxalandi: ' + text); }catch(e){ showToast('Nusxalash imkoni yo‘q', false); }
        ta.remove();
      }
    });

    const vcardBtn = $('#save-vcard');
    if(vcardBtn){
      vcardBtn.addEventListener('click', ()=>{
        const v = [
          'BEGIN:VCARD','VERSION:3.0','FN:Sherzod Zinatdinov','N:Zinatdinov;Sherzod;;;',
          'TEL;TYPE=CELL:+998901234567','EMAIL:sh.zinatdinov@example.com','END:VCARD'
        ].join('\n');
        const blob = new Blob([v], {type:'text/vcard'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = 'Sherzod-Zinatdinov.vcf'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
        showToast('VCard yuklab olindi');
      });
    }
  })();

  /* ---------- Contact form (POST /api/contact with graceful fallback) ---------- */
  (function contactForm(){
    const form = $('#contact-form');
    const ENDPOINT = '/api/contact';
    if(!form) return;
    form.addEventListener('submit', async (e)=>{
      e.preventDefault();
      const name = form.name.value.trim(), email = form.email.value.trim(), message = form.message.value.trim();
      if(!name || !email || !message){ showToast('Iltimos barcha maydonlarni to‘ldiring', false); return; }
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){ showToast('Iltimos to‘g‘ri email kiriting', false); return; }
      // try server
      try{
        const res = await fetch(ENDPOINT, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ name, email, message }) });
        if(res.ok){ showToast('Xabaringiz yuborildi — rahmat! ✅'); form.reset(); return; }
        // server responded with error
        const txt = await res.text();
        console.warn('Server response not OK', txt);
        showToast('Server xatosi — demo rejimida qabul qilindi', false);
        form.reset();
      }catch(err){
        console.warn('Contact send failed', err);
        showToast('Backend yo‘q — demo rejimida qabul qilindi');
        form.reset();
      }
    });
  })();

  /* ---------- Modal lightbox for portfolio ---------- */
  (function modalInit(){
    const modal = $('#modal'), title = $('#modal-title'), desc = $('#modal-desc'), preview = $('#modal-preview');
    if(!modal) return;
    function open(t,d,src){
      title.textContent = t || '';
      desc.textContent = d || '';
      if(src){
        preview.innerHTML = '';
        const img = document.createElement('img'); img.src = src; img.alt = t || 'Preview'; img.style.maxWidth='100%'; img.style.borderRadius='8px';
        preview.appendChild(img);
      } else preview.innerHTML = '<div class="muted">Preview</div>';
      modal.setAttribute('aria-hidden','false'); document.body.style.overflow='hidden';
      const close = modal.querySelector('.modal-close'); if(close) close.focus();
    }
    function close(){
      modal.setAttribute('aria-hidden','true'); document.body.style.overflow='';
    }
    $$('.proj-card').forEach(card=>{
      card.addEventListener('click', ()=>{
        const t = card.dataset.title, d = card.dataset.desc;
        const img = card.querySelector('img.lazy') && (card.querySelector('img.lazy').dataset.src || card.querySelector('img.lazy').src);
        open(t,d,img);
      });
      card.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); } });
    });
    const closeBtn = modal.querySelector('.modal-close');
    if(closeBtn) closeBtn.addEventListener('click', close);
    modal.addEventListener('click', e => { if(e.target === modal) close(); });
    document.addEventListener('keydown', e => { if(e.key === 'Escape' && modal.getAttribute('aria-hidden') === 'false') close(); });
  })();

  /* ---------- Lazy-loading images with blur-up ---------- */
  (function lazyLoadInit(){
    const imgs = $$('img.lazy');
    if(!imgs.length) return;
    if('IntersectionObserver' in window){
      const io = new IntersectionObserver((entries, obs)=>{
        entries.forEach(ent=>{
          if(ent.isIntersecting){
            const img = ent.target;
            const src = img.dataset.src;
            if(src){
              img.onload = ()=> { img.classList.remove('blur'); img.classList.add('loaded'); };
              img.src = src;
            }
            obs.unobserve(img);
          }
        });
      }, { rootMargin: '240px 0px' });
      imgs.forEach(i => io.observe(i));
    } else {
      imgs.forEach(img => {
        const src = img.dataset.src;
        if(src){ img.onload = ()=> { img.classList.remove('blur'); img.classList.add('loaded'); }; img.src = src; }
      });
    }
  })();

  /* ---------- Premium Canvas (Stark-like) ---------- */
  (function premiumCanvas(){
    const canvas = document.getElementById('tech-canvas');
    if(!canvas) return;
    const ctx = canvas.getContext('2d', { alpha:true });
    if(!ctx) return;
    if(isReducedMotion()){ canvas.style.display = 'none'; return; }

    // settings
    const MAX_DPR = 2, LAYERS = 3, NODE_AREA = 120000;
    let canvasSpeed = Number(localStorage.getItem('sz_canvas_speed')) || 1.0;
    // expose setter from prefs
    window.__SZ = window.__SZ || {};
    window.__SZ.setCanvasSpeed = function(m){ canvasSpeed = Number(m) || 1; };

    let DPR = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
    function setSize(){
      DPR = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
      canvas.width = Math.floor(innerWidth * DPR);
      canvas.height = Math.floor(innerHeight * DPR);
      canvas.style.width = innerWidth + 'px';
      canvas.style.height = innerHeight + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    setSize();
    addEventListener('resize', ()=> { setSize(); initLayers(); });

    // state
    let layers = [], mouse = { x: innerWidth/2, y: innerHeight/2, down:false };
    function rand(a,b){ return Math.random()*(b-a)+a; }
    function makeNode(x,y,layer){ return { x,y, vx:rand(-0.12,0.12), vy:rand(-0.12,0.12), r:rand(1.2,3.6)*(1+layer*0.18), t:rand(0,Math.PI*2) }; }

    function initLayers(){
      layers.length = 0;
      for(let L=0; L<LAYERS; L++){
        const area = innerWidth * innerHeight;
        const count = Math.max(8, Math.round(area / (NODE_AREA/(L+1))) + L*3);
        const nodes = [];
        for(let i=0;i<count;i++) nodes.push(makeNode(rand(0,innerWidth), rand(0,innerHeight), L));
        layers.push({ nodes, depth: 0.14 + L*0.28, maxDist: 120 + L*60 });
      }
    }
    initLayers();

    addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
    addEventListener('pointerdown', ()=> mouse.down = true);
    addEventListener('pointerup', ()=> mouse.down = false);

    let last = performance.now(), running = true;
    document.addEventListener('visibilitychange', ()=> { running = document.visibilityState === 'visible'; if(running) last = performance.now(); });

    function drawGrid(now){
      ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.012)';
      const spacing = 86; const offset = Math.sin(now * 0.0002) * 18;
      for(let x = -spacing; x < innerWidth + spacing; x += spacing){ ctx.beginPath(); ctx.moveTo(x+(offset*0.2), -20); ctx.lineTo(x-(offset*0.2), innerHeight+20); ctx.stroke(); }
      for(let y = -spacing; y < innerHeight + spacing; y += spacing){ ctx.beginPath(); ctx.moveTo(-20, y+(offset*0.1)); ctx.lineTo(innerWidth+20, y-(offset*0.1)); ctx.stroke(); }
      ctx.restore();
    }

    function step(now){
      if(!running){ requestAnimationFrame(step); return; }
      const dt = Math.min(40, now - last); last = now;
      ctx.clearRect(0,0,innerWidth,innerHeight);
      // base
      ctx.fillStyle = 'rgba(1,6,12,0.28)'; ctx.fillRect(0,0,innerWidth,innerHeight);
      drawGrid(now);

      layers.forEach((layer, L) => {
        ctx.save();
        const parX = (mouse.x - innerWidth/2) * (layer.depth * 0.012) * canvasSpeed;
        const parY = (mouse.y - innerHeight/2) * (layer.depth * 0.012) * canvasSpeed;
        ctx.translate(parX, parY);

        // update nodes
        for(let i=0;i<layer.nodes.length;i++){
          const n = layer.nodes[i];
          n.t += 0.004 * (1 + L * 0.4) * canvasSpeed;
          n.x += n.vx + Math.sin(n.t + i*0.01) * 0.04 * canvasSpeed;
          n.y += n.vy + Math.cos(n.t + i*0.01) * 0.04 * canvasSpeed;

          const dx = n.x - mouse.x, dy = n.y - mouse.y;
          const d = Math.hypot(dx, dy) + 0.001;
          const influenceRadius = 160 + L*40;
          if(d < influenceRadius){
            const pull = (1 - d / influenceRadius) * (mouse.down ? 0.6 : 0.16);
            n.vx += (-dx / d) * pull * 0.03 * canvasSpeed;
            n.vy += (-dy / d) * pull * 0.03 * canvasSpeed;
          }
          n.vx *= 0.986; n.vy *= 0.986;

          // wrap
          if(n.x < -40) n.x = innerWidth + 40;
          if(n.x > innerWidth + 40) n.x = -40;
          if(n.y < -40) n.y = innerHeight + 40;
          if(n.y > innerHeight + 40) n.y = -40;
        }

        // draw connections
        ctx.lineCap = 'round';
        for(let i=0;i<layer.nodes.length;i++){
          const a = layer.nodes[i];
          for(let j=i+1;j<layer.nodes.length;j++){
            const b = layer.nodes[j];
            const dx = a.x - b.x, dy = a.y - b.y;
            const dist = Math.hypot(dx, dy);
            if(dist < layer.maxDist){
              const alpha = (1 - dist / layer.maxDist) * 0.55 * (0.7 - L*0.12);
              ctx.strokeStyle = `rgba(0,229,255,${alpha.toFixed(3)})`;
              ctx.lineWidth = Math.max(0.3, (1.1 - (dist / layer.maxDist)) * 1.1);
              const mx = (a.x + b.x)/2, my = (a.y + b.y)/2;
              const ox = (b.y - a.y) * 0.06 * (1 - dist / layer.maxDist);
              const oy = (a.x - b.x) * 0.06 * (1 - dist / layer.maxDist);
              ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.quadraticCurveTo(mx+ox,my+oy,b.x,b.y); ctx.stroke();
            }
          }
        }

        // node glows
        for(const n of layer.nodes){
          const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r * 10);
          g.addColorStop(0, `rgba(0,229,255,${0.16 - L*0.03})`);
          g.addColorStop(0.5, `rgba(107,107,255,${0.04 - L*0.01})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.x, n.y, n.r * 6, 0, Math.PI*2); ctx.fill();
        }

        ctx.restore();
      });

      // scanning band
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const t = now * 0.0009 * canvasSpeed;
      const scanY = innerHeight * 0.12 + Math.sin(t * 1.4) * 36;
      ctx.beginPath(); ctx.moveTo(0, scanY); ctx.lineTo(innerWidth, scanY + Math.cos(t * 1.3) * 18);
      ctx.strokeStyle = 'rgba(107,107,255,0.03)'; ctx.lineWidth = 150; ctx.stroke();
      ctx.restore();

      requestAnimationFrame(step);
    }
    requestAnimationFrame(now => { last = now; step(now); });
  })();

  /* ---------- expose for debug (optional) ---------- */
  window.__SZ = window.__SZ || {};
  window.__SZ.showToast = showToast;
})();
