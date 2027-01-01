/* Pelintas 3D. Bentuk kepala dihitung dari rumus (SDF) menjadi mesh di Web Worker,
   lalu digambar dengan WebGL. Satu angka seed menentukan seluruh tulang wajah. */
(() => {
  'use strict';

  /* ---------- Fungsi ini dikirim utuh ke Worker, jadi tidak boleh memakai variabel luar. ---------- */
  function meshWorker() {
    const { sqrt, abs, min, max, sin, cos, atan2, PI, floor, pow } = Math;
    const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
    const smax = (a, b, k) => -smin(-a, -b, k);
    const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
    const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
    const ell = (x, y, z, a, b, c) => {
      const p = x / a, q = y / b, r = z / c, k = sqrt(p * p + q * q + r * r);
      const p2 = p / a, q2 = q / b, r2 = r / c;
      return k * (k - 1) / max(sqrt(p2 * p2 + q2 * q2 + r2 * r2), 1e-4);
    };
    const len = (x, y, z) => sqrt(x * x + y * y + z * z);
    const cap = (x, y, z, ax, ay, az, bx, by, bz, r1, r2) => {
      const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
      const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
      return len(px - dx * h, py - dy * h, pz - dz * h) - (r1 + (r2 - r1) * h);
    };

    function makeSDF(u) {
      const { w, jaw, nl, nw, sep, es, brow, lip, fem, fat, style, hat, cloth } = u, male = 1 - fem;
      const eR = .144 * es;
      function skin(x, y, z) {
        const a = abs(x);
        let d = ell(x, y - .30, z + .13, .72 * w, .76, .84);
        d = smin(d, ell(x, y + .20, z - .12, .525 * w, .78, .60), .25);
        d = smin(d, len(a - (.315 + .035 * male) * w * jaw, (y + .50) * .8, (z - .06) * .8) - .13 - .015 * male, .26);
        d = smin(d, ell(x, y + .815, z - .43, .15 + .06 * male, .12, .13), .26);
        d = smin(d, ell(a - .345 * w, y + .12, z - .42, .17, .12, .17), .2);
        d = smin(d, ell(a - .24 * w, y + .42, z - .37, .14 + fat * .07, .19 + fat * .05, .15 + fat * .06), .20);
        d = smin(d, cap(a, y, z, .07, .19, .655, .37 * w, .22, .50, .035 + .032 * male, .045), .16);
        d = smax(d, -ell(a - sep, y - .03, z - .80, .175, .105, .17), .16);
        d = smax(d, -(len(a - .98 * w, y - .10, z - .46) - .345), .2);
        const nt = nl * .05;
        d = smin(d, cap(x, y, z, 0, .13, .635, 0, -.235 - nt, .83 + nt, .038 + .012 * male, .062 * nw), .12);
        d = smin(d, len(x, y + .255 + nt, z - .84 - nt) - .075 * nw, .07);
        d = smin(d, ell(a - .092 * nw, y + .272 + nt, z - .757, .050, .048, .078), .05);
        d = smax(d, -ell(a - .048 * nw, y + .335 + nt, z - .815, .027, .026, .046), .025);
        /* mulut: bibir atas berbentuk busur, bibir bawah lebih penuh, ada celah tipis di antaranya */
        const my = -.515 + a * a * .02, mz = .715 - a * a * 1.45, lw = ss(.262, .09, a), off = max(0, a - .20) * 1.2;
        d = smin(d, ell(x, y + .51, z - .56, .25, .17, .155), .14);
        const bow = .012 * Math.exp(-pow((a - .05) * 26, 2)) - .006 * Math.exp(-pow(a * 30, 2));
        d = smin(d, sqrt(pow(y - (my + .030 + bow), 2) + pow((z - mz) * .85, 2)) - (.028 + .014 * lip) * lw + off, .04);
        d = smin(d, sqrt(pow(y - (my - .044), 2) + pow((z - mz + .004) * .85, 2)) - (.036 + .018 * lip) * lw + off, .045);
        d = smax(d, -max(sqrt(pow(y - my, 2) + pow(max(0, a - .180) * .6, 2)) - .0055, .60 - z), .016);
        d = smax(d, -(len(x * 2.2, (y + .415) * .55, z - .80) - .034), .05);
        /* telinga */
        let ex = a - .695 * w, ey = y + .03, ez = z + .10;
        let c = cos(-.5), s = sin(-.5), t = c * ex - s * ez; ez = s * ex + c * ez; ex = t;
        let ear = ell(ex, ey, ez, .050, .195 - .02 * fem, .12);
        ear = smax(ear, -ell(ex - .050, ey - .02, ez - .012, .042, .135, .075), .025);
        ear = smin(ear, ell(ex - .02, ey + .005, ez + .008, .022, .075, .03), .03);
        d = smin(d, ear, .05);
        /* leher, otot samping, jakun */
        d = smin(d, cap(x, y, z, 0, -.60, -.16, 0, -1.75, -.26, .33 + .05 * male, .37 + .07 * male), .15);
        d = smin(d, cap(a, y, z, .37, -.60, -.15, .09, -1.50, .05, .02 + .03 * male, .02 + .02 * male), .2);
        if (male) d = smin(d, len(x, y + 1.12, z - .17) - .045, .11);
        /* kelopak mata menyelimuti bola mata */
        const e0 = a - sep, e1 = y - .02, e2 = z - .525, q = e0 / (eR * .98), alm = max(0, 1 - q * q);
        const up = (.048 + fem * .010) * pow(alm, .6) + .012 * q, lo = -.040 * pow(alm, .75) + .012 * q;
        const lid = smax(len(e0, e1, e2) - (eR + .016), -max(e1 - up, lo - e1), .010);
        return smin(d, lid, .030);
      }
      function hair(x, y, z) {
        const a = abs(x);
        if (!fem) {
          const psi = atan2(a, z + .15);
          let h = .63 + .05 * ss(.15, .45, psi);
          h += (.30 - h) * ss(.58, .98, psi); h += (-.10 - h) * ss(1.04, 1.20, psi); h += (.24 - h) * ss(1.36, 1.46, psi); h += (-.52 - h) * ss(1.78, 1.98, psi);
          return skin(x, y, z) - .004 - [.035, .070, .11, 0][style] * ss(0, .30, y - h);
        }
        const vol = .085;
        let d = ell(x, y - .33, z + .15, .72 * w + vol, .78 + vol * 1.1, .85 + vol);
        if (style === 0) {
          d = smin(d, max(cap(a, y, z, .62 * w, .25, -.14, .64, -1.45, .02, .19, .20), z - .34), .18);
          d = smin(d, ell(x, y + .55, z + .50, .66, 1.05, .33), .2);
        } else if (style === 1) {
          d = smin(d, max(cap(a, y, z, .64 * w, .25, -.12, .60, -.66, .05, .19, .19), z - .36), .16);
          d = smin(d, ell(x, y + .25, z + .48, .62, .74, .36), .2);
        } else d = smin(d, len(x, y - 1.04, z + .55) - .27, .07);
        return d;
      }
      function scarf(x, y, z) {
        const a = abs(x);
        let d = ell(x, y - .30, z + .16, .82 * w, .87, .95);
        d = smin(d, ell(a - .42 * w, y + .05, z + .12, .40, .50, .36), .2);
        d = smin(d, ell(x, y + .62, z + .04, .62, .60, .74), .25);
        d = smin(d, ell(x, y + 1.74, z + .12, 1.0, .55, .66), .32);
        const k = .35 + .45 * ss(.55, -.55, y);
        d += (sin(y * 12 + a * 8 + sin(x * 3.6) * 1.6 + z * 5) * .013 + sin(y * 6.5 - x * 7 + 2) * .016) * k;
        return d;
      }
      function hatS(x, y, z) {
        const cy = y - .40, cz = z + .14;
        if (hat === 1) {
          const rib = sin(atan2(x, cz) * 46) * .007;
          const d = ell(x, cy, cz, .80 * w, .80, .93) + rib * .8;
          const b = max(ell(x, cy, cz, .845 * w, .85, .975), abs(y - .50 + z * .05) - .12) + rib;
          return smin(max(d, .45 - y), b, .03);
        }
        const d = max(ell(x, cy, cz, .80 * w, .68, .94), .44 - y + z * .05);
        let vy = y - .47, vz = z - .72; const c = cos(.24), s = sin(.24), t = c * vy + s * vz; vz = -s * vy + c * vz; vy = t;
        return smin(d, max(max(sqrt(x * x * .67 + vz * vz) - .50, abs(vy + x * x * .28) - .018), -vz - .1), .04);
      }
      function clothS(x, y, z) {
        y -= .36;
        const a = abs(x), sw = 1.04 + .17 * male + fat * .07;
        let d = cap(a, y, z, .28, -1.66, -.28, sw, -2.06, -.28, .28, .33);
        d = smin(d, ell(x, y + 2.75, z + .20, sw + .12, 1.18, .62), .3);
        const k = ss(-1.5, -2.1, y);
        d += (sin(x * 5 + y * 6 + sin(y * 4 + x * 2) * 1.5) * .010 + sin(x * 11 - y * 7 + sin(x * 3) * 2) * .006) * k;
        /* kerah: jaket berleher rib tebal, sweter, atau kemeja berkerah tegak */
        const t = [.30, .30, .24][cloth], c = cos(t), s = sin(t), yy = y + [1.56, 1.52, 1.47][cloth], zz = z + .15, cy = c * yy + s * zz, cz = -s * yy + c * zz;
        d = smin(d, len(sqrt(x * x + cz * cz) - [.475, .455, .435][cloth], cy * [.62, 1, .42][cloth], 0) - [.060, .052, .034][cloth], .05);
        return d;
      }
      const hasHair = hat !== 1 && !(fem ? style === 3 : style === 3), hasScarf = fem && style === 3;
      const all = (x, y, z) => {
        let d = min(skin(x, y, z), clothS(x, y, z));
        if (hasScarf) d = min(d, max(scarf(x, y, z), z > .1 ? 1 - sqrt(pow(x / (.50 * w), 2) + pow((y + .17) / .70, 2)) : -9));
        if (hat) d = min(d, hatS(x, y, z));
        if (hasHair && fem) { const ov = sqrt(pow(x / (.56 * w), 2) + pow((y + .18) / .80, 2)) - 1, pr = y - .60 + pow(abs(x + .13), 1.35) * .62; d = min(d, max(hair(x, y, z), z > -.05 ? -max(ov * .6, pr) + .03 : -9)); }
        return d;
      };
      return { skin, hair, scarf, hatS, clothS, all, hasHair, hasScarf };
    }

    /* Menembak sinar dari luar ke pusat pada kisi arah, hasilnya permukaan rapat tanpa lubang. */
    function radial(f, C, nu, nv, az, el0, el1, lift, occ, L) {
      const P = new Float32Array(nu * nv * 3), N = new Float32Array(nu * nv * 3), O = new Float32Array(nu * nv * 2), ok = new Uint8Array(nu * nv);
      for (let j = 0; j < nv; j++) {
        const e = el0 + (el1 - el0) * j / (nv - 1), ce = cos(e), se = sin(e);
        for (let i = 0; i < nu; i++) {
          const s = i / (nu - 1) * 2 - 1, ph = az * s * (.5 + .5 * abs(s)), dx = ce * sin(ph), dy = se, dz = ce * cos(ph);
          let r = 2.6, hit = 0;
          for (let n = 0; n < 120; n++) {
            const d = f(C[0] + dx * r, C[1] + dy * r, C[2] + dz * r) - lift;
            if (d < .0025) { hit = 1; break; }
            r -= d * .88; if (r < .12) break;
          }
          const k = j * nu + i; ok[k] = hit;
          P[k * 3] = C[0] + dx * r; P[k * 3 + 1] = C[1] + dy * r; P[k * 3 + 2] = C[2] + dz * r;
        }
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const k = (j * nu + i) * 3, x = P[k], y = P[k + 1], z = P[k + 2], h = .004;
        let a = f(x + h, y - h, z - h), b = f(x - h, y - h, z + h), c = f(x - h, y + h, z - h), d = f(x + h, y + h, z + h);
        let nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d; const l = len(nx, ny, nz) || 1;
        N[k] = nx / l; N[k + 1] = ny / l; N[k + 2] = nz / l;
      }
      const step = 2;
      for (let j = 0; j < nv; j += step) for (let i = 0; i < nu; i += step) {
        const k = j * nu + i, x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2], nx = N[k * 3], ny = N[k * 3 + 1], nz = N[k * 3 + 2];
        let ao = 0, w = 1;
        for (let n = 1; n < 5; n++) { const h = .10 * n; ao += max(0, h - occ(x + nx * h, y + ny * h, z + nz * h)) * w; w *= .7; }
        let sh = 1, t = .05;
        for (let n = 0; n < 13; n++) {
          const h = occ(x + nx * .02 + L[0] * t, y + ny * .02 + L[1] * t, z + nz * .02 + L[2] * t);
          sh = min(sh, 7 * h / t); if (sh < .01) { sh = 0; break; } t += clamp(h, .05, .25); if (t > 2.2) break;
        }
        O[k * 2] = clamp(1 - 1.25 * ao, 0, 1); O[k * 2 + 1] = clamp(sh, 0, 1);
      }
      const g = (j, i, c) => O[(min(j, nv - 1 - (nv - 1) % step) * nu + min(i, nu - 1 - (nu - 1) % step)) * 2 + c];
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (j % step || i % step) {
        const j0 = j - j % step, i0 = i - i % step, j1 = j % step ? j0 + step : j0, i1 = i % step ? i0 + step : i0;
        for (let c = 0; c < 2; c++) O[(j * nu + i) * 2 + c] = (g(j0, i0, c) + g(j1, i0, c) + g(j0, i1, c) + g(j1, i1, c)) / 4;
      }
      const I = [];
      for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
        const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1;
        if (ok[a] && ok[b] && ok[c]) I.push(a, b, c);
        if (ok[b] && ok[d] && ok[c]) I.push(b, d, c);
      }
      return { P, N, O, I: new Uint32Array(I) };
    }

    function tubes(paths, r) {
      const P = [], N = [], O = [], I = [], m = 8;
      for (const { pts, closed } of paths) {
        const n = pts.length, base = P.length / 3;
        for (let i = 0; i < n; i++) {
          const a = pts[closed ? (i + n - 1) % n : max(0, i - 1)], b = pts[closed ? (i + 1) % n : min(n - 1, i + 1)];
          let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = len(...t); t = t.map(v => v / l);
          const ref = abs(t[2]) > .8 ? [0, 1, 0] : [0, 0, 1];
          let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]]; const ul = len(...u); u = u.map(v => v / ul);
          const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
          for (let k = 0; k < m; k++) {
            const c = cos(k / m * 2 * PI), s = sin(k / m * 2 * PI), nn = [0, 1, 2].map(q => u[q] * c + v[q] * s);
            N.push(...nn); P.push(pts[i][0] + nn[0] * r, pts[i][1] + nn[1] * r, pts[i][2] + nn[2] * r); O.push(1, 1);
          }
        }
        for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < m; k++) {
          const a = base + i * m + k, b = base + i * m + (k + 1) % m, c = base + (i + 1) % n * m + k, d = base + (i + 1) % n * m + (k + 1) % m;
          I.push(a, b, c, b, d, c);
        }
      }
      return { P: new Float32Array(P), N: new Float32Array(N), O: new Float32Array(O), I: new Uint32Array(I) };
    }

    function build(u, q) {
      const S = makeSDF(u), L = [-.46, .655, .60], C = [0, -.15, -.05], out = {}, D = PI / 180;
      const n = v => Math.round(v * q);
      out.skin = radial(S.skin, C, n(230), n(280), 2.0, -84 * D, 88 * D, 0, S.all, L);
      if (S.hasHair) out.hair = radial(S.hair, [0, -.1, -.15], n(120), n(140), 2.4, (u.fem ? -72 : -45) * D, 89 * D, 0, S.all, L);
      if (S.hasScarf) out.scarf = radial(S.scarf, C, n(170), n(190), 2.2, -80 * D, 89 * D, 0, S.all, L);
      if (u.hat) out.hat = radial(S.hatS, [0, .48, 0], n(200), n(110), 2.3, -25 * D, 89 * D, 0, S.all, L);
      out.cloth = radial(S.clothS, [0, -2.33, -.25], n(190), n(150), 2.0, -25 * D, 89 * D, 0, S.all, L);
      if (u.glasses) {
        const paths = [], X = u.sep + .015, Z = .775;
        for (const s of [-1, 1]) {
          const ring = [];
          for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI, c = cos(a), sn = sin(a), r = pow(pow(abs(c), 3.2) + pow(abs(sn), 3.2), -1 / 3.2); ring.push([s * (X + c * r * .165), sn * r * .128, Z - .16 * max(0, c * r * .165 + .05)]); }
          paths.push({ pts: ring, closed: true });
          paths.push({ pts: [[s * (X + .165), .045, Z - .035], [s * (X + .20), .05, Z - .09], [s * (.70 * u.w), .06, .30], [s * (.715 * u.w), .05, -.06]] });
        }
        paths.push({ pts: [[-X + .163, .04, Z], [-.03, .062, Z + .025], [.03, .062, Z + .025], [X - .163, .04, Z]] });
        out.glass = tubes(paths, .0125);
      }
      return out;
    }
    self.onmessage = e => {
      const m = build(e.data.u, e.data.q), tr = [];
      for (const k in m) for (const b in m[k]) tr.push(m[k][b].buffer);
      self.postMessage({ id: e.data.id, m }, tr);
    };
  }

  const url = URL.createObjectURL(new Blob([`(${meshWorker})()`], { type: 'text/javascript' }));
  let worker = null; const waiting = new Map(); let nextId = 1;
  function buildMesh(u, q) {
    if (!worker) {
      worker = new Worker(url);
      worker.onmessage = e => { const f = waiting.get(e.data.id); waiting.delete(e.data.id); if (f) f(e.data.m); };
    }
    return new Promise(r => { const id = nextId++; waiting.set(id, r); worker.postMessage({ id, u, q }); });
  }

  /* ---------- Shader ---------- */
  const NOISE = `
  uniform sampler2D uN;
  float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    vec2 r=texture2D(uN,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.).yx;return mix(r.x,r.y,f.z);}`;

  const VS = `
  attribute vec3 aP,aN;attribute vec2 aO;
  uniform vec4 uE,uF,uEye;uniform vec2 uCam;uniform float uAsp,uShell,uFem,uSlide;uniform vec3 uOff;
  varying vec3 vQ,vW,vN;varying vec2 vO;
  /* uE: senyum, mulut buka, alis, kedip · uF: yaw, pitch, roll, napas · uEye: jarak, radius */
  void main(){
    vec3 p=aP+uOff,n=aN;vO=aO;vQ=aP;
    float s=sign(p.x),a=abs(p.x);
    if(float(PART)<.5&&p.z>.1){
      float my=-.515+a*a*.02;
      float lowr=smoothstep(my+.004,my-.004,p.y)*smoothstep(-1.25,-.75,p.y)*smoothstep(.62,.16,a);
      p.y-=uE.y*.085*lowr*mix(1.,smoothstep(.20,.10,a),smoothstep(-.60,-.50,p.y));p.z-=uE.y*.02*lowr;
      float c=exp(-(pow((a-.23)*7.,2.)+pow((p.y+.51)*8.,2.)));
      p.y+=uE.x*.055*c;p.x+=s*uE.x*.028*c;p.z-=uE.x*.012*c;
      float ck=exp(-(pow((a-.33)*6.,2.)+pow((p.y+.22)*7.,2.)));p.y+=uE.x*.020*ck;p.z+=uE.x*.018*ck;
      float b=exp(-(pow((a-.16)*6.,2.)+pow((p.y-.20)*10.,2.)));
      p.y+=uE.z*.045*b;p.x-=s*max(-uE.z,0.)*.02*b;
      vec3 e=vec3(a-uEye.x,p.y-.02,p.z-.525);float R=uEye.y;
      float le=length(e);
      if(le<R*1.28&&abs(e.x)<R*1.02&&e.z>0.){
        float q=e.x/(R*.98),al=max(0.,1.-q*q);
        float up=(.048+uFem*.010)*pow(al,.6)+.012*q,lo=-.040*pow(al,.75)+.012*q,cr=.118;
        if(e.y>up-.012&&e.y<cr&&le>R*.99){
          float t=clamp((e.y-up)/(cr-up),0.,1.);
          float y2=mix(mix(up,lo+.004,uE.w),cr,t);
          float r2=max(le,R*1.04+.006);
          float z2=sqrt(max(r2*r2-e.x*e.x-y2*y2,.0001));
          vec3 e2=vec3(e.x,y2,mix(z2,e.z,t*t));
          p=vec3(s*(e2.x+uEye.x),e2.y+.02,mix(p.z,e2.z+.525,smoothstep(0.,.08,uE.w)));
          n=normalize(mix(n,normalize(vec3(s*e2.x,e2.y,e2.z)),uE.w*(1.-t)));
        }
      }
    }
    if(float(PART)>1.5&&float(PART)<2.5||float(PART)<.5){p+=n*uShell;p.y-=uShell*uShell*1.2*(float(PART)>1.?1.:0.);}
    float w=float(PART)>3.5&&float(PART)<4.5?0.:smoothstep(-1.75,-.85,p.y);
    vec3 c=vec3(0.,-.85,-.15);
    float cy=cos(uF.x*w),sy=sin(uF.x*w),cx=cos(uF.y*w),sx=sin(uF.y*w),cz=cos(uF.z*w),sz=sin(uF.z*w);
    mat3 M=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy)*mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx)*mat3(cz,sz,0., -sz,cz,0., 0.,0.,1.);
    p=M*(p-c)+c;n=M*n;
    p.y+=uF.w*.010*(1.-.5*w);
    p.x+=uSlide;vW=p;vN=n;
    vec3 v=vec3(p.x,p.y-uCam.x,8.2-p.z);
    gl_Position=vec4(v.x*uCam.y/uAsp,v.y*uCam.y,(v.z-5.)/6.*2.*v.z-v.z,v.z);
  }`;

  const FS = `
  #extension GL_OES_standard_derivatives : enable
  precision highp float;
  varying vec3 vQ,vW,vN;varying vec2 vO;
  uniform vec4 uE,uEye,uB,uC;uniform vec3 uSkin,uHair,uCloth,uCloth2;uniform vec2 uCam,uGaze;
  uniform float uShellT,uShell,uPhoto,uT,uSweat,uStyle,uFem,uW,uClothT,uBeard,uHat,uUv;
  ${NOISE}
  float hairline(vec3 q){
    float a=abs(q.x);
    float psi=atan(a,q.z+.15);
    float lo=.63+(uStyle>.5&&uStyle<1.5?q.x*.16:0.)+(uStyle>1.5?sin(q.x*21.)*.02:0.);
    float h=mix(lo,lo+.05,smoothstep(.15,.45,psi));
    h=mix(h,.30,smoothstep(.58,.98,psi));
    h=mix(h,-.10,smoothstep(1.04,1.20,psi));
    h=mix(h,.24,smoothstep(1.36,1.46,psi));
    h=mix(h,-.52,smoothstep(1.78,1.98,psi));
    return q.y-h;
  }
  void main(){
    vec3 q=vQ;if(float(PART)>3.5&&float(PART)<4.5) q.y-=.36;vec3 n=normalize(vN),v=normalize(vec3(0.,uCam.x,8.2)-vW);
    if(!gl_FrontFacing&&float(PART)>1.5) n=-n;
    float a=abs(q.x),alpha=1.;
    bool photo=uPhoto>.5;
    vec3 L=photo?normalize(vec3(-.22,.42,1.)):normalize(vec3(-.66,.50,.74));
    vec3 L2=photo?normalize(vec3(.6,.2,.8)):normalize(vec3(.95,.22,-.16));
    vec3 cK=photo?vec3(.80,.79,.78):vec3(.98,.73,.49);
    vec3 cF=photo?vec3(.42):(float(PART)<.5&&uShell>0.?vec3(.05,.08,.12):vec3(.22,.37,.58));
    vec3 cA=photo?vec3(.31,.32,.34):vec3(.046,.058,.078);
    float ao=vO.x,sh=photo?mix(1.,vO.y,.25):vO.y;
    sh=sh*sh*(3.-2.*sh);
    vec3 alb=uCloth;float spec=.05,gl=8.,sss=0.,hairS=0.;vec3 T=vec3(0.,1.,0.);
    vec3 col;

#if PART==0
    { /* kulit */
      if(q.y<-1.30) discard;
      float fem=uFem;alb=uSkin;
      float mott=.5*n3(q*9.)+.3*n3(q*21.)+.2*n3(q*47.);
      alb*=.74+.50*mott;alb=mix(alb,alb*vec3(1.04,.95,.92),smoothstep(.45,.75,n3(q*6.5+4.))*.55);
      float fre=smoothstep(.72,.80,n3(q*vec3(62.,62.,30.)))*smoothstep(.45,.6,n3(q*3.+uC.y*9.));
      alb*=1.-fre*.16;
      vec3 k1=(vec3(a,q.yz)-vec3(.35,-.20,.55))*3.4,k2=(q-vec3(0.,-.24,.84))*6.;
      float red=exp(-dot(k1,k1))*.7+exp(-dot(k2,k2))*.8+smoothstep(.62,.72,a)*.9*step(-.3,q.y);
      alb=mix(alb,alb*vec3(1.10,.80,.76),red*.55);
      vec2 ue=(vec2(a,q.y)-vec2(uEye.x-.015,-.088))*vec2(6.5,14.);
      alb*=mix(vec3(1.),vec3(.62,.55,.58),(.45+.55*uC.y)*exp(-dot(ue,ue)));
      vec2 ul=(vec2(a,q.y)-vec2(uEye.x,.085))*vec2(6.,15.);
      alb*=1.-.18*exp(-dot(ul,ul));
      float wr=sin(q.y*64.+sin(q.x*7.)*1.2+n3(q*6.)*3.)*smoothstep(.30,.42,q.y)*smoothstep(.66,.5,q.y);
      float crow=sin((q.y-.02)*90.+a*26.)*smoothstep(.40,.45,a)*smoothstep(.58,.50,a)*smoothstep(.13,.03,abs(q.y-.02));
      float nas=exp(-pow((a-.165-max(0.,-.24-q.y)*.50)*24.,2.))*smoothstep(-.22,-.30,q.y)*smoothstep(-.56,-.42,q.y)*step(.3,q.z);
      alb*=1.-nas*(.20+.24*uC.y+.16*max(uE.x,0.))-crow*.10*uC.y;
      vec3 lq=q*5.5+uC.y*3.;float l0=n3(lq);n=normalize(n-(vec3(n3(lq+vec3(.5,0,0)),n3(lq+vec3(0,.5,0)),n3(lq+vec3(0,0,.5)))-l0)*.34);
      n=normalize(n+vec3(0.,wr*(.05+.22*uC.y)+wr*.14*max(uE.z,0.)+crow*.10*uC.y,0.));
      float fr0=max(-uE.z,0.);n=normalize(n+vec3(sin(q.x*70.)*.25*fr0*exp(-pow(a*13.,2.))*exp(-pow((q.y-.20)*12.,2.)),0.,0.));
      vec3 pq=q*58.;float e0=n3(pq);
      n=normalize(n+(vec3(n3(pq+vec3(.6,0,0)),n3(pq+vec3(0,.6,0)),n3(pq+vec3(0,0,.6)))-e0)*.24);
      /* bibir */
      float my=-.515+a*a*.02,lx=smoothstep(.252,.10,a),dy=q.y-my;
      float bow=.012*exp(-pow((a-.05)*26.,2.))-.010*exp(-pow(a*30.,2.));
      float ut=(.052+.014*uB.w)*lx+bow,lt=(.078+.020*uB.w)*lx;
      float lip=smoothstep(ut+.006,ut-.008,dy)*smoothstep(-lt-.008,-lt+.010,dy)*step(.45,q.z)*smoothstep(.248,.225,a);
      vec3 lipc=mix(uSkin*vec3(.88,.58,.54),vec3(.45,.13,.14),fem*.42);
      alb=mix(alb,lipc*(.72+.5*n3(vec3(q.x*85.,q.y*10.,1.))),lip*.70);
      float inm=smoothstep(.0085,.002,abs(dy))*smoothstep(.240,.18,a)*step(.5,q.z);
      alb=mix(alb,vec3(.030,.009,.009),inm*.95);
      float deep=step(.5,q.z)*smoothstep(.012,.0,abs(dy))*smoothstep(.17,.13,a);
      /* alis, digambar sebagai helai rambut */
      float bt=(a-.080)/.345;
      float byy=.172+.066*sin(clamp(bt,0.,1.)*2.3)-.014*bt;
      float bw=(.019+.021*uB.z)*(1.-.60*smoothstep(.35,1.,bt))*smoothstep(-.05,.10,bt)*smoothstep(1.05,.84,bt);
      float bh=n3(vec3((a*1.0-q.y*1.25)*135.,(q.y+a*.4)*26.,3.));
      float br=smoothstep(bw+.014,bw-.018,abs(q.y-byy)+(bh-.5)*.022)*step(.3,q.z)*smoothstep(-.06,.06,bt)*smoothstep(1.06,.90,bt);
      /* bulu mata */
      vec3 e=vec3(a,q.yz)-vec3(uEye.x,.02,.525);float ex=e.x/(uEye.y*.98),alm=max(0.,1.-ex*ex);
      float up=(.048+fem*.010)*pow(alm,.6)+.012*ex,lo=-.040*pow(alm,.75)+.012*ex;
      float lash=smoothstep(.013+.007*fem,.002,abs(e.y-up-.004))*step(abs(ex),1.02)*step(.03,e.z);
      float lashL=smoothstep(.010,.001,abs(e.y-lo+.003))*step(abs(ex),.98)*step(.03,e.z);
      alb*=1.-(.60+.16*fem)*lash;alb*=1.-.35*lashL;alb=mix(alb,alb*vec3(1.1,.72,.68),lashL*.5);
      float liner=smoothstep(.05,.0,e.y-up)*smoothstep(-.01,.006,e.y-up)*step(abs(ex),1.)*step(.03,e.z);alb*=1.-.22*liner*(.5+fem);
      /* janggut dan kumis */
      float bm=smoothstep(-.31,-.50,q.y-a*a*.95+.07+(n3(q*17.)-.5)*.09)*smoothstep(-1.10,-.94,q.y+(.35-q.z)*.25)*smoothstep(-.12,.02,q.z);
      float mu=smoothstep(.060,.030,abs(q.y+.412+a*.10))*smoothstep(.27,.19,a)*step(.5,q.z)*(.55+.45*smoothstep(.004,.03,a));
      bm=max(bm*smoothstep(.0,.05,length(vec2(a*.8,q.y+.64))-.02),mu)*(1.-lip);
      if(uShell>.0){ /* lapisan helai janggut dan alis */
        float st=n3(vec3(q.x*96.,q.y*30.+uShellT*3.,q.z*96.));
        float dens=max(uBeard>1.5?bm:0.,br*.62);
        if(st*dens<.30+uShellT*.50) discard;
        alb=uHair*(.32+.8*st);spec=.16;gl=12.;
        alpha=1.-uShellT*.5;
      } else {
        alb=mix(alb,uHair*.55,br*(.50+.45*bh));
        float bn=n3(q*vec3(110.,62.,110.));
        if(uBeard>.5&&uBeard<1.5) alb=mix(alb,mix(alb*vec3(.58,.62,.66),uHair*.6,.55*smoothstep(.4,.7,bn)),bm*.70);
        else if(uBeard>1.5) alb=mix(alb,uHair*(.35+.5*bn),bm*.90);
        else if(fem<.5) alb=mix(alb,alb*vec3(.84,.88,.91),bm*.55);
        sss=1.;
      }
      /* rambut cepak untuk kepala yang dicukur */
      if(fem<.5&&uStyle>2.5&&uHat<.5){float hl=smoothstep(-.02,.06,hairline(q)+(n3(q*40.)-.5)*.05);float bn2=n3(q*vec3(120.));alb=mix(alb,mix(alb*.62,uHair*.6,.5+.3*bn2),hl*.72);}
      float tz=exp(-a*a*11.)*smoothstep(-.35,.45,q.y+.2);
      spec=sss>.5?.62+.70*tz+.9*uSweat:spec;gl=sss>.5?20.+uSweat*40.:gl;
      if(lip>.3&&sss>.5){spec=.75;gl=34.;}
      if(uSweat>.1&&sss>.5){float d=smoothstep(.72,.80,n3(q*vec3(38.,26.,38.)));n=normalize(n+vec3(0.,d*.35*uSweat*smoothstep(.1,.4,q.y),0.));}
    }
#elif PART==1
    { /* bola mata */
      vec3 en=normalize(q);
      float s=vO.x;
      vec3 g=normalize(vec3(uGaze.x*.42,uGaze.y*.34-.02,1.));
      float an=acos(clamp(dot(en,g),-1.,1.));
      float vein=smoothstep(.62,.85,n3(en*vec3(14.,30.,14.)+s*7.));
      vec3 w=mix(vec3(.31,.29,.27),vec3(.52,.25,.20),vein*.18+smoothstep(.45,.98,abs(en.x))*.55);
      vec3 iris=mix(vec3(.085,.042,.020),vec3(.20,.17,.10),step(.82,fract(uB.x*531.)));
      float f=n3(vec3(atan(en.y-g.y,en.x-g.x)*8.,an*9.,2.));
      iris*=.45+1.25*f*smoothstep(.12,.34,an);
      alb=mix(w,iris,smoothstep(.43,.39,an));
      alb*=1.-.70*smoothstep(.06,.0,abs(an-.405));
      alb=mix(alb,vec3(.003),smoothstep(.185,.155,an));
      float q1=q.x/(uEye.y*.98)*s,al=max(0.,1.-q1*q1),up=(.048+uFem*.010)*pow(al,.6)+.012*q1;
      float lid=smoothstep(-.005,.055,up-q.y)*(.55+.45*smoothstep(1.,.55,abs(q1)));
      vec3 rr=reflect(-v,normalize(vN));
      float hl=smoothstep(.962,.985,dot(rr,normalize(vec3(-.40,.55,.95))))+.28*smoothstep(.93,.97,dot(rr,normalize(vec3(.60,.25,1.))));
      vec3 dif=alb*(cK*max(dot(n,L),0.)*.55+cF*max(dot(n,L2),0.)*.7+cA*1.4);
      col=dif*mix(.28,1.,lid)+vec3(.50,.50,.47)*hl*step(.02,up-q.y+.02);
      sss=-1.;
    }
#elif PART==2
    { /* rambut */
      float keep;
      float flow=uFem>.5?0.:1.;
      vec3 hq=uFem>.5?vec3(atan(q.x+.10,q.z+.25)*26.,q.y*2.2-abs(q.x)*1.2,length(q.xz)*9.):vec3(q.x*62.+q.y*8.,q.y*12.,(q.z*15.+q.y*12.));
      if(uFem>.5){float px=q.x+.13;vec3 tp=vec3(q.z*24.,abs(px)*3.,q.y*4.);vec3 sd=vec3(q.z*24.+px*5.,q.y*2.2,px*15.);hq=mix(tp,sd,smoothstep(.95,.35,q.y+a*.2));}
      float s1=n3(hq),s2=n3(hq*vec3(2.7,1.3,2.7)+5.),s3=n3(hq*vec3(6.1,1.7,6.1)+9.);
      float st=s1*.35+s2*.38+s3*.27;
      if(uFem>.5){
        float par=.60-pow(abs(q.x+.13),1.35)*.62;
        float ov=length(vec2(q.x/(.535*uW),(q.y+.18)/.78));
        keep=q.z>.0?max(ov-1.,(q.y-par)*1.2):1.;
        keep+=(s2-.5)*.07;
      } else keep=hairline(q)+(n3(q*vec3(52.,20.,52.))-.5)*.09;
      if(uHat>.5) keep=min(keep,.50-q.y+.02);
      if(keep<uShellT*(uFem>.5?.05:.26)) discard;
      if(uShellT>.0&&st<.30+uShellT*.36) discard;
      alb=uHair*(.25+1.15*st)*(.45+.55*uShellT)*(.6+.4*smoothstep(0.,.10,keep));
      spec=.22;gl=10.;hairS=1.;
      T=uFem>.5?normalize(vec3(q.x*.3,-1.,.2)):normalize(vec3(.25,-.35,.9));
      if(uFem>.5) T=normalize(mix(vec3(q.x*.3,-1.,.2),vec3(clamp((q.x+.13)*2.5,-1.,1.),-.5,.35),smoothstep(.45,.85,q.y)));
      n=normalize(n+(vec3(s2,s3,s1)-.5)*.45);
      alpha=smoothstep(0.,uFem>.5?.03:.10,keep)*(1.-uShellT*.55);
    }
#elif PART==3
    { /* hijab */
      float ov=length(vec2(q.x/(.485*uW),(q.y+.145)/.690))-1.;
      if(q.z>.05&&ov<0.) discard;
      alb=uCloth2;
      float we=sin(q.x*300.)*sin(q.y*300.);
      float fold=sin(q.y*12.+a*8.+sin(q.x*3.6)*1.6+q.z*5.);
      alb*=(.88+.08*we)*(.80+.32*n3(q*4.))*(.92+.08*fold);
      float ed=smoothstep(.0,.035,ov);alb*=mix(.72,1.,ed);
      n=normalize(n+vec3(0.,0.,.0)+(1.-ed)*vec3(-q.x,-(q.y+.17),.3)*.8*step(.05,q.z));
      spec=.05;gl=6.;
    }
#elif PART==4
    { /* baju */
      alb=uCloth;
      float we=sin((q.x+q.y)*170.)*.5+.5;
      if(uClothT<.5){
        alb*=.84+.16*we;
        float rb=smoothstep(-1.66,-1.60,q.y);alb*=1.-rb*(.25+.25*sin(atan(q.x,q.z+.15)*90.));
        float zip=smoothstep(.022,.012,a)*step(0.,q.z);alb=mix(alb,vec3(.20,.19,.17)*(.5+step(.5,fract(q.y*24.))),zip);
        float seam=smoothstep(.006,.002,abs(a-.40-.08*q.y));alb*=1.-.4*seam;
      } else if(uClothT<1.5){
        float rib=sin(q.x*120.)*.5+.5;alb*=.72+.34*rib*(.6+.4*n3(q*50.));
      } else {
        float pl=step(.5,fract(q.x*3.2))*.5+step(.5,fract(q.y*3.2))*.5;alb=mix(alb*.75,alb*1.35+.02,pl*step(.5,fract(uB.x*77.))+.3);
        float pk=smoothstep(.006,.002,abs(a-.055))*step(q.y,-1.55)*step(0.,q.z);alb*=1.-.45*pk;
        float bt=smoothstep(.026,.020,length(vec2(q.x,mod(q.y+.1,.30)-.15)))*step(0.,q.z)*step(q.y,-1.65);alb=mix(alb,vec3(.42,.40,.35),bt);
      }
      alb*=.80+.34*n3(q*5.);
      float cw=n3(vec3(q.x*3.+q.y*2.,q.y*5.-q.x*1.5,1.)),cv=n3(vec3(q.x*3.+q.y*2.+.25,q.y*5.-q.x*1.5,1.));n=normalize(n+vec3((cw-cv)*1.3,(cw-.5)*.35,0.)+(n3(q*70.)-.5)*.16);
      spec=.045;gl=6.;
    }
#elif PART==5
    { /* topi */
      alb=uCloth2*.8;float we=sin(q.y*150.)*sin(atan(q.x,q.z+.14)*92.);alb*=.82+.20*we;alb*=.8+.35*n3(q*8.);spec=.03;gl=5.;
    }
#else
    {alb=vec3(.018);spec=1.3;gl=70.;}
#endif

    if(sss>-.5){
      float nl=dot(n,L);vec3 d1;
      if(sss>.5){
        vec3 wr=vec3(.30,.17,.13);d1=clamp((vec3(nl)+wr)/(1.+wr),0.,1.);
        vec3 s3=mix(vec3(sh),vec3(1.),vec3(.07,.025,.018));
        s3=pow(s3,vec3(.88,1.,1.03));d1*=s3;
      } else d1=vec3(max(nl,0.)*sh);
      vec3 occ=sss>.5?pow(vec3(ao),vec3(.86,1.04,1.10)):vec3(ao);
      vec3 li=cK*d1+cF*max(dot(n,L2)*.82+.18,0.)*(.35+.65*occ)+cA*(.62+.38*n.y)*occ*1.5;
      li+=vec3(.20,.125,.08)*max(-n.y,0.)*occ*(photo?.3:.7);
      col=alb*li;
      vec3 H=normalize(L+v);float nv=max(dot(n,v),0.),fr=pow(1.-nv,5.);
      if(hairS>.5){
        float th=dot(T,H),sp=pow(max(1.-th*th,0.),26.),sp2=pow(max(1.-th*th,0.),7.);
        col+=cK*sh*(sp*.040+sp2*.45*alb)*ao*clamp(nl*.8+.35,0.,1.)+cF*.10*ao*pow(1.-nv,2.)*(.3+alb);
      } else {
        float nh=max(dot(n,H),0.);
        col+=cK*sh*spec*(pow(nh,gl)*.13+pow(nh,gl*3.5)*.07)*(.35+2.5*fr+.3);
        vec3 H2=normalize(L2+v);col+=cF*ao*spec*.20*pow(max(dot(n,H2),0.),gl*.8);
        col+=(.022+.5*fr)*cA*ao*(sss>.5?1.1:.5)+cF*fr*.35*ao;
      }
    }
    if(!photo) col*=.90;
    col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
    col=pow(clamp(col,0.,1.),vec3(1./2.2));
    col=mix(col,col*col*(3.-2.*col),.38);col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,photo?.72:.86)*vec3(.985,1.,.985);
    col+=(h31(vec3(gl_FragCoord.xy,fract(uT)*61.))-.5)*.022;
    gl_FragColor=vec4(col,alpha);
  }`;

  const BG_VS = 'attribute vec3 aP;varying vec2 vU;void main(){vU=aP.xy;gl_Position=vec4(aP.xy,.9999,1.);}';
  const BG_FS = `precision highp float;varying vec2 vU;uniform float uPhoto,uAsp,uT,uDusk,uRain;${NOISE}
  float box(vec2 p,vec2 c,vec2 s,float b){vec2 d=abs(p-c)-s;return smoothstep(b,-b,max(d.x,d.y));}
  void main(){vec2 u=vec2(vU.x*uAsp,vU.y);vec3 c;
    if(uPhoto>.5){c=vec3(.69,.73,.75)*(1.02-.10*length(u-vec2(-.15,.3)));}
    else{
      /* ruang antre di belakang pelintas, sengaja di luar fokus */
      c=mix(vec3(.040,.046,.044),vec3(.115,.130,.120),smoothstep(-1.1,1.,u.y));
      vec3 day=mix(vec3(.50,.60,.62),vec3(.52,.27,.12),smoothstep(.35,.8,uDusk));day=mix(day,vec3(.035,.045,.075),smoothstep(.8,1.,uDusk));
      float win=box(u,vec2(.62,.42),vec2(.26,.30),.07)*(1.-.75*box(u,vec2(.62,.42),vec2(.012,.4),.035));
      c=mix(c,day*(.62+.3*n3(vec3(u*3.,uT*.05))),win);
      c+=vec3(.95,.92,.78)*box(u,vec2(-.55,.84),vec2(.24,.022),.055)*.95;
      c+=vec3(.95,.92,.78)*exp(-length((u-vec2(-.55,.84))*vec2(1.2,2.2))*2.6)*.16;
      c+=vec3(.06,.22,.12)*box(u,vec2(-.20,.52),vec2(.10,.035),.04);
      c*=1.-.5*box(u,vec2(-.70,-.35),vec2(.13,.42),.11);
      c*=1.-.35*box(u,vec2(.45,-.55),vec2(.10,.36),.10);
      c=mix(c,vec3(.045,.060,.056),smoothstep(-.18,-.30,u.y)*.5);
    }
    c*=1.-(uPhoto>.5?0.:.22)*dot(u,u)*.6;
    c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));
    c+=(h31(vec3(gl_FragCoord.xy,fract(uT)*61.))-.5)*.03;
    gl_FragColor=vec4(c,1.);}`;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, preserveDrawingBuffer: true });
  let mains = [], bg, quad, eyeMesh, ready = false;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o);
      p.shaders = (p.shaders || []).concat(o);
    }
    ['aP', 'aN', 'aO'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    return { p, loc: {} };
  }
  function check(o) {
    if (gl.getProgramParameter(o.p, gl.LINK_STATUS)) return true;
    console.error(o.p.shaders.map(s => gl.getShaderInfoLog(s)).join('\n'), gl.getProgramInfoLog(o.p));
    return false;
  }
  function set(o, k, v) {
    const l = k in o.loc ? o.loc[k] : (o.loc[k] = gl.getUniformLocation(o.p, k));
    if (l === null) return;
/* nilai yang sama tidak dikirim ulang ke GPU */
    const c = (o.last ??= {})[k];
    if (typeof v === 'number') { if (c === v) return; o.last[k] = v; if (k === 'uN') gl.uniform1i(l, 0); else gl.uniform1f(l, v); return; }
    if (c && c.length === v.length) { let i = v.length; while (i-- && c[i] === v[i]); if (i < 0) return; }
    o.last[k] = [...v]; gl['uniform' + v.length + 'fv'](l, v);
  }
  function upload(m) {
    const b = {};
    for (const k of ['P', 'N', 'O']) { b[k] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b[k]); gl.bufferData(gl.ARRAY_BUFFER, m[k], gl.STATIC_DRAW); }
    b.I = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.I); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.I, gl.STATIC_DRAW);
    b.n = m.I.length;
    return b;
  }
  function bind(b) {
    [['P', 3], ['N', 3], ['O', 2]].forEach(([k, n], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, b[k]); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.I);
  }

  function noiseTexture() {
    const d = new Uint8Array(65536 * 4), v = new Uint8Array(65536);
    let a = 12345; for (let i = 0; i < 65536; i++) { a = (a * 1664525 + 1013904223) >>> 0; v[i] = a >>> 24; }
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; d[i] = v[y * 256 + x]; d[i + 1] = v[((y - 17) & 255) * 256 + ((x - 37) & 255)]; d[i + 3] = 255; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  async function init() {
    if (!gl || !gl.getExtension('OES_element_index_uint') || !gl.getExtension('OES_standard_derivatives')) return false;
    const par = gl.getExtension('KHR_parallel_shader_compile');
    mains = [0, 1, 2, 3, 4, 5, 6].map(i => program(`#define PART ${i}\n` + VS, FS.replace('precision', `#define PART ${i}\nprecision`)));
    bg = program(BG_VS, BG_FS);
    for (const o of [...mains, bg]) while (par && !gl.getProgramParameter(o.p, par.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 30));
    if (![...mains, bg].every(check)) return false;
    noiseTexture();
    quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);
    /* setengah bola untuk mata */
    const P = [], I = [], n = 40;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const a = (i / n - .5) * Math.PI, b = (j / n - .5) * Math.PI;
      P.push(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
      if (i < n && j < n) { const k = j * (n + 1) + i; I.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
    }
    eyeMesh = { P, I: new Uint32Array(I) };
    return (ready = true);
  }

  /* ---------- Data orang ---------- */
  const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const SKIN = ['#b48b70', '#a17757', '#84604a', '#5b4335'];
  const HAIR = ['#1d1815', '#33221a', '#3f2d20', '#8a847d'];
  const CLOTH = ['#39434f', '#5a3a39', '#414a40', '#6a5c49', '#4b464f', '#4e504d'];
  const SCARF = ['#98a0a5', '#7c5b58', '#6a776c', '#a89a82', '#736b78', '#4f565f'];
  const rnd = (s, i) => { const x = Math.sin(s * 127.1 + i * 311.7) * 43758.5453; return x - Math.floor(x); };

  function shape(p) {
    const r = i => rnd(p.seed, i), fem = p.sex === 'P' ? 1 : 0;
    return {
      fem, w: (fem ? .94 : 1) + r(1) * .10, jaw: (fem ? .80 : .98) + r(2) * .24, nl: r(3) * 1.8 - .7, nw: (fem ? .90 : 1.02) + r(4) * .32,
      sep: .248 + r(5) * .026, es: .90 + r(6) * .08 + fem * .04, brow: (fem ? .1 : .55) + r(7) * .7, lip: (fem ? .7 : .2) + r(8) * .7,
      fat: r(10) * 1.3 - .3, age: p.hc === 3 ? 1 : r(9) * .5, style: p.h, hat: fem ? 0 : (p.hat || 0), glasses: p.g ? 1 : 0, cloth: Math.floor(r(11) * 3)
    };
  }
  const QUALITY = Math.min(screen.width, screen.height) < 600 ? .7 : .8;
  const cache = new Map();

  /* Mengembalikan pelintas siap gambar. Hasil disimpan karena wajah yang sama dipakai di loket, paspor, dan daftar buronan. */
  function load(p) {
    const u = shape(p), k = JSON.stringify(u);
    const own = job => job.then(m => ({ ...m, p, seedB: rnd(p.seed, 12), mesh: m }));
    if (cache.has(k)) { const j = cache.get(k); cache.delete(k); cache.set(k, j); return own(j); }
    const job = buildMesh(u, QUALITY).then(m => {
      const o = { u, parts: {} };
      for (const name in m) o.parts[name] = upload(m[name]);
      /* segitiga alis dan janggut saja, supaya lapisan helai tidak menggambar seluruh kepala */
      const { P, I } = m.skin, pick = f => { const r = []; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3; if (P[a + 2] > -.2 && f(P[a + 1])) r.push(I[i], I[i + 1], I[i + 2]); } return new Uint32Array(r); };
      const sub = I2 => { const b = { ...o.parts.skin, I: gl.createBuffer(), n: I2.length }; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.I); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I2, gl.STATIC_DRAW); return b; };
      o.brow = sub(pick(y => y > .08 && y < .34)); o.beard = sub(pick(y => y < .12 && y > -1.15));
      const R = .144 * u.es, n = eyeMesh.P.length / 3;
      o.eyes = [-1, 1].map(s => {
        const O = new Float32Array(n * 2); for (let i = 0; i < n; i++) { O[i * 2] = s; O[i * 2 + 1] = 1; }
        return upload({ P: new Float32Array(eyeMesh.P).map(v => v * R), N: new Float32Array(eyeMesh.P), O, I: eyeMesh.I });
      });
      return o;
    });
    cache.set(k, job);
    if (cache.size > 14) { const old = cache.keys().next().value; cache.get(old).then(free); cache.delete(old); }
    return own(job);
  }
  function free(o) {
    o.dead = true;
    for (const b of [...Object.values(o.parts), ...o.eyes, { I: o.brow.I }, { I: o.beard.I }]) for (const k of ['P', 'N', 'O', 'I']) gl.deleteBuffer(b[k]);
  }

  const REST = { smile: 0, open: 0, brow: 0, blink: 0, yaw: 0, pitch: 0, roll: 0, breath: 0, gx: 0, gy: 0, sweat: 0, dusk: 0 };
  let clip = null;
  function render(o, w, h, pose, target, t = 0, photo = false) {
    if (!ready || gl.isContextLost() || (o && o.mesh.dead)) return;
    const e = { ...REST, ...pose };
    gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(...(clip || [0, 0, w, h]));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    if (photo) {
      gl.useProgram(bg.p); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      set(bg, 'uN', 0); set(bg, 'uPhoto', photo ? 1 : 0); set(bg, 'uAsp', w / h); set(bg, 'uT', t); set(bg, 'uDusk', e.dusk);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (o) {
      const u = o.u, p = o.p, val = {}, S = (k, v) => { val[k] = v; };
      gl.enable(gl.DEPTH_TEST);
      S('uAsp', w / h); S('uCam', photo ? [-.16, 5.5] : [e.camY ?? -.42, e.zoom ?? 4.75]);
      S('uE', [e.smile + .22, e.open, e.brow, e.blink]); S('uF', [e.yaw, e.pitch, e.roll, e.breath]);
      S('uEye', [u.sep, .144 * u.es, 0, 0]); S('uB', [rnd(p.seed, 12), 0, u.brow, u.lip]); S('uC', [0, u.age, 0, 0]);
      S('uSkin', lin(SKIN[p.s])); S('uHair', lin(HAIR[p.hc])); S('uCloth', lin(CLOTH[p.oc])); S('uCloth2', lin(SCARF[p.oc]));
      S('uPhoto', photo ? 1 : 0); S('uT', t); S('uSweat', e.sweat); S('uStyle', u.style); S('uFem', u.fem); S('uW', u.w);
      S('uClothT', u.cloth); S('uBeard', u.fem ? 0 : p.b); S('uHat', u.hat); S('uGaze', [e.gx, e.gy]); S('uSlide', e.slide || 0); S('uShell', 0); S('uShellT', 0);
      const part = (b, id) => { const m = mains[id]; gl.useProgram(m.p); set(m, 'uN', 0); for (const k in val) set(m, k, val[k]); bind(b); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_INT, 0); };
      part(o.parts.cloth, 4); part(o.parts.skin, 0);
      /* mata mengikuti rotasi kepala: posisi digeser lewat atribut, jadi pakai program yang sama */
      o.eyes.forEach((b, i) => { S('uOff', [(i ? 1 : -1) * u.sep, .02, .525]); part(b, 1); });
      S('uOff', [0, 0, 0]);
      if (o.parts.scarf) part(o.parts.scarf, 3);
      if (o.parts.hat) part(o.parts.hat, 5);
      if (o.parts.glass) part(o.parts.glass, 6);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const thick = !u.fem && p.b === 2, nb = thick ? 9 : 4;
      for (let i = 1; i <= nb; i++) { S('uShellT', i / nb); S('uShell', i / nb * (thick ? .055 : .018)); if (i <= 4) part(o.brow, 0); if (thick) part(o.beard, 0); }
      if (o.parts.hair) {
        const ln = u.fem ? .035 : [.022, .040, .058][u.style], n = 12;
        for (let i = 0; i <= n; i++) { S('uShellT', i / n); S('uShell', i / n * ln); part(o.parts.hair, 2); }
      }
      gl.disable(gl.BLEND);
    }
    if (!target) return;
    if (target.width !== w || target.height !== h) { target.width = w; target.height = h; }
    target.getContext('2d').drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
  }

  /* Satu potret diam: digambar lebih besar lalu dikecilkan (tepi halus), diberi pendar lembut seperti lensa. */
  function still(o, size, pose, box, base) {
    const big = Math.min(1024, Math.round(size * 1.5)), cv = document.createElement('canvas'), k = Math.round(size / 9);
    cv.width = cv.height = size;
    /* box: hanya sebagian bidang yang digambar, misalnya mata saja */
    clip = box ? [box[0] * big, (1 - box[1] - box[3]) * big, box[2] * big, box[3] * big].map(Math.round) : null;
    render(o, big, big, pose, null, rnd(o.p.seed, 20) * 9); clip = null;
    const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(canvas, 0, canvas.height - big, big, big, 0, 0, size, size);
    let soft = base && base.soft;
    if (!soft) { soft = document.createElement('canvas'); soft.width = soft.height = k; const s2 = soft.getContext('2d'); s2.imageSmoothingQuality = 'high'; s2.drawImage(cv, 0, 0, k, k); cv.soft = soft; }
    c.globalCompositeOperation = 'source-atop'; c.globalAlpha = .16; c.drawImage(soft, 0, 0, size, size);
    return cv;
  }

  window.People = { init, still, load, render, get ready() { return ready; }, gl, program, check, set, upload, bind, canvas };
})();
