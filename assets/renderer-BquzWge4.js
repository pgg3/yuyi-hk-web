var e=`#version 300 es
precision highp float;
out vec2 uv;
void main(){
  uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(uv*2.-1.,0.,1.);
}
`;async function t(e,t,n,r){let i=e.createProgram();for(let[r,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(r);e.shaderSource(t,a),e.compileShader(t),e.attachShader(i,t),e.deleteShader(t)}if(e.linkProgram(i),r)for(;!e.isContextLost()&&!e.getProgramParameter(i,r.COMPLETION_STATUS_KHR);)await new Promise(requestAnimationFrame);if(e.isContextLost())throw Error(`WebGL context lost`);if(!e.getProgramParameter(i,e.LINK_STATUS))throw Error(e.getAttachedShaders(i).map(t=>e.getShaderInfoLog(t)).join(`
`)+e.getProgramInfoLog(i));let a={};for(let t=0;t<e.getProgramParameter(i,e.ACTIVE_UNIFORMS);++t){let{name:n}=e.getActiveUniform(i,t);a[n]=e.getUniformLocation(i,n)}return()=>(e.useProgram(i),a)}function n(e,t,n){let r=new Float32Array((t+1)*(n+1)*2),i=new Uint16Array(t*n*6),a=0;for(let e=0;e<=n;e++)for(let o=0;o<=t;o++){let s=e*(t+1)+o;if(r[s*2]=o/t,r[s*2+1]=e/n,o<t&&e<n){let e=s+t+1;i.set([s,e,e+1,s,e+1,s+1],a),a+=6}}let o=e.createVertexArray();return e.bindVertexArray(o),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,r,e.STATIC_DRAW),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),e.enableVertexAttribArray(0),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ELEMENT_ARRAY_BUFFER,i,e.STATIC_DRAW),e.bindVertexArray(null),{vao:o,count:i.length,points:r.length/2}}async function r(r,i,a){let o=r.getContext(`webgl2`,{alpha:!0,antialias:!1,depth:!1,powerPreference:`high-performance`});if(!o)return null;let s=o.getExtension(`KHR_parallel_shader_compile`),[c,l,u]=await Promise.all([t(o,`#version 300 es
precision highp float;
layout(location=0) in vec2 uv;
uniform sampler2D plate;
uniform vec4 box;
uniform vec2 viewport, tilt;
uniform vec3 lens;
uniform float time, tower, cloud, pixelRatio;
uniform bool points, inspect;
uniform vec4 samples;
uniform float density, sweep;
out vec2 st;
out vec4 dust;
out float depth;

float hash(vec2 p){
  vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
float dome(vec2 p, vec2 center, vec2 size){
  vec2 d=(p-center)/size;
  return sqrt(max(0.,1.-dot(d,d)));
}
// A shallow relief in model space. Each shell has a different radius and depth.
float shell(vec2 p){
  if(tower>.5){
    float mast=dome(p,vec2(.5,.4),vec2(.172,2.));
    float foot=dome(p,vec2(.49,.915),vec2(.53,.15));
    return max(.24*mast,.43*foot);
  }
  float mask=dome(p,vec2(.5,.075),vec2(.217,.106));
  float torso=dome(p,vec2(.5,.305),vec2(.38,.143));
  float arms=dome(vec2(abs(p.x-.5),p.y),vec2(.408,.33),vec2(.093,.25));
  float base=dome(p,vec2(.5,.925),vec2(.435,.132));
  return max(max(.29*mask,.26*torso),max(.2*arms,.47*base));
}
void main(){
  st=uv;
  if(inspect){
    float id=float(gl_VertexID);
    vec2 grid=(vec2(mod(id,samples.x),floor(id/samples.x))+.5)/samples.xy;
    st=vec2(grid.x,mix(samples.z,samples.w,grid.y));
  }
  depth=shell(st);
  vec3 pos=vec3((st-.5)*box.zw,box.z*depth);
  pos.xy+=tilt*pos.z;
  dust=vec4(0.);
  if(points && !inspect){
    vec4 c=textureLod(plate,uv,1.);
    if(c.a<.25){ gl_Position=vec4(2.,2.,2.,1.);return; }
    float r=hash(uv), b=hash(uv.yx+.15), g=hash(uv+.709);
    float a=6.283185*(b+uv.y*.23)+time*.24;
    float radius=cloud*(.03+pow(g,3.)*.54);
    pos+=vec3(cos(a)*radius,sin(a)*radius*.51,cloud*(r-.5)*.84)*viewport.y;
    vec3 signal=mix(vec3(.69,1.,.16),vec3(.12,.88,1.),tower);
    dust=vec4(mix(c.rgb,signal,.4+.5*b),c.a*(.18+.78*r));
    gl_PointSize=pixelRatio*(.9+1.65*b+cloud*r*1.8);
  }
  if(inspect){
    vec4 c=textureLod(plate,st,1.);
    if(c.a<.28){ gl_Position=vec4(2.,2.,2.,1.);return; }
    float r=hash(st), b=hash(st.yx);
    float luma=dot(c.rgb,vec3(.21,.72,.07));
    float signal=exp(-abs(st.y-sweep)*54.);
    vec3 hue=mix(vec3(.72,1.,.22),vec3(.13,.85,1.),tower);
    vec3 tint=mix(vec3(.38,.59,.74),hue,.3+clamp(c.g-c.b,0.,.7));
    vec3 lit=mix(tint,vec3(.9,.98,1.),.5*luma+signal*.6);
    float energy=.43+luma*.54+r*.16+signal*.4;
    dust=vec4(lit*energy,.73+b*.27);
    pos.xy+=vec2(r-.5,b-.5)*(.5+(1.-density)*155.);
    pos.z+=box.z*(luma*.017+.016*r);
    gl_PointSize=clamp(box.z*pixelRatio/samples.x,1.3,4.)*(.88+.32*luma+.2*b+signal*.45);
  }
  // Perspective about the optical axis of the current macro shot.
  vec2 offset=box.xy+.5*box.zw+pos.xy-lens.xy;
  float z=pos.z-depth*box.z-dot(offset,tilt);
  vec2 screen=lens.xy+offset*lens.z/max(lens.z-z,.3*lens.z);
  gl_Position=vec4(screen/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}
`,`#version 300 es
precision highp float;
in vec2 st;
in vec4 dust;
in float depth;
uniform sampler2D plate;
uniform vec2 look;
uniform float time, tower, cloud, reveal, sweep, hero;
uniform bool points;
out vec4 frag;

// A stylised baggage scan for the portrait display. Drawn in local screen UVs.
float rounded(vec2 p, vec2 b, float r) {
  vec2 d=abs(p)-b+r;
  return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
}
vec3 scanDisplay(vec2 screen) {
  vec2 p=screen*vec2(1.,1.56);
  float beam=.47*sin(time*1.5);
  float delta=p.y-beam;
  vec2 cells=abs(fract(p*12.)-.5);
  float grid=step(.472,max(cells.x,cells.y));
  float brackets=abs(rounded(p,vec2(.403,.573),.015));
  float outline=abs(rounded(p,vec2(.231,.29),.049));
  float handle=abs(rounded(p+vec2(0.,.337),vec2(.086,.047),.01));
  float rib=abs(rounded(vec2(mod(p.x+.043,.086)-.043,p.y),vec2(.013,.22),.012));
  float body=min(min(outline,handle),max(rib,abs(p.x)-.19));
  float cursor=smoothstep(.33,.36,abs(p.x))*smoothstep(.46,.5,abs(p.y));
  vec3 glow=vec3(.23,.77,1.);
  vec3 c=glow*(.058+.04*grid+.8*cursor*(1.-smoothstep(.002,.009,brackets)));
  c+=glow*exp(-body*112.)*(.45+.55*exp(-abs(delta)*6.));
  c+=vec3(.76,.99,.22)*(.24*exp(-abs(delta)*10.)+.96*exp(-abs(delta)*290.));
  return c;
}
void main(){
  if(points){
    float a=(1.-smoothstep(.12,.5,length(gl_PointCoord-.5)))*dust.a*reveal;
    frag=vec4(dust.rgb*a,a);
    return;
  }
  vec4 base=texture(plate,st);
  if(base.a<.006) discard;
  vec3 color=base.rgb/max(base.a,.001);
  vec2 t=st-.5;
  vec3 beam=mix(vec3(.76,1.,.19),vec3(.23,.93,1.),tower);
  float side=clamp(abs(t.x)*2.,0.,1.);
  float spec=exp(-pow(abs(st.x-.28-look.x*.06+sin(time*.54)*.045+st.y*.36)*19.,2.));
  float shadow=1.-.53*pow(side,1.48);
  // Preserve highlights in the visor and sculpt the painted shells.
  color=pow(max(color,vec3(.0)),vec3(1.12))*vec3(.96,.995,1.02);
  float paint=smoothstep(.11,.56,color.g-color.b);
  color=mix(color,color*vec3(.94,1.02,.62),paint);
  color*=mix(.97,shadow,hero*.88);
  color+=vec3(.65,.85,1.)*spec*(.022+.23*depth);
  if(tower<.5){
    vec2 screen=(st-vec2(.5,.303))/vec2(.242,.117);
    if(max(abs(screen.x),abs(screen.y))<.5) color+=scanDisplay(screen)*(1.-hero);
    float eye=exp(-abs(st.y-.0799)*255.-pow(abs(st.x-.5)*7.,2.));
    color+=eye*vec3(.09,.52,1.)*(.83+.17*sin(time*2.));
  }else{
    color+=.11*vec3(.11,.95,1.)*smoothstep(.12,.58,color.g-color.r);
  }
  float laser=abs(st.y-sweep);
  float band=exp(-laser*72.);
  vec2 stepUV=vec2(.002,.00065);
  float rim=max(0.,base.a-min(texture(plate,st+stepUV).a,texture(plate,st-stepUV).a));
  color+=rim*(.3+band)*mix(vec3(.66,.79,.89),beam,band);
  color+=beam*(.27*band+exp(-laser*780.)*.82);
  color+=.08*beam*band*step(.45,fract(st.y*750.));
  float a=base.a*reveal;
  frag=vec4(color*a,a);
}
`,s),t(o,e,`#version 300 es
precision highp float;
uniform sampler2D inputTex;
uniform vec2 delta;
in vec2 uv;
out vec4 frag;

vec3 tap(float d){
  vec3 c=texture(inputTex,uv+delta*d).rgb;
  return delta.y==0.? c*smoothstep(.54,1.,max(c.g,c.b)) : c;
}
void main(){
  vec3 sum=.22703*tap(0.);
  sum+=.316216*(tap(1.384615)+tap(-1.384615));
  sum+=.07027*(tap(3.230769)+tap(-3.230769));
  frag=vec4(sum,1.);
}
`,s),t(o,e,`#version 300 es
precision highp float;
uniform sampler2D image, glow;
uniform vec2 viewport, look, eye, center;
uniform float time, tower, hero, stage, beamWidth;
in vec2 uv;
out vec4 frag;
float hash(vec2 p){
  vec3 q=fract(p.xyx*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float particles(vec2 q, float speed){
  q+=vec2(time*.055,time*-.12)*speed+look*.14*speed;
  vec2 id=floor(q);
  float r=hash(id);
  vec2 xy=fract(q)-.17-.65*vec2(r,hash(id+3.));
  return step(.68,r)*(.6+.4*sin(time*speed+r*63.))*exp(-dot(xy,xy)*(3900.-3500.*r));
}
void main(){
  vec2 p=vec2(uv.x,1.-uv.y);
  vec2 aspect=vec2(viewport.x/viewport.y,1.);
  vec2 q=(p-center)*aspect;
  vec3 accent=mix(vec3(.78,1.,.18),vec3(.25,.94,1.),tower);
  vec4 model=texture(image,uv);
  vec3 color=model.rgb;
  vec3 bloom=texture(glow,uv).rgb;
  float behind=1.-model.a;
  // Dust in two focal planes, moving through the softbox.
  vec2 s=p*aspect;
  float flecks=particles(s*21.,.76)+particles(s*12.,1.65)*.38;
  color+=behind*vec3(.84,.92,.99)*flecks*(.11+.38*exp(-dot(q,q)*5.));
  if(stage>.001){
    vec2 floorPos=vec2(q.x,(p.y-center.y)*4.);
    float d=length(floorPos);
    float ring=abs(d-.248);
    float angle=atan(floorPos.y,floorPos.x);
    float radar=exp(-6.*mod(time*1.27-angle,6.283185));
    float grid=pow(max(.0,cos(angle*80.)),8.)*smoothstep(.267,.271,d)*(1.-smoothstep(.278,.282,d));
    float disc=.22*exp(-ring*210.)+.07*exp(-ring*24.)+.16*grid;
    disc+=radar*.4*(1.-smoothstep(.23,.25,d));
    color+=behind*stage*accent*disc;
  }
  // Anamorphic flare, registered to the emitter in texture space.
  vec2 light=(p-eye)*aspect/max(beamWidth,.01);
  float halo=exp(-abs(light.y)*40.-abs(light.x)*6.);
  float ray=exp(-abs(light.y)*490.-abs(light.x)*4.);
  color+=(1.-tower)*vec3(.055,.39,1.)*(ray*.68+halo*.67)*smoothstep(.22,.62,beamWidth);
  color+=bloom*mix(.17,.105,hero);
  float grain=(hash(gl_FragCoord.xy)-.5)*.021;
  frag=vec4(max(vec3(0.),color+grain),model.a);
}
`,s)]),d=n(o,136,458),f=o.getParameter(o.MAX_TEXTURE_SIZE),p=(e,t=0)=>{o.activeTexture(o.TEXTURE0+t),o.bindTexture(o.TEXTURE_2D,e)};function m(e){let t=o.createTexture();return p(t),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,e?o.LINEAR_MIPMAP_LINEAR:o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),t}let h=i.map(()=>m(!0));function g(e,t){p(h[t]),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,o.RGBA,o.UNSIGNED_BYTE,e),o.generateMipmap(o.TEXTURE_2D)}if(await Promise.all(i.map(e=>e.decode())),i.some(e=>Math.max(e.naturalWidth,e.naturalHeight)>f))return null;i.forEach(g);let _=new Set;async function v(e){_.add(e);let t=new Image;t.fetchPriority=`low`,t.src=e===0?`/media/y7.webp`:`/media/u7.webp`;try{await t.decode();let n=Math.min(f,innerWidth<760?3200:5e3);if(t.naturalHeight>n){let r=await createImageBitmap(t,{resizeHeight:n,resizeQuality:`high`,premultiplyAlpha:`premultiply`});g(r,e),r.close()}else g(t,e);a()}catch{}}let y=[1,5,5].map(e=>({texture:m(!1),fbo:o.createFramebuffer(),scale:e})),b=1;return{resize:function(e,t){b=Math.min(devicePixelRatio,2,Math.sqrt(29e5/(e*t)),f/Math.max(e,t)),r.width=Math.round(e*b),r.height=Math.round(t*b);for(let e of y)if(e.w=Math.ceil(r.width/e.scale),e.h=Math.ceil(r.height/e.scale),p(e.texture),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,e.w,e.h,0,o.RGBA,o.UNSIGNED_BYTE,null),o.bindFramebuffer(o.FRAMEBUFFER,e.fbo),o.framebufferTexture2D(o.FRAMEBUFFER,o.COLOR_ATTACHMENT0,o.TEXTURE_2D,e.texture,0),o.checkFramebufferStatus(o.FRAMEBUFFER)!==o.FRAMEBUFFER_COMPLETE)throw Error(`Framebuffer unavailable`)},render:function(e,t,n){let{w:r,h:a,box:s,model:m,cloud:g,sweep:x,hero:S,stage:C,visible:w,density:T}=e,[E,D,O,k]=s,A=i[m].naturalHeight;!_.has(m)&&S===0&&w>0&&k*b>A&&f>A&&!navigator.connection?.saveData&&v(m);let[j,M,N]=y;o.bindFramebuffer(o.FRAMEBUFFER,j.fbo),o.viewport(0,0,j.w,j.h),o.clear(o.COLOR_BUFFER_BIT);let P=c();if(o.bindVertexArray(d.vao),p(h[m]),o.uniform4fv(P.box,s),o.uniform2f(P.viewport,r,a),o.uniform2fv(P.look,n),o.uniform2fv(P.tilt,e.tilt),o.uniform3fv(P.lens,e.lens),o.uniform1f(P.time,t),o.uniform1f(P.tower,m),o.uniform1f(P.hero,S),o.uniform1f(P.cloud,g),o.uniform1f(P.pixelRatio,b),o.uniform1f(P.sweep,x),o.uniform1f(P.density,T),o.uniform1i(P.inspect,0),o.uniform1i(P.points,0),o.uniform1f(P.reveal,w*(1-g)*(1-.93*T)),o.drawElements(o.TRIANGLES,d.count,o.UNSIGNED_SHORT,0),g>0&&(o.uniform1i(P.points,1),o.uniform1f(P.reveal,w*Math.min(g*3,1)),o.enable(o.BLEND),o.blendFunc(o.ONE,o.ONE_MINUS_SRC_ALPHA),o.drawArrays(o.POINTS,0,d.points),o.disable(o.BLEND)),T>0&&g<1){let e=Math.max(0,-D/k),t=Math.min(1,(a-D)/k),n=Math.min(480,Math.ceil(O*b/2.5)),r=Math.min(900,Math.ceil((t-e)*k*b/2.5));o.bindVertexArray(null),o.uniform4f(P.samples,n,r,e,t),o.uniform1i(P.points,1),o.uniform1i(P.inspect,1),o.uniform1f(P.reveal,T*w*(1-g)),o.enable(o.BLEND),o.blendFunc(o.ONE,o.ONE_MINUS_SRC_ALPHA),o.drawArrays(o.POINTS,0,n*r),o.disable(o.BLEND)}o.bindVertexArray(null);let F=l();o.viewport(0,0,M.w,M.h);for(let e of[M,N]){let t=e===M;o.bindFramebuffer(o.FRAMEBUFFER,e.fbo),p(t?j.texture:M.texture),o.uniform2f(F.delta,t?1.8/e.w:0,t?0:1.8/e.h),o.drawArrays(o.TRIANGLES,0,3)}o.bindFramebuffer(o.FRAMEBUFFER,null),o.viewport(0,0,j.w,j.h);let I=u();p(j.texture),p(N.texture,1),o.uniform1i(I.glow,1),o.uniform2f(I.viewport,r,a),o.uniform2fv(I.look,n),o.uniform1f(I.time,t),o.uniform1f(I.tower,m),o.uniform1f(I.hero,S),o.uniform1f(I.stage,C),o.uniform2f(I.center,(E+O*.5)/r,(D+k)/a);let[L,R]=e.project(.5,.0799,.29);o.uniform2f(I.eye,L/r,R/a),o.uniform1f(I.beamWidth,O/a*(1-g)*w),o.drawArrays(o.TRIANGLES,0,3)}}}export{r as createRenderer};