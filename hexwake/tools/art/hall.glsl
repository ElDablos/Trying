precision highp float;
// The cathedral, traced in 3D. halls.mjs sets the light, so every boss has their own hall.
uniform vec2 res,off; uniform vec3 moon,glass,flame; uniform float petals,mist,seed;
#define BAY 3.8
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21)+seed*.013);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*ns(p);p=rot(.62)*p*2.03+17.1;a*=.5;}return v;}
// A pointed arch: negative inside. w half width, h where the curve starts.
float arch(vec2 p,float w,float h){p.x=abs(p.x);return p.y<h?p.x-w:length(p-vec2(-w*.7,h))-1.7*w;}
float cell(float z){return mod(z+BAY*.5,BAY)-BAY*.5;}
float mid(float z){return mod(z,BAY)-BAY*.5;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float box(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float clere(vec2 p){float z=abs(p.x);return arch(vec2(z-.48,p.y),.36,8.9);}   // twin lancets high in the wall
const float END=25.;
// A robed figure, feet at 0 and about 2 high, facing -z. king 1 wears a crown and spreads the robe.
float figure(vec3 p,float king){
  float a=atan(p.x,-p.z),y=p.y,fold=.02*sin(a*13.+y*2.)*smoothstep(1.5,.2,y)+.012*sin(a*29.);
  float w=mix(.40+.16*king,.17,smoothstep(0.,1.45,y))+.05*smoothstep(.25,0.,y);
  float d=max(length(p.xz*vec2(.88,1.))-w-fold,max(-y,y-1.5));
  d=smin(d,length((p-vec3(0.,1.36,0.))*vec3(.72,1.15,1.))-.19,.12);                 // shoulders
  vec3 q=p-vec3(0.,1.68,.0);float hood=length(q*vec3(1.1,.86,.95))-.17;hood=smin(hood,length(q-vec3(0.,.17,.05))-.05,.12);
  hood=max(hood,-(length((q-vec3(0.,-.03,-.15))*vec3(1.25,.85,1.))-.115));d=smin(d,hood,.05);   // an empty hood
  d=min(d,length(q-vec3(0.,-.02,.0))-.075);
  float sw=box(p-vec3(0.,.62,-.47-.1*king),vec3(.032,.56,.008));sw=min(sw,box(p-vec3(0.,1.14,-.47-.1*king),vec3(.15,.02,.02)));sw=min(sw,box(p-vec3(0.,1.25,-.47-.1*king),vec3(.016,.1,.016)));d=min(d,sw);
  vec3 f=vec3(abs(p.x),p.yz);vec3 m=f-vec3(.13,1.18,-.27);d=smin(d,length(m*vec3(.8,.8,.55))-.085,.08);             // sleeves meet on the hilt
  if(king>.5){float r=length(q.xz),k=abs(mod(a+.2618,.5236)-.2618)*r,h=.30+.13*cos(a*3.)*cos(a*3.)+.1*smoothstep(.5,.0,abs(a));d=min(d,max(abs(r-.165-.12*max(q.y-.1,0.))-.012,max(.08-q.y,q.y-.13)));d=min(d,max(max(k-.035*clamp((h-q.y)*5.,0.,1.),abs(r-.165-.12*max(q.y-.1,0.))-.014),max(.1-q.y,q.y-h))*.6);}
  return d;}
#ifdef CARD
#define map nave   // on the cards the nave is only one of six places
#endif
float map(vec3 p){
  float x=abs(p.x),c=cell(p.z),m=mid(p.z),d=p.y;
  // clustered pillars
  vec2 q=vec2(x-3.,c);float r=length(q),a=atan(q.y,q.x);
  float pil=r-.36-.07*cos(a*8.),foot=max(box(vec3(q.x,p.y-.3,q.y),vec3(.62,.3,.62))-.03,-(r-.2));
  float s=6.2831/8.;vec2 k=rot(-s*floor(a/s+.5))*q;pil=min(pil,length(k-vec2(.46,0.))-.085);
  pil=min(pil,max(abs(p.y-4.55)-.16,r-.62-.1*(p.y-4.55)));pil=min(pil,max(abs(p.y-.78)-.07,r-.66));pil=min(pil,max(abs(p.y-4.05)-.05,r-.57));
  d=min(d,foot);d=min(d,max(pil,p.y-4.8));
  // vaulting shafts climbing the wall
  d=min(d,length(vec2(x-2.66,c))-.13);d=min(d,length(vec2(x-2.72,abs(c)-.2))-.08);
  // the nave wall: arcade below, a blind gallery, windows above
  float ar=arch(vec2(m,p.y),1.32,4.5),w=max(abs(x-3.1)-.34,-ar);
  w=min(w,max(abs(x-3.1)-.24,-(ar+.16)));w=min(w,max(abs(x-3.1)-.12,-(ar+.3)));
  float gal=arch(vec2(mod(m+.33,.66)-.33,p.y),.2,7.05);w=max(w,-max(max(gal,abs(m)-1.3),x-2.98));
  w=max(w,-clere(vec2(m,p.y)));w=max(w,4.-p.y);d=min(d,w);
  d=min(d,box(vec3(x-2.76,p.y-6.5,0.),vec3(.1,.06,99.)));d=min(d,box(vec3(x-2.76,p.y-7.75,0.),vec3(.1,.06,99.)));
  // ribbed vault
  float va=arch(vec2(p.x,p.y),3.05,8.9),vb=arch(vec2(m,p.y),1.9,10.75),v=-min(va,vb);
  v-=.2*smoothstep(.2,.06,abs(va-vb))+.24*smoothstep(.24,.15,abs(c))*step(vb,va+.9);
  d=min(d,v*.75);
  // aisles
  d=min(d,7.-x);d=min(d,max(6.6-p.y-.0,3.3-x));
  // the far wall, steps, altar with its spires
  d=min(d,END-p.z);
  d=min(d,box(vec3(p.x,p.y-.1,p.z-END+2.),vec3(4.,.22,4.2)));d=min(d,box(vec3(p.x,p.y-.4,p.z-END+1.6),vec3(3.,.25,2.9)));
#ifndef CARD
  // the crowned giant before the window
  vec3 g=(p-vec3(0.,.6,END-3.2))/2.75;if(abs(p.x)<4.&&p.z>END-7.)d=min(d,figure(g,1.)*2.75*.7);else d=min(d,max(1.,END-6.-p.z));
  // hooded guardians against the pillars
  vec3 h=vec3(x-2.28,p.y-1.05,c);d=min(d,box(h+vec3(-.05,.55,0.),vec3(.34,.5,.34))-.03);float hb=length(h-vec3(0.,1.1,0.))-1.8;d=min(d,hb>.3?hb:figure(vec3(h.x*.8-h.z*.6,h.y,h.x*.6+h.z*.8)/1.12,0.)*.75);
  // chandeliers
  vec3 k3=vec3(p.x,p.y-8.3,mod(p.z-1.,BAY*2.)-BAY);float cr=length(k3.xz),ca=atan(k3.z,k3.x);float hoop=length(vec2(cr-1.05,k3.y))-.055;
  hoop=min(hoop,length(vec2(cr-.5,k3.y-.55))-.035);hoop=min(hoop,max(cr-.03-.02*sin(p.y*30.),-k3.y));float sa=abs(mod(ca,1.0472)-.5236)*cr;hoop=min(hoop,max(length(vec2(sa,k3.y-.55+(cr-.5)*1.))-.022,abs(cr-.78)-.3));
  hoop=min(hoop,max(length(vec2(abs(mod(ca+.5236,1.0472)-.5236)*cr,cr-1.05))-.05*clamp(1.-abs(k3.y)*2.6,0.,1.),abs(k3.y)-.38)*.7);d=min(d,hoop*.9);
#endif
  return d*.9;
}
#ifdef CARD
#undef map
float map(vec3 p);
#endif
vec3 nor(vec3 p){vec2 e=vec2(.004,0.);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
float march(vec3 o,vec3 d,float far){float t=.02;for(int i=0;i<150;i++){float h=map(o+d*t);if(h<.0012*t+.0004||t>far)break;t+=h;}return t;}
// Moonlight falls through the left windows.
const vec3 L=vec3(-.60,.80,.42);
float beam(vec3 p){float t=(p.x+3.1)/.60;if(t<0.)return 0.;vec3 q=p+L*t;float w=clere(vec2(mid(q.z),q.y));return smoothstep(.10+.02*t,-.10-.02*t,w)*step(7.,q.y);}
//== cards.mjs takes everything above this line
// Stained glass of the end wall: one hue, so nothing in front of it gets lost.
const vec2 ROSE=vec2(0.,9.35);
float glassy(vec2 p){   // 1 where there is glass, 0 where there is stone
  vec2 c=p-ROSE;float r=length(c),a=atan(c.y,c.x),s=6.2831/petals,k=abs(mod(a+s*.5,s)-s*.5),k2=abs(mod(a,s)-s*.5),v=0.,R=2.75;
  vec2 u=vec2(r*cos(k),r*sin(k)),u2=vec2(r*cos(k2),r*sin(k2));float half_=sin(s*.5);
  float spoke=max(abs(u.x-1.28)-.52,u.y-u.x*half_*.80);spoke=max(spoke,length(u-vec2(1.15,0.))-.66);v=max(v,smoothstep(.02,-.02,spoke));   // long petals
  v=max(v,smoothstep(.015,-.015,length(u2-vec2(2.02,0.))-2.02*half_*.62)); v=max(v,smoothstep(.015,-.015,length(u-vec2(2.44,0.))-min(.2,2.44*half_*.55)));
  v=max(v,smoothstep(.55,.53,r)*smoothstep(.02,.04,u.y)*smoothstep(.17,.19,r)); v=max(v,smoothstep(.12,.10,r)); v*=smoothstep(R,R-.03,r);
  float ix=clamp(floor(p.x/1.02+.5),-2.,2.),x=p.x-ix*1.02,top=5.3-.35*abs(ix);float l=arch(vec2(x,p.y),.40,top);
  float lan=smoothstep(.02,-.03,l)*step(1.5,p.y);lan*=smoothstep(.01,.03,abs(x))*smoothstep(.01,.028,abs(mod(p.y+abs(x)*.9,.46)-.23));
  return max(v,lan);}
vec3 window(vec2 p){vec2 c=p-ROSE;float r=length(c),a=atan(c.y,c.x);vec2 g=r<2.8?vec2(floor(a*petals/3.1416),floor(r*3.3)):floor(p*vec2(3.,2.2));
  float pane=.5+.8*h1(g)+.45*fbm(p*4.);vec3 w=mix(glass,moon,.05+.5*h1(g+3.));w=mix(w,vec3(1.),.10*h1(g+9.));return w*w*glassy(p)*pane*1.9;}
float rays(vec3 p){vec2 w=p.xy+vec2(p.x*.0,.34)*(END-p.z);float t=END-p.z;vec2 e=vec2(.02+.006*t,0.);return step(w.y,13.)*(glassy(w)+glassy(w+e)+glassy(w-e.yx)+glassy(w-e))*.25*exp(-t*.035);}
vec3 spark(vec3 o,vec3 d,float T,vec3 c,float z){float t=dot(c-o,d);if(t<0.||t>T+.2)return vec3(0.);vec3 q=o+d*t-c;q.y-=.03;float r=length(q*vec3(1.,.40,1.));
  float f=smoothstep(.055,.012,r*z);return (mix(flame,vec3(1.,.93,.75),.55)*f*2.6+flame*(.0045/(dot(q,q)+.011)))/(1.+t*.02);}
vec3 flames(vec3 o,vec3 d,float T){vec3 s=vec3(0.);
  for(int i=1;i<6;i++)for(int j=0;j<2;j++)for(int n=0;n<5;n++){float fi=float(i),fn=float(n),sx=j==0?-1.:1.;s+=spark(o,d,T,vec3(sx*(1.72+.07*mod(fn*2.,3.)),.46+.30*h1(vec2(fi+sx*3.,fn)),fi*BAY+(fn-2.)*.20),1.2);}
  for(int i=0;i<3;i++)for(int n=0;n<8;n++){float a=float(n)*.7854;s+=spark(o,d,T,vec3(cos(a)*1.05,8.56,1.+BAY+float(i)*BAY*2.+sin(a)*1.05),1.)*.8;}
  return s;}
vec3 lit(vec3 p,vec3 n,out float wet){
  float fl=step(.9,n.y)*step(p.y,.02);wet=fl;
  vec2 u=abs(n.x)>.6?p.zy:abs(n.y)>.6?p.xz:p.xy;
  float st=fbm(u*2.3+3.),gr=fbm(u*14.);vec3 alb=mix(vec3(.20,.19,.20),vec3(.36,.33,.33),st)*(.75+.5*gr);
  vec2 b=vec2(u.x*1.1+.5*mod(floor(u.y*1.9),2.),u.y*1.9);vec2 e=abs(fract(b)-.5);alb*=mix(.62,1.,smoothstep(.5,.47,max(e.x,e.y)*1.));alb*=.8+.4*h1(floor(b));
  if(fl>.5){vec2 g=rot(.7854)*p.xz*1.1;vec2 f=abs(fract(g)-.5);alb=mix(vec3(.05),vec3(.25,.23,.24),mod(floor(g.x)+floor(g.y),2.))*(.6+.6*st)*smoothstep(.5,.48,max(f.x,f.y));alb=mix(alb,vec3(.20,.03,.05)*(.6+gr),smoothstep(1.0,.97,abs(p.x)));alb=mix(alb,vec3(.34,.22,.09),smoothstep(.03,.01,abs(abs(p.x)-.9)));}
  float ao=1.;for(int i=1;i<6;i++){float h=.13*float(i)*float(i)*.5;ao-=(h-map(p+n*h))*.55/(1.+float(i)*.6);}ao=clamp(ao,.04,1.);
  vec3 l=normalize(L),c=vec3(0.);
  c+=moon*(.10+.05*n.y+.10*smoothstep(6.,12.,p.y))*ao+glass*.03*ao*max(0.,.5+.5*n.z*-1.);
  c+=moon*3.2*beam(p+n*.03)*max(dot(n,l),0.);
  c+=moon*.55*max(0.,dot(n,normalize(vec3(-p.x*.4,-.5,0.)+vec3(0,1.,0))))*ao*smoothstep(5.,11.,p.y)*.35;
  float wd=max(.5,END-p.z);c+=glass*4.5*ao*max(0.,dot(n,normalize(vec3(0.,7.5,END)-p)))*(1./(1.+.06*wd*wd));
  for(int i=0;i<6;i++)for(int j=0;j<2;j++){vec3 q=vec3(j==0?-1.62:1.62,.85,float(i)*BAY+3.8)-p;float d2=dot(q,q);c+=flame*.95*(max(0.,dot(n,normalize(q)))*.85+.15)*ao/(1.*d2+.25)*smoothstep(64.,9.,d2);}
  for(int i=0;i<3;i++){vec3 q=vec3(0.,8.7,1.+BAY+float(i)*BAY*2.)-p;float d2=dot(q,q);c+=flame*3.6*max(0.,dot(n,normalize(q))*.8+.2)*ao/(d2+1.5);}
  c+=glass*2.6*rays(p+n*.03)*max(dot(n,normalize(vec3(0.,.34,1.))),0.);
  // a soft light from behind us picks out the guardians, and the window rims them
  float gd=smoothstep(.95,.7,abs(abs(p.x)-2.2))*smoothstep(.9,1.2,p.y)*smoothstep(3.6,3.2,p.y);
  c+=mix(moon,vec3(.8),.3)*gd*(.75*max(0.,dot(n,normalize(vec3(-p.x*.5,.55,-1.))))+.9*pow(max(0.,dot(n,normalize(vec3(-p.x*.35,.3,1.)))),2.))*ao;
  return alb*c;}
vec3 trace(vec3 o,vec3 d,out float T,out vec3 n,out float wet){T=march(o,d,60.);vec3 p=o+d*T;n=nor(p);vec2 u=abs(n.x)>.6?p.zy:abs(n.y)>.6?p.xz:p.xy;
  vec2 e=vec2(.03,0.);float b0=fbm(u*7.);vec3 bn=vec3(fbm((u+e)*7.)-b0,fbm((u+e.yx)*7.)-b0,0.);n=normalize(n+(abs(n.x)>.6?bn.zyx:abs(n.y)>.6?bn.xzy:bn)*(p.y<.02?-.35:-1.6));
  if(p.z>END-.1&&p.y>2.){wet=0.;return window(p.xy)*1.25+lit(p,n,wet)*.6;}
  float cw=clere(vec2(mid(p.z),p.y));if(abs(p.x)>3.3&&p.y>7.){wet=0.;return moon*1.1*(.6+.6*fbm(p.zy*3.));}
  if(abs(p.x)>6.9){wet=0.;float w=arch(vec2(mid(p.z),p.y),.55,3.9);return lit(p,n,wet)+mix(moon,glass,.5)*.8*smoothstep(.03,-.04,w)*step(1.9,p.y)*smoothstep(.01,.03,abs(mid(p.z)))*smoothstep(.01,.03,abs(mod(p.y,.5)-.25));}
  return lit(p,n,wet);}
void main(){vec2 uv=((gl_FragCoord.xy+off)*2.-res)/res.x;
  vec3 o=vec3(0.,2.15,-3.1),d=normalize(vec3(uv.x*.93,uv.y*.93+.60,2.05));float T,wet,w2;vec3 n,n2;
  vec3 c=trace(o,d,T,n,wet);vec3 p=o+d*T;
  if(wet>.5){float T2;vec3 rd=reflect(d,normalize(mix(vec3(0,1,0),n,.35)));vec3 r=trace(p+vec3(0,.02,0),rd,T2,n2,w2)+flames(p,rd,T2)*.8;float fr=.10+.75*pow(1.-max(0.,-d.y),4.);c+=r*fr*(.45+.9*smoothstep(.35,.65,fbm(p.xz*.9)))*(abs(p.x)<.95?.25:1.);}
  // light hanging in the air
  float far=min(T,34.),st=far/80.,j=h1(gl_FragCoord.xy+off);vec3 a=vec3(0.);float tr=1.;
  for(int i=0;i<80;i++){float t=(float(i)+j)*st;vec3 q=o+d*t;float f=.35+1.1*fbm(q.xz*.45+vec2(q.y*.5,3.));float low=exp(-max(q.y,0.)*.9);
    float dn=(.018+.05*low*mist)*f;vec3 s=moon*(.05+.9*beam(q))+glass*1.15*rays(q)+glass*(.03+.30/(1.+.05*(END-q.z)*(END-q.z)));a+=tr*s*dn*st;tr*=exp(-dn*st*1.3);}
  c=c*tr+a+flames(o,d,T);
  for(int i=0;i<12;i++){float s2=mod(float(i),2.)<.5?-1.:1.,k=floor(float(i)/2.);vec3 e=k>4.5?vec3(s2*.13,.6+1.67*2.75,END-3.2-.30):vec3(0.);if(k<4.5){for(int m=0;m<2;m++){float sg=m==0?-1.:1.;vec3 g=vec3(sg*(2.28-.6*.10+s2*.8*.042),1.05+1.67*1.12,(k+1.)*BAY-.8*.10-s2*.6*.042);float t=dot(g-o,d);vec3 q=o+d*t-g;if(t<T+.25)c+=mix(glass,vec3(1.),.3)*.0011/(dot(q,q)+.0009)*.55;}}else{float t=dot(e-o,d);vec3 q=o+d*t-e;c+=mix(glass,vec3(1.),.4)*.006/(dot(q,q)+.0030);}}
  // light spilling forward from the great window
  vec2 g=uv-vec2(0.,(6.7/28.1*2.05-.60)/.93);c+=glass*.016/(.10+dot(g,g)*1.6);
  c*=1.05;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(c,vec3(.92));
  float vg=smoothstep(2.5,.6,length(uv*vec2(.9,.62)));c*=mix(.35,1.,vg);c+=(j-.5)/180.;
  gl_FragColor=vec4(c,1.);}
