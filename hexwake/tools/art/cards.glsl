// Cards: FORM is the subject (what the spell does), PLACE is where it stands (its element). hall.glsl comes first.
#define PI 3.14159265
uniform float el,two,form,side; uniform vec3 own;   // own: the colour of an arcana's altar
float ridged(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){float n=1.-abs(ns(p)*2.-1.);v+=a*n*n;p=rot(.5)*p*2.07+9.2;a*=.5;}return v;}
vec2 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h1(i+g),h1(i+g+7.7));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b-a);}
bool F(float k){return abs(form-k)<.5;}
// deep, mid, hot, core
#define E(k) (abs(z-(k))<.5)
void hue(float z,out vec3 d,out vec3 m,out vec3 h,out vec3 c){
 if(E(0.)){d=vec3(.055,.008,.01);m=vec3(.34,.04,.03);h=vec3(1.,.20,.03);c=vec3(1.,.72,.30);}
 else if(E(1.)){d=vec3(.006,.022,.06);m=vec3(.03,.19,.38);h=vec3(.16,.62,.95);c=vec3(.82,.97,1.);}
 else if(E(2.)){d=vec3(.02,.026,.012);m=vec3(.10,.19,.05);h=vec3(.42,.78,.14);c=vec3(.90,1.,.55);}
 else if(E(3.)){d=vec3(.018,.045,.055);m=vec3(.15,.31,.34);h=vec3(.5,.88,.86);c=vec3(.95,1.,1.);}
 else if(E(4.)){d=vec3(.07,.04,.015);m=vec3(.34,.19,.07);h=vec3(1.,.62,.16);c=vec3(1.,.93,.68);}
 else {d=vec3(.016,.006,.03);m=vec3(.17,.05,.27);h=vec3(.66,.26,.92);c=vec3(.97,.82,1.);} }
#undef E
#define E(k) (abs(el-(k))<.5)
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float strike(vec2 p,vec2 a,vec2 b,float amp,float s){vec2 d=normalize(b-a),n=vec2(-d.y,d.x);float t=dot(p-a,d);
 float o=(fbm(vec2(t*3.2,s))-.5)*amp+(fbm(vec2(t*11.,s+4.))-.5)*amp*.35;p-=n*o*smoothstep(0.,.25,t);return seg(p,a,b);}
float ringG(float d,float w){return w/(abs(d)+w*.35);}


vec3 D,M,H,C;
void pick(float x){hue(el,D,M,H,C);if(own.x>=0.){D=own*.03;M=own*.24;H=own;C=mix(own,vec3(1.),.6);return;}if(two>.5){vec3 d,m,h,c;hue(two-1.,d,m,h,c);float t=smoothstep(-.16,.16,x);D=mix(D,d,t);M=mix(M,m,t);H=mix(H,h,t);C=mix(C,c,t);}}
// How brightly the loose energy burns at p, and where it swallows the light.
void energy(vec2 p,out float e,out float k){vec2 L=vec2(0.,.3),warp=vec2(fbm(p*2.2+seed),fbm(p*2.2+seed+31.))-.5;
 e=0.;k=0.;
 if(E(0.))warp=vec2(warp.x*1.1,warp.y*2.2-.2); if(E(3.))warp*=vec2(2.6,.8); if(E(4.))warp*=.35; if(E(1.))warp.y*=.6;
 vec2 q=p-L,qw=q+warp*.22;float r=length(q),a=atan(q.y,q.x),rw=length(qw),aw=atan(qw.y,qw.x),cl=fbm(p*vec2(1.5,2.3)+warp*1.9+seed*.7),cl2=ridged(p*1.4+warp*1.2+seed);

 if(F(0.)){ vec2 A=vec2(.78,1.15),B=vec2(-.3,-.36); float d=strike(p,A,B,.55,seed);
  e=.026/(d+.006)+.10/(d+.22); for(int i=0;i<4;i++){float fi=float(i),t=.25+.17*fi;vec2 S=mix(A,B,t);d=strike(p,S,S+vec2(.5*sin(fi*2.4+seed),-.5),.6,seed+fi*3.);e+=.008/(d+.006);}
  e+=.09/(length(p-B)+.07);}
 else if(F(2.)){ float s=aw*2.+log(rw+.03)*4.6; float arm=pow(.5+.5*sin(s),3.);
  e=arm*smoothstep(1.05,.18,rw)*(.7+1.4*fbm(vec2(s*.8,rw*7.)))+.07/(rw+.04); k=smoothstep(.13,.05,rw)*.0;
  float d=abs(q.y+.0)-.0; e+=.2*pow(.5+.5*sin(aw*2.+log(rw+.03)*9.),12.);}
 else if(F(3.)){ float w=.10+.15*smoothstep(-.7,1.1,p.y)+.05*sin(p.y*9.+warp.x*9.); float d=abs(p.x+warp.x*.13)-w;
  e=.05/(max(d,0.)+.04)*(.4+1.5*ridged(vec2(p.x*5.,p.y*1.6-seed)))+.3*smoothstep(.0,-.1,d);
  for(int i=0;i<4;i++){float y=-.28+.32*float(i),s=.26+.12*float(i);vec2 z=(p-vec2(0.,y))*vec2(1.,3.4);e+=.75*ringG(length(z+warp*.08)-s,.014)*smoothstep(-.35,.1,z.y+.2+s*.4);}}
 else if(F(6.)){ vec2 n0=vec2(-.62,.12),n1=vec2(-.2,.66),n2=vec2(.22,.16),n3=vec2(.66,.58);   // leaps from one to the next
  float d=min(strike(p,n0,n1,.42,seed),min(strike(p,n1,n2,.42,seed+5.),strike(p,n2,n3,.42,seed+9.)));
  e=.020/(d+.006)+.07/(d+.2); d=min(strike(p,n0,n1,.7,seed+21.),min(strike(p,n1,n2,.7,seed+25.),strike(p,n2,n3,.7,seed+29.))); e+=.007/(d+.006);
  for(int i=0;i<4;i++){vec2 c=i==0?n0:i==1?n1:i==2?n2:n3;float l=length(p-c);e+=.05/(l+.05)+.55*ringG(l-.115,.008)+.3*ringG(l-.15,.004);}}
 else if(F(8.)){ float s=aw+1.1*log(rw+.05);   // threads drawn into a dark heart
  float th=pow(ridged(vec2(s*2.2,log(rw+.05)*1.1+seed)),3.)*2.1+pow(.5+.5*sin(s*9.),14.)*.9; k=smoothstep(.20,.13,rw);
  e=(1.-k)*(th*smoothstep(1.15,.14,rw)+.03/(abs(rw-.19)+.03)); e+=k*.06/(rw+.05);}
 else if(F(10.)){ float R=.44,t=fract(a/PI),tl=pow(t,1.15);   // two comets chasing each other round the ring
  e=tl*(.055/(abs(r-R-.05*(fbm(vec2(a*3.,seed))-.5))+.016+.03*(1.-t)))*(.6+.8*fbm(vec2(a*6.,r*9.)))+.22*ringG(r-R,.006)+.25*tl*pow(ridged(vec2(aw*2.,rw*6.)),2.)*smoothstep(.34,.0,abs(rw-R));
  for(int i=0;i<2;i++){vec2 c=vec2(i==0?R:-R,0.);float l=length(q-c);e+=.10/(l+.04)+.5*ringG(l-.14,.008);}}
 else { float l=length(q),d=ringG(l-.52,.009)+ringG(l-.43,.005)+.6*ringG(l-.14,.006),s=PI*2./7.,m=1e3;   // a seven-pointed seal, ringed with thorns
  for(int i=0;i<7;i++){float a0=float(i)*s+PI*.5,a1=a0+s*3.;m=min(m,seg(q,.43*vec2(cos(a0),sin(a0)),.43*vec2(cos(a1),sin(a1))));}d+=.9*ringG(m,.007);
  float th=abs(mod(a-PI*.5+s*.25,s*.5)-s*.25)*l;d+=smoothstep(.006,-.006,max(th-.035*(1.-(l-.52)/.13),max(.52-l,l-.65)))*1.2;
  float tk=step(.45,h1(vec2(floor(a*9.),floor((l-.43)*46.))))*smoothstep(.435,.445,l)*smoothstep(.512,.505,l);
  e=d*.75*(.55+.9*fbm(p*7.+seed))+tk*.9+.05/(r+.05)+.25*smoothstep(.62,.1,r)*cl2;}
 if(E(2.)){vec2 v=vor(p*5.+warp*2.);e*=.55+.75*smoothstep(.02,.22,v.y);} if(E(1.))e*=.75+.5*ridged(p*4.+warp*3.); if(E(5.))e*=.7+.6*cl;
}

#ifdef BUST
const float TILT=0.;const vec3 EYE=vec3(0.,2.72,-3.85);
#else
const float TILT=.05;const vec3 EYE=vec3(0.,1.6,-6.2);
#endif
const vec3 HEART=vec3(0.,2.8,0.);   // where the spell lives
vec2 screen(vec3 p){vec3 v=p-EYE;return v.xy*2.05/v.z/.93-vec2(0.,TILT/.93);}
vec3 blaze(vec2 uv,out float k){float e;energy(uv*.82,e,k);pick(uv.x+uv.y*.35-.15);return H*min(e,1.4)*.75+mix(H,C,smoothstep(.6,2.2,e))*max(e-.35,0.)*1.05;}
float seg3(vec3 p,vec3 a,vec3 b){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float ell(vec3 p,vec3 r){float k=length(p/r);return (k-1.)*min(r.x,min(r.y,r.z));}
float cone2(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(ra,rb,h);}
// ---- places
float tower(vec3 p,float h,float w){   // a square keep with a spire and four pinnacles
  float d=box(p-vec3(0.,h*.5,0.),vec3(w,h*.5,w));d=min(d,box(p-vec3(0.,h,0.),vec3(w*1.15,.08,w*1.15)));
  float y=p.y-h;vec2 a=abs(p.xz);d=min(d,max(max(a.x,a.y)-w*.95*clamp(1.-y/(w*4.6),0.,1.),max(-y,y-w*4.6))*.9);
  vec2 q=abs(a-w*.98);d=min(d,max(max(q.x,q.y)-w*.17*clamp((w*1.7-y)/w,0.,1.),max(-y-1.5*w,y-w*1.7))*.8);
  d=max(d,-max(arch(vec2(mod(p.x+p.z+w*.4,w*.8)-w*.4,mod(p.y,1.5)),w*.13,.8),-box(p-vec3(0.,h*.5,0.),vec3(w*.93,h*.5,w*.93))-.0));return d;}
float city(vec3 p,float z0,float sz,float tall){vec2 id=floor(p.xz/sz+.5);float d=1e3;
  id.y=max(id.y,z0);for(int i=-1;i<2;i++)for(int j=0;j<2;j++){vec2 k=id+vec2(float(i),float(j)*(p.z>id.y*sz?1.:-1.));if(k.y<z0||k.y>z0+2.)continue;float r=h1(k+3.3);if(r<.18)continue;
    vec2 c=k*sz+(vec2(h1(k),h1(k+5.))-.5)*sz*.4;d=min(d,tower(p-vec3(c.x,-1.,c.y),1.+tall*r*r+abs(c.x)*.22,sz*(.13+.13*h1(k+9.))));}
  return d;}
float tree(vec3 p,float s){float d=1e3,w=.22*s;vec3 a=vec3(0.);mat2 m=rot(-.52),n=rot(1.1);float L=1.25*s;
  for(int i=0;i<5;i++){d=min(d,cone2(p,vec3(0.),vec3(.06*sin(float(i)*3.),L,0.),w,w*.66));p.y-=L*.92;p.x=abs(p.x)-.02;p.xy=m*p.xy;p.xz=n*p.xz;L*=.74;w*=.64;}return d;}
float land(vec2 p){
#if PLACE==0
  return .9*ridged(p*.28+2.)-.55+.16*ridged(p*1.1)-.25*smoothstep(1.6,.4,abs(p.x+.5*sin(p.y*.5)))-.15;
#elif PLACE==1
  float a=0.;vec2 q=p*.55;float w=.30;for(int i=0;i<4;i++){a+=w*(1.-abs(sin(q.x*.8+q.y*1.2+fbm(q)*1.7)));q=rot(.9)*q*1.8;w*=.45;}return a-.35;
#elif PLACE==2
  return .35*fbm(p*.5)-.15+.05*fbm(p*4.);
#else
  return 0.;
#endif
}
float place(vec3 p){float d;
#if PLACE==0
  d=(p.y-land(p.xz))*.55;d=min(d,city(p-vec3(0.,-.6,0.),2.,4.6,6.5)*.75);
  vec2 k=floor(p.xz/2.3+.5);if(k.y>.5&&abs(k.x)>.5){vec3 q=p-vec3(k.x*2.3+.5*sin(k.y*9.),0.,k.y*2.3);d=min(d,(max(length(q.xz+.12*sin(q.y*3.))-.55*clamp(1.-q.y/(1.5+2.2*h1(k)),0.,1.),-q.y-1.))*.5);}   // black spikes
#elif PLACE==1
  d=(p.y-land(p.xz))*.5;d=min(d,city(p-vec3(1.6,-2.2,0.),3.,4.4,7.)*.7);
  float x=abs(p.x-.2),z=p.z-5.5;d=min(d,max(max(abs(z)-.32,-arch(vec2(mod(p.x+.2+1.5,3.)-1.5,p.y),1.08,1.3)),p.y-3.35-.5*fbm(p.xy*2.))*.8);   // a drowned arcade
#elif PLACE==2
  d=(p.y-land(p.xz))*.6;vec2 k=floor((p.xz+vec2(0.,.0))/1.55+.5);if(k.y>-1.5&&k.y<8.5){float a=h1(k+2.);vec3 q=p-vec3(k.x*1.55+(a-.5)*.5,0.,k.y*1.55);if(abs(k.x)>.5||k.y>1.5){q.xy=rot((h1(k+7.)-.5)*.42)*q.xy;float s=.55+.55*a;
    float t=max(arch(vec2(q.x,q.y),.27*s+.08,.55*s),abs(q.z)-.09);if(a>.66){t=min(box(q-vec3(0.,.65*s,0.),vec3(.07,.75*s,.07)),box(q-vec3(0.,.95*s,0.),vec3(.30*s,.07,.07)));t=min(t,(length(vec2(length(q.xy-vec2(0.,.95*s))-.20*s,q.z))-.035));}d=min(d,t*.8);}}
  d=min(d,tree(vec3(p.x+2.75,p.y+.2,p.z-1.6),1.25)*.7);d=min(d,tree(vec3(p.z-3.9,p.y+.2,p.x-3.1),1.5)*.7);d=min(d,city(p-vec3(1.,0.,3.),4.,5.,4.)*.7);
#elif PLACE==3
  d=60.;vec3 q=p-vec3(0.,-.1,0.);d=min(d,(max(length(q.xz)-1.75+.5*ridged(q.xz*.8+q.y*.4)-max(0.,-q.y)*-.42,q.y-.08*fbm(q.xz*3.)))*.5);   // a rock in the sky
  for(int i=0;i<5;i++){float f=float(i);vec3 c=vec3((mod(f,2.)<.5?-1.:1.)*(3.0+1.1*mod(f*1.7,2.)),1.1+1.3*sin(f*2.1+seed),5.+f*2.6);vec3 g=p-c;float w=1.1+.25*sin(f*5.);d=min(d,max(length(g.xz)-w+.5*ridged(g.xz*.8+f)+max(0.,-g.y)*.62,g.y)*.5);d=min(d,tower(g+vec3(0.,.2,0.),1.0+1.3*h1(vec2(f,seed)),.34)*.8);}
#elif PLACE==4
  d=nave(p+vec3(0.,0.,5.2));
#else
  d=p.y-.05*fbm(p.xz*2.);float br=5.4-2.6*smoothstep(-.5,2.6,p.x)+.9*fbm(p.xy*1.6);float w=max(abs(p.z-3.9)-.42,-arch(vec2(mod(p.x+1.45,2.9)-1.45,p.y),1.0,2.1));w=max(w,-max(length(vec2(mod(p.x,2.9)-1.45,p.y-4.35))-.42,-1.));d=min(d,max(w,p.y-br)*.8);   // a broken arcade
  d=min(d,max(length(vec2(mod(p.x,2.9)-1.45,p.z-3.35))-.2,p.y-br+.6));d=min(d,city(p-vec3(-2.,0.,5.),4.,5.2,8.)*.7);
  vec2 k=floor(p.xz/1.25+.5);if(abs(k.x)>.5&&k.y<2.5&&k.y>-2.5){float a=h1(k+4.);vec3 q=p-vec3(k.x*1.25,0.,k.y*1.25);q.xy=rot((a-.5)*1.1)*q.xy;q.zy=rot((h1(k)-.5)*.9)*q.zy;vec2 u=abs(q.xz);float y=(.5+1.5*a*a)*(a>.35?1.:0.);d=min(d,max(max(u.x*.87+u.y*.5,u.y)-.17*clamp((y-q.y)*1.9/y,0.,1.),q.y-y)*.6);}   // crystals
#endif
  return d;}
// ---- subjects
float G;   // how close the last point was to something that glows
float chain(vec3 p,vec3 a,vec3 b){vec3 w=normalize(b-a),u=normalize(cross(w,vec3(.3,.2,1.))),v=cross(w,u);p-=a;float t=dot(p,w),L=length(b-a);vec2 q=vec2(dot(p,u),dot(p,v));float d=1e3;
  for(int i=0;i<2;i++){float s=.62,c=(floor((t+float(i)*s*.5)/s)+.5)*s-float(i)*s*.5;vec3 z=vec3(t-c,i==0?q:q.yx);z.x=max(abs(z.x)-.17,0.);d=min(d,length(vec2(length(z.xy)-.135,z.z))-.050);}return max(d,max(-t,t-L));}
float mage(vec3 h){vec3 g=h/1.16;g.x+=.16*smoothstep(1.1,0.,g.y)*(1.+.35*sin(g.y*6.+1.));g.z+=.05*sin(g.y*5.);float f=figure(vec3(g.x,g.y,-g.z),0.)*1.16;
  vec3 hh=vec3(abs(g.x),g.y,g.z);float hq=clamp((g.y-1.78)/.42,0.,1.);f=min(f,(length(hh-vec3(.10+.17*sin(hq*2.4),1.78+.42*hq,.02+.10*hq))-.052*(1.-hq*.92))*.9);
  f=smin(f,seg3(h,vec3(.20,1.52,.0),vec3(.50,1.72,.12))-.075-.07*smoothstep(1.72,1.5,h.y),.06);vec3 st=vec3(.52,0.,.12);f=min(f,seg3(h,st,st+vec3(.06,2.55,0.))-.026);
  vec3 k=h-st-vec3(.065,2.72,0.);f=min(f,length(vec2(length(k.xy)-.16,k.z))-.026);f=min(f,seg3(k,vec3(0.,.16,0.),vec3(0.,.34,0.))-.018);return min(f,seg3(vec3(abs(k.x),k.yz),vec3(.15,-.02,0.),vec3(.26,.14,0.))-.016)*.72;}
float skull(vec3 p){vec3 a=vec3(abs(p.x),p.yz);
  float d=ell(p-vec3(0.,.28,.15),vec3(.98,.92,1.10));d=smin(d,ell(p-vec3(0.,-.42,-.45),vec3(.60,.52,.55)),.28);d=smin(d,ell(a-vec3(.56,-.30,-.52),vec3(.26,.15,.34)),.12);   // brow to cheek
  d=smin(d,ell(a-vec3(.36,.16,-.86),vec3(.34,.10,.14)),.10);
  d=max(d,-ell(a-vec3(.37,-.13,-.98),vec3(.255,.235,.42)));d=max(d,-ell(a-vec3(.075,-.46,-1.02),vec3(.085,.17,.3)));d=max(d,-ell(a-vec3(1.10,-.28,-.35),vec3(.30,.34,.50)));
  float an=atan(p.x,-(p.z+.42)),rr=length(vec2(p.x,p.z+.42));float cr=abs(mod(an+.09,.18)-.09)*rr;
  float up=max(max(cr-.045,abs(rr-.50)-.05),max(-.98-p.y,p.y+.72));if(abs(an)<1.15)d=min(d,(up-.012)*.8);
  vec3 j=p;j.y+=.16;float jw=ell(j-vec3(0.,-1.16,-.48),vec3(.52,.22,.46));jw=max(jw,-ell(j-vec3(0.,-1.08,-.25),vec3(.40,.34,.42)));jw=smin(jw,seg3(vec3(a.x,j.yz),vec3(.50,-1.05,-.35),vec3(.62,-.35,.05))-.09,.12);
  float lo=max(max(cr-.042,abs(rr-.48)-.045),max(-1.06-j.y,j.y+.86));if(abs(an)<1.1)jw=min(jw,(lo-.012)*.8);return min(d,jw)*.8;}
float hand(vec3 p){   // palm up, fingers closing
  float d=cone2(p,vec3(.1,-2.9,.1),vec3(0.,-.72,0.),.42,.27);d=smin(d,ell(p-vec3(0.,-.35,.05),vec3(.50,.52,.24)),.22);
  for(int i=0;i<5;i++){float f=float(i);vec3 a,b,c,e;if(i<4){float x=-.42+.28*f,l=1.-.10*abs(f-1.4);a=vec3(x,.02+.08*(1.5-abs(f-1.5)),.08);b=a+vec3(x*.55,.52*l,.16);c=b+vec3(x*.10,.42*l,-.24);e=c+vec3(-x*.55,.26*l,-.34);}else{a=vec3(.42,-.45,0.);b=vec3(.86,-.10,-.12);c=vec3(.95,.30,-.28);e=vec3(.78,.58,-.46);}
    d=smin(d,cone2(p,a,b,.125,.10),.07);d=smin(d,length(p-b)-.125,.03);d=min(d,cone2(p,b,c,.10,.08));d=smin(d,length(p-c)-.10,.03);d=min(d,cone2(p,c,e,.085,.006));}
  return d*.8;}
// feathers of one wing, seen from the front: w is measured from the middle of the back, on the right-hand side
float wing(vec3 w,float up){if(length(w-vec3(1.3,2.7,0.))>2.8)return length(w-vec3(1.3,2.7,0.))-2.5;float d=1e3;for(int i=0;i<11;i++){float f=float(i)/10.,a=mix(1.32+up,-1.05+up,f),l=mix(1.5,1.15,f)+.55*sin(f*3.1);vec3 r0=vec3(.22+.62*sin(min(f*2.6,1.57)),2.35+.60*(1.-f)*sin(min(f*3.+.5,1.57)),0.),r1=r0+vec3(cos(a),sin(a),.12)*l;
  vec3 z=w-r0,e=r1-r0;float t=clamp(dot(z,e)/dot(e,e),0.,1.);vec3 c=z-e*t;d=min(d,(length(c*vec3(1.,1.,2.6))-.17*sin(.35+2.6*t))*.5);}return d;}
float webbed(vec2 q){float x=q.x/2.3,top=.25+1.55*sin(min(x*2.4,1.57))-1.9*max(x-.62,0.),low=-.75+.9*x+.42*abs(sin(x*9.42));return max(max(q.y-top,low-q.y),max(-q.x,q.x-2.3))*.55;}   // a bat's wing
float hero(vec3 p){float d=1e3;G=1e3;
#if FORM>10
  p.x*=side;
#endif
  vec3 h=p-HEART;
#if FORM==0
  {float s=side;d=mage(vec3((p.x-s*1.15)*-s,p.y-.1,p.z+1.3));}
#elif FORM==1
  for(int i=0;i<22;i++){float f=float(i)+.5,y=1.-f/11.,r=sqrt(1.-y*y),a=f*2.39996+seed;vec3 w=vec3(r*cos(a),y,r*sin(a));float q=h1(vec2(f,2.)),l=1.05+.95*q*q,t=clamp(dot(h,w),.32,l);vec3 c=h-w*t;float th=.21*(1.-abs((t-.62)/(l-.25))*.92);d=min(d,(max(abs(c.x)+abs(c.y)+abs(c.z),length(c)*1.25)-th*1.5)*.5);}   // crystal shards flying from a bright core
  for(int i=0;i<12;i++){float f=float(i);vec3 c=vec3(cos(f*2.4),sin(f*1.7+seed),sin(f*2.4))*(1.9+.5*sin(f*3.));vec3 q=h-c;q.xy=rot(f)*q.xy;q.yz=rot(f*1.7)*q.yz;d=min(d,(abs(q.x)+abs(q.y)*.45+abs(q.z)-.17-.08*sin(f*7.))*.5);}
  G=length(h)-.38;d=min(d,G);
#elif FORM==2
  {vec2 q=vec2(p.x,p.y-.45);float a=arch(q,1.22,2.1);d=max(abs(a-.20)-.20,abs(p.z)-.36);d=min(d,max(abs(a-.10)-.09,abs(p.z)-.50));d=min(d,max(abs(a-.40)-.05,abs(p.z)-.44));d=max(d,-p.y);
   float an=atan(q.y-2.1,q.x);d=min(d,max(length(vec2(a-.52,mod(an*2.2+.25,.5)-.25))-.10,abs(p.z)-.12)*.7);d=min(d,box(vec3(abs(p.x)-1.52,p.y-.3,p.z),vec3(.36,.34,.58))-.02);
   for(int i=0;i<4;i++){float f=float(i);d=min(d,box(p-vec3(0.,.06+.11*f,-.95+.22*f),vec3(1.9-.16*f,.06+.11*f,.9-.10*f))-.01);}
   vec3 g=vec3(abs(p.x)-1.62,p.y-2.62,p.z);d=min(d,max(max(abs(g.x),abs(g.z))-.16*clamp((1.5-g.y)*1.2,0.,1.),max(-g.y-2.,g.y-1.5))*.8);}
#elif FORM==3
  {vec3 g=(p-vec3(0.,-.35,2.6))/2.45;d=figure(g,1.)*2.45*.7;vec3 m=p-vec3(side*-.9,.1,-2.0);d=min(d,figure(vec3(m.x,m.y,-m.z)/.52,0.)*.52*.7);}
#elif FORM==4
  {vec3 q=h;q.xy=rot(.16*side)*q.xy;q.xz=rot(.5)*q.xz;float r=length(q.xz),y=abs(q.y),a=atan(q.z,q.x);d=max(r-.98-.03*cos(a*6.),abs(y-1.52)-.09);d=min(d,max(r-.82,abs(y-1.36)-.06));d=min(d,max(r-1.06,abs(y-1.66)-.05)-.01);
   float s=2.0944,w=mod(a+s*.5,s)-s*.5;vec3 k=vec3(r*cos(w)-.82,q.y,r*sin(w));float tw=q.y*5.;d=min(d,(length(k.xz+.035*vec2(cos(tw),sin(tw)))-.075-.035*smoothstep(.16,.0,abs(y-.0))-.03*smoothstep(.1,.0,abs(y-.9)))*.8);d=max(d,y-1.75);
   d=min(d,cone2(vec3(q.x,y,q.z),vec3(0.,1.7,0.),vec3(0.,2.15,0.),.16,.01));float R=.07+.62*pow(clamp(y/1.3,0.,1.),.62)*smoothstep(1.55,1.05,y);G=max(r-R,y-1.32)*.7;d=min(d,G);}
#elif FORM==5
  {vec3 q=h/1.22;q.y-=.10;q.xz=rot(.38*side)*q.xz;q.yz=rot(-.10)*q.yz;d=skull(q)*1.22;G=min(length(vec3(abs(q.x)-.37,q.y+.13,q.z+.62))-.10,1e3)*1.22;d=min(d,G);
   vec3 c=vec3(abs(q.x),q.yz);float y=clamp((c.y-.55)/1.1,0.,1.);
#if PLACE!=2 && PLACE!=4
   d=min(d,(length(c-vec3(.72+.55*sin(y*2.2),.55+1.1*y,.05-.35*y))-.20*(1.-y*.93))*.75);   // horns
#endif
   }
#elif FORM==6
  G=length(h)-.50;d=G;{float r=length(h);d=min(d,max(abs(r-.74)-.045,min(min(abs(h.x),abs(h.y)),abs(h.z))-.055));d=min(d,max(abs(r-.74)-.05,abs(abs(h.x*.7+h.y*.7)-.30)-.03));}
  for(int i=0;i<6;i++){float a=float(i)*1.0472+.35+.25*sin(float(i)*4.+seed);vec3 w=vec3(cos(a),sin(a),.45*sin(float(i)*2.6+seed)-.1);d=min(d,chain(h,w*.76,w*5.));}
#elif FORM==7
  {vec3 q=p-vec3(0.,.1,0.);q.xy=rot(.13*side)*q.xy;q.xz=rot(.42*side)*q.xz;float y=q.y,w=mix(.20,.34,clamp(y/3.1,0.,1.));float bl=max((abs(q.x)*.42+abs(q.z)*.91)-w*.42,max(-y-.6,y-3.15));bl=max(bl,-(length(vec2(q.x,abs(q.z)-.17))-.085)*step(y,2.9));d=bl*.8;
   float x=abs(q.x);d=min(d,ell(vec3(x-.55,y-3.18-.20*x*x*1.6,q.z),vec3(.66,.13,.14))*.8);d=min(d,(length(vec3(x-1.12,y-3.50,q.z))-.15));d=min(d,cone2(vec3(x,y,q.z),vec3(1.12,3.5,0.),vec3(1.30,3.98,0.),.10,.008));
   d=min(d,length(q.xz)-.085-.018*sin(y*36.)+step(4.25,y)*9.+step(y,3.2)*9.);d=min(d,length(vec2(length(q.xy-vec2(0.,4.42))-.20,q.z))-.065);G=length(q-vec3(0.,4.42,0.))-.13;G=min(G,length((q-vec3(0.,3.2,-.10))*vec3(1.,1.,1.))-.12);d=min(d,G);
   d=min(d,(length((p-vec3(0.,-.25,0.))*vec3(.8,1.3,.9))-.85+.25*ridged(p.xz*1.1+p.y))*.55);}
#elif FORM==8
  d=hand((h-vec3(0.,-.55,0.))*vec3(side,1.,1.)/1.55)*1.55;G=length(h-vec3(0.,.62,-.15))-.36-.03*sin(h.x*14.)*sin(h.y*13.);d=min(d,G);
#elif FORM==9
  {vec3 q=p-vec3(0.,.15,.2);d=figure(q/1.72,0.)*1.72*.72;vec3 w=vec3(abs(q.x),q.y,q.z-.34);if(length(w-vec3(1.3,2.7,0.))<2.6)for(int i=0;i<11;i++){float f=float(i)/10.,a=mix(1.32,-1.05,f),l=mix(1.5,1.15,f)+.55*sin(f*3.1);vec3 r0=vec3(.22+.62*sin(min(f*2.6,1.57)),2.35+.60*(1.-f)*sin(min(f*3.+.5,1.57)),0.),r1=r0+vec3(cos(a),sin(a),.12)*l;
    vec3 z=w-r0,e=r1-r0;float t=clamp(dot(z,e)/dot(e,e),0.,1.);vec3 c=z-e*t;d=min(d,(length(c*vec3(1.,1.,2.6))-.17*sin(.35+2.6*t)*1.)*.5);}else d=min(d,length(w-vec3(1.3,2.7,0.))-2.4);
   vec3 k=q-vec3(0.,3.15,.25);float hr=length(k.xy);G=length(vec2(hr-.62,k.z))-.03;float an=abs(mod(atan(k.y,k.x),.5236)-.2618)*hr;G=min(G,max(max(an-.05*(1.-(hr-.66)/.34),abs(k.z)-.02),max(.66-hr,hr-1.))*.7);d=min(d,G);}
#elif FORM==11
  {vec3 a=vec3(1.9,-.7,1.3);float q0=.70;for(int i=1;i<15;i++){float t=float(i)/14.;vec3 b=vec3(1.9-3.1*sin(t*2.5)*(1.-.35*t)+.75*t*t*t,-.7+4.25*pow(t,.9),1.3-1.5*sin(t*1.9));float q1=mix(.70,.40,t);d=smin(d,cone2(p,a,b,q0,q1),.05);vec3 o2=normalize(vec3(.55,.55,.45));d=min(d,cone2(p,b,b+o2*(q1+.50-.12*t),.13,.005)*.8);a=b;q0=q1;}   // the neck and its spines
   vec3 k=p-a-vec3(-.12,.16,-.20);k.xz=rot(.62)*k.xz;k.xy=rot(-.10)*k.xy;k/=1.75;vec3 m=vec3(k.x,k.y,abs(k.z));float hd=ell(k,vec3(.42,.30,.31));hd=smin(hd,ell(k-vec3(-.52,.0,0.),vec3(.50,.15,.19)),.12);vec3 j=k-vec3(-.10,-.22,0.);j.xy=rot(-.50)*j.xy;hd=smin(hd,ell(j-vec3(-.42,-.04,0.),vec3(.50,.08,.16)),.05);
   hd=smin(hd,ell(m-vec3(-.22,.19,.20),vec3(.26,.07,.09)),.05);hd=min(hd,length(m-vec3(-.95,.08,.09))-.05);hd=min(hd,cone2(m,vec3(.12,.20,.18),vec3(.62,.46,.34),.11,.06));hd=min(hd,cone2(m,vec3(.62,.46,.34),vec3(1.02,.92,.30),.06,.005));hd=min(hd,cone2(m,vec3(.22,-.05,.28),vec3(.68,.02,.50),.08,.005));hd=min(hd,cone2(m,vec3(.1,-.2,.24),vec3(.48,-.34,.42),.06,.005));
   for(int i=0;i<4;i++){float f=float(i);hd=min(hd,cone2(m,vec3(-.50-.13*f,-.10,.13-.02*f),vec3(-.52-.13*f,-.31+.03*f,.13-.02*f),.035,.003));}d=min(d,hd*1.75*.8);G=(length(m-vec3(-.33,.085,.225))-.062)*1.75;d=min(d,G);
   vec3 w=vec3(abs(p.x-.35),p.y-2.0,p.z-1.9-.15*abs(p.x))/1.25;if(w.x<3.2&&abs(w.z)<1.){float s2=webbed(w.xy);d=min(d,1.25*max(s2,abs(w.z)-.025-.05*pow(abs(sin(w.x*4.1)),14.)));d=min(d,1.25*cone2(w,vec3(0.,0.,0.),vec3(1.5,1.78,0.),.12,.07));d=min(d,1.25*cone2(w,vec3(1.5,1.78,0.),vec3(2.35,1.0,0.),.07,.01));d=min(d,1.25*cone2(w,vec3(1.5,1.78,0.),vec3(1.55,2.15,-.1),.05,.004));}}
#elif FORM==12
  G=length(h-vec3(0.,.15,0.))-.78;d=G;for(int i=0;i<6;i++){float f=float(i),s=mod(f,2.)<.5?-1.:1.,k=floor(f*.5);vec3 a=vec3(s*(.62+.52*k),-.5,.9+.25*k-1.9*step(2.,k));float g=1.45+.12*k,q0=.40-.05*k;float tw=.5*sin(f*2.3+seed);if(length(p.xz-a.xz)<3.2)for(int j=1;j<12;j++){float t=float(j)/11.;g+=(-.34*sin(t*3.6+f*.3)+.95*t*t*t)*(k<.5?.62:.85);float l=.56*(1.-.35*t)*(1.15-.08*k);vec3 b=a+vec3(s*cos(g)*l,sin(g)*l,tw*.16*sin(t*5.));float q1=(.40-.05*k)*pow(1.-t,.8)+.02;d=smin(d,cone2(p,a,b,q0,q1),.03);vec3 u=b+vec3(-s*sin(g),cos(g),-.75)*q1*.72;d=min(d,length(p-u)-q1*.30);a=b;q0=q1;}}
#elif FORM==13
  {vec3 q=h-vec3(0.,1.35,0.);q.xy=rot(.20)*q.xy;q.y+=1.35;float R=length(q.xz),y=q.y,pr=.60+.10*smoothstep(.9,-.5,y)+.62*pow(smoothstep(-.2,-1.15,y),1.7);pr*=sqrt(clamp(1.-pow(max(y-.45,0.)/.62,2.),0.,1.));d=max(max(R-pr,y-1.08),-1.15-y);d=max(d,-max(R-pr+.10,y-.9))*.62;
   d=min(d,length(vec2(R-1.30,y+1.13))-.075);d=min(d,length(vec2(R-.83,y+.55))-.04);d=min(d,length(vec2(R-.72,y-.18))-.045);d=min(d,length(vec2(R-.70,y-.32))-.03);float an=atan(q.z,q.x);vec2 c=vec2((mod(an+.3927,.7854)-.3927)*R,y+.18);d=min(d,max(min(box(vec3(c,0.),vec3(.03,.22,9.)),box(vec3(c-vec2(0.,.06),0.),vec3(.12,.03,9.))),abs(R-.76)-.05)*.8);
   d=min(d,length(vec2(length(q.xy-vec2(0.,1.22))-.17,q.z))-.06);d=min(d,seg3(q,vec3(0.,.8,0.),vec3(0.,-1.2,0.))-.045);G=length(q-vec3(0.,-1.32,0.))-.20;d=min(d,G);
   float bm=box(h-vec3(0.,1.62,0.),vec3(1.75,.17,.20))-.03;d=min(d,bm);vec3 s=vec3(abs(h.x),h.yz);d=min(d,box(s-vec3(1.62,-.9,0.),vec3(.15,2.9,.17))-.02);d=min(d,cone2(s,vec3(1.62,1.9,0.),vec3(1.62,2.75,0.),.17,.01));d=min(d,cone2(s,vec3(1.62,.7,0.),vec3(.85,1.5,0.),.09,.09));}
#elif FORM==14
  {vec3 a=vec3(abs(p.x),p.yz);for(int i=0;i<3;i++){float f=float(i);d=min(d,box(p-vec3(0.,.1+.2*f,-.25*2.+.25*f),vec3(1.9-.25*f,.1+.2*f,1.15-.16*f))-.01);}
   d=min(d,box(p-vec3(0.,1.15,0.),vec3(.82,.62,.52))-.03);d=min(d,box(a-vec3(.84,1.95,-.08),vec3(.12,.10,.58))-.03);d=min(d,box(a-vec3(.84,1.4,-.56),vec3(.10,.55,.09))-.02);d=min(d,length(a-vec3(.84,2.06,-.66))-.17);
   float ar=arch(vec2(p.x,p.y-.9),.86,2.2);d=min(d,max(ar,abs(p.z-.46)-.10));d=min(d,max(abs(ar)-.07,abs(p.z-.42)-.18));d=max(d,-max(max(abs(ar+.20)-.035,abs(p.z-.30)-.07),1.9-p.y));
   for(int i=0;i<6;i++){float f=float(i),x=.10+.19*f,y0=3.75-.30*f-.03*f*f;d=min(d,cone2(a,vec3(x,y0-.4,.46),vec3(x+.05*f*f*.35,y0+1.45-.16*f,.46),.085,.006));}
   d=min(d,skull((p-vec3(0.,3.62,.28))/.34)*.34);G=length(vec3(a.x-.126,p.y-3.576,p.z+.0))-.045;vec3 u=p-vec3(0.,2.55,.28);G=min(G,(abs(u.x)*1.5+abs(u.y)*.8+abs(u.z)*1.5-.24)*.5);d=min(d,G);}
#elif FORM==15
  {vec3 q=p-vec3(-.25,2.35,.25);q.yz=rot(-.10)*q.yz;q.xy=rot(.07)*q.xy;float y=q.y,w=y>.85?mix(1.02,.66,(y-.85)/1.05):mix(.60,1.02,(y+2.15)/3.);float sh=max((abs(q.x)-w)*.92,max(-2.15-y,y-1.9));d=max(sh,abs(q.z)-.42);d=max(d,-max(sh+.13,-.26-(-q.z)*-1.-.0+(.0)));d=max(d,-max(sh+.13,q.z-.24));G=max(max(sh+.14,abs(q.z-.25)-.03),-1e3);d=min(d,G);d=min(d,max(abs(sh+.05)-.06,abs(q.z+.43)-.04));
   vec3 l=p-vec3(1.55,1.85,-.55);l.xy=rot(-.30)*l.xy;l.xz=rot(-.55)*l.xz;y=l.y;w=y>.72?mix(.88,.56,(y-.72)/.95):mix(.52,.88,(y+1.9)/2.62);sh=max((abs(l.x)-w)*.92,max(-1.9-y,y-1.67));d=min(d,max(sh,abs(l.z)-.09));d=min(d,max(abs(sh+.08)-.03,abs(l.z+.1)-.04));d=min(d,min(box(l-vec3(0.,.05,-.12),vec3(.07,1.05,.05)),box(l-vec3(0.,.55,-.12),vec3(.42,.07,.05)))-.01);
   vec3 b=q-vec3(0.,0.,.02);float an=sin(y*2.);d=min(d,figure(vec3(b.x,b.y+2.2,b.z)/1.72,0.)*1.72*.7);}
#elif FORM==16
  {vec3 q=p-vec3(-.15,.1,.1);d=figure(vec3(q.x+.10*sin(q.y*1.4),q.y,q.z)/2.02,0.)*2.02*.7;d=max(d,-(q.y-.25-.35*abs(sin(atan(q.z,q.x)*6.))));vec3 a=vec3(1.15,-.1,-.62),b=vec3(.62,4.45,-.62);d=min(d,cone2(p,a,b,.055,.05));
   d=smin(d,cone2(q,vec3(.52,2.55,-.1),vec3(1.05,2.25,-.66),.20,.11),.1);d=min(d,length(q-vec3(1.05,2.25,-.70))-.12);d=smin(d,cone2(q,vec3(-.5,2.5,-.1),vec3(.90,3.05,-.66),.18,.10),.1);d=min(d,length(q-vec3(.92,3.07,-.70))-.11);
   vec2 u=p.xy-vec2(-.72,2.72);float cr=max(length(u)-2.02,1.92-length(u-vec2(-.10,-.42)));cr=max(cr,-(p.y-3.1));cr=max(cr,p.x-.72);d=min(d,max(cr,abs(p.z+.62)-.035)*.8);float eg=max(max(cr,abs(p.z+.62)-.045),length(u-vec2(-.10,-.42))-1.99)*.8;d=min(d,length(p-vec3(.63,4.4,-.62))-.11);d=min(d,cone2(p,vec3(.63,4.4,-.62),vec3(.60,5.0,-.62),.07,.004));
   vec3 e=vec3(abs(q.x+.03),q.y-3.42,q.z+.34);G=min(eg,length(e-vec3(.085,0.,0.))-.05);d=min(d,G);}
#elif FORM==17
  {vec3 q=p-vec3(0.,.25,.2);vec3 w=vec3(abs(q.x),q.y-.05,q.z-.12);d=wing(w,.30);float b=ell(vec3(q.x,q.y-2.45,q.z),vec3(.36,.78,.36));b=smin(b,cone2(q,vec3(0.,3.0,-.02),vec3(-.06,3.62,-.14),.24,.15),.14);b=smin(b,length(q-vec3(-.08,3.72,-.18))-.21,.06);b=min(b,cone2(q,vec3(-.16,3.72,-.28),vec3(-.52,3.60,-.42),.10,.006));
   for(int i=0;i<3;i++){float f=float(i);b=min(b,cone2(q,vec3(-.02+.05*f,3.88,-.10),vec3(.10+.20*f,4.38-.12*f,.05),.05,.005));}for(int i=0;i<5;i++){float f=float(i)-2.;vec3 r1=vec3(f*.42,.15+.12*f*f,.15);vec3 z=q-vec3(0.,1.95,.05),e=r1-vec3(0.,1.95,.05);float t=clamp(dot(z,e)/dot(e,e),0.,1.);b=min(b,(length((z-e*t)*vec3(1.,1.,2.))-.05-.13*sin(t*2.9))*.55);}
   for(int i=0;i<2;i++){float s=i==0?-1.:1.;b=min(b,cone2(q,vec3(s*.16,1.85,-.15),vec3(s*.30,1.42,-.42),.06,.035));}d=min(d,b*.85);G=min(length(q-vec3(-.17,3.77,-.36))-.045,(abs(q.x)*1.4+abs(q.y-2.62)*.8+abs(q.z+.36)-.17)*.5);d=min(d,G);}
#elif FORM==18
  {vec3 q=p+vec3(0.,.25,0.);q.x+=.16*sin(q.y*1.3);d=tree(vec3(q.x,q.y,q.z),1.34)*.72;for(int i=0;i<7;i++){float a=float(i)*.898+.3;d=smin(d,cone2(q,vec3(0.,.85,0.),vec3(cos(a)*1.7,.02,sin(a)*1.3),.22,.05),.12);}G=ell(q-vec3(.02,1.15,-.34),vec3(.15,.34,.12));d=max(d,-ell(q-vec3(.02,1.15,-.38),vec3(.22,.46,.22)));
   for(int i=0;i<4;i++){float f=float(i);vec3 c=vec3(-1.55+1.02*f,2.55+.35*sin(f*2.3+1.),-.35+.2*sin(f*4.));d=min(d,seg3(q,c,c+vec3(0.,1.1,0.))-.018);vec3 z=q-c;d=min(d,max(abs(length(z*vec3(1.,.75,1.))-.24)-.018,abs(sin(atan(z.z,z.x)*3.))*.24-.045)*.8);G=min(G,length(z)-.115);}d=min(d,G);}
#elif FORM==19
  {vec3 q=h-vec3(0.,-.1,0.),a=vec3(abs(q.x),q.yz);d=ell(q-vec3(0.,.85,.45),vec3(.80,1.0,.80));d=min(d,ell(q-vec3(0.,-.32,0.),vec3(.44,.50,.40)));d=smin(d,ell(q-vec3(0.,-.78,-.15),vec3(.27,.26,.27)),.08);
   for(int i=0;i<4;i++){float f=float(i);vec3 s0=vec3(.34,-.10-.16*f,-.08),k=vec3(1.30+.22*sin(f*2.),1.55-.82*f,-.55+.1*f),e=vec3(1.75+.30*sin(f*1.7+.5),2.35-1.38*f-(f>1.5?.55:.0),.1);if(i==3)e=vec3(1.35,-2.5,-.1);d=min(d,cone2(a,s0,k,.10,.075));d=min(d,length(a-k)-.10);vec3 m=mix(k,e,.5)+vec3(.28,.0,0.);d=min(d,cone2(a,k,m,.075,.05));d=min(d,cone2(a,m,e,.05,.008));}
   d=min(d,cone2(a,vec3(.12,-.92,-.32),vec3(.05,-1.28,-.42),.075,.006));G=min(length(a-vec3(.085,-.72,-.40))-.06,length(a-vec3(.19,-.62,-.34))-.042);vec2 mk=abs(vec2(q.x,q.y-.80));G=min(G,max(max(mk.x-.05-mk.y*.62,mk.y-.36),max(ell(q-vec3(0.,.85,.45),vec3(.83,1.03,.83)),q.z-.2))*.8);d=min(d,G);}
#elif FORM==21
  {vec3 q=h-vec3(0.,-.15,0.);q.yz=rot(.20)*q.yz;q.xy=rot(.07)*q.xy;float R=length(q.xz),y=q.y,an=atan(q.z,q.x);float bo=.98*sqrt(clamp(1.-pow((y-.95)/1.05,2.),0.,1.));d=max(R-bo-.02*abs(sin(an*6.))*step(y,.55),max(y-.95,-.12-y));d=max(d,-max(R-bo+.09,.1-y))*.7;d=min(d,length(vec2(R-.97,y-.95))-.06);d=min(d,length(vec2(R-.985,y-.62))-.025);
   float st=.10+.13*exp(-pow((y+.55)*7.,2.))+.55*smoothstep(-1.1,-1.62,y)+.10*smoothstep(-.35,-.05,y);d=min(d,max(R-st,max(-1.66-y,y-.05))*.7);d=min(d,length(vec2(R-.76,y+1.64))-.06);vec3 s=vec3(abs(q.x),q.yz);d=min(d,(length(vec2(length((s.xy-vec2(.98,.42))*vec2(1.,.8))-.38,s.z))-.05)*.8);d=min(d,skull((q-vec3(0.,.36,-.86))/.26)*.26);
   float a2=mod(an+.3,.6283)-.3141;G=length(vec3(a2*R,y-.78,R-.99))-.05;float fl=clamp((y-.8)/1.7,0.,1.);vec2 fo=q.xz+.13*fl*vec2(sin(y*5.),cos(y*4.));G=min(G,max(length(fo)-.80*(1.-fl)*(.72+.28*sin(y*6.+an*3.)*fl)-.01,y-2.45)*.4+max(.8-y,0.)*2.);d=min(d,G);}
#elif FORM==22
  {vec3 q=p;q.xz=rot(.42)*q.xz;d=tower(q,2.75,.60);vec3 a=vec3(abs(q.x),q.y,abs(q.z));d=min(d,tower(a-vec3(.72,0.,.72),1.75,.21));d=min(d,box(q-vec3(0.,.5,0.),vec3(.86,.55,.86))-.02);for(int i=0;i<3;i++){float f=float(i);d=min(d,box(q-vec3(0.,1.15+.72*f,0.),vec3(.66,.04,.66))-.01);}
   d=min(d,(length((q-vec3(0.,-.35,0.))*vec3(.62,1.25,.62))-.85+.30*ridged(q.xz*.9+q.y))*.55);vec2 u=abs(q.xz);float fx=max(u.x,u.y),s=min(u.x,u.y)*1.;vec2 c=vec2(u.x>u.y?q.z:q.x,q.y-2.30);float cl=max(length(c)-.33,abs(fx-.62)-.03);d=min(d,max(abs(length(c)-.36)-.05,abs(fx-.64)-.05));G=max(cl,-max(min(abs(c.x),abs(c.y))-.022,.05-length(c)));vec2 w2=vec2(abs(c.x)-.24,q.y-.95);G=min(G,max(arch(w2,.085,.42),max(.0-w2.y,abs(fx-.62)-.03)));d=min(d,G);}
#elif FORM==23
  {float R=length(h);G=R-.92;d=G;float an=atan(h.y,h.x),e=max(length(h.xy-vec2(0.,-.95))-1.50,length(h.xy-vec2(0.,.95))-1.50);float li=max(abs(R-1.02)-.075,-e);d=min(d,li*.7);d=min(d,max(abs(e-.02)-.06,abs(R-1.06)-.09)*.7);
   float s=.5236,k=(mod(an+s*.5,s)-s*.5),rr=length(h.xy);d=min(d,max(abs(k)*rr-.12*clamp((1.95+.25*cos(an*6.)-rr)/.9,0.,1.),max(abs(h.z)-.12*clamp((2.1-rr),0.,1.),1.-rr))*.6);
   for(int i=0;i<5;i++){float f=float(i)-2.;vec3 a=vec3(f*.30,-.95+.06*f*f,.1);for(int j=1;j<6;j++){float t=float(j)/5.;vec3 b=vec3(f*(.30+.20*t)+.16*sin(t*5.+f*2.),-.95-1.9*t+.06*f*f,.1+.2*sin(t*4.+f));d=min(d,cone2(h,a,b,.10*(1.-t)+.035,.10*(1.-t)+.015));a=b;}}}
#elif FORM==24
  {vec3 q=h-vec3(0.,.0,0.);q.yz=rot(.24)*q.yz;q.xz=rot(.25)*q.xz;float R=length(q.xz),an=atan(q.z,q.x),fl=1.+.10*(q.y);R/=fl;float n=.7854,k=(mod(an+n*.5,n)-n*.5)*R;d=max(abs(R-1.15)-.05,abs(q.y+.42)-.26);d=min(d,length(vec2(R-1.17,q.y+.68))-.07);d=min(d,length(vec2(R-1.17,q.y+.16))-.055);
   float yy=q.y+.16,pt=max(abs(k)-.36*pow(clamp(1.-yy/1.35,0.,1.),1.6)-.015,max(-yy,yy-1.35));d=min(d,max(pt,abs(R-1.15)-.04)*.6);d=min(d,length(vec3(k,yy-1.42,R-1.15))-.10);float k2=(mod(an,n)-n*.5)*R;d=min(d,max(abs(k2)-.12*clamp(1.-yy/.62,0.,1.)-.01,max(abs(R-1.15)-.035,max(-yy,yy-.62)))*.6);
   G=(abs(k)+abs(q.y+.42)*.75+abs(R-1.20)-.17)*.55;G=min(G,length(vec3(k2,q.y+.42,R-1.20))-.06);G=min(G,length(vec3(k,yy-.42,R-1.19))-.07);d=min(d,G);d*=.9;
   vec3 c=p-vec3(0.,.55,0.);float cr=length(c.xz),pl=max(cr-.42-.05*cos(atan(c.z,c.x)*8.),abs(c.y)-.9);pl=min(pl,max(cr-.72,abs(c.y-.72)-.07)-.02);pl=min(pl,max(cr-.62,abs(c.y-.55)-.05)-.02);d=min(d,pl*.8);}
#elif FORM==25
  {vec3 q=h;q.xy=rot(.06)*q.xy;float R=length(q.xz),y=q.y,an=atan(q.z,q.x),n=.5236,k=(mod(an+n*.5,n)-n*.5)*R,pr=y<.45?.92:.92*sqrt(clamp(1.-pow((y-.45)/1.0,2.),0.,1.));d=max(length(vec2(k,(R-pr)*.8))-.036,max(-1.05-y,y-1.42))*.7;
   d=min(d,length(vec2(R-.92,y-.45))-.055);d=min(d,length(vec2(R-.92,y+.35))-.04);d=min(d,max(R-1.05,abs(y+1.10)-.07)-.02);d=min(d,max(R-.9,abs(y+1.24)-.07)-.02);d=min(d,cone2(vec3(q.x,-y,q.z),vec3(0.,1.25,0.),vec3(0.,2.05,0.),.30,.01));d=min(d,length(q-vec3(0.,1.48,0.))-.14);d=min(d,(length(vec2(length(q.xy-vec2(0.,1.78))-.16,q.z))-.045));d=min(d,chain(q,vec3(0.,1.9,0.),vec3(0.,5.,0.)));
   vec2 u=vec2(k,y-.50);d=min(d,max(length(vec2(length(u-vec2(0.,.0))-.13,0.))-.03,abs(R-.97)-.03)*.8);float w=.10*sin(y*5.+seed);vec3 z=vec3(q.x+w*smoothstep(0.,-1.,y),y,q.z);G=length(z-vec3(0.,.12,0.))-.27;G=smin(G,cone2(z,vec3(0.,.0,0.),vec3(0.,-.85,0.),.24,.02),.12);G=max(G,-(length(vec3(abs(z.x)-.095,z.y-.16,z.z+.25))-.06));d=min(d,G);}
#elif FORM==10
  for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec3 q=(p-vec3(s*1.38,.12,.1))/1.5;q=vec3(q.z*-s,q.y,q.x*s);q=vec3(q.x*.9-q.z*.44*1.,q.y,q.z*.9+q.x*.44);d=min(d,figure(q,i==0?1.:0.)*1.5*.72);}
#endif
  return d;}
float map(vec3 p){
#if FORM==20
  return place(p);
#else
  return min(place(p),hero(p));
#endif
}
// ---- light
vec3 other(){
#if PLACE==0
  return vec3(.10,.085,.26);
#elif PLACE==1
  return vec3(.17,.07,.30);
#elif PLACE==2
  return vec3(.05,.16,.24);
#elif PLACE==3
  return vec3(.20,.16,.34);
#elif PLACE==4
  return vec3(.09,.12,.34);
#else
  return vec3(.05,.10,.34);
#endif
}
vec3 vault(vec3 d){   // the sky
  vec2 u=d.xy/max(d.z,.15);float c=fbm(u*vec2(1.5,2.6)+seed),r=ridged(u*1.3+c*1.5+seed);pick(u.x);vec3 s=mix(D*.8+other()*.30,M*1.15,smoothstep(.34,.80,c)*smoothstep(1.7,-.1,u.y));s+=H*.20*pow(r,4.);
#if PLACE==5 || PLACE==1 || PLACE==0
  vec2 m=u-(PLACE==5?vec2(side*-.34,.95):PLACE==1?vec2(side*-.52,1.05):vec2(side*-.45,1.1));float R=PLACE==5?.46:PLACE==1?.20:.24,l=length(m);
#if PLACE==0
  s+=(H+C*.4)*(.030/(abs(l-R)+.02))*smoothstep(R-.03,R,l);s*=smoothstep(R-.02,R,l)*.97+.03;   // a black sun
#else
  float cr=fbm(m*9./R*.2+3.);vec3 mo=mix(H,C,.75)*(.62+.6*cr)*mix(.55,1.,smoothstep(-R,R,-m.x+m.y));s=mix(s,mo*1.05,smoothstep(R,R-.008,l));s+=mix(M,H,.6)*.10/(max(l-R,0.)+.10);s*=1.-.45*smoothstep(.45,.75,c)*smoothstep(R+.3,R-.1,l);
#endif
#elif PLACE==3
  s=mix(s,mix(M,H,.5)*.9,smoothstep(.9,-.1,abs(u.y))*(.4+.9*c));s+=C*.16*smoothstep(1.1,.0,length(u-vec2(side*-.5,.7)));
#endif
  return s;}
vec3 shade(vec3 p,vec3 n,vec3 d,out float wet){
  bool me=false;
#if FORM!=20
  me=hero(p)<place(p)+.004;if(me&&G<.012){float f=pow(1.-max(0.,dot(n,-d)),2.);pick(screen(p).x);wet=0.;
#if FORM==4
    vec3 q=p-HEART;float lev=q.y>0.?smoothstep(.72,.68,q.y+.05*sin(q.x*6.)):smoothstep(-.62,-.66,q.y+.35*length(q.xz));return mix(D*.6+H*.10,mix(H,C,.45)*(1.1+.8*ridged(q.xy*4.)),lev)+C*f*1.1+C*pow(max(0.,dot(n,normalize(vec3(-.5,.6,-.7)))),30.);
#elif FORM==15
    vec2 q=p.xy-vec2(-.25*side,2.4);float a=atan(q.y,q.x),l=length(q);return mix(M*.9,H*1.2+C*.45,pow(fbm(vec2(a*1.2+l*2.2,l*2.)+seed),1.4)*1.7)*(1.25-.35*l)+C*.5*smoothstep(1.,.0,l);
#elif FORM==7 || FORM==9
    return mix(H,C,.55)*1.9;
#elif FORM==23 || FORM==12
    vec3 q=p-HEART;
#if FORM==12
    q=(q-vec3(0.,.15,0.))*1.18;
#endif
    q.xy-=vec2(side*.05,-.06);float l=length(q.xy)*(q.z<0.?1.:9.),a=atan(q.y,q.x),fb=ridged(vec2(a*3.,l*2.5+seed));vec3 iris=mix(C*1.5,H*1.1,smoothstep(.16,.46,l))*(.45+1.1*fb);iris*=smoothstep(.07,.10,abs(q.x)*1.+.16*q.y*q.y);vec3 wh=mix(vec3(.62,.55,.50),H*.5,smoothstep(.45,.8,l))*(.5-.35*smoothstep(.55,.85,ridged(vec2(a*2.,l*1.5))));return mix(iris,wh*.8,smoothstep(.46,.50,l))*(1.-.75*smoothstep(.06,.0,abs(l-.47)))+C*pow(max(0.,dot(n,normalize(vec3(-.35,.55,-.8)))),60.)*1.6;
#else
    return mix(C*1.5+H*.4,H*1.4,f)*(.75+.6*ridged(p.xy*2.5+seed));
#endif
  }
#endif
  vec2 u=abs(n.x)>.6?p.zy:abs(n.y)>.6?p.xz:p.xy;float st=fbm(u*2.3+3.),gr=fbm(u*13.);vec3 alb=mix(vec3(.17,.165,.18),vec3(.36,.34,.35),st)*(.65+.7*gr),glow=vec3(0.);wet=0.;float sh=8.,sp=.15;
  pick(screen(p).x);
  if(me){   // what the subject is made of
#if PLACE==0
    alb=vec3(.27,.20,.185)*(.6+gr);vec2 v=vor(u*2.1+st);sh=18.;glow=(H*1.1+C*.5)*smoothstep(.10,.0,v.y)*smoothstep(.35,.7,fbm(u*1.2+5.));sp=.8;
#elif PLACE==1
    alb=mix(vec3(.16,.26,.32),vec3(.50,.66,.74),st)*(.7+.5*gr);sp=1.1;sh=40.;
#elif PLACE==2
    alb=mix(vec3(.30,.28,.22)*(.6+.8*gr),vec3(.10,.17,.05)*(.6+gr),smoothstep(.45,.62,fbm(u*1.5+7.)+.18*n.y));sp=.10;
#elif PLACE==3
    alb=vec3(.60,.63,.66)*(.55+.55*smoothstep(.0,.12,abs(fbm(u*1.4)-.5)))*(.8+.4*gr);sp=.35;sh=20.;
#elif PLACE==4
    alb=mix(vec3(.40,.24,.07),vec3(.82,.56,.20),st)*(.7+.5*gr);sp=1.5;sh=24.;
#else
    alb=vec3(.10,.085,.13)*(.7+.6*gr);sp=1.5;sh=34.;
#endif
#if FORM==11
    {vec2 k=vec2(u.x*3.2+u.y*1.3,u.y*4.2);vec2 g=fract(vec2(k.x+.5*mod(floor(k.y),2.),k.y))-.5;alb*=.45+1.0*smoothstep(.62,.25,length(g*vec2(1.,.9)+vec2(0.,.2)));}   // scales
#endif
#if FORM==0 || FORM==10 || FORM==3 || FORM==16
    alb*=.55;sp*=.4;
#endif
#ifdef BUST
    hero(p);dress(p,u,st,gr,alb,sp,sh,glow);
#endif
  }else{
#if PLACE==0
    if(p.z>7.){vec2 w=vec2(mod(p.x+p.z,.8)-.4,mod(p.y,1.5)-.9);glow=(H+C*.3)*step(max(abs(w.x)*2.2,abs(w.y)),.28)*step(.3,h1(floor(vec2((p.x+p.z)/.8,p.y/1.5))))*1.3;alb*=.4;}
    else{float lo=smoothstep(.02,-.22,p.y+.2*fbm(p.xz*2.));vec2 v=vor(p.xz*1.3+fbm(p.xz)*.7);glow=((H*.55+C*.9*smoothstep(.12,.0,v.y))*lo*(.20+1.1*fbm(p.xz*2.5))+H*.9*smoothstep(.05,.0,v.y)*(1.-lo)*.4)*mix(.35,1.,smoothstep(-3.5,1.5,p.z));alb*=.33;}
#elif PLACE==1
    if(p.y<land(p.xz)+.05){alb=mix(D*.8+.01,M*.35,.5);wet=1.;sp=1.6;sh=60.;glow=mix(M,C,.4)*.5*smoothstep(.02,.20,p.y)*pow(gr,2.);}else alb=mix(alb,vec3(.06,.12,.12),smoothstep(1.8,.2,p.y)*.7);
#elif PLACE==2
    if(n.y>.5&&p.y<.5)alb=mix(vec3(.045,.06,.025),vec3(.10,.12,.045),gr)*(.5+st);else alb=mix(alb*.8,vec3(.09,.14,.045),smoothstep(.45,.65,fbm(u*1.7+4.))*.8);
#elif PLACE==3
    alb=mix(alb,vec3(.5,.54,.56),smoothstep(.55,.85,n.y)*.7);
#elif PLACE==4
    float fl=step(p.y,.02);vec3 w=p;if(fl>.5){vec2 g=rot(.7854)*p.xz*.9,f=abs(fract(g)-.5);alb=mix(vec3(.05),vec3(.27,.23,.19),mod(floor(g.x)+floor(g.y),2.))*(.6+.6*st)*smoothstep(.5,.475,max(f.x,f.y));wet=.55;}
#else
    if(p.y<.1){wet=.5;alb*=.45;}if(p.z<3.2&&p.y>.05&&n.y<.97){alb=mix(M,H,.35)*.28;sp=1.6;sh=40.;glow=H*.12*smoothstep(1.4,.0,p.y);}
#endif
  }
  float ao=1.;for(int i=1;i<6;i++){float h=.10*float(i)*float(i)*.5;ao-=(h-map(p+n*h))*.55/(1.+float(i)*.6);}ao=clamp(ao,.04,1.);
  // the sky behind, the spell in the middle, and a cold light from behind us
  vec3 c=(M*.28+other()*.95)*(.50+.32*n.y)*ao;vec3 v=-d;float fr=pow(1.-max(0.,dot(n,v)),3.);
  vec3 lb=normalize(vec3(side*-.5,.75,.75));c+=mix(M,H,.55)*1.5*max(0.,dot(n,lb))*ao;c+=mix(H,C,.3)*fr*.75*max(0.,.45+.55*dot(n,lb))*ao;
#ifdef BUST
  if(me){c*=.55;for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec3 q=HEART+vec3(s*2.1,.5,.55)-p,l=normalize(q);c+=mix(H,C,.25)*3.6*max(dot(n,l),0.)*ao/(dot(q,q)*.35+.7);c+=mix(H,C,.5)*pow(max(0.,dot(reflect(-l,n),v)),sh)*sp*1.5*ao;}
   vec3 q=HEART+vec3(0.,-1.5,-1.7)-p;c+=H*.55*max(dot(n,normalize(q)),0.)*ao;   // rims on both sides, a fire below, one hard window light
   vec3 l=normalize(vec3(-.80,.75,-.62));float k=max(0.,dot(n,l)),s2=1.;for(int i=1;i<9;i++){float t=.07*float(i);s2=min(s2,smoothstep(-.02,.05+.03*t,hero(p+n*.02+l*t)+.02));}
   c+=mix(vec3(1.,.98,1.02),H,.12)*2.5*k*mix(.12,1.,s2)*ao;c+=vec3(.95,.97,1.)*pow(max(0.,dot(reflect(-l,n),v)),sh)*sp*1.5*s2;return alb*c+glow+(sp>.9?alb*c*.35:vec3(0.));}
#endif
  for(int i=0;i<2;i++){float s=i==0?-1.:1.;pick(s);vec3 q=HEART+vec3(s*.55,0.,(FORM==0||FORM==3)?1.0:-1.25)-p;float d2=dot(q,q);vec3 l=normalize(q);c+=mix(H,C,.3)*(FORM==20?1.6:3.4)*(max(dot(n,l),0.)+.06)/(d2+.7)*mix(ao,1.,.3);c+=mix(H,C,.5)*pow(max(0.,dot(reflect(-l,n),v)),sh)*sp*2.2/(d2+.8)*ao;}
  vec3 lk=normalize(vec3(-.55,.70,-.75));c+=mix(vec3(.78,.78,.86),other()*3.2,.35)*(me?1.25:.42)*max(0.,dot(n,lk))*ao;c+=vec3(.9,.92,1.)*pow(max(0.,dot(reflect(-lk,n),v)),sh)*sp*(me?.9:.3)*ao;
  return alb*c*(1.)+glow+(sp>.9?alb*c*.35+M*.25*fr:vec3(0.));}
float bat(vec2 p,float s){p/=s;p.x=abs(p.x);float w=max(p.y-.34*sin(p.x*3.2)*(1.-p.x*.55)-.04,-(p.y+.10-.30*abs(sin(p.x*5.2))*(1.-p.x)+.10*p.x-.16*p.x));return max(w,p.x-1.)*s;}
void main(){vec2 uv=((gl_FragCoord.xy+off)*2.-res)/res.x;
#ifdef ICON
  uv*=1.42;   // phones cut the corners off an icon
#endif
  vec3 o=EYE,d=normalize(vec3(uv.x*.93,uv.y*.93+TILT,2.05));
  float T=march(o,d,46.);vec3 c,p=o+d*T;float wet=0.;bool open=T>45.;
#if PLACE==3
  if(p.y<-3.3)open=true;
#endif
  if(open)c=vault(d);else{vec3 n=nor(p);vec2 u=abs(n.x)>.6?p.zy:abs(n.y)>.6?p.xz:p.xy,e2=vec2(.03,0.);float b0=fbm(u*7.);vec3 bn=vec3(fbm((u+e2)*7.)-b0,fbm((u+e2.yx)*7.)-b0,0.);n=normalize(n+(abs(n.x)>.6?bn.zyx:abs(n.y)>.6?bn.xzy:bn)*(p.y<.03?-.3:-.95));
    c=shade(p,n,d,wet);if(wet>.0){vec3 rd=reflect(d,normalize(mix(vec3(0,1,0),n,PLACE==1?.8:.3)));rd.y=abs(rd.y);float t2=march(p+vec3(0.,.04,0.),rd,20.),w2;vec3 q=p+rd*t2;vec3 r=t2>19.5?vault(rd):shade(q,nor(q),rd,w2);float k;
#if FORM!=20
      float tz=max(.6-p.z,0.)/max(rd.z,.08);vec2 rs=screen(p+rd*tz);pick(rs.x);r+=mix(H,C,.3)*.05/(dot(rs-vec2(0.,.36),rs-vec2(0.,.36))+.05);
#endif
      c+=r*wet*(.08+.85*pow(1.-max(0.,-d.y),3.))*1.3;}}
  // haze between near and far
  float sm=fbm(uv*vec2(1.6,2.8)+seed),far=min(T,40.);pick(uv.x);vec2 f=uv*.82-vec2(0.,.3);float r=length(f),an=atan(f.y,f.x);
  float hz=(1.-exp(-max(far-5.,0.)*(PLACE==4?.045:.060)));vec3 air=mix(M*.22+other()*.42,mix(M,H,.35)*.9,pow(smoothstep(1.35,.1,r),1.3))*(.35+1.1*sm);if(!open)c=mix(c,air,hz*.72);if(!open)c=mix(c,vault(d),smoothstep(17.,36.,far));
  c+=mix(M,H,.3)*.55*smoothstep(-.25,-1.25,uv.y)*smoothstep(.35,.8,sm)*(PLACE==0?.6:1.)*smoothstep(4.,7.,far);   // ground mist
#if PLACE==3
  {float cl=fbm(uv*vec2(1.1,3.)+vec2(seed,uv.y*2.));c=mix(c,mix(M,C,.35)*(.5+.7*cl),smoothstep(-.45,-1.0,uv.y+(cl-.5)*.9)*.85*smoothstep(5.5,8.,far));}
#endif
#if PLACE==4
  for(int i=0;i<12;i++){float fi=float(i),s2=mod(fi,2.)<.5?-1.:1.,n2=mod(floor(fi/2.),6.);vec3 j=vec3(s2*(2.15+.22*mod(n2*2.,3.)),.35+.45*h1(vec2(fi,3.)),-.6+n2*.9);float t=dot(j-o,d);if(t>T+.2)continue;vec3 q=o+d*t-j;float l=length(q*vec3(1.,.42,1.));c+=mix(H,vec3(1.,.95,.8),.7)*smoothstep(.06,.015,l)*2.2+vec3(1.,.5,.16)*.006/(dot(q,q)+.014);c=mix(c,vec3(.34,.27,.20),.8*smoothstep(.042,.034,abs(q.x))*step(q.y,-.05)*step(-j.y,q.y)*step(t,T+.1));}
#endif
#if PLACE==5 || PLACE==2
  for(int i=0;i<7;i++){float fi=float(i);vec2 b=vec2(sin(fi*2.4+seed)*.85,.62+.55*sin(fi*1.7+seed*.5));float ba=bat(rot(.35*sin(fi*5.))*(uv-b),.07+.05*h1(vec2(fi,seed)));if(T>9.)c=mix(c,D*.15,smoothstep(.006,-.004,ba)*.92);}
#endif
#if FORM!=20
  // the spell itself
  float ray=pow(fbm(vec2(an*5.+seed,.5+r*.25)),2.5)*smoothstep(1.5,.1,r);float behind=smoothstep(6.6,7.6,T);
  c+=mix(M,H,.75)*ray*(FORM==1?2.9:FORM==9||FORM==17||FORM==24||FORM==14?2.4:1.3)*mix(.12,1.,behind);
#if FORM==0
  {vec3 A=vec3(side*1.15-side*.585,2.92,-1.18);vec2 a=screen(A)*.82,b=vec2(-side*.55,1.22),q=uv*.82;float dd=strike(q,a,b,.50,seed),e=.034/(dd+.005)+.10/(dd+.18);for(int i=0;i<5;i++){float fi=float(i),t=.15+.17*fi;vec2 S=mix(a,b,t);float d2=strike(q,S,S+vec2(-.45*sin(fi*2.4+seed),.10+.35*cos(fi*3.)),.6,seed+fi*3.);e+=.007/(d2+.005);}e+=.06/(length(q-a)+.05);c+=(H*min(e,1.4)*.8+mix(H,C,.8)*max(e-.3,0.))*mix(.35,1.,smoothstep(4.6,5.4,T));}
#elif FORM==2
  {vec2 w=(o+d*((0.-o.z)/d.z)).xy;float in1=arch(w-vec2(0.,.45),1.22,2.1),k;if(T*d.z>6.&&w.y>.45&&in1<0.){vec3 b=blaze(uv*1.25-vec2(0.,.09),k);c=c*.25+b*1.15+H*.06/(abs(in1)+.06);}}
#elif FORM==3 || FORM==6 || FORM==8 || FORM==10
  {float k;vec3 b=blaze(uv,k);c+=b*mix(.10,FORM==3?.60:FORM==10?(PLACE==2?.45:1.):FORM==8?.34:.55,smoothstep(FORM==3?9.0:5.9,FORM==3?10.:6.6,T));}
#elif FORM==5
  {vec3 q=HEART+vec3(0.,.62,-1.22);vec2 a=(uv-screen(q)-vec2(-.05*side,0.))*vec2(1.,.92)/.27;float l=length(a),e=ringG(l-1.,.05)+ringG(l-.8,.025),s=PI*2./7.,m=1e3;for(int i=0;i<7;i++){float a0=float(i)*s+PI*.5,a1=a0+s*3.;m=min(m,seg(a,.8*vec2(cos(a0),sin(a0)),.8*vec2(cos(a1),sin(a1))));}e+=ringG(m,.035);c+=(H*.55+C*.30)*e*smoothstep(1.7,1.,l)*.75;
   {float k;vec3 b=blaze(uv*.86+vec2(0.,.05),k);c+=b*.55*smoothstep(6.6,7.6,T);}}
#elif FORM==7
  {vec3 a=vec3(0.,.1,0.);float s2=.13*side;vec2 q0=screen(vec3(.1*s2,.2,-.1)),q1=screen(vec3(3.2*sin(s2),3.2,-.1));float l=seg(uv,q0,q1);c+=H*.020/(l+.05)*mix(.5,1.5,smoothstep(6.3,6.8,T))+C*.0022/(l+.008);}
#elif FORM==11
  {vec2 a=screen(vec3(side*-.42,3.30,-1.1)),q=(uv-a)*rot(side>0.?-.45:.45);q.x*=-side;float x=q.x,w=.05+.42*max(x,0.),n=fbm(vec2(x*5.-3.,q.y*9.)+seed),e=smoothstep(1.,.1,abs(q.y+(n-.5)*.25*x)/w)*smoothstep(-.03,.05,x)*smoothstep(1.5,.2,x);c+=(H*1.0+C*.9*smoothstep(.5,.0,abs(q.y)/w))*e*(.35+1.3*n);}   // breath
#elif FORM==19
  {vec2 q=uv-screen(HEART+vec3(0.,.4,.6));float l=length(q),a=atan(q.y,q.x),s=.5236,k=mod(a+s*.5,s)-s*.5,x=l*cos(k),e=.0035/(abs(l*sin(k))+.003);e+=.0045/(abs(fract(pow(x,.8)*6.5+l*(1.-cos(k*2.))*1.2)-.5)*.17+.004);c+=mix(H,C,.35)*min(e,1.2)*.42*behind*smoothstep(1.5,.3,l);}
#elif FORM==17 || FORM==22 || FORM==24
  {vec2 q=uv-screen(FORM==22?vec3(0.,2.3,0.):FORM==24?HEART:vec3(0.,3.1,.4));float l=length(q);c+=mix(M,H,.7)*(FORM==17?.11:.06)/(l*l+.10)*mix(.15,1.,behind);}
#elif FORM==9
  {float l=length(uv-screen(vec3(0.,3.3,.45)));c+=H*.05/(l*l+.06)*mix(.3,1.,behind);}
#endif
#if FORM==12 || FORM==25
  {float l=length(uv-screen(HEART+vec3(0.,FORM==12?.25:.05,0.)));c+=H*.05/(l*l+.05);}
#endif
#if FORM==1 || FORM==6 || FORM==8
  {float l=length(uv-screen(HEART+(FORM==8?vec3(0.,.62,-.15):vec3(0.))));c+=H*.035/(l*l+.03)+C*.006/(l*l+.006);}
#endif
#endif
#ifdef BUST
#if FORM>=200
  {float l=length(uv-vec2(0.,.05));c+=H*.018/(l*l+.10)*mix(.45,1.,smoothstep(4.6,6.,T));}
#elif FORM!=106 && FORM!=114
  for(int i=0;i<2;i++){vec3 q=vec3(i==0?-EX:EX,FORM==113?.10:FORM==103?.04:-.01,-.56);q.xz=rot(.16*side)*q.xz;vec2 w=uv-screen(HEART+q);float l=dot(w*vec2(.8,1.25),w*vec2(.8,1.25));c+=H*(.0045/(l+.0045)+.010/(l+.035))*(FORM==104?.5:.95);}   // fire in the eyes
#else
  {vec2 w=uv-screen(HEART);c+=H*.02/(dot(w,w)+.06);}
#endif
#endif
  // embers, spray, dust
  for(int i=0;i<4;i++){float s=5.+5.*float(i);vec2 g=uv*s+vec2(sm*2.,float(i)*7.),id=floor(g),fr=fract(g)-.5;float q=h1(id+3.);vec2 w=vec2(h1(id),h1(id+9.))-.5;float l=length((fr-w*.7)*(PLACE==1?vec2(2.,.6):PLACE==3?vec2(.5,1.7):vec2(1.)));c+=mix(H,C,q)*step(PLACE==0?.84:.90,q)*(smoothstep(.10,.0,l)+.12*smoothstep(.4,.0,l))*(T<7.?.25:1.)*smoothstep(1.7,.2,r);}
  c=max(c,0.)*.98;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(c,vec3(.98));float lm=dot(c,vec3(.3,.55,.15));c=mix(vec3(lm),c,1.08);vec2 v=(gl_FragCoord.xy+off)/res-.5;c*=1.-dot(v,v)*1.15;c+=(h1(gl_FragCoord.xy+off)-.5)*.014;float al=1.;
#if FORM==250 && defined(CUT)
  {float l=length(uv-vec2(0.,-.03));al=T<5.4&&hero(p)<.05?1.:0.;if(al<.5){vec3 gg=H*.9;float e=smoothstep(.98,.30,l);e*=e;c=gg*e;al=e*.8;}}
#endif
  gl_FragColor=vec4(c,al);}
