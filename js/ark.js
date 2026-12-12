import * as T from '../vendor/three.module.min.js';
import { Spray } from './launch.js';
import { machine } from './machines.js';

const { PI, sin, cos, max, min, pow } = Math;
const TAU = 2 * PI;
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
function fade(a, b, t) {
  const u = max(0, min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
const ink = 0x10213a,
  steel = 0x3e5770,
  chrome = 0x93afc6,
  ivory = 0xf0f0dc,
  gold = 0xffb321,
  amber = 0xeb6710;
const light = (c) => 0x1000000 | c,
  cyan = light(0x5dffff),
  blue = light(0x257aff),
  ice = light(0xd2fcff);
const warm = light(0xffcd73),
  red = light(0xff391e);

// Bake each rigid subassembly into a painted mesh and a luminous mesh.
// The habitat windows do not require individual objects or light sources.
function assembly(parent, draw) {
  const result = new T.Group();
  const batches = [
    { pos: [], rgb: [] },
    { pos: [], rgb: [] },
  ];
  const temp = vec();
  let matrix = new T.Matrix4();
  function local(x, y, z, rx, ry, rz, build) {
    const previous = matrix;
    const frame = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz));
    matrix = previous.clone().multiply(frame.setPosition(x, y, z));
    build();
    matrix = previous;
  }
  function polar(n, r, z, build, start = 0) {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + start;
      local(r * cos(a), r * sin(a), z, 0, 0, a, () => build(i));
    }
  }
  function add(geo, color, x, y, z) {
    const { pos, rgb } = batches[+(color > 0xffffff)];
    const { r, g, b } = new T.Color(color & 0xffffff);
    const attr = geo.attributes.position;
    for (let i = 0; i < (geo.index?.count ?? attr.count); i++) {
      temp.fromBufferAttribute(attr, geo.index ? geo.index.getX(i) : i);
      temp.x += x;
      temp.y += y;
      temp.z += z;
      temp.applyMatrix4(matrix);
      pos.push(temp.x, temp.y, temp.z);
      rgb.push(r, g, b);
    }
    geo.dispose();
  }
  const box = (color, x, y, z, w, h, d) => add(new T.BoxGeometry(w, h, d), color, x, y, z);
  const drum = (color, z, r0, r1, depth, n = 24) =>
    add(new T.CylinderGeometry(r1, r0, depth, n).rotateX(PI / 2), color, 0, 0, z);
  const hoop = (color, z, r, w, n = 48) => add(new T.TorusGeometry(r, w, 6, n), color, 0, 0, z);
  draw({ box, drum, hoop, local, polar, add });
  for (const [i, { pos, rgb }] of batches.entries()) {
    if (!pos.length) continue;
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    geom.computeVertexNormals();
    const material = i
      ? new T.MeshBasicMaterial({ vertexColors: true })
      : new T.MeshPhongMaterial({ vertexColors: true, shininess: 27, specular: 0x304355 });
    result.add(new T.Mesh(geom, material));
  }
  parent.add(result);
  return result;
}

function expedition(root) {
  const ship = new T.Group();
  root.add(ship);
  assembly(ship, ({ drum, hoop, box, polar, local, add }) => {
    // Ceramic shield, panoramic bridge and navigation deck.
    drum(steel, -1.574, 0.042, 0.141, 0.184, 12);
    drum(gold, -1.393, 0.136, 0.289, 0.268, 16);
    drum(ivory, -1.204, 0.271, 0.33, 0.173, 16);
    drum(ink, -1.038, 0.329, 0.367, 0.169, 16);
    drum(cyan, -1.061, 0.346, 0.359, 0.055, 16);
    polar(16, 0.341, -1.05, () => box(steel, 0, 0, 0, 0.052, 0.025, 0.146), PI / 16);
    drum(ivory, -0.733, 0.374, 0.387, 0.508, 16);
    hoop(gold, -0.691, 0.379, 0.024, 24);
    drum(steel, -0.452, 0.376, 0.278, 0.131, 16);
    local(0, 0.334, -0.72, 0, 0, 0, () => {
      add(new T.SphereGeometry(0.238, 16, 7, 0, TAU, 0, PI / 2).scale(1, 0.74, 1), blue, 0, 0, 0);
      local(0, 0.017, 0, PI / 2, 0, 0, () => {
        hoop(ink, 0, 0.214, 0.038, 24);
        hoop(ice, -0.029, 0.222, 0.013, 24);
      });
      box(ivory, 0, 0.137, 0, 0.048, 0.092, 0.331);
      box(ivory, 0, 0.139, 0, 0.273, 0.079, 0.049);
    });
    polar(
      8,
      0.379,
      -0.838,
      () => {
        box(steel, 0, 0, 0, 0.026, 0.153, 0.102);
        for (const d of [-1, 0, 1]) box(warm, 0.014, 0.044 * d, 0, 0.007, 0.024, 0.056);
      },
      PI / 8
    );
    // A continuous pressure spine carries eight longitudinal settlement pods.
    drum(ink, 0.117, 0.278, 0.265, 1.159);
    polar(8, 0.275, -0.012, () => {
      drum(ivory, -0.035, 0.089, 0.092, 0.635, 8);
      for (const z of [-0.276, -0.007, 0.191]) drum(gold, z, 0.094, 0.094, 0.038, 8);
      for (let j = 0; j < 7; j++) box(j % 3 ? cyan : warm, 0.086, 0, -0.214 + j * 0.066, 0.017, 0.041, 0.039);
    });
    drum(steel, 0.547, 0.28, 0.414, 0.304, 16);
    drum(ink, 0.836, 0.406, 0.379, 0.343, 16);
    drum(gold, 0.724, 0.421, 0.413, 0.085, 16);
    drum(ivory, 1.031, 0.382, 0.317, 0.194, 16);
    polar(16, 0.392, 0.91, (i) => {
      box(i % 2 ? chrome : ivory, 0, 0, 0, 0.056, 0.075, 0.22);
      box(blue, 0.029, 0, -0.033, 0.016, 0.045, 0.099);
    });
    drum(steel, 1.203, 0.292, 0.355, 0.193, 16);
    hoop(gold, 1.278, 0.332, 0.027, 24);
    drum(blue, 1.297, 0.325, 0.322, 0.036, 16);
    drum(cyan, 1.321, 0.259, 0.237, 0.024, 16);
    drum(ice, 1.339, 0.179, 0.162, 0.017, 16);
    for (const s of [-1, 1]) {
      box(steel, 0.493 * s, 0, 0.854, 0.493, 0.144, 0.254);
      box(gold, 0.529 * s, 0.062, 0.872, 0.441, 0.067, 0.135);
      local(0.726 * s, 0, 0.995, 0, 0, 0, () => {
        drum(ivory, -0.045, 0.154, 0.187, 0.707, 12);
        drum(gold, -0.425, 0.086, 0.159, 0.112, 12);
        drum(steel, 0.176, 0.193, 0.196, 0.126, 12);
        drum(cyan, 0.186, 0.199, 0.199, 0.027, 12);
        drum(ink, 0.35, 0.174, 0.148, 0.144, 12);
        drum(blue, 0.433, 0.148, 0.132, 0.029, 12);
        drum(ice, 0.451, 0.107, 0.099, 0.018, 12);
        polar(6, 0.161, -0.139, () => box(steel, 0, 0, 0, 0.031, 0.072, 0.272));
        box(gold, 0, 0.156, -0.051, 0.105, 0.07, 0.416);
        box(red, 0, 0.208, 0.091, 0.044, 0.036, 0.041);
      });
    }
  });
  const wheel = assembly(ship, ({ drum, hoop, box, polar }) => {
    hoop(steel, 0, 0.726, 0.094);
    hoop(gold, -0.086, 0.735, 0.039);
    hoop(ivory, 0.086, 0.735, 0.046);
    hoop(cyan, 0.112, 0.699, 0.017);
    drum(steel, 0, 0.39, 0.39, 0.11, 20);
    polar(8, 0.526, 0, () => {
      box(chrome, 0, 0, 0, 0.336, 0.058, 0.068);
      box(gold, 0.09, 0, 0, 0.105, 0.092, 0.118);
      box(ice, -0.029, 0, 0.037, 0.159, 0.029, 0.008);
    });
    polar(
      16,
      0.736,
      0,
      (i) => {
        box(i % 4 === 0 ? gold : ivory, 0, 0, 0, 0.172, 0.202, 0.176);
        box(ink, 0.086, 0, 0, 0.02, 0.192, 0.094);
        for (let j = -1; j < 2; j++) box(i % 3 ? cyan : warm, 0.099, 0.057 * j, 0, 0.011, 0.036, 0.053);
        box(steel, 0, 0, 0.092, 0.106, 0.106, 0.014);
        box(ice, 0, 0, 0.103, 0.057, 0.062, 0.009);
      },
      PI / 16
    );
  });
  wheel.position.z = 0.384;
  // Concentric induction rails rise above the shipyard and collapse after release.
  const pad = machine('dock');
  for (const child of pad.children) if (child.isGroup) child.visible = false;
  root.add(pad);
  const rails = assembly(root, ({ local, hoop, polar, box }) => {
    local(0, 0, 0, PI / 2, 0, 0, () => {
      hoop(blue, 0, 0.526, 0.024);
      hoop(ice, -0.025, 0.472, 0.014);
      polar(12, 0.525, 0, () => {
        box(steel, 0, 0, 0, 0.106, 0.152, 0.066);
        box(cyan, 0, 0, -0.037, 0.071, 0.104, 0.018);
      });
    });
  });
  return { ship, wheel, pad, rails };
}

// The sky stays world-aligned through the orbit. The transfer tunnel uses
// the ship's forward direction, coincident with the camera at jump time.
function skybox() {
  const m = new T.ShaderMaterial({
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
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        vec2 u=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
      }
      float field(vec2 p){
        mat2 m=mat2(1.43,1.55,-1.55,1.43);
        float c=.537*noise(p);
        p=m*p;c+=.273*noise(p);
        p=m*p;c+=.129*noise(p);
        p=m*p;c+=.061*noise(p);
        return c;
      }
      vec3 stars(vec2 p,float scale){
        vec2 id=floor(p*scale),cell=fract(p*scale)-.5;
        float k=hash(id);
        vec2 q=abs(cell+.768*(vec2(hash(id-3.),hash(id+49.))-.5));
        float r=length(q);
        float st=(.72*(1.-smoothstep(.0,.08,r))+.116*exp(-19.*r))*smoothstep(.23,1.,k);
        if(k>.981)st+=.42*exp(-6.*r)+exp(-47.*min(q.x,q.y))*exp(-12.*r);
        return mix(vec3(.57,.74,1.),vec3(1.,.88,.69),hash(id+83.))*st;
      }
      vec3 sun(vec2 q,float r,vec3 tone,float power){
        float dist=length(q),a=atan(q.y,q.x);
        vec2 disk=q/r;
        float corona=field(normalize(disk)*9.+uTime*.43);
        float d=dist/r;
        float shell=abs(d-1.);
        float jagged=max(0.,d-1.-.33*corona);
        float ray=pow(max(0.,noise(vec2(a*17.,uTime*.68))),2.);
        vec3 color=tone*power*(.35*exp(-1.1*d)+.93*exp(-2.44*jagged)*(.46+ray));
        color+=tone*power*(.53*exp(-.53*d)+1.4*exp(-abs(q.y)*240.-abs(q.x)*5.));
        color+=tone*power*exp(-abs(q.x)*149.-abs(q.y)*15.);
        if(d<1.){
          float convection=field(disk*6.+.26*uTime);
          color+=tone*power*(.96+.93*convection+pow(d,4.));
        }
        color+=tone*power*(.22+corona)*exp(-shell*16.);
        return color;
      }
      vec3 departure(vec2 p,vec3 ray){
        float h=clamp(.17+ray.y*1.52,0.,1.);
        vec3 col=mix(vec3(.53,.19,.16),vec3(.038,.051,.172),sqrt(h));
        col=mix(vec3(.105,.114,.219),col,smoothstep(-.23,-.005,ray.y));
        float clouds=field(p*vec2(4.,12.)+uTime*.041);
        col+=vec3(.43,.14,.12)*smoothstep(.39,.76,clouds)*exp(-4.*abs(ray.y-.16));
        col+=sun(p-vec2(-.315,.075),.084,vec3(.99,.382,.081),.64-.068*uTime);
        return col;
      }
      vec3 ocean(vec3 col,vec2 p){
        float arrival=smoothstep(8.83,12.,uTime);
        vec2 q=p-vec2(-.285+.17*uPortrait,-.778+.154*arrival+.13*uPortrait);
        q/=mix(.477,.343,uPortrait);
        float r=length(q);
        if(r<1.){
          vec3 n=vec3(q,sqrt(1.-r*r));
          vec2 uv=vec2(atan(n.x,n.z)+.037*uTime,asin(n.y));
          float d=dot(n,normalize(vec3(.862,.483,-.25)));
          float lit=smoothstep(-.03,.61,d);
          vec2 q0=uv*5.;
          q0.y+=.36*sin(4.*uv.x+q0.y);
          float ground=field(q0+1.6*noise(q0*1.83));
          float relief=field(q0*9.);
          float continent=smoothstep(.514,.558,ground+.12*(relief-.5));
          float swirl=field(uv*vec2(6.,17.)+2.72*noise(q0*.77));
          vec3 land=mix(vec3(.04,.31,.29),vec3(.57,.84,.48),relief);
          vec3 water=mix(vec3(.04,.134,.37),vec3(.078,.83,.88),smoothstep(.225,.52,ground));
          col=mix(water,land,continent);
          col=mix(col,vec3(.893,.965,1.),smoothstep(.523,.709,swirl));
          col=vec3(.01,.025,.089)+col*(.084+lit*.96);
          col+=vec3(.12,.42,.71)*pow(1.-n.z,2.);
        }
        col+=vec3(.19,.85,1.)*exp(-abs(r-1.)*61.);
        col+=vec3(.047,.326,.574)*exp(-abs(r-1.)*12.);
        return col;
      }
      vec3 gate(vec3 col,vec2 p){
        float t=uTime;
        float open=smoothstep(5.58,6.97,t);
        float transit=smoothstep(7.13,8.52,t);
        float size=(.279-.108*uPortrait)*open+.013+1.22*transit*transit;
        float r=length(p),a=atan(p.y,p.x);
        float x=r/size;
        vec2 radial=vec2(cos(a),sin(a));
        vec3 ice=vec3(.25,.97,1.);
        vec3 violet=vec3(.436,.211,1.);
        float flow=field(radial*(2.15+1.44*x)+vec2(3.*x-2.*t,.4*t));
        float edge=abs(x-1.-.162*(flow-.51));
        vec3 halo=mix(ice,violet,.5+.47*sin(3.*a+flow*7.-uTime*4.));
        col+=open*halo*(.32*exp(-edge*3.)+1.62*exp(-edge*26.)+.6*exp(-edge*95.));
        col+=ice*.41*open*exp(-abs(x-1.11)*124.);
        col+=violet*.37*open*exp(-abs(x-1.16)*171.);
        if(x<1.){
          float twist=5.*x-2.27*t;
          vec2 v=vec2(cos(a+twist),sin(a+twist));
          float vortex=field(v*5.7+vec2(9.*x-7.9*t,.3*t));
          float storm=pow(vortex,2.1)*(.87+.36*sin(7.*a+27.*x-11.*t));
          vec3 tunnel=mix(halo,ice,flow)*(.19+storm)+.2*col;
          col=mix(col,tunnel,open*(1.-smoothstep(.81,1.,x)));
        }
        float ang=floor((a+3.14159)*87.);
        float k=hash(vec2(ang,23.));
        float phase=fract(log(max(.001,r))*.57-t*(1.9+k)+k*18.);
        float line=pow(max(0.,cos(6.28318*(fract((a+3.14159)*87.)-.5))),4.);
        col+=mix(ice,violet,k)*line*pow(phase,7.)*(.25+1.47*transit)*open*smoothstep(.047,.26,r);
        return col;
      }
      void main(){
        vec3 ray=normalize(vRay);
        vec2 p=ray.xy/max(.33,-ray.z);
        vec3 base=vec3(.012,.019,.071);
        vec2 sky=p/(1.+length(p)*.39);
        float arrival=smoothstep(8.57,8.84,uTime);
        float dust=field(sky*5.74+.86*noise(sky*8.15));
        float nebula=exp(-abs(sky.y+.38*sky.x+.026+.19*(dust-.5))*6.);
        base+=mix(vec3(.45,.136,.629),vec3(.024,.516,.72),dust)*dust*nebula*.76;
        base+=stars(sky,42.)*.88+stars(sky,79.)*.62;
        if(uTime<5.)base=mix(.29*base+departure(p,ray),base,smoothstep(2.94,4.99,uTime));
        if(uTime>5.58&&arrival<1.)base=gate(base,p);
        if(arrival>0.){
          vec2 center=vec2(.389-.305*uPortrait,.116+.069*uPortrait);
          vec3 col=mix(vec3(.018,.056,.19),base,.93);
          col+=sun(p-center,.091-.031*uPortrait,vec3(.23,.629,1.),1.12);
          col+=vec3(.09,.31,.77)*exp(-length(p-center)*4.);
          col=ocean(col,p);
          base=mix(base,col,arrival);
        }
        gl_FragColor=vec4(base,1.);
      }
    `,
  });
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), m);
  sky.frustumCulled = false;
  sky.renderOrder = 99;
  return sky;
}

export class Ark {
  constructor(scene, x, z) {
    this.root = new T.Group();
    this.root.position.set(x, 0, z);
    scene.add(this.root);
    this.sky = skybox();
    this.root.add(this.sky);
    this.model = expedition(this.root);
    this.dust = new Spray(this.root, false, 96);
    this.energy = new Spray(this.root, true, 384);
    this.lamp = new T.PointLight(0x40b8ff, 1.3, 4, 1.45);
    this.root.add(this.lamp);
    this.flash = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: { power: { value: 0 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: 'uniform float power; void main(){gl_FragColor=vec4(.887,.98,1.,power);}',
      })
    );
    this.flash.frustumCulled = false;
    this.flash.renderOrder = 105;
    this.root.add(this.flash);
  }

  update(t) {
    const { root, sky, energy, dust, lamp, flash } = this;
    const { ship, wheel, pad, rails } = this.model;
    const aspect = (globalThis.innerWidth || 1600) / (globalThis.innerHeight || 900);
    const phone = 1 - fade(0.54, 1.09, aspect);
    sky.material.uniforms.uTime.value = t;
    sky.material.uniforms.uPortrait.value = phone;
    const wake = fade(0, 1.53, t),
      ascent = fade(1.42, 4.47, t),
      cruise = fade(3.21, 5.54, t);
    const align = fade(4.14, 6.42, t),
      jump = fade(7.11, 8.52, t),
      arrival = fade(8.69, 9.78, t);
    const reveal = fade(8.82, 11.86, t);
    flash.material.uniforms.power.value = fade(8.12, 8.65, t) * (1 - fade(8.69, 9.22, t));
    flash.visible = t > 8.12 && t < 9.22;

    // The pair of nacelles point downrange once clear of the launch cradle.
    const pos = ship.position;
    const climb = max(0, t - 1.42);
    pos.set(
      7.4 * cruise + 3.1 * ascent + 14 * reveal,
      1.731 + 0.038 * sin(3.2 * t) + 1.54 * min(4.6, climb) ** 2 + 0.994 * reveal,
      -1.72 * ascent - 5 * cruise - 21 * align - 44 * jump - 25 * arrival - 11 * reveal
    );
    ship.rotation.set(
      0.053 + 0.263 * ascent - 0.316 * align + 0.077 * reveal,
      -1.21 + 0.255 * cruise + 0.955 * align - 1.074 * reveal,
      0.014 * sin(2.46 * t) + 0.202 * cruise - 0.202 * align - 0.157 * sin(PI * reveal),
      'YXZ'
    );
    wheel.rotation.z = t * (0.168 + 0.34 * cruise) + 2.38 * jump;
    rails.position.y = 0.79 + 0.062 * sin(t * 4.44) + wake * 0.34;
    rails.rotation.y = t * 1.03 + ascent * 7.26;
    rails.scale.setScalar(0.977 + 0.64 * fade(0.87, 2.4, t));
    rails.visible = t < 4.2;
    pad.visible = t < 4.47;
    const liftPower = fade(0.06, 1.38, t) * (1 - fade(2.28, 3.54, t));
    const burn = fade(2.79, 3.61, t);
    lamp.position.set(pos.x, pos.y - 0.83, pos.z);
    lamp.intensity = (1.03 + 0.13 * cos(t * 19)) * (0.51 + liftPower * 1.8 + cruise * 0.71);
    dust.reset();
    energy.reset();
    if (t < 4.35) {
      const size = 2.14 + liftPower;
      energy.add(0, 1.03, 0, size, size * 0.46, 0, 0.126, 0.618, 1, 0.51 * liftPower);
      for (let i = 0; i < 80; i++) {
        const a = i * 2.399 + t * 0.816;
        const phase = (i * 0.417 + t * 0.66) % 1;
        const radius = 0.372 + 0.316 * (1 - phase);
        energy.add(
          cos(a) * radius,
          0.62 + phase * 1.54,
          sin(a) * radius,
          0.024,
          0.183 + 0.093 * phase,
          0,
          0.48,
          0.911,
          1,
          liftPower * (1 - phase)
        );
        const age = t - 1.22 - ((i * 0.765) % 1) * 1.63;
        if (age > 0) {
          const extent = 0.47 + age * (1.09 + 0.34 * sin(i * 19.16));
          const width = 0.39 + age * 1.77;
          dust.add(
            cos(a) * extent,
            0.24 + age * 0.191,
            sin(a) * extent,
            width,
            width * 0.71,
            a,
            0.53,
            0.74,
            1,
            0.38 * (1 - fade(0.31, 1.46, age))
          );
        }
      }
    }
    const thrust = 0.077 + 0.57 * burn + 0.431 * jump - 0.58 * arrival;
    const plume = vec(),
      flare = vec();
    for (const side of [-1, 0, 1]) {
      const x = side * 0.726,
        z = side ? 1.45 : 1.343;
      const diameter = side ? 0.31 : 0.612;
      flare
        .set(x, 0, z + 0.099)
        .applyQuaternion(ship.quaternion)
        .add(pos);
      energy.add(flare.x, flare.y, flare.z, diameter * 4, diameter * 4, 0, 0.062, 0.371, 1, thrust * 0.72);
      energy.add(flare.x, flare.y, flare.z, diameter * 6, 0.054, 0, 0.226, 0.771, 1, thrust * 0.68);
      for (let i = 0; i < 32; i++) {
        const f = i / 32;
        const width = diameter * (1.17 - 0.67 * f) * (0.95 + 0.099 * sin(39 * t - i * 0.71));
        plume
          .set(
            x + 0.021 * sin(i + t * 21) * f,
            0.021 * cos(i * 0.83 + t * 19) * f,
            z + f * (2.62 + diameter) * thrust
          )
          .applyQuaternion(ship.quaternion)
          .add(pos);
        energy.add(
          plume.x,
          plume.y,
          plume.z,
          width,
          width,
          0,
          0.18 + 0.27 * f,
          0.32 + 0.43 * (1 - f),
          1,
          thrust * pow(1 - f, 1.52) * 0.64
        );
      }
    }
    if (t > 5.04) {
      const tunnel = fade(5.04, 7.23, t) * (1 - fade(8.5, 9.07, t));
      for (let i = 0; i < 134; i++) {
        const f = (t * 0.64 + jump * 1.71 + i * 0.7879) % 1;
        const a = i * 2.399 + t * 0.26;
        const d = 1.42 + f * (2.98 + sin(i * 7.21) * 0.97);
        energy.add(
          pos.x + d * cos(a),
          pos.y + d * sin(a),
          pos.z - 4.3 + f * 7.83,
          0.012 + 0.034 * f,
          0.084 + f * 0.79,
          a - PI / 2,
          0.36 + 0.29 * sin(i * 3.1),
          0.59,
          1,
          tunnel * fade(0, 0.15, f) * (1 - fade(0.78, 1, f))
        );
      }
    }
    dust.flush();
    energy.flush();

    // Track the broadside, then settle behind the colony ring as it enters
    // the aperture. Pull back again as Lyra lights the last flyby.
    const cameraSweep = fade(0, 2.16, t),
      orbit = fade(2.14, 4.31, t);
    const yaw = 0.742 - 0.556 * cameraSweep - 0.616 * orbit + 0.43 * align - 0.097 * reveal;
    const distance =
      (4.646 -
        0.728 * cameraSweep +
        0.731 * orbit +
        0.82 * align +
        6.78 * jump -
        7.43 * arrival +
        0.89 * reveal) *
      (1 + phone * (1.282 - 0.708 * align + 0.482 * reveal)) *
      max(1, 0.452 / aspect);
    const height =
      0.883 -
      0.563 * cameraSweep -
      1.35 * orbit +
      1.03 * align +
      0.162 * reveal +
      1.408 * phone * (1 - orbit);
    const target = pos.clone().add(root.position);
    target.y += -0.26 * (1 - cameraSweep) - 0.22 * ascent + 0.22 * align + (-0.112 + 0.478 * phone) * reveal;
    target.x += (0.84 - 0.798 * phone) * reveal;
    const position = target.clone().add(vec(distance * sin(yaw), height, distance * cos(yaw)));
    const vibration = 0.013 * jump * (1 - arrival) + 0.009 * liftPower;
    position.x += vibration * sin(58 * t);
    position.y += vibration * cos(53 * t);
    return { position, target };
  }

  dispose() {
    this.root.removeFromParent();
    // The pad comes from the regular model cache and owns no disposable assets.
    this.model.pad.removeFromParent();
    const resources = new Set();
    this.root.traverse((node) => {
      if (node.material) resources.add(node.material);
      if (node.geometry) resources.add(node.geometry);
      if (node.isLight) resources.add(node);
    });
    for (const res of resources) res.dispose();
    this.root.clear();
  }
}
