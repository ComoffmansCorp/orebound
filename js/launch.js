import * as T from '../vendor/three.module.min.js';

const { sin, cos, PI, max, min } = Math;
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const ease = (a, b, t) => {
  const u = min(1, max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const blueBlack = 0x11223a,
  slate = 0x435874,
  white = 0xeaf0ed,
  alloy = 0x96a6b0;
const orange = 0xff4c20,
  yellow = 0xffba24,
  cyan = 0x4effff;
const splitTime = 7.15;

// A single view-space sky layer hides the edge of the game map. All coordinates
// for the stars, clouds and ring system are fixed in the world, not on the HUD.
function makeSky() {
  const material = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPortrait: { value: 0 } },
    vertexShader: `
      varying vec3 vRay;
      void main(){
        vec3 eyeRay=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
        vRay=eyeRay*mat3(viewMatrix);
        gl_Position=vec4(position.xy,.997,1.);
      }
    `,
    fragmentShader: `
      varying vec3 vRay;
      uniform float uTime,uPortrait;
      float hash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        vec2 s=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),s.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),s.x),s.y);
      }
      float fbm(vec2 p) {
        mat2 m=mat2(1.63,-1.34,1.34,1.63);
        float n=noise(p)*.53;
        p=m*p;n+=noise(p)*.27;
        p=m*p;n+=noise(p)*.135;
        p=m*p;n+=noise(p)*.065;
        return n;
      }
      vec3 stars(vec2 p,float scale){
        vec2 id=floor(p*scale),cell=fract(p*scale)-.5;
        float f=hash(id);
        vec2 q=abs(cell+.73*(vec2(hash(id+57.),hash(id-18.))-.5));
        float r=length(q);
        float star=.06*exp(-19.*r)+(1.-smoothstep(.0,.085,r))*.45;
        if(f>.97){
          star+=.45*exp(-6.*r)+exp(-47.*min(q.x,q.y))*exp(-12.*r);
        }
        star*=smoothstep(.34,1.,f)*(.92+.19*sin(3.*uTime+f*1240.));
        return mix(vec3(.58,.8,1.),vec3(1.,.88,.71),step(.8,hash(id+81.)))*star;
      }
      vec3 planet(vec3 col,vec3 ray) {
        vec3 dir=normalize(vec3(.65-.336*uPortrait,.023+.122*uPortrait,-.76));
        vec3 right=normalize(cross(dir,vec3(0.,1.,0.)));
        vec3 up=cross(right,dir);
        vec2 q=vec2(dot(ray,right),dot(ray,up))/max(.05,dot(dir,ray));
        q/=mix(.252,.141,uPortrait);
        float r=length(q);
        vec2 ring=mat2(.963,-.27,.27,.963)*q;
        ring.y*=4.7;
        float d=length(ring);
        vec3 daylight=vec3(.5,.8,1.);
        vec3 lamp=normalize(vec3(-.84,.53,.17));
        if(r<1.){
          vec3 n=vec3(q,sqrt(1.-r*r));
          vec2 uv=vec2(atan(n.x,n.z)+uTime*.019,asin(n.y));
          float diffuse=dot(n,lamp);
          float lit=smoothstep(-.18,.56,diffuse);
          vec2 p=uv*3.4;
          p.x+=.42*sin(p.y*2.);
          float mountains=fbm(p+1.6*noise(p*1.35));
          float ridges=fbm(p*6.);
          float land=smoothstep(.486,.532,mountains+.11*(ridges-.5));
          float cl=fbm(uv*vec2(4.,15.)+3.*noise(uv*5.+.2)+uTime*.041);
          float clouds=smoothstep(.53,.72,cl);
          vec3 ocean=mix(vec3(.053,.21,.56),vec3(.08,.72,.84),smoothstep(.26,.51,mountains));
          vec3 ground=mix(vec3(.056,.18,.27),vec3(.29,.64,.53),ridges);
          vec3 surface=mix(ocean,ground,land);
          surface=mix(surface,vec3(.88,.96,1.),max(clouds,smoothstep(.91,1.25,abs(uv.y)+ridges*.21)));
          vec3 night=vec3(.014,.028,.091)+surface*.067;
          night+=vec3(1.,.6,.24)*smoothstep(.69,.97,noise(uv*188.))*land*(1.-clouds);
          col=mix(night,surface*(.69+.38*diffuse),lit);
          col+=daylight*(.18+.75*lit)*pow(1.-n.z,2.1);
        }
        col+=vec3(.28,.65,1.)*exp(-abs(r-1.)*32.)*(.44+.5*max(0.,dot(q,lamp.xy)));
        col+=vec3(.09,.26,.56)*exp(-abs(r-1.)*6.)*.63;
        if(d>1.17&&d<1.94&&(r>1.||ring.y<0.)){
          float dust=smoothstep(1.17,1.34,d)*(1.-smoothstep(1.73,1.94,d));
          dust*=.17+.83*smoothstep(.008,.04,abs(d-1.621));
          dust*=.7+.3*noise(vec2(d*78.,1.));
          vec3 tint=mix(vec3(.34,.52,.79),vec3(1.,.87,.69),noise(vec2(d*8.,4.)));
          float shade=1.-.84*step(0.,ring.x)*(1.-smoothstep(.7,1.,abs(ring.y)));
          col=mix(col,tint*shade,dust);
        }
        vec2 s=q-vec2(-.81,.616);
        col+=vec3(1.,.74,.44)*(.65*exp(-5.*length(s))+1.68*exp(-24.*length(s)));
        col+=vec3(1.,.86,.68)*exp(-abs(s.x)*3.-abs(s.y)*175.);
        return col;
      }
      void main(){
        vec3 ray=normalize(vRay);
        float space=smoothstep(4.78,7.44,uTime);
        vec3 sky=vec3(0.);
        if(space<1.){
          float h=smoothstep(-.099,.58,ray.y);
          sky=mix(vec3(1.,.701,.464),vec3(.102,.38,.72),pow(h,.44));
          sky=mix(sky,vec3(.58,.86,1.),.61*exp(-abs(ray.y-.16)*6.));
          float sun=length(ray-normalize(vec3(-.666,.157,-.75)));
          sky+=vec3(1.,.78,.44)*(.66*exp(-sun*4.)+.7*exp(-sun*21.)+step(sun,.046));
          vec2 wind=vec2(ray.x,.24*ray.z+ray.y*3.)*5.+vec2(uTime*.046,0.);
          float vapor=smoothstep(.46,.79,fbm(wind))*smoothstep(-.1,.18,ray.y);
          sky=mix(sky,vec3(1.,.934,.84),vapor*.76);
          sky=mix(vec3(.062,.21,.31),sky,smoothstep(-.29,.0,ray.y));
        }
        if(space>0.){
          vec2 p=ray.xy/(1.05-ray.z);
          float mist=fbm(p*9.+.5*noise(p*12.));
          float belt=exp(-abs(p.y-.38*p.x+.045+(mist-.5)*.15)*12.);
          vec3 voidColor=vec3(.014,.026,.089);
          voidColor+=mix(vec3(.27,.105,.52),vec3(.025,.31,.59),smoothstep(.28,.79,mist))*belt*mist;
          voidColor+=stars(p,61.)+stars(p,131.)*.82;
          vec3 starscape=planet(voidColor,ray);
          sky=mix(sky,starscape,space);
        }
        gl_FragColor=vec4(sky,1.);
      }
    `,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 99;
  return mesh;
}

// All smoke and sparks are deterministic functions of elapsed time. Two
// instanced billboards suffice regardless of the frame rate or particle count.
export class Spray {
  constructor(parent, additive, limit = 460) {
    const geometry = new T.InstancedBufferGeometry();
    const plane = new T.PlaneGeometry(1, 1);
    geometry.setAttribute('position', plane.attributes.position);
    geometry.setIndex(plane.index);
    const attr = (name, n) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(limit * n), n);
      a.setUsage(T.DynamicDrawUsage);
      geometry.setAttribute(name, a);
      return a;
    };
    this.center = attr('center', 3);
    this.dim = attr('dim', 3);
    this.tint = attr('tint', 4);
    const material = new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: additive ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `
        attribute vec3 center,dim;
        attribute vec4 tint;
        varying vec4 color;
        varying vec2 uv0;
        void main(){
          color=tint;uv0=position.xy*2.;
          vec4 pos=modelViewMatrix*vec4(center,1.);
          float c=cos(dim.z),s=sin(dim.z);
          pos.xy+=mat2(c,s,-s,c)*(position.xy*dim.xy);
          gl_Position=projectionMatrix*pos;
        }
      `,
      fragmentShader: `
        varying vec4 color;
        varying vec2 uv0;
        void main(){
          float rad=dot(uv0,uv0);
          float m=max(0.,1.-rad);
          ${
            additive
              ? 'gl_FragColor=vec4(color.rgb,color.a*(.37*m*m+.63*pow(m,9.)));'
              : `float edge=sin(uv0.x*13.+uv0.y*5.)*sin(uv0.y*14.-uv0.x*4.);
             gl_FragColor=vec4(color.rgb*(.97+uv0.y*.12+edge*.034),color.a*m*(m+.13*edge));`
          }
        }
      `,
    });
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 7 : 4;
    parent.add(this.mesh);
  }
  reset() {
    this.index = 0;
  }
  add(x, y, z, w, h, angle, r, g, b, a) {
    if (a < 0.003 || w < 0.001 || h < 0.001) return;
    const i = this.index++;
    this.center.setXYZ(i, x, y, z);
    this.dim.setXYZ(i, w, h, angle);
    this.tint.setXYZW(i, r, g, b, a);
  }
  flush() {
    this.mesh.geometry.instanceCount = this.index;
    this.center.needsUpdate = this.dim.needsUpdate = this.tint.needsUpdate = true;
    this.mesh.visible = this.index > 0;
  }
}

function exhaust(parent, x, y, width, length) {
  const material = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uThrust: { value: 0 } },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv=uv;
        vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
        vec3 axis=modelViewMatrix[1].xyz;
        vec2 normal=normalize(vec2(axis.y,-axis.x));
        mv.xyz+=axis*(position.y-.5);
        mv.xy+=normal*length(modelViewMatrix[0].xyz)*position.x;
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime,uThrust;
      void main(){
        float z=1.-vUv.y;
        float f=uTime*48.;
        float shift=(.017*sin(28.*z-f)+.035*sin(z*16.-f*1.7))*z;
        float x=abs(vUv.x-.5+shift);
        float shock=sin(57.*z-f*.3)*.035+sin(25.*z+f*.23)*.071;
        float w=.15*pow(max(0.,1.-z),.76)*(1.+shock)+.036;
        float core=exp(-pow(x/w,2.)*2.);
        float glow=exp(-pow(x/(w+.16),2.)*3.);
        vec3 hot=mix(vec3(1.,.35,.052),vec3(.17,.61,1.),smoothstep(5.3,8.2,uTime));
        vec3 color=mix(hot,vec3(1.,.96,.79),core*(1.-z*.82));
        gl_FragColor=vec4(color,(core*1.6+.47*glow)*uThrust*(1.-smoothstep(.35,1.,z)));
      }
    `,
  });
  const plume = new T.Mesh(new T.PlaneGeometry(1, 1), material);
  plume.position.set(x, y, 0);
  plume.frustumCulled = false;
  plume.renderOrder = 6;
  parent.add(plume);
  return (time, power) => {
    plume.visible = power > 0.005;
    plume.scale.set(width, length * power * (0.95 + 0.045 * sin(time * 73) + 0.03 * cos(time * 31)), 1);
    material.uniforms.uThrust.value = power;
    material.uniforms.uTime.value = time;
  };
}

function vehicle(root) {
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  const paints = new Map();
  function mesh(parent, geo, color, x, y, z, glow = false) {
    const k = color + '-' + glow;
    if (!paints.has(k))
      paints.set(
        k,
        glow
          ? new T.MeshBasicMaterial({ color })
          : new T.MeshPhongMaterial({ color, shininess: 27, specular: 0x25354b })
      );
    const m = new T.Mesh(geo, paints.get(k));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function box(parent, color, x, y, z, w, h, d, glow) {
    return mesh(parent, new T.BoxGeometry(w, h, d), color, x, y, z, glow);
  }
  function tube(parent, color, x, y, z, r, h, rTop = r, n = 24, glow) {
    return mesh(parent, new T.CylinderGeometry(rTop, r, h, n), color, x, y, z, glow);
  }
  function beam(parent, color, p, q, r) {
    const dir = q.clone().sub(p),
      mid = p.clone().lerp(q, 0.5);
    const m = tube(parent, color, mid.x, mid.y, mid.z, r, dir.length(), r, 8);
    m.quaternion.setFromUnitVectors(v(0, 1, 0), dir.normalize());
  }
  const pad = group(root),
    rocket = group(root);
  box(pad, slate, 0, 0.131, 0, 0.996, 0.265, 0.996);
  box(pad, blueBlack, 0, 0.325, 0, 0.944, 0.131, 0.944);
  tube(pad, alloy, 0, 0.393, 0, 0.436, 0.059, 0.424, 16);
  tube(pad, blueBlack, 0, 0.43, 0, 0.367, 0.05, 0.391, 16);
  for (let i = 0; i < 4; i++) {
    const side = group(pad);
    side.rotation.y = (i * PI) / 2;
    box(side, orange, 0, 0.258, 0.472, 0.906, 0.049, 0.049);
    for (let j = -3; j <= 3; j++)
      box(side, yellow, j * 0.116, 0.394, 0.43, 0.068, 0.015, 0.072).rotation.y = -0.42;
    for (const s of [-1, 1]) box(side, cyan, 0.377 * s, 0.334, 0.479, 0.109, 0.024, 0.014, true);
  }
  const tower = group(pad, -0.348, 0.319, 0.342);
  for (const s of [-1, 1]) {
    box(tower, slate, s * 0.086, 1, 0, 0.046, 2, 0.117);
    for (let i = 0; i < 6; i++)
      beam(tower, alloy, v(0.088 * s, i * 0.317, 0), v(-0.088 * s, i * 0.317 + 0.3, 0), 0.014);
    tube(tower, orange, s * 0.086, 2.031, 0, 0.039, 0.096, 0.039, 12);
  }
  box(tower, orange, 0, 1.979, 0, 0.24, 0.093, 0.139);
  tube(tower, alloy, 0, 2.089, 0, 0.019, 0.19, 0.019, 8);
  tube(tower, 0xff4631, 0, 2.207, 0, 0.031, 0.083, 0.031, 10, true);
  const arms = [];
  for (const h of [0.72, 1.14, 1.77]) {
    const arm = group(tower, 0, h, 0);
    box(arm, slate, 0.137, 0, 0, 0.338, 0.065, 0.09);
    box(arm, yellow, 0.29, 0, -0.086, 0.093, 0.072, 0.204);
    beam(arm, alloy, v(0, -0.157, 0), v(0.161, -0.029, 0), 0.013);
    arms.push(arm);
  }

  // Ceramic nose, a narrow observation deck and the hexagonal colony badge.
  tube(rocket, slate, 0, 0.112, 0, 0.154, 0.223, 0.09);
  tube(rocket, yellow, 0, 0.027, 0, 0.155, 0.026, 0.158);
  tube(rocket, blueBlack, 0, 0.266, 0, 0.209, 0.183, 0.22);
  tube(rocket, orange, 0, 0.376, 0, 0.228, 0.191, 0.228);
  tube(rocket, white, 0, 1.033, 0, 0.224, 1.166);
  tube(rocket, blueBlack, 0, 1.213, 0, 0.226, 0.041);
  tube(rocket, orange, 0, 1.264, 0, 0.227, 0.03);
  tube(rocket, slate, 0, 1.604, 0, 0.231, 0.064);
  tube(rocket, blueBlack, 0, 1.708, 0, 0.23, 0.147, 0.219);
  for (let i = 0; i < 12; i++) {
    const angle = (i * PI) / 6;
    const slot = group(rocket);
    slot.rotation.y = angle;
    box(slot, cyan, 0, 1.711, 0.222, 0.085, 0.064, 0.012, true);
    if (i % 2 === 0) {
      box(slot, slate, 0, 0.536, 0.223, 0.042, 0.083, 0.013);
      box(slot, orange, 0, 1.523, 0.224, 0.036, 0.087, 0.015);
      box(slot, white, 0, 0.388, 0.227, 0.042, 0.103, 0.015);
    }
  }
  for (const side of [-1, 1]) {
    const badge = group(rocket, 0, 0.916, 0.227 * side);
    badge.rotation.x = (side * PI) / 2;
    tube(badge, blueBlack, 0, 0, 0, 0.136, 0.021, 0.136, 6);
    tube(badge, yellow, 0, 0.013, 0, 0.103, 0.012, 0.103, 6);
    tube(badge, blueBlack, 0, 0.022, 0, 0.057, 0.009, 0.057, 6);
    for (let i = 0; i < 3; i++) box(rocket, slate, (i - 1) * 0.056, 1.39, 0.222 * side, 0.036, 0.046, 0.017);
  }
  tube(rocket, white, 0, 1.859, 0, 0.221, 0.168, 0.201);
  tube(rocket, orange, 0, 2.054, 0, 0.201, 0.223, 0.133);
  tube(rocket, 0xf43a13, 0, 2.279, 0, 0.133, 0.235, 0.022);
  tube(rocket, white, 0, 2.408, 0, 0.022, 0.036, 0.007, 12);
  const boosters = [];
  for (const s of [-1, 1]) {
    const pod = group(root);
    for (const y of [0.363, 1.086]) box(pod, slate, -s * 0.135, y, 0, 0.078, 0.099, 0.094);
    tube(pod, slate, 0, 0.084, 0, 0.106, 0.157, 0.05, 16);
    tube(pod, orange, 0, 0.211, 0, 0.117, 0.161, 0.117, 16);
    tube(pod, white, 0, 0.72, 0, 0.113, 0.877, 0.113, 16);
    tube(pod, yellow, 0, 0.936, 0, 0.116, 0.048, 0.116, 16);
    tube(pod, blueBlack, 0, 1.048, 0, 0.116, 0.083, 0.116, 16);
    tube(pod, orange, 0, 1.304, 0, 0.115, 0.292, 0.012, 16);
    for (let i = 0; i < 4; i++) {
      const stripe = group(pod);
      stripe.rotation.y = (i * PI) / 2;
      box(stripe, slate, 0, 0.357, 0.113, 0.025, 0.089, 0.009);
    }
    const fin = box(pod, orange, 0.13 * s, 0.352, 0, 0.069, 0.321, 0.083);
    fin.rotation.z = 0.236 * s;
    boosters.push({ s, pod, jet: exhaust(pod, 0, 0.012, 0.663, 1.195) });
  }
  return { rocket, pad, arms, boosters, jet: exhaust(rocket, 0, 0.005, 1.145, 2.82) };
}

// The plume, boosters and camera share this curve. Its derivative gives the
// local pitch, so the contrail bends along the path the vehicle actually took.
function track(t, out) {
  const a = max(0, t - 3),
    b = max(0, t - 4.4),
    c = max(0, t - 5.7);
  return out.set(0.28 * b * b + 0.415 * c * c * c, 0.494 + 1.65 * a * a, 0);
}
function velocity(t) {
  return v(0.56 * max(0, t - 4.4) + 1.245 * max(0, t - 5.7) ** 2, 3.3 * max(0, t - 3), 0);
}
function pitch(t) {
  const vel = velocity(t);
  return Math.atan2(vel.x, vel.y);
}
function sequence(i) {
  const n = sin(i * 163.714 + 2.18) * 12047.272;
  return n - Math.floor(n);
}

export class Launch {
  constructor(scene, baseX, baseZ) {
    this.root = new T.Group();
    this.root.position.set(baseX, 0, baseZ);
    scene.add(this.root);
    this.sky = makeSky();
    this.root.add(this.sky);
    this.craft = vehicle(this.root);
    this.gas = new Spray(this.root, false);
    this.glints = new Spray(this.root, true);
    this.fire = new T.PointLight(0xff6725, 0, 3.2, 1.43);
    this.root.add(this.fire);
    this.noise = Array.from({ length: 220 }, (_, i) => [
      sequence(i),
      sequence(i + 233),
      sequence(i + 465),
      sequence(i + 711),
    ]);
  }

  update(t) {
    const { root, craft, gas, glints, sky, fire } = this;
    const { rocket, pad, boosters, arms } = craft;
    const phone = 1 - ease(0.53, 1.04, (globalThis.innerWidth || 1600) / (globalThis.innerHeight || 900));
    sky.material.uniforms.uTime.value = t;
    sky.material.uniforms.uPortrait.value = phone;
    gas.reset();
    glints.reset();
    const thrust = ease(2.05, 2.77, t),
      lift = ease(3, 4.2, t);
    const orbit = ease(7.25, 11.86, t),
      ascent = ease(3.19, 5.25, t);
    const blue = ease(5.3, 8.2, t),
      rumble = thrust * (1 - ease(3.72, 6.17, t));
    const a = pitch(t),
      s = sin(a),
      c = cos(a);
    const p = track(t, rocket.position);
    rocket.rotation.z = -a;
    pad.visible = t < 5.64;
    for (let i = 0; i < arms.length; i++)
      arms[i].rotation.y = -1.87 * ease(1.59 + i * 0.068, 2.3 + i * 0.085, t);
    craft.jet(t, thrust);
    fire.position.copy(p);
    fire.position.y -= 0.159;
    fire.intensity = (1.03 + 0.135 * sin(t * 47)) * thrust;
    fire.color.setRGB(1 - 0.86 * blue, 0.19 + 0.34 * blue, 0.031 + 0.96 * blue);
    glints.add(-0.348, 2.525, 0.342, 0.48, 0.48, 0, 1, 0.106, 0.019, 0.48 + 0.41 * cos(t * 12));
    glints.add(
      p.x - 0.15 * s,
      p.y - 0.15 * c,
      0.098,
      2.68,
      2.68,
      0,
      1 - 0.75 * blue,
      0.38 + 0.15 * blue,
      0.053 + 0.9 * blue,
      0.49 * thrust
    );
    glints.add(p.x, p.y, 0.174, 4.48, 0.064, 0, 1 - 0.53 * blue, 0.68, 0.44 + 0.5 * blue, 0.6 * thrust);

    // Independent inertial paths for both spent boosters.
    const dt = max(0, t - splitTime),
      j = splitTime;
    for (const pod of boosters) {
      const side = pod.s;
      const body = pod.pod,
        q = body.position;
      body.visible = dt < 1.46;
      if (!dt) {
        q.set(p.x + 0.337 * c * side, p.y - 0.337 * s * side, 0);
        body.rotation.z = -a;
      } else {
        const angle = pitch(j);
        track(j, q).addScaledVector(velocity(j), dt);
        q.x += cos(angle) * side * (0.337 + 2.34 * dt) - 0.43 * dt;
        q.y -= sin(angle) * side * (0.337 + 2.34 * dt) + 1.82 * dt + 1.37 * dt * dt;
        q.z = -dt * 0.73;
        body.rotation.z = -angle - side * dt * 1.073;
        body.rotation.x = side * dt * 0.69;
      }
      pod.jet(t, thrust * (1 - ease(6.91, 7.23, t)));
      glints.add(
        q.x,
        q.y + 0.64,
        q.z + 0.15,
        1.56,
        1.56,
        0,
        0.76,
        0.93,
        1,
        0.98 * (1 - ease(0.006, 0.22, dt)) * (dt > 0 ? 1 : 0)
      );
    }

    const tmp = v();
    for (let i = 0; i < this.noise.length; i++) {
      const [r, f, k, u] = this.noise[i],
        ang = 2 * PI * k;
      // Local tank vents, then a rolling bank of pad smoke and incandescent dust.
      if (t < 6.4) {
        if (i < 58 && t < 3.51) {
          const age = (r + t * 0.91) % 1;
          const size = 0.13 + age * 0.64;
          gas.add(
            -0.147 - age * (0.44 + k * 0.5),
            1.85 + age * (f - 0.48) * 0.74 - age * 0.43,
            -0.15 + u * 0.181,
            size,
            size * 0.78,
            ang,
            0.856,
            0.963,
            1,
            0.297 * (1 - age) * (1 - ease(2.4, 3.43, t))
          );
        }
        const age = t - 2.068 - r * 1.89;
        if (age > 0 && age < 2.31) {
          const w = age * (1.55 + f * 2.15),
            size = 0.52 + age * (1.5 + u * 0.59);
          const glow = 1 - ease(0.06, 0.61, age);
          gas.add(
            cos(ang) * w,
            0.081 + age * (0.142 + u * 0.461),
            sin(ang) * w,
            size,
            size * 0.78,
            ang,
            0.68 + 0.26 * glow,
            0.736 - 0.16 * glow,
            0.79 - 0.47 * glow,
            0.72 * (1 - ease(0.29, 2.3, age))
          );
        }
        const life = t - 2.09 - r * 1.876;
        if (life > 0 && life < 0.87) {
          const radius = life * (1.38 + u * 2.22);
          glints.add(
            cos(ang) * radius,
            0.28 + life * (1.46 + f * 1.41) - life * life * 4.11,
            sin(ang) * radius,
            0.027,
            0.081 + k * 0.113,
            -cos(ang) * 1.41,
            1,
            0.48 + 0.38 * k,
            0.19,
            1 - life
          );
        }
      }
      // High-altitude cloudlets drift past the tracking camera.
      if (i < 64 && t > 4.6 && t < 6.67) {
        const radius = 1.7 + f * 5.552;
        gas.add(
          radius * cos(ang),
          9.38 + r * 6.782,
          radius * sin(ang) - 1.17,
          2.85 + u * 3.48,
          1.14 + u * 2.04,
          r * 0.41,
          0.826,
          0.919,
          1,
          0.74 * ease(4.6, 5.36, t) * (1 - ease(5.85, 6.67, t))
        );
      }
      if (t > 3.32 && i < 164) {
        const age = r * (0.804 + ascent * 0.42);
        track(t - age, tmp);
        const radius = (0.11 + age * (0.53 + f)) * u;
        const size = 0.356 + age * (1.36 + f);
        const fade = ease(0.01, 0.19, age) * (1 - ease(0.42, 1.22, age)) * ease(3.32, 3.97, t);
        gas.add(
          tmp.x + radius * cos(ang) - s * 0.49,
          tmp.y - age * 1.87 - 0.67,
          tmp.z + radius * sin(ang),
          size,
          size * 1.12,
          ang,
          0.84 - 0.52 * blue,
          0.866 - 0.26 * blue,
          0.87 + 0.11 * blue,
          0.366 * fade * (1 - blue * 0.81)
        );
        // Tiny orange flecks become cold ion streaks in space.
        const trail = (r + t * 0.87) % 1;
        const dist = 0.49 + trail * 3.45;
        const jitter = (0.066 + 0.644 * trail) * cos(ang);
        glints.add(
          p.x - dist * s + jitter * c,
          p.y - dist * c - jitter * s,
          0.02 + 0.352 * sin(ang) * trail,
          0.012 + 0.029 * k,
          0.092 + u * 0.229,
          -a,
          1 - 0.56 * blue,
          0.536 + blue * 0.31,
          0.164 + 0.81 * blue,
          (1 - trail) * 0.83 * ease(3.32, 4.15, t)
        );
      }
      if (i < 90 && dt > 0 && dt < 1.2) {
        const speed = 0.77 + f * 2.05,
          side = i % 2 ? 1 : -1;
        glints.add(
          p.x + (dt * speed + 0.23) * side,
          p.y + 0.91 - dt * (2.45 + k * 3.36) - (0.23 + dt * speed) * side * s,
          u - 0.46,
          0.036,
          0.152,
          -a + side * f,
          1,
          0.823,
          0.431,
          1 - ease(0.147, 0.931, dt)
        );
      }
    }
    gas.flush();
    glints.flush();

    // Dolly from a high pad overview, drift around the hull, then lean back
    // under the vehicle before swinging out for the final orbital wide shot.
    const approach = ease(0, 1.98, t),
      release = ease(1.93, 3.38, t);
    const yaw = 0.936 - 0.498 * approach - 0.196 * release - 0.143 * ascent - 0.45 * orbit;
    const distance =
      (5.18 - 0.88 * approach + 0.55 * release + 0.49 * ascent + 0.78 * orbit) * (1 + phone * 0.27);
    const height = 1.67 - 1.16 * approach - 0.079 * release - 1.69 * ascent + 1.44 * orbit;
    const target = p.clone().add(root.position);
    target.x += s * 0.91 + orbit * (0.995 - phone * 0.875);
    target.y += 1.09 - 0.186 * ascent - (0.53 - 0.654 * phone) * orbit;
    target.z -= orbit * 0.26;
    const position = target.clone().add(v(distance * sin(yaw), height, distance * cos(yaw)));
    position.x += rumble * (sin(53 * t) * 0.016 + sin(93 * t) * 0.018);
    position.y += rumble * cos(67 * t) * 0.037;
    target.x += rumble * sin(41 * t) * 0.012;
    return { position, target };
  }
  dispose() {
    this.root.removeFromParent();
    const disposable = new Set();
    this.root.traverse((node) => {
      if (node.geometry) disposable.add(node.geometry);
      if (node.material) disposable.add(node.material);
      if (node.isLight) disposable.add(node);
    });
    for (const item of disposable) item.dispose();
    this.root.clear();
  }
}
