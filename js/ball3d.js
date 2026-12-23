// Gerçek zamanlı 3D yumak (WebGL). Işıklandırılmış küre, üst üste sarılmış iplik bantları,
// her ipte büküm izleri. t saniyesine göre: yumak sarılarak büyür, dönerek yavaşlar.
export function startBall3D(canvas, opts = {}) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision highp float;
uniform vec2 uRes; uniform float uR, uReveal, uSpin, uTilt;
vec3 AX(int i){ if(i==0) return normalize(vec3(-0.3,0.2,0.95)); if(i==1) return normalize(vec3(0.9,-0.2,0.6));
 if(i==2) return normalize(vec3(0.05,-0.3,1.)); if(i==3) return normalize(vec3(0.6,0.75,-0.3)); if(i==4) return normalize(vec3(-0.7,0.8,0.5));
 if(i==5) return normalize(vec3(1.,0.35,0.2)); return normalize(vec3(0.15,1.,0.25)); }
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s, 0.,1.,0., s,0.,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0., 0.,c,s, 0.,-s,c);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec2 uv=(gl_FragCoord.xy-0.5*uRes)/(0.5*uRes.y);
  vec2 d=uv/uR; float r2=dot(d,d);
  float px=2.0/uRes.y/uR;
  float rr=sqrt(r2);
  float fuzz=(hash(floor(gl_FragCoord.xy/2.))-.5)*1.6*px;
  float alpha=clamp((1.-rr+fuzz)/(1.6*px),0.,1.);
  if(alpha<=0.){gl_FragColor=vec4(0.);return;}
  vec3 P=vec3(d, sqrt(max(1.-r2,0.)));
  mat3 R=rotX(uTilt)*rotY(uSpin);
  vec3 Q=R*P;
  // en üstteki bandı bul (6 = en üst)
  int top=-1; float topLat=0.; float topBw=1.; float shadow=0.; vec3 topA=vec3(0.,1.,0.); float topI=0.; float topAng=0.;
  for(int k=6;k>=0;k--){
    vec3 a=AX(k);
    float lat=dot(Q,a);
    vec3 e1=normalize(cross(a,vec3(.3,.9,.1))); vec3 e2=cross(a,e1);
    float ang=atan(dot(Q,e2),dot(Q,e1));
    float fk=float(k);
    float rev=clamp(uReveal-fk,0.,1.);
    float bw=(k==0?1.2:(0.30+0.07*mod(fk*5.,3.)))*(1.+.08*sin(ang*3.+fk))*rev;
    float dist=abs(lat)-bw;
    if(top<0){
      if(dist<0.){top=k;topLat=lat;topBw=bw;topA=a;topI=fk;topAng=ang;}
      else shadow+= (1.-smoothstep(0.,0.07,dist))*0.22*rev;
    }
  }
  vec3 col; vec3 N=P;
  vec3 yarn=vec3(0.965,0.937,0.902);
  if(top<0){ col=yarn*0.55; }
  else{
    float n=20.+3.*mod(topI,3.);
    float f=topLat*n+.15*sin(topAng*2.+topI);
    float fr=fract(f);
    float h=sin(3.14159*fr);
    vec3 tA=normalize(topA-dot(topA,Q)*Q);
    vec3 No=normalize(Q - tA*cos(3.14159*fr)*0.42);
    N=No*R; // nesne -> görünüm (R ortonormal)
    float groove=0.70+0.30*sqrt(h);
    float fib=hash(gl_FragCoord.xy)*0.08-0.04;
    float twist=0.5+0.5*sin(topAng*n*2.4+fr*12.566);
    float edge=smoothstep(topBw-0.05,topBw,abs(topLat)); // bandın kenarı hafif kalkık
    col=yarn*groove*(0.93+0.07*twist+fib)*(1.-0.12*edge);
  }
  vec3 L=normalize(vec3(-0.45,0.6,0.66)); vec3 H=normalize(L+vec3(0.,0.,1.));
  float lam=max(dot(N,L),0.); float big=max(dot(P,L),0.);
  float spec=pow(max(dot(N,H),0.),12.)*0.10;
  float ao=1.-shadow;
  vec3 c=col*(0.52+0.55*lam)*mix(0.72,1.06,big)*ao + spec*ao;
  // mercan zeminden alttan yansıyan sıcak ışık + kenar ışığı
  c+=vec3(1.,.45,.32)*0.20*pow(1.-P.z,2.)*(0.6-0.4*P.y);
  c*=1.-0.18*pow(1.-P.z,3.);
  gl_FragColor=vec4(c*alpha,alpha);
}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  const uRes = U('uRes'), uR = U('uR'), uRev = U('uReveal'), uSpin = U('uSpin'), uTilt = U('uTilt');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const size = () => { const w = Math.round(canvas.clientWidth * dpr); if (canvas.width !== w) { canvas.width = w; canvas.height = w; } gl.viewport(0, 0, w, w); };
  const clamp = x => Math.max(0, Math.min(1, x));
  const eOut = (x, p = 3) => 1 - Math.pow(1 - clamp(x), p);
  let t0 = null, raf = 0, stopped = false;
  const clock = opts.clock || (() => performance.now());
  function frame() {
    if (stopped) return;
    const now = clock(); if (t0 === null) t0 = now; const t = (now - t0) / 1000;
    size();
    const g = eOut(t / 1.25, 3);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uR, 0.8 * (0.32 + 0.68 * g));
    gl.uniform1f(uRev, 0.6 + 6.6 * eOut(t / 1.15, 2));
    gl.uniform1f(uSpin, -0.35 + 6.2 * eOut(t / 1.5, 4) + 0.12 * t);
    gl.uniform1f(uTilt, 0.25 - 0.25 * eOut(t / 1.5, 3));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!opts.manual) raf = requestAnimationFrame(frame);
  }
  frame();
  return { stop() { stopped = true; cancelAnimationFrame(raf); }, frame };
}
