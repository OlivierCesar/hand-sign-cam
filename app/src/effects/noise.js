// Shared shader helpers: hashes, noise and the paint-like splatter used by the Gojo homage effects.
export const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n*17.3+3.1));}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){s+=a*noise(p);p=m*p*2.03+7.1;a*=.5;}return s;}
// Round drops: height above the edge of the nearest drop in a jittered grid (positive inside).
float drops(vec2 p){vec2 i=floor(p),f=fract(p);float b=-1.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=h22(i+g);float s=.12+.38*h21(i+g+5.3);b=max(b,s-length(g+.15+.7*r-f));}return b;}
// Ragged paint edge: a smooth field broken up by noise and by drops of three sizes.
float paint(float field,vec2 p){float n=fbm(p*3.2);p+=.030*(vec2(noise(p*21.),noise(p*21.+7.))-.5)+.05*(vec2(noise(p*8.+3.),noise(p*8.+11.))-.5);float rag=field+(n-.5)*.42+(fbm(p*13.+4.)-.5)*.13,near=field+.03+(n-.5)*.30;
  return max(rag,max(max(near+drops(p*7.)*.30,near+drops(p*15.+3.7)*.24),near+.02+drops(p*31.+9.1)*.17));}
`;
