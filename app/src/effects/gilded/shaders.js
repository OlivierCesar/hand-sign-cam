// All shaders for "Gilded Hollow". Written for this project.
const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 molten(float heat){return mix(vec3(.7,.19,.035),mix(vec3(1.,.56,.17),vec3(1.,.86,.6),smoothstep(.75,1.4,heat)),smoothstep(.1,.8,heat))*heat;}
`;

// The place: the inside of a colossal jade-glazed bowl, struck behind the subject, its plates held by molten gold.
export const WORLD_FS = NOISE + `
in vec2 vUv; out vec4 o;
uniform vec2 uAspect,uCam; uniform float uT,uHeat,uPush,uDetail;
// Voronoi plates in log-polar space around the strike, so they shrink toward it. Returns distance to the seam.
float plates(vec2 p,float n,out vec2 id,out vec2 off){
  vec2 ip=floor(p),fp=fract(p),mg=vec2(0.),mr=vec2(0.);float md=8.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),c=ip+g;c.y=mod(c.y,n);vec2 r=g+.12+.76*h22(c)-fp;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
  id=ip+mg;id.y=mod(id.y,n);off=mr;md=8.;
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),c=ip+g;c.y=mod(c.y,n);vec2 r=g+.12+.76*h22(c)-fp,dr=r-mr;if(dot(dr,dr)>1e-4){float d=dot(.5*(mr+r),normalize(dr));if(d<md){md=d;off=dr;}}}
  return md;
}
vec3 sky(float y){float a=smoothstep(.45,1.,y);return mix(vec3(.10,.19,.20),vec3(.98,1.02,.90),a)*(.25+1.2*a);}
void main(){
  vec2 p=(vUv*2.-1.)*uAspect;
  vec3 ro=vec3(uCam.x*.7,-1.1+uCam.y*.4,5.6-uPush*2.),rd=normalize(vec3(p+vec2(0.,.30),-1.32));
  float cs=cos(uCam.x*.12),sn=sin(uCam.x*.12);rd.xz=mat2(cs,-sn,sn,cs)*rd.xz;
  vec3 R=vec3(8.2,5.4,8.6),q=ro/R,k=rd/R;float A=dot(k,k),B=dot(q,k),C=dot(q,q)-1.,t=(-B+sqrt(max(B*B-A*C,0.)))/A;
  vec3 pos=ro+rd*t,N=-normalize(pos/(R*R)),u=normalize(pos/R);
  // Polar frame around the strike, behind and above the subject
  vec3 w=normalize(vec3(.0,.02,-1.)),ux=normalize(cross(vec3(0,1,0),w)),uy=cross(w,ux);
  float ang=acos(clamp(dot(u,w),-1.,1.)),phi=atan(dot(u,uy),dot(u,ux));const float n=15.;
  vec2 lp=vec2(log(ang+.035)*3.1,(phi/6.28318+.5)*n);
  lp+=(vec2(vn(u.xy*5.+7.),vn(u.yz*5.+3.))-.5)*.55+(vec2(vn(u.xy*17.),vn(u.zy*17.+9.))-.5)*.13;
  vec2 id,off;float e=plates(lp,n,id,off),size=(ang+.035)*.33,ed=e*size,px=t/720.*.14;vec2 rnd=h22(id+3.7);
  // Every plate sits at its own small tilt, so each one catches the light differently
  vec3 tilt=vec3(rnd,h21(id+9.))-.5,pn=normalize(N+tilt*.62);
  vec3 radial=normalize(ux*cos(phi)+uy*sin(phi)),around=normalize(cross(w,radial));
  float lip=smoothstep(.060,.0,ed);vec2 od=normalize(off+1e-4);pn=normalize(pn+(radial*od.x+around*od.y)*lip*.6);
  float crk=1.;
  if(uDetail>.5){vec2 i2,o2;float c=plates(lp*vec2(3.1,3.),n*3.,i2,o2);crk=mix(1.,.66,1.-smoothstep(.0,.035,c));pn=normalize(pn+(vec3(h22(i2),.5)-.5)*.05);}
  // Glaze: jade, pooling dark at the seams and pale on the high spots
  float pool=fbm(u.xy*3.+u.z*2.+rnd*4.);vec3 glaze=mix(vec3(.022,.125,.120),vec3(.19,.46,.39),smoothstep(.25,.8,pool+tilt.x*.5));
  glaze=mix(glaze,vec3(.40,.52,.43),smoothstep(.62,.95,pool)*.6)*crk*mix(1.,.45,lip);
  vec3 L=normalize(vec3(-.35,1.,.25)),V=-rd,H=normalize(L+V),rf=reflect(rd,pn);
  float dif=max(dot(pn,L),0.),up=.5+.5*pn.y,fr=.045+.95*pow(1.-max(dot(pn,V),0.),5.);
  vec3 col=glaze*(vec3(.95,1.05,.98)*dif*1.05+vec3(.06,.13,.15)*up);
  col+=vec3(1.,1.02,.92)*pow(max(dot(pn,H),0.),90.)*1.5*dif+sky(rf.y)*fr*1.3+molten(.5)*pow(max(dot(rf,w),0.),6.)*.10*uHeat;
  // Molten gold in the seams: a slow current, hottest at the strike
  float cur=fbm(vec2(lp.x*1.3-uT*.22,lp.y*1.1))*.9+.25*sin(lp.x*2.-uT*.8),core=exp(-ang*1.35);
  float river=smoothstep(.45,.95,h21(floor(id*.5)+4.)+.25*vn(lp*.7)),wdt=(.0025+.006*core+.012*river*cur)*mix(.35,1.,uHeat)*(.35+ang*.8),seam=1.-smoothstep(wdt*.55,wdt+px,ed),heat=max(.20+.45*cur+.35*river+.75*core,.1)*uHeat;
  float ripple=.75+.5*vn(lp*9.-vec2(uT*.6,0.)),metal=pow(max(dot(normalize(pn+vec3(cur-.5,ripple-1.,0.)*.8),H),0.),24.);
  col=mix(col,molten(heat*ripple)*1.7+vec3(1.,.8,.45)*metal*.5,seam)+molten(heat)*.20*exp(-ed*mix(26.,15.,core))*(1.-seam);
  col+=vec3(1.,.70,.34)*uHeat*(exp(-ang*ang*70.)*1.5+exp(-ang*4.6)*.20);
  // Broken mouth of the bowl, pale light beyond
  float rimY=u.y-.80-.10*(h21(id+21.)-.5)-.05*(vn(u.xz*7.)-.5)-.02*vn(u.xz*31.),open=smoothstep(0.,.006,rimY);
  col=mix(col,mix(vec3(.20,.42,.40),vec3(.62,.80,.70),smoothstep(.3,.75,fbm(vec2(u.x*3.+uT*.03,u.y*9.))))*mix(1.25,.55,smoothstep(.0,.2,rimY)),open)+molten(.8)*exp(-abs(rimY)*70.)*(1.-open)*uHeat*.8;
  // Haze and shafts of light falling from the mouth
  col=mix(col,vec3(.035,.105,.115),(1.-exp(-max(t-5.,0.)*.085))*.62);
  float sa=atan(p.x+.75,2.6-p.y);col+=vec3(.42,.62,.54)*smoothstep(.42,.9,fbm(vec2(sa*9.,uT*.045)))*smoothstep(-1.1,1.1,p.y)*.26;
  col*=mix(1.,.42,smoothstep(.75,2.1,length(p*vec2(.72,1.))));
  o=vec4(max(col,0.),1.);
}`;

// Broken pieces of the room, which still show the live room on their front face
export const SHARD_VS = `
layout(location=0) in vec4 a0;layout(location=1) in vec3 a1;layout(location=2) in vec4 a2;layout(location=3) in float a3;
uniform float uAspect,uOpen,uHeal,uT;uniform vec2 uOrigin,uCam;
out vec2 vUv;out vec3 vN,vP;out float vRim,vK,vSize;flat out int vFace;flat out vec4 vSeed;
mat3 rot(vec3 a,float r){float c=cos(r),s=sin(r),d=1.-c;return mat3(c+a.x*a.x*d,a.y*a.x*d+a.z*s,a.z*a.x*d-a.y*s,a.x*a.y*d-a.z*s,c+a.y*a.y*d,a.z*a.y*d+a.x*s,a.x*a.z*d+a.y*s,a.y*a.z*d-a.x*s,c+a.z*a.z*d);}
void main(){
  vec2 c=a1.yz,dir=normalize(c-uOrigin+1e-4);vec4 s=a2;float d=length(c-uOrigin);
  float go=clamp((uOpen-d*.26-s.x*.10)/1.5,0.,1.);go=1.-pow(1.-go,3.2);
  float back=clamp(uHeal*1.45-s.y*.25-max(0.,d-1.)*.06,0.,1.);back=back*back*back*(back*(back*6.-15.)+10.);
  float k=go*(1.-back);vK=k;
  // Resting place: a wide ring hanging in the hollow, clear of the middle where the person is
  float depth=mix(1.6,8.5,s.z*s.z),ang=atan(dir.y,dir.x)+(s.x-.5)*.9+uT*.010*(s.w-.5),rad=(1.05+s.y)*(1.+depth*.50);
  vec3 T=vec3(cos(ang)*rad*1.45,sin(ang)*rad*.92+.036*depth,-depth);
  T+=vec3(sin(uT*.23+s.x*20.),cos(uT*.19+s.y*20.),0.)*.10;T.xy-=uCam*vec2(.30,.2)*(2.2/(2.2+depth));
  vec3 center=mix(vec3(c,0.),T,k);center.z+=sin(k*3.14159)*.35*(s.w-.35);
  mat3 M=rot(normalize(s.xyz-.5+1e-3),k*((s.w-.5)*7.+uT*(.10+.16*s.x)*(s.y>.5?1.:-1.)));
  vec3 P=center+M*(vec3(a0.xy-c,a0.w)*mix(1.,.82,k));vP=P;
  vN=M*(a1.x<.5?vec3(0,0,1):a1.x<1.5?vec3(0,0,-1):vec3(normalize(a0.xy-c+1e-4),0.));
  vFace=int(a1.x+.5);vRim=a0.z;vSeed=s;vSize=a3;vUv=vec2(a0.x/uAspect,a0.y)*.5+.5;
  float wz=2.2-P.z;gl_Position=vec4(P.x*2.2/uAspect,P.y*2.2,wz*1.02-.2,wz);
}`;
export const SHARD_FS = NOISE + `
in vec2 vUv;in vec3 vN,vP;in float vRim,vK,vSize;flat in int vFace;flat in vec4 vSeed;out vec4 o;
uniform sampler2D uRoom;uniform float uHeat,uFlash,uDim;
void main(){
  vec3 N=normalize(vN),V=normalize(vec3(0,0,2.2)-vP),L=normalize(vec3(-.35,1.,.35));if(dot(N,V)<0.)N=-N;
  float edge=(1.-vRim)*vSize,dl=max(dot(N,L),0.),spec=pow(max(dot(N,normalize(L+V)),0.),60.),fr=.04+.9*pow(1.-max(dot(N,V),0.),4.);vec3 col;
  if(vFace==0){vec3 room=texture(uRoom,vUv).rgb;col=room*mix(uDim,.30+.95*dl+.35*max(dot(N,V),0.),smoothstep(0.,.5,vK));}
  else if(vFace==1)col=mix(vec3(.05,.17,.16),vec3(.32,.47,.39),fbm(vUv*9.+vSeed.xy*9.))*(.25+.95*dl);
  else col=vec3(.62,.56,.45)*(.2+.8*dl);
  col+=(vec3(1.,1.02,.92)*spec*.9+vec3(.45,.62,.55)*fr*.5)*vK;
  float w=mix(.010,.017,vSeed.w),g=vFace==2?.75:1.-smoothstep(w*.5,w,edge),hot=mix(.75,1.5,uFlash)*uHeat,on=smoothstep(0.,.06,vK+uFlash);
  col=mix(col,molten(hot*(.55+.5*vSeed.x))*1.5,g*on)+molten(hot)*.30*exp(-edge*26.)*smoothstep(0.,.2,vK);
  col=mix(col,vec3(.035,.105,.115),(1.-exp(min(0.,vP.z+1.5)*.13))*.72);
  o=vec4(col,1.);
}`;

// Cracks racing out from the fingertips
export const CRACK_VS = `
layout(location=0) in vec4 e;layout(location=1) in float ci;uniform float uAspect,uWidth;uniform vec2 uOrigin;out float vD,vS;out vec2 vPos;
void main(){vec2 a=e.xy,b=e.zw,d=normalize(b-a),n=vec2(-d.y,d.x);bool r=mod(ci,2.)>.5;vec2 p=(ci>1.5?b+d*.004:a-d*.004)+n*(r?1.:-1.)*uWidth;vS=r?1.:-1.;vPos=p;vD=length(p-uOrigin);gl_Position=vec4(p.x/uAspect,p.y,0.,1.);}`;
export const CRACK_FS = NOISE + `
in float vD,vS;in vec2 vPos;out vec4 o;uniform float uReach,uHeat,uT,uWidth,uFade;
void main(){float front=uReach-vD-(vn(vPos*7.)-.5)*.45;if(front<0.)discard;
  float a=abs(vS)*uWidth,w=.0045*smoothstep(0.,.35,front)*mix(1.4,.8,smoothstep(0.,1.6,vD)),core=1.-smoothstep(w*.4,w+.0016,a),glow=exp(-a*95.);
  float h=(.55+.4*vn(vPos*5.-uT*.7)+exp(-front*7.)*1.1)*uHeat;o=vec4((molten(h)*core*2.2+molten(h*.8)*glow*.38)*uFade,1.);}`;

// Gold dust, soft and slow, behind and in front of the person
export const DUST_VS = NOISE + `
uniform float uT,uAspect,uAmount,uScale,uNear;uniform vec2 uCam;out float vA,vSoft,vHeat;
void main(){float i=float(gl_VertexID)+uNear*700.;vec4 r=vec4(h11(i+.5),h11(i+77.1),h11(i+151.7),h11(i+313.3));
  float z=uNear>.5?mix(-.2,1.1,r.z):mix(-7.,-.6,r.z),wz=2.2-z,ext=wz/2.2*1.1,y=fract(r.y+uT*(.012+.03*r.w)),coc=abs(z+1.8)*.55,tw=sin(uT*(.6+r.x)+i);
  vec2 p=vec2((r.x*2.-1.)*ext*uAspect+sin(uT*.4*(.5+r.w)+i)*.12,(y*2.-1.)*ext)-uCam*.25;
  gl_Position=vec4(p.x*2.2/uAspect,p.y*2.2,0.,wz);vSoft=clamp(coc,0.,1.);gl_PointSize=uScale*(1.6+5.*r.w*r.w+coc*(uNear>.5?16.:5.))*2.2/wz;
  vA=uAmount*smoothstep(0.,.12,y)*smoothstep(1.,.8,y)*(.35+.65*tw*tw)/(1.+coc*(uNear>.5?7.:3.));vHeat=.5+r.x*.6;}`;
export const DUST_FS = NOISE + `
in float vA,vSoft,vHeat;out vec4 o;void main(){float d=length(gl_PointCoord*2.-1.);if(d>1.)discard;o=vec4(molten(vHeat)*mix(exp(-d*d*5.),smoothstep(1.,.72,d)*.55,vSoft)*vA*1.5,1.);}`;

// Puts person, place and light together
export const COMP_FS = NOISE + `
in vec2 vUv;out vec4 o;
uniform sampler2D uVideo,uMask,uWorld,uCrack;uniform float uAspect,uWorldOn,uDim,uHeat,uCharge,uFlash,uGrade,uGray;uniform vec2 uOrigin,uPx;
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){
  vec3 v=pow(texture(uVideo,vUv).rgb,vec3(2.2));float m=texture(uMask,vUv).r;
  vec2 p=(vUv*2.-1.)*vec2(uAspect,1.);float d=length(p-uOrigin);
  vec3 room=mix(v,vec3(lum(v))*vec3(.80,.95,1.),uGray)*uDim+texture(uCrack,vUv).rgb;
  // Person: a little of the glaze in the shadows, light wrapping round from behind
  vec3 pr=mix(v,vec3(lum(v))*vec3(.86,.97,1.),uGray*.6)*mix(mix(1.,uDim,.45),1.,uWorldOn);float l=lum(pr);
  pr=mix(pr,pr*mix(vec3(.72,.95,.95),vec3(1.04,1.,.93),smoothstep(.02,.45,l)),uGrade);
  float s1=textureLod(uMask,vUv,2.5).r,s2=textureLod(uMask,vUv,4.5).r;vec2 gx=vec2(6.*uPx.x,0.),gy=vec2(0.,6.*uPx.y);
  vec2 gr=vec2(textureLod(uMask,vUv+gx,2.5).r-textureLod(uMask,vUv-gx,2.5).r,textureLod(uMask,vUv+gy,2.5).r-textureLod(uMask,vUv-gy,2.5).r),nrm=-gr/(length(gr)+1e-3);
  float rim=smoothstep(.95,.45,s1)*m,wrap=smoothstep(1.,.35,s2)*m,top=.35+.65*max(dot(nrm,normalize(vec2(-.3,1.))),0.);
  vec3 behind=textureLod(uWorld,vUv+nrm*.05,5.).rgb;
  pr+=(behind*(wrap*.75+rim*1.5)*(.35+pr*1.6)+vec3(.75,.95,.85)*rim*top*.35*(.3+pr)+molten(.8)*rim*.30*uHeat)*uGrade;
  vec3 c=mix(mix(room,texture(uWorld,vUv).rgb,uWorldOn),pr,m);
  c+=vec3(1.,.62,.24)*uCharge*(exp(-d*d*260.)*1.5+exp(-d*13.)*.42+exp(-d*4.)*.07);
  c+=vec3(1.,.78,.45)*uFlash*exp(-pow((d-(1.-uFlash)*2.4)*7.,2.))*.30+vec3(1.,.85,.6)*uFlash*uFlash*exp(-d*1.4)*.8;
  o=vec4(c,1.);
}`;
