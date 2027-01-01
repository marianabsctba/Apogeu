// Motor, vento, coração e avisos são feitos na hora; a música é "Os Planetas", de Holst.
const GANHO = { venus: 2.4, mercurio: 2 }, TEMAS = { marte: 'marte', venus: 'venus', jupiter: 'jupiter', urano: 'urano', mercurio: 'mercurio' }, RODA = ['venus', 'jupiter', 'mercurio'];
export class Som {
  constructor() { this.ligado = localStorage.getItem('apogeu-som') !== '0'; this.comMusica = localStorage.getItem('apogeu-musica') !== '0'; this.vez = 0; this.vol = 0; }
  ligaMusica(v) { this.comMusica = v; localStorage.setItem('apogeu-musica', v ? '1' : '0'); }
  // Perto de um planeta com tema próprio toca o dele; nos outros lugares, um rodízio.
  musica(dt, astro, motor) {
    dt = Math.min(dt, 0.1); const raiz = astro.pai && astro.pai.id !== 'sol' ? astro.pai.id : astro.id, quer = TEMAS[raiz] || RODA[this.vez % RODA.length], a = this.faixa, pode = this.ligado && this.comMusica && !document.hidden;
    const alvo = pode && this.toca === quer ? 0.34 * (GANHO[quer] || 1) * (1 - 0.45 * motor) : 0; this.vol += Math.max(-dt / 2.5, Math.min(dt / 6, alvo - this.vol)); this.vol = Math.max(0, this.vol); if (a) a.volume = Math.min(1, this.vol);
    if (a && this.vol === 0 && !a.paused && alvo === 0) a.pause();
    if (!pode || !this.c) return;
    if (this.toca !== quer && this.vol === 0) { const n = this.faixa ||= new Audio(); this.toca = quer; this.tenta = 0; n.onended = () => { this.vez++; this.toca = null; this.vol = 0; }; n.src = `musica/${quer}.mp3`; n.volume = 0; }
    // O navegador só deixa tocar depois de um toque na página: tenta de novo com calma, sem recarregar.
    const f = this.faixa; this.tenta = (this.tenta || 0) - dt; if (f?.paused && this.toca === quer && this.tenta <= 0) { this.tenta = 1.5; f.play().catch(() => {}); }
  }
  acorda() {
    if (this.c) { this.c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(), n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 9; }
    this.geral = c.createGain(); this.geral.gain.value = this.ligado ? 0.5 : 0; this.geral.connect(c.destination);
    const faixa = (tipo, f, q) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const fi = c.createBiquadFilter(); fi.type = tipo; fi.frequency.value = f; fi.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fi).connect(g).connect(this.geral); s.start(); return { g: g.gain, f: fi.frequency }; };
    this.motor = faixa('lowpass', 160, 1); this.vento = faixa('bandpass', 700, 0.6); this.cabine = faixa('lowpass', 420, 0.4); this.fase = 0;
  }
  liga(v) { this.ligado = v; localStorage.setItem('apogeu-som', v ? '1' : '0'); if (this.geral) this.geral.gain.setTargetAtTime(v ? 0.5 : 0, this.c.currentTime, 0.1); }
  bip(f = 660, d = 0.12, v = 0.08, tipo = 'sine') { if (!this.c) return; const o = this.c.createOscillator(), g = this.c.createGain(), t = this.c.currentTime; o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(this.geral); o.start(t); o.stop(t + d + 0.02); }
  quadro(dt, e) {
    if (!this.c) return; const t = this.c.currentTime, p = (a, v) => a.setTargetAtTime(v, t, 0.12); p(this.motor.g, e.empuxo * (e.ar ? 1 : 0.5) * (e.fora ? 0.25 : 1)); p(this.motor.f, 90 + 200 * e.empuxo * (e.ar ? 2 : 1)); p(this.vento.g, Math.min(1, e.vento) * 0.9); p(this.vento.f, 400 + 900 * Math.min(1, e.vento)); p(this.cabine.g, e.fora ? 0.02 : 0.05);
    const forte = Math.max(0, Math.min(1, (e.carga - 0.3) * 1.4)); this.fase += dt * e.pulso / 60; if (this.fase > 1) { this.fase %= 1; if (forte > 0.02) { this.bip(54, 0.16, 0.7 * forte); setTimeout(() => this.bip(46, 0.18, 0.5 * forte), 150); } }
  }
}
