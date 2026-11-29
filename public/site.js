(function () {
  var S = window.SITE || {};
  var hasGtag = typeof window.gtag === 'function';
  function ga(name, params) { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); if (window.dataLayer) window.dataLayer.push({ event: name, ...(params || {}) }); }
  function fb(name, params, opts) { if (typeof window.fbq === 'function') window.fbq('track', name, params || {}, opts || {}); }

  // mobile menu
  var burger = document.querySelector('.burger'), nav = document.getElementById('nav');
  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      burger.setAttribute('aria-expanded', open);
    });
    nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') { nav.classList.remove('open'); burger.setAttribute('aria-expanded', false); } });
  }

  // cookie consent (Google Consent Mode v2 + Meta Pixel consent)
  var banner = document.getElementById('cookie');
  function applyConsent(v) {
    try { localStorage.setItem('consent', v); } catch (e) {}
    if (v === 'granted') {
      if (typeof window.gtag === 'function') window.gtag('consent', 'update', { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' });
      if (typeof window.fbq === 'function') { window.fbq('consent', 'grant'); }
    }
    if (banner) banner.hidden = true;
  }
  if (banner) {
    var saved = null; try { saved = localStorage.getItem('consent'); } catch (e) {}
    if (!saved) banner.hidden = false;
    banner.addEventListener('click', function (e) { var v = e.target.getAttribute('data-consent'); if (v) applyConsent(v); });
  }

  // click tracking
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-track]');
    if (!a) return;
    var kind = a.getAttribute('data-track');
    ga(kind === 'whatsapp' ? 'click_whatsapp' : 'click_call', { link_url: a.href });
    fb('Contact', { content_name: kind });
  });

  // lightbox
  var lb = document.getElementById('lightbox');
  if (lb && lb.showModal) {
    document.querySelectorAll('.gal-btn').forEach(function (b) {
      b.addEventListener('click', function () { lb.querySelector('img').src = b.getAttribute('data-full'); lb.querySelector('img').alt = b.getAttribute('aria-label'); lb.showModal(); });
    });
    lb.addEventListener('click', function () { lb.close(); });
  }

  // lead form
  var form = document.getElementById('lead-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = form.querySelector('.form-msg'), btn = form.querySelector('button[type=submit]');
      var data = Object.fromEntries(new FormData(form).entries());
      if (!data.name || !data.phone) { form.reportValidity(); return; }
      var eventId = 'lead-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      data.lang = S.lang; data.eventId = eventId; data.page = location.href;
      var m = document.cookie.match(/_fbp=([^;]+)/); if (m) data.fbp = m[1];
      var c = document.cookie.match(/_fbc=([^;]+)/); if (c) data.fbc = c[1];
      btn.disabled = true; msg.className = 'form-msg'; msg.textContent = '…';
      fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function () {
          msg.className = 'form-msg ok'; msg.textContent = S.ok; form.reset();
          ga('generate_lead', { form: 'quote', service: data.service, currency: 'EUR' });
          fb('Lead', { content_name: data.service }, { eventID: eventId });
        })
        .catch(function () { msg.className = 'form-msg err'; msg.textContent = S.err; })
        .finally(function () { btn.disabled = false; });
    });
  }
})();

// before/after sliders: drag or tap anywhere on the photo; the range input stays for keyboards
document.querySelectorAll('.ba').forEach(function (box) {
  var range = box.querySelector('input'), start = null, dragging = false;
  function set(v) {
    v = Math.max(0, Math.min(100, v));
    range.value = v;
    box.style.setProperty('--pos', v + '%');
  }
  function at(x) {
    var r = box.getBoundingClientRect();
    set((x - r.left) / r.width * 100);
  }
  // give the frame the shape of the photo, so phone (vertical) shots are not cut
  var main = box.querySelector('.ba-after img');
  function fit() {
    if (!main.naturalWidth) return;
    var ratio = Math.max(0.75, Math.min(1.6, main.naturalWidth / main.naturalHeight));
    box.style.aspectRatio = ratio;
    box.parentNode.classList.toggle('tall', ratio < 1);
  }
  if (main) { main.addEventListener('load', fit); if (main.complete) fit(); }
  range.addEventListener('input', function () { set(+range.value); });
  box.addEventListener('pointerdown', function (e) {
    if (e.button > 0) return;
    start = { x: e.clientX, y: e.clientY };
    dragging = e.pointerType === 'mouse';
    if (dragging) { e.preventDefault(); box.setPointerCapture(e.pointerId); at(e.clientX); }
  });
  box.addEventListener('pointermove', function (e) {
    if (!start) return;
    if (!dragging) {
      var dx = Math.abs(e.clientX - start.x), dy = Math.abs(e.clientY - start.y);
      if (dx < 4 || dx < dy) return; // a vertical swipe scrolls the page
      dragging = true;
      box.setPointerCapture(e.pointerId);
    }
    at(e.clientX);
  });
  box.addEventListener('pointerup', function (e) {
    if (start && !dragging) at(e.clientX); // a tap jumps to that point
    start = null; dragging = false;
  });
  box.addEventListener('pointercancel', function () { start = null; dragging = false; });
});
