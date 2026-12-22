/* Live 3-D cut-away of the tubular reactor, ray-cast in one fragment shader (no libraries).
   Rate field: PFR design equation scaled to the CFD outlet (turbulent) and x/u(r) streamlines (laminar). */
window.Reactor = function (cv, onframe) {
  'use strict';
  var gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  var VS = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = `#version 300 es
precision highp float;
uniform vec2 uRes,uTan,uOff;uniform vec3 uC,uF,uX,uU;
uniform float uR,uLam,uMesh,uDisc,uOpen,uT,uTime,uPx,uPr,uProbe,uFlow;
out vec4 o;
const float H=2.7,TAU=113.178;const vec3 INK=vec3(.086,.043,.149);
vec3 inf(float t){t=clamp(t,0.,1.)*7.;vec3 c=vec3(0.,0.,.016);
 c=mix(c,vec3(.157,.043,.325),clamp(t,0.,1.));c=mix(c,vec3(.396,.082,.431),clamp(t-1.,0.,1.));
 c=mix(c,vec3(.624,.165,.388),clamp(t-2.,0.,1.));c=mix(c,vec3(.831,.282,.259),clamp(t-3.,0.,1.));
 c=mix(c,vec3(.961,.490,.082),clamp(t-4.,0.,1.));c=mix(c,vec3(.980,.757,.153),clamp(t-5.,0.,1.));
 return mix(c,vec3(.988,1.,.643),clamp(t-6.,0.,1.));}
float Xb(float t){float e=exp(-.01148*t);return 3.*(1.-e)/(3.-e);}
float rt(float X){return .328*(1.-X)*(3.-X);}
vec3 field(float x,float r){
 float z=clamp((x+H)/(2.*H),0.,1.);vec3 W=vec3(.13,.19,.33);
 float X=Xb(TAU*z)*(1.-.0101*z),w=max(0.,(r-.6)/.4);X+=(1.-X)*.15*w*w*smoothstep(0.,.06,z);
 vec3 a=mix(W,inf(rt(X)),smoothstep(-2.5,2.5,uT-TAU*z));
 float tr=TAU*z/(2.*max(0.,1.-r*r)+2e-3);
 vec3 b=mix(W,inf(rt(Xb(tr))),smoothstep(-2.,2.,uT-tr));
 return mix(a,b,uLam);}
float gl1(float v){float f=fwidth(v);return (1.-smoothstep(.4,1.5,abs(fract(v-.5)-.5)/max(f,1e-5)))*smoothstep(.55,.2,f);}
float grid(vec2 q){float m=max(abs(q.x),abs(q.y));
 if(m<.5)return max(gl1(q.x*8.),gl1(q.y*8.));
 float r=length(q),e=.5*r/m,s=(r-e)/(1.-e);
 return max(gl1(sqrt(max(s,0.))*5.),gl1(atan(q.x,q.y)*5.0929581789));}
void main(){
 vec2 uv=(gl_FragCoord.xy/uRes*2.-1.)+uOff;
 vec3 d=normalize(uF+uv.x*uTan.x*uX+uv.y*uTan.y*uU),c=uC,p;
 float best=1e9,ga=0.,sp=0.,R=uR,op=1.-uOpen;vec3 col=INK;
 float A=d.y*d.y+d.z*d.z,B=c.y*d.y+c.z*d.z,C=c.y*c.y+c.z*c.z-R*R,D=B*B-A*C;
 vec3 L=normalize(vec3(-.35,.8,.55));float g1=-1.,g2=-1.;
 if(D>0.){float s=sqrt(D);
  for(int i=0;i<2;i++){float t=(-B+(i==0?-s:s))/A;p=c+d*t;if(t<0.||abs(p.x)>H)continue;
   bool up=p.y>0.;if(i==0&&up)g1=t;if(i==1&&up)g2=t;
   if((!up||op>.99)&&t<best){best=t;vec3 n=vec3(0.,p.yz/R);if(i==1)n=-n;
    vec3 k=field(p.x,1.);
    k=mix(k,vec3(.36,.33,.44),up?1.:op);
    if(uMesh>0.){float g=max(gl1(p.x*11.),gl1(atan(p.y,p.z)*5.0929581789));k=mix(k,vec3(1.),g*.4*uMesh);}
    col=k*(.72+.34*max(0.,dot(n,L)))+(up?.22*pow(max(0.,dot(reflect(d,n),L)),24.):0.);}}}
 if(op>.01&&op<=.99&&g1>0.){ga+=op;}
 for(int i=0;i<2;i++){float x=i==0?-H:H,t=(x-c.x)/d.x;p=c+d*t;float r=length(p.yz)/R;
  if(t>0.&&t<best&&r<1.&&(p.y<0.||op>.99)){best=t;col=field(x,r);if(uMesh>0.)col=mix(col,vec3(1.),grid(p.zy/R)*.5*uMesh);}}
 {float t=-c.y/d.y;p=c+d*t;float r=abs(p.z)/R;
  if(t>0.&&t<best&&abs(p.x)<H&&r<1.&&op<.99){best=t;col=field(p.x,r);
   if(uFlow>0.){float q=p.z/R*7.5,id=floor(q),ce=(id+.5)/7.5,h=fract(sin(id*91.7+3.)*4375.5);
    float u=mix(1.32*pow(max(1.-abs(ce),0.),.2),2.*(1.-ce*ce),uLam);
    float f=fract((p.x+H)*.55-u*uTime*.42+h);
    float s=pow(f,14.)*smoothstep(.5,.12,abs(fract(q)-.5))*smoothstep(H,H-.12,abs(p.x));
    col=mix(col,vec3(1.),s*.62*uFlow);}
   if(uMesh>0.)col=mix(col,vec3(1.),max(gl1(p.x*11.),gl1(sign(p.z)*sqrt(r)*8.))*.45*uMesh);}}
 if(uDisc>.01&&op<.99)for(int i=1;i<5;i++){float x=-H+float(i)*H*.5,t=(x-c.x)/d.x;p=c+d*t;float r=length(p.yz)/R;
  if(t>0.&&t<best&&p.y>0.&&r<uDisc){best=t;col=field(x,r)*1.06;if(uMesh>0.)col=mix(col,vec3(1.),grid(p.zy/R)*.5*uMesh);
   float f=fwidth(r);col=mix(col,vec3(1.),smoothstep(uDisc-3.*f,uDisc-f,r)*.5);}}
 vec3 q=vec3(uPx,.0,uPr*R);
 if(uProbe>.5){vec3 m=c-q;float b=dot(m,d),k=dot(m,m)-b*b,rr=.03*.5*(1.+R);rr*=2.8;
  if(k<rr*rr&&-b<best+.2){best=min(best,-b-.2);col=k<rr*rr*.45?vec3(1.):INK;}}
 for(int i=0;i<2;i++){float t=i==0?g2:g1;if(t<0.||t>best||op>.99)continue;p=c+d*t;vec3 n=vec3(0.,p.yz/R);if(i==0)n=-n;
  float fr=pow(1.-abs(dot(n,d)),2.5);float a=.07+.5*fr+op*.9*float(i);
  col=mix(col,mix(vec3(.72,.70,.86),vec3(.36,.33,.44),op),min(a,1.));
  col+=pow(max(0.,dot(reflect(d,n),L)),40.)*.55;
  if(uMesh>0.)col=mix(col,vec3(1.),max(gl1(p.x*11.),gl1(atan(p.y,p.z)*5.0929581789))*.13*uMesh);
  if(uProbe>.5){float f=t*uTan.x*2./uRes.x;col=mix(col,vec3(1.),(1.-smoothstep(f,f*3.,abs(p.x-uPx)))*.85);}
  float e=smoothstep(H-.045,H-.03,abs(p.x));col=mix(col,vec3(.86,.84,.94),e*.75);}
 o=vec4(col,1.);}`;
  function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }
  var P = gl.createProgram(), U = {};
  try {
    gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P));
  } catch (e) { console.error(e); return null; }
  gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  function u(n) { return U[n] || (U[n] = gl.getUniformLocation(P, n)); }

  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, H = 2.7;
  var goal = { yaw: 38, pitch: 24, R: .5, lam: 0, mesh: 0, disc: 1, open: 1, zoom: 1, px: 0, pr: 0, probe: 0 }, s = {}, k;
  for (k in goal) s[k] = goal[k];
  var T = 1e7, playing = false, loop = false, time = 0, last = 0, raf = 0, active = true, sway = true, rest = 0, cam;

  function camera(asp) {
    var y = (s.yaw + (sway && !calm ? Math.sin(time * .35) * 4 : 0)) * Math.PI / 180, p = s.pitch * Math.PI / 180;
    var c = [-Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], f = [-c[0], -c[1], -c[2]];
    var n = Math.hypot(f[2], f[0]), x = [-f[2] / n, 0, f[0] / n], up = [x[1] * f[2] - x[2] * f[1], x[2] * f[0] - x[0] * f[2], x[0] * f[1] - x[1] * f[0]];
    var tv = .34, th = tv * asp, lo = 2, hi = 90, D, b, i;
    function box(D) {
      var m = [9, -9, 9, -9];
      for (var i = 0; i < 16; i++) {
        var a = (i >> 1) * Math.PI / 4, q = [i & 1 ? H : -H, Math.cos(a) * s.R, Math.sin(a) * s.R], v = [q[0] - c[0] * D, q[1] - c[1] * D, q[2] - c[2] * D];
        var w = dot(v, f); if (w < .2) return null;
        var X = dot(v, x) / w / th, Y = dot(v, up) / w / tv;
        m = [Math.min(m[0], X), Math.max(m[1], X), Math.min(m[2], Y), Math.max(m[3], Y)];
      } return m;
    }
    for (i = 0; i < 18; i++) { D = (lo + hi) / 2; b = box(D); if (!b || b[1] - b[0] > 1.72 || b[3] - b[2] > 1.3) lo = D; else hi = D; }
    D = hi; b = box(D);
    var z = s.zoom; // zoom in towards the inlet end
    cam = { c: [c[0] * D, c[1] * D, c[2] * D], f: f, x: x, u: up, tan: [th / z, tv / z], off: [((b[0] + b[1]) / 2 * (2 - z) + b[0] * (z - 1) * .62) * z, ((b[2] + b[3]) / 2 * (2 - z) + (b[2] * .55) * (z - 1)) * z] };
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function project(q) {
    var v = [q[0] - cam.c[0], q[1] - cam.c[1], q[2] - cam.c[2]], w = dot(v, cam.f);
    return [((dot(v, cam.x) / w / cam.tan[0] - cam.off[0]) * .5 + .5) * cv.clientWidth, (.5 - (dot(v, cam.u) / w / cam.tan[1] - cam.off[1]) * .5) * cv.clientHeight];
  }
  function draw() {
    var r = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); camera(w / h);
    gl.uniform2f(u('uRes'), w, h); gl.uniform2fv(u('uTan'), cam.tan); gl.uniform2fv(u('uOff'), cam.off);
    gl.uniform3fv(u('uC'), cam.c); gl.uniform3fv(u('uF'), cam.f); gl.uniform3fv(u('uX'), cam.x); gl.uniform3fv(u('uU'), cam.u);
    [['uR', s.R], ['uLam', s.lam], ['uMesh', s.mesh], ['uDisc', s.disc], ['uOpen', s.open], ['uT', T], ['uTime', time], ['uPx', s.px], ['uPr', s.pr], ['uProbe', s.probe], ['uFlow', calm ? 0 : 1 - s.mesh]].forEach(function (a) { gl.uniform1f(u(a[0]), a[1]); });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (onframe) onframe(project, s, T, playing);
  }
  function step(ts) {
    raf = 0; if (!active || document.hidden) { last = 0; return; }
    var dt = last ? Math.min(.05, (ts - last) / 1000) : .016; last = ts; time += dt;
    for (var k in goal) s[k] += (goal[k] - s[k]) * (k === 'px' || k === 'pr' ? 1 : 1 - Math.exp(-dt * 5));
    if (playing) { if (rest > 0) { rest -= dt; if (rest <= 0) T = -4; } else { T += dt * 28; if (T > 240) { if (loop) rest = 1.2; else { playing = false; T = 1e7; } } } }
    draw(); raf = requestAnimationFrame(step);
  }
  function kick() { if (calm && !playing) { for (var k in goal) s[k] = goal[k]; draw(); } else if (!raf) raf = requestAnimationFrame(step); }
  document.addEventListener('visibilitychange', kick); addEventListener('resize', kick);
  var api = {
    set: function (o) { for (var k in o) goal[k] = o[k]; kick(); },
    play: function (l) { playing = true; loop = !!l && !calm; T = -4; rest = 0; kick(); },
    steady: function () { playing = false; T = 1e7; kick(); },
    playing: function () { return playing; }, time: function () { return T; },
    active: function (v) { active = v; last = 0; if (v) kick(); },
    sway: function (v) { sway = v; }, goal: goal,
    still: function (t) { calm = true; if (t != null) { T = t; playing = false; } kick(); }
  };
  // drag to turn
  var g = null;
  cv.addEventListener('pointerdown', function (e) { g = [e.clientX, e.clientY, goal.yaw, goal.pitch]; sway = false; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
  cv.addEventListener('pointermove', function (e) { if (!g) return; api.set({ yaw: Math.max(-75, Math.min(75, g[2] - (e.clientX - g[0]) * .35)), pitch: Math.max(4, Math.min(70, g[3] + (e.clientY - g[1]) * .3)) }); });
  ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { g = null; }); });
  return api;
};
