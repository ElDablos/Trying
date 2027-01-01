precision highp float;
uniform vec2 res; uniform float el, two, form, seed, kind; // kind 1 relic (arcana), 3 portrait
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
float seg2(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float ringG(float d,float w){return w/(abs(d)+w*.35);}


uniform sampler2D back; uniform float gild;   // the altar behind a relic; how much of the metal takes the colour of its tint
float ht(vec2 p){return texture2D(tex,p).r;}
// What polished metal sees around it: a dark hall, a tall window to the left, candles below.
vec3 around(vec3 r){vec3 c=mix(vec3(.05,.045,.06),vec3(.30,.32,.42),smoothstep(-.3,.9,r.y));
 c+=vec3(1.05,1.08,1.2)*smoothstep(.22,.05,abs(r.x+.42))*smoothstep(-.1,.35,r.y)*(.55+.45*step(.06,abs(fract(r.y*3.)-.5)));
 c+=vec3(1.,.55,.22)*.75*smoothstep(-.05,-.7,r.y)*smoothstep(.9,.2,abs(r.x-.25));return c+tint*.55*pow(max(0.,r.x),2.);}
vec3 relief(vec2 st,vec2 uv,float metal){ // a lit height map: shadows, hollows, worn edges, reflections
 vec2 px=1.6/res;float h=ht(st);vec2 d=vec2(0.);float ao=0.,near=0.;
 for(int i=1;i<4;i++){float s=i==1?1.:i==2?2.6:6.;vec2 e=px*s;d+=vec2(ht(st+vec2(e.x,0.))-ht(st-vec2(e.x,0.)),ht(st+vec2(0.,e.y))-ht(st-vec2(0.,e.y)))*(i==1?1.1:i==2?.8:.55);}
 for(int i=0;i<16;i++){float a=float(i)*2.399,q=sqrt(float(i)+.5)*.25;vec2 o=vec2(cos(a),sin(a))*q*.045*vec2(1.,res.x/res.y);float k=ht(st+o);ao+=max(0.,k-h);near+=k;}
 ao=clamp(1.-ao/16.*2.6,.12,1.);float wear=smoothstep(.02,.22,h-near/16.);
 vec3 l=normalize(vec3(-.55,.72,.55));float sh=1.;for(int i=1;i<16;i++){float k=float(i)*.0042;sh=min(sh,1.-smoothstep(0.,.14,ht(st+l.xy*k*vec2(1.,res.x/res.y))-h-k*7.));}sh=mix(.30,1.,sh);
 float gr=fbm(uv*9.+seed),fine=fbm(uv*42.);vec2 gn=vec2(fbm(uv*16.+.06)-fbm(uv*16.-.06),fbm(uv*16.+9.)-fbm(uv*16.+9.12))*(metal>.5?.55:1.1);
 vec3 n=normalize(vec3(-d*3.1+gn,1.)),v=vec3(0.,0.,1.);float df=max(dot(n,l),0.)*sh,hl=max(dot(n,normalize(l+v)),0.),rim=pow(max(dot(n,normalize(vec3(.8,-.45,.35))),0.),2.);
 if(metal>.5){vec3 b=mix(vec3(.60,.59,.62),tint,gild);b=mix(b*b*.9,b,.35);b=mix(b*vec3(.30,.27,.28),b,smoothstep(.15,.75,h)*.75+.25);   // hollows stay tarnished
  b*=.72+.5*gr;vec3 rf=around(reflect(-v,n));vec3 c=b*(df*1.15+.13)*ao+b*rf*(1.25+.8*fine)*ao*mix(.55,1.,sh);
  c+=mix(b,vec3(1.,.95,.86),.55)*(pow(hl,42.)*2.1+pow(hl,9.)*.28)*sh;c+=mix(b,vec3(1.),.4)*wear*.42*ao;return c+tint*rim*.50*ao;}
 vec3 b=mix(vec3(.16,.15,.17),vec3(.50,.47,.48),gr)*(.75+.5*fine);b=mix(b,b*(tint*1.5+.35),.45);
 return (b*(df*1.5+.16)+vec3(1.,.95,.88)*pow(hl,12.)*.22*sh+b*wear*.7)*ao*(.45+h*.85)+tint*rim*.65*ao;}

vec3 relic(vec2 uv,vec2 st){ float r=length(uv-vec2(0.,.12)),a=atan(uv.y-.12,uv.x);
 vec3 col=texture2D(back,st).rgb;col=pow(col,vec3(1.25))*1.25;col+=tint*.16*smoothstep(1.1,.1,r);
 // a ring of runes turns behind it
 col+=tint*(.55*ringG(r-.80,.005)+.35*ringG(r-.70,.003))*(.35+fbm(uv*6.));float sec=floor((a/PI+1.)*12.),f=fract((a/PI+1.)*12.)-.5;
 vec2 g=vec2(f*.26,r-.75);float ru=min(min(abs(g.x+.02*(h1(vec2(sec,1.))-.5)),seg2(g,vec2(-.022,.022*(h1(vec2(sec,2.))-.5)*2.),vec2(.022,.022*(h1(vec2(sec,3.))-.5)*2.))),seg2(g,vec2(0.,.024),vec2(.02*sign(h1(vec2(sec,4.))-.5),.0)));
 col+=mix(tint,vec3(1.),.3)*smoothstep(.006,.001,ru)*step(abs(g.y),.027)*.8;
 vec4 t=texture2D(tex,st);float halo=0.,sd=0.;for(int i=0;i<16;i++){float an=float(i)*PI/8.;vec2 o=vec2(cos(an),sin(an)*res.x/res.y);halo+=texture2D(tex,st+o*.022).b*.6+texture2D(tex,st+o*.07).b*.4;sd+=texture2D(tex,st+o*.03+vec2(-.02,.03)).b;}
 col*=1.-.45*sd/16.;col+=mix(tint,vec3(1.),.25)*pow(halo/16.,1.5)*.85;
 col=mix(col,relief(st,uv,1.),smoothstep(.35,.65,t.b));col+=mix(tint,vec3(1.),.35)*t.g*t.g*1.9+tint*t.g*.35;return col;}
vec3 bust(vec2 uv,vec2 st){ vec3 D,M,H,C;pal(D,M,H,C); vec2 w=vec2(fbm(uv*1.6+seed),fbm(uv*1.6+seed+9.))-.5;
 float r=length(uv-vec2(0.,.15)); vec3 col=mix(D,M*.9,smoothstep(.3,.8,fbm(uv*1.8+w*2.6))); col+=H*pow(ridged(uv*1.5+w*1.6),3.)*.75*smoothstep(1.5,.3,r);
 vec4 t=texture2D(tex,st); vec3 b=relief(st,uv,0.); float m=smoothstep(.3,.7,t.b);
 col=mix(col,b*mix(1.,.35,smoothstep(-.2,-1.1,uv.y)),m); col+=mix(H,C,smoothstep(.35,1.,t.g))*t.g*1.5; return col;}

void main(){ vec2 st=gl_FragCoord.xy/res, uv=(gl_FragCoord.xy*2.-res)/res.x; vec3 c;
 if(kind<1.5)c=relic(uv,st); else c=bust(uv,st);
 c=max(c,0.); c=c/(1.+c*.38); c=pow(c,vec3(.80)); 
 float lum=dot(c,vec3(.3,.55,.15)); c=mix(vec3(lum),c,1.08);
 vec2 v=st-.5; c*=1.-dot(v,v)*(kind<2.5&&kind>1.5?.5:1.05); c+=(h1(gl_FragCoord.xy)-.5)*.022;
 // painterly break-up
 c*=.93+.14*ns(gl_FragCoord.xy*vec2(.11,.05)); gl_FragColor=vec4(c,1.);}
