/* Logika permainan: data dunia, pembuatan pelintas, meja, keputusan, dan alur hari. */
const VER = new URL(document.currentScript.src).search;
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const $ = id => document.getElementById(id);
  const R = n => Math.floor(Math.random() * n);
  const P = a => a[R(a.length)];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');
  const KEYS = { save: 'pbl_save_v9', best: 'pbl_best_v8', tips: 'pbl_tips_v9' };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function lsGet(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (_) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }

  let timers = [];
  function later(fn, ms) { const id = setTimeout(() => { timers = timers.filter(t => t !== id); fn(); }, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  const TIPS = {
    insp: 'Ketuk dua data yang seharusnya sama, misalnya tanggal hari ini dan masa berlaku paspor.',
    uv: 'Geser lampu ke atas Izin Masuk. Kertas asli punya serat berpendar dan lambang bintang. Kertas palsu hanya menyala biru polos.',
    fp: 'Bandingkan alur kedua sidik jari. Kalau polanya berbeda, orang ini memakai identitas orang lain.',
    ask: 'Jawaban dicatat di kertas loket. Cocokkan jawabannya dengan dokumen.',
    buku: 'Buku bisa digeser dari sampul atasnya.',
    cap: 'Ketuk cap, atau seret ke paspor.',
    konf: 'Orang yang hanya lupa akan mengeluarkan dokumennya saat ditegur.',
    padam: 'Senter mengikuti jari atau kursor. Engkol genset sampai penuh untuk menyalakan listrik.',
    target: 'Target hari ini tercapai. Bonusnya dibayar saat pos tutup.',
    run: 'Ada yang menerobos di CCTV. Tekan Alarm sebelum ia melewati palang.'
  };
  let seen = lsGet(KEYS.tips, {}), toastTimer = null;
  function toast(text, ms = 5200) { const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms); }
  function tip(k) { if (seen[k]) return; seen[k] = 1; lsSet(KEYS.tips, seen); toast(TIPS[k]); }

  // NATURAL WEB AUDIO ENGINE (WITH SUBTLE DELAY REVERB)
  const TRACKS = [
    {
      name: 'Pos Pagi', tempo: 460, style: 'piano',
      bass: [110.0, 0, 110.0, 0, 87.3, 0, 98.0, 0, 82.4, 0, 82.4, 0, 98.0, 0, 110.0, 0],
      mel:  [329.6, 0, 392.0, 329.6, 293.7, 0, 261.6, 293.7, 329.6, 0, 246.9, 0, 261.6, 293.7, 220.0, 0],
      pad:  [220.0, 261.6, 329.6]
    },
    {
      name: 'Mars Lintang', tempo: 390, style: 'mars',
      bass: [82.4, 82.4, 98.0, 82.4, 73.4, 82.4, 65.4, 73.4],
      mel:  [164.8, 0, 196.0, 164.8, 146.8, 0, 130.8, 146.8],
      pad:  [164.8, 196.0, 246.9]
    },
    {
      name: 'Shift Malam', tempo: 540, style: 'rhodes',
      bass: [98.0, 0, 0, 98.0, 87.3, 0, 0, 82.4],
      mel:  [293.7, 349.2, 329.6, 0, 261.6, 293.7, 246.9, 0],
      pad:  [196.0, 233.1, 293.7]
    },
    { name: 'Mati', tempo: 0, style: 'off', bass: [], mel: [], pad: [] }
  ];
  let ac = null, masterBus = null, delayBus = null, trackIdx = 2, musicTimer = null, step = 0, sfxMuted = false;

  function initAudio() {
    try {
      if (!ac) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        ac = new Ctx();
        masterBus = ac.createGain();
        masterBus.gain.value = 0.85;
        masterBus.connect(ac.destination);

        const dly = ac.createDelay();
        dly.delayTime.value = 0.24;
        const fb = ac.createGain();
        fb.gain.value = 0.22;
        const wet = ac.createGain();
        wet.gain.value = 0.2;
        dly.connect(fb); fb.connect(dly);
        dly.connect(wet); wet.connect(masterBus);
        delayBus = dly;
      }
      if (ac && ac.state === 'suspended') ac.resume();
    } catch (_) {}
  }

  function warmVoice(freq, dur, opts = {}) {
    try {
      if (!ac || ac.state !== 'running' || !freq || !masterBus) return;
      const now = ac.currentTime;
      const { type = 'triangle', detune = 3, cutoff = 1100, vol = 0.032, atk = 0.02, sendDelay = false } = opts;
      const o1 = ac.createOscillator(), o2 = ac.createOscillator();
      const filt = ac.createBiquadFilter(), g = ac.createGain();
      o1.type = type; o1.frequency.value = freq;
      o2.type = 'sine'; o2.frequency.value = freq; o2.detune.value = detune;
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(cutoff, now);
      filt.frequency.exponentialRampToValueAtTime(Math.max(220, cutoff * 0.45), now + dur);
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(vol, now + atk);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      o1.connect(filt); o2.connect(filt); filt.connect(g);
      g.connect(masterBus);
      if (sendDelay && delayBus) g.connect(delayBus);
      o1.start(now); o2.start(now);
      o1.stop(now + dur + 0.03); o2.stop(now + dur + 0.03);
    } catch (_) {}
  }

  function noiseBurst(dur, cutoff = 1400, vol = 0.025, bp = false) {
    try {
      if (!ac || ac.state !== 'running' || !masterBus) return;
      const len = Math.max(1, Math.floor(ac.sampleRate * dur));
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filt = ac.createBiquadFilter();
      filt.type = bp ? 'bandpass' : 'lowpass';
      filt.frequency.value = cutoff;
      const g = ac.createGain();
      const now = ac.currentTime;
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      src.connect(filt); filt.connect(g); g.connect(masterBus);
      src.start(now);
    } catch (_) {}
  }

  function startMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    const tr = TRACKS[trackIdx];
    const bm = $('btn-music');
    if (bm) bm.textContent = tr.tempo ? 'Radio: ' + tr.name : 'Radio mati';
    if (!tr.tempo) return;
    musicTimer = setInterval(() => {
      if (!ac || ac.state !== 'running' || paused) return;
      const b = tr.bass[step % tr.bass.length];
      const m = tr.mel[step % tr.mel.length];
      const dSec = tr.tempo / 1000;
      if (b) warmVoice(b, dSec * 1.35, { type: 'sine', detune: 2, cutoff: tr.style === 'mars' ? 320 : 250, vol: 0.042, atk: 0.025 });
      if (m) {
        if (tr.style === 'piano') warmVoice(m, dSec * 1.6, { type: 'triangle', detune: 3.5, cutoff: 1180, vol: 0.026, atk: 0.015, sendDelay: true });
        else if (tr.style === 'mars') warmVoice(m, dSec * 1.2, { type: 'triangle', detune: 5, cutoff: 820, vol: 0.025, atk: 0.04 });
        else warmVoice(m, dSec * 1.85, { type: 'sine', detune: 6, cutoff: 1050, vol: 0.025, atk: 0.02, sendDelay: true });
      }
      if (step % 8 === 0 && tr.pad.length) {
        tr.pad.forEach(f => warmVoice(f, dSec * 7.2, { type: 'sine', detune: 4, cutoff: 680, vol: 0.009, atk: 0.65 }));
      }
      if (tr.style === 'mars' && step % 2 === 0) noiseBurst(0.055, 650, 0.011, true);
      step++;
    }, tr.tempo);
  }

  function sfx(name, pitch = 200) {
    if (sfxMuted) return;
    try {
      initAudio();
      if (name === 'shutter') { noiseBurst(0.2, 520, 0.04, true); warmVoice(95, 0.16, { type: 'triangle', cutoff: 300, vol: 0.038 }); }
      else if (name === 'bell') warmVoice(784, 0.38, { type: 'sine', cutoff: 2000, vol: 0.036, atk: 0.006, sendDelay: true });
      else if (name === 'paper') noiseBurst(0.06, 1900, 0.026, true);
      else if (name === 'uv') warmVoice(920, 0.07, { type: 'sine', cutoff: 1500, vol: 0.02, atk: 0.005 });
      else if (name === 'stamp') {
        noiseBurst(0.08, 420, 0.065, false);
        warmVoice(72, 0.16, { type: 'triangle', cutoff: 220, vol: 0.08, atk: 0.004 });
        setTimeout(() => warmVoice(48, 0.14, { type: 'sine', cutoff: 160, vol: 0.07, atk: 0.005 }), 45);
      }
      else if (name === 'ok') {
        warmVoice(523.25, 0.15, { type: 'sine', cutoff: 1400, vol: 0.035, atk: 0.008 });
        setTimeout(() => warmVoice(659.25, 0.2, { type: 'sine', cutoff: 1600, vol: 0.035, atk: 0.008 }), 95);
      }
      else if (name === 'err') {
        warmVoice(185, 0.18, { type: 'triangle', cutoff: 520, vol: 0.042, atk: 0.01 });
        setTimeout(() => warmVoice(146.8, 0.24, { type: 'triangle', cutoff: 420, vol: 0.042, atk: 0.01 }), 130);
      }
      else if (name === 'find') {
        warmVoice(587.3, 0.12, { type: 'triangle', cutoff: 1400, vol: 0.034, atk: 0.006 });
        setTimeout(() => warmVoice(880, 0.18, { type: 'sine', cutoff: 1800, vol: 0.034, atk: 0.006 }), 85);
      }
      else if (name === 'printer') {
        for (let i = 0; i < 4; i++) setTimeout(() => {
          noiseBurst(0.03, 1400, 0.02, true);
          warmVoice(260 + i * 25, 0.04, { type: 'triangle', cutoff: 800, vol: 0.016, atk: 0.004 });
        }, i * 62);
      }
      else if (name === 'alarm') {
        warmVoice(520, 0.2, { type: 'triangle', cutoff: 900, vol: 0.038, atk: 0.02 });
        setTimeout(() => warmVoice(392, 0.22, { type: 'triangle', cutoff: 760, vol: 0.038, atk: 0.02 }), 210);
      }
      else if (name === 'coin') {
        warmVoice(880, 0.14, { type: 'sine', cutoff: 2000, vol: 0.034, atk: 0.005 });
        setTimeout(() => warmVoice(1174.7, 0.2, { type: 'sine', cutoff: 2200, vol: 0.034, atk: 0.005 }), 80);
      }
      else if (name === 'scan') {
        warmVoice(460, 0.22, { type: 'sine', cutoff: 1600, vol: 0.028, atk: 0.01, sendDelay: true });
        setTimeout(() => warmVoice(740, 0.24, { type: 'triangle', cutoff: 1900, vol: 0.026, atk: 0.01 }), 110);
      }
      else if (name === 'switch') {
        noiseBurst(0.025, 2200, 0.03, true);
        warmVoice(150, 0.05, { type: 'triangle', cutoff: 420, vol: 0.035, atk: 0.003 });
      }
      else if (name === 'slide') {
        noiseBurst(0.085, 1350, 0.022, true);
      }
      else if (name === 'verify') {
        warmVoice(659.25, 0.11, { type: 'sine', cutoff: 1600, vol: 0.026, atk: 0.006 });
        setTimeout(() => warmVoice(783.99, 0.14, { type: 'sine', cutoff: 1800, vol: 0.026, atk: 0.006 }), 70);
      }
      else if (name === 'blip') warmVoice(pitch, 0.045, { type: 'sine', detune: 1, cutoff: 720, vol: 0.02, atk: 0.006 });
    } catch (_) {}
  }


  /* Suara ruangan: dengung ventilasi, ditambah hujan di hari basah. */
  let amb = null;
  function ambience(rain) {
    if (!ac || !masterBus) return;
    if (!amb) {
      const len = ac.sampleRate * 3, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      let b = 0; for (let i = 0; i < len; i++) { b = b * .985 + (Math.random() * 2 - 1) * .12; d[i] = b; }
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = buf; src.loop = true; f.type = 'lowpass'; src.connect(f); f.connect(g); g.connect(masterBus); src.start();
      amb = { f, g };
    }
    amb.f.frequency.value = rain ? 2600 : 420;
    amb.g.gain.value = sfxMuted ? 0 : rain ? .055 : .05;
  }

  /* ---------- Dunia ---------- */
  const MONTHS = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const HOME = 'Nusa Lintang';
  const COUNTRIES = {
    [HOME]:   { full: 'Republik Nusa Lintang', pre: 'LT', code: 'NLT', col: '#12403b', page: '#e0ebe4', cities: ['Batas Raya','Seruni','Tanjung Arum'] },
    Veloria:  { full: 'Federasi Veloria', pre: 'VK', code: 'VEL', col: '#1f355c', page: '#dfe6ef', cities: ['Port Elan','Miral','Castor'] },
    Kestrana: { full: 'Uni Kestrana', pre: 'KS', code: 'KST', col: '#6a1d26', page: '#f0e2e0', cities: ['Drovik','Ulmen','Sarkov'] },
    Dumara:   { full: 'Kesultanan Dumara', pre: 'DM', code: 'DMR', col: '#7a5216', page: '#f1e9d5', cities: ['Al Hadi','Qasimah','Bandar Nur'] }
  };
  const NAMES = {
    L: ['Arga','Bram','Danu','Raka','Yudi','Farel','Ilham','Bagas','Tegar','Bima','Hendra','Satria'],
    P: ['Nira','Sela','Mira','Tala','Kania','Intan','Ratih','Dina','Laras','Siti','Ayu','Putri']
  };
  const LAST = ['Pratama','Wijaya','Lesmana','Santosa','Halim','Maheswara','Kusuma','Nugraha'];
  const WHY = ['Wisata','Bekerja','Keluarga','Berdagang','Studi'];
  const STAY = ['3 hari','1 minggu','2 minggu','1 bulan','3 bulan'];
  const FP = { Whorl: 'Pusaran', Arch: 'Busur', Loop: 'Sangkutan', Tented: 'Tenda' };
  const FP_TYPES = Object.keys(FP);
  const GOODS = ['Pakaian','Buku','Kamera','Obat flu','Kue kering','Laptop'];
  const CLUTTER = ['Kabel','Kunci','Payung'];
  const BANNED = ['Pistol','Serbuk terlarang','Satwa langka'];

  const VIOLATIONS = {
    exp:    [1, 'tolak', 'Paspor kedaluwarsa'],
    city:   [1, 'tolak', 'Kota penerbit tidak sah'],
    face:   [1, 'tahan', 'Wajah bukan pemilik paspor'],
    noizin: [2, 'tolak', 'Tidak punya Izin Masuk'],
    num:    [2, 'tolak', 'Nomor paspor di izin berbeda'],
    name:   [2, 'tolak', 'Nama di izin berbeda'],
    dob:    [2, 'tahan', 'Tidak tahu tanggal lahirnya sendiri'],
    phys_h: [2, 'tahan', 'Tinggi badan tidak cocok'],
    phys_w: [2, 'tahan', 'Berat badan tidak cocok'],
    seal:   [3, 'tahan', 'Cap Izin Masuk palsu'],
    lie:    [3, 'tolak', 'Tujuan tidak sesuai izin'],
    stay:   [3, 'tolak', 'Lama tinggal tidak sesuai izin'],
    nowork: [3, 'tolak', 'Bekerja tanpa Kartu Kerja'],
    fp_bad: [3, 'tahan', 'Sidik jari milik orang lain'],
    vax:    [4, 'tolak', 'Vaksin tidak berlaku'],
    item:   [4, 'tahan', 'Membawa barang selundupan'],
    ban:    [5, 'tolak', 'Warga Kestrana diblokir'],
    wanted: [5, 'tahan', 'Masuk daftar buronan']
  };
  const RULES = [
    [1, 'r_exp',  'Paspor harus masih berlaku pada tanggal hari ini.', 'tolak'],
    [1, 'r_city', 'Kota penerbit harus ada di negara pemegang paspor (lihat Peta).', 'tolak'],
    [1, 'r_face', 'Wajah di loket harus sama dengan foto paspor. Baju boleh berbeda.', 'tahan'],
    [2, 'r_izin', 'Warga asing wajib membawa Izin Masuk dengan nama dan nomor yang sama.', 'tolak'],
    [2, 'r_phys', 'Tinggi dan berat badan harus sesuai paspor.', 'tahan'],
    [2, 'r_dob',  'Pelintas harus bisa menyebut tanggal lahirnya dengan benar.', 'tahan'],
    [3, 'r_seal', 'Cap izin harus asli: bintang penuh, ejaan LINTANG, berpendar di lampu UV.', 'tahan'],
    [3, 'r_work', 'Warga asing yang bekerja wajib membawa Kartu Kerja.', 'tolak'],
    [3, 'r_lie',  'Tujuan dan lama tinggal yang diucapkan harus sama dengan izin.', 'tolak'],
    [3, 'r_fp',   'Sidik jari harus sama dengan arsip paspor.', 'tahan'],
    [4, 'r_vax',  'Warga asing wajib vaksin Demam Lembah tahun 2040 atau 2041.', 'tolak'],
    [4, 'r_item', 'Pindai koper dengan X-ray. Pembawa barang selundupan ditahan.', 'tahan'],
    [5, 'r_ban',  'Warga Kestrana dilarang masuk.', 'tolak'],
    [5, 'r_w',    'Cocokkan nama, nomor, foto, dan sidik jari dengan daftar buronan.', 'tahan']
  ];
  const NEWS = [
    ['Pos Sektor 04 dibuka kembali', 'Setelah sebelas tahun ditutup, perbatasan menerima pelintas lagi mulai pagi ini. Petugas diminta memeriksa masa berlaku, kota penerbit, dan wajah.'],
    ['Warga asing kini wajib berizin', 'Kementerian memberlakukan Izin Masuk mulai hari ini. Pengukur tinggi dan berat badan di loket juga sudah menyala.'],
    ['Cap palsu beredar di perbatasan', 'Polisi menyita ratusan lembar izin palsu. Lampu UV dan pembaca sidik jari dikirim ke semua pos.'],
    ['Demam Lembah menyebar', 'Warga asing wajib menunjukkan vaksin yang masih berlaku. Koper kini dipindai X-ray sebelum lewat.'],
    ['Hubungan dengan Kestrana putus', 'Semua pemegang paspor Kestrana ditolak mulai hari ini. Polisi juga menyebar daftar buronan.'],
    ['Pemalsu makin rapi', 'Pusat meminta petugas tidak terburu-buru. Kesalahan kecil pekan lalu meloloskan tiga orang.'],
    ['Audit akhir pekan di Sektor 04', 'Tim pengawas menilai kinerja pos hari ini. Hasilnya menentukan siapa yang tetap bertugas.']
  ];
  const BULLETINS = [
    'Pemalsu sering mengubah satu angka terakhir nomor paspor. Baca sampai habis.',
    'Kalau ragu pada sebuah cap, nyalakan lampu UV. Bintangnya harus menyala.',
    'Orang yang meminjam paspor biasanya lupa tanggal lahir di dalamnya. Tanyakan.'
  ];
  const UPGRADES = [
    { id: 'uvpro', name: 'Lampu UV besar', cost: 40, desc: 'Sorotan lebih lebar.' },
    { id: 'queue', name: 'Mesin nomor antre', cost: 45, desc: 'Tambahan Rp5 rb untuk setiap keputusan tepat.' },
    { id: 'fast',  name: 'Pemindai cepat', cost: 50, desc: 'Sidik jari dan X-ray memakan separuh waktu.' },
    { id: 'pulse', name: 'Sensor denyut', cost: 55, desc: 'Menampilkan denyut jantung pelintas di kaca loket.' }
  ];

  /* ---------- Tokoh bersambung di mode Kampanye ---------- */
  const STORY = {
    2: { at: 2, id: 'mira', name: 'Mira Santosa', sex: 'P', nat: 'Veloria', bad: 'noizin', look: { seed: 41.3, s: 1, hc: 0, h: 3, oc: 3, g: false },
      hello: 'Tolong, Pak, Bu. Anak saya dirawat di rumah sakit Seruni. Saya berangkat tanpa sempat mengurus izin.',
      confront: 'Saya tahu izinnya tidak ada. Dia baru enam tahun. Saya hanya perlu satu malam.',
      ok: 'Terima kasih. Saya tidak akan lupa wajah Anda.', no: 'Dia akan bangun dan saya tidak di sana.' },
    3: { at: 2, id: 'hendra', name: 'Hendra Halim', sex: 'L', nat: HOME, bad: '', look: { seed: 17.7, s: 2, hc: 3, h: 0, oc: 5, b: 2, g: true },
      hello: 'Surat saya beres semua. Sekalian, baca catatan kecil ini sebelum besok.',
      note: 'Besok lewat orang bernama Satria Kusuma. Suratnya rapi. Kopernya tidak.', ok: 'Hati-hati besok.', no: 'Padahal saya mencoba menolong.' },
    4: { at: 1, id: 'satria', name: 'Satria Kusuma', sex: 'L', nat: 'Dumara', bad: 'item', contraband: 'Pistol', calm: true, look: { seed: 63.1, s: 0, hc: 0, h: 1, oc: 0, b: 1, g: false },
      hello: 'Selamat siang. Semua dokumen lengkap, silakan.', ok: 'Kerja yang bagus, Petugas.', no: 'Siapa yang memberi tahu kalian?' },
    5: { at: 2, id: 'laras', name: 'Laras Wijaya', sex: 'P', nat: 'Kestrana', bad: 'ban', look: { seed: 88.9, s: 0, hc: 1, h: 1, oc: 2, g: true },
      hello: 'Saya wartawan. Saya tahu paspor saya diblokir, tapi baca ini dulu.',
      note: 'Inspektur Maheswara menjual izin lewat Pos 04. Bukti lengkapnya ada pada saya. Saya butuh satu hari di kota.',
      confront: 'Kalau saya dipulangkan, berkas ini hilang bersama saya.', ok: 'Besok Anda akan membacanya di koran.', no: 'Kalau begitu tidak akan ada yang tahu.' },
    6: { at: 2, id: 'tamu', name: 'Bagas Maheswara', sex: 'L', nat: 'Dumara', bad: 'exp', calm: true, look: { seed: 29.4, s: 1, hc: 3, h: 1, oc: 4, b: 0, g: false },
      hello: 'Paman saya inspektur di sini. Paspornya lewat sedikit, tidak perlu dibahas. Anda akan diberi Rp60 rb.',
      confront: 'Saya sarankan Anda menelepon Inspektur Maheswara sebelum mengecap itu.', ok: 'Pilihan yang cerdas.', no: 'Anda akan menyesal.' },
    7: { at: 2, id: 'mira2', name: 'Mira Santosa', sex: 'P', nat: 'Veloria', bad: '', look: { seed: 41.3, s: 1, hc: 0, h: 3, oc: 1, g: false },
      hello: 'Anda masih di sini. Kali ini surat saya lengkap. Anak saya sudah pulang.', ok: 'Sampai jumpa, Petugas.', no: 'Kali ini apa yang kurang?' }
  };
  /* Berita keesokan hari sebagai akibat dari keputusan pemain. */
  function aftermath(day) {
    const s = G.story, out = [];
    if (day === 3 && s.mira) out.push(s.mira === 'ok' ? ['Ibu tiba tepat waktu', 'Seorang ibu dari Veloria sampai di rumah sakit Seruni semalam. Ia tidak menyebut nama petugas yang meloloskannya.'] : ['Anak Veloria menunggu sendirian', 'Seorang ibu ditahan langkahnya di Sektor 04. Anaknya masih dirawat di Seruni.']);
    if (day === 5 && s.satria) out.push(s.satria === 'ok' ? ['Penembakan di Batas Raya', 'Pelaku masuk lewat Sektor 04 kemarin siang dengan surat lengkap. Dua orang terluka.'] : ['Senjata disita di Sektor 04', 'Seorang pria dengan surat rapi tertangkap membawa pistol. Petugas loket dipuji.']);
    if (day === 6 && s.laras) out.push(s.laras === 'ok' ? ['Wartawan bicara soal jual beli izin', 'Laras Wijaya menyerahkan berkas ke redaksi. Nama seorang inspektur disebut.'] : ['Wartawan Kestrana hilang kabar', 'Laras Wijaya dipulangkan dari perbatasan dan belum bisa dihubungi.']);
    if (day === 7 && s.tamu) out.push(s.tamu === 'ok' ? ['Keponakan pejabat lolos dengan paspor mati', 'Redaksi menerima foto paspor itu. Inspektur menolak berkomentar.'] : ['Petugas menolak titipan pejabat', 'Keponakan seorang inspektur dipulangkan karena paspornya mati.']);
    return out;
  }
  function ending() {
    const s = G.story, clean = !G.sus && s.tamu !== 'ok';
    if (s.laras === 'ok' && s.tamu && s.tamu !== 'ok' && !G.sus) return ['Saksi kunci', 'Berkas Laras dan penolakan Anda pada Bagas menjatuhkan Inspektur Maheswara. Pos 04 mendapat kepala baru yang jujur, dan ia meminta Anda melatih petugas berikutnya.'];
    if (G.sus >= 2 || (G.sus && s.tamu === 'ok')) return ['Petugas yang bisa dibeli', 'Amplop itu tidak pernah disebut dalam laporan audit. Anda tetap bertugas, dan semua orang di antrean tahu harganya.'];
    if (s.mira === 'ok' && clean) return ['Nurani di garis batas', 'Catatan Anda tidak sempurna. Tapi di laci loket ada gambar krayon dari seorang anak di Seruni.'];
    if (G.errAll < 5 && clean) return ['Petugas teladan', 'Tim audit tidak menemukan kesalahan berarti. Anda diangkat menjadi kepala pos.'];
    return ['Tujuh hari selesai', 'Audit mencatat beberapa kesalahan, tapi Anda bertahan. Besok loket dibuka lagi pukul delapan.'];
  }

  const dayDate = d => new Date(Date.UTC(2041, 2, Math.max(1, d || 1)));
  const fmt = d => `${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  const addDays = (d, n) => new Date(d.getTime() + n * 864e5);

  /* ---------- Keadaan ---------- */
  function freshState(mode = 'campaign', speed = 'normal') {
    return { mode, speed, day: 1, cash: 50, hp: 3, rent: 0, sick: false, sus: 0, errAll: 0, warn: 0, min: 480, live: false,
      done: 0, ok: 0, finds: 0, streak: 0, bestStreak: 0, wanted: [], upgrades: {}, story: {} };
  }
  function readSave() {
    const s = lsGet(KEYS.save, null);
    if (!s || typeof s !== 'object' || !(s.day >= 1) || !['campaign', 'endless', 'relaxed'].includes(s.mode) || typeof s.cash !== 'number') return null;
    return { ...freshState(), ...s, upgrades: s.upgrades || {}, story: s.story || {} };
  }
  let G = freshState(), T = null, nextT = null, paused = false, Z = 10, rbTab = 0, mapSel = HOME;
  let sel = [], inspOn = false, uvOn = false, lampOn = true, modalTok = 0, calling = false;
  let bulletinMsg = '', bulletinShown = false, uvPos = { x: 200, y: 200 }, suppressClick = false;
  const lvl = () => (G.mode === 'endless' ? 7 : G.day);
  const dusk = () => clamp((G.min - 480) / 480, 0, 1);
  const rainy = () => G.day % 3 === 0;

  /* ---------- CCTV: orang-orang di lajur ---------- */
  const COATS = [[.20,.25,.31],[.34,.16,.13],[.20,.28,.21],[.36,.30,.20],[.27,.23,.30],[.30,.31,.30],[.13,.14,.16]];
  const SKINS = [[.58,.42,.32],[.47,.32,.22],[.34,.22,.15],[.22,.14,.09]];
  const cam = { q: [], all: [], guards: [], gate: 0, gateTo: 0, alarm: 0, runner: null, runAt: 0, t: 0 };
  const walker = (x, z) => ({ x, z, path: [], speed: 1.5, step: 0, dir: Math.PI / 2, coat: P(COATS), skin: P(SKINS), hair: P([[.05,.045,.04],[.10,.07,.05],[.28,.27,.26]]), bag: R(3) > 0, h: .93 + Math.random() * .12 });
  const spot = i => [-1.5 - i * .86, (i % 2) * .16 - .05];
  function initQueue() {
    cam.q = Array.from({ length: 10 }, (_, i) => walker(...spot(i)));
    cam.guards = [0, 1].map(i => ({ ...walker(3.5 + i * .9, -1 - i * .2), dir: -.3 + i * .5, coat: [.13, .20, .17], guard: 1, bag: false, home: [3.5 + i * .9, -1 - i * .2] }));
    cam.all = [...cam.q, ...cam.guards]; cam.active = null; cam.runner = null; cam.gate = cam.gateTo = cam.alarm = 0;
  }
  function advanceQueue() {
    const f = cam.q.shift(); if (!f) return;
    f.path = [[-.9, -.35], [-.35, -.62]]; f.face = Math.PI; cam.active = f;
    const n = walker(-13, .1); cam.q.push(n); cam.all.push(n);
    cam.q.forEach((p, i) => { p.path = [spot(i)]; });
  }
  function leave(kind) {
    const a = cam.active; if (!a) return; cam.active = null; a.gone = true;
    if (kind === 'ok') { a.path = [[1.5, -.1], [6, .2], [16, .5]]; cam.gateTo = 1; later(() => { cam.gateTo = 0; }, 4200); }
    else if (kind === 'tolak') a.path = [[-.6, 1.3], [-4, 2.5], [-15, 2.9]];
    else {
      const g = cam.guards[0]; cam.alarm = 2.6;
      g.path = [[.4, -.5]]; g.speed = 2.6; a.path = [[-.2, -.5]];
      later(() => { a.path = [[3, .6], [9, -1], [15, -6]]; a.speed = 1.3; g.path = [[2.6, .7], [5, 0], g.home]; g.speed = 1.4; cam.gateTo = 1; later(() => { cam.gateTo = 0; }, 3500); }, 1100);
    }
  }
  function startRunner() {
    const r = walker(-9, 2.3); r.path = [[14, 3.1]]; r.speed = 2.1; r.run = 1; r.bag = false;
    cam.runner = r; cam.all.push(r); $('cctv').classList.add('alert'); $('cam-msg').textContent = 'GERAKAN DI LAJUR 2';
    sfx('err'); tip('run');
  }
  function endRunner(caught) {
    const r = cam.runner; if (!r) return; cam.runner = null;
    $('cctv').classList.remove('alert'); $('cam-msg').textContent = caught ? 'PELARI DIAMANKAN' : 'PELARI LOLOS';
    setTimeout(() => { if (!cam.runner) $('cam-msg').textContent = ''; }, 4500);
    if (caught) {
      cam.alarm = 3; r.run = 0; r.speed = .9; r.path = [[r.x + .4, 2.6], [r.x - .5, 2.4], [-15, 2.6]]; r.gone = true;
      const g = cam.guards[1]; g.speed = 3.2; g.path = [[r.x + .7, 2.3], [r.x, 2.2], g.home];
      G.cash += 15; setStatus('Pelari tertangkap. Bonus Rp15 rb.', 'ok'); sfx('alarm');
    } else { r.gone = true; G.cash = Math.max(0, G.cash - 10); setStatus('Pelari lolos lewat lajur 2. Gaji dipotong Rp10 rb.', 'err'); sfx('err'); }
    updateHUD();
  }
  function pressAlarm() {
    if (!G.live || paused) return;
    if (cam.runner) return endRunner(true);
    if (cam.alarm > 0) return;
    cam.alarm = 1.6; sfx('alarm'); G.min += 10; setStatus('Alarm palsu. Antrean terhenti 10 menit.', 'err'); updateHUD();
  }
  function stepCam(dt) {
    cam.t += dt; cam.gate += clamp(cam.gateTo - cam.gate, -dt * 1.3, dt * 1.3); cam.alarm = Math.max(0, cam.alarm - dt);
    for (const p of cam.all) {
      const w = p.path[0];
      if (w) {
        const dx = w[0] - p.x, dz = w[1] - p.z, d = Math.hypot(dx, dz), m = p.speed * dt;
        if (d <= m) { p.x = w[0]; p.z = w[1]; p.path.shift(); if (!p.path.length) { p.step = 0; p.dir = p.face ?? (p.guard ? -.2 : Math.PI / 2); } }
        else { p.x += dx / d * m; p.z += dz / d * m; p.step += dt * (p.run ? 11 : 3.3 + p.speed * 2.1); p.dir = Math.atan2(dx, dz); }
      }
    }
    if (cam.runner && cam.runner.x > 7) endRunner(false);
    cam.all = cam.all.filter(p => !(p.gone && !p.path.length));
  }
  function drawCam(cv, w, h) { if (window.Scene?.ready) Scene.cctv(cv, w, h, { t: cam.t, dusk: dusk(), rain: rainy() ? 1 : 0, gate: cam.gate, alarm: cam.alarm > 0, people: cam.all }); }

  /* ---------- Wajah ----------
     Setiap ekspresi dirender sekali menjadi potret diam, lalu dianimasikan dengan menempelkan
     potongan mata dan mulut. Ringan di HP dan detailnya bisa jauh lebih tinggi. */
  const look = { set: null, mood: 'normal', prev: '', fade: 1, blinkAt: 0, gazeAt: 0, eye: '', slide: -1, slideTo: -1, drawn: false };
  const MOODS = {
    normal: { smile: 0, brow: 0, sweat: 0 }, nervous: { smile: -.35, brow: .9, sweat: .8 }, happy: { smile: .8, brow: .25, sweat: 0 },
    angry: { smile: -.5, brow: -1, sweat: 0 }, shock: { smile: -.3, brow: 1.2, sweat: .6, open: .6 }
  };
  /* HP lemah langsung memakai mode ringan; yang lain pindah sendiri kalau laju gambarnya turun */
  let lite = (navigator.deviceMemory || 8) <= 3;
  const ringan = () => { lite = true; document.body.classList.add('ringan'); }; if (lite) ringan();
  const loadFace = p => window.People?.ready ? People.load(p) : gfx.then(() => People.load(p));
  const EYES = [.24, .285, .52, .14], MOUTH = [.32, .455, .36, .19];
  const PARTS = { l: [EYES, { gx: -.85 }], r: [EYES, { gx: .85 }], d: [EYES, { gx: .3, gy: -.6 }], c: [EYES, { blink: 1 }], h: [MOUTH, { open: .4 }], o: [MOUTH, { open: .85 }] };
  let jobs = [], gfxOk, allOk; const gfx = new Promise(r => { gfxOk = r; }), everything = new Promise(r => { allOk = r; });
  function piece(src, [x, y, w, h]) {
    const FACE = src.width;
    const cv = document.createElement('canvas'), W = cv.width = Math.round(w * FACE), H = cv.height = Math.round(h * FACE), c = cv.getContext('2d');
    c.drawImage(src, -Math.round(x * FACE), -Math.round(y * FACE)); c.globalCompositeOperation = 'destination-in'; c.scale(W / 2, H / 2);
    const g = c.createRadialGradient(1, 1, .68, 1, 1, 1); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(0, 0, 2, 2); return cv;
  }
  /* mengantrekan potret: suasana utama lengkap lebih dulu, reaksi setelah cap menyusul */
  function portraits(model, first) {
    const FACE = lite ? 480 : 640, set = { model, first, m: {} }, pose = (m, o) => ({ gx: .04, yaw: .05, ...MOODS[m], ...o });
    const base = m => () => { set.m[m] ??= { base: People.still(model, FACE, pose(m)) }; };
    set.ensure = base(first); const add = f => jobs.push({ set, f });
    add(set.ensure);
    for (const k in PARTS) add(() => { set.m[first][k] = piece(People.still(model, FACE, pose(first, PARTS[k][1]), PARTS[k][0], set.m[first].base), PARTS[k][0]); });
    for (const m of ['happy', 'angry', 'nervous', 'normal', 'shock']) if (m !== first) { add(base(m)); add(() => { set.m[m].h = piece(People.still(model, FACE, pose(m, { open: .5 }), MOUTH, set.m[m].base), MOUTH); }); }
    return set;
  }
  const mood = m => { if (look.mood !== m) { look.prev = look.mood; look.mood = m; look.fade = 0; } };
  let talking = false;
  function drawPerson(now, dt) {
    const cv = $('person'), bw = cv.clientWidth, bh = cv.clientHeight; if (bw < 10) return;
    const k = Math.min(devicePixelRatio || 1, lite ? 1.4 : 2, 1000 / Math.max(bw, bh)), W = Math.round(bw * k), H = Math.round(bh * k), c = cv.getContext('2d');
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } else c.clearRect(0, 0, W, H);
    const set = look.set; if (!set) return;
    const s = now / 1000, nerv = T ? T.nerv : 0, d = look.slideTo - look.slide; look.fade = Math.min(1, look.fade + dt * 4);
    look.slide += clamp(d, -dt * 1.9, dt * 1.9); const walking = Math.abs(d) > .02;
    if (now > look.blinkAt) look.blinkAt = now + (nerv > .5 ? 600 + R(1400) : 2200 + R(3600));
    if (now > look.gazeAt) { look.gazeAt = now + (nerv > .5 ? 300 + R(800) : 1300 + R(2600)); look.eye = Math.random() < (nerv > .5 ? .7 : .2) ? P(['l', 'r', 'd']) : ''; }
    const cur = set.m[look.mood] || set.m[set.first]; if (!cur) return;
    const S = Math.min(W, H), br = Math.sin(s * (nerv > .5 ? 3.1 : 1.5)), nod = talking ? Math.sin(s * 5.3) * .004 : 0;
    c.save(); c.imageSmoothingQuality = 'high';
    c.translate(W * .5 - W * .045 + look.slide * W + Math.sin(s * .43) * S * .006, H + S * .012 + (walking ? Math.abs(Math.sin(s * 7)) * S * .012 : 0));
    c.rotate(Math.sin(s * .37) * .009 + nod + (walking ? Math.sin(s * 7) * .012 : 0)); c.scale(1 + br * .0016, 1 + br * .0042);
    const at = (im, b) => c.drawImage(im, b[0] * S - S / 2, b[1] * S - S, b[2] * S, b[3] * S), all = [0, 0, 1, 1];
    const old = look.fade < 1 && set.m[look.prev]; if (old && old !== cur) { at(old.base, all); c.globalAlpha = look.fade; }
    at(cur.base, all);
    const eye = look.blinkAt - now < 130 ? 'c' : walking ? (look.slideTo > look.slide ? 'r' : 'l') : look.eye; if (cur[eye]) at(cur[eye], EYES);
    if (talking) { const v = Math.abs(Math.sin(s * 10.5) * Math.sin(s * 6.1 + 1)), m = v > .55 ? cur.o || cur.h : v > .18 ? cur.h : null; if (m) at(m, MOUTH); }
    c.restore();
  }
  function hydrate(root) {
    root.querySelectorAll('canvas[data-face]').forEach(async cv => {
      const p = JSON.parse(cv.dataset.face); cv.removeAttribute('data-face');
      const m = await loadFace(p); People.render(m, 246, 306, {}, cv, 0, true); cv.closest('.pass')?.querySelector('.hantu').getContext('2d').drawImage(cv, 0, 0, 123, 153);
    });
    root.querySelectorAll('canvas[data-fp]').forEach(cv => { const [t, c] = cv.dataset.fp.split('|'); drawFinger(cv, t, c); });
  }
  const faceTag = p => `<canvas data-face='${JSON.stringify(p)}' width="246" height="306"></canvas>`;
  function makeTraits(sex) {
    const f = sex === 'P';
    return { seed: +(Math.random() * 900).toFixed(3), sex, s: R(4), hc: R(8) === 0 ? 3 : R(3), h: R(4), oc: R(6), b: f ? 0 : R(3), g: R(4) === 0, hat: f ? 0 : (R(5) === 0 ? 1 : 0) };
  }
  /* Orang lain yang sekilas mirip: beda tulang, ditambah minimal dua ciri yang bisa dilihat. */
  function lookalike(p) {
    const o = { ...makeTraits(p.sex), s: p.s, hc: p.hc === 3 ? 1 : p.hc, hat: 0 };
    o.h = (p.h + 1 + R(2)) % 4;
    if (p.sex === 'L') o.b = (p.b + 1 + R(2)) % 3; else o.g = !p.g;
    if (G.day < 3 || R(2)) o.s = clamp(p.s + (p.s < 2 ? 1 : -1), 0, 3);
    return o;
  }

  /* Sidik jari: garis papiler dihitung per piksel, kode yang sama selalu menghasilkan gambar yang sama. */
  function drawFinger(cv, type, code) {
    const w = cv.width = 132, h = cv.height = 158, x2 = cv.getContext('2d'), im = x2.createImageData(w, h);
    let sd = 7; for (const ch of code + type) sd = (sd * 31 + ch.charCodeAt(0)) % 9973;
    const a = sd % 7, b = sd % 11, cx = w / 2 + (a - 3) * 1.6, cy = h * .46 + (b - 5) * 1.3, tilt = (sd % 5 - 2) * .09;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let x = i - cx, y = j - cy; const wob = Math.sin(x * .09 + a) * 2 + Math.sin(y * .075 + b) * 2.4 + Math.sin((x + y) * .05) * 1.5; x += y * tilt;
      let f;
      const arch = (amp, wd) => y + amp * Math.exp(-(x * x) / wd);
      if (type === 'Whorl') { const r = Math.hypot(x, y * .82); f = r + Math.atan2(y, x) * .95; f = y > 30 ? f * (1 - (y - 30) / 90) + arch(20, 900) * ((y - 30) / 90) : f; }
      else if (type === 'Loop') { const lx = x - Math.max(0, y) * .55; f = y < 0 ? Math.hypot(lx, y * .9) : Math.abs(lx); }
      else if (type === 'Arch') f = arch(20, 1100);
      else f = y + 46 * Math.exp(-Math.abs(x) / 13);
      const ridge = Math.sin((f + wob) * 1.06), ov = Math.hypot((i - w / 2) / (w * .44), (j - h / 2) / (h * .47));
      const sp = Math.sin(i * 12.9898 + j * 78.233 + sd) * 43758.5453, n = sp - Math.floor(sp);
      const pr = .62 + .38 * Math.sin(i * .05 + a) * Math.cos(j * .04 + b);
      let v = clamp((ridge + .28) * 2.1, 0, 1) * clamp((1.02 - ov) * 7, 0, 1) * pr * (n > .07 ? 1 : .2);
      const k = (j * w + i) * 4; im.data[k] = 34; im.data[k + 1] = 36; im.data[k + 2] = 44; im.data[k + 3] = v * 235;
    }
    x2.putImageData(im, 0, 0);
  }

  /* ---------- Dialog ---------- */
  function closeModal(tok) { if (tok !== undefined && tok !== modalTok) return; const v = $('veil'); v.hidden = true; v.className = ''; $('dlg').innerHTML = ''; }
  function openModal(body, actions = [], cls = '') {
    clearSel(); $('ask-menu').hidden = true;
    const tok = ++modalTok, d = $('dlg');
    $('veil').className = cls === 'home' ? 'home' : ''; d.className = cls;
    d.innerHTML = body + (actions.length ? '<div class="dlg-acts"></div>' : '');
    actions.forEach(a => {
      const b = document.createElement('button'); b.className = 'btn ' + (a.cls || ''); b.textContent = a.label;
      b.addEventListener('click', () => { initAudio(); if ((a.onClick ? a.onClick() : true) !== false) closeModal(tok); });
      d.lastElementChild.append(b);
    });
    $('veil').hidden = false; d.scrollTop = 0; hydrate(d);
    const first = d.querySelector('.dlg-acts .g') || d.querySelector('.mode'); if (first) first.focus({ preventScroll: true }); d.scrollTop = 0;
    return tok;
  }

  /* ---------- Panel ---------- */
  function setStatus(t, cls = '') { const s = $('status'); s.textContent = t; s.className = cls; }
  function gauge(id, v, bad) { const e = $(id), d = e.lastElementChild; if (d.textContent !== String(v)) d.textContent = v; e.classList.toggle('bad', !!bad); }
  const clockText = () => `${pad(G.min / 60)}:${pad(G.min % 60)}`;
  function updateHUD() {
    gauge('hud-date', fmt(dayDate(G.day)));
    gauge('hud-clock', G.mode === 'relaxed' ? 'Bebas' : clockText(), G.mode !== 'relaxed' && G.min >= 900);
    gauge('hud-mode', G.mode === 'campaign' ? `${G.day}/7` : G.day);
    gauge('hud-cash', `Rp${G.cash} rb`);
    $('hud-warn').title = `${G.warn} teguran`; $('hud-warn').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < G.warn));
    gauge('hud-combo', G.streak);
    gauge('hud-hp', ['Kritis', 'Kritis', 'Lemah', 'Sehat'][clamp(G.hp, 0, 3)], G.hp < 3);
    $('win').classList.toggle('rainy', rainy());
  }
  function enableControls() {
    const l = lvl(), busy = !G.live || !T || T.done;
    $('btn-call').disabled = !G.live || !!T || calling; $('btn-call').classList.toggle('siap', G.live && !T && !calling);
    const hot = !!(T && !T.done && T.found && !T.confronted);
    const ask = $('btn-ask'); ask.disabled = busy || (l < 2 && !hot && !T.person.hat); ask.lastElementChild.textContent = hot ? 'Desak' : 'Tanya'; ask.classList.toggle('hot', hot);
    $('btn-fp').disabled = busy || l < 3 || T.fpDone || dark.on;
    $('btn-xray').disabled = busy || l < 4 || T.scanned || dark.on;
    $('btn-fp').title = l < 3 ? 'Tersedia mulai hari 3' : ''; $('btn-xray').title = l < 4 ? 'Tersedia mulai hari 4' : ''; ask.title = l < 2 ? 'Tersedia mulai hari 2' : '';
    document.querySelectorAll('.stamp').forEach(b => { b.disabled = busy; });
    if (busy) $('ask-menu').hidden = true;
  }

  /* ---------- Percakapan ---------- */
  let typing = null;
  function logLine(cls = '') { const p = document.createElement('p'); p.className = cls; $('log').append(p); return p; }
  function finishTyping() { if (!typing) return; clearInterval(typing.id); typing.el.innerHTML = typing.full; typing = null; talking = false; }
  function speak(text, key, label) {
    finishTyping();
    const el = logLine(), who = T ? T.name.split(' ')[0] : 'Pelintas', full = `<b>${who}:</b> ${text}`;
    if (key) { el.dataset.k = key; el.dataset.label = label; }
    const pitch = T && T.sex === 'P' ? 255 + R(50) : 145 + R(35), box = $('log');
    talking = true; let i = 0;
    typing = { el, full, id: setInterval(() => {
      i += 1; el.innerHTML = `<b>${who}:</b> ${text.slice(0, i)}`; box.scrollTop = box.scrollHeight;
      if (i % 4 === 0) sfx('blip', pitch + R(18) - 9);
      if (i >= text.length) finishTyping();
    }, 24) };
  }
  function note(text, cls = 'sys') { finishTyping(); logLine(cls).textContent = text; $('log').scrollTop = 1e5; }

  /* ---------- Dokumen ---------- */
  let uid = 0;

  function seal(star, word) {
    const i = 's' + (++uid), c = '#2a3c86';
    return `<svg class="seal" viewBox="0 0 100 100"><defs><path id="${i}a" d="M12 50a38 38 0 0 1 76 0"/><path id="${i}b" d="M8.500 50a41.500 41.500 0 0 0 83 0"/></defs><g fill="none" stroke="${c}"><circle cx="50" cy="50" r="47" stroke-width="2.600"/><circle cx="50" cy="50" r="32" stroke-width="1.400"/>
      <g fill="${c}" stroke="none" font-family="Barlow Condensed,sans-serif" font-weight="700" text-anchor="middle"><text font-size="12"><textPath href="#${i}a" startOffset="50%">IMIGRASI</textPath></text><text font-size="10.500"><textPath href="#${i}b" startOffset="50%">REPUBLIK NUSA</textPath></text><text x="50" y="67" font-size="14">${word}</text></g>
      <path d="M50 24l4.700 9.800 10.800 1.500-7.900 7.500 1.900 10.700L50 48.300l-9.500 5.200 1.900-10.700-7.900-7.500 10.800-1.500z" stroke-width="1.800" ${star ? `fill="${c}"` : ''}/></g></svg>`;
  }
  const SCRIBBLE = ['M3 15C10 2 14 2 13 12S22 4 27 9s6 4 11-2 7 8 13 3 9-3 15-4', 'M4 12c5-12 12-9 8 2s10-9 14-3-2 9 6 2 9 3 15-1 8 4 19-3', 'M3 9c9-5 13 8 7 9S17 2 24 6s-1 12 7 5 5 6 12 0 14 3 23-5', 'M5 16C3 4 12 0 12 8s-8 9-3 4 12-6 14-2 5 3 8-1 3 7 8 3 8-8 10-3 6 3 13-1M8 18c16-3 34-4 52-3', 'M4 6c8-6 15-2 9 5S4 17 9 11 23 2 26 7s-5 8 1 6 7-8 11-4 1 7 7 3 9-5 20-6'];
  /* tanda tangan mengikuti nama, jadi orang yang sama selalu menulis bentuk yang sama */
  const sign = n => `<span class="sign"><svg viewBox="0 0 70 20"><path d="${n ? SCRIBBLE[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % SCRIBBLE.length] : P(SCRIBBLE)}"/></svg></span>`;
  const rows = r => `<dl>${r.map(([l, v, k, lb, m]) => `<dt>${l}</dt><dd class="${m ? 'm' : ''}"${k ? ` data-k="${k}" data-label="${lb || l}"` : ''}>${v}</dd>`).join('')}</dl>`;

  const LAUREL = [-1, 1].map(m => Array.from({ length: 9 }, (_, i) => { const a = (.10 + i * .105) * Math.PI, x = 50 + m * 38 * Math.sin(a), y = 50 + 38 * Math.cos(a); return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3" ry="7.500" transform="rotate(${(m * (a * -57.3 + 62)).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }).join('')).join('');
  const CHARGE = {
    [HOME]: '<path d="M50 20l7.600 17.800 19.300 1.700-14.600 12.700 4.400 18.900L50 61.100 33.300 71.100l4.400-18.900-14.600-12.700 19.300-1.700z"/>',
    Veloria: '<path d="M47 33h6v34c7-1 12-5 14-11l-5 1 8-12 5 13-4-1c-3 12-12 18-21 21-9-3-18-9-21-21l-4 1 5-13 8 12-5-1c2 6 7 10 14 11zM38 36h24v5H38z"/><circle cx="50" cy="26" r="5.500" fill="none" stroke="currentColor" stroke-width="3.500"/>',
    Kestrana: '<path d="M50 24c4 0 6 3 6 6l5 3-5 1c0 3 1 4 3 5 7-1 13-6 19-14-1 9-3 15-7 20l4-1c-3 6-7 10-11 12l3 1c-4 4-8 6-11 6l5 12-6-3-5 6-5-6-6 3 5-12c-3 0-7-2-11-6l3-1c-4-2-8-6-11-12l4 1c-4-5-6-11-7-20 6 8 12 13 19 14 2-1 3-2 3-5-1-6 1-10 6-10z"/>',
    Dumara: '<path d="M62 27a26 26 0 1 0 8 37 21 21 0 1 1-8-37z"/><path d="M63 37l3 7.500 8 .600-6.100 5.200 1.900 7.800-6.800-4.200-6.800 4.200 1.900-7.800-6.100-5.200 8-.600z"/>'
  };
  const emblem = n => `<svg class="emb" viewBox="0 0 100 100" fill="currentColor">${LAUREL}${CHARGE[n]}</svg>`;
  const PRINT = '<div class="guil"></div>';
  function uvLayer(real) {
    if (!real) return '<div class="uv" style="background:rgba(96,120,255,.55)"></div>';
    const c = ['#6dff9c', '#5fe3ff', '#ffe66b']; let h = '';
    for (let i = 0; i < 26; i++) { const x = R(220), y = R(200), q = () => R(24) - 12; h += `<path d="M${x} ${y}q${q()} ${q()} ${q() * 1.6} ${q()}" stroke="${c[i % 3]}" stroke-width="1.200"/>`; }
    return `<div class="uv"><svg viewBox="0 0 220 200" preserveAspectRatio="xMidYMid slice" fill="none" style="filter:drop-shadow(0 0 3px #4dff8c)">${h}<g stroke="#7dffa6" stroke-width="2"><circle cx="110" cy="100" r="44"/><path d="M110 64l11 23 25 3.500-18.500 17.500 4.500 25-22-12-22 12 4.500-25L74 90.500 99 87z" fill="rgba(125,255,166,.35)"/></g></svg></div>`;
  }
  function oldStamps() {
    const list = [['PORT ELAN', '#7a2f5c'], ['DROVIK', '#2f4a7c'], ['AL HADI', '#1f6b4c'], ['CASTOR', '#94392a'], ['SERUNI', '#3a3f86'], ['ULMEN', '#3b3b3f']].sort(() => Math.random() - .5).slice(0, 2 + R(3)), i = 'c' + (++uid);
    const F = ['<rect x="3" y="3" width="94" height="54" rx="5"/><rect x="7" y="7" width="86" height="46" rx="2" stroke-width="1"/>', '<ellipse cx="50" cy="30" rx="47" ry="27"/><ellipse cx="50" cy="30" rx="42" ry="22" stroke-width="1"/>', '<path d="M16 3h68l13 27-13 27H16L3 30z"/>', '<path d="M3 3h94v54H3zM3 19h94M3 42h94"/>'];
    return `<svg class="stamps" viewBox="0 0 292 126"><g>` + list.map(([n, c], k) => `<g transform="translate(${8 + k * 66 + R(20)} ${14 + (k * 37) % 50 + R(12)}) rotate(${R(44) - 22} 50 30) scale(${.86 + Math.random() * .2})" fill="none" stroke="${c}" stroke-width="2.200" opacity="${(.34 + Math.random() * .3).toFixed(2)}">${F[(k + n.length) % 4]}<g fill="${c}" stroke="none" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-weight="700"><text x="50" y="17" font-size="9">${k % 2 ? 'KELUAR' : 'MASUK'}</text><text x="50" y="${33 + k % 2}" font-size="13.500">${pad(1 + R(28))} ${P(MONTHS).toUpperCase()} 40</text><text x="50" y="50" font-size="10">${n}</text></g></g>`).join('') + '</g></svg>';
  }
  function buildPassport(d) {
    const c = COUNTRIES[d.nat], up = s => s.toUpperCase().replace(/\s+/g, '&lt;');
    const [f, l] = d.name.split(' ');
    const m1 = `P&lt;${c.code}${up(l)}&lt;&lt;${up(f)}${'&lt;'.repeat(Math.max(0, 30 - l.length - f.length))}`, m2 = `${d.no}&lt;${1 + R(9)}${c.code}${d.sex}${'&lt;'.repeat(18)}0${R(9)}`;
    const F = (l, v, k, lb, cls = '', w = '') => `<div class="${w}"><dt>${l}</dt><dd class="${cls}"${k ? ` data-k="${k}" data-label="${lb}"` : ''}>${v}</dd></div>`;
    return `<div class="doc pass" style="--cov:${c.col};--pg:${c.page}">
      <div class="pg visa">${PRINT}${emblem(d.nat)}<span class="ttl">Visa</span><span class="hal">${6 + R(20)}</span>${oldStamps()}</div>
      <div class="pg data">${PRINT}
        <div class="pass-top">${emblem(d.nat)}<span>${c.full}</span><small>Paspor<i>P ${c.code}</i></small></div>
        <div class="pass-grid"><div class="pass-photo" data-k="p_photo" data-label="Foto paspor">${faceTag(d.photo)}<i class="holo">${emblem(d.nat)}</i></div>
          <div class="f"><canvas class="hantu" width="123" height="153"></canvas>${F('Nama', d.name, 'p_name', 'Nama paspor', '', 'w')}${F('Lahir', d.dob, 'p_dob', 'Tanggal lahir')}${F('Kelamin', d.sex)}${F('Negara', d.nat, 'p_nat', 'Negara paspor')}${F('Diterbitkan di', d.city, 'p_city', 'Kota penerbit')}${F('Nomor', d.no, 'p_no', 'Nomor paspor', 'm')}${F('Berlaku s.d.', d.exp, 'p_exp', 'Masa berlaku')}${lvl() >= 2 ? F('Fisik', `${d.h}cm ${d.w}kg`, 'p_phys', 'Fisik paspor') : ''}${lvl() >= 3 ? F('Sidik jari', `${d.fp}`, 'p_fp', 'Kode sidik paspor', 'm') : ''}</div></div>
        <div class="mrz">${m1}<br>${m2}</div>${uvLayer(true)}</div>
      <i class="jahit"></i></div>`;
  }
  /* baris formulir bernomor: label tercetak kecil, isi diketik di dalam kotak */
  const kolom = r => `<dl class="form">${r.map(([l, v, k, lb, m, w], i) => `<div class="${w || ''}"><dt>${i + 1}. ${l}</dt><dd class="${m ? 'm' : ''}"${k ? ` data-k="${k}" data-label="${lb || l}"` : ''}>${v}</dd></div>`).join('')}</dl>`;
  const head = (nat, org, title) => `<div class="kop">${emblem(nat)}<div><small>${org}</small><b>${title}</b></div></div>`;
  const buildPermit = (serial, r, sealSvg, fake) => `<div class="doc permit">${PRINT}${head(HOME, 'Imigrasi Nusa Lintang', 'Izin Masuk')}<div class="doc-body"><div class="no"><span>Formulir IM-2</span><span>No. ${serial}</span></div>${kolom(r)}<div class="permit-foot"><div class="ttd">${sign('Direktur')}<small>Pejabat penerbit</small><div class="barcode"></div></div><div data-k="i_seal" data-label="Cap izin">${sealSvg}</div></div></div>${uvLayer(!fake)}</div>`;
  const buildWork = (name, sector, exp, photo) => `<div class="doc work">${PRINT}<div class="doc-head"><span>Kartu Kerja</span><small>Nusa Lintang</small></div><div class="kartu"><div class="kartu-foto">${faceTag(photo)}</div><dl>${[['Nama', name], ['Bidang', sector], ['Sponsor', 'PT Lintang Karya'], ['Berlaku', exp]].map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl></div><i class="holo">${emblem(HOME)}</i><div class="lan"></div>${uvLayer(true)}</div>`;
  const buildVax = (name, date) => { const i = 'k' + (++uid); return `<div class="doc vax"><div class="vax-top"><svg viewBox="0 0 40 40"><path d="M15 3h10v12h12v10H25v12H15V25H3V15h12z"/></svg><div><b>Kartu Vaksinasi</b><small>Sertifikat internasional</small></div></div><div class="doc-body"><div class="isi"><small>Nama pemegang</small><p>${name}</p></div><table><tr><th>Vaksin</th><th>Tanggal</th><th>Kode</th></tr><tr><td>Demam Lembah</td><td class="tulis" data-k="v_date" data-label="Tanggal vaksin">${date}</td><td class="stiker">DL-${41 + R(40)}A</td></tr><tr><td></td><td></td><td></td></tr></table>${sign('Dokter')}<small class="dok">Petugas medis</small><svg class="clinic" viewBox="0 0 100 100"><defs><path id="${i}a" d="M13 50a37 37 0 0 1 74 0"/></defs><g fill="none" stroke="#2b3f92" stroke-width="2.400"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="31" stroke-width="1.300"/><g fill="#2b3f92" stroke="none"><path d="M45 34h10v9h9v10h-9v9H45v-9h-9V43h9z"/><text font-size="11" font-weight="700" font-family="Barlow Condensed,sans-serif" text-anchor="middle"><textPath href="#${i}a" startOffset="50%">KLINIK PERBATASAN</textPath></text></g></g></svg></div></div>`; };
  const buildCustoms = (list, name) => `<div class="doc customs">${head(HOME, 'Bea Cukai Nusa Lintang', 'Deklarasi Barang')}<div class="doc-body"><div class="isi"><small>1. Nama pelintas</small><p>${name}</p></div><div class="isi garis"><small>2. Isi koper, tulis semua barang</small><p data-k="d_list" data-label="Deklarasi barang">${list}</p></div><div class="janji"><small>Saya menyatakan isian ini benar.</small>${sign(name)}</div></div></div>`;
  const buildAfis = t => `<div class="doc afis">${head(HOME, 'Laboratorium Identifikasi', 'Sidik Jari')}<div class="doc-body"><div class="pair"><div data-k="fp_id" data-label="Sidik di loket"><canvas data-fp="${t.fpType}|${t.fpCode}"></canvas>Di loket<br><span class="mono">${t.fpCode}</span></div><div><canvas data-fp="${t.refType}|${t.refCode}"></canvas>Arsip paspor<br><span class="mono">${t.refCode}</span></div></div></div></div>`;
  const buildMissing = (name, k) => `<div class="doc none" data-k="${k}" data-label="${name} tidak ada"><p>${name} tidak diserahkan.</p></div>`;

  function decisionMark(type, reason, pos) {
    const i = 'm' + (++uid), date = fmt(dayDate(G.day)).toUpperCase(), c = { ok: '#1f6a45', tolak: '#a02a1f', tahan: '#43307a' }[type], w = { ok: 'DISETUJUI', tolak: 'DITOLAK', tahan: 'DITAHAN' }[type];
    return `<div class="mark" style="${pos}transform:rotate(${-(3 + R(9))}deg)"><svg viewBox="0 0 190 84" width="172" height="76"><g fill="none" stroke="${c}"><rect x="4" y="4" width="182" height="76" rx="${type === 'ok' ? 12 : 3}" stroke-width="5"/><path d="M12 58H178" stroke-width="2"/><g fill="${c}" stroke="none" font-family="Barlow Condensed,sans-serif" font-weight="700" text-anchor="middle"><text x="95" y="47" font-size="38">${w}</text><text x="95" y="73" font-size="13">POS 04  ${date}</text></g></g></svg>${reason ? `<em>${reason}</em>` : ''}</div>`;
  }

  /* ---------- Membuat pelintas ---------- */
  function generate(story) {
    const l = lvl(), today = dayDate(G.day);
    let bad = '', forgot = '';
    const avail = Object.keys(VIOLATIONS).filter(k => VIOLATIONS[k][0] <= l && (k !== 'wanted' || G.wanted.length));
    if (story) bad = story.bad;
    else if (Math.random() < (G.speed === 'extreme' ? .64 : .54)) {
      /* aturan baru hari ini lebih sering muncul supaya langsung terpakai */
      const fresh = avail.filter(k => VIOLATIONS[k][0] === l);
      bad = fresh.length && Math.random() < .4 ? P(fresh) : P(avail);
    } else if (l >= 2 && Math.random() < .22) forgot = P(['noizin', ...(l >= 3 ? ['nowork'] : []), ...(l >= 4 ? ['novax'] : [])]);

    const makeNo = c => { let n; do { n = COUNTRIES[c].pre + (100000 + R(900000)); } while (G.wanted.some(w => w.no === n)); return n; };
    let sex = story ? story.sex : P(['L', 'P']), name = story ? story.name : '';
    const taken = Object.values(STORY).map(s => s.name);
    while (!name || (!story && (taken.includes(name) || G.wanted.some(w => w.name === name)))) name = P(NAMES[sex]) + ' ' + P(LAST);
    let nat = story ? story.nat : P(Object.keys(COUNTRIES).slice(l > 1 ? 0 : 1)), no = makeNo(nat);
    let person = story ? { b: 0, hat: 0, ...story.look, sex } : makeTraits(sex);
    let fpType = P(FP_TYPES), fpCode = 'FP-' + (1000 + R(9000)), liveType = fpType, liveCode = fpCode;

    if (bad === 'wanted') { const w = P(G.wanted); ({ name, sex, no, nat, fpType, fpCode } = w); person = { ...w.traits }; liveType = fpType; liveCode = fpCode; }
    if (bad === 'fp_bad') { liveType = P(FP_TYPES.filter(t => t !== fpType)); liveCode = 'FP-' + (1000 + R(9000)); }
    if (!story) {
      if ((['noizin','num','name','seal','lie','stay','nowork','vax'].includes(bad) || forgot) && nat === HOME) { nat = P(['Veloria', 'Dumara']); no = makeNo(nat); }
      if (bad === 'ban') { nat = 'Kestrana'; no = makeNo(nat); }
      else if (bad !== 'wanted' && l >= 5 && nat === 'Kestrana') { nat = P(['Veloria', 'Dumara']); no = makeNo(nat); }
    }
    const photo = bad === 'face' ? lookalike(person) : { ...person, hat: 0, oc: bad === 'wanted' ? person.oc : R(6) };

    const h = sex === 'P' ? 152 + R(19) : 164 + R(21), w = sex === 'P' ? 46 + R(23) : 58 + R(31);
    const boothH = bad === 'phys_h' ? h + (R(2) ? 1 : -1) * (9 + R(6)) : h, boothW = bad === 'phys_w' ? w + (R(2) || w < 60 ? 1 : -1) * (12 + R(8)) : w;
    const isHome = nat === HOME, other = P(Object.keys(COUNTRIES).filter(c => c !== nat));
    const city = P(COUNTRIES[bad === 'city' ? other : nat].cities);
    const dd = 1 + R(28), mm = R(12), yy = 1981 + R(36), dobTxt = (a, b, c) => `${pad(a)} ${MONTHS[b]} ${c}`, dob = dobTxt(dd, mm, yy);
    const exp = bad === 'exp' ? addDays(today, story ? -19 : -(3 + R(200))) : addDays(today, 30 + R(900));
    const why = (bad === 'nowork' || forgot === 'nowork') ? 'Bekerja' : story && story.id.startsWith('mira') ? 'Keluarga' : P(WHY), stay = P(STAY);

    const good = [...GOODS].sort(() => Math.random() - .5).slice(0, 2 + R(2));
    const bag = [...good, ...[...CLUTTER].sort(() => Math.random() - .5).slice(0, 2)].map(n => ({ n, bad: false }));
    if (bad === 'item') bag.push({ n: story?.contraband || P(BANNED), bad: true });
    bag.sort(() => Math.random() - .5);

    const sayWhy = bad === 'lie' ? P(WHY.filter(x => x !== why)) : why, sayStay = bad === 'stay' ? P(STAY.filter(x => x !== stay)) : stay;
    const answers = {
      why: isHome ? P(['Pulang. Rumah saya di sini.', 'Saya warga sini, mau pulang.']) : { Wisata: 'Jalan-jalan. Saya wisatawan.', Bekerja: 'Saya datang untuk bekerja.', Keluarga: 'Mengunjungi keluarga.', Berdagang: 'Berdagang. Saya punya pembeli di kota.', Studi: 'Saya mau kuliah di sini.' }[sayWhy],
      stay: isHome ? 'Seterusnya. Saya tinggal di sini.' : `${sayStay[0].toUpperCase() + sayStay.slice(1)}.`,
      dob: bad === 'dob' ? P([`Eh, ${dobTxt(1 + R(28), (mm + 3 + R(6)) % 12, yy + P([-3, -2, 2, 3]))}.`, `Sebentar. ${dobTxt(1 + R(28), (mm + 4 + R(5)) % 12, yy)}, saya kira.`]) : `${dob}.`,
      item: `${good.join(', ')}. ${bad === 'item' ? 'Sudah, itu saja.' : 'Silakan diperiksa.'}`
    };

    const docs = [buildPassport({ nat, name, sex, no, dob, city, photo, exp: fmt(exp), h, w, fp: fpCode })];
    let hidden = null;
    if (l >= 2 && !isHome) {
      const sv = bad !== 'seal' ? seal(1, 'LINTANG') : R(2) ? seal(0, 'LINTANG') : seal(1, 'LINTAMG');
      const d = buildPermit(`IM-41-${1000 + R(9000)}`, [
        ['Nama', bad === 'name' ? name.split(' ')[0] + ' ' + P(LAST.filter(x => !name.endsWith(x))) : name, 'i_name', 'Nama izin'],
        ['No. paspor', bad === 'num' ? no.slice(0, -1) + ((+no.slice(-1) + 1 + R(8)) % 10) : no, 'i_no', 'Nomor izin', 1],
        ['Tujuan', why, 'i_why', 'Tujuan izin'], ['Lama tinggal', stay, 'i_stay', 'Lama tinggal izin']], sv, bad === 'seal');
      if (bad === 'noizin' || forgot === 'noizin') { docs.push(buildMissing('Izin Masuk', 'noizin')); if (forgot) hidden = d; } else docs.push(d);
    }
    if (l >= 3 && !isHome && why === 'Bekerja') {
      const d = buildWork(name, P(['Medis', 'Logistik', 'Konstruksi']), fmt(addDays(today, 400)), photo);
      if (bad === 'nowork' || forgot === 'nowork') { docs.push(buildMissing('Kartu Kerja', 'nowork')); if (forgot) hidden = d; } else docs.push(d);
    }
    if (l >= 4 && !isHome) {
      const d = buildVax(name, bad === 'vax' ? `${pad(1 + R(28))} ${P(MONTHS)} ${2036 + R(4)}` : fmt(addDays(today, -(20 + R(250)))));
      if (forgot === 'novax') { docs.push(buildMissing('Kartu Vaksinasi', 'novax')); hidden = d; } else docs.push(d);
    }
    if (l >= 4) docs.push(buildCustoms(good.join(', '), name));

    const pairs = {
      exp: [['today','p_exp'],['r_exp','p_exp']], city: [['p_city','c_' + nat],['p_city','c_' + other],['p_nat','p_city'],['r_city','p_city']],
      face: [['win_face','p_photo'],['r_face','p_photo'],['r_face','win_face']], noizin: [['noizin','r_izin'],['noizin','p_nat']],
      num: [['p_no','i_no'],['r_izin','i_no']], name: [['p_name','i_name'],['r_izin','i_name']], dob: [['say_dob','p_dob'],['r_dob','say_dob']],
      phys_h: [['win_phys','p_phys'],['r_phys','win_phys'],['r_phys','p_phys']], phys_w: [['win_phys','p_phys'],['r_phys','win_phys'],['r_phys','p_phys']],
      seal: [['i_seal','sample'],['i_seal','r_seal']], lie: [['say_why','i_why'],['r_lie','say_why']], stay: [['say_stay','i_stay'],['r_lie','say_stay']],
      nowork: [['nowork','r_work'],['nowork','i_why']], fp_bad: [['fp_id','p_fp'],['fp_id','r_fp']],
      vax: [['v_date','r_vax'],['today','v_date']], novax: [['novax','r_vax'],['novax','p_nat']], item: [['d_list','scan'],['r_item','scan'],['say_item','scan']],
      ban: [['p_nat','r_ban'],['p_nat','c_Kestrana']], wanted: [['p_name','wanted'],['p_no','wanted'],['p_photo','wanted'],['win_face','wanted'],['fp_id','wanted'],['p_fp','wanted'],['p_name','r_w']]
    }[bad || forgot] || [];

    const crime = bad && VIOLATIONS[bad][1] === 'tahan';
    const nerv = story ? (story.calm ? .1 : .6) : Math.random() < (crime ? .72 : bad ? .4 : .14) ? .55 + Math.random() * .45 : Math.random() * .3;
    const t = { story, bad, forgot, hidden, name, sex, nat, person, photo, boothH, boothW, fpCode: liveCode, fpType: liveType, refCode: fpCode, refType: fpType, docs, pairs, answers, bag, nerv,
      bribe: !story && !!bad && l >= 2 && Math.random() < .22, asked: {}, checked: {}, hinted: '', fpDone: false, scanned: false, found: false, confronted: false, done: false };
    /* wajah dihitung lebih dulu selagi pemain memeriksa orang sebelumnya */
    t.ready = Promise.all([loadFace(person), loadFace(photo)]).then(([m]) => { t.face = portraits(m, t.nerv > .5 ? 'nervous' : 'normal'); });
    return t;
  }
  function prepareNext() {
    const s = G.mode === 'campaign' && STORY[G.day];
    nextT = generate(s && G.done + (T && !T.done ? 1 : 0) === s.at && !(s.id === 'mira2' && G.story.mira !== 'ok') ? s : null);
  }

  /* ---------- Catatan pemeriksaan: aturan diberi catatan pena setelah datanya dicocokkan ---------- */
  const RULE_OF = { p_exp: 'r_exp', p_city: 'r_city', p_photo: 'r_face', i_name: 'r_izin', i_no: 'r_izin', noizin: 'r_izin', p_phys: 'r_phys', win_phys: 'r_phys', say_dob: 'r_dob', i_seal: 'r_seal', nowork: 'r_work', say_why: 'r_lie', say_stay: 'r_lie', fp_id: 'r_fp', v_date: 'r_vax', novax: 'r_vax', scan: 'r_item', scan0: 'r_item', r_ban: 'r_ban', c_Kestrana: 'r_ban', wanted: 'r_w' };
  const WHERE = { exp: 'r_exp', city: 'r_city', face: 'r_face', noizin: 'r_izin', num: 'r_izin', name: 'r_izin', dob: 'r_dob', phys_h: 'r_phys', phys_w: 'r_phys', seal: 'r_seal', lie: 'r_lie', stay: 'r_lie', nowork: 'r_work', fp_bad: 'r_fp', vax: 'r_vax', novax: 'r_vax', item: 'r_item', ban: 'r_ban', wanted: 'r_w' };
  function tick(keys, ok) {
    const id = keys.find(k => k.startsWith('r_')) || (keys.includes('wanted') ? 'r_w' : keys.map(k => RULE_OF[k]).find(Boolean)); if (!id) return;
    T.checked[id] = ok && T.checked[id] !== 'tidak' ? 'ya' : ok ? T.checked[id] : 'tidak'; if (!$('rulebook').hidden && rbTab === 0) renderRulebook();
  }
  const HINT = 10;
  function hint() {
    if (!T || T.done) return setStatus('Belum ada pelintas di loket.', 'insp');
    if (T.hinted) return setStatus(T.hinted, 'insp');
    if (G.cash < HINT) return setStatus(`Kas kurang. Petunjuk butuh Rp${HINT} rb.`, 'err');
    G.cash -= HINT; const id = WHERE[T.bad || T.forgot], ru = RULES.find(x => x[1] === id);
    T.hinted = ru ? `Pengawas: periksa aturan nomor ${RULES.filter(x => x[0] <= lvl()).indexOf(ru) + 1} di buku.` : 'Pengawas: dari sini tidak terlihat ada yang janggal.';
    sfx('coin'); setStatus(T.hinted, 'insp'); updateHUD(); if (!$('rulebook').hidden && rbTab === 0) renderRulebook();
  }

  /* ---------- Buku pedoman ---------- */
  const act = a => `<span class="act ${a}">${a === 'ok' ? 'Setujui' : a === 'tolak' ? 'Tolak' : 'Tahan'}</span>`;
  /* garis pantai dan batas negara sama persis dengan gambar img/peta.webp */
  const LAND = {'Veloria': '16.0,18.0 22.4,14.6 30.6,14.2 38.2,14.7 44.9,13.2 52.1,12.2 59.9,12.0 67.3,11.3 74.2,9.7 81.5,9.1 88.3,8.0 96.3,8.0 104.2,8.0 111.9,8.9 119.2,8.0 127.1,8.0 135.3,8.0 142.8,8.0 150.2,8.1 158.7,9.0 164.9,11.5 170.9,13.9 174.8,18.1 176.2,25.5 176.8,32.7 181.5,38.2 184.3,45.0 185.1,52.2 187.7,59.2 187.3,66.4 189.2,73.6 187.5,80.7 186.0,88.0 181.3,90.5 176.3,91.9 171.3,93.9 167.2,97.3 163.3,100.7 158.8,103.6 154.6,106.8 149.4,108.2 144.4,110.0 139.6,112.2 133.2,111.4 124.7,110.2 116.1,110.3 107.6,110.6 99.5,110.1 90.7,111.1 82.0,111.7 73.4,109.5 65.9,104.8 57.5,103.0 48.8,103.3 45.3,102.5 43.5,100.9 42.0,99.2 40.0,98.0 38.8,96.0 37.4,94.0 35.8,92.1 35.7,89.8 34.7,87.6 34.0,85.3 33.2,83.2 30.8,82.9 28.8,81.5 26.8,80.2 24.7,79.0 23.2,77.2 22.1,75.1 20.6,73.3 18.9,71.8 16.8,70.7 15.2,69.0 13.6,67.2 13.4,64.5 14.2,61.9 15.4,59.5 15.8,56.8 14.9,54.2 12.6,52.8 10.6,50.9 9.0,48.7 8.7,45.9 7.8,43.5 8.7,41.7 10.4,39.6 12.7,38.2 14.0,35.9 15.2,33.3 14.8,30.6 15.8,28.2 16.1,25.6 15.8,23.1 15.8,20.5', 'Kestrana': '172.0,15.1 180.7,13.6 189.5,12.6 197.3,13.0 207.0,14.0 216.5,13.3 226.0,13.1 234.6,12.6 243.6,13.9 252.5,14.1 261.2,15.5 270.1,15.6 279.7,15.3 288.7,17.9 296.8,18.8 305.5,15.9 314.6,15.7 323.6,15.3 332.5,15.8 341.5,16.3 350.4,16.8 358.9,20.9 363.0,22.9 362.0,27.2 359.8,31.0 358.2,35.1 354.8,37.7 353.3,41.1 352.8,45.4 355.5,48.9 354.9,53.3 354.1,57.2 355.0,61.4 358.0,64.4 360.2,67.9 361.4,71.6 362.4,75.8 362.2,79.9 360.9,83.9 360.8,88.1 362.6,91.9 363.4,95.9 364.9,99.6 363.1,102.3 354.8,104.7 346.8,108.0 339.2,112.4 330.8,114.3 322.0,115.5 313.3,115.7 304.5,115.9 296.2,112.9 287.5,113.0 278.9,114.2 271.2,110.3 262.5,107.4 253.5,106.7 245.0,103.5 237.3,99.4 229.4,95.4 220.5,96.7 211.4,97.5 203.5,93.3 194.5,91.8 186.0,88.0 187.5,80.7 189.2,73.6 187.3,66.4 187.7,59.2 185.1,52.2 184.3,45.0 181.5,38.2 176.8,32.7 176.2,25.5 174.8,18.1', [HOME]: '46.0,104.0 54.6,103.6 63.3,103.4 70.8,108.0 79.1,111.0 87.7,111.0 96.6,110.7 104.9,109.4 113.4,111.2 121.9,110.0 130.5,110.5 137.8,111.8 143.0,111.0 147.8,108.8 153.0,107.6 157.8,105.2 161.9,101.9 165.7,98.3 169.9,94.9 174.5,92.3 179.7,91.1 184.4,88.7 191.5,90.8 200.3,93.0 208.4,96.9 217.5,97.0 226.6,96.6 235.1,97.3 243.1,101.1 250.4,106.5 259.6,106.6 268.4,108.9 276.0,114.0 276.5,122.3 278.4,130.1 278.3,138.5 274.1,145.9 273.2,154.5 271.6,161.6 266.7,168.2 264.0,175.9 261.3,183.6 258.2,191.1 255.2,197.6 250.5,199.9 245.3,199.7 241.2,202.9 237.4,206.2 232.6,207.5 228.0,205.5 223.4,203.1 218.6,201.2 213.4,200.7 208.7,203.2 203.6,203.8 198.8,203.4 193.8,202.9 188.8,203.1 183.9,202.0 179.4,200.3 174.8,202.0 170.1,203.4 167.4,207.7 163.3,211.2 158.0,212.0 153.3,209.9 147.8,209.4 142.9,211.6 137.9,212.1 133.3,214.8 129.5,214.5 125.1,211.8 119.8,212.0 114.7,211.6 109.9,213.3 105.1,212.4 99.9,210.9 94.7,212.4 89.8,211.3 84.8,210.0 80.1,208.2 76.4,204.3 73.3,200.6 70.4,196.6 67.6,192.2 63.2,189.3 63.0,185.2 61.8,181.0 60.4,177.1 58.8,173.3 56.3,170.1 54.9,166.2 56.1,162.1 54.8,158.0 52.7,154.4 50.9,150.6 48.7,147.0 48.9,142.9 48.9,138.6 50.5,134.6 49.9,130.2 46.8,127.0 45.9,122.9 46.0,118.8 46.1,114.8 44.4,110.9 46.0,106.9', 'Dumara': '276.0,114.0 284.8,114.3 293.3,112.2 301.9,114.2 310.4,116.2 319.2,116.3 327.8,114.3 336.5,113.8 344.2,109.3 352.3,106.4 360.4,103.3 364.4,102.9 362.8,108.1 359.8,112.2 356.2,116.2 353.5,120.9 353.5,126.4 354.7,131.4 354.9,136.6 356.6,141.7 357.2,146.8 355.4,151.9 357.9,156.6 361.4,160.4 364.1,165.1 365.5,170.3 364.9,175.6 365.6,180.9 364.8,186.2 362.4,190.9 362.2,195.7 362.1,200.5 362.0,206.0 356.4,205.6 351.1,206.6 346.2,204.7 342.1,201.0 337.1,198.7 333.5,194.8 329.8,190.6 324.7,188.3 319.5,186.9 314.1,185.9 308.9,184.3 304.0,181.4 298.3,180.6 293.5,182.7 287.6,183.3 281.8,183.4 276.9,185.6 271.8,187.4 266.6,189.2 262.9,193.5 257.8,195.4 258.2,191.1 261.3,183.6 264.0,175.9 266.7,168.2 271.6,161.6 273.2,154.5 274.1,145.9 278.3,138.5 278.4,130.1 276.5,122.3'};
  const CITY = [[44,64,'Port Elan'],[122,62,'Miral'],[88,88,'Castor'],[204,60,'Drovik'],[298,64,'Ulmen'],[252,90,'Sarkov'],[82,160,'Batas Raya'],[192,162,'Seruni'],[126,188,'Tanjung Arum'],[290,143,'Al Hadi'],[322,161,'Qasimah'],[296,177,'Bandar Nur']];
  let mapBig = false;
  function mapHtml(l) {
    const halo = 'paint-order="stroke" stroke="#f6edd2" stroke-linejoin="round"', capital = ['Port Elan', 'Drovik', 'Batas Raya', 'Al Hadi'];
    const tick = Array.from({ length: 20 }, (_, i) => `<path d="M${i * 19} 2h19M${i * 19} 224h19" stroke="${i % 2 ? '#2b2a26' : '#f3ead2'}"/>`).join('') + Array.from({ length: 12 }, (_, i) => `<path d="M2 ${i * 19}v19M378 ${i * 19}v19" stroke="${i % 2 ? '#2b2a26' : '#f3ead2'}"/>`).join('');
    return `<div class="peta${mapBig ? ' besar' : ''}"><div class="peta-geser"><svg viewBox="0 0 380 226"><image href="img/peta.webp" width="380" height="226"/>
      ${Object.entries(LAND).map(([n, p]) => `<polygon class="map-country${mapSel === n ? ' active' : ''}" data-mapc="${n}" data-k="c_${n}" data-label="Peta ${n}" points="${p}"/>`).join('')}
      <g pointer-events="none"><g stroke-width="3">${tick}</g>
      <g font-family="Old Standard TT,serif" font-weight="700" font-size="17" fill="#2a1c10" text-anchor="middle" ${halo} stroke-width="3" stroke-opacity=".7"><text x="92" y="39" textLength="76">Veloria</text><text x="278" y="38" textLength="92">Kestrana</text><text x="146" y="134" textLength="128">Nusa Lintang</text><text x="322" y="127" textLength="66">Dumara</text></g>
      <g font-family="Old Standard TT,serif" font-style="italic" font-size="11" fill="#1f4660"><text x="6" y="152">Laut</text><text x="6" y="163">Arum</text><text x="206" y="218">Selat Qasim</text></g>
      <g font-family="Barlow,sans-serif" font-weight="600" font-size="11.500" fill="#17130d" ${halo} stroke-width="2.600">${CITY.map(([x, y, n]) => (capital.includes(n) ? `<rect x="${x - 3}" y="${y - 3}" width="6" height="6" stroke="#17130d" stroke-width="1.200" fill="#fff"/>` : `<circle cx="${x}" cy="${y}" r="2.600" stroke="#17130d" stroke-width="1.200" fill="#fff"/>`) + `<text x="${x + 6}" y="${y + 4}">${n}</text>`).join('')}</g>
      <g transform="translate(186 103)"><path d="M0 0V-15" stroke="#2b1008" stroke-width="1.400"/><path d="M0-15l12 4-12 4z" fill="#c0281b" stroke="#5c0f08" stroke-width=".7"/><circle r="2.400" fill="#c0281b" stroke="#fff" stroke-width=".8"/><text x="6" y="6" font-family="Barlow,sans-serif" font-weight="700" font-size="11.500" fill="#a51d12" ${halo} stroke-width="2.600">Pos 04</text></g>
      <g transform="translate(26 196)" fill="#2b2418" stroke="#2b2418" stroke-width=".6"><circle r="11" fill="none"/><path d="M0-15L3 0H-3z"/><path d="M0 15L3 0H-3zM-15 0L0-3V3zM15 0L0-3V3z" fill="#f3ead2"/><text y="-17" text-anchor="middle" font-size="9" stroke="none" font-family="Old Standard TT,serif" font-weight="700">U</text></g>
      <g transform="translate(300 212)" font-family="Barlow,sans-serif" font-size="8" fill="#2b2418"><path d="M0 0h50" stroke="#2b2418" stroke-width="3.400"/><path d="M13 0h12M38 0h11" stroke="#f3ead2" stroke-width="2"/><text y="-4">0</text><text x="36" y="-4">100 km</text></g></g></svg></div>
      <button class="btn" data-peta>${mapBig ? 'Kecilkan peta' : 'Perbesar peta'}</button></div>
      ${Object.entries(COUNTRIES).map(([c, v]) => `<div class="rule kota${mapSel === c ? ' on' : ''}" style="--c:${v.col}" data-mapc="${c}" data-k="c_${c}" data-label="Kota ${c}"><span class="lambang">${emblem(c)}</span><span><b>${c}</b> ${c === 'Kestrana' && l >= 5 ? act('tolak') : ''}<br>${v.cities.join(', ')}</span></div>`).join('')}`;
  }
  function renderRulebook() {
    const l = lvl(), b = $('rb-body');
    document.querySelectorAll('[data-rbtab]').forEach(x => x.classList.toggle('on', +x.dataset.rbtab === rbTab));
    if (rbTab === 0) {
      const list = RULES.filter(r => r[0] <= l), c = T && !T.done ? T.checked : {}, free = T && !T.done && !T.hinted;
      b.innerHTML = list.map((r, i) => `<div class="rule cek ${c[r[1]] || ''}" data-k="${r[1]}" data-label="Aturan"><b class="no">${i + 1}</b><span>${r[2]}</span>${act(r[3])}${c[r[1]] ? `<em>${c[r[1]] === 'ya' ? 'sesuai' : 'tidak cocok!'}</em>` : ''}</div>`).join('')
        + `<div class="tanya-pengawas"><span>Bingung? Pengawas bisa menunjuk aturan yang dilanggar.</span><button class="btn" data-hint${free ? '' : ' disabled'}>Petunjuk Rp${HINT} rb</button></div>`;
    }
    else if (rbTab === 1) b.innerHTML = mapHtml(l);
    else if (rbTab === 2) b.innerHTML = `<div class="rule" data-k="sample" data-label="Contoh cap asli" style="display:flex;gap:12px;align-items:center"><div style="width:84px;flex:none">${seal(1, 'LINTANG').replace('class="seal"', '')}</div><div><b>Cap asli</b><br>Bintang penuh, tulisan LINTANG, dan bintang menyala di lampu UV.</div></div>`
      + (G.wanted.length ? `<div data-k="wanted" data-label="Daftar buronan">${G.wanted.map(w => `<div class="wanted">${faceTag(w.traits)}<div><b>${w.name}</b><br><span class="mono">${w.no}</span><br><span class="mono">${w.fpCode}</span> ${act('tahan')}</div></div>`).join('')}</div>` : '<div class="rule">Belum ada daftar buronan.</div>');
    else b.innerHTML = [['Cocokkan (I)', 'Pilih dua data. Bukti pelanggaran memberi bonus Rp10 rb.'], ['Tanya', 'Tanyakan tujuan, lama tinggal, tanggal lahir, atau isi koper. Tiap pertanyaan memakan 5 menit.'], ['Gelagat', 'Orang yang gugup menghindari tatapan, sering berkedip, dan berkeringat. Itu petunjuk, bukan bukti.'], ['Lampu UV (U)', 'Kertas asli punya serat dan bintang yang menyala.'], ['Sidik jari', 'Bandingkan alur kedua sidik. Memakan 20 menit.'], ['X-ray', 'Jingga untuk bahan organik, biru untuk logam. Tandai barang terlarang. Memakan 24 menit.'], ['Alarm (A)', 'Tekan kalau ada yang menerobos di CCTV.']].map(([a, t]) => `<div class="rule"><b>${a}</b><br>${t}</div>`).join('');
    hydrate(b);
  }
  function toggleBook() {
    const rb = $('rulebook'); rb.hidden = !rb.hidden; sfx('paper');
    if (rb.hidden) return;
    rb.style.zIndex = ++Z; renderRulebook(); setPos(rb, rb._x ?? 12, rb._y ?? 10); tip('buku');
  }

  /* ---------- Meja ---------- */
  const table = $('table');
  /* kertas ikut membesar di layar lebar supaya tulisannya enak dibaca */
  const base = () => clamp(Math.min(table.clientWidth / 720, table.clientHeight / 560), .92, 1.35);
  const scaleOf = el => el.id ? 1 : base() * (el._zoom || 1);
  function transform(el) { const s = scaleOf(el); el.style.transform = `translate3d(${el._x || 0}px,${el._y || 0}px,0) rotate(${el._zoom || el.id ? 0 : el._rot || 0}deg) scale(${s})`; }
  /* kertas boleh keluar sebagian dari tepi meja, tapi selalu tersisa cukup untuk dipegang */
  function bounds(el) {
    const s = scaleOf(el), w = el.offsetWidth * s, h = el.offsetHeight * s, W = table.clientWidth, H = table.clientHeight;
    return el.id ? [0, Math.max(0, W - w), tabH(), Math.max(tabH(), H - h)] : [Math.min(0, 90 - w), W - 90, Math.min(tabH(), 60 - h), H - 50];
  }
  function setPos(el, x, y) { const [a, b, c, d] = bounds(el); el._x = Math.round(clamp(x, a, b)); el._y = Math.round(clamp(y, c, d)); transform(el); if (uvOn) syncUv(); }
  const tabH = () => $('tabs').offsetHeight;
  const docsOnDesk = () => [...table.querySelectorAll('.doc:not(.returning)')];
  const small = () => $('bar').querySelector('.capb').offsetWidth > 0;
  /* Tab dokumen: di layar kecil setiap kertas bisa dibuka tanpa harus menggeser tumpukan. */
  const DOC = { pass: ['Paspor', '#c9b88e'], permit: ['Izin', '#a9c9b4'], work: ['Kartu kerja', '#b7c6dc'], vax: ['Vaksin', '#e0c0b4'], customs: ['Barang', '#d9cf9c'], afis: ['Sidik jari', '#c9c2d8'], print: ['X-ray', '#c2d6d8'], note: ['Catatan', '#e6d27a'], env: ['Amplop', '#d6b58a'], none: ['Tidak ada', '#d88f7f'] };
  function renderTabs() {
    const box = $('tabs'); box.innerHTML = '';
    docsOnDesk().forEach(d => { const k = Object.keys(DOC).find(x => d.classList.contains(x)); if (!k) return; const b = document.createElement('button'); b.textContent = DOC[k][0]; b.style.setProperty('--t', DOC[k][1]); b.classList.toggle('on', !!d._zoom); b.addEventListener('click', () => zoomDoc(d)); box.append(b); });
  }
  /* Menyusun kertas dalam kolom. Kalau meja sempit, kertas ditumpuk dengan judul tetap terlihat. */
  function layout(docs) {
    const rb = $('rulebook'), W = table.clientWidth, H = table.clientHeight, left = !rb.hidden && (rb._x || 0) < W * .3 && W > 700 ? (rb._x || 0) + rb.offsetWidth + 10 : small() ? 18 : 34, right = small() ? 12 : 168;
    const k0 = base(), hOf = d => d.offsetHeight * k0, avail = W - left - right, top = tabH(), big = (docs[0] ? docs[0].offsetWidth : 260) * k0, n = Math.max(1, Math.min(docs.length, Math.floor((avail + 20) / (big * .9))));
    const cols = Array.from({ length: n }, () => []), tall = c => c.reduce((s, e) => s + hOf(e) + 10, 0);
    docs.forEach((d, i) => { (i < n ? cols[i] : cols.reduce((a, b) => tall(b) < tall(a) ? b : a)).push(d); });
    const tailW = n > 1 ? Math.max(0, ...cols[n - 1].map(d => d.offsetWidth * k0)) : big, step = n > 1 ? Math.min((avail - tailW) / (n - 1), big + 16) : 0, x0 = left + Math.max(0, (avail - tailW - step * (n - 1)) / 2), out = new Map();
    cols.forEach((c, ci) => {
      const total = tall(c), room = H - 20 - top, tail = hOf(c[c.length - 1] || docs[0]), k = total > room && c.length > 1 ? (room - tail) / (total - tail - 10) : 1;
      let y = 12 + top + (k === 1 ? Math.max(0, (room - total) / (small() ? 3 : 2.4)) : 0); c.forEach(d => { out.set(d, [x0 + ci * step + R(5), y + R(4)]); y += (hOf(d) + 10) * clamp(k, .14, 1); });
    });
    return out;
  }
  function addDoc(html, { x, y, slot, delay = 20 } = {}) {
    const box = document.createElement('div'); box.innerHTML = html.trim(); const el = box.firstElementChild;
    const H = table.clientHeight; table.append(el); el.style.zIndex = ++Z; el._rot = +(Math.random() * 2.6 - 1.3).toFixed(2); el.style.setProperty('--lp', `${R(100)}% ${R(100)}%`); hydrate(el);
    const drop = () => { if (!el.isConnected) return; if (x === undefined) { const m = el._home || (el._home = null, layout(docsOnDesk()).get(el)); setPos(el, m[0], m[1]); } else setPos(el, x, y); };
    if (slot) {
      el.style.opacity = 0; el._x = -320; el._y = Math.round(H * .34); el.style.transform = `translate3d(-420px,${el._y}px,0)`;
      later(() => { el.classList.add('entering'); el.style.opacity = 1; drop(); sfx('slide'); later(() => el.classList.remove('entering'), 440); }, delay);
    } else drop();
    renderTabs(); return el;
  }
  function tidy() {
    const d = docsOnDesk(); if (!d.length) return;
    if (!$('rulebook').hidden && table.clientWidth <= 700) $('rulebook').hidden = true;
    d.forEach(e => { e._zoom = false; e.classList.remove('zoomed'); e._rot = (Math.random() - .5) * .8; e.classList.add('tidying'); e.style.zIndex = ++Z; later(() => e.classList.remove('tidying'), 320); });
    layout(d).forEach((p, e) => setPos(e, ...p)); renderTabs(); sfx('slide');
  }
  function zoomDoc(el) {
    docsOnDesk().forEach(d => { if (d !== el && d._zoom) { d._zoom = 0; d.classList.remove('zoomed'); transform(d); } });
    const s0 = small(), W = table.clientWidth - (s0 ? 12 : 180), H = table.clientHeight - tabH() - 12;
    el._zoom = el._zoom ? 0 : clamp(Math.min(W / el.offsetWidth, s0 && el.classList.contains('pass') ? 9 : H / el.offsetHeight) / base(), .8, 1.6); el.classList.toggle('zoomed', !!el._zoom); el.style.zIndex = ++Z; el.classList.remove('entering'); el.classList.add('tidying'); later(() => el.classList.remove('tidying'), 300);
    if (el._zoom) { const s = scaleOf(el), w = el.offsetWidth * s, h = el.offsetHeight * s; if (s0) setPos(el, (table.clientWidth - w) / 2, h > H ? table.clientHeight - h - 6 : tabH() + Math.max(4, (H - h) / 2)); else setPos(el, clamp(el._x, 8, Math.max(8, W - w)), clamp(el._y, 6, Math.max(6, H - h))); } else setPos(el, el._x, el._y);
    renderTabs(); sfx('paper');
  }
  function returnDocs() { docsOnDesk().forEach((d, i) => later(() => { d.classList.add('returning'); d.style.transform = `translate3d(${-d.offsetWidth - 20}px,${Math.round(table.clientHeight * .34)}px,0)`; }, i * 40)); $('tabs').innerHTML = ''; sfx('slide'); }
  function clearDesk() { table.querySelectorAll('.doc').forEach(d => d.remove()); $('tabs').innerHTML = ''; $('match-svg').innerHTML = ''; }

  function syncUv() {
    const r = G.upgrades.uvpro ? 96 : 72;
    table.querySelectorAll('.uv').forEach(u => {
      const d = u.closest('.doc'), s = scaleOf(d), p = u.parentElement, ox = p === d ? 0 : p.offsetLeft + p.clientLeft, oy = p === d ? 0 : p.offsetTop + p.clientTop;
      u.style.setProperty('--uvx', `${(uvPos.x - d._x) / s - ox}px`); u.style.setProperty('--uvy', `${(uvPos.y - d._y) / s - oy}px`); u.style.setProperty('--uv-r', `${r / s}px`);
    });
  }
  function moveUv(x, y) { const l = $('uv-lens'), r = l.offsetWidth / 2; uvPos = { x: clamp(x, 20, table.clientWidth - 20), y: clamp(y, 20, table.clientHeight - 20) }; l.style.transform = `translate3d(${uvPos.x - r}px,${uvPos.y - r}px,0)`; syncUv(); }

  /* ---------- Cocokkan ---------- */
  function clearSel() { sel = []; document.querySelectorAll('.sel,.sel-ok').forEach(e => e.classList.remove('sel', 'sel-ok')); $('match-svg').innerHTML = ''; }
  function matchLine(a, b, ok, text) {
    const r = [a, b].map(e => e.getBoundingClientRect()), [x1, x2] = r.map(q => q.left + q.width / 2), [y1, y2] = r.map(q => q.top + q.height / 2), c = ok ? '#2f8a53' : '#c8392b', w = text.length * 8 + 26, mx = clamp((x1 + x2) / 2, w / 2 + 4, innerWidth - w / 2 - 4), my = (y1 + y2) / 2;
    $('match-svg').innerHTML = `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#000" stroke-opacity=".35" stroke-width="5"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="2.500"/><circle cx="${x1}" cy="${y1}" r="5" fill="${c}"/><circle cx="${x2}" cy="${y2}" r="5" fill="${c}"/><g transform="translate(${mx} ${my})"><rect x="${-w / 2}" y="-15" width="${w}" height="30" rx="3" fill="${c}"/><text y="5" text-anchor="middle" fill="#fff" font-size="15" font-weight="600" font-family="Barlow,sans-serif">${text}</text></g>`;
  }
  const CHECKS = [['today','p_exp'],['r_exp','p_exp'],['win_face','p_photo'],['r_face','p_photo'],['win_phys','p_phys'],['r_phys','p_phys'],['p_name','i_name'],['p_no','i_no'],['r_city','p_city'],['p_nat','p_city'],['i_seal','sample'],['i_seal','r_seal'],['say_why','i_why'],['say_stay','i_stay'],['say_dob','p_dob'],['fp_id','p_fp'],['fp_id','r_fp'],['v_date','r_vax'],['v_date','today'],['d_list','scan0'],['say_item','scan0'],['r_item','scan0'],['say_item','scan'],['say_item','d_list'],['r_item','scan'],['p_nat','r_ban'],['p_name','wanted'],['p_no','wanted'],['p_photo','wanted'],['win_face','wanted'],['fp_id','wanted'],['p_fp','wanted']];
  function pick(el) {
    const k = el.dataset.k, label = el.dataset.label || k;
    if (sel.length >= 2) clearSel();
    if (sel.some(s => s.k === k)) { clearSel(); setStatus('Pilih dua data untuk dicocokkan.', 'insp'); return; }
    sel.push({ k, el }); el.classList.add('sel');
    if (sel.length === 1) { setStatus(`${label} dipilih. Pilih data kedua.`, 'insp'); return; }
    const keys = sel.map(s => s.k), has = p => p.every(x => keys.includes(x)), [a, b] = sel.map(s => s.el);
    const reset = ms => { const cur = sel; later(() => { if (sel === cur) clearSel(); }, ms); };
    if (T.pairs.some(has)) {
      const first = !T.bonus; T.found = T.bonus = true; if (first) G.finds++; tick(keys, false);
      matchLine(a, b, false, 'Tidak cocok'); setStatus(`${T.bad ? VIOLATIONS[T.bad][2] : 'Dokumen wajib tidak ada'}.${first ? ' Bonus Rp10 rb bila keputusan tepat.' : ''}`, 'ok');
      if (!T.story?.calm) { mood('nervous'); T.nerv = Math.max(T.nerv, .7); } sfx('find'); enableControls(); reset(1900);
    } else if (CHECKS.some(has) || has(['p_city', 'c_' + T.nat])) {
      sel.forEach(s => { s.el.classList.remove('sel'); s.el.classList.add('sel-ok'); }); matchLine(a, b, true, 'Cocok'); tick(keys, true); setStatus('Kedua data sesuai.', 'ok'); sfx('verify'); reset(1100);
    } else { setStatus(keys.includes('p_city') && keys.some(x => x.startsWith('c_')) ? `Bandingkan dengan kota-kota di ${T.nat}.` : 'Dua data ini tidak berhubungan.', 'err'); sfx('err'); reset(900); }
  }

  /* ---------- Giliran pelintas ---------- */
  let turnTok = 0;
  const shiftOver = () => (G.mode === 'relaxed' ? G.done >= 6 : G.min >= 960);
  const HELLO = ['Selamat pagi. Ini dokumen saya.', 'Mohon cepat ya, bus saya menunggu.', 'Semua surat saya lengkap, silakan periksa.', 'Antreannya panjang sekali hari ini.', 'Ini paspor saya.', 'Di luar dingin. Semoga tidak lama.'];
  const HELLO_NERV = ['Ini, ini suratnya. Semuanya ada.', 'Apakah ini akan lama? Saya sedang buru-buru.', 'Silakan. Saya belum pernah lewat pos ini.', 'Kenapa lampunya terang sekali.'];

  async function callNext() {
    if (T || calling || !G.live || paused) return;
    if (shiftOver()) return endDay();
    calling = true; enableControls(); clearDesk(); clearSel(); $('log').innerHTML = '';
    if (!nextT) prepareNext();
    const t = nextT, tok = turnTok; nextT = null;
    advanceQueue(); sfx('bell'); setStatus('Pelintas berikutnya menuju loket.');
    await Promise.all([t.ready.then(() => t.face.ensure()).catch(() => {}), new Promise(r => setTimeout(r, 650))]);
    if (tok !== turnTok) return;
    calling = false; T = t;
    Object.assign(look, { set: t.face || null, slide: -1, slideTo: 0, gazeAt: 0, eye: '', mood: t.nerv > .5 ? 'nervous' : 'normal', prev: '', fade: 1 });
    $('win').classList.add('open'); sfx('shutter');
    const tag = $('phys-tag'); tag.hidden = lvl() < 2; tag.textContent = `${t.boothH} cm  ${t.boothW} kg`;
    if (lvl() >= 2) later(laser, 700);
    const docs = [...t.docs];
    if (t.story?.note) docs.push(`<div class="doc note"><p>${t.story.note}</p></div>`);
    if (t.bribe) docs.push('<div class="doc env"><p>Rp40 rb. “Tolong dilancarkan.”</p><div class="acts"><button data-bribe="take">Ambil</button><button data-bribe="no">Kembalikan</button></div></div>');
    /* satu kertas per giliran supaya layar tidak macet saat semua surat dibuat */
    const els = [], t0 = performance.now();
    docs.forEach((h, i) => later(() => { if (T === t && !t.done) els.push(addDoc(h, { slot: true, delay: Math.max(20, 620 + i * 130 - (performance.now() - t0)) })); }, 20 + i * 70));
    later(() => tidyInto(els), 600);
    later(() => { if (T === t) speak(t.story ? t.story.hello : P(t.nerv > .5 ? HELLO_NERV : HELLO)); }, 700);
    setStatus(G.day === 1 && G.done === 0 ? 'Periksa paspornya, lalu beri cap.' : 'Periksa dokumen, lalu beri cap.');
    enableControls(); updateHUD(); prepareNext();
  }
  /* posisi akhir dihitung sekaligus supaya tiap kertas punya tempat sendiri */
  function tidyInto(els) { const live = els.filter(e => e.isConnected);  if (live.length) layout(live).forEach((p, e) => { e._home = p; }); }
  function laser() { const l = $('bio-laser'); l.classList.remove('scan'); void l.offsetWidth; l.classList.add('scan'); sfx('scan'); }
  const spend = m => { if (G.mode !== 'relaxed') G.min += m; updateHUD(); };

  const QUESTIONS = [['why', 'Apa tujuan Anda?', 'Jawaban tujuan', 2], ['stay', 'Berapa lama tinggal?', 'Jawaban lama tinggal', 3], ['dob', 'Kapan Anda lahir?', 'Jawaban tanggal lahir', 2], ['item', 'Apa isi koper Anda?', 'Jawaban isi koper', 4]];
  function askMenu() {
    if (!T || T.done) return;
    if (T.found && !T.confronted) return confront();
    const m = $('ask-menu'); if (!m.hidden) { m.hidden = true; return; }
    m.innerHTML = QUESTIONS.filter(q => q[3] <= lvl()).concat(T.person.hat ? [['topi', 'Tolong lepas topinya.']] : []).map(q => `<button data-ask="${q[0]}"${T.asked[q[0]] ? ' disabled' : ''}>${q[1]}</button>`).join('');
    m.hidden = false;
  }
  function ask(k) {
    if (!T || T.done || T.asked[k]) return;
    if (k === 'topi') {
      const t = T; t.asked.topi = true; $('ask-menu').hidden = true; finishTyping(); logLine('me').textContent = 'Anda: Tolong lepas topinya.'; spend(3);
      return loadFace({ ...t.person, hat: 0 }).then(m => { if (T !== t || t.done) return; jobs = jobs.filter(j => j.set !== t.face); t.face = portraits(m, look.set.first); t.face.ensure(); look.set = t.face; t.person = { ...t.person, hat: 0 }; speak(t.nerv > .5 ? 'Harus, ya? Baiklah.' : 'Oh, maaf. Silakan.'); });
    }
    const q = QUESTIONS.find(x => x[0] === k); T.asked[k] = true; $('ask-menu').hidden = true;
    finishTyping(); logLine('me').textContent = `Anda: ${q[1]}`; spend(5); tip('ask');
    const t = T; if (t.nerv > .5) mood('nervous');
    later(() => { if (T === t && !t.done) speak(t.answers[k], 'say_' + k, q[2]); }, t.nerv > .5 ? 750 : 320);
  }
  function confront() {
    T.confronted = true; finishTyping(); logLine('me').textContent = 'Anda: Ini tidak sesuai. Jelaskan.'; tip('konf');
    if (T.forgot) {
      speak('Astaga, maaf. Suratnya terselip di tas saya. Ini.'); mood('normal'); T.nerv = .1;
      table.querySelectorAll('.doc.none').forEach(d => d.remove());
      addDoc(T.hidden, { slot: true, delay: 420 });
      T.forgot = ''; T.hidden = null; T.pairs = []; T.found = false;
      setStatus('Dokumen yang tertinggal diserahkan. Periksa lagi.', 'ok'); sfx('find');
    } else {
      const b = T.bad;
      speak(T.story?.confront || (['noizin', 'nowork'].includes(b) ? 'Surat itu memang belum saya urus. Tolong, kali ini saja.'
        : b === 'item' ? 'Itu bukan punya saya. Pasti ada yang memasukkannya.' : b === 'dob' ? 'Saya salah sebut. Saya kurang tidur.'
        : ['face', 'phys_h', 'phys_w', 'fp_bad'].includes(b) ? 'Itu saya. Fotonya sudah lama.' : b === 'wanted' ? 'Anda salah orang. Nama itu banyak yang punya.'
        : b === 'ban' ? 'Saya tahu soal larangan itu. Keluarga saya ada di seberang.' : b === 'seal' ? 'Saya membayar mahal untuk izin itu. Mana saya tahu palsu?'
        : P(['Pasti salah ketik dari kantornya.', 'Agen perjalanan saya yang mengurus semuanya.', 'Tolonglah, bus saya sudah mau berangkat.'])));
      if (!T.story?.calm) { mood('nervous'); T.nerv = 1; }
      setStatus('Pelintas tidak punya bukti lain. Beri cap.', 'insp');
    }
    enableControls();
  }

  function decide(d, drop) {
    if (!T || T.done || !G.live || paused) return;
    const t = T, s = t.story, want = t.bad ? VIOLATIONS[t.bad][1] : t.forgot ? 'tolak' : 'ok', favor = s?.id === 'tamu' && d === 'ok', ok = d === want || favor;
    t.done = true; clearSel(); finishTyping(); enableControls();
    const btn = document.querySelector(`.stamp[data-stamp="${d}"]`); btn.classList.add('slam'); later(() => btn.classList.remove('slam'), 180);
    later(() => $('stamp-tray').classList.remove('open'), 200);
    const pass = table.querySelector('.pass');
    if (pass) {
      pass._zoom = 0; pass.classList.remove('zoomed', 'stamp-target', 'entering'); pass.style.opacity = 1; pass.style.zIndex = ++Z;
      if (!drop) setPos(pass, clamp(pass._x, 30, Math.max(30, table.clientWidth - pass.offsetWidth * base() - 56)), clamp(pass._y, 0, Math.max(0, table.clientHeight - 200)));
      const x = drop ? clamp(drop.x - 86, 0, pass.offsetWidth - 172) : 20 + R(70), y = drop ? clamp(drop.y - 38, 0, pass.offsetHeight - 84) : 16 + R(22);
      const p = document.createElement('div'); p.className = 'press'; p.dataset.stamp = d; p.style.left = `${pass._x + (x + 86) * base()}px`; p.style.top = `${pass._y + (y + 38) * base()}px`; table.append(p); setTimeout(() => p.remove(), 360);
      later(() => pass.insertAdjacentHTML('beforeend', decisionMark(d, d !== 'ok' && t.bonus && t.bad ? VIOLATIONS[t.bad][2] : '', `left:${x}px;top:${y}px;`)), calm ? 0 : 120);
    }
    later(() => { sfx('stamp'); try { navigator.vibrate?.(22); } catch (_) {} const k = $('desk'); if (!calm) { k.classList.remove('shake'); void k.offsetWidth; k.classList.add('shake'); } }, calm ? 0 : 110);
    if (s) G.story[s.id] = d;
    G.done++;
    if (ok) {
      const pay = favor ? 60 : 20 + (t.bonus ? 10 : 0) + (G.streak >= 2 ? 5 : 0) + (G.upgrades.queue ? 5 : 0);
      if (!favor) { G.ok++; G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak); }
      G.cash += pay; setStatus(favor ? 'Rp60 rb masuk ke laci. Tidak ada teguran.' : `Keputusan tepat. Rp${pay} rb.`, favor ? '' : 'ok'); later(() => sfx(favor ? 'coin' : 'ok'), 260);
      mood(d === 'ok' ? 'happy' : d === 'tolak' ? 'angry' : 'shock');
    } else {
      G.streak = 0; G.warn++; G.errAll++;
      const fined = G.mode !== 'relaxed' && G.warn > 2; if (fined) G.cash = Math.max(0, G.cash - 15);
      setStatus('Keputusan keliru. Surat teguran dicetak.', 'err'); mood(d === 'ok' ? 'happy' : 'angry');
      const why = t.bad ? VIOLATIONS[t.bad][2] : t.forgot ? 'Dokumen wajib tidak ada' : 'Semua dokumen sah', act = { ok: 'Setujui', tolak: 'Tolak', tahan: 'Tahan' }[want];
      later(() => { sfx('printer'); slip(`<b>Surat teguran ${G.warn}</b><br>${why}. Seharusnya: ${act}.${fined ? '<br>Denda Rp15 rb.' : ''}`); }, 420);
    }
    updateHUD(); T.goal = goals().filter(g => g.ok && !g.end).length; if (T.goal > G.goalSeen) { G.goalSeen = T.goal; toast(TIPS.target); }
    later(() => speak(s ? (d === 'ok' ? s.ok : s.no) : d === 'ok' ? P(['Terima kasih.', 'Selamat bertugas.', 'Akhirnya.']) : d === 'tolak' ? P(['Saya sudah jalan dua hari ke sini.', 'Ini tidak adil.', 'Saya akan kembali dengan surat yang benar.']) : P(['Tunggu, saya bisa jelaskan.', 'Jangan, tolong.', 'Lepaskan saya.'])), 320);
    const tok = turnTok, hold = s ? 2700 : 1500;
    later(() => { if (tok !== turnTok) return; returnDocs(); leave(d); look.slideTo = d === 'ok' ? 1 : -1; }, hold);
    later(() => {
      if (tok !== turnTok) return;
      finishTyping(); $('win').classList.remove('open'); sfx('shutter'); clearDesk(); look.set = null; T = null; enableControls();
      if (!nextT) prepareNext();
      if (shiftOver()) endDay();
    }, hold + 800);
  }
  function slip(html, good) {
    const e = document.createElement('button'); e.className = 'slip' + (good ? ' good' : ''); e.innerHTML = html; e.title = 'Ketuk untuk membuang';
    e.addEventListener('click', () => e.remove()); const p = $('printer'); p.append(e); while (p.children.length > 2) p.firstChild.remove(); setTimeout(() => e.remove(), 9000);
  }

  function scanFinger() {
    if (!T || T.done || T.fpDone) return;
    const t = T; t.fpDone = true; spend(G.upgrades.fast ? 10 : 20); laser(); setStatus('Membaca sidik jari.', 'insp'); enableControls();
    later(() => { if (T !== t || t.done) return; addDoc(buildAfis(t)).style.zIndex = ++Z; sfx('printer'); setStatus('Bandingkan alur kedua sidik jari.'); tip('fp'); }, 900);
  }

  /* ---------- X-ray: jingga bahan organik, hijau campuran, biru logam ---------- */
  const ORG = 'rgba(231,138,44,', MIX = 'rgba(78,150,84,', MET = 'rgba(36,84,168,';
  function xItem(c, name) {
    const fill = (col, a, f) => { c.fillStyle = col + a + ')'; c.beginPath(); f(); c.fill(); };
    const line = (col, a, w, f) => { c.strokeStyle = col + a + ')'; c.lineWidth = w; c.beginPath(); f(); c.stroke(); };
    const box = (x, y, w, h, r = 4) => c.roundRect(x, y, w, h, r);
    if (name === 'Pakaian') { for (let i = 0; i < 4; i++) fill(ORG, .17, () => box(-62 + i * 5, -44 + i * 7, 116 - i * 8, 66 - i * 3, 16)); for (let i = 0; i < 5; i++) line(ORG, .28, 2, () => { c.moveTo(-54, -30 + i * 14); c.bezierCurveTo(-20, -44 + i * 15, 14, -14 + i * 13, 52, -28 + i * 14); }); for (let i = 0; i < 4; i++) fill(MIX, .5, () => c.arc(-6, -26 + i * 15, 2.6, 0, 7)); }
    else if (name === 'Buku') { fill(ORG, .46, () => box(-44, -32, 88, 64, 3)); fill(ORG, .30, () => box(-38, -26, 88, 64, 3)); for (let i = 0; i < 6; i++) line(ORG, .30, 1, () => { c.moveTo(-40, -24 + i * 9); c.lineTo(42, -24 + i * 9); }); fill(ORG, .5, () => c.rect(-44, -32, 7, 64)); }
    else if (name === 'Kamera') { fill(MIX, .46, () => box(-38, -22, 76, 48, 6)); fill(MIX, .46, () => box(-14, -32, 28, 12, 3)); [21, 15, 8].forEach((r, i) => line(MET, .5 + i * .1, 3.5, () => c.arc(4, 3, r, 0, 7))); fill(MET, .5, () => box(-35, -16, 14, 34, 2)); fill(MET, .55, () => box(24, -18, 9, 8, 1)); }
    else if (name === 'Obat flu') { fill(ORG, .24, () => box(-34, -23, 68, 46, 4)); for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) fill(ORG, .62, () => c.ellipse(-24 + j * 12, -9 + i * 18, 4.6, 6.2, 0, 0, 7)); line(MET, .24, 1.2, () => box(-30, -19, 60, 38, 2)); }
    else if (name === 'Kue kering') { line(MET, .42, 3.5, () => c.arc(0, 0, 39, 0, 7)); fill(MET, .10, () => c.arc(0, 0, 39, 0, 7)); [[0, 0], [20, 6], [-20, 5], [8, -20], [-12, -18], [7, 23], [-13, 23]].forEach(([x, y]) => fill(ORG, .42, () => c.arc(x, y, 11, 0, 7))); }
    else if (name === 'Laptop') { fill(MIX, .28, () => box(-68, -44, 136, 88, 6)); fill(MET, .22, () => box(-62, -38, 124, 76, 3)); for (let i = 0; i < 3; i++) fill(MIX, .48, () => box(-54 + i * 37, 10, 33, 22, 2)); for (let i = 0; i < 9; i++) line(MET, .32, 1.6, () => { c.moveTo(-52 + i * 6, -30); c.lineTo(-52 + i * 6, -8); c.lineTo(-22 + i * 9, 0); }); fill(MET, .5, () => c.arc(36, -18, 12, 0, 7)); fill(MET, .55, () => box(-6, -28, 20, 18, 1)); }
    else if (name === 'Kabel') { line(MET, .55, 2, () => { for (let i = 0; i < 90; i++) { const a = i * .24, r = 11 + i * .2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * .8); } }); line(ORG, .32, 5, () => { c.arc(0, 0, 20, 0, 7); }); fill(MET, .7, () => box(26, -6, 16, 10, 2)); }
    else if (name === 'Kunci') { line(MET, .7, 2.6, () => c.arc(-14, -6, 11, 0, 7)); [[-.2, 30], [.5, 26]].forEach(([a, l]) => { c.save(); c.translate(-6, 0); c.rotate(a); fill(MET, .78, () => c.arc(8, 0, 7, 0, 7)); fill(MET, .78, () => c.rect(12, -2, l, 4)); fill(MET, .78, () => { c.rect(l + 2, 2, 3, 4); c.rect(l + 7, 2, 3, 5); }); c.restore(); }); }
    else if (name === 'Payung') { line(MET, .7, 3, () => { c.moveTo(-84, 0); c.lineTo(76, 0); }); for (let i = -2; i < 3; i++) line(MET, .42, 1.3, () => { c.moveTo(-76, 0); c.lineTo(44, i * 5); }); fill(ORG, .30, () => { c.moveTo(-78, 0); c.quadraticCurveTo(0, -18, 50, -10); c.lineTo(50, 10); c.quadraticCurveTo(0, 18, -78, 0); }); line(ORG, .62, 7, () => { c.moveTo(72, 0); c.arc(82, 8, 9, -2, 2.2); }); }
    else if (name === 'Pistol') { fill(MET, .82, () => box(-46, -24, 88, 19, 2)); fill(MET, .5, () => { c.moveTo(-42, -6); c.lineTo(30, -6); c.lineTo(30, 4); c.lineTo(-10, 6); c.lineTo(-42, 2); }); fill(MET, .62, () => { c.moveTo(8, 2); c.lineTo(36, -2); c.lineTo(50, 42); c.lineTo(24, 46); }); line(MET, .75, 3, () => c.arc(-1, 7, 11, 0, 3.2)); line(MET, .9, 3, () => { c.moveTo(1, 2); c.lineTo(-3, 12); }); for (let i = 0; i < 5; i++) fill(MET, .55, () => c.ellipse(26 + i * 2.6, 8 + i * 7.5, 8, 2.6, .1, 0, 7)); fill(MET, .5, () => c.rect(-44, -17, 54, 5)); }
    else if (name === 'Serbuk terlarang') { [[-30, -18, .05], [6, -14, -.08], [-14, 14, .1], [22, 16, -.04]].forEach(([x, y, a]) => { c.save(); c.translate(x, y); c.rotate(a); fill(ORG, .74, () => box(-20, -14, 42, 28, 6)); fill('rgba(150,70,10,', .32, () => box(-15, -10, 32, 20, 5)); line(MIX, .45, 2, () => { c.moveTo(1, -14); c.lineTo(1, 14); c.moveTo(-20, 0); c.lineTo(22, 0); }); c.restore(); }); }
    else if (name === 'Satwa langka') { /* burung terbungkus: rangka, sayap terlipat, paruh */
      fill(ORG, .46, () => c.ellipse(2, 4, 36, 21, .2, 0, 7)); fill(ORG, .46, () => c.arc(-36, -16, 14, 0, 7)); line(MIX, .8, 2, () => c.arc(-36, -16, 11, 0, 7)); fill(MIX, .9, () => { c.moveTo(-47, -20); c.quadraticCurveTo(-68, -18, -64, -3); c.quadraticCurveTo(-56, -8, -46, -9); });
      line(MIX, .8, 2.6, () => { c.moveTo(-28, -9); c.quadraticCurveTo(0, -12, 40, 12); }); for (let i = 0; i < 7; i++) line(MIX, .7, 1.5, () => { c.moveTo(-16 + i * 6, -7 + i * 1.6); c.quadraticCurveTo(-22 + i * 6, 8 + i, -8 + i * 6, 17 + i); });
      line(MIX, .75, 2, () => { c.moveTo(-10, -6); c.lineTo(18, -19); c.lineTo(46, -2); c.lineTo(66, 9); c.moveTo(8, 20); c.lineTo(2, 33); c.lineTo(16, 42); c.moveTo(20, 22); c.lineTo(18, 34); c.lineTo(31, 42); }); for (let i = 0; i < 5; i++) line(ORG, .5, 3, () => { c.moveTo(38, 10); c.lineTo(78, 6 + i * 6); }); }
  }
  function drawBag(items) {
    const cv = document.createElement('canvas'); cv.width = 760; cv.height = 440; const c = cv.getContext('2d');
    c.fillStyle = '#f5f7f4'; c.fillRect(0, 0, 760, 440); c.globalCompositeOperation = 'multiply'; c.lineJoin = c.lineCap = 'round';
    const rr = (x, y, w, h, r, st, lw) => { c.strokeStyle = st; c.lineWidth = lw; c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke(); };
    c.fillStyle = ORG + '.11)'; c.beginPath(); c.roundRect(46, 52, 668, 350, 34); c.fill();
    rr(46, 52, 668, 350, 34, MIX + '.42)', 9); rr(58, 64, 644, 326, 26, ORG + '.34)', 4); c.setLineDash([3, 4]); rr(52, 58, 656, 338, 30, MET + '.55)', 3); c.setLineDash([]);
    [150, 590].forEach(x => { c.fillStyle = MET + '.28)'; c.fillRect(x, 64, 9, 326); }); rr(290, 20, 180, 34, 12, MET + '.55)', 7);
    [[80, 400], [680, 400]].forEach(([x, y]) => { c.fillStyle = MET + '.6)'; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); });
    [[220, 220, .2], [520, 250, -.3], [380, 180, .9]].forEach(([x, y, r]) => { c.save(); c.globalAlpha = .34; c.translate(x, y); c.rotate(r); c.scale(2.5, 2.2); xItem(c, 'Pakaian'); c.restore(); });
    items.forEach(i => { c.save(); c.translate(i.x, i.y); c.rotate(i.r); c.scale(1.28, 1.28); xItem(c, i.n); c.restore(); });
    c.globalCompositeOperation = 'source-over';
    const im = c.getImageData(0, 0, 760, 440), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 13 + ((i / 3040 | 0) % 3 ? 0 : -3); d[i] += n; d[i + 1] += n; d[i + 2] += n; } c.putImageData(im, 0, 0);
    return cv;
  }
  function openXray() {
    if (!T || T.done || T.scanned || paused) return;
    paused = true; const t = T; t.scanned = true; spend(G.upgrades.fast ? 12 : 24); sfx('scan'); enableControls();
    const spots = [[165, 155], [385, 135], [600, 160], [270, 300], [490, 305], [640, 320], [130, 310]].sort(() => Math.random() - .5);
    const items = t.bag.map((b, i) => ({ ...b, x: spots[i][0] + R(24) - 12, y: spots[i][1] + R(18) - 9, r: (Math.random() - .5) * 1.1 })); let hit = null, wrong = [];
    openModal(`<h2>Pemindai koper</h2><div id="x-wrap"><canvas id="x-cv" width="760" height="440"></canvas></div><p id="x-note">Jingga untuk bahan organik, biru untuk logam, hijau untuk campuran. Ketuk barang terlarang bila ada.</p>`,
      [{ label: 'Cetak hasil', cls: 'g', onClick: () => {
        paused = false; if (T !== t || t.done) return;
        addDoc(`<div class="doc print"><div class="doc-head"><span>Hasil X-ray</span></div><div class="doc-body">${rows([['Koper', hit ? `${hit.n} ditandai` : 'Tidak ada yang ditandai', hit ? 'scan' : 'scan0', 'Hasil X-ray']])}</div></div>`).style.zIndex = ++Z;
        sfx('printer'); setStatus(hit ? 'Cocokkan hasil X-ray dengan deklarasi barang.' : 'Hasil X-ray dicetak.', hit ? 'ok' : ''); enableControls();
      } }], 'wide');
    const bag = drawBag(items), cv = $('x-cv'), c = cv.getContext('2d'), t0 = performance.now();
    const paint = now => {
      if (!cv.isConnected) return; const k = calm ? 1 : clamp((now - t0) / 1300, 0, 1);
      c.fillStyle = '#f5f7f4'; c.fillRect(0, 0, 760, 440); c.drawImage(bag, 0, 0, 760 * k, 440, 0, 0, 760 * k, 440);
      [...wrong, hit].filter(Boolean).forEach(i => { c.strokeStyle = i === hit ? '#c12a1c' : '#8c9391'; c.lineWidth = 4; c.strokeRect(i.x - 76, i.y - 62, 152, 124); if (i === hit) { c.fillStyle = '#c12a1c'; c.font = '600 20px Barlow'; c.fillText(i.n, i.x - 74, i.y - 70); } });
      if (k < 1) requestAnimationFrame(paint);
    }; requestAnimationFrame(paint);
    cv.addEventListener('pointerdown', e => {
      if (hit) return; const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 760, y = (e.clientY - b.top) / b.height * 440;
      const i = items.map(o => [Math.hypot(o.x - x, o.y - y), o]).sort((a, z) => a[0] - z[0])[0]; if (i[0] > 92 || wrong.includes(i[1])) return;
      if (i[1].bad) { hit = i[1]; sfx('find'); $('x-note').textContent = `${hit.n} ditandai. Cetak hasilnya.`; } else { wrong.push(i[1]); spend(4); sfx('err'); $('x-note').textContent = `${i[1].n}. Barang ini boleh dibawa. 4 menit terbuang.`; }
      paint(performance.now() + 5000);
    });
  }

  /* ---------- Listrik padam: senter mengikuti jari, genset harus diengkol ---------- */
  const dark = { on: false, at: 0, v: 0, t: 0 };
  function power(ok) {
    if (dark.on === !ok) return; dark.on = !ok; dark.v = 0; document.body.classList.toggle('padam', !ok); $('genset').hidden = ok; $('genset').style.setProperty('--p', 0);
    if (G.live) { sfx(ok ? 'switch' : 'err'); setStatus(ok ? 'Listrik menyala lagi.' : 'Listrik padam. Engkol genset.', ok ? 'ok' : 'err'); if (!ok) tip('padam'); }
    enableControls();
  }
  function crank() { if (!dark.on || paused) return; dark.v = Math.min(1, dark.v + .125); $('genset').style.setProperty('--p', dark.v); sfx('stamp'); if (dark.v >= 1) power(true); }

  /* ---------- Target harian ---------- */
  function goals() {
    const n = 4 + Math.ceil(Math.min(G.day, 7) / 2), f = G.day < 2 ? 1 : 2;
    return [{ t: `${n} keputusan tepat`, now: `${G.ok}/${n}`, ok: G.ok >= n, pay: 20 }, { t: `Temukan ${f} bukti dengan Cocokkan`, now: `${Math.min(G.finds, f)}/${f}`, ok: G.finds >= f, pay: 15 }, { t: 'Tutup pos tanpa teguran', now: G.warn ? `${G.warn} teguran` : 'layani minimal 3 orang', ok: !G.warn && G.done > 2, pay: 15, end: true }];
  }

  /* ---------- Hari kerja ---------- */
  function resetDesk() {
    turnTok++; clearTimers(); finishTyping(); T = null; calling = false; look.set = null; jobs = []; power(true); clearDesk(); clearSel();
    $('win').classList.remove('open'); $('printer').innerHTML = ''; $('log').innerHTML = ''; $('phys-tag').hidden = true; $('cctv').classList.remove('alert'); $('cam-msg').textContent = ''; $('btn-bulletin').classList.remove('ring'); $('stamp-tray').classList.remove('open');
  }
  function startDay() {
    resetDesk(); Object.assign(G, { min: 480, warn: 0, done: 0, ok: 0, finds: 0, goalSeen: 0, live: false }); paused = false; bulletinShown = false; bulletinMsg = P(BULLETINS);
    const l = lvl();
    G.wanted = l >= 5 ? [0, 1, 2].map(() => { const s = P(['L', 'P']), nat = P([HOME, 'Veloria', 'Dumara']); return { name: P(NAMES[s]) + ' ' + P(LAST), sex: s, nat, no: COUNTRIES[nat].pre + (100000 + R(900000)), traits: { ...makeTraits(s), hat: 0 }, fpType: P(FP_TYPES), fpCode: 'FP-' + (1000 + R(9000)) }; }) : [];
    lsSet(KEYS.save, G); initQueue();
    cam.runAt = l >= 3 && G.mode !== 'relaxed' ? (G.speed === 'extreme' || l >= 5 ? [540 + R(150), 760 + R(130)] : [580 + R(260)]) : [];
    dark.at = l >= 3 && G.mode !== 'relaxed' && (G.day === 3 || R(2)) ? 620 + R(240) : 0;
    const sz = G.upgrades.uvpro ? 204 : 156; $('uv-lens').style.width = $('uv-lens').style.height = sz + 'px';
    if (!$('rulebook').hidden) renderRulebook(); updateHUD(); enableControls(); setStatus('Pos belum dibuka.'); nextT = null; prepareNext(); if (ac) ambience(rainy());

    const fresh = RULES.filter(r => G.mode === 'endless' ? 0 : r[0] === G.day), lead = G.mode === 'endless' ? ['Semua aturan berlaku', 'Pos 04 bekerja dengan aturan penuh. Tidak ada tanggal penutupan.'] : NEWS[Math.min(G.day, NEWS.length) - 1];
    const pic = [['malam', '52% 62%', '170%'], ['malam', '24% 74%', '260%'], ['malam', '50% 60%', '300%'], ['aula', '50% 60%', '120%'], ['malam', '84% 66%', '280%'], ['malam', '30% 76%', '330%'], ['malam', '90% 34%', '230%']][(G.day - 1) % 7];
    openModal(`<div class="news"><div class="mast">Harian Lintang</div><div class="line"><span>Edisi Batas Raya</span><span>${fmt(dayDate(G.day))}</span></div>
      <div class="cols"><div><div class="foto" style="--f:url(../img/${pic[0]}.webp);--fp:${pic[1]};--fs:${pic[2]}"></div><h4>${lead[0]}</h4><p>${lead[1]}</p>${G.mode === 'campaign' ? aftermath(G.day).map(a => `<h3>${a[0]}</h3><p>${a[1]}</p>`).join('') : ''}</div>
      <div class="side"><p><b>${fresh.length ? 'Aturan baru hari ini' : 'Aturan'}</b></p>${fresh.length ? fresh.map(r => `<div class="new-rule">${r[2]} ${act(r[3])}</div>`).join('') : '<p>Tidak ada aturan baru. Semua aturan ada di Buku Pedoman.</p>'}${G.mode === 'relaxed' ? '' : `<div class="perintah"><b>Target hari ini</b>${goals().map(g => `<div><span>${g.t}</span><span>Rp${g.pay} rb</span></div>`).join('')}</div>`}</div></div></div>`,
      [{ label: 'Panduan', onClick: () => { help(() => startNews()); return false; } }, { label: 'Buka pos', cls: 'g', onClick: openPost }], 'koran');
    startNews.html = $('dlg').innerHTML;
  }
  /* kembali ke koran dari panduan tanpa memulai hari dari awal */
  function startNews() {
    const html = startNews.html.replace(/<div class="dlg-acts">[\s\S]*$/, '');
    openModal(html, [{ label: 'Panduan', onClick: () => { help(() => startNews()); return false; } }, { label: 'Buka pos', cls: 'g', onClick: openPost }], 'koran');
  }
  function openPost() {
    G.live = true; paused = false; ambience(rainy()); sfx('switch'); $('log').innerHTML = '';
    note(G.mode === 'relaxed' ? 'Pos dibuka. Enam pelintas hari ini, tanpa batas waktu.' : 'Pos dibuka sampai pukul 16.00.'); setStatus('Tekan Panggil untuk pelintas pertama.'); enableControls();
  }
  function gameOver(title, text, won) {
    G.live = false; resetDesk(); enableControls(); try { localStorage.removeItem(KEYS.save); } catch (_) {}
    if (G.mode === 'endless') { const r = lsGet(KEYS.best, { day: 0, cash: 0 }); if (G.day > r.day || (G.day === r.day && G.cash > r.cash)) lsSet(KEYS.best, { day: G.day, cash: G.cash }); }
    sfx(won ? 'ok' : 'err');
    const re = { mode: G.mode, speed: G.speed };
    openModal(`<h2>${title}</h2><p>${text}</p><div class="row" style="margin-top:14px"><span>Hari terakhir</span><b class="mono">${G.day}</b></div><div class="row"><span>Kas akhir</span><b class="mono">Rp${G.cash} rb</b></div><div class="row"><span>Kesalahan</span><b class="mono">${G.errAll}</b></div><div class="row"><span>Beruntun terbaik</span><b class="mono">${G.bestStreak}</b></div>`,
      [{ label: 'Menu utama', onClick: () => { home(); return false; } }, { label: 'Main lagi', cls: 'g', onClick: () => { G = freshState(re.mode, re.speed); startDay(); return false; } }]);
  }
  function endDay() {
    if (!G.live) return; G.live = false; resetDesk(); enableControls();
    if (G.mode === 'relaxed') return openModal(`<h2>Hari ${G.day} selesai</h2><div class="row"><span>Keputusan tepat</span><b class="mono">${G.ok} dari ${G.done}</b></div><div class="row"><span>Kas</span><b class="mono">Rp${G.cash} rb</b></div>`, [{ label: `Mulai hari ${G.day + 1}`, cls: 'g', onClick: () => { G.day++; startDay(); return false; } }]);
    if (G.sus && Math.random() < G.sus * .13) return gameOver('Tertangkap audit', 'Amplop yang Anda ambil dilacak pengawas. Anda dipecat malam itu juga.');
    G.sick = G.sick || Math.random() < .32; const got = goals(), bonus = got.reduce((a, g) => a + (g.ok ? g.pay : 0), 0); G.cash += bonus;
    const mark = G.done && G.ok / G.done >= .9 ? ['Sangat baik', ''] : G.done && G.ok / G.done >= .65 ? ['Cukup', 'b'] : ['Buruk', 'c'];
    const bills = [['kos', 'Uang kos', 30 + G.day * 5, G.rent ? 'Sudah menunggak. Sekali lagi berarti diusir.' : 'Boleh ditunda satu hari.'], ['makan', 'Makan keluarga', 22 + G.day * 3, 'Kesehatan turun kalau dilewati.']]; if (G.sick) bills.push(['obat', 'Obat', 25, 'Ada yang sakit di rumah.']);
    let left = G.cash;
    openModal(`<h2>Hari ${G.day} selesai</h2><div class="nilai ${mark[1]}">${mark[0]}</div><div class="row"><span>Keputusan tepat</span><b class="mono">${G.ok} dari ${G.done}</b></div>${got.map(g => `<div class="row"><span>${g.t}<small>${g.ok ? 'Tercapai' : `Belum, ${g.now}`}</small></span><b>${g.ok ? `+Rp${g.pay} rb` : '0'}</b></div>`).join('')}<div class="row"><span>Kas</span><b class="mono" id="r-cash">Rp${G.cash} rb</b></div><div class="row"><span>Keluarga</span><b>${['Kritis', 'Kritis', 'Lemah', 'Sehat'][G.hp]}</b></div>
      <h3>Tagihan malam ini</h3>${bills.map(([k, n, c, d]) => { const on = left >= c; if (on) left -= c; return `<label class="row"><span><input type="checkbox" class="bill" value="${k}" data-c="${c}" ${on ? 'checked' : ''}>${n}<small>${d}</small></span><b class="mono">Rp${c} rb</b></label>`; }).join('')}
      <h3>Perlengkapan loket</h3>${UPGRADES.map(u => `<div class="row"><span><b>${u.name}</b><small>${u.desc}</small></span><button class="btn" data-up="${u.id}"></button></div>`).join('')}<p id="bill-sum"></p>`,
      [{ label: G.mode === 'campaign' && G.day >= 7 ? 'Tunggu hasil audit' : 'Pulang', cls: 'g', onClick: () => {
        const on = [...document.querySelectorAll('.bill:checked')], cost = on.reduce((s, e) => s + +e.dataset.c, 0); if (cost > G.cash) return false;
        const paid = on.map(e => e.value); G.cash -= cost; G.rent = paid.includes('kos') ? 0 : G.rent + 1;
        if (!paid.includes('makan')) G.hp--; else if (!G.sick && G.hp < 3) G.hp++;
        if (G.sick) { if (paid.includes('obat')) G.sick = false; else G.hp--; }
        if (G.rent > 1) gameOver('Diusir dari kos', 'Dua malam berturut-turut sewa tidak dibayar.');
        else if (G.hp < 1) gameOver('Keluarga jatuh sakit', 'Anda berhenti bertugas untuk merawat mereka.');
        else if (G.mode === 'campaign' && G.day >= 7) gameOver(...ending(), true);
        else { G.day++; startDay(); }
        return false;
      } }]);
    const sync = () => {
      const cost = [...document.querySelectorAll('.bill:checked')].reduce((s, e) => s + +e.dataset.c, 0), short = cost > G.cash;
      $('r-cash').textContent = `Rp${G.cash} rb`; $('bill-sum').textContent = short ? `Uang kurang Rp${cost - G.cash} rb. Hapus salah satu tagihan.` : `Sisa setelah tagihan: Rp${G.cash - cost} rb.`; $('dlg').querySelector('.dlg-acts .btn').disabled = short;
      document.querySelectorAll('[data-up]').forEach(b => { const u = UPGRADES.find(x => x.id === b.dataset.up), own = G.upgrades[u.id]; b.textContent = own ? 'Terpasang' : `Rp${u.cost} rb`; b.disabled = own || G.cash < u.cost; }); updateHUD();
    };
    $('dlg').querySelectorAll('.bill').forEach(b => b.addEventListener('change', sync));
    $('dlg').querySelectorAll('[data-up]').forEach(b => b.addEventListener('click', () => { const u = UPGRADES.find(x => x.id === b.dataset.up); if (G.upgrades[u.id] || G.cash < u.cost) return; G.cash -= u.cost; G.upgrades[u.id] = true; sfx('coin'); sync(); }));
    sync();
  }

  /* ---------- Menu, panduan, jeda ---------- */
  function home() {
    G.live = false; paused = true; resetDesk(); initQueue(); enableControls();
    const s = readSave(), best = lsGet(KEYS.best, { day: 0 }), label = { campaign: 'Kampanye', endless: 'Tanpa batas', relaxed: 'Santai' };
    const m = (id, b, d, i = '', main) => `<button class="mode${main ? ' main' : ''}" data-mode="${id}"><span><b>${b}</b><span>${d}</span></span><i>${i}</i></button>`;
    openModal(`<canvas id="hujan"></canvas><div class="home"><h1><span>Pos Batas</span> <span>Lintang</span></h1><p>Anda petugas imigrasi di Sektor 04. Periksa surat, baca gelagat, dan putuskan siapa yang lewat.</p>
      ${s ? m('cont', 'Lanjutkan', `${label[s.mode]}, hari ${s.day}`, `Rp${s.cash} rb`, 1) : ''}${m('campaign', s ? 'Kampanye baru' : 'Mulai kampanye', 'Tujuh hari bercerita', '7 hari', !s)}
      <div class="mode-2">${m('relaxed', 'Santai', 'Tanpa jam dan tagihan')}${m('endless', 'Tanpa batas', best.day ? `Rekor hari ${best.day}` : 'Semua aturan aktif')}${m('extreme', 'Ekstrem', 'Jam dua kali lebih cepat')}${m('help', 'Panduan', 'Cara memeriksa')}</div></div>`, [], 'home');
    $('dlg').querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
      initAudio(); sfx('switch'); const k = b.dataset.mode; if (k === 'help') return help(home);
      G = k === 'cont' ? s : freshState(k === 'extreme' ? 'endless' : k, k === 'extreme' ? 'extreme' : 'normal'); whenReady(startDay);
    }));
  }
  /* hujan di menu: garis-garis tipis di atas lukisan malam */
  const drops = Array.from({ length: 130 }, () => [Math.random(), Math.random(), .4 + Math.random() * .6]);
  function drawRain(cv, dt) {
    const k = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k), c = cv.getContext('2d'); if (!w) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } else c.clearRect(0, 0, w, h);
    c.lineWidth = k;
    for (let b = 0; b < 3; b++) { c.strokeStyle = `rgba(205,225,245,${.10 + b * .07})`; c.beginPath(); drops.forEach((d, i) => { if (i % 3 !== b || lite && i > 64) return; d[1] += dt * d[2] * 1.9; if (d[1] > 1.05) { d[1] = -.08; d[0] = Math.random() * 1.05; } const x = d[0] * w, y = d[1] * h, l = h * .05 * d[2]; c.moveTo(x, y); c.lineTo(x - l * .09, y + l); }); c.stroke(); }
  }
  function help(back) {
    paused = true;
    const pages = [['Cara main', `<ol class="steps"><li><b>Panggil</b> pelintas. Dokumennya keluar dari celah di kiri meja.</li><li><b>Periksa</b> dengan Buku Pedoman. Geser kertas untuk menata, ketuk dua kali untuk memperbesar. Di HP, ketuk nama dokumen di atas meja.</li><li><b>Cocokkan</b> dua data yang janggal. Bukti menambah Rp10 rb dan membuka tombol Desak.</li><li><b>Beri cap</b>. Ketuk capnya, atau seret ke paspor.</li><li><b>Kejar target</b> harian di koran untuk bonus gaji.</li></ol>`],
      ['Tolak atau tahan', `<div class="rule">${act('ok')} Semua surat lengkap, asli, dan sesuai.</div><div class="rule">${act('tolak')} Surat kurang, kedaluwarsa, atau datanya berbeda.</div><div class="rule">${act('tahan')} Identitas palsu, cap palsu, barang selundupan, atau buronan.</div><p style="margin-top:10px">Tiap hari ada dua teguran tanpa denda. Teguran berikutnya Rp15 rb.</p>`],
      ['Alat', `<div class="rule"><b>Tanya</b><br>Jawaban tercatat di kertas loket dan bisa dicocokkan dengan dokumen.</div><div class="rule"><b>Gelagat</b><br>Mata menghindar, sering berkedip, dan berkeringat berarti gugup. Orang jujur pun bisa gugup.</div><div class="rule"><b>Lampu UV</b><br>Geser ke Izin Masuk. Yang asli menampilkan serat dan bintang menyala.</div><div class="rule"><b>Sidik jari dan X-ray</b><br>Memakan waktu kerja, pakai saat curiga.</div><div class="rule"><b>CCTV</b><br>Kalau ada yang berlari di lajur 2, tekan Alarm. Alarm palsu menghentikan antrean 10 menit.</div><div class="rule"><b>Petunjuk</b><br>Ada di Buku Pedoman, atau angkat telepon merah. Biayanya Rp10 rb.</div><div class="rule"><b>Listrik padam</b><br>Sidik jari dan X-ray mati. Tekan genset berulang sampai penuh.</div>`],
      ['Tombol', [['Spasi', 'Panggil'], ['B', 'Buku pedoman'], ['I', 'Cocokkan'], ['U', 'Lampu UV'], ['R', 'Rapikan'], ['L', 'Lampu meja'], ['T', 'Tanya atau desak'], ['A', 'Alarm'], ['C', 'Baki cap'], ['G', 'Engkol genset'], ['H', 'Telepon pengawas'], ['1  2  3', 'Setujui, tolak, tahan'], ['P atau Esc', 'Jeda'], ['F', 'Layar penuh']].map(([k, v]) => `<div class="row" style="min-height:34px;padding:3px 0"><span>${v}</span><b class="mono">${k}</b></div>`).join('')]];
    openModal(`<h2>Panduan</h2><div class="tabs">${pages.map((p, i) => `<button data-h="${i}">${p[0]}</button>`).join('')}</div><div id="h-body"></div>`, [{ label: back ? 'Kembali' : 'Tutup', cls: 'g', onClick: () => { if (back) { back(); return false; } paused = false; } }]);
    const show = i => { $('h-body').innerHTML = pages[i][1]; $('dlg').querySelectorAll('[data-h]').forEach((b, j) => b.classList.toggle('on', i === j)); };
    $('dlg').querySelectorAll('[data-h]').forEach((b, i) => b.addEventListener('click', () => { show(i); sfx('paper'); })); show(0);
  }
  function pause(why = '') {
    if (!G.live || paused || !$('veil').hidden) return; paused = true; finishTyping(); try { ac?.suspend(); } catch (_) {}
    openModal(`<h2>Pos dijeda</h2><p>${why}Jam berhenti. Dokumen di meja tetap di tempatnya.</p><div class="row" style="margin-top:12px"><span>Hari ${G.day}</span><span>${G.done} pelintas selesai</span></div><div class="row"><span>Suara</span><button class="btn" id="p-snd">${sfxMuted ? 'Nyalakan' : 'Matikan'}</button></div>`,
      [{ label: 'Menu utama', onClick: () => { home(); return false; } }, { label: 'Panduan', onClick: () => { help(() => { paused = false; closeModal(); pause(); }); return false; } }, { label: 'Lanjutkan', cls: 'g', onClick: () => { paused = false; initAudio(); } }]);
    $('p-snd').addEventListener('click', e => { toggleSound(); e.target.textContent = sfxMuted ? 'Nyalakan' : 'Matikan'; });
  }
  function toggleSound() { sfxMuted = !sfxMuted; $('btn-sfx').classList.toggle('off', sfxMuted); if (masterBus) { masterGain ??= masterBus.gain.value; masterBus.gain.value = sfxMuted ? 0 : masterGain; } }
  let masterGain;
  const fullscreen = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); } catch (_) {} };

  /* ---------- Masukan ---------- */
  const on = (id, fn) => $(id).addEventListener('click', fn);
  document.addEventListener('pointerdown', () => { initAudio(); if (!musicTimer) startMusic(); }, { once: true });
  on('btn-music', () => { initAudio(); trackIdx = (trackIdx + 1) % TRACKS.length; startMusic(); });
  on('btn-sfx', toggleSound); on('btn-pause', () => pause()); on('btn-fs', fullscreen); on('btn-help', () => { if (!paused) help(); });
  on('btn-bulletin', () => {
    if (paused) return; if (!$('btn-bulletin').classList.contains('ring')) return hint();
    paused = true; $('btn-bulletin').classList.remove('ring'); openModal(`<h2>Telepon dari pusat</h2><p>${bulletinMsg}</p>`, [{ label: 'Tutup telepon', cls: 'g', onClick: () => { paused = false; } }]);
  });
  on('genset', crank);
  on('btn-call', callNext); on('btn-ask', askMenu); on('btn-fp', scanFinger); on('btn-xray', openXray); on('btn-alarm', pressAlarm);
  on('btn-insp', () => { inspOn = !inspOn; document.body.classList.toggle('insp', inspOn); $('btn-insp').classList.toggle('on', inspOn); clearSel(); if (inspOn) { tip('insp'); setStatus('Pilih dua data untuk dicocokkan.', 'insp'); } else setStatus(''); });
  on('btn-uv', () => { uvOn = !uvOn; $('btn-uv').classList.toggle('on', uvOn); table.classList.toggle('uv-on', uvOn); $('uv-lens').hidden = !uvOn; sfx('uv'); if (uvOn) { tip('uv'); moveUv(table.clientWidth * .5, table.clientHeight * .45); } });
  on('btn-tidy', tidy); on('btn-lamp', () => { lampOn = !lampOn; table.classList.toggle('lamp-off', !lampOn); $('btn-lamp').classList.toggle('on', !lampOn); sfx('switch'); });
  on('book-dock', toggleBook); on('rb-close', toggleBook); on('btn-book', toggleBook);
  const tray = () => { $('btn-cap').classList.toggle('on', $('stamp-tray').classList.toggle('open')); if ($('stamp-tray').classList.contains('open')) tip('cap'); sfx('switch'); };
  on('stamp-handle', tray); on('btn-cap', tray);
  document.querySelectorAll('[data-rbtab]').forEach(b => b.addEventListener('click', () => { rbTab = +b.dataset.rbtab; renderRulebook(); $('rb-body').scrollTop = 0; sfx('paper'); }));

  let stampDrag = null, drag = null, uvDrag = false, lastTap = { t: 0, el: null };
  document.querySelectorAll('.stamp').forEach(b => {
    b.style.touchAction = 'none';
    b.addEventListener('pointerdown', e => { if (!b.disabled && !e.button) stampDrag = { d: b.dataset.stamp, x: e.clientX, y: e.clientY, label: b.querySelector('b').textContent }; });
    b.addEventListener('click', () => { if (!suppressClick) decide(b.dataset.stamp); });
  });
  const swallow = () => { suppressClick = true; setTimeout(() => { suppressClick = false; }, 60); };
  const passEl = () => table.querySelector('.doc.pass');
  addEventListener('pointermove', e => {
    if (!stampDrag) return; const g = $('stamp-ghost');
    if (!stampDrag.on && Math.hypot(e.clientX - stampDrag.x, e.clientY - stampDrag.y) > 8) { stampDrag.on = true; g.dataset.stamp = stampDrag.d; g.hidden = false; const p = passEl(); if (p) { p.classList.add('stamp-target'); p.style.zIndex = ++Z; } $('stamp-tray').classList.remove('open'); }
    if (stampDrag.on) { g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; }
  });
  const dropStamp = e => {
    if (!stampDrag) return; const s = stampDrag; stampDrag = null; $('stamp-ghost').hidden = true; const p = passEl(); p?.classList.remove('stamp-target'); if (!s.on) return; swallow();
    if (!p || e.type === 'pointercancel') return; const r = p.getBoundingClientRect(), k = r.width / p.offsetWidth;
    if (e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20) decide(s.d, { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }); else setStatus('Lepaskan cap di atas paspor.');
  };
  addEventListener('pointerup', dropStamp); addEventListener('pointercancel', dropStamp);

  document.addEventListener('click', e => {
    if (suppressClick) { suppressClick = false; return; }
    if (e.target.closest('[data-hint]')) return hint();
    if (e.target.closest('[data-peta]')) { mapBig = !mapBig; renderRulebook(); if (mapBig) { const g = document.querySelector('.peta-geser'); g.scrollLeft = (g.scrollWidth - g.clientWidth) * .4; } return sfx('paper'); }
    const a = e.target.closest('[data-ask]'); if (a) return ask(a.dataset.ask);
    if (!e.target.closest('#ask-menu,#btn-ask')) $('ask-menu').hidden = true;
    const mc = e.target.closest('[data-mapc]'); if (mc && !inspOn) { mapSel = mc.dataset.mapc; document.querySelectorAll('#rb-body [data-mapc]').forEach(e => e.classList.toggle(e.matches('.kota') ? 'on' : 'active', e.dataset.mapc === mapSel)); return sfx('paper'); }
    const br = e.target.closest('[data-bribe]');
    if (br) { if (T?.done) return; if (br.dataset.bribe === 'take') { G.cash += 40; G.sus++; setStatus('Rp40 rb masuk ke saku Anda.', 'err'); sfx('coin'); } else { setStatus('Amplop dikembalikan.', 'ok'); sfx('paper'); } br.closest('.doc').remove(); renderTabs(); return updateHUD(); }
    if (inspOn && T && !T.done && !paused) { const el = e.target.closest('[data-k]'); if (el) pick(el); }
  });

  const torch = e => { if (!dark.on) return; const r = table.getBoundingClientRect(); table.style.setProperty('--sx', `${e.clientX - r.left}px`); table.style.setProperty('--sy', `${e.clientY - r.top}px`); };
  table.addEventListener('pointerdown', torch); table.addEventListener('pointermove', torch);
  table.addEventListener('pointerdown', e => {
    if (!e.target.closest('#stamp-tray')) $('stamp-tray').classList.remove('open');
    if (e.button || e.target.closest('button')) return; const r = table.getBoundingClientRect();
    const grab = () => { uvDrag = true; try { table.setPointerCapture(e.pointerId); } catch (_) {} };
    if (uvOn && e.target.closest('#uv-lens')) return grab();
    const el = e.target.closest('[data-rbdrag]') ? $('rulebook') : e.target.closest('.doc');
    if (!el) { if (uvOn && !e.target.closest('#rulebook,#stamp-tray')) { moveUv(e.clientX - r.left, e.clientY - r.top); grab(); } return; }
    el.style.zIndex = ++Z; el.classList.remove('entering', 'tidying'); drag = { el, x: e.clientX, y: e.clientY, ox: el._x || 0, oy: el._y || 0, id: e.pointerId };
  });
  table.addEventListener('pointermove', e => {
    if (uvOn && (uvDrag || (!drag && e.pointerType === 'mouse'))) { const r = table.getBoundingClientRect(); moveUv(e.clientX - r.left, e.clientY - r.top); }
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) { if (Math.hypot(dx, dy) < 5) return; drag.on = true; try { table.setPointerCapture(drag.id); } catch (_) {} drag.el.classList.add('dragging'); clearSel(); sfx('paper'); }
    setPos(drag.el, drag.ox + dx, drag.oy + dy);
  });
  const endDrag = e => {
    uvDrag = false; if (!drag) return; const d = drag; drag = null;
    if (d.on) { d.el.classList.remove('dragging'); return swallow(); }
    if (inspOn || d.el.id || e.type === 'pointercancel') return;
    if (lastTap.el === d.el && performance.now() - lastTap.t < 340) { zoomDoc(d.el); lastTap.el = null; } else lastTap = { el: d.el, t: performance.now() };
  };
  addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);

  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), open = !$('veil').hidden;
    if (k === 'f') return fullscreen();
    if (open) { if (k === 'escape') { const g = $('dlg').querySelector('.dlg-acts .g'); if (g && $('dlg').querySelector('#p-snd,#h-body')) g.click(); } return; }
    const act = { ' ': callNext, i: () => $('btn-insp').click(), u: () => $('btn-uv').click(), l: () => $('btn-lamp').click(), r: tidy, b: toggleBook, t: askMenu, a: pressAlarm, c: tray, g: crank, h: () => $('btn-bulletin').click(), 1: () => decide('ok'), 2: () => decide('tolak'), 3: () => decide('tahan'), p: () => pause(), escape: () => pause() }[k];
    if (act) { e.preventDefault(); act(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause('Anda berpindah layar. '); });
  addEventListener('blur', () => pause('Jendela kehilangan fokus. '));
  new ResizeObserver(() => { if (!table.clientWidth) return; table.querySelectorAll('.doc').forEach(d => setPos(d, d._x || 0, d._y || 0)); if (!$('rulebook').hidden) setPos($('rulebook'), $('rulebook')._x || 0, $('rulebook')._y || 0); if (uvOn) moveUv(uvPos.x, uvPos.y); }).observe(table);

  /* ---------- Putaran utama ---------- */
  let slow = 0, seenF = 0, last = performance.now(), jobAt = 0, faceAt = 0, camAt = 0, minute = -1, pulseAt = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const gap = now - last, dt = clamp(gap / 1000, 0, .05); last = now;
    /* 2 detik dengan lebih dari sepertiga gambar terlambat berarti HP kewalahan */
    if (!lite && warm && gap < 400) { seenF++; if (gap > 26) slow++; if (seenF >= 120) { if (slow > 42) ringan(); seenF = slow = 0; } } const rain = $('hujan');
    /* satu potret per jeda supaya gerak di layar tidak tersendat */
    if (jobs.length && now - jobAt > 90 && !drag && !stampDrag) { try { jobs.shift().f(); } catch (err) { console.error(err); } jobAt = performance.now(); }
    if (rain) { if (!calm || !rain.width) drawRain(rain, dt); return; }
    if (!paused) stepCam(dt);
    if (!$('veil').hidden) return;
    if (dark.on && dark.v > 0) { dark.v = Math.max(0, dark.v - dt * .16); $('genset').style.setProperty('--p', dark.v); }
    if (G.live && G.mode !== 'relaxed') {
      G.min += dt * (G.speed === 'extreme' ? 3 : 1.6);
      if (!bulletinShown && G.min > 690 && G.mode === 'campaign') { bulletinShown = true; $('btn-bulletin').classList.add('ring'); sfx('bell'); }
      if (dark.at && G.min > dark.at) { dark.at = 0; power(false); }
      if (!cam.runner && !dark.on && cam.runAt.length && G.min > cam.runAt[0]) { cam.runAt.shift(); startRunner(); }
      if (Math.floor(G.min) !== minute) { minute = Math.floor(G.min); updateHUD(); if (G.min >= 960 && !T && !calling) return endDay(); }
    }
    if (now - camAt > (lite ? 250 : 125) && !dark.on) { camAt = now; const c = $('cam'); drawCam(c, 400, 300); $('cam-time').textContent = `${clockText()}:${pad(G.min % 1 * 60)}`; }
    if (now - faceAt > (lite ? 46 : 30) && (look.set || look.drawn)) { drawPerson(now, Math.min(.1, (now - faceAt) / 1000)); faceAt = now; look.drawn = !!look.set; }
    if (G.upgrades.pulse && T && now > pulseAt) { pulseAt = now + 900; $('phys-tag').innerHTML = `${T.boothH} cm  ${T.boothW} kg<br>${Math.round(68 + T.nerv * 52 + Math.random() * 6)} denyut`; }
  }

  /* ---------- Menyalakan pos ----------
     Menu tampil lebih dulu. Mesin wajah, CCTV, dan gambar meja menyusul di belakang layar
     selagi pemain membaca menu, lalu ditunggu hanya kalau hari dimulai sebelum semuanya siap. */
  const bar = (t, p) => { $('boot-msg').textContent = t; $('boot-bar').style.transform = `scaleX(${p / 100})`; };
  const image = n => new Promise(r => { const i = new Image(); i.onload = i.onerror = () => r(i); i.src = `img/${n}.webp`; });
  const script = n => new Promise((r, x) => { const e = document.createElement('script'); e.src = `js/${n}.js${VER}`; e.onload = r; e.onerror = x; document.head.append(e); });
  const wait = ms => new Promise(r => setTimeout(r, ms)), idle = () => new Promise(r => (window.requestIdleCallback || (f => setTimeout(f, 60)))(() => r(), { timeout: 300 }));
  let booted = false, warm = false, got = 0;
  const ART = ['kertas', 'kayu', 'aula', 'trim', 'loket', 'beton', 'crt', 'kulit', 'alas', 'key_krem', 'key_hijau', 'key_merah', 'surat', 'pengaman', 'aus', 'cap_ok', 'cap_tolak', 'cap_tahan', 'buku', 'telepon', 'kopi'];
  /* menjalankan f setelah semua siap; kalau belum, layar pembuka tampil lagi dengan kemajuannya */
  function whenReady(f) {
    if (booted) return f();
    $('boot').classList.remove('done'); const show = setInterval(() => bar('Menata meja', 15 + got / (ART.length + 2) * 85), 100);
    everything.then(() => { clearInterval(show); bar('Membuka pos', 100); $('boot').classList.add('done'); f(); }, () => clearInterval(show));
  }
  const menu = (async () => {
    bar('Menyiapkan pos', 35);
    await Promise.all([image(innerWidth < innerHeight ? 'malam_hp' : 'malam'), image('key_hitam'), image('key_kuning'), Promise.race([document.fonts ? document.fonts.load('40px Staatliches').catch(() => {}) : 0, wait(700)])]);
    bar('Membuka pos', 100); updateHUD(); home(); requestAnimationFrame(loop); $('boot').classList.add('done'); await wait(450);
  })();
  (async () => {
    await menu; const art = ART.map(n => image(n).then(() => got++));
    try {
      await script('people'); await idle();
      if (!(await People.init())) throw 0; got++;
      await script('scene'); if (!(await Scene.init())) throw 0; got++; gfxOk();
    } catch (err) {
      if (err) console.error(err);
      $('boot').classList.remove('done'); bar('Browser ini tidak menyediakan WebGL. Aktifkan akselerasi perangkat keras atau buka di Chrome, Edge, atau Firefox terbaru.', 0); return;
    }
    await Promise.all(art); document.body.classList.remove('awal'); allOk(); booted = true;
    /* pemanasan: gambar pertama tiap shader selalu lambat, jadi dilakukan di sini, bukan saat orang pertama datang */
    for (const p of [{ seed: 63.1, s: 0, hc: 0, h: 1, oc: 0, b: 2, g: 1, hat: 1, sex: 'L' }, { seed: 310, s: 1, hc: 2, h: 1, oc: 5, b: 0, g: 0, hat: 0, sex: 'P' }]) {
      const m = await People.load(p); await idle(); People.still(m, 120, {}); await idle(); People.render(m, 123, 153, {}, document.createElement('canvas'), 0, true); await idle();
    }
    drawCam(document.createElement('canvas'), 400, 300);
    /* surat contoh yang nyaris tak terlihat, supaya browser menyiapkan efek kertasnya sekarang */
    const d = dayDate(1), box = document.createElement('div'); box.className = 'panas';
    for (const h of [buildPassport({ nat: 'Veloria', name: 'Arga Halim', sex: 'L', no: 'VK000000', dob: '', city: 'Castor', photo: makeTraits('L'), exp: fmt(d), h: 170, w: 60, fp: '' }), buildPermit('', [], seal(1, 'LINTANG'), false), buildWork('', '', '', makeTraits('L')), buildVax('', ''), buildCustoms('', 'Arga')]) {
      box.innerHTML = h; document.body.append(box); await wait(90); box.remove(); await idle();
    }
    image('peta'); await wait(1500); warm = true;
  })();
  /* kunjungan berikutnya dibuka dari simpanan, termasuk saat tanpa internet */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search.includes('sw'))) addEventListener('load', () => navigator.serviceWorker.register('sw.js' + VER).catch(() => {}));
});
