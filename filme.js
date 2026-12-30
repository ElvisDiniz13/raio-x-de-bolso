// Revelação da "radiografia" na placa de vídeo (WebGL2).
// Junta quatro imagens: câmera, câmera desfocada, tecido mole e ossos.

const FRAG = `#version 300 es
precision highp float;
in vec2 v; out vec4 cor;
uniform sampler2D V, B, F, O, X;   // X = peças de radiografia real já encaixadas
uniform vec2 px;          // tamanho de um pixel
uniform float t, k, tem, media, desvio;
uniform int estilo;
uniform vec4 lente;       // centro e meia-largura/altura; z<=0 = tela toda
float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
float V_(vec2 d){ return lum(texture(V, v+d*px).rgb); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float borrado(sampler2D s, float r){
  float a=texture(s,v).r*2., w=2.;
  for(int i=0;i<12;i++){ float g=float(i)*2.39996, q=sqrt((float(i)+.5)/12.)*r; a+=texture(s,v+vec2(cos(g),sin(g))*q*px).r; w+=1.; }
  return a/w; }
vec3 rampa(float d){
  if(estilo==1) return mix(vec3(.93,.94,.93), vec3(.04,.05,.06), pow(d,.9));
  if(estilo==2) return mix(mix(vec3(.0,.02,.16),vec3(.05,.32,.85),smoothstep(0.,.5,d)), vec3(.9,.98,1.), smoothstep(.42,.95,d));
  if(estilo==3){ // esteira de aeroporto: orgânico laranja, denso azul
    vec3 c=mix(vec3(.97,.97,.94), vec3(.98,.68,.25), smoothstep(.04,.34,d));
    c=mix(c, vec3(.35,.62,.24), smoothstep(.38,.55,d));
    return mix(c, vec3(.06,.16,.5), smoothstep(.56,.8,d)); }
  return mix(mix(vec3(.008,.012,.017), vec3(.37,.42,.455), smoothstep(0.,.55,d)), vec3(.97,.985,.98), smoothstep(.4,1.,d)); }
void main(){
  vec3 real=texture(V,v).rgb;
  float L=lum(real), Lb=lum(texture(B,v).rgb);
  vec2 g=vec2(V_(vec2(1.6,0))-V_(vec2(-1.6,0)), V_(vec2(0,1.6))-V_(vec2(0,-1.6)));
  float borda=smoothstep(.03,.4,length(g));
  // ambiente: o que é mais escuro que a média parece mais denso
  float amb=clamp(.1+(media-Lb)/desvio*.08,.0,.32)+borda*.34+abs(L-Lb)*.35;
  amb*=tem;
  float f=borrado(F,9.);
  float contorno=smoothstep(.12,.42,f)*(1.-smoothstep(.42,.8,f));
  vec2 w=vec2(v.x,1.-v.y);
  float x=texture(X,w).r, o=texture(O,v).r*.8, halo=borrado(O,7.);
  x=x*x*.35+x*.8; o=1.-(1.-o)*(1.-min(x,1.));
  float carne=f*(.30-.17*k)+contorno*(.11-.05*k)+f*(L-Lb)*.16*tem+f*(n2(v/px*.02)-.5)*.05;
  float d=mix(amb*(1.-.55*k), amb*.13, smoothstep(.1,.6,f))+carne+o*(1.15+.75*k)+halo*.1;
  d=1.-exp(-d*1.55);
  vec2 q=v-.5; d*=1.-dot(q,q)*.45;
  d+=(h(v/px+fract(t)*91.)-.5)*.055+(n2(v/px*.5+fract(t*.7)*50.)-.5)*.03;
  d+=.03*exp(-pow((fract(t*.16)*1.3-.15-v.y)*22.,2.));  // varredura
  vec3 c=rampa(clamp(d,0.,1.));
  if(lente.z>0.){
    vec2 e=abs(v-lente.xy)-lente.zw; e/=px; float s=length(max(e,0.))+min(max(e.x,e.y),0.);
    vec3 fora=real*.82; float sombra=exp(-max(s,0.)*.05)*.5;
    c=mix(c, vec3(.86,.93,.96), smoothstep(7.,5.5,abs(s-1.)));
    c=mix(c, fora*(1.-sombra), smoothstep(6.,8.,s));
  }
  cor=vec4(c,1.);
}`;
// Passo 1: encaixa as peças numa imagem só; sobreposições somam densidade como no filme.
const FP = `#version 300 es
precision mediump float; in vec3 q; uniform sampler2D T; out vec4 cor;
void main(){ float d=texture(T,q.xy).r*q.z; cor=vec4(d,d,d,d); }`;
const VP = `#version 300 es
in vec2 p; in vec3 m; uniform vec2 tam; out vec3 q; void main(){ q=m; gl_Position=vec4(p.x/tam.x*2.-1., 1.-p.y/tam.y*2., 0, 1); }`;
const VERT = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=vec2(p.x*.5+.5,.5-p.y*.5); gl_Position=vec4(p,0,1); }`;

function criarFilme(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const programa = (vs, fs) => {
    const p = gl.createProgram();
    for (const [tp, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(tp); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); return p;
  };
  const pp = programa(VP, FP), vaoP = gl.createVertexArray(), bufP = gl.createBuffer(), tamP = gl.getUniformLocation(pp, 'tam');
  gl.bindVertexArray(vaoP); gl.bindBuffer(gl.ARRAY_BUFFER, bufP);
  for (const [n, k, o] of [['p', 2, 0], ['m', 3, 8]]) { const l = gl.getAttribLocation(pp, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 20, o); }
  const pecas = {}; // carrega as radiografias
  for (const n in CHAPAS) {
    const im = new Image(); im.onload = () => {
      const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      for (const [q, w] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, q, w);
      pecas[n] = x;
    }; im.src = 'chapas/' + n + '.jpg';
  }
  const alvo = gl.createTexture(), fbo = gl.createFramebuffer(); let aw = 0, ah = 0;
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, alvo);
  for (const [q, w] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, q, w);

  const pr = programa(VERT, FRAG), vao = gl.createVertexArray(); gl.useProgram(pr); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(pr, n), U = {};
  for (const n of ['px', 't', 'k', 'tem', 'media', 'desvio', 'estilo', 'lente']) U[n] = u(n);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const tex = ['V', 'B', 'F', 'O'].map((n, i) => {
    const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x);
    for (const [q, w] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, q, w);
    gl.uniform1i(u(n), i); return x;
  });
  gl.uniform1i(u('X'), 4);
  return (fontes, lote, o) => {
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, alvo);
    if (aw !== canvas.width || ah !== canvas.height) { aw = canvas.width; ah = canvas.height; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, aw, ah, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, alvo, 0);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.viewport(0, 0, aw, ah); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(pp); gl.bindVertexArray(vaoP); gl.bindBuffer(gl.ARRAY_BUFFER, bufP); gl.uniform2f(tamP, aw, ah); gl.uniform1i(gl.getUniformLocation(pp, 'T'), 5);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.activeTexture(gl.TEXTURE5);
    for (const [n, v] of lote) if (pecas[n] && v.length) { gl.bindTexture(gl.TEXTURE_2D, pecas[n]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, v.length / 5); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(pr); gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, alvo);
    gl.viewport(0, 0, canvas.width, canvas.height);
    fontes.forEach((s, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s); });
    gl.uniform2f(U.px, 1 / canvas.width, 1 / canvas.height);
    gl.uniform1f(U.t, o.t % 1000); gl.uniform1f(U.k, o.k); gl.uniform1f(U.tem, o.tem); gl.uniform1f(U.media, o.media); gl.uniform1f(U.desvio, o.desvio);
    gl.uniform1i(U.estilo, o.estilo); gl.uniform4f(U.lente, ...o.lente);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
