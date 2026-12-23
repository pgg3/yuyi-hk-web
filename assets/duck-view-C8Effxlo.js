import{t as e}from"./gl-program-DNAiUc9i.js";var t=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 color;
uniform vec3 origin;
uniform int link;
uniform vec3 pitchPivot, yawPivot, rollPivot, jawPivot;
uniform vec4 angles;
uniform vec3 camera;
uniform float aspect;
out vec3 p, n, eye;
out float occlusion;

// Rotate child parts first. The pivots are in the model's resting coordinate system.
vec3 rotate(vec3 v, vec3 a, float r) {
  return v*cos(r) + cross(a,v)*sin(r) + a*dot(a,v)*(1.-cos(r));
}
void hinge(vec3 pivot, vec3 axis, float angle) {
  p = pivot + rotate(p-pivot, axis, angle);
  n = rotate(n, axis, angle);
}
void main() {
  p = position + origin;
  n = normal;
  occlusion = color.r;
  if (link >= 4) hinge(jawPivot, vec3(1.,-.01,.005), angles.w);
  if (link >= 3) hinge(rollPivot, vec3(.005,-.0775,-.997), angles.z);
  if (link >= 2) hinge(yawPivot, vec3(0.,.997,-.0775), angles.y);
  if (link >= 1) hinge(pitchPivot, vec3(1.,0.,0.), angles.x);

  vec3 front = vec3(sin(camera.x)*cos(camera.y),sin(camera.y),cos(camera.x)*cos(camera.y));
  vec3 right = vec3(cos(camera.x),0.,-sin(camera.x));
  vec3 up = cross(front,right);
  vec3 rel = p - vec3(0.,.128,0.);
  eye = camera.z * front - rel;
  float depth = camera.z - dot(front,rel);
  gl_Position = vec4(4.16 * dot(right,rel) / aspect, 4.16 * dot(up,rel), 1.05 * depth - .2, depth);
}\r
`,n=`#version 300 es
precision highp float;
in vec3 p, n, eye;
in float occlusion;
uniform vec3 colorLinear;
uniform float metal, roughness, scan;
out vec4 fragColor;
void main() {
  vec3 N = normalize(n), V = normalize(eye);
  float edge = 1. - max(dot(N,V),0.);
  vec3 col;
  if (scan >= 0.) {
    float line = pow(.5 + .5*cos(p.y*1840.),7.);
    float d = abs(p.y - scan);
    float beam = .44*exp(-65.*d) + 1.5*exp(-1250.*d);
    float light = .32 + .22*max(dot(N,normalize(vec3(-.42,.8,.6))),0.);
    col = vec3(1.,.47,.05) * ((light+.26*line)*.36*occlusion + 1.65*edge*edge + beam)
        + vec3(1.,.89,.58)*pow(edge,10.) + vec3(.03,.043,.06)*occlusion;
  } else {
    vec3 L = normalize(vec3(-.42,.78,.55));
    vec3 R = reflect(-V,N);
    vec3 fill = normalize(vec3(.6,.18,.73));
    float direct = max(dot(N,L),0.);
    vec3 diffuse = vec3(.35,.36,.39) + vec3(.61,.59,.54)*direct
                 + vec3(.23,.25,.29)*max(dot(N,fill),0.) + .12*N.y;
    float shine = pow(max(dot(normalize(L+V),N),0.),3./(roughness*roughness));
    float box = smoothstep(.7,.94,R.y) + .6*smoothstep(.91,.99,abs(R.x));
    vec3 reflected = vec3(.8,.9,1.) * (.05 + box*.46) + vec3(shine*.75);
    col = colorLinear*diffuse*(1.-.55*metal) + reflected*mix(vec3(.045),colorLinear,metal);
    col += vec3(.77,.85,1.) * (.017 + .27*pow(edge,3.)) * max(N.y+.24,0.);
    col += vec3(.12,.062,.017) * smoothstep(.62,.97,dot(N,normalize(vec3(-.9,.1,-.5))));
    if (roughness < .23) {
      // A cool, small softbox reflected in the camera glass.
      float glint = pow(max(0.,dot(R,normalize(vec3(.12,.04,1.)))),150.);
      col = colorLinear*.56 + vec3(.014,.025,.04)*box + vec3(.65,.81,1.)*glint
          + vec3(.024,.042,.064)*pow(edge,2.);
    }
    col *= occlusion;
  }
  fragColor = vec4(pow(max(col,vec3(0.)),vec3(1./2.2)),1.);
}\r
`,r=[`pitch`,`yaw`,`roll`,`jaw`],i=Math.PI/180,a=(e,t,n)=>Math.min(n,Math.max(t,e));function o(e,t,n){let i=new DataView(n).getUint32(12,!0),a=JSON.parse(new TextDecoder().decode(new Uint8Array(n,20,i))),o=[];function s(t,r,o){let s=a.accessors[t],c=a.bufferViews[s.bufferView],l=new Uint8Array(n,28+i+(c.byteOffset||0),c.byteLength),u=r===null?e.ELEMENT_ARRAY_BUFFER:e.ARRAY_BUFFER;return e.bindBuffer(u,e.createBuffer()),e.bufferData(u,l,e.STATIC_DRAW),r!==null&&(e.enableVertexAttribArray(r),e.vertexAttribPointer(r,o,s.componentType,!!s.normalized,c.byteStride||0,s.byteOffset||0)),s}function c(n,i){let l=a.nodes[n],u=i.map((e,t)=>e+(l.translation?.[t]||0)),d=r.indexOf(l.name)+1;d&&e.uniform3fv(t[l.name+`Pivot`],u);for(let t of a.meshes[l.mesh]?.primitives||[]){let n=e.createVertexArray();e.bindVertexArray(n),s(t.attributes.POSITION,0,3),s(t.attributes.NORMAL,1,3),s(t.attributes.COLOR_0,2,4);let r=s(t.indices,null),i=a.materials[t.material].pbrMetallicRoughness;o.push({vao:n,indices:r,origin:u,link:d,finish:i})}for(let e of l.children||[])c(e,u)}for(let e of a.scenes[a.scene].nodes)c(e,[0,0,0]);return e.bindVertexArray(null),()=>{e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT);for(let{vao:n,indices:r,origin:i,link:a,finish:s}of o)e.bindVertexArray(n),e.uniform3fv(t.origin,i),e.uniform1i(t.link,a),e.uniform3fv(t.colorLinear,s.baseColorFactor,0,3),e.uniform1f(t.metal,s.metallicFactor),e.uniform1f(t.roughness,s.roughnessFactor),e.drawElements(e.TRIANGLES,r.count,r.componentType,r.byteOffset||0);e.bindVertexArray(null)}}var s=[[0,0,0,0,0],[.6,-6,-25,10,0],[.98,-7,-26,13,16],[1.2,-7,-26,13,1],[1.45,-8,-25,10,21],[1.8,4,-21,5,0],[2.3,-7,3,-6,0],[2.69,6,4,0,0],[3.18,0,0,0,0]];async function c(c,l,u){let d=(await e(l,t,n,l.getExtension(`KHR_parallel_shader_compile`)))(),f=o(l,d,u);l.enable(l.DEPTH_TEST),l.enable(l.CULL_FACE);let p=l.canvas,m=e=>c.querySelector(`.duck-`+e),h=[...c.querySelectorAll(`[data-joint]`)],g=m(`spin`),_=m(`light`),v=[-.57,.36,.68],y=[0,0,0,0],b=!1,x=!1,S=!1,C=0,w=0,T=0;function E(){b&&!document.hidden&&!w&&(w=requestAnimationFrame(O))}function D(e){y=e;for(let t of h){let n=Math.round(e[r.indexOf(t.dataset.joint)]),i=-t.min/(t.max-t.min),a=(n-t.min)/(t.max-t.min);t.style.setProperty(`--from`,Math.min(i,a)*100+`%`),t.style.setProperty(`--to`,Math.max(i,a)*100+`%`),t.value=n,t.nextElementSibling.value=n+`°`}}function O(e){if(w=0,!b||document.hidden)return;let t=Math.min(devicePixelRatio,2,1480/Math.max(p.clientWidth,p.clientHeight)),n=Math.round(p.clientWidth*t),a=Math.round(p.clientHeight*t);if(n&&a){if((p.width!==n||p.height!==a)&&(p.width=n,p.height=a,l.viewport(0,0,n,a)),x&&(v[0]=(v[0]+Math.min(60,e-T)*23e-5)%(2*Math.PI)),T=e,C){let t=Math.max(0,(e-C)/1e3),n=s.findIndex(([e])=>e>t);if(n>0){let e=s[n-1],i=s[n],a=.5-.5*Math.cos(Math.PI*(t-e[0])/(i[0]-e[0]));D(r.map((t,n)=>e[n+1]+(i[n+1]-e[n+1])*a))}else C=0,D([0,0,0,0])}l.uniform3fv(d.camera,v),l.uniform1f(d.aspect,n/a),l.uniform4fv(d.angles,y.map(e=>e*i)),l.uniform1f(d.scan,S?.32*(e%3400/3400)-.03:-1),f(),(C||x||S)&&E()}}let k=e=>{x=e,g.setAttribute(`aria-pressed`,e),E()},A=e=>{S=e,_.setAttribute(`aria-pressed`,e),E()};function j(){k(!1),A(!1),C=0,v.splice(0,3,-.57,.36,.68),D([0,0,0,0])}function M(e,t){k(!1),v[0]-=e,v[1]=a(v[1]+t,-.7,1.48)}function N(e){v[2]=a(v[2]*e,.35,.94),E()}m(`in`).onclick=()=>N(.88),m(`out`).onclick=()=>N(1/.88),m(`home`).onclick=p.ondblclick=j,g.onclick=()=>k(!x),_.onclick=()=>A(!S),m(`hello`).onclick=()=>{(Math.cos(v[0])<.5||v[2]<.56)&&j(),k(!1),C=performance.now()};for(let e of h)e.oninput=()=>{C=0,y[2]=0,y[r.indexOf(e.dataset.joint)]=e.valueAsNumber,D(y),E()};let P=new Map,F=()=>{let[e,t]=P.values();return Math.max(1,Math.hypot(e.clientX-t.clientX,e.clientY-t.clientY))};return p.onpointerdown=e=>{e.button===0&&(P.set(e.pointerId,e),p.setPointerCapture(e.pointerId),k(!1))},p.onlostpointercapture=e=>P.delete(e.pointerId),p.onpointermove=e=>{let t=P.get(e.pointerId);if(!t)return;let n=P.size===2?F():0;if(P.set(e.pointerId,e),n)return N(n/F());let r=5/p.clientHeight;M((e.clientX-t.clientX)*r,(e.clientY-t.clientY)*r)},p.onwheel=e=>{c.classList.contains(`exploring`)&&!e.ctrlKey&&(e.preventDefault(),N(e.deltaY>0?1.08:.925))},p.onkeydown=e=>{let t={ArrowRight:()=>M(.16,0),ArrowLeft:()=>M(-.16,0),ArrowUp:()=>M(0,.12),ArrowDown:()=>M(0,-.12),Home:j,"+":()=>N(.88),"-":()=>N(1.12)};Object.hasOwn(t,e.key)&&(e.preventDefault(),t[e.key]())},D(y),new ResizeObserver(E).observe(p),{reset:j,show(e){b=e,e||P.clear(),E()}}}export{c as createDuck};