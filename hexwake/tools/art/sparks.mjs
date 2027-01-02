// Paints the sheet that fx.js plays its effects from:  node hexwake/tools/art/sparks.mjs [out dir]
// One row for each element and one for healing: burst, puff, mote, ring, comet, pillar. The last row: rune circle, claws, dome, skull, crack, flare.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(process.env.PW_ROOT || '/opt/node-tools/')('playwright');
const out = process.argv[2] ? new URL('file://' + process.argv[2] + '/') : new URL('../../src/main/assets/game/art/', import.meta.url);
const frag = `precision highp float;uniform vec2 res;uniform float row,col,seed;
#define PI 3.14159265
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21)+seed*.17);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*ns(p);p=rot(.62)*p*2.03+17.1;a*=.5;}return v;}
float ridged(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){float n=1.-abs(ns(p)*2.-1.);v+=a*n*n;p=rot(.5)*p*2.07+9.2;a*=.5;}return v;}
vec2 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h1(i+g),h1(i+g+7.7));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b-a);}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
bool R(float k){return abs(row-k)<.5;} bool K(float k){return abs(col-k)<.5;}
vec3 A,B,C;   // deep, hot, core
void pal(){if(R(0.)){A=vec3(.75,.06,.01);B=vec3(1.,.38,.04);C=vec3(1.,.90,.55);}else if(R(1.)){A=vec3(.01,.14,.55);B=vec3(.10,.55,1.);C=vec3(.85,.98,1.);}else if(R(2.)){A=vec3(.12,.22,.02);B=vec3(.45,.75,.10);C=vec3(.95,1.,.60);}
 else if(R(3.)){A=vec3(.05,.34,.36);B=vec3(.35,.90,.86);C=vec3(.95,1.,1.);}else if(R(4.)){A=vec3(.60,.28,.02);B=vec3(1.,.70,.16);C=vec3(1.,.97,.80);}else if(R(5.)){A=vec3(.18,.02,.42);B=vec3(.60,.16,1.);C=vec3(.96,.80,1.);}
 else if(R(6.)){A=vec3(.01,.36,.16);B=vec3(.15,.95,.48);C=vec3(.92,1.,.80);}else{A=vec3(.4);B=vec3(.8);C=vec3(1.);}}
vec3 fire(float e){e=max(e,0.);return A*smoothstep(0.,.35,e)*1.1+B*smoothstep(.2,.75,e)+C*smoothstep(.6,1.25,e);}
void main(){vec2 p=(gl_FragCoord.xy*2.-res)/res;float r=length(p),a=atan(p.y,p.x);pal();vec3 c=vec3(0.);float al=-1.;   // al<0: made of light
 float fade=smoothstep(1.,.72,r);vec2 w=vec2(fbm(p*2.6+seed),fbm(p*2.6+seed+31.))-.5;
 if(row<6.5){
  if(K(0.)){   // burst
   float e=0.;
   if(R(0.)){float q=length(p+w*.55);e=(1.15-q*1.45)*(.55+1.2*ridged(p*2.2+w*2.))+.35*smoothstep(.3,.0,q);e+=.5*pow(max(0.,fbm(vec2(a*4.,r*1.4-seed))-.42)*3.,2.)*smoothstep(1.,.25,r);}
   else if(R(1.)){float n=fbm(vec2(cos(a),sin(a))*3.2+seed),cr=.42+.50*pow(n,1.4);e=.9*smoothstep(.10,.0,abs(r-cr))*(.5+ridged(p*5.))+.75*smoothstep(cr,.0,r)*ridged(p*3.+w)*.95;for(int i=0;i<26;i++){float f=float(i),g=f*2.4,q=.50+.42*h1(vec2(f,2.));vec2 z=rot(g)*p-vec2(q,0.);e+=1.1*smoothstep(.030+.02*h1(vec2(f,5.)),.0,length(z*vec2(.45,1.)));}}
   else if(R(2.)){vec2 v=vor(vec2(a*2.2,r*1.1)+seed);float sp=pow(.5+.5*cos(a*9.+w.x*6.),3.)*(.6+.5*h1(vec2(floor(a*3.),1.)));e=smoothstep(.35+.55*sp,.05,r)*(.45+.9*fbm(p*7.))+.9*smoothstep(.05,.0,v.y)*smoothstep(.95,.2,r)*.7;e+=.5*smoothstep(.35,.0,r);}
   else if(R(3.)){float s=a*3.+log(r+.03)*5.5+w.x*3.;e=pow(.5+.5*sin(s),3.)*smoothstep(1.,.25,r)*(.35+1.2*fbm(vec2(s*1.2,r*9.)))+.7*smoothstep(.25,.0,r);}
   else if(R(4.)){float k=pow(abs(cos(a*8.)),60.)*.8+pow(abs(cos(a*4.+.4)),90.)+.45*pow(fbm(vec2(a*9.,seed)),2.)*2.;e=k*smoothstep(1.,.1,r)+.13/(r*r+.10)-.12;}
   else if(R(5.)){float q=length(p+w*.9),t=pow(.5+.5*sin(a*7.+w.y*12.+r*5.),2.5);e=smoothstep(.15+.85*t,.1,q)*(.35+1.1*ridged(p*3.+w*3.));e*=smoothstep(.06,.34,r)*1.15;e+=.9*smoothstep(.035,.0,abs(r-.30-.05*w.x*4.));}
   else{float pt=abs(sin(a*3.+r*1.2)),q=r/(.35+.55*pt);e=smoothstep(1.,.35,q)*(.30+.55*pow(1.-abs(fract(a*3./PI+r*.38)-.5)*2.,2.))+.6*smoothstep(.05,.0,abs(q-.97))+.10/(r*r+.09)-.1;}
   c=fire(e*fade);}
  else if(K(1.)){   // puff
   float q=length(p+w*.7),e;if(R(4.))e=.10/(r*r+.07)-.10;else if(R(6.))e=smoothstep(.9,.0,q)*.55+.08/(r*r+.08)-.09;else if(R(3.)){float s=a+log(r+.05)*3.+w.x*3.;e=smoothstep(.95,.1,q)*(.20+.9*pow(.5+.5*sin(s*2.),2.))*.8;}else e=smoothstep(.95,.05,q)*(.25+1.1*(R(0.)||R(5.)?ridged(p*2.+w*2.):fbm(p*3.+w*2.)));
   c=fire(e*fade*(R(2.)?.75:1.));if(R(5.)||R(2.)){al=clamp(smoothstep(.95,.15,q)*fade*.9*fbm(p*3.+4.)*1.7,0.,1.);c=mix(A*.35,c,.45);}}
  else if(K(2.)){   // mote
   if(R(0.)){float e=.06/(r*r+.03)-.07;e+=smoothstep(.25,.0,length((p+w*.3)*vec2(1.,.6)))*.8;c=fire(e*fade*1.1);}
   else if(R(1.)){vec2 q=p*vec2(1.,.95);q.y-=-.12;float k=length(vec2(q.x*(1.+.9*smoothstep(-.2,.8,q.y)),q.y*.80+.03));float d=k-.46;al=smoothstep(.02,-.02,d);c=mix(B*.55,C,.30+.6*smoothstep(-.1,-.46,d))*(.6+.6*smoothstep(.5,-.5,p.x));c+=vec3(1.)*smoothstep(.10,.0,length(p-vec2(-.14,-.02)))*.9;c=mix(c,C,smoothstep(-.09,.0,d)*.6);}
   else if(R(2.)){float s=PI*2./7.,k=mod(a+.3,s)-s*.5,f=floor((a+.3)/s);float d=r*cos(k)-.50-.14*h1(vec2(f,3.));al=smoothstep(.02,-.02,d);float l=.35+.65*max(0.,dot(normalize(vec2(cos(f*s),sin(f*s))),vec2(-.5,.8)));l=mix(.95,l,smoothstep(.15,.5,r));c=vec3(.42,.43,.33)*l*(.55+.75*fbm(p*7.));c=mix(c,B*1.2,smoothstep(.03,.0,vor(p*2.4).y)*.9);}
   else if(R(3.)){vec2 q=rot(.5)*p;q.x+=.25*q.y*q.y;float y=(q.y+.85)/1.7,wd=.26*pow(max(0.,sin(clamp(y,0.,1.)*2.95)),.6);float bar=abs(fract((q.y-abs(q.x)*1.1)*11.)-.5);float d=max(abs(q.x)-wd+.03*bar,abs(q.y)-.85);al=smoothstep(.015,-.015,min(d,max(abs(q.x)-.016,abs(q.y+.1)-.85)));c=mix(vec3(.75,.93,.93),vec3(.98),bar*1.6)*(.62+.4*smoothstep(.2,-.2,q.x));c=mix(c,A,smoothstep(.03,.0,abs(q.x))*.6);}
   else if(R(4.)){float k=.010/(abs(p.x)+.012)*smoothstep(.95,.0,abs(p.y))+.010/(abs(p.y)+.012)*smoothstep(.95,.0,abs(p.x));vec2 q=rot(PI/4.)*p;k+=.006/(abs(q.x)+.012)*smoothstep(.5,.0,abs(q.y))+.006/(abs(q.y)+.012)*smoothstep(.5,.0,abs(q.x));c=fire((k*.7+.03/(r*r+.02)-.03)*fade);}
   else if(R(5.)){vec2 q=vec2(abs(p.x),p.y)/.85;float d=max(q.y-.34*sin(q.x*3.2)*(1.-q.x*.55)-.06,-(q.y+.14-.36*abs(sin(q.x*5.2))*(1.-q.x)+.10*q.x-.16*q.x));d=min(max(d,q.x-1.),length(q*vec2(1.2,.8)-vec2(0.,.02))-.15);al=smoothstep(.02,-.02,d);c=mix(vec3(.05,.01,.09),B*.7,smoothstep(-.10,.0,d)*.8);float ey=length(vec2(abs(p.x)-.045,p.y-.09));c+=C*smoothstep(.03,.01,ey);}
   else{vec2 q=rot(.6)*p;float y=(q.y+.75)/1.5,wd=.40*pow(max(0.,sin(clamp(y,0.,1.)*3.1416)),.75);float d=max(abs(q.x)-wd,abs(q.y)-.75);al=smoothstep(.02,-.02,d);c=mix(vec3(.10,.55,.26),vec3(.72,1.,.62),smoothstep(-.3,.5,q.y+q.x*.5))*(.8+.3*fbm(p*6.));c=mix(c,vec3(.95,1.,.8),smoothstep(.03,.0,abs(q.x))*.7+.25*smoothstep(.04,.0,abs(fract((q.y-abs(q.x))*5.)-.5)-.44));}}
  else if(K(3.)){   // ring
   float n=fbm(vec2(cos(a),sin(a))*(R(2.)?5.:3.)+seed)-.5,e;float q=r-.80;
   if(R(0.))e=smoothstep(.20,.0,abs(q+n*.26))*(.3+1.25*ridged(vec2(cos(a),sin(a))*4.+r*3.));
   else if(R(1.))e=smoothstep(.05,.0,abs(q+n*.10))*1.1+.6*smoothstep(.03,.0,abs(q+.13+n*.16))+.4*smoothstep(.16,.0,abs(q))*ridged(p*6.);
   else if(R(2.)){vec2 v=vor(vec2(cos(a),sin(a))*6.+r*5.);e=smoothstep(.15,.02,abs(q+n*.10))*(.30+1.1*smoothstep(.10,.0,v.y));}
   else if(R(3.)){e=0.;for(int i=0;i<4;i++){float f=float(i);e+=.55*smoothstep(.022,.0,abs(q+.045*f-.04+.05*sin(a*2.+f*2.)))*pow(.5+.5*sin(a*1.+f*1.7),1.3);}e*=1.6;}
   else if(R(4.))e=smoothstep(.02,.0,abs(q))*1.2+.5*smoothstep(.012,.0,abs(q+.10))+.7*pow(abs(cos(a*12.)),30.)*smoothstep(.16,.0,abs(q+.02))+.03/(abs(q)+.05)-.06;
   else if(R(5.))e=smoothstep(.13,.0,abs(q+n*.30))*(.25+1.2*ridged(p*4.+w*2.))+.5*pow(.5+.5*sin(a*11.+w.x*8.),6.)*smoothstep(.24,.0,abs(q));
   else e=smoothstep(.030,.0,abs(q))*.9+.9*smoothstep(.06,.0,abs(length(vec2((mod(a,PI/6.)-PI/12.)*r,q))-.055))*.9+.02/(abs(q)+.05)-.05;
   c=fire(e*smoothstep(1.,.93,r));}
  else if(K(4.)){   // comet, flying to the right
   vec2 q=p-vec2(.48,0.);float l=max(0.,-q.x),t=clamp(l/1.42,0.,1.),wd=.30*(1.-t)*(1.-t*.3)+.01;float n=fbm(vec2(q.x*3.-seed,q.y*6.)),e;
   float hd=length(q*vec2(1.,1.15));float body=smoothstep(1.,.0,abs(q.y+(n-.5)*.34*t)/wd)*smoothstep(.10,-.14,q.x);
   if(R(1.))e=body*(.35+.8*ridged(vec2(q.x*2.5,q.y*9.)))*(1.-t)+smoothstep(.30,.10,hd)*.8+.4*smoothstep(.03,.0,abs(hd-.27));
   else if(R(2.)){vec2 v=vor(q*5.);e=body*(1.-t)*.55*(.4+fbm(q*8.))+.5*smoothstep(.40,.15,hd);float s=PI*2./8.,k=mod(atan(q.y,q.x),s)-s*.5;float d=hd*cos(k)-.25;if(d<0.){al=1.;c=vec3(.40,.41,.30)*(.5+.8*fbm(q*9.))*(.5+.8*max(0.,dot(normalize(q+.001),vec2(-.4,.8))))+B*smoothstep(.07,.0,v.y)*1.1;}}
   else if(R(3.))e=body*(1.-t)*(.25+1.1*pow(.5+.5*sin(q.y*38.+n*9.),2.))+smoothstep(.26,.0,hd)*.9+.5*smoothstep(.03,.0,abs(hd-.24+.05*sin(atan(q.y,q.x)*3.)));
   else if(R(4.))e=body*(1.-t)*.9+.045/(hd*hd+.035)-.05+.8*pow(abs(cos(atan(q.y,q.x)*4.)),40.)*smoothstep(.5,.0,hd);
   else if(R(5.)){e=body*(1.-t)*(.3+1.2*ridged(vec2(q.x*3.,q.y*6.)+w))+.9*smoothstep(.05,.0,abs(hd-.25));e*=mix(.25,1.,smoothstep(.10,.22,hd));}
   else e=body*(1.-t)*(.35+1.1*ridged(vec2(q.x*2.6,q.y*5.)+w))+smoothstep(.34,.05,hd)*.9;
   if(al<0.)c=fire(e*1.25*smoothstep(1.,.90,abs(p.x))*smoothstep(1.,.85,abs(p.y)));}
  else{   // pillar, standing on the lower edge
   float y=p.y*.5+.5,x=p.x,e;float top=smoothstep(1.,.72,y),sway=(fbm(vec2(y*3.-seed,2.))-.5)*.5*y;
   if(R(0.)){float wd=.62*(1.-y*.75)*(.7+.5*fbm(vec2(y*4.-seed,5.)));e=smoothstep(1.,.0,abs(x+sway)/wd)*(.35+1.25*ridged(vec2(x*2.6,y*3.2-seed)))*top*1.15+.5*smoothstep(.25,.0,y)*smoothstep(.8,.1,abs(x));}
   else if(R(1.)){float wd=.26+.45*pow(smoothstep(.45,1.,y),1.5)+.22*smoothstep(.25,.0,y);e=smoothstep(1.,.2,abs(x+sway*.3)/wd)*(.30+1.0*ridged(vec2(x*6.,y*2.2+seed)))*top+.5*smoothstep(.06,.0,abs(abs(x)-wd*.9))*top;}
   else if(R(2.)){float d=1e3;for(int i=0;i<7;i++){float f=float(i),cx=(f-3.)*.25,hh=.42+.5*h1(vec2(f,2.))*(1.-abs(f-3.)*.22)+.20*step(abs(f-3.),.5);d=min(d,max((abs(x-cx-(y)*.10*(f-3.))-.15*(1.-y/hh)),y-hh));}e=0.;al=smoothstep(.01,-.01,d);float fc=step(0.,sin(x*13.+1.));c=vec3(.38,.40,.28)*(.35+.65*fc)*(.5+.9*fbm(p*6.))+B*.9*smoothstep(.03,.0,vor(p*vec2(3.,1.6)).y)+B*.35*smoothstep(.35,.0,y);}
   else if(R(3.)){float wd=.10+.62*pow(y,1.3);float s=y*44.+x/wd*1.5+sin(y*9.);e=smoothstep(1.,.75,abs(x+sway)/wd)*(.18+.95*pow(.5+.5*sin(s),3.))*(.5+.8*fbm(vec2(x*5.,y*9.)))*top*1.3;}
   else if(R(4.)){float wd=.34-.10*y;e=smoothstep(1.,.0,abs(x)/wd)*1.25+.45*smoothstep(.02,.0,abs(abs(x)-wd*.86))+.35*pow(fbm(vec2(x*9.,seed)),2.)*smoothstep(.9,.3,abs(x))*2.;e*=smoothstep(.0,.05,y)+.4;e+=.4*smoothstep(.2,.0,y)*smoothstep(.9,.0,abs(x));}
   else if(R(5.)){e=0.;for(int i=0;i<5;i++){float f=float(i)-2.,cx=f*.22+.20*sin(y*5.+f*2.3)*y+f*.10*y,hh=.95-.13*abs(f);e+=smoothstep(.10*(1.-y/hh)+.012,.0,abs(x-cx))*step(y,hh)*.9;}e*=.5+.8*ridged(p*4.);e+=.35*smoothstep(.3,.0,y)*smoothstep(.9,.1,abs(x));}
   else{float wd=.5;e=smoothstep(1.,.0,abs(x)/wd)*.55*(1.-y)*(.5+fbm(vec2(x*9.,y*2.)));for(int i=0;i<9;i++){float f=float(i);vec2 z=p-vec2(.62*(h1(vec2(f,1.))-.5)*1.6,-.8+1.6*h1(vec2(f,7.)));e+=.9*smoothstep(.035,.0,min(max(abs(z.x)-.014,abs(z.y)-.07),max(abs(z.y)-.014,abs(z.x)-.07)));}for(int i=0;i<2;i++){float s=i==0?1.:-1.;e+=.7*smoothstep(.030,.0,abs(x-s*.42*sin(y*7.)))*top;}}
   if(al<0.)c=fire(e*smoothstep(1.,.86,abs(x))*(R(4.)?smoothstep(1.,.55,y):top)*smoothstep(1.,.80,abs(x)));}
 }else{
  if(K(0.)){float e=0.;for(int i=0;i<2;i++){float q=i==0?.93:.66;e+=smoothstep(.012,.0,abs(r-q))+.35*smoothstep(.006,.0,abs(r-q+.035));}
   float s=PI*2./24.,k=(mod(a,s)-s*.5)*r,id=floor(a/s);vec2 g=vec2(k,r-.795);float u=min(min(abs(g.x+.03*(h1(vec2(id,1.))-.5)),seg(g,vec2(-.045,.07*(h1(vec2(id,2.))-.5)*2.),vec2(.045,.07*(h1(vec2(id,3.))-.5)*2.))),seg(g,vec2(0.,.06),vec2(.05*sign(h1(vec2(id,4.))-.5),.0)));e+=smoothstep(.012,.0,u)*step(abs(g.y),.075);
   for(int i=0;i<6;i++){float b0=float(i)*PI/3.+PI/6.,b1=b0+2.*PI/3.;e+=smoothstep(.010,.0,seg(p,.65*vec2(cos(b0),sin(b0)),.65*vec2(cos(b1),sin(b1))));}for(int i=0;i<6;i++){float b0=float(i)*PI/3.+PI/6.;e+=smoothstep(.012,.0,abs(length(p-.65*vec2(cos(b0),sin(b0)))-.055));}e+=smoothstep(.010,.0,abs(r-.30));c=vec3(min(e,1.));}
  else if(K(1.)){float e=0.;for(int i=0;i<3;i++){float f=float(i)-1.;vec2 q=rot(-.55)*p;q.x-=f*.34+.10*q.y*q.y;float l=.88-.12*abs(f),wd=.085*pow(max(0.,1.-q.y*q.y/(l*l)),.8);e+=smoothstep(wd,wd*.15,abs(q.x))*step(abs(q.y),l)+.35*smoothstep(wd*2.6,.0,abs(q.x))*step(abs(q.y),l);}c=vec3(e);}
  else if(K(2.)){vec2 q=p;float s=PI/3.,d=1e3;vec2 g=q*5.;vec2 h=vec2(1.,1.732);vec2 m1=mod(g,h)-h*.5,m2=mod(g+h*.5,h)-h*.5;vec2 m=dot(m1,m1)<dot(m2,m2)?m1:m2;m=abs(m);float hx=max(dot(m,vec2(.5,.866)),m.x);float ln=smoothstep(.43,.49,hx);float e=(.12+.75*ln*pow(r,1.2)+.9*pow(r/.95,7.))*smoothstep(.97,.94,r)+.35*smoothstep(.35,.0,length(p-vec2(-.35,.45)));c=vec3(e);}
  else if(K(3.)){vec2 q=vec2(abs(p.x),p.y);float d=min(length((q-vec2(0.,.20))*vec2(1.,1.06))-.58,max(abs(q.x)-.34+.05*q.y,abs(q.y+.42)-.26));d=max(d,-(length((q-vec2(.24,.12))*vec2(1.,1.1))-.17));d=max(d,-max(q.x-.07-(-q.y-.10)*.35,abs(q.y+.15)-.10));d=max(d,-max(abs(mod(q.x+.065,.13)-.065)-.012,abs(q.y+.58)-.12));float e=smoothstep(.02,-.06,d)*(.55+.6*fbm(p*4.))+.55*smoothstep(.20,.0,abs(d));c=vec3(e*fade);}
  else if(K(4.)){vec2 v=vor(vec2(cos(a),sin(a))*1.6+p*1.2);float e=0.;for(int i=0;i<9;i++){float g=float(i)*.698+.3*h1(vec2(float(i),3.));vec2 q=rot(g)*p;float o=(fbm(vec2(q.x*5.,float(i)))-.5)*.35;e+=smoothstep(max(.001,.030*(1.-q.x/(.6+.35*h1(vec2(float(i),9.))))),.0,abs(q.y+o*smoothstep(0.,.3,q.x)))*step(0.,q.x);}c=vec3(min(e,1.));}
  else{float e=.018/(abs(p.y)+.012)*smoothstep(1.,.0,abs(p.x))*.55+.05/(r*r+.03)-.05;e+=.35*smoothstep(.02,.0,abs(r-.42))*.5;c=vec3(max(e,0.)*smoothstep(1.,.7,r));}
 }
 c=clamp(c,0.,1.);if(al<0.){al=max(c.r,max(c.g,c.b));c=al>0.?c/al:c;}gl_FragColor=vec4(c,al);}`;
const COLS = 6, ROWS = 8, Z = 384;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage();
pg.on('console', m => m.text().includes('GPU stall') || console.log(m.text())); pg.on('pageerror', e => console.log(e.message));
const d = await pg.evaluate(([src, COLS, ROWS, Z]) => {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false }), P = gl.createProgram();
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(x)); gl.attachShader(P, x); };
  sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'); sh(gl.FRAGMENT_SHADER, src); gl.linkProgram(P); gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const o = document.createElement('canvas'); o.width = COLS * Z; o.height = ROWS * Z; const c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; cv.width = cv.height = Z * 2; gl.viewport(0, 0, Z * 2, Z * 2);
  for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) { gl.uniform2f(gl.getUniformLocation(P, 'res'), Z * 2, Z * 2); gl.uniform1f(gl.getUniformLocation(P, 'row'), r); gl.uniform1f(gl.getUniformLocation(P, 'col'), k); gl.uniform1f(gl.getUniformLocation(P, 'seed'), r * 3 + k + 2); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); c.drawImage(cv, k * Z + 2, r * Z + 2, Z - 4, Z - 4); }
  const cut = (x, y, w, h) => { const q = document.createElement('canvas'); q.width = w; q.height = h; q.getContext('2d').drawImage(o, -x, -y); return q.toDataURL('image/webp', .86).split(',')[1]; };
  return [...Array.from({ length: ROWS }, (_, r) => ['sparks-' + r, cut(0, r * Z, COLS * Z, Z)]), ['rune', cut(0, (ROWS - 1) * Z, Z, Z)]];
}, [frag, COLS, ROWS, Z]);
for (const [name, x] of d) writeFileSync(new URL(name + '.webp', out), Buffer.from(x, 'base64')); await b.close(); console.log('sparks', d.length);
