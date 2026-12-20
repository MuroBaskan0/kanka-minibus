'use strict';
// ---------------------------------------------------------------------------
// Görüntü: HDR çizim + ışık taşması (bloom) + renk ayarı, gökyüzü ve günün saati
// ---------------------------------------------------------------------------
const GFX = {
  init(r) {
    this.r = r; r.toneMapping = THREE.NoToneMapping; this.hi = true; this.exposure = 1; this.ty = THREE.HalfFloatType; if (PHONE) { const gl = r.getContext(); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('EXT_color_buffer_float'); }
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc.add(this.quad);
    const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const mk = (u, fs) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 vUv;' + fs, depthTest: false, depthWrite: false, toneMapped: false });
    // parlak kısımları ayıkla + küçült
    this.mDown = mk({ t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } }, `uniform sampler2D t;uniform vec2 px;uniform float th;
      vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(12.));}
      void main(){vec3 c=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.25;float l=max(c.r,max(c.g,c.b));if(th>0.)c*=max(l-th,0.)/max(l,1e-4);gl_FragColor=vec4(c,1.);}`);
    this.mBlur = mk({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t;uniform vec2 d;
      void main(){vec3 c=texture2D(t,vUv).rgb*.227;c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316;c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`);
    this.mOut = mk({ t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, ex: { value: 1 }, bl: { value: 0.5 }, tm: { value: 0 }, night: { value: 0 }, sun: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, px: { value: new THREE.Vector2() } }, `uniform sampler2D t,b0,b1,b2;uniform float ex,bl,tm,night;uniform vec3 sun,sunC;uniform vec2 px;
      vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
      vec3 aces(vec3 c){mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);mat3 O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=I*(c/.6);c=rrt(c);return clamp(O*c,0.,1.);}
      void main(){
        vec3 c=texture2D(t,vUv).rgb;
        // hafif keskinleştirme
        vec3 a4=(min(texture2D(t,vUv+vec2(px.x,0.)).rgb,vec3(4.))+min(texture2D(t,vUv-vec2(px.x,0.)).rgb,vec3(4.))+min(texture2D(t,vUv+vec2(0.,px.y)).rgb,vec3(4.))+min(texture2D(t,vUv-vec2(0.,px.y)).rgb,vec3(4.)))*.25;
        c=max(c+clamp(c-a4,-.25,.25)*.35,0.);
        // güneş ışınları: parlak gökyüzünden ekrana doğru saçılır, binalar keser
        if(sun.z>.001){vec2 d=(sun.xy-vUv)/18.,p=vUv;float w=1.;vec3 g=vec3(0.);for(int i=0;i<18;i++){p+=d;g+=min(texture2D(b1,p).rgb,vec3(1.5))*w;w*=.93;}c+=g*sunC*sun.z*.05;}
        c+=(texture2D(b0,vUv).rgb*.5+texture2D(b1,vUv).rgb*.35+texture2D(b2,vUv).rgb*.3)*bl;
        c=aces(c*ex);
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,1.16-night*.12);
        c=mix(c,c*c*(3.-2.*c),.24);
        c*=mix(vec3(.97,.99,1.04),vec3(1.03,1.,.96),smoothstep(0.,.7,l));
        vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;
        c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
        gl_FragColor=vec4(c,1.);}`);
  },
  size() {
    const r = this.r, v = r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, v.x), h = Math.max(2, v.y), key = w + 'x' + h + this.hi;
    if (key === this.key) return; this.key = key;
    for (const q of this.all || []) q.dispose();
    const o = { type: this.ty, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    const M = r.capabilities.isWebGL2 ? new THREE.WebGLMultisampleRenderTarget(w, h, Object.assign({ stencilBuffer: true }, o)) : new THREE.WebGLRenderTarget(w, h, o);
    if (M.isWebGLMultisampleRenderTarget) M.samples = this.hi ? 4 : 2;
    // bazı telefonlar yüksek hassasiyetli resme çizemez: normal resme düş
    if (PHONE && this.ty === THREE.HalfFloatType) { const gl = r.getContext(); r.setRenderTarget(M); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; r.setRenderTarget(null); if (!ok) { M.dispose(); this.all = []; this.ty = THREE.UnsignedByteType; this.key = ''; return this.size(); } }
    this.main = M; this.lv = []; const oo = Object.assign({ depthBuffer: false }, o);
    for (let k = 0, d = 2; k < 3; k++, d *= 3) { const a = Math.max(2, Math.round(w / d / 1.5)), b = Math.max(2, Math.round(h / d / 1.5)); this.lv.push([new THREE.WebGLRenderTarget(a, b, oo), new THREE.WebGLRenderTarget(a, b, oo)]); }
    this.all = [M].concat(...this.lv);
  },
  pass(m, rt) { this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.sc, this.cam); },
  // sürücü koltuğundayken yan aynalar gerçekten arkayı gösterir (her karede biri)
  mirrors(scene, van) {
    const on = van.inside && this.hi; if (on !== this.mOn) { this.mOn = on; for (const m of van.m.mirrors) m.pl.material = on ? m.mm : m.me; } if (!on) return;
    const r = this.r, m = van.m.mirrors[this.mk = ((this.mk || 0) + 1) % van.m.mirrors.length], au = r.shadowMap.autoUpdate, p = DAY.sky.position.clone(); r.shadowMap.autoUpdate = false; m.pl.visible = false;
    m.cam.updateWorldMatrix(true, false); DAY.sky.position.setFromMatrixPosition(m.cam.matrixWorld); r.setRenderTarget(m.rt); r.render(scene, m.cam); m.pl.visible = true; DAY.sky.position.copy(p); r.shadowMap.autoUpdate = au;
  },
  render(scene, cam, t) {
    const r = this.r; this.size(); if (G.van && G.state !== 'menu') this.mirrors(scene, G.van);
    r.setRenderTarget(this.main); r.render(scene, cam); this.calls = r.info.render.calls; this.tris = r.info.render.triangles;
    const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    let src = this.main;
    for (let k = 0; k < 3; k++) {
      const [a, b] = this.lv[k], D = this.mDown.uniforms, B = this.mBlur.uniforms;
      D.t.value = src.texture; D.px.value.set(0.5 / a.width, 0.5 / a.height); D.th.value = k ? 0 : 1.15; this.pass(this.mDown, a);
      B.t.value = a.texture; B.d.value.set(1 / a.width, 0); this.pass(this.mBlur, b);
      B.t.value = b.texture; B.d.value.set(0, 1 / a.height); this.pass(this.mBlur, a); src = a;
    }
    const O = this.mOut.uniforms; O.t.value = this.main.texture; O.b0.value = this.lv[0][0].texture; O.b1.value = this.lv[1][0].texture; O.b2.value = this.lv[2][0].texture;
    O.ex.value = this.exposure; O.tm.value = (t || 0) % 10; O.night.value = DAY.night; O.px.value.set(1 / this.main.width, 1 / this.main.height);
    { const S = this.sv || (this.sv = new THREE.Vector3()), sd = DAY.mat.uniforms.sunD.value; S.copy(sd).multiplyScalar(1000).add(cam.position).project(cam); cam.getWorldDirection(this.cd || (this.cd = new THREE.Vector3())); const f = this.cd.dot(sd), on = this.hi && f > 0 && sd.y > -0.02 ? U.sstep(1.7, 0.7, Math.max(Math.abs(S.x), Math.abs(S.y))) * (1 - DAY.night) : 0; O.sun.value.set(S.x * 0.5 + 0.5, S.y * 0.5 + 0.5, on); O.sunC.value.copy(DAY.mat.uniforms.sunC.value); }
    this.pass(this.mOut, null);
    r.shadowMap.autoUpdate = sh;
  }
};

// ---------- gökyüzü + güneşin gün içindeki yeri ----------
const DAY = {
  night: 0, dir: new THREE.Vector3(0.5, 0.7, 0.4), last: -1e9,
  // güneş yüksekliğine (derece) göre renkler
  K: [
    [-14, 0x060a16, 0x151d30, 0x9fb6e0, 0], [-5, 0x14213f, 0x574a5e, 0xff8a5a, 0], [1, 0x35588c, 0xe39a72, 0xff8446, 0.9], [9, 0x3c76b8, 0xf0cfa8, 0xffc48a, 2.0], [24, 0x2c6cb6, 0xd6e4ee, 0xffead0, 2.6], [90, 0x2766b4, 0xd3e3f0, 0xfff5e6, 3.0]
  ],
  init(scene, renderer) {
    this.scene = scene; this.r = renderer;
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color(0.12, 0.105, 0.085) }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, time: { value: 0 }, night: { value: 0 } },
      vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 top,hor,gnd,sunC,sunD;uniform float time,night;varying vec3 vP;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<6;i++){v+=a*n(p);p=m*p*2.03;a*=.5;}return v;}
        void main(){
          vec3 d=normalize(vP);
          if(d.y<0.){gl_FragColor=linearToOutputTexel(vec4(mix(hor,gnd*(1.-night*.93),min(-d.y*5.,1.)),1.));return;}
          float t=1.-pow(1.-d.y,3.2);vec3 c=mix(hor,top,t);
          float s=max(dot(d,sunD),0.);
          c+=sunC*(pow(s,6.)*.07+pow(s,60.)*.22)*(1.-night);
          vec2 uv=d.xz/(d.y+.14)*1.35+vec2(time*.004,time*.002);
          float f=fbm(uv),cl=smoothstep(.47,.8,f)*smoothstep(.01,.2,d.y);
          float lit=clamp((f-fbm(uv+sunD.xz*.13))*3.2+.62,0.,1.);
          vec3 cc=mix(mix(hor,top,.45)*.75+.02,hor*.55+sunC*.16,lit)*(1.-night*.6);
          cc+=sunC*pow(s,8.)*.25*(1.-cl*.7);
          c=mix(c,cc,cl*.9);
          if(night>.4&&d.y>.04){vec2 q=d.xz/(d.y+.3)*130.;float st=h(floor(q));vec2 g=fract(q)-.5;c+=vec3(.9,.95,1.)*step(.988,st)*smoothstep(.32,.0,length(g))*(st-.98)*55.*(night-.4)*(1.-cl);}
          c+=sunC*(smoothstep(.99955,.9997,s)*14.+pow(s,900.)*1.6)*(1.-cl*.9)*(1.-night*.9);
          gl_FragColor=linearToOutputTexel(vec4(max(c,0.),1.));}`
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 40, 24), this.mat); this.sky.renderOrder = -1; scene.add(this.sky);
    this.es = new THREE.Scene(); this.es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), this.mat));
    this.pm = new THREE.PMREMGenerator(renderer);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.3); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); const sun = this.sun;
    sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera; sc.left = -85; sc.right = 85; sc.top = 85; sc.bottom = -85; sc.near = 1; sc.far = 620;
    sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.035; scene.add(sun); scene.add(sun.target);
    scene.fog = new THREE.Fog(0xffffff, 160, 1500);
  },
  set(clock, force) {
    if (!force && Math.abs(clock - this.last) < 60) return;
    const bake = force || Math.abs(clock - (this.baked || -1e9)) > 240; this.last = clock;
    const h = (clock / 3600) % 24, ph = Math.PI * (h - 6) / 14, el = (h > 4 && h < 22) ? Math.sin(ph) * 64 : -25, K = this.K;
    let i = 0; while (i < K.length - 2 && el > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], t = U.clamp((el - a[0]) / (b[0] - a[0]), 0, 1), mx = (k) => LIN(a[k]).lerp(LIN(b[k]), t), u = this.mat.uniforms;
    u.top.value.copy(mx(1)).lerp(mx(2), 0.16); u.hor.value.copy(mx(2)).multiplyScalar(1.25); u.sunC.value.copy(mx(3));
    const N = this.night = 1 - U.sstep(-5, 7, el); u.night.value = N;
    const er = el * Math.PI / 180; u.sunD.value.set(Math.cos(er) * Math.cos(ph), Math.sin(er), Math.cos(er) * Math.sin(ph) * 0.9 + 0.1).normalize();
    let I = U.lerp(a[4], b[4], t); const c = mx(3);
    if (el < -2) { this.dir.set(0.45, 0.72, 0.5).normalize(); I = 0.32 * U.sstep(-2, -10, el) + 0.32 * (el <= -10 ? 1 : 0) * 0; c.copy(LIN(0x8fa9dc)); if (el > -10) I = 0.32 * (-2 - el) / 8; else I = 0.32; }
    else { this.dir.copy(u.sunD.value); if (this.dir.y < 0.1) { this.dir.y = 0.1; this.dir.normalize(); } I *= U.sstep(-2, 2, el); }
    this.sun.intensity = I; this.sun.color.copy(c);
    this.hemi.color.copy(u.top.value).lerp(new THREE.Color(1, 0.95, 0.86), 0.8 - N * 0.4); this.hemi.groundColor.setRGB(0.5, 0.44, 0.36); this.hemi.intensity = U.lerp(1.25, 0.22, N);
    this.scene.fog.color.copy(u.hor.value); this.scene.fog.near = U.lerp(170, 90, N);
    GFX.exposure = U.lerp(0.86, 1.4, N);
    const M = W.mats || {};
    if (M.wall) M.wall.emissiveIntensity = N * 1.1; if (M.glassB) M.glassB.emissiveIntensity = N * 0.5;
    if (M.shop) { M.shop.emissiveIntensity = N * 0.75; M.sign.emissiveIntensity = N * 0.8; }
    if (M.lampG) M.lampG.emissiveIntensity = 0.1 + N * 7; if (M.pool) { M.pool.opacity = N * 0.5; M.pool.visible = N > 0.05; }
    if (CM.headM) { CM.headM.emissiveIntensity = 0.25 + N * 5; CM.beam.opacity = N * 0.32; CM.beam.visible = N > 0.05; CM.tailOff.emissiveIntensity = 0.25 + N * 0.9; }
    if (bake) { this.baked = clock; const o = this.rt; this.rt = this.pm.fromScene(this.es, 0.02); this.scene.environment = this.rt.texture; if (o) o.dispose(); }
  },
  follow(x, y, z, cam) {
    this.sky.position.copy(cam.position); const s = this.sun, d = this.dir;
    // gölge titremesin: gölge dokusu piksellerine oturt
    const px = 170 / s.shadow.mapSize.x * 8, X = Math.round(x / px) * px, Z = Math.round(z / px) * px;
    s.position.set(X + d.x * 260, y + d.y * 260, Z + d.z * 260); s.target.position.set(X, y, Z); s.target.updateMatrixWorld();
  }
};
