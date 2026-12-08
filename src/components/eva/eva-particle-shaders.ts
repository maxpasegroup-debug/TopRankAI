/** Approved EVA particle sphere: one lightweight WebGL point pass. */
export const particleVertex = `precision highp float;
 attribute vec4 particle;
 uniform float clock,activity,response,ratio;uniform vec2 resolution,pointer;
 varying vec3 color;varying float opacity;
 const float PI=3.14159265;
 mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
 void main(){
  float u=particle.x,v=particle.y,s=particle.z;
  vec3 p;
  if(particle.w<.5){p=vec3(sin(u)*cos(v),cos(u),sin(u)*sin(v));p.xz=rot(clock*.055)*p.xz;p.xy=rot(.13)*p.xy;}
  else{float r=1.+particle.y;p=vec3(cos(u)*r,sin(u)*r,(s-.5)*.15);}
  float wave=sin(p.x*6.+clock*.8)*sin(p.y*4.5-clock*.65)*.034+sin(p.y*9.+p.z*5.+clock)*.020;
  wave+=activity*.012*sin(p.y*8.-clock*4.);
  p*=1.+wave+response*.027+sin(clock*1.1)*.007;
  float z=p.z;float rim=pow(1.-min(abs(z),1.),3.5);
  float angle=atan(p.y,p.x);
  float spark=pow(max(0.,sin(angle*8.+clock*.6+s*3.)),9.);
  float brightness=.26+.19*max(z,0.)+rim*(.43+.30*spark);
  if(particle.w>.5)brightness*=.55+.5*s;
  float h=clamp((p.y+1.)*.5,0.,1.);
  vec3 blue=vec3(.15,.31,1.),violet=vec3(.42,.17,.85),cyan=vec3(.17,.83,1.),pink=vec3(1.,.10,.48),orange=vec3(1.,.33,.08);
  vec3 top=mix(blue,cyan,smoothstep(.45,.98,s));
  vec3 bottom=mix(pink,orange,smoothstep(.1,.8,-p.y)*(.45+.55*s));
  color=mix(bottom,violet,smoothstep(.12,.56,h));color=mix(color,top,smoothstep(.55,.92,h));
  color=mix(color,vec3(.85,.95,1.),pow(s,18.)*rim*.85);
  opacity=brightness*(.6+.4*s);
  vec2 pos=p.xy*.73+pointer*.018;
  pos.x*=resolution.y/resolution.x;
  gl_Position=vec4(pos,0.,1.);
  float size=(1.45+s*.85+rim*.25)*ratio*(resolution.y/(330.*ratio));
  gl_PointSize=max(1.2,size*2.5);
 }`;
export const particleFragment = `precision mediump float;varying vec3 color;varying float opacity;
 void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float core=1.-smoothstep(.37,.52,d);float halo=exp(-d*d*6.)*.15;gl_FragColor=vec4(color,opacity*(core+halo));}`;
