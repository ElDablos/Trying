precision highp float;
uniform vec2 res; uniform float el, two, form, seed, kind; // kind 0 spell, 1 relic (arcana), 2 hall, 3 portrait
uniform sampler2D tex;   // relic / portrait height map: r = height, g = glow, b = mask
uniform vec3 tint;
#define PI 3.14159265
float h1(vec2 p){p=fract(p*vec2(123.34,456.21)+seed*.013);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*ns(p);p=rot(.62)*p*2.03+17.1;a*=.5;}return v;}
float ridged(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){float n=1.-abs(ns(p)*2.-1.);v+=a*n*n;p=rot(.5)*p*2.07+9.2;a*=.5;}return v;}
vec2 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h1(i+g),h1(i+g+7.7));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b-a);}
bool E(float k){return abs(el-k)<.5;} bool F(float k){return abs(form-k)<.5;}
// deep, mid, hot, core
#define E(k) (abs(z-(k))<.5)
void hue(float z,out vec3 d,out vec3 m,out vec3 h,out vec3 c){
 if(E(0.)){d=vec3(.055,.008,.01);m=vec3(.46,.06,.02);h=vec3(1.,.36,.06);c=vec3(1.,.86,.5);}
 else if(E(1.)){d=vec3(.006,.022,.06);m=vec3(.03,.19,.38);h=vec3(.16,.62,.95);c=vec3(.82,.97,1.);}
 else if(E(2.)){d=vec3(.02,.026,.012);m=vec3(.18,.2,.07);h=vec3(.62,.72,.2);c=vec3(1.,.98,.66);}
 else if(E(3.)){d=vec3(.018,.045,.055);m=vec3(.15,.31,.34);h=vec3(.5,.88,.86);c=vec3(.95,1.,1.);}
 else if(E(4.)){d=vec3(.07,.04,.015);m=vec3(.5,.31,.1);h=vec3(1.,.74,.28);c=vec3(1.,.97,.84);}
 else {d=vec3(.016,.006,.03);m=vec3(.17,.05,.27);h=vec3(.66,.26,.92);c=vec3(.97,.82,1.);} }
#undef E
void pal(out vec3 d,out vec3 m,out vec3 h,out vec3 c){hue(el,d,m,h,c);}
vec3 shade(){return E(0.)?vec3(.05,.05,.17):E(1.)?vec3(.13,.04,.20):E(2.)?vec3(.02,.12,.15):E(3.)?vec3(.15,.09,.24):E(4.)?vec3(.05,.08,.25):vec3(.24,.015,.07);}
// height of a skyline layer at x: each element has its own silhouette
float sky(float x,float k){
 float n=fbm(vec2(x*2.1+k*9.,k*3.));
 if(E(2.)) return ridged(vec2(x*.8+k*5.,k))*.75-.22;
 if(E(1.)) return .10*sin(x*5.+k*4.+n*5.)+.16*ridged(vec2(x*1.7+k*3.,k))-.1;
 if(E(3.)) return fbm(vec2(x*1.6+k*7.,k))*.7-.3;
 float w=.17+.05*k, c=floor(x/w), f=fract(x/w)-.5, r=h1(vec2(c,k+3.));   // gothic spires
 float body=.02+.34*r, tip=max(0.,1.-abs(f)*(5.+4.*r))*(.16+.36*r);
 float b=step(abs(f),.33)*body; return max(b,max(b,.02)+tip*step(.35,r))+n*.05-.1;}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float strike(vec2 p,vec2 a,vec2 b,float amp,float s){vec2 d=normalize(b-a),n=vec2(-d.y,d.x);float t=dot(p-a,d);
 float o=(fbm(vec2(t*3.2,s))-.5)*amp+(fbm(vec2(t*11.,s+4.))-.5)*amp*.35;p-=n*o*smoothstep(0.,.25,t);return seg(p,a,b);}
// the caster: robe, hood, raised arm with staff
float caster(vec2 p,float dir){p.x*=dir; float tat=fbm(vec2(p.x*22.,p.y*7.))-.5;
 float w=mix(.115,.062,smoothstep(0.,.25,p.y)); w=mix(w,.092,smoothstep(.24,.36,p.y)); w=mix(w,.028,smoothstep(.38,.46,p.y));
 float r=max(abs(p.x)-w-.015*sin(p.y*30.)*(1.-smoothstep(.1,.3,p.y)),max(-p.y,p.y-.46));
 // cloak torn sideways by the spell
 float up=smoothstep(.40,.02,p.y); float tail=-.05-.30*pow(up,1.4)-.05*sin(p.y*17.)-tat*.12*up; float cl=max(max(tail-p.x,p.x),max(-p.y+.03+.10*smoothstep(-.12,-.36,p.x)+tat*.06,p.y-.40)); r=min(r,cl);
 float hd=length((p-vec2(.006,.462))*vec2(1.12,.84))-.050; hd=min(hd,seg(p,vec2(-.012,.49),vec2(-.055,.535))-.020*smoothstep(.56,.48,p.y)-.004);
 float arm=min(seg(p,vec2(.05,.36),vec2(.15,.40))-.020,seg(p,vec2(.07,.33),vec2(.12,.36))-.030);
 float st=seg(p,vec2(.145,.0),vec2(.165,.62))-.0065; st=min(st,abs(length((p-vec2(.166,.67))*vec2(1.,.8))-.034)-.007); st=min(st,seg(p,vec2(.166,.70),vec2(.166,.76))-.005);
 return min(min(r,hd),min(arm,st));}
float ringG(float d,float w){return w/(abs(d)+w*.35);}

vec3 spell(vec2 uv){
 vec3 D,M,H,C;pal(D,M,H,C);
 if(two>.5){vec3 d,m,h,c;hue(two-1.,d,m,h,c);float t=smoothstep(-.10,.10,uv.x*.8+uv.y*.35-.1+(fbm(uv*2.4+seed)-.5)*.9);D=mix(D,d,t);M=mix(M,m,t);H=mix(H,h,t);C=mix(C,c,t);}
 vec2 p=uv; vec2 L=vec2(.0,.3);                           // focus of the spell
 vec2 warp=vec2(fbm(p*2.2+seed),fbm(p*2.2+seed+31.))-.5;
 if(E(0.))warp=vec2(warp.x*1.1,warp.y*2.2-.2); if(E(3.))warp*=vec2(2.6,.8); if(E(4.))warp*=.35; if(E(1.))warp.y*=.6;
 vec2 q=p-L, qw=q+warp*.22; float r=length(q), a=atan(q.y,q.x), rw=length(qw), aw=atan(qw.y,qw.x);
 // sky
 float cl=fbm(p*vec2(1.5,2.3)+warp*1.9+seed*.7), cl2=ridged(p*1.4+warp*1.2+seed);
 vec3 col=mix(D,M,smoothstep(.25,.85,cl)*.95);
 vec3 SH=shade(); col=mix(col,SH*(.35+1.5*cl),smoothstep(.35,1.25,r+(cl2-.5)*.7)*.9);
 col+=H*pow(cl2,3.)*.5*smoothstep(1.5,.1,r);
 col*=mix(.45,1.25,smoothstep(1.35,.0,r));
 float shaft=pow(fbm(vec2(a*5.+seed,.5+r*.25)),2.6)*smoothstep(1.7,.1,r);
 col+=mix(M,H,.6)*shaft*(E(4.)?3.4:1.5);
 // the spell itself: e = energy, k = darkness punched into the sky
 float e=0.,k=0.;
 if(F(0.)){ vec2 A=vec2(.78,1.15),B=vec2(-.3,-.36); float d=strike(p,A,B,.55,seed);
  e=.026/(d+.006)+.10/(d+.22); for(int i=0;i<4;i++){float fi=float(i),t=.25+.17*fi;vec2 S=mix(A,B,t);d=strike(p,S,S+vec2(.5*sin(fi*2.4+seed),-.5),.6,seed+fi*3.);e+=.008/(d+.006);}
  e+=.09/(length(p-B)+.07);}
 else if(F(1.)){ float ray=pow(fbm(vec2(aw*4.5,seed)),2.)*2.6+pow(abs(sin(a*7.+seed)),18.);
  e=.085/(rw+.035)+ringG(rw-.44-.07*(fbm(vec2(aw*3.,seed))-.5),.028)*(.45+ray)+ray*.38*smoothstep(1.15,.1,r)+.35*ringG(rw-.72,.012);}
 else if(F(2.)){ float s=aw*2.+log(rw+.03)*4.6; float arm=pow(.5+.5*sin(s),3.);
  e=arm*smoothstep(1.05,.18,rw)*(.7+1.4*fbm(vec2(s*.8,rw*7.)))+.07/(rw+.04); k=smoothstep(.13,.05,rw)*.0;
  float d=abs(q.y+.0)-.0; e+=.2*pow(.5+.5*sin(aw*2.+log(rw+.03)*9.),12.);}
 else if(F(3.)){ float w=.10+.15*smoothstep(-.7,1.1,p.y)+.05*sin(p.y*9.+warp.x*9.); float d=abs(p.x+warp.x*.13)-w;
  e=.05/(max(d,0.)+.04)*(.4+1.5*ridged(vec2(p.x*5.,p.y*1.6-seed)))+.3*smoothstep(.0,-.1,d);
  for(int i=0;i<4;i++){float y=-.28+.32*float(i),s=.26+.12*float(i);vec2 z=(p-vec2(0.,y))*vec2(1.,3.4);e+=.75*ringG(length(z+warp*.08)-s,.014)*smoothstep(-.35,.1,z.y+.2+s*.4);}}
 else if(F(4.)){ float R=.36,d=r-R; k=smoothstep(.015,-.015,d); float cor=pow(fbm(vec2(a*4.,seed)),1.6)*2.4;
  e=(1.-k)*(.05/(max(d,0.)+.02)*(.5+cor)*.9+.3*smoothstep(.9,.0,d)*cor); e+=.9*ringG(d,.012);
  float in1=length(q-vec2(0.,R*.5))-R*.5, in2=length(q+vec2(0.,R*.5))-R*.5; float yy=max(min(in1,q.x),-in2);
  k*=1.; e+=k*(.5*ringG(yy,.008)+smoothstep(.0,-.03,yy)*(.45+.7*cl2));}
 else if(F(6.)){ vec2 n0=vec2(-.62,.12),n1=vec2(-.2,.66),n2=vec2(.22,.16),n3=vec2(.66,.58);   // leaps from one to the next
  float d=min(strike(p,n0,n1,.42,seed),min(strike(p,n1,n2,.42,seed+5.),strike(p,n2,n3,.42,seed+9.)));
  e=.020/(d+.006)+.07/(d+.2); d=min(strike(p,n0,n1,.7,seed+21.),min(strike(p,n1,n2,.7,seed+25.),strike(p,n2,n3,.7,seed+29.))); e+=.007/(d+.006);
  for(int i=0;i<4;i++){vec2 c=i==0?n0:i==1?n1:i==2?n2:n3;float l=length(p-c);e+=.05/(l+.05)+.55*ringG(l-.115,.008)+.3*ringG(l-.15,.004);}}
 else if(F(7.)){ vec2 A=vec2(-.75,-.28),B=vec2(.5,.80),d1=normalize(B-A),n=vec2(-d1.y,d1.x); float t=dot(p-A,d1),s=dot(p-A,n),l=length(B-A);   // one straight lance
  float w=.045*smoothstep(0.,1.1,t)*smoothstep(l,l-.28,t)+.004; float d=max(abs(s)-w,max(t-l,-t));
  e=.016/(max(d,0.)+.010)+1.2*smoothstep(.004,-.01,d); 
  for(int i=0;i<3;i++){float c=.45+.33*float(i);vec2 z=vec2((t-c)*3.6,s);e+=.8*ringG(length(z)-(.16+.085*float(i)),.012);}
  e+=.5*pow(fbm(vec2(s*16.,t*1.3)),2.)*smoothstep(.45,0.,abs(s))*smoothstep(l+.1,0.,t);}
 else if(F(8.)){ float s=aw+1.1*log(rw+.05);   // threads drawn into a dark heart
  float th=pow(ridged(vec2(s*2.2,log(rw+.05)*1.1+seed)),3.)*2.1+pow(.5+.5*sin(s*9.),14.)*.9; k=smoothstep(.20,.13,rw);
  e=(1.-k)*(th*smoothstep(1.15,.14,rw)+.03/(abs(rw-.19)+.03)); e+=k*.06/(rw+.05);}
 else if(F(9.)){ vec2 z=q*vec2(1.,1.); float R=.74; float lid=max(length(z-vec2(0.,-.46))-R,length(z+vec2(0.,-.46))-R);   // an eye that opens in the sky
  float iris=r-.20; float ray=pow(fbm(vec2(a*6.,seed)),2.2)*2.6; k=smoothstep(.01,-.02,lid)*.55;
  e=ringG(lid,.014)*1.1+(1.-smoothstep(-.02,.01,lid))*(.75*ringG(iris,.014)+smoothstep(.02,-.02,iris)*(.35+1.1*ridged(vec2(a*4.,r*5.))));
  float slit=length(vec2(q.x*4.2,q.y))-.155; float cut=smoothstep(.015,-.015,slit); e*=1.-cut; k=max(k,cut); e+=.35*ringG(slit,.008); e+=smoothstep(.0,.05,lid)*ray*.8*smoothstep(1.3,.3,r);}
 else if(F(10.)){ float R=.44,t=fract(a/PI),tl=pow(t,1.15);   // two comets chasing each other round the ring
  e=tl*(.055/(abs(r-R-.05*(fbm(vec2(a*3.,seed))-.5))+.016+.03*(1.-t)))*(.6+.8*fbm(vec2(a*6.,r*9.)))+.22*ringG(r-R,.006)+.25*tl*pow(ridged(vec2(aw*2.,rw*6.)),2.)*smoothstep(.34,.0,abs(rw-R));
  for(int i=0;i<2;i++){vec2 c=vec2(i==0?R:-R,0.);float l=length(q-c);e+=.10/(l+.04)+.5*ringG(l-.14,.008);}}
 else { vec2 z=q; float d=ringG(length(z)-.5,.009)+ringG(length(z)-.43,.005)+.6*ringG(length(z)-.2,.006);
  float A=PI*2./3.; for(int s=0;s<2;s++){vec2 t=s==0?z:-z; float m=-9.;for(int i=0;i<3;i++){float an=float(i)*A+PI/2.;m=max(m,dot(t,vec2(cos(an),sin(an))));}d+=ringG(m-.215,.007);}
  float tk=step(.5,h1(vec2(floor(a*9.),floor((length(z)-.43)*46.))))*smoothstep(.435,.44,length(z))*smoothstep(.495,.49,length(z));
  e=d*.75*(.55+.9*fbm(p*7.+seed))+tk*1.1+.045/(r+.05)+.3*smoothstep(.62,.1,r)*cl2;}
 if(E(2.)){vec2 v=vor(p*5.+warp*2.);e*=.55+.75*smoothstep(.02,.22,v.y);} if(E(1.))e*=.75+.5*ridged(p*4.+warp*3.); if(E(5.))e*=.7+.6*cl;
 col=mix(col,D*.35,k); 
 vec3 glow=mix(H,C,smoothstep(.7,2.6,e))*e; col+=glow*.85;
 // embers, spray, dust
 for(int i=0;i<3;i++){float s=9.+7.*float(i);vec2 g=p*s+warp*3.+float(i)*7.;vec2 id=floor(g),f=fract(g)-.5;float n=h1(id+3.);vec2 o=vec2(h1(id),h1(id+9.))-.5;col+=mix(H,C,n)*step(.82,n)*smoothstep(.12,.0,length(f-o*.7))*1.1*smoothstep(1.5,.3,r);}
 // receding skylines, lit from the spell
 for(int i=0;i<4;i++){float fi=float(i),base=-.30-.17*fi,x=p.x*(1.25-.17*fi);float hgt=base+sky(x+seed*.31+fi*3.7,fi)*(.95-.12*fi);
  float m=smoothstep(-.004,.004,hgt-p.y);float fog=1.-fi/4.;
  float lit=exp(-abs(hgt-p.y)*22.)*.55+ridged(p*vec2(3.,5.)+fi*3.)*.16; if(E(1.))lit+=.35*pow(ridged(vec2(p.x*3.,p.y*9.)+fi),3.);
  vec3 lay=mix(D*.5,mix(M*.55,SH*1.0,.55),fog*.8)+H*lit*.42*(.35+fog)*smoothstep(1.5,.1,length(p-vec2(L.x,hgt)));
  col=mix(col,lay,m);}
 // cliff and caster, black against the light with a hot rim
 float side=(F(0.)||F(5.))?-1.:F(1.)?0.:1.; if(F(3.))side=-1.; float sc=1.22; vec2 cp=(p-vec2(side*.42,-.93))/sc;
 float g=-.86+.05*(fbm(vec2(p.x*5.,seed))-.5)-.34*smoothstep(.14,.75,abs(p.x-side*.42))-.06*ridged(vec2(p.x*3.,2.));
 float cs=min(caster(cp,side>.5?-1.:1.)*sc,p.y-g); float ca=smoothstep(.004,-.004,cs);
 col+=H*.10*smoothstep(.12,0.,cs)*(1.-ca);
 vec3 blk=D*.32+M*.10*fbm(p*9.); blk+=mix(H,C,.3)*smoothstep(-.022,-.002,cs)*.85*smoothstep(-1.1,-.2,p.y);
 col=mix(col,blk,ca);
 if(F(0.)==false){vec2 orb=vec2(.166,.67);orb.x*=side>.5?-1.:1.;col+=C*.010/(dot(cp-orb,cp-orb)+.004)*.35;}
 return col;}

vec3 relief(vec2 st,vec2 uv,float metal){ // lit height map
 float e=1.6/res.x; vec4 t=texture2D(tex,st);
 float hx=texture2D(tex,st+vec2(e,0)).r-texture2D(tex,st-vec2(e,0)).r, hy=texture2D(tex,st+vec2(0,e)).r-texture2D(tex,st-vec2(0,e)).r;
 float e2=e*5.; hx+=.5*(texture2D(tex,st+vec2(e2,0)).r-texture2D(tex,st-vec2(e2,0)).r); hy+=.5*(texture2D(tex,st+vec2(0,e2)).r-texture2D(tex,st-vec2(0,e2)).r);
 float g=fbm(uv*11.)*.5+fbm(uv*34.)*.3; vec2 gn=vec2(fbm(uv*20.+.05)-fbm(uv*20.-.05),fbm(uv*20.+9.)-fbm(uv*20.+9.1))*.9;
 vec3 n=normalize(vec3(-vec2(hx,hy)*3.4+gn*.35,1.)); vec3 l=normalize(vec3(-.55,.75,.6)),l2=normalize(vec3(.8,-.45,.35));
 float df=max(dot(n,l),0.),sp=pow(max(dot(reflect(-l,n),vec3(0,0,1)),0.),metal>.5?14.:7.),rm=max(dot(n,l2),0.);
 vec3 base=mix(vec3(.11,.105,.12),vec3(.42,.40,.42),df)*(.45+g*1.0); base=mix(base,base*(tint*1.7+.25),.5);
 if(metal>.5)return base*base*(.35+t.r*5.2)+base*.22+vec3(1.,.93,.84)*(sp*1.25+pow(df,6.)*.16)+tint*pow(rm,2.)*.95;
 return base*(.35+t.r*.95)+vec3(1.,.95,.88)*sp*.28+tint*pow(rm,2.)*.75;}

vec3 relic(vec2 uv,vec2 st){ float r=length(uv-vec2(0.,.12)),a=atan(uv.y-.12,uv.x); vec2 w=vec2(fbm(uv*2.+seed),fbm(uv*2.+seed+9.))-.5;
 vec3 dk=tint*.07+vec3(.012,.01,.014); vec3 col=mix(dk,tint*.42,smoothstep(.25,.9,fbm(uv*1.7+w*2.4))*smoothstep(1.5,.2,r));
 col+=tint*pow(fbm(vec2(a*5.,seed)),2.5)*2.6*smoothstep(1.4,.15,r);
 col+=tint*.45*(ringG(r-.74,.006)+ringG(r-.69,.003))*(.4+fbm(uv*6.)); 
 for(int i=0;i<12;i++){float an=float(i)*PI/6.;vec2 c=vec2(0.,.12)+.74*vec2(cos(an),sin(an));col+=tint*.0032/(dot(uv-c,uv-c)+.0012)*.5;}
 // altar smoke below
 col=mix(col,tint*.13+.01,smoothstep(-.35,-1.2,uv.y+(fbm(uv*3.+w)-.5)*.7)*.85);
 vec4 t=texture2D(tex,st); float halo=0.; for(int i=0;i<16;i++){float an=float(i)*PI/8.;vec2 o=vec2(cos(an),sin(an)*res.x/res.y);halo+=texture2D(tex,st+o*.03).b*.6+texture2D(tex,st+o*.075).b*.4;}
 col+=mix(tint,vec3(1.),.4)*halo/16.*1.1;
 col=mix(col,relief(st,uv,1.),smoothstep(.35,.65,t.b)); col+=mix(tint,vec3(1.),.45)*t.g*t.g*1.7; return col;}

vec3 bust(vec2 uv,vec2 st){ vec3 D,M,H,C;pal(D,M,H,C); vec2 w=vec2(fbm(uv*1.6+seed),fbm(uv*1.6+seed+9.))-.5;
 float r=length(uv-vec2(0.,.15)); vec3 col=mix(D,M*.9,smoothstep(.3,.8,fbm(uv*1.8+w*2.6))); col+=H*pow(ridged(uv*1.5+w*1.6),3.)*.75*smoothstep(1.5,.3,r);
 vec4 t=texture2D(tex,st); vec3 b=relief(st,uv,0.); float m=smoothstep(.3,.7,t.b);
 col=mix(col,b*mix(1.,.35,smoothstep(-.2,-1.1,uv.y)),m); col+=mix(H,C,smoothstep(.35,1.,t.g))*t.g*1.5; return col;}

float arch(vec2 p,float w,float h){ p.x=abs(p.x); float top=length(p-vec2(-w,h))-2.*w; float body=max(p.x-w,p.y-h); return p.y<h?p.x-w:top;}
vec3 hall(vec2 uv){ float y=uv.y; vec2 vp=vec2(0.,.30); vec3 col=vec3(.012,.014,.022);
 vec2 q=uv-vec2(0.,.70); float r=length(q),a=atan(q.y,q.x); float n=fbm(uv*vec2(6.,4.));
 // rose window
 float R=.37; float pet=abs(sin(a*6.)); float gl=smoothstep(R,R-.01,r); float lead=min(abs(r-.13),min(abs(r-.27),abs(r-R)));
 float sp=abs(sin(a*6.))*r; float tr=min(lead,min(sp*.22,abs(length(vec2(mod(a+PI/12.,PI/6.)-PI/12.,0.)*r*vec2(1.,1.)-vec2(0.,0.))-.052*smoothstep(.1,.4,r))));
 float hu=floor((a+PI)/(PI/6.))+floor(r/.134)*5.; vec3 gc=mix(vec3(.75,.05,.07),vec3(.12,.18,.55),step(.5,h1(vec2(hu,2.)))); gc=mix(gc,vec3(.95,.62,.22),step(.78,h1(vec2(hu,5.))));
 col+=gl*gc*(1.6+1.6*n)*smoothstep(.004,.013,tr);
 col+=vec3(.5,.10,.10)*.10/(r*r+.12)*(1.-gl)*(.5+n); col+=vec3(.05,.055,.08)*(1.-gl)*ridged(uv*vec2(8.,5.))*.5;
 // nave: nested pointed arches
 for(int i=0;i<6;i++){float fi=float(i),s=mix(.98,2.1,fi/5.); vec2 p=(uv-vp)/s; float d=arch(p+vec2(0.,.35),.47,.50); float m=smoothstep(-.004,.004,d);
  float col1=abs(abs(p.x)-.53)-.045; float st=ridged(p*vec2(9.,3.)+fi*5.)*.5+n*.3; float edge=exp(-max(d,0.)*26.);
  vec3 stn=mix(vec3(.05,.055,.075),vec3(.012,.013,.02),fi/5.)*(.6+st)+vec3(.55,.18,.13)*edge*mix(.30,.06,fi/5.)+vec3(.35,.4,.55)*exp(-abs(col1)*60.)*.07;
  float mould=smoothstep(.012,.0,abs(d-.035))+smoothstep(.010,.0,abs(d-.075)); stn*=1.+mould*.9; col=mix(col,stn,m);}
 // light shafts and floor
 float sh=pow(fbm(vec2(a*7.,3.)),2.2)*smoothstep(2.4,.2,r)*smoothstep(.2,-.2,q.y); col+=vec3(.55,.22,.18)*sh*.42;
 float fl=smoothstep(-.95,-1.25,y); vec2 fp=vec2(uv.x/(-(y)-.6),1./(-(y)-.6)); float tile=max(smoothstep(.06,.0,abs(fract(fp.x*3.)-.5)*.6),smoothstep(.08,.0,abs(fract(fp.y*2.2)-.5)*.6));
 col=mix(col,vec3(.028,.024,.032)*(1.+n)+vec3(.35,.08,.07)*.16*exp(-abs(uv.x)*3.)-tile*.012,fl);
 for(int i=0;i<14;i++){float fi=float(i),s=mod(fi,2.)*2.-1.; vec2 c=vec2(s*(.5+.055*fi+.05*h1(vec2(fi,1.))),-.62-.055*fi+.06*h1(vec2(fi,8.))); vec2 g=(uv-c)*vec2(1.6,1.); float d2=dot(g,g);
  col+=vec3(1.,.5,.16)*(.0011/(d2+.0006)*.45+.0045/(d2+.05)*.7); col+=vec3(.5,.45,.4)*smoothstep(.012,.008,abs(uv.x-c.x))*step(uv.y,c.y-.015)*smoothstep(c.y-.13,c.y-.12,uv.y)*.35;}
 col+=vec3(.10,.03,.04)*pow(fbm(uv*vec2(1.4,2.6)+4.),2.)*.8*smoothstep(-.2,-1.3,y);
 return col;}

void main(){ vec2 st=gl_FragCoord.xy/res, uv=(gl_FragCoord.xy*2.-res)/res.x; vec3 c;
 if(kind<.5)c=spell(uv*vec2(.82)); else if(kind<1.5)c=relic(uv,st); else if(kind<2.5)c=hall(uv*vec2(.98)); else c=bust(uv,st);
 c=max(c,0.); c=c/(1.+c*.38); c=pow(c,vec3(.80)); 
 float lum=dot(c,vec3(.3,.55,.15)); c=mix(vec3(lum),c,1.08);
 vec2 v=st-.5; c*=1.-dot(v,v)*(kind<2.5&&kind>1.5?.5:1.05); c+=(h1(gl_FragCoord.xy)-.5)*.022;
 // painterly break-up
 c*=.93+.14*ns(gl_FragCoord.xy*vec2(.11,.05)); gl_FragColor=vec4(c,1.);}
