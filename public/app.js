(() => {
  const state = {
    config: null,
    soundOn: false,
    audioCtx: null,
    chimeTimer: null
  };

  // Elements
  const envelopeStage = document.getElementById('envelope-stage');
  const envelopeEl = document.querySelector('.envelope');
  const waxSealBtn = document.getElementById('wax-seal');
  const invitationCard = document.getElementById('invitation-card');
  const studioDrawer = document.getElementById('studio-drawer');

  // --- 1. Moteur de particules 2026 (Canvas) ---
  const canvas = document.getElementById('particles-canvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let burstParticles = [];

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function getAccentColor() {
    const theme = document.body.getAttribute('data-theme');
    if (theme === 'sage') return '103, 128, 97';
    if (theme === 'midnight') return '229, 178, 138';
    if (theme === 'raspberry') return '212, 164, 74';
    return '196, 155, 83';
  }

  function createAmbientParticles(count = 42) {
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 3.2 + 1.2,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -(Math.random() * 0.55 + 0.15),
      alpha: Math.random() * 0.55 + 0.2,
      pulse: Math.random() * Math.PI * 2
    }));
  }

  function triggerBurst(cx, cy, count = 65) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 6 + 2;
      burstParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: Math.random() * 5 + 2.5,
        life: 1,
        decay: Math.random() * 0.015 + 0.012,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.15
      });
    }
  }

  function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const rgb = getAccentColor();

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.pulse += 0.03;
      if (p.y < -10) {
        p.y = canvas.height + 10;
        p.x = Math.random() * canvas.width;
      }
      if (p.x < -10) p.x = canvas.width + 10;
      if (p.x > canvas.width + 10) p.x = -10;

      const a = p.alpha * (0.65 + 0.35 * Math.sin(p.pulse));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
      ctx.fill();
    }

    burstParticles = burstParticles.filter((b) => b.life > 0);
    for (const b of burstParticles) {
      b.x += b.vx;
      b.y += b.vy;
      b.vy += 0.09; // gravité douce
      b.rot += b.vRot;
      b.life -= b.decay;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.fillStyle = `rgba(${rgb}, ${Math.max(0, b.life).toFixed(3)})`;
      ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
      ctx.restore();
    }

    requestAnimationFrame(animateParticles);
  }

  createAmbientParticles();
  animateParticles();

  // --- 2. Chargement & Rendu de la configuration ---
  function applyUrlOverrides(cfg) {
    const params = new URLSearchParams(window.location.search);
    const copy = { ...cfg };
    for (const key of ['bride', 'groom', 'dateDisplay', 'dateISO', 'timeDisplay', 'venueName', 'venueAddress', 'mapUrl', 'message', 'dressCode', 'theme', 'fontStyle']) {
      if (params.has(key)) {
        const val = params.get(key).trim();
        if (val || key === 'groom' || key === 'dressCode' || key === 'mapUrl') {
          copy[key] = val;
        }
      }
    }
    for (const boolKey of ['showGroom', 'showDressCode', 'showSchedule']) {
      if (params.has(boolKey)) {
        copy[boolKey] = params.get(boolKey) !== 'false';
      }
    }
    return copy;
  }

  function renderConfig(cfg) {
    state.config = cfg;
    document.body.setAttribute('data-theme', cfg.theme || 'champagne');
    document.body.setAttribute('data-font', cfg.fontStyle || 'royale');

    const bride = (cfg.bride || 'Camille').trim();
    const groom = (cfg.groom || '').trim();
    const showGroom = cfg.showGroom !== false;
    const hasGroom = showGroom && Boolean(groom);
    const showDressCode = cfg.showDressCode !== false && Boolean((cfg.dressCode || '').trim());
    const showSchedule = cfg.showSchedule !== false;

    const initials = hasGroom
      ? `${bride[0]}&${groom[0]}`.toUpperCase()
      : `${bride[0]}`.toUpperCase();
    document.getElementById('seal-initials').textContent = initials;
    document.getElementById('preview-names').textContent = hasGroom ? `${bride} & ${groom}` : bride;
    document.getElementById('preview-date').textContent = cfg.dateDisplay || '';
    document.getElementById('card-bride').textContent = bride;
    document.getElementById('card-ampersand').style.display = hasGroom ? '' : 'none';
    document.getElementById('card-groom').style.display = hasGroom ? '' : 'none';
    document.getElementById('card-groom').textContent = groom;
    document.getElementById('card-year').textContent = `ÉDITION ${cfg.year || '2026'}`;
    document.getElementById('card-date').textContent = cfg.dateDisplay;
    document.getElementById('card-time').textContent = cfg.timeDisplay;
    document.getElementById('card-venue').textContent = cfg.venueName;
    document.getElementById('card-address').textContent = cfg.venueAddress;
    const mapLink = document.getElementById('card-map-link');
    const safeMapUrl = /^https?:\/\//i.test((cfg.mapUrl || '').trim()) ? cfg.mapUrl.trim() : '';
    if (safeMapUrl) {
      mapLink.href = safeMapUrl;
      mapLink.style.display = '';
    } else {
      mapLink.style.display = 'none';
    }
    document.getElementById('card-message').textContent = cfg.message;
    document.getElementById('card-dresscode').textContent = cfg.dressCode;
    document.getElementById('dresscode-row').style.display = showDressCode ? '' : 'none';
    document.getElementById('schedule-section').style.display = showSchedule ? '' : 'none';

    // Programme
    const scheduleEl = document.getElementById('schedule-list');
    scheduleEl.innerHTML = '';
    (cfg.schedule || []).forEach((item) => {
      const div = document.createElement('div');
      div.className = 'schedule-item';
      div.innerHTML = `
        <span class="schedule-time">${escapeHtml(item.time)}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.desc)}</p>
      `;
      scheduleEl.appendChild(div);
    });
  }

  function populateStudioInputs(cfg) {
    document.getElementById('input-show-groom').checked = cfg.showGroom !== false;
    document.getElementById('input-show-dresscode').checked = cfg.showDressCode !== false;
    document.getElementById('input-show-schedule').checked = cfg.showSchedule !== false;
    document.getElementById('input-bride').value = cfg.bride || '';
    document.getElementById('input-groom').value = cfg.groom || '';
    document.getElementById('input-theme').value = cfg.theme || 'champagne';
    document.getElementById('input-font').value = cfg.fontStyle || 'royale';
    document.getElementById('input-date-display').value = cfg.dateDisplay || '';
    document.getElementById('input-date-iso').value = (cfg.dateISO || '').slice(0, 16);
    document.getElementById('input-time-display').value = cfg.timeDisplay || '';
    document.getElementById('input-venue').value = cfg.venueName || '';
    document.getElementById('input-address').value = cfg.venueAddress || '';
    document.getElementById('input-map-url').value = cfg.mapUrl || '';
    document.getElementById('input-dresscode').value = cfg.dressCode || '';
    document.getElementById('input-message').value = cfg.message || '';
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  async function loadConfig() {
    const res = await fetch('/api/config');
    const serverCfg = await res.json();
    const finalCfg = applyUrlOverrides(serverCfg);
    renderConfig(finalCfg);
    populateStudioInputs(finalCfg);
  }

  // --- 3. Animation d'ouverture de l'enveloppe 2026 ---
  let tiltEnabled = false;
  let tiltRaf = null;

  function openEnvelope() {
    if (envelopeEl.classList.contains('is-open')) return;
    tiltEnabled = false;
    invitationCard.style.transform = '';
    envelopeEl.classList.add('is-open');

    const rect = waxSealBtn.getBoundingClientRect();
    triggerBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 65);

    setTimeout(() => {
      envelopeStage.classList.add('fade-out');
    }, 680);

    setTimeout(() => {
      envelopeStage.classList.add('hidden');
      invitationCard.classList.remove('hidden');
      triggerBurst(window.innerWidth / 2, window.innerHeight * 0.28, 40);
      setTimeout(() => {
        tiltEnabled = true;
      }, 800);
    }, 1150);
  }

  function replayAnimation() {
    tiltEnabled = false;
    invitationCard.style.transform = '';
    invitationCard.classList.add('hidden');
    envelopeStage.classList.remove('hidden', 'fade-out');
    envelopeEl.classList.remove('is-open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  waxSealBtn.addEventListener('click', openEnvelope);
  document.getElementById('btn-replay').addEventListener('click', replayAnimation);

  // Effet 3D subtil au survol de la carte (activé après l'animation d'entrée)
  invitationCard.addEventListener('mousemove', (e) => {
    if (!tiltEnabled || window.innerWidth < 768) return;
    if (tiltRaf) cancelAnimationFrame(tiltRaf);
    tiltRaf = requestAnimationFrame(() => {
      const rect = invitationCard.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      invitationCard.style.transform = `perspective(1400px) rotateY(${x * 3}deg) rotateX(${-y * 3}deg)`;
    });
  });

  invitationCard.addEventListener('mouseleave', () => {
    if (tiltRaf) cancelAnimationFrame(tiltRaf);
    if (tiltEnabled) {
      invitationCard.style.transform = 'perspective(1400px) rotateY(0deg) rotateX(0deg)';
    }
  });

  // --- 4. Compte à rebours en direct ---
  function updateCountdown() {
    if (!state.config || !state.config.dateISO) return;
    const target = new Date(state.config.dateISO).getTime();
    const now = Date.now();
    const diff = Math.max(0, target - now);

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    document.getElementById('cd-days').textContent = String(days).padStart(2, '0');
    document.getElementById('cd-hours').textContent = String(hours).padStart(2, '0');
    document.getElementById('cd-mins').textContent = String(mins).padStart(2, '0');
    document.getElementById('cd-secs').textContent = String(secs).padStart(2, '0');
  }
  setInterval(updateCountdown, 1000);

  const urlParams = new URLSearchParams(window.location.search);
  const adminKey = urlParams.get('admin') || '';
  const btnCustomize = document.getElementById('btn-customize');
  if (adminKey) {
    btnCustomize.classList.remove('hidden');
  }

  // --- 5. Studio de personnalisation ---
  btnCustomize.addEventListener('click', () => {
    studioDrawer.classList.add('open');
    studioDrawer.setAttribute('aria-hidden', 'false');
  });

  document.getElementById('btn-close-studio').addEventListener('click', () => {
    studioDrawer.classList.remove('open');
    studioDrawer.setAttribute('aria-hidden', 'true');
  });

  function readStudioValues() {
    return {
      ...state.config,
      showGroom: document.getElementById('input-show-groom').checked,
      showDressCode: document.getElementById('input-show-dresscode').checked,
      showSchedule: document.getElementById('input-show-schedule').checked,
      bride: document.getElementById('input-bride').value.trim() || 'Camille',
      groom: document.getElementById('input-groom').value.trim(),
      theme: document.getElementById('input-theme').value,
      fontStyle: document.getElementById('input-font').value,
      dateDisplay: document.getElementById('input-date-display').value.trim(),
      dateISO: document.getElementById('input-date-iso').value,
      timeDisplay: document.getElementById('input-time-display').value.trim(),
      venueName: document.getElementById('input-venue').value.trim(),
      venueAddress: document.getElementById('input-address').value.trim(),
      mapUrl: document.getElementById('input-map-url').value.trim(),
      dressCode: document.getElementById('input-dresscode').value.trim(),
      message: document.getElementById('input-message').value.trim()
    };
  }

  document.getElementById('studio-form').addEventListener('input', () => {
    renderConfig(readStudioValues());
  });

  document.getElementById('studio-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('studio-feedback');
    const updated = readStudioValues();
    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKey
        },
        body: JSON.stringify(updated)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur serveur');
      renderConfig(data.config);
      populateStudioInputs(data.config);
      feedback.textContent = '✨ Personnalisation enregistrée sur le serveur !';
    } catch (err) {
      feedback.textContent = `❌ ${err.message}`;
    }
  });

  document.getElementById('btn-copy-link').addEventListener('click', async () => {
    const cfg = readStudioValues();
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set('bride', cfg.bride);
    url.searchParams.set('groom', cfg.groom);
    url.searchParams.set('theme', cfg.theme);
    url.searchParams.set('fontStyle', cfg.fontStyle || 'royale');
    url.searchParams.set('venueName', cfg.venueName);
    url.searchParams.set('mapUrl', cfg.mapUrl || '');
    url.searchParams.set('dateDisplay', cfg.dateDisplay);
    url.searchParams.set('showGroom', String(cfg.showGroom));
    url.searchParams.set('showDressCode', String(cfg.showDressCode));
    url.searchParams.set('showSchedule', String(cfg.showSchedule));
    try {
      await navigator.clipboard.writeText(url.toString());
      document.getElementById('studio-feedback').textContent = '🔗 Lien personnalisé copié !';
    } catch {
      document.getElementById('studio-feedback').textContent = url.toString();
    }
  });

  // --- 6. RSVP ---
  document.getElementById('rsvp-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('rsvp-feedback');
    const payload = {
      name: document.getElementById('rsvp-name').value.trim(),
      email: document.getElementById('rsvp-email').value.trim(),
      attending: document.getElementById('rsvp-attending').value,
      guests: Number(document.getElementById('rsvp-guests').value) || 1,
      note: document.getElementById('rsvp-note').value.trim()
    };

    try {
      const res = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur lors de l’envoi');
      feedback.textContent = '💌 Merci ! Votre réponse a bien été enregistrée.';
      e.target.reset();
      triggerBurst(window.innerWidth / 2, window.innerHeight * 0.65, 60);
    } catch (err) {
      feedback.textContent = `❌ ${err.message}`;
    }
  });

  // --- 7. Musique de mariage (Marche Nuptiale synthétisée en Web Audio API) ---
  const btnSound = document.getElementById('btn-sound');
  const WEDDING_MARCH = [
    // Phrase 1 : "Here comes the bride..."
    { f: 261.63, d: 0.45, bass: 174.61 }, // C4 + F3
    { f: 349.23, d: 0.35 },               // F4
    { f: 349.23, d: 0.18 },               // F4
    { f: 349.23, d: 0.95, bass: 174.61 }, // F4
    // Phrase 2
    { f: 261.63, d: 0.45, bass: 130.81 }, // C4 + C3
    { f: 392.00, d: 0.35 },               // G4
    { f: 329.63, d: 0.18 },               // E4
    { f: 349.23, d: 0.95, bass: 174.61 }, // F4 + F3
    // Phrase 3
    { f: 261.63, d: 0.45, bass: 174.61 }, // C4
    { f: 349.23, d: 0.35 },               // F4
    { f: 466.16, d: 0.22 },               // Bb4
    { f: 466.16, d: 0.45, bass: 233.08 }, // Bb4 + Bb3
    { f: 440.00, d: 0.35 },               // A4
    { f: 392.00, d: 0.22 },               // G4
    { f: 349.23, d: 0.45, bass: 174.61 }, // F4
    { f: 329.63, d: 0.35 },               // E4
    { f: 349.23, d: 0.22 },               // F4
    { f: 392.00, d: 1.10, bass: 130.81 }  // G4 + C3
  ];
  let noteIndex = 0;

  function playTone(freq, duration, volume, type = 'triangle') {
    if (!state.audioCtx) return;
    const now = state.audioCtx.currentTime;
    const osc = state.audioCtx.createOscillator();
    const gain = state.audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(volume * 0.7, now + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.18);

    osc.connect(gain);
    gain.connect(state.audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.22);
  }

  function scheduleNextWeddingNote() {
    if (!state.soundOn) return;
    const step = WEDDING_MARCH[noteIndex % WEDDING_MARCH.length];
    noteIndex += 1;

    // Mélodie principale douce (triangle + harmonique octave douce)
    playTone(step.f, step.d, 0.06, 'triangle');
    playTone(step.f * 2, step.d, 0.015, 'sine');
    if (step.bass) {
      playTone(step.bass, step.d * 1.4, 0.035, 'sine');
    }

    state.chimeTimer = setTimeout(scheduleNextWeddingNote, step.d * 1000);
  }

  function setSound(enabled) {
    state.soundOn = enabled;
    clearTimeout(state.chimeTimer);
    if (state.soundOn) {
      state.audioCtx = state.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
      noteIndex = 0;
      scheduleNextWeddingNote();
      btnSound.textContent = '🎵 Musique Mariage : On';
    } else {
      btnSound.textContent = '🎵 Musique Mariage : Off';
    }
  }

  btnSound.addEventListener('click', () => setSound(!state.soundOn));

  // Démarre la Marche Nuptiale doucement à l'ouverture du sceau 2026
  waxSealBtn.addEventListener('click', () => {
    if (!state.soundOn) setSound(true);
  });

  loadConfig().then(updateCountdown);
})();
