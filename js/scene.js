/* Kamera CCTV lintasan perbatasan dan tekstur bahan (kayu, baja, kertas, kulit).
   Memakai konteks WebGL yang sama dengan people.js. */
(() => {
  'use strict';
  const { gl, program, check, set, canvas } = window.People;
  const NOISE = `uniform sampler2D uN;
  float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 r=texture2D(uN,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.).yx;return mix(r.x,r.y,f.z);}
  float fb(vec3 p){return .5*n3(p)+.25*n3(p*2.03+3.1)+.125*n3(p*4.1+7.)+.0625*n3(p*8.3+1.);}`;

  const VS = `attribute vec3 aP,aN;uniform mat4 uVP;uniform vec3 uPos,uScl;uniform vec4 uRot;varying vec3 vW,vN,vL;
  void main(){vec3 p=aP*uScl;vL=p;vec3 n=normalize(aN/uScl);
    p.y+=uRot.z;float c=cos(uRot.y),s=sin(uRot.y);p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z);n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);
    c=cos(uRot.x);s=sin(uRot.x);p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z);n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z);
    vW=p+uPos;vN=n;gl_Position=uVP*vec4(vW,1.);}`;
  const FS = `precision highp float;varying vec3 vW,vN,vL;uniform vec3 uCol,uCam;uniform float uMat,uT,uDusk,uRain,uAlarm;uniform vec2 uRes;${NOISE}
  void main(){
    vec3 n=normalize(vN),c=uCol;float em=0.;
    if(uMat>.5&&uMat<1.5){ /* aspal */
      float g=fb(vW*vec3(1.1,1.,1.1)),f=n3(vW*38.);
      c*=.62+.55*g+.25*f;
      float lane=smoothstep(.05,.035,abs(vW.z-1.75))*step(.45,fract(vW.x*.42));
      float stop=smoothstep(.09,.07,abs(vW.x-2.35))*step(abs(vW.z),1.6);
      c=mix(c,vec3(.55),max(lane,stop)*(.45+.4*g));
      float crack=smoothstep(.02,.0,abs(fb(vW*1.7+5.)-.47));c*=1.-.35*crack;
      float wet=smoothstep(.50,.60,fb(vW*.8+9.))*(.25+uRain);c=mix(c,vec3(.16,.18,.20)+.25*(1.-uDusk),clamp(wet,0.,.75));
      for(int i=0;i<1;i++){} }
    if(uMat>1.5&&uMat<2.5){ /* pagar kawat */
      vec2 q=vec2(vW.x+vW.y,vW.x-vW.y)*5.2;q=abs(fract(q)-.5);if(min(q.x,q.y)>.055&&vW.y<2.35) discard;c*=1.; }
    if(uMat>2.5&&uMat<3.5){ c*=.75+.35*step(.5,fract((vL.z+vL.y)*1.55)); c=mix(vec3(.70,.10,.08),vec3(.80),step(.5,fract(vL.z*1.6))); }
    if(uMat>3.5&&uMat<4.5) em=1.;
    if(uMat>4.5&&uMat<5.5) c*=.72+.45*fb(vW*2.6)-.10*step(.93,fract(vW.y*3.1));
    vec3 day=mix(vec3(.74,.80,.84),vec3(.80,.50,.30),smoothstep(.3,.75,uDusk));day=mix(day,vec3(.07,.09,.14),smoothstep(.72,1.,uDusk));
    vec3 L=normalize(vec3(-.5,.8,.35));
    vec3 li=day*(.42+.34*n.y+.42*max(dot(n,L),0.)*(1.-uRain*.7));
    float nite=smoothstep(.45,.95,uDusk)*.8+.22;
    vec3 lp=vec3(1.2,4.6,1.2),d=lp-vW;float r2=dot(d,d);li+=vec3(1.,.82,.55)*nite*max(dot(n,normalize(d)),0.)*11./(r2+2.);
    lp=vec3(-5.5,4.6,-2.);d=lp-vW;r2=dot(d,d);li+=vec3(.9,.95,1.)*nite*max(dot(n,normalize(d)),0.)*11./(r2+2.);
    li+=vec3(1.1,.05,.03)*uAlarm*step(.5,fract(uT*1.8))*max(.2,1.-length(vW-vec3(0.,2.6,-.6))*.16);
    vec3 col=mix(c*li,c,em);
    float dist=length(uCam-vW),fog=1.-exp(-max(dist-8.,0.)*(.045+.05*uRain));
    col=mix(col,day*.62+.02,clamp(fog,0.,.94)*(1.-em*.6));
    /* karakter kamera: warna pudar, derau, garis pindai */
    float lum=dot(col,vec3(.3,.6,.1));col=mix(vec3(lum),col,.42)*vec3(.94,1.03,.98);
    vec2 uv=gl_FragCoord.xy/uRes;
    col=col/(col+.55)*1.42;col=pow(clamp(col,0.,1.),vec3(.62));
    col*=.96+.04*sin(gl_FragCoord.y*3.14159);
    col+=(h31(vec3(gl_FragCoord.xy,fract(uT*.37)*97.))-.5)*.075;
    float band=smoothstep(.07,.0,abs(fract(uv.y+uT*.07)-.5)-.0);col+=band*.022;
    if(uRain>.1){float st=n3(vec3(gl_FragCoord.x*.55+gl_FragCoord.y*.08,gl_FragCoord.y*.045+uT*19.,uT*3.));col+=smoothstep(.80,.95,st)*.10*uRain;}
    vec2 q=uv-.5;col*=1.-dot(q,q)*.95;
    gl_FragColor=vec4(col,1.);}`;

  let prog, box, ball, limb, ready = false, uVP;
  function mesh(P, N, I) {
    const b = { P: gl.createBuffer(), N: gl.createBuffer(), I: gl.createBuffer(), n: I.length };
    gl.bindBuffer(gl.ARRAY_BUFFER, b.P); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.N); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(N), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.I); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    return b;
  }
  async function init() {
    prog = program(VS, FS);
    const par = gl.getExtension('KHR_parallel_shader_compile');
    while (par && !gl.getProgramParameter(prog.p, par.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 30));
    if (!check(prog)) return false;
    const P = [], N = [], I = [];
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const b = P.length / 3, n = [0, 0, 0]; n[a] = s;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = s; p[(a + 1) % 3] = u; p[(a + 2) % 3] = v; P.push(...p); N.push(...n); }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    box = mesh(P, N, I);
    const Q = [], J = [], m = 12, k = 8;
    for (let j = 0; j <= k; j++) for (let i = 0; i <= m; i++) {
      const t = j / k * Math.PI, f = i / m * 2 * Math.PI; Q.push(Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f));
      if (i < m && j < k) { const a = j * (m + 1) + i; J.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
    }
    ball = mesh(Q, Q, J);
    /* silinder berujung bulat, sedikit mengecil ke bawah: kaki, lengan, dan jas */
    const LP = [], LN = [];
    for (let i = 0; i < Q.length; i += 3) { const y = Math.sign(Q[i + 1]) * Math.pow(Math.abs(Q[i + 1]), .55), r = Math.hypot(Q[i], Q[i + 2]), k = r > 1e-4 ? Math.pow(r, .28) / r * (.90 + .10 * y) : 0; LP.push(Q[i] * k, y, Q[i + 2] * k); LN.push(Q[i], Q[i + 1] * Math.abs(Q[i + 1]), Q[i + 2]); }
    limb = mesh(LP, LN, J); uVP = gl.getUniformLocation(prog.p, 'uVP');
    return (ready = true);
  }

  const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function viewProj(eye, at, fov, asp) {
    const z = norm(sub(eye, at)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(fov / 2), n = .5, r = 90;
    const V = [[...x, -dot(x, eye)], [...y, -dot(y, eye)], [...z, -dot(z, eye)]];
    const A = (r + n) / (n - r), B = 2 * r * n / (n - r), M = [V[0].map(v => v * f / asp), V[1].map(v => v * f), V[2].map((v, i) => v * A + (i === 3 ? B : 0)), V[2].map(v => -v)];
    const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = M[i][j];
    return o;
  }

  /* s: { t, dusk, rain, gate (0-1), alarm, people: [{x,z,dir,step,coat,skin,bag,h,guard}] } */
  function cctv(target, w, h, s) {
    if (!ready || gl.isContextLost()) return;
    const eye = [3.9 + Math.sin(s.t * .05) * .05, 4.7, 8.6], at = [-.9, .55, -.5];
    gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    const k = Math.min(1, Math.max(0, (s.dusk - .3) / .45)), q = Math.min(1, Math.max(0, (s.dusk - .72) / .28));
    const sky = [0, 1, 2].map(i => { const a = [.66, .69, .70][i] * (1 - k) + [.64, .56, .48][i] * k; return a * (1 - q) + [.17, .20, .24][i] * q; });
    gl.clearColor(...sky, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog.p); gl.disableVertexAttribArray(2);
    const U = (k, v) => set(prog, k, v), vp = viewProj(eye, at, .74, w / h);
    gl.uniformMatrix4fv(uVP, false, vp);
    U('uN', 0); U('uCam', eye); U('uT', s.t); U('uDusk', s.dusk); U('uRain', s.rain); U('uAlarm', s.alarm ? 1 : 0); U('uRes', [w, h]);
    let cur = null;
    const D = (b, pos, scl, col, mat = 0, ry = 0, rx = 0, piv = 0) => {
      if (cur !== b) { cur = b; gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.bindBuffer(gl.ARRAY_BUFFER, b.P); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b.N); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.I); }
      U('uPos', pos); U('uScl', scl); U('uCol', col); U('uMat', mat); U('uRot', [ry, rx, piv, 0]);
      gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0);
    };
    D(box, [0, -.1, 0], [60, .1, 40], [.22, .225, .22], 1);
    D(box, [0, .07, -1.9], [5.5, .08, 1.35], [.36, .37, .36], 5);
    /* gedung loket */
    D(box, [-.2, 1.35, -2.1], [1.7, 1.3, 1.0], [.42, .47, .44], 5); D(box, [-.2, 2.72, -1.9], [1.95, .09, 1.35], [.20, .22, .22]);
    D(box, [-.35, 1.55, -1.09], [.62, .42, .02], [1.0, .86, .56], 4); D(box, [1.02, 1.1, -1.09], [.30, .85, .02], [.12, .14, .14]);
    D(box, [-.2, 2.42, -1.06], [1.3, .15, .03], [.10, .24, .20]);
    D(box, [-.2, 2.90, -.9], [.12, .09, .12], s.alarm && (s.t * 1.8 % 1 > .5) ? [1.6, .15, .1] : [.30, .06, .05], s.alarm ? 4 : 0);
    /* rumah jaga kedua & pagar */
    D(box, [9.5, 1.5, -7], [2.2, 1.5, 1.6], [.38, .41, .39], 5); D(box, [-12, 1.3, -8], [3.4, 1.3, 1.6], [.36, .36, .34], 5);
    for (let i = -9; i < 10; i++) { D(box, [i * 2, 1.25, -4.6], [.035, 1.25, .035], [.30, .31, .31]); D(box, [i * 2, 2.62, -4.5], [.025, .2, .025], [.30, .31, .31], 0, 0, .6); }
    D(box, [0, 1.2, -4.6], [20, 1.2, .004], [.44, .46, .46], 2);
    for (const y of [2.5, 2.63, 2.76]) D(box, [0, y, -4.6 + (y - 2.5) * .7], [20, .008, .008], [.5, .5, .5]);
    /* menara dan lampu sorot */
    for (const [x, z] of [[1.2, -3.6], [-5.5, -3.6]]) { D(box, [x, 2.4, z], [.05, 2.4, .05], [.24, .25, .25]); D(box, [x, 4.8, z + .45], [.22, .05, .5], [.24, .25, .25]); D(box, [x, 4.72, z + .75], [.19, .04, .16], [1.5, 1.4, 1.15], 4); }
    D(box, [14, 3, -11], [.9, 3, .9], [.28, .30, .29], 5); D(box, [14, 6.6, -11], [1.3, .7, 1.3], [.24, .26, .25], 5);
    /* pembatas antrean */
    for (let i = 0; i < 7; i++) D(box, [-1.4 - i * 1.5, .5, .75], [.03, .5, .03], [.50, .50, .48]);
    D(box, [-5.9, .95, .75], [4.6, .035, .02], [.48, .12, .10]); D(box, [-5.9, .55, .75], [4.6, .02, .015], [.45, .45, .44]);
    /* palang */
    D(box, [2.6, .55, -1.0], [.16, .55, .16], [.72, .55, .12]);
    D(box, [2.6, 1.02, -1.0], [.045, .055, 1.75], [.7, .7, .7], 3, 0, -s.gate * 1.25, 0);
    D(ball, [2.6, 1.22, -1.0], [.07, .07, .07], s.gate > .5 ? [.2, 1.3, .4] : [1.5, .18, .12], 4);
    /* bus tua menunggu di seberang */
    D(box, [8.6, 1.25, -2.2], [2.5, .95, .85], [.46, .50, .48], 5); D(box, [8.6, 1.62, -1.33], [2.2, .30, .02], [.10, .12, .13]); for (const x of [7.1, 10.1]) D(ball, [x, .38, -1.4], [.38, .38, .16], [.05, .05, .05]);
    for (const p of s.people) person(D, p);
    if (target.width !== w || target.height !== h) { target.width = w; target.height = h; }
    target.getContext('2d').drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
  }

  function person(D, p) {
    const H = p.h || 1, x = p.x, z = p.z, sw = p.step === undefined ? 0 : Math.sin(p.step) * (p.run ? .95 : .48), ry = p.dir || 0, c = p.coat, run = p.run ? .28 : 0;
    const at = (dx, y, dz) => [x + Math.cos(ry) * dx + Math.sin(ry) * dz, y * H, z - Math.sin(ry) * dx + Math.cos(ry) * dz];
    const bob = Math.abs(Math.cos(p.step || 0)) * (sw ? .03 : 0);
    D(ball, [x + .1, .012, z + .06], [.34, .006, .30], [.07, .075, .075]);
    const dark = c.map(v => v * .82), pants = p.guard ? [.09, .13, .11] : [.10, .105, .12];
    for (const s of [-1, 1]) {
      D(limb, at(s * .095, .84, 0), [.088, .42, .100], pants, 0, ry, s * sw, -.40);
      D(box, at(s * .095, .05, .05 + s * sw * .0), [.050, .045, .13], [.05, .05, .05], 0, ry, s * sw, 0);
      D(limb, at(s * .255, 1.44 + bob, run * .5), [.060, .33, .070], dark, 0, ry, -s * sw * .8 - run, -.29);
      D(ball, at(s * .262, .80 + bob, .03 - s * sw * .25), [.042, .065, .05], p.skin, 0, ry);
    }
    D(limb, at(0, 1.13 + bob, run * .3), [.215, .38, .135], c, 0, ry, run); D(limb, at(0, 1.40 + bob, run * .5), [.285, .13, .125], c, 0, ry, run);
    D(limb, at(0, 1.55 + bob, run * .7), [.052, .07, .055], p.skin, 0, ry);
    D(ball, at(0, 1.67 + bob, run * .8 + .01), [.085, .122, .105], p.skin, 0, ry); D(ball, at(0, 1.705 + bob, run * .8 - .014), [.096, .108, .112], p.hair || [.05, .045, .04], 0, ry);
    if (p.guard) { D(limb, at(0, 1.775 + bob, .0), [.115, .035, .125], [.08, .13, .10], 0, ry); D(box, at(0, 1.755 + bob, .12), [.07, .008, .05], [.04, .05, .045], 0, ry); D(box, at(0, .98 + bob, 0), [.205, .025, .135], [.05, .045, .04], 0, ry); }
    if (p.bag) D(box, at(.36, .34, .02), [.09, .24, .17], [.17, .12, .08], 0, ry);
  }

  window.Scene = { init, cctv, get ready() { return ready; } };
})();
