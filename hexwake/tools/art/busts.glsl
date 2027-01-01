// Portraits: FORM 100-106 are the races (106 is one still to be drawn), 110-116 the bosses. They take the place of hero() in cards.glsl
// and stand in the same six worlds, seen from close by.
float MAT;   // 0 what the place makes things of, 1 cloth, 2 gold, 3 bone, 4 dark iron, 5 wax
void put(inout float d,float n,float m){if(n<d){d=n;MAT=m;}}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float visage(vec3 p,float gaunt,float wrath){vec3 a=vec3(abs(p.x),p.yz);
  float d=ell(p-vec3(0.,.14,.06),vec3(.55,.66,.62));d=smin(d,ell(p-vec3(0.,-.36,-.10),vec3(.40-.06*gaunt,.46,.44)),.18);d=smin(d,ell(p-vec3(0.,-.74,-.34),vec3(.15,.12,.15)),.13);
  vec3 b=a-vec3(.22,.155,-.50);b.xy=rot(.42*wrath)*b.xy;d=smin(d,ell(b,vec3(.25,.060,.13)),.06);d=smin(d,ell(a-vec3(.35,-.17,-.37),vec3(.15,.085,.16)),.10);
  d=smax(d,-ell(a-vec3(.40,-.46,-.42),vec3(.12+.05*gaunt,.20,.16)),.12);vec3 e=a-vec3(.215,-.015,-.64);e.xy=rot(.35*wrath)*e.xy;d=smax(d,-ell(e,vec3(.155,.085,.17)),.045);
  d=smin(d,cone2(p,vec3(0.,.10,-.53),vec3(0.,-.20,-.72),.045,.080),.05);d=smin(d,length(a-vec3(.075,-.215,-.63))-.05,.04);d=max(d,-(length(a-vec3(.04,-.265,-.70))-.022));
  d=smin(d,ell(p-vec3(0.,-.405,-.53),vec3(.155,.035,.07)),.03);d=smin(d,ell(p-vec3(0.,-.49,-.52),vec3(.13,.045,.075)),.03);d=max(d,-ell(a-vec3(0.,-.442-.10*a.x*a.x*4.*wrath,-.62),vec3(.17,.013,.14)));return d*.85;}
float eyes(vec3 p,float wrath){vec3 e=vec3(abs(p.x),p.yz)-vec3(.215,-.015,-.50);e.xy=rot(.35*wrath)*e.xy;return ell(e,vec3(.115,.052,.07));}
float torso(vec3 p){float d=ell(p-vec3(0.,-1.95,.30),vec3(1.62,.86,.72));return smin(d,cone2(p,vec3(0.,-1.5,.18),vec3(0.,-.45,.10),.42,.30),.22);}
float horn(vec3 p,vec3 a,vec3 v,vec3 bend,float r,float L){float d=1e3,q0=r;for(int i=1;i<13;i++){float t=float(i)/12.;v=normalize(v+bend);vec3 b=a+v*L;float q1=r*(1.-t)+.006;d=min(d,cone2(p,a,b,q0,q1));d=min(d,length(p-a)-q0*1.13);a=b;q0=q1;}return d*.8;}
float hood(vec3 p,float peak){vec3 q=p;q.y-=peak*smoothstep(.55,0.,length(q.xz-vec2(0.,.15)))*smoothstep(.3,1.,q.y);float an=atan(q.z-.1,q.x),fo=(.030*sin(an*11.+q.y*3.)+.016*sin(an*23.-q.y*4.))*smoothstep(.75,-.4,q.y)+.02*sin(an*4.-q.y*2.);
  float o=ell(q-vec3(0.,.08,.14),vec3(.86,1.06,.86));float sk=length((q.xz-vec2(0.,.2))*vec2(.78,1.))-mix(.70,1.25,smoothstep(-.35,-2.1,q.y))-fo*2.6;o=smin(o,max(sk,q.y+.55),.25)+fo;float c=max(o,-(o+.09));c=smax(c,-max(length((p.xy-vec2(0.,-.02))*vec2(1.32,.90))-.72,p.z+.05),.06);return c*.7;}
float plume(vec3 p,vec3 a,vec3 b,float w){vec3 z=p-a,e=b-a;float t=clamp(dot(z,e)/dot(e,e),0.,1.);vec3 c=z-e*t;return min((length(c*vec3(1.,1.,2.8))-w*sin(.3+2.65*t))*.5,length(c)-.018);}
float web2(vec3 p,vec3 o,float s){vec3 w=(p-o)/s;if(w.x<-.3||w.x>3.||abs(w.z)>.8)return 1e3;float d=max(webbed(w.xy),abs(w.z)-.02-.05*pow(abs(sin(w.x*4.1)),14.));d=min(d,cone2(w,vec3(0.),vec3(1.5,1.78,0.),.12,.07));d=min(d,cone2(w,vec3(1.5,1.78,0.),vec3(1.55,2.25,0.),.05,.004));return d*s;}
float hero(vec3 p){float d=1e3;G=1e3;MAT=0.;vec3 h=p-HEART;h.xz=rot(-.16*side)*h.xz;vec3 a=vec3(abs(h.x),h.yz);
#if FORM==100
  put(d,visage(h,1.,1.),0.);put(d,torso(h),0.);G=eyes(h,1.);put(d,horn(a,vec3(.34,.50,.0),normalize(vec3(.75,.55,.15)),vec3(.05,.20,-.10),.19,.145),4.);put(d,horn(a,vec3(.30,.62,-.22),normalize(vec3(.3,.9,-.5)),vec3(.05,.10,.05),.08,.045),4.);
  for(int i=0;i<3;i++){float f=float(i);put(d,cone2(a,vec3(.82+.30*f,-1.30-.14*f,-.10),vec3(1.02+.44*f,-.62-.10*f,-.28),.14,.006),4.);put(d,cone2(a,vec3(.05+.11*f,-.47,-.56),vec3(.05+.11*f,-.60+.03*f,-.62),.026,.003),3.);}
  put(d,max(abs(ell(a-vec3(1.05,-1.55,.05),vec3(.62,.42,.52)))-.03,-a.y-1.9),4.);put(d,cone2(h,vec3(0.,-.78,-.42),vec3(0.,-1.12,-.58),.08,.004),0.);
#elif FORM==101
  {vec3 q=h;q.x*=1.08;put(d,visage(q,.3,-.25),0.);}put(d,torso(h),0.);vec3 e=a-vec3(.235,.0,-.49);G=ell(e,vec3(.14,.095,.08));
  for(int i=0;i<6;i++){float f=float(i),g=1.15-.42*f;vec3 v=vec3(cos(g),sin(g),.35),r0=vec3(.47,.02-.05*f,.05);float l=.98-.08*abs(f-2.);put(d,cone2(a,r0,r0+v*l,.055,.006),0.);}
  {vec3 w=a-vec3(.47,-.08,.05);w.z-=.35*length(w.xy);float an=atan(w.y,w.x),r=length(w.xy),k=abs(fract((1.15-an)/.42)-.5);put(d,max(max(abs(w.z)-.016,r-(.62+.28*k)),max(an-1.15,-.95-an))*.6,0.);}
  for(int i=0;i<6;i++){float f=float(i);put(d,cone2(h,vec3(0.,.62+.11*f*(1.-f*.16),-.38+.19*f),vec3(0.,1.12+.16*sin(f*.7)-.05*f,-.20+.26*f),.055,.004),0.);}put(d,max(abs(h.x)-.014,max(length((h-vec3(0.,.42,.15)).yz)-.72,-h.y))*.7,0.);
  for(int i=0;i<3;i++){float f=float(i);d=smax(d,-(length(vec2(length((a-vec3(.34,-.98-.13*f,-.02)).xy*vec2(.55,1.))-.06,a.z+.28))-.025),.02);put(d,horn(a,vec3(.16+.10*f,-.66+.06*f,-.34),normalize(vec3(.15+.2*f,-1.,-.25)),vec3(.10,.03,-.05),.035,.05),0.);}
  for(int i=0;i<5;i++){float f=float(i);put(d,ell(a-vec3(.18+.30*f,-1.28-.10*f*f*.5,-.36+.10*f),vec3(.20,.25,.08)),2.);}
#elif FORM==102
  {vec3 q=h;float n=.055*ridged(q.xy*1.7+q.z)+.02*fbm(q.xy*9.);q=vec3(q.x,q.y,q.z);vec3 b=abs(q-vec3(0.,.12,.05))-vec3(.50,.62,.50);float k=max(max(b.x,max(b.y,b.z)),(b.x+b.y+b.z*.6)*.62+.10)*.8;k=min(k,max(box(q-vec3(0.,-.52,-.18),vec3(.44,.26,.42)),(abs(q.x)+abs(q.y+.52)*.7)-.58)-.03);
   vec3 br=a-vec3(.22,.20,-.52);br.xy=rot(.22)*br.xy;k=min(k,box(br,vec3(.28,.085,.14))-.02);k=max(k,-box(a-vec3(.23,.02,-.62),vec3(.15,.075,.20)));k=min(k,(max(box(q-vec3(0.,-.06,-.58),vec3(.10,.20,.12)),abs(q.x)*.9+q.y*.35-.11)-.01));k=max(k,-box(q-vec3(0.,-.47,-.66),vec3(.30,.022,.16)));put(d,(k+n-.03)*.7,0.);}
  G=box(a-vec3(.23,.02,-.47),vec3(.085,.035,.03))-.01;put(d,cone2(a,vec3(.27,-.46,-.58),vec3(.33,-.16,-.74),.065,.01),3.);
  for(int i=0;i<4;i++){float f=float(i);vec3 c=vec3(.62+.36*f,-1.22-.20*f+.1*sin(f*3.),.05+.1*sin(f*5.));vec3 z=a-c;z.xy=rot(.5+f)*z.xy;put(d,(box(z,vec3(.30,.26,.30))-.05+.09*ridged(h.xy*1.9+f))*.6,0.);}put(d,(torso(h)+.10*ridged(h.xy*1.4)-.03)*.6,0.);
  for(int i=0;i<5;i++){float f=float(i);vec3 v=normalize(vec3(.25*(f-2.)+.1*sin(f*9.),1.,.25));vec3 z=h-vec3(.20*(f-2.),.66,.12);float t=clamp(dot(z,v),0.,.34+.22*abs(sin(f*2.3)));vec3 c=z-v*t;put(d,(max(abs(c.x)+abs(c.z)*.7,length(c))-.10*(1.-t*1.1))*.6,2.);}
#elif FORM==103
  put(d,ell(h-vec3(0.,.10,.08),vec3(.60,.64,.66)),0.);put(d,torso(h),0.);{vec3 b=a-vec3(.24,.10,-.50);b.xy=rot(.38)*b.xy;d=smin(d,ell(b-vec3(0.,.12,.0),vec3(.32,.07,.16)),.06);d=smax(d,-(length(a-vec3(.27,.04,-.66))-.17),.03);put(d,length(vec2(length((a-vec3(.27,.04,-.55)).xy)-.16,a.z+.55))-.022,2.);}
  G=length((a-vec3(.27,.04,-.50))*vec3(1.,1.,1.6))-.135;{vec3 q=h;q.z+=.10*smoothstep(-.1,-.8,q.y)*-1.;float b=cone2(q,vec3(0.,.02,-.52),vec3(0.,-.30,-.98),.19,.13);b=smin(b,cone2(q,vec3(0.,-.30,-.98),vec3(0.,-.74,-.98),.13,.006),.08);b=smin(b,cone2(h,vec3(0.,-.25,-.55),vec3(0.,-.44,-.82),.13,.02),.03);put(d,b,4.);}
  for(int i=0;i<7;i++){float f=float(i),g=1.50-.24*f;vec3 v=vec3(cos(g),sin(g),.25);put(d,plume(a,vec3(.10,.38,.20)+v*.20,vec3(.10,.30,.25)+v*(1.30+.28*cos(f*2.4)),.115),0.);}
  for(int j=0;j<3;j++)for(int i=0;i<6;i++){float f=float(i),k=float(j),g=-1.50+.30*f+.13*k;vec3 v=vec3(cos(g)*1.15,sin(g)*.8,-.16+.16*f*.3);put(d,plume(a,vec3(0.,-.62-.15*k,-.05+.0*k)+v*.35,vec3(0.,-.62-.20*k,-.10+.05*k)+v*(.92+.28*k),.13),0.);}
#elif FORM==104
  put(d,visage(h,0.,0.),2.);put(d,hood(h,.16),1.);G=ell(a-vec3(.215,-.03,-.52),vec3(.11,.028,.07));put(d,torso(h),1.);put(d,max(abs(length(a.xy-vec2(0.,.02))-.60)-.030,abs(h.z+.06+.25*a.x)-.06),2.);
  for(int i=0;i<3;i++){float f=float(i);put(d,cone2(a,vec3(.23*f,.62-.07*f*f,-.44+.07*f*f),vec3(.30*f,1.16-.16*f,-.42+.07*f*f),.075,.006),2.);}G=min(G,(abs(h.x)*1.5+abs(h.y-.60)+abs(h.z+.56)-.11)*.55);G=min(G,cone2(a,vec3(.215,-.10,-.56),vec3(.23,-.50,-.47),.012,.006));
  {vec3 q=h-vec3(0.,.15,.62);float r=length(q.xy),n=atan(q.y,q.x),s=.2618,k=(mod(n+s*.5,s)-s*.5)*r;put(d,length(vec2(r-1.16,q.z))-.045,2.);put(d,length(vec2(r-1.30,q.z))-.022,2.);float L=mod(floor((n+s*.5)/s),2.)<.5?.42:.24;put(d,max(abs(k)-.075*(1.-(r-1.3)/L),max(abs(q.z)-.03,max(1.3-r,r-1.3-L)))*.7,2.);}
  for(int i=0;i<4;i++){float f=float(i);put(d,ell(a-vec3(.20+.36*f,-1.36-.05*f*f,-.44+.13*f),vec3(.22,.20,.07)),2.);}G=min(G,length(h-vec3(0.,-1.30,-.56))-.085);
#elif FORM==105
  put(d,hood(h,.34),1.);put(d,skull((h-vec3(0.,.04,.10))/.66)*.66,3.);G=length((a-vec3(.245,-.045,-.30)))-.050;put(d,torso(h)+.02*sin(atan(h.z,h.x)*14.),1.);
  for(int i=0;i<4;i++){float f=float(i);put(d,ell(a-vec3(.66+.24*f,-1.20-.13*f,-.02+.03*f),vec3(.30,.10,.34)),4.);put(d,cone2(a,vec3(.72+.25*f,-1.16-.13*f,-.10),vec3(.86+.34*f,-.74-.13*f,-.05),.07,.004),4.);}put(d,chain(h,vec3(-1.25,-1.12,-.42),vec3(0.,-1.52,-.66)),4.);put(d,chain(h,vec3(0.,-1.52,-.66),vec3(1.25,-1.12,-.42)),4.);G=min(G,(abs(h.x)*1.4+abs(h.y+1.52)+abs(h.z+.70)-.20)*.5);
#elif FORM==106
  put(d,hood(h,.34),1.);put(d,torso(h)+.02*sin(atan(h.z,h.x)*14.),1.);{vec2 q=h.xy-vec2(0.,.20);float n=atan(q.y,q.x),c=abs(length(q)-.235);if(n<-.9&&n>-2.3+.0||(q.x<0.&&q.y<.02))c=1e3;c=min(c,seg(q,vec2(.14,-.19),vec2(0.,-.36)));c=min(c,seg(q,vec2(0.,-.36),vec2(0.,-.47)));G=max(c-.062,abs(h.z+.30)-.05);G=min(G,length(h-vec3(0.,-.46,-.30))-.085);}
  put(d,ell(h-vec3(0.,0.,.42),vec3(.72,.95,.45)),1.);put(d,(length(vec2(length(a.xy-vec2(0.,.0))-.66,h.z+.12+.2*a.x))-.03),2.);
  for(int i=0;i<4;i++){float f=float(i);put(d,ell(a-vec3(.20+.36*f,-1.36-.05*f*f,-.44+.13*f),vec3(.22,.20,.07)),4.);}
#elif FORM==110
  put(d,visage(h,1.4,-.5),5.);{vec3 q=h;float an=atan(q.z-.1,q.x),fo=.03*sin(an*13.+q.y*2.)+.02*sin(an*23.);float o=length((q.xz-vec2(0.,.18))*vec2(.82,1.))-mix(.64,1.55,smoothstep(.5,-2.2,q.y))-fo;o=max(o,q.y-.62);o=max(o,-(o+.06));o=smax(o,-max(a.x-.40-.16*smoothstep(-.2,-1.4,q.y),q.z),.05);put(d,o*.6,1.);}
  put(d,torso(h),1.);G=eyes(h,-.5);for(int i=0;i<3;i++){float f=float(i);G=min(G,cone2(a,vec3(.15+.07*f,-.06,-.57+.03*f),vec3(.17+.08*f,-.42-.20*abs(f-1.)*-1.-.25,-.49+.05*f),.018,.008));}
  put(d,length(vec2(length((h-vec3(0.,.58,.05)).xz)-.60,h.y-.58))-.075,4.);put(d,length(vec2(length((h-vec3(0.,.70,.05)).xz)-.60,h.y-.70))-.035,2.);for(int i=0;i<4;i++){float f=float(i),g=-1.5708+.50*f;vec3 c=vec3(cos(g)*.60,.72,.05+sin(g)*.60);float H2=.44-.05*f+.07*sin(f*4.);vec3 z=a-c;put(d,max(length(z.xz)-.068-.012*sin(z.y*26.),max(-z.y,z.y-H2)),5.);put(d,cone2(a,c-vec3(0.,.1,0.),c+vec3(cos(g),.0,sin(g))*.17+vec3(0.,.12,0.),.045,.004),4.);G=min(G,ell(z-vec3(.015*sin(f*5.),H2+.13,0.),vec3(.045,.135,.045)));}
#elif FORM==111
  {vec3 q=h-vec3(0.,.0,.05);float r=length(q*vec3(1.,.95,1.));put(d,abs(r-.98)-.035,2.);vec3 f2=q-vec3(0.,-.02,-.80);d=max(d,-(max(length(f2.xy)-.56,f2.z)));put(d,length(vec2(length(f2.xy)-.60,f2.z+.03))-.095,2.);float n=atan(f2.y,f2.x),s=.5236;put(d,length(vec3((mod(n,s)-s*.5)*.6,length(f2.xy)-.60,f2.z+.13))-.045,4.);
   put(d,ell(q-vec3(0.,0.,.1),vec3(.80,.80,.70)),4.);put(d,seg3(a,vec3(.94,.05,.0),vec3(1.16,.05,0.))-.24,2.);put(d,length(vec2(length((a-vec3(1.20,.05,0.)).yz)-.22,a.x-1.20))-.055,2.);put(d,length(vec2(length(q.yz),0.))-0.+9.,2.);put(d,length(vec2(length(q.xy)-1.0,q.z))-.040,2.);put(d,seg3(q,vec3(0.,.95,.0),vec3(0.,1.18,0.))-.13,2.);put(d,length(vec2(length(q.xy-vec2(0.,1.24))-.15,q.z))-.045,4.);
   G=ell(a-vec3(.21,.07,-.64),vec3(.12,.085,.05));
   for(int i=0;i<5;i++){float f=float(i)-2.;vec3 o=vec3(.20*f,-.26-.05*abs(f),-.66);put(d,horn(h,o,normalize(vec3(f*.35,-.55,-.75)),vec3(.10*sin(f*2.+1.),-.16+.24*fract(f*.37+.4),.10),.125-.015*abs(f),.085),0.);}
   put(d,length(vec2(length((h-vec3(0.,-1.02,.1)).xz)-.86,h.y+1.02))-.12,2.);put(d,torso(h-vec3(0.,-.06,0.)),1.);float bn=atan(h.z-.1,h.x),bs=.3927;put(d,length(vec3((mod(bn,bs)-bs*.5)*.95,length((h-vec3(0.,-1.02,.1)).xz)-.97,h.y+1.0))-.045,4.);}
#elif FORM==112
  {vec3 q=h;q.x*=.92;put(d,visage(q,1.,1.25),0.);d=smin(d,ell(h-vec3(0.,-.28,-.62),vec3(.30,.20,.24)),.12);d=smax(d,-ell(h-vec3(0.,-.47,-.74),vec3(.27,.13,.30)),.03);for(int i=0;i<4;i++){float f=float(i);put(d,cone2(a,vec3(.04+.065*f,-.36,-.76+.05*f),vec3(.04+.065*f,-.49-.05*step(2.5,f)-.03*step(f,.5),-.78+.05*f),.032,.003),3.);}put(d,cone2(a,vec3(.20,-.58,-.66),vec3(.22,-.34,-.74),.045,.004),3.);}
  G=eyes(h,1.25);put(d,torso(h),0.);put(d,horn(a,vec3(.30,.54,-.08),normalize(vec3(.45,.8,-.2)),vec3(-.015,.09,.05),.17,.115),4.);{vec3 w=a-vec3(.50,.05,.05);vec3 v=normalize(vec3(.8,.42,.2));float t=clamp(dot(w,v),0.,.85);vec3 c=w-v*t;put(d,(length(c*vec3(1.,1.,2.4))-.20*(1.-t/.87))*.5,0.);}
  put(d,web2(a,vec3(.35,-1.15,.95),1.02),0.);for(int i=0;i<3;i++){float f=float(i);put(d,cone2(a,vec3(.60+.3*f,-1.28-.1*f,-.15),vec3(.72+.38*f,-.90-.1*f,-.25),.10,.005),0.);}d+=.012*fbm(h.xy*12.);
#elif FORM==113
  put(d,ell(h-vec3(0.,.18,.10),vec3(.62,.60,.68)),3.);d=smax(d,-(length(a-vec3(.34,.10,-.52))-.235),.04);{float b=cone2(h,vec3(0.,.06,-.42),vec3(0.,-.52,-.88),.26,.15);b=smin(b,cone2(h,vec3(0.,-.52,-.88),vec3(0.,-1.22,-.90),.15,.012),.10);b=max(b,-(ell(a-vec3(.12,-.28,-.84),vec3(.035,.13,.14))));put(d,b,3.);d=smin(d,b,.05);put(d,cone2(h,vec3(0.,-.30,-.38),vec3(0.,-1.02,-.72),.16,.01),3.);}
  G=length(a-vec3(.33,.10,-.34))-.075;{float r=length(h.xz-vec2(0.,.12));put(d,max(abs(r-.60)-.045,abs(h.y-.56)-.12),2.);for(int i=0;i<5;i++){float f=float(i),g=-1.5708+.52*f;vec3 c=vec3(cos(g)*.60,.60,.12+sin(g)*.60);put(d,plume(a,c,c*vec3(1.55,1.,1.25)+vec3(0.,1.02-.13*f,0.),.13),4.);}G=min(G,(abs(h.x)*1.4+abs(h.y-.57)+abs(h.z+.52)-.15)*.5);}
  put(d,torso(h),4.);for(int j=0;j<3;j++)for(int i=0;i<7;i++){float f=float(i),k=float(j),g=-1.45+.27*f+.13*k;vec3 v=vec3(cos(g)*1.3,sin(g)*.75,-.10+.05*f);put(d,plume(a,vec3(0.,-.72-.16*k,.0)+v*.40,vec3(0.,-.72-.2*k,-.02+.05*k)+v*(1.02+.30*k),.14),4.);}
#elif FORM==114
  put(d,visage(h,.5,-.3),5.);{float o=ell(h-vec3(0.,-.02,-.01),vec3(.58,.68,.66));put(d,max(abs(o)-.05,abs(h.y-.01-.03*sin(h.x*9.))-.115),1.);}put(d,hood(h,.05),1.);put(d,torso(h),1.);
  {float o=ell(h-vec3(0.,.05,.08),vec3(.66,.80,.68));put(d,smax(max(o,-(o+.05)),-max(length((h.xy-vec2(0.,-.12))*vec2(1.25,1.))-.58,h.z),.03),5.);}
  {vec3 q=h-vec3(0.,.15,.66);float r=length(q.xy),n=atan(q.y,q.x),s=.3927,k=(mod(n,s)-s*.5)*r;float w=(mod(floor(n/s),2.)<.5?.085:.045)*smoothstep(1.02,1.16,r)*smoothstep(2.0,1.05,r);put(d,max((abs(k)*.55+abs(q.z)*1.4)-w,max(.95-r,r-2.))*.6,2.);put(d,length(vec2(r-1.04,q.z))-.05,2.);put(d,max(abs(k)-.16,abs(r-1.16)-.022)+step(.06,abs(q.z))*.1,2.);}
  G=cone2(a,vec3(.20,-.10,-.58),vec3(.215,-.66,-.44),.020,.010);G=min(G,cone2(a,vec3(.27,-.10,-.55),vec3(.29,-.45,-.46),.013,.006));G=min(G,max(length(a.xy-vec2(0.,.34))-.07,abs(h.z+.60)-.08));put(d,box(h-vec3(0.,-1.45,-.64),vec3(.045,.30,.03)),2.);put(d,box(h-vec3(0.,-1.36,-.64),vec3(.17,.04,.03)),2.);
#elif FORM==115
  put(d,visage(h,1.2,.5),0.);put(d,hood(h,.10),1.);put(d,torso(h),1.);G=eyes(h,.5);G=min(G,ell(a-vec3(.36,.14,-.47),vec3(.055,.030,.07)));G=min(G,ell(a-vec3(.13,.28,-.55),vec3(.050,.035,.07)));G=min(G,ell(a-vec3(.31,.34,-.44),vec3(.040,.025,.06)));
  put(d,horn(a,vec3(.48,.62,.0),normalize(vec3(.95,.15,0.)),vec3(-.045,.19,-.02),.20,.185),4.);{vec2 q=h.xy-vec2(0.,.74);float c=max(length(q)-.17,.15-length(q-vec2(0.,.075)));G=min(G,max(c,abs(h.z+.66)-.04));}
  for(int i=0;i<4;i++){float f=float(i);put(d,horn(a,vec3(1.45-.05*f,-1.55+.02*f,-.45-.08*f),normalize(vec3(-.55,.55+.16*f,-.35)),vec3(-.06,-.02,-.03),.055,.085),4.);}
  for(int i=0;i<5;i++){float f=float(i);G=min(G,length(h-vec3(.27*(f-2.),-1.22-.10*(2.-abs(f-2.)),-.60+.03*abs(f-2.)))-.045);}
#else
  {vec3 q=h-vec3(0.,.02,0.);vec2 b=abs(q.xy);float hx=max(b.x*.866+b.y*.5,b.y);hx=max(b.y*.866+b.x*.5,b.x);float n=atan(q.y,q.x);put(d,max(hx-.92,abs(q.z+.05-.25*hx*hx)-.16)*.8,4.);put(d,max(abs(hx-.93)-.075,abs(q.z-.14)-.20)*.85,4.);put(d,max(abs(hx-.74)-.022,abs(q.z+.10)-.10)*.85,2.);
   float v=visage(h*1.02-vec3(0.,.02,.05),1.4,1.5)*.98;put(d,v,4.);d=smin(d,v,.05);G=eyes(h*1.02-vec3(0.,.02,.02),1.6);G=min(G,(abs(q.x)*1.9+abs(q.y-.42)*.9+abs(q.z+.50)-.15)*.5);vec3 m=a-vec3(0.,-.50,-.50);G=min(G,max(abs(m.y-.55*m.x*m.x*2.-.03*abs(fract(m.x*9.)-.5)*2.)-.018,max(a.x-.27,abs(m.z)-.12)));
   float s=1.0472,k=mod(n+s*.5-.5236,s)-s*.5,r=length(q.xy);vec3 z=vec3(r*cos(k)-1.06,r*sin(k),q.z-.05);put(d,length(vec2(length(z.xy)-.155,z.z))-.045,2.);G=min(G,length(z)-.125);put(d,cone2(vec3(z.x,z.yz),vec3(.10,0.,.05),vec3(.62,0.,.05),.13,.005),4.);
   float s2=.5236,k2=mod(n+s2*.5,s2)-s2*.5;vec3 y=vec3(r*cos(k2)-.95,r*sin(k2),q.z-.15);put(d,cone2(y,vec3(0.),vec3(.40,0.,.0),.08,.004),4.);put(d,torso(h-vec3(0.,-.15,0.)),1.);}
#endif
  put(d,G,0.);return d;}
void dress(vec3 p,vec2 u,float st,float gr,inout vec3 alb,inout float sp,inout float sh,inout vec3 glow){
  if(MAT>.5)glow*=.0;
  if(abs(MAT-1.)<.5){alb=mix(M*.55,vec3(.10,.09,.11),.45)*(.5+.9*gr);sp=.12;sh=8.;}
  else if(abs(MAT-2.)<.5){alb=mix(vec3(.42,.25,.08),vec3(.90,.64,.26),st)*(.6+.7*gr);sp=1.7;sh=26.;}
  else if(abs(MAT-3.)<.5){alb=mix(vec3(.50,.43,.32),vec3(.84,.78,.66),st)*(.65+.55*gr);sp=.35;sh=18.;}
  else if(abs(MAT-4.)<.5){alb=mix(vec3(.07,.065,.08),vec3(.20,.18,.20),st)*(.6+.8*gr);sp=1.4;sh=22.;}
  else if(MAT>9.5){vec3 dd,mm,hh,cc;hue(MAT-10.,dd,mm,hh,cc);
#if FORM==230
    hh=vec3(1.,.13,.05);cc=vec3(1.,.5,.3);alb=vec3(.55,.05,.035)*(.5+gr);glow=vec3(.9,.07,.03)*(.05+.30*st*gr);sp=.2;
#else
    alb=mm*.8+hh*.5;glow=hh*.62+cc*.14;sp=2.2;sh=40.;
#endif
  }
  else if(MAT>8.5){alb=vec3(.42,.44,.50)*(.5+.9*gr)*(.7+.5*st);sp=1.8;sh=30.;}   // steel
  else if(MAT>7.5){alb=vec3(.50,.035,.035)*(.5+.8*gr);sp=.9;sh=20.;}   // blood red
  else if(MAT>6.5){alb=mix(vec3(.16,.085,.05),vec3(.36,.20,.11),st)*(.5+.9*gr);sp=.45;sh=16.;}   // leather and wood
  else if(MAT>5.5){alb=vec3(.022,.020,.030)+.02*gr;sp=3.2;sh=55.;}   // obsidian
  else if(MAT>4.5){alb=mix(vec3(.52,.47,.45),vec3(.80,.75,.70),st)*(.75+.35*gr);sp=.35;sh=14.;}
  else{float cr=vor(u*3.3+st).y;alb*=.9+.35*gr;
#if PLACE==1
    alb=mix(alb,M*1.3,.35)*(.62+.6*smoothstep(.0,.35,vor(u*9.).y));sp=1.3;
#elif PLACE==2
    alb=mix(alb,vec3(.34,.33,.29),.35)*(.5+.6*smoothstep(.0,.10,cr));
#endif
  }}
#if FORM==101
#define EX .235
#elif FORM==103
#define EX .27
#elif FORM==105
#define EX .165
#elif FORM==113
#define EX .34
#else
#define EX .215
#endif
