// The thinking, with no screens in it, so it can be tested on its own (src/test/js/core.test.js).
if(typeof module!=='undefined')Object.assign(globalThis,require('./data.js'));
const C=(()=>{
const sum=a=>a.reduce((x,y)=>x+y,0),pad=n=>String(n).padStart(2,'0'),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
let clock=()=>new Date();
const dt=(k=0)=>{const d=clock();d.setHours(12,0,0,0);d.setDate(d.getDate()+k);return d},ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,dk=k=>ymd(dt(k)),gap=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const SLOT={b:'Morning, on the go',l:'Lunch',s:'Snack',d:'Dinner',e:'Evening top-up'},ORDER=['b','l','s','d','e'];
const TASTE={quick:'Quick',bacon:'Bacon',takeaway:'Like a takeaway',crispy:'Crispy',spicy:'Spicy',rice:'Rice',potato:'Potatoes',pasta:'Pasta',protein:'High protein',sweet:'Sweet'};
const fresh=()=>({v:2,setup:false,tab:'today',sex:'x',body:{kg:75,cm:175,age:25,goal:80,act:1.55,pace:.3},adj:0,skip:true,shake:false,week:[1,1,1,1,1,0,0],days:{},plan:{},eat:{},extra:{},log:[],taste:{mushroom:-1,fish:-1,salmon:-1,tuna:-1,anchovy:-1,avocado:-1,raisin:-1,cookedfruit:-1},
 learn:{f:{},g:{}},like:[],no:[],have:{},got:{},price:{},weights:[],spends:[],tried:[],online:{},made:{},onlineAt:'',seen:{},crave:'',limit:40,span:1,sort:'best',from:'all',photo:{},link:{},rem:{lunch:true,shop:true,cook:true,useby:true,topup:true,weigh:true,dinnerAt:'19:00'},own:[]});
let S=fresh();

// --- What food is this? ---
const W=[];for(const id in T)for(const w of T[id].w)W.push([w,id]);W.sort((a,b)=>b[0].length-a[0].length);
const RX=W.map(([w,id])=>[new RegExp('(^|[^a-zà-ÿ])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(e?s)?(?![a-zà-ÿ])','i'),id]);
const foodOf=name=>{const m=RX.find(([r])=>r.test(name));return m?m[1]:null},memo={};
const foodI=i=>i in memo?memo[i]:memo[i]=(i[0]==='_'?i.slice(1).split('~')[0]:foodOf(I[i][0]));
const plainWords=/^(water|boiling water|cold water|warm water|hot water|salt|sea salt|pepper|black pepper|salt and pepper|ice|to taste|ground black pepper|white pepper)$/i;

// --- Dishes: built in, from the internet and invented ones look the same from here on ---
const cache={};
const ings=id=>{const r=R[id];if(Array.isArray(r[5]))return r[5];return cache[id]=cache[id]||r[5].split(' ').map(x=>{const m=x.match(/^([a-z]+)([\d.]+)$/);return[m[1],+m[2]]})};
const priceOf=i=>S.price[i]||I[i][5];
const nut=id=>{if(id==='TA')return{kcal:1100,p:45,c:120,f:48,cost:25};const t={kcal:0,p:0,c:0,f:0,cost:0};for(const[i,q]of ings(id)){const g=I[i],u=g[3]?q/100:q;t.kcal+=g[6]*u;t.p+=g[7]*u;t.c+=g[8]*u;t.f+=g[9]*u;t.cost+=q/g[4]*priceOf(i)}return t};
const foods=id=>[...new Set(ings(id).map(x=>foodI(x[0])).filter(Boolean))];
const extra=id=>R[id][8]||{};
const got=i=>S.have[i]?S.have[i].q:0,daysLeft=i=>S.have[i]&&S.have[i].by?gap(dk(0),S.have[i].by):99;
const BG={Meat:1.1,Seafood:1.4,'Dairy and eggs':.8,Vegetables:.3,Fruit:.4,Filling:.25,Nuts:1.2,Flavours:.6},SEC={Meat:['Meat','fridge',3,300],Seafood:['Meat','fridge',2,250],'Dairy and eggs':['Fridge','fridge',7,200],Vegetables:['Fresh','fridge',5,200],Fruit:['Fresh','fridge',5,200],Filling:['Cupboard','cupboard',30,400],Nuts:['Cupboard','cupboard',99,150],Flavours:['Cupboard','cupboard',99,100]};
// Which shop item an internet ingredient is, so stock and shopping join up
const SAME={bacon:['bacon',30],egg:['egg',55],cheddar:['cheese'],mozz:['mozz'],milk:['milk'],yog:['yog'],butter:['butter'],cucumber:['cuc',300],lettuce:['lett',100],potato:['pot'],pasta:['pasta'],noodle:['nood'],oil:['oil'],soy:['soy'],mayo:['mayo'],pb:['pb'],honey:['honey'],oats:['oats'],flour:['flour'],creamch:['crcheese'],chorizo:['chor'],bbq:['bbq']};
function shopItem(name,food,grams){const n=name.toLowerCase();
 if(food==='chicken'){const i=/drum|leg/.test(n)?'drum':/thigh/.test(n)?'thigh':/wing/.test(n)?'wings':/stock/.test(n)?null:'chk';if(i)return[i,grams]}
 if(food==='beef'){const i=/mince|ground/.test(n)?'mince':/steak|sirloin/.test(n)?'steak':null;if(i)return[i,grams]}
 if(food==='pork'&&/mince|ground/.test(n)===false&&/loin|chop|steak|fillet/.test(n))return['pork',grams];
 if(food==='tomato')return['tom',grams];if(food==='tomsauce'&&/sauce|passata|chopped|tin|can/.test(n))return['sauce',grams];
 const s=SAME[food];if(s)return[s[0],s[1]?Math.round(grams/s[1]*4)/4||.25:grams];
 const slug=food+'~'+n.replace(/[^a-z]+/g,'-').replace(/^-|-$/g,'').slice(0,28),k='_'+slug;if(!I[k]){const t=T[food],[sec,where,days,pack]=SEC[t.g],small=/spice|herb|curry|garlic|ginger|chilli|sugar|mustard|vinegar/.test(food);I[k]=[name.slice(0,40),sec,where,'g',small?40:pack,small?1:Math.max(.8,+(BG[t.g]*pack/100).toFixed(2)),...t.m,days]}return[k,grams]}
const FR={'½':.5,'¼':.25,'¾':.75,'⅓':.33,'⅔':.67,'⅛':.125};
/** How many grams "2 1/2 tbsp" or "400g tin" of this is. Null when it can't be told. */
function grams(measure,food){let m=String(measure||'').toLowerCase().replace(/[½¼¾⅓⅔⅛]/g,c=>' '+FR[c]).replace(/,/g,'.').trim();const t=T[food];
 const num=s=>{const x=s.match(/(\d+)\s*\/\s*(\d+)/);if(x){const w=s.slice(0,x.index).match(/(\d+(?:\.\d+)?)\s*$/);return(w?+w[1]:0)+x[1]/x[2]}const a=s.match(/\d+(?:\.\d+)?(?:\s+\.\d+|\s+0\.\d+)?/);return a?sum(a[0].split(/\s+/).map(Number)):null};
 const met=m.match(/(\d+(?:\.\d+)?)\s*(kg|g|gr|gram|grams|ml|l|litre|litres|liter|liters|oz|ounce|ounces|lb|lbs|pound|pounds)\b/);if(met){const u=met[2],v=+met[1],f=/^kg|^l(it|$)/.test(u)?1000:/^o/.test(u)?28.35:/^(lb|pound)/.test(u)?454:1;const before=m.slice(0,met.index),x=before.match(/(\d+)\s*x\s*$/),fr=before.match(/(\d+)\s*\/\s*$/);
  if(fr){const w=before.slice(0,fr.index).match(/(\d+)\s*$/);return((w?+w[1]:0)+fr[1]/v)*f}const w=before.match(/(\d+)\s+(?:tins?|cans?|packs?|jars?)?\s*\(?$/);return v*f*(x?+x[1]:w&&/tin|can|pack|jar|\(/.test(before)?+w[1]:1)}
 let n=num(m);if(/tbsp|tbs|tblsp|tablespoon/.test(m))return(n||1)*15;if(/tsp|teaspoon/.test(m))return(n||1)*5;if(/cup/.test(m))return(n||1)*(t?t.c:200);if(/clove/.test(m))return(n||1)*4;if(/tin|can\b|cans\b|jar/.test(m))return(n||1)*400;if(/pinch|dash|sprinkl|grating|to taste|to serve|garnish|topping|drizzle/.test(m))return 3;if(/handful|bunch|sprig/.test(m))return(n||1)*15;if(/slice|rasher/.test(m))return(n||1)*(food==='bread'?38:30);if(n!=null)return n*(t?t.e:50);return m?(t?Math.min(t.e,100):null):null}

const FRY=/oven|bake|roast|grill/i;
/** Turns an internet or invented recipe into a dish of ours, one portion of it. Null when too little of it is understood. */
function dish(o){const known=[];let all=0,skipped=0;for(const[name,measure]of o.items){const nm=String(name||'').trim();if(!nm||plainWords.test(nm))continue;all++;const f=foodOf(nm),g=f?(typeof measure==='number'?measure:grams(measure,f)):null;if(!f||g==null){skipped++;continue}const dry=/cooked|leftover|boiled/i.test(nm)&&['rice','pasta','noodle'].includes(f);known.push([dry?nm.replace(/(pre-?)?cooked|leftovers?|boiled/ig,'').trim().replace(/^./,c=>c.toUpperCase()):nm,f,dry?g*.38:g])}
 if(all<3||skipped/all>.3)return null;let kcal=0;for(const[,f,g]of known)kcal+=T[f].m[0]*g/100;
 // Oil for deep frying isn't eaten
 for(const k of known)if(k[1]==='oil'&&k[2]>60*Math.max(1,kcal/3000)){kcal-=T.oil.m[0]*(k[2]-40)/100;k[2]=40}
 const serves=o.serves||clamp(Math.round(kcal/750),1,10);if(kcal/serves<250||kcal/serves>1700)return null;
 const merged={};for(const[n,f,g]of known){const[i,q]=shopItem(n,f,g/serves);merged[i]=(merged[i]||0)+q}
 const list=Object.entries(merged).map(([i,q])=>[i,I[i][3]?Math.max(1,Math.round(q)):Math.max(.25,Math.round(q*4)/4)]),txt=o.steps.map(s=>s.join(' ')).join(' '),fs=new Set(known.map(k=>k[1])),name=o.name;
 let mins=o.minutes;if(!mins){mins=10;for(const m of txt.matchAll(/(\d+)(?:\s*(?:-|to|–)\s*(\d+))?\s*(hours?|hrs?|minutes?|mins?)\b/gi))mins+=(+(m[2]||m[1]))*(/^h/i.test(m[3])?60:1);if(mins===10)mins=/stew|casserole|slow|tender|braise|curry/i.test(name+' '+txt)?90:35;mins=clamp(Math.round(mins/5)*5,15,300)}
 const tags=new Set(o.tags||[]);if(fs.has('bacon')||fs.has('pancetta'))tags.add('bacon');if(fs.has('rice'))tags.add('rice');if(fs.has('potato'))tags.add('potato');if(fs.has('pasta'))tags.add('pasta');if(fs.has('chilli')||fs.has('curry'))tags.add('spicy');if(mins<=20)tags.add('quick');if(/crisp|crunch|fried|schnitzel|katsu/i.test(name))tags.add('crispy');if(/burger|pizza|curry|kebab|taco|burrito|chow mein|katsu|teriyaki|fried rice|masala|kung|general/i.test(name))tags.add('takeaway');if(fs.has('chocolate')||/pancake|toast|waffle/i.test(name))tags.add('sweet');
 const kit=o.kit||[/microwave/i.test(txt)&&'Microwave',FRY.test(txt)&&'Oven or air fryer',/pan|fry|wok|skillet/i.test(txt)&&'Pan'].filter(Boolean).join(', ')||'Pan';
 return[name,mins,kit,o.moments||'ld',[...tags].join(' '),list,o.steps,(o.travels?'t':'')+(serves>1?'k':''),{src:o.src,url:o.url,img:o.img,serves,est:true,orig:o.src==='meal'?o.items:null,pot:/saucepan|stockpot|large pot|casserole|slow cooker|dutch oven|simmer/i.test(txt),oven:o.src==='meal'&&FRY.test(txt)}]}
/** A TheMealDB answer as a dish of ours. */
function meal(m){const items=[];for(let i=1;i<=20;i++)if(m['strIngredient'+i])items.push([m['strIngredient'+i].trim(),(m['strMeasure'+i]||'').trim()]);
 let t=String(m.strInstructions||'').replace(/\r/g,'').replace(/^\s*(step\s*)?\d+[.):]?\s*$/gim,'').split(/\n+/).map(s=>s.replace(/^\s*(step\s*)?\d+[.):\s-]+(?=[A-Z])/i,'').replace(/^[▢•*\-\s]+/,'').trim()).filter(s=>s.length>3);
 if(t.length<3)t=t.join(' ').split(/(?<=[.!])\s+(?=[A-Z])/);const steps=[];for(const s of t){if(steps.length>=14)steps[13][1]+=' '+s;else{const cut=s.search(/[.!;:](\s|$)/),head=cut>8&&cut<90?s.slice(0,cut):s.length<90?s:s.slice(0,s.lastIndexOf(' ',70))+'...',rest=head.endsWith('...')?s:s.slice(head.length+1).trim(),mt=s.match(/(\d+)(?:\s*(?:-|to|–)\s*(\d+))?\s*(?:minutes?|mins?)\b/i);steps.push([head,rest,mt?Math.min(180,+(mt[1])):0])}}
 if(!steps.length||!/^\d+$/.test(m.idMeal||''))return null;const c=m.strCategory||'';
 return dish({name:String(m.strMeal).slice(0,70),items,steps,src:'meal',img:/^https:\/\/www\.themealdb\.com\/images\/[\w./-]+$/.test(m.strMealThumb||'')?m.strMealThumb:null,url:'https://www.themealdb.com/meal/'+m.idMeal,moments:c==='Breakfast'?'lsd':c==='Side'||c==='Starter'?'se':'ld'})}
/** One the AI wrote: only the shape and the amounts are taken from it, the sums are ours. */
function invented(o){if(!o||typeof o.name!=='string'||!Array.isArray(o.ingredients)||!Array.isArray(o.steps)||o.steps.length<2)return null;const s=x=>String(x??'').replace(/\s+/g,' ').trim();const items=o.ingredients.slice(0,16).map(x=>[s(x.name).slice(0,40),clamp(+x.grams||0,0,900)]).filter(x=>x[0]&&x[1]);
 const steps=o.steps.slice(0,10).map(x=>[s(x.do).slice(0,90),s(x.detail).slice(0,300),clamp(Math.round(+x.minutes||0),0,120),s(x.setting).slice(0,30)]).filter(x=>x[0]);const f=items.map(x=>foodOf(x[0]));
 if(f.some(x=>['chicken','turkey','pork','sausage'].includes(x))||f.includes('beef')&&items.some(x=>/mince|ground|burger|meatball/i.test(x[0])))steps.push(['Check the meat before you eat','No pink in the thickest part, and any juices run clear. If not, cook it longer.',0,'']);
 return dish({name:s(o.name).slice(0,60),items,steps,serves:1,minutes:clamp(Math.round(+o.minutes||25),2,120),kit:s(o.kit).slice(0,40)||'Air fryer',tags:(Array.isArray(o.tags)?o.tags:[]).filter(t=>TASTE[t]),moments:[...s(o.meals)].filter(c=>'lsdeb'.includes(c)).join('')||'ld',travels:!!o.travels,src:'ai'})}
/** Puts saved internet and invented dishes back among the rest. */
function load(){for(const id in R)if(extra(id).src)delete R[id];for(const k of['online','made'])for(const id in S[k]){const d=k==='online'?meal(S[k][id]):invented(S[k][id]);if(d&&k==='made'&&/^https:\/\/www\.themealdb\.com\/images\//.test(S[k][id].pic||''))d[8].img=S[k][id].pic;if(d)R[id]=d;else delete S[k][id]}}

// --- Taste: what you've said, and what the app has noticed ---
const rated=f=>S.taste[f];
const near=f=>{let n=0,d=0;const why=[];for(const g in S.taste){if(g===f||!T[g]||!T[f])continue;const c=T[g].f.filter(x=>T[f].f.includes(x)).length/Math.max(T[f].f.length,T[g].f.length);if(!c)continue;const v=S.taste[g]===2?1:S.taste[g]===1?.35:S.taste[g]===-1?-1:.1;n+=v*c;d+=c;why.push([Math.abs(v)*c,g,v])}
 return{v:(d?n/(d+.6):0)+clamp((S.learn.f[f]||0)/8,-.4,.4),why:why.sort((a,b)=>b[0]-a[0])}};
const uses=f=>Object.keys(R).filter(id=>foods(id).includes(f)).length;
/** Foods you haven't rated, guessed from the ones you have. */
function guesses(){const l=Object.keys(T).filter(f=>rated(f)===undefined&&!['oil','spice','flour','sugar'].includes(f)).map(f=>({f,...near(f),n:uses(f)})),say=(x,s)=>{const w=x.why.filter(y=>y[2]*s>.2);if(!w.length)return T[x.f].f.map(z=>FAM[z]).join(', ');const shared=T[x.f].f.map(z=>[z,w.filter(y=>T[y[1]].f.includes(z))]).sort((a,b)=>b[1].length-a[1].length)[0],h=FAM[shared[0]];return h[0].toUpperCase()+h.slice(1)+', like '+shared[1].slice(0,2).map(y=>T[y[1]].n.toLowerCase()).join(' and ')};
 const up=l.filter(x=>x.v>.12).sort((a,b)=>b.v*3+Math.min(b.n,8)/10-(a.v*3+Math.min(a.n,8)/10)),down=l.filter(x=>x.v<-.2).sort((a,b)=>a.v-b.v);
 const g={},mixed=up.filter(x=>(g[T[x.f].g]=(g[T[x.f].g]||0)+1)<=3);return{like:mixed.slice(0,8).map(x=>({f:x.f,n:x.n,why:say(x,1)})),not:down.slice(0,6).map(x=>({f:x.f,n:x.n,why:say(x,-1)}))}}
/** False when a dish has something you said no to, or is mostly cooked veg you only eat fresh. */
const cookedVeg=id=>extra(id).src==='meal'?foods(id).filter(f=>rated(f)==='f'):[];
// Fruit in an internet recipe is nearly always cooked; seafood you haven't rated counts as a No when you've said no to fish
const sneaky=id=>extra(id).src?foods(id).some(f=>extra(id).src==='meal'&&T[f].g==='Fruit'&&!['lemon','orange'].includes(f)&&rated('cookedfruit')===-1||T[f].g==='Seafood'&&rated(f)===undefined&&rated('fish')===-1):false;
const allowed=id=>!S.no.includes(id)&&!sneaky(id)&&!foods(id).some(f=>rated(f)===-1)&&cookedVeg(id).length<2;
const taste=id=>{let v=0;const fs=foods(id);for(const f of fs){const r=rated(f);v+=r===2?6:r===1?1.5:0;v+=clamp(S.learn.f[f]||0,-6,6)*1.3}v=clamp(v,-24,20);for(const g of R[id][4].split(' '))v+=clamp(S.learn.g[g]||0,-6,6)*1.2;if(S.like.includes(id))v+=14;return clamp(v,-34,34)};
/** Something happened with a dish: remember it, with older things slowly fading. only: just these foods. */
function learn(id,by,only){if(id==='TA'||!R[id])return;for(const k of['f','g'])for(const x in S.learn[k])S.learn[k][x]*=.985;const add=(o,x,v)=>o[x]=clamp((o[x]||0)+v,-8,8);
 if(only){for(const f of only)add(S.learn.f,f,by);return}const plain=['oil','butter','spice','garlic','flour','sugar','soy'],fs=foods(id).filter(f=>!plain.includes(f));for(const f of fs)add(S.learn.f,f,by*1.6/Math.sqrt(fs.length));for(const g of R[id][4].split(' ').filter(Boolean))add(S.learn.g,g,by*.7)}

// --- The day ---
const goal=()=>{const b=S.body,bmr=10*b.kg+6.25*b.cm-5*b.age+(S.sex==='m'?5:S.sex==='f'?-161:-78),keep=bmr*b.act,want=Math.sign(b.goal-b.kg)*(Math.abs(b.goal-b.kg)<.5?0:b.pace),kcal=Math.max(1500,Math.round((keep+want*1100+S.adj)/50)*50),p=Math.round(b.kg*1.7/5)*5,f=Math.round(kcal*.3/9/5)*5;return{keep,kcal,want,p,f,c:Math.round((kcal-p*4-f*9)/4/5)*5}};
const slots=()=>S.skip?(S.shake?ORDER:['l','s','d','e']):ORDER,share=()=>S.skip&&!S.shake?{l:.32,s:.17,d:.35,e:.16}:{b:.17,l:.28,s:.14,d:.29,e:.12},target=s=>goal().kcal*(share()[s]||0);
const P=k=>S.plan[dk(k)]=S.plan[dk(k)]||{},E=k=>S.eat[dk(k)]=S.eat[dk(k)]||{};
const shift=k=>S.link.shifts&&S.link.shifts[dk(k)]||null;
const work=k=>{const d=dk(k);if(d in S.days)return!!S.days[d];if(S.link.shifts&&S.link.until>=d)return!!shift(k);return!!S.week[(dt(k).getDay()+6)%7]};
const EX={milk:['Big glass of milk',190,10,.35],nuts:['Handful of cashews',180,6,.35],pbt:['Spoon of peanut butter',120,5,.15],ban:['Banana',100,1,.2]};
function dayN(k,eaten){const t={kcal:0,p:0,c:0,f:0,cost:0};for(const s of slots()){const id=P(k)[s];if(id&&(id==='TA'||R[id])&&(!eaten||E(k)[s])){const n=nut(id);for(const x in t)t[x]+=n[x]}}for(const e of S.extra[dk(k)]||[]){t.kcal+=EX[e][1];t.p+=EX[e][2];t.cost+=EX[e][3]}return t}

// --- Suggestions ---
function rank(s,k,o={}){const today=dk(k),close={},open={},buying={};for(let d=k-6;d<=k+6;d++){const p=S.plan[dk(d)];if(p)for(const z in p)if(p[z]&&!(d===k&&z===s))close[p[z]]=Math.max(close[p[z]]||0,Math.abs(d-k)<2?2:1)}
 for(const d of[k-2,k-1,k,k+1])for(const z in S.plan[dk(d)]||{}){const id=S.plan[dk(d)][z];if(id&&R[id]&&!(d===k&&z===s))for(const[i,q]of ings(id)){buying[i]=1;if(I[i][10]<8&&q%I[i][4]&&(d<k||d===k))open[i]=1}}
 const left=s==='l'&&k>0&&S.plan[dk(k-1)]&&S.plan[dk(k-1)].d,lo=left&&left!=='TA'&&R[left]&&(R[left][7]||'').includes('k')?left:null;
 const tg=target(s),w=work(k),out=[];for(const id in R){const r=R[id],x=extra(id),fl=r[7]||'';if(!r[3].includes(s)||!allowed(id)||o.limit&&r[1]>o.limit||o.crave&&!r[4].split(' ').includes(o.crave))continue;const pack=s==='l'&&w;if(pack&&!fl.includes('t')&&id!==lo)continue;if(o.food&&!foods(id).includes(o.food))continue;
  const list=ings(id),n=nut(id),why=[];let p=40-Math.min(1.4,Math.abs(n.kcal-tg)/tg)*42;const have=list.filter(([i,q])=>got(i)>=q).length,soon=list.find(([i])=>got(i)>0&&daysLeft(i)<=2),use=list.find(([i])=>open[i]);p+=have/list.length*18;
  // A tiny fridge: every new thing to buy counts against a dish, less so if it keeps
  const fresh=list.filter(([i,q])=>got(i)<q&&!buying[i]);p-=Math.min(26,sum(fresh.map(([i])=>I[i][10]<15&&I[i][2]==='fridge'?4:I[i][10]<15?3:2)));if(!fresh.length&&have<list.length)why.push('Uses what you\'re already buying');
  if(have===list.length)why.push('You have everything');else if(have/list.length>=.6)why.push('You have most of it');if(soon){p+=14;why.push('Uses up your '+I[soon[0]][0].toLowerCase())}else if(use){p+=10;why.push(`Finishes the ${I[use[0]][0].toLowerCase()} pack`)}
  const t=taste(id);p+=t;if(S.like.includes(id))why.unshift('You love it');else if(t>=9){const f=foods(id).map(f=>[(rated(f)===2?6:0)+(S.learn.f[f]||0),f]).sort((a,b)=>b[0]-a[0])[0];if(f&&f[0]>1)why.push(`You like ${T[f[1]].n.toLowerCase()}`)}
  if(id===lo){p+=4;why.unshift('Cook double the night before')}else{if(close[id])p-=close[id]*17;if(pack)why.push('Travels well to work')}if(s==='s'&&w&&fl.includes('t')){p+=20;why.push('Easy to take to work')}if(w&&s==='d'){if(r[1]<=20){p+=6;why.push(`Only ${r[1]} min after work`)}else if(r[1]>40)p-=14}if(r[1]>60)p-=10;
  if(n.p>=45){p+=4;why.push(`${Math.round(n.p)} g protein`)}if(r[4].includes('takeaway')&&s==='d'&&n.cost<20)why.push(`About £${Math.round(25-n.cost)} less than delivery`);if(S.seen[id]===today)p-=45;if(/Air fryer/.test(r[2])&&!x.src)p+=3;if(x.src==='meal')p-=4;if(x.pot)p-=10;const cv=cookedVeg(id);if(cv.length)p-=12;
  if(!why.length)why.push(`${Math.round(n.kcal)} kcal, right for this meal`);out.push({id,p,why})}
 out.sort((a,b)=>b.p-a.p);
 // Third place goes to something you haven't had before, or it would only ever repeat itself
 if(o.mix&&out.length>6){const eaten=new Set(S.log.map(l=>l.id)),i=out.findIndex((x,n)=>n>2&&n<24&&!eaten.has(x.id)&&!S.like.includes(x.id)&&(extra(x.id).src||S.log.length>8));if(i>2){const[x]=out.splice(i,1);x.why.unshift(extra(x.id).src?'New idea for you':'You haven\'t tried this yet');out.splice(2,0,x)}}return out}
function fill(from=0,to=7){for(let k=from;k<to;k++)for(const s of['d','l','s','e','b'].filter(z=>slots().includes(z))){const p=P(k);if(p[s]&&p[s]!=='TA'&&(!R[p[s]]||!allowed(p[s])&&!E(k)[s]))p[s]=null;if(!p[s]){const b=rank(s,k)[0];if(b)p[s]=b.id}}}
const nowSlot=()=>{const n=clock(),h=n.getHours()+n.getMinutes()/60,l=slots().filter(s=>!E(0)[s]),by={b:11,l:15.5,s:17.5,d:21.5,e:25};return l.find(s=>h<by[s])||l[l.length-1]||null};
/** What to buy for the next so many days, in packs. Food for a work day is made the night before, so the last day brings tomorrow's lunch too. */
function need(span=S.span){const w={},u={};for(let k=0;k<=span;k++)for(const s of slots()){if(k===span&&!(work(k)&&(s==='b'||s==='l'||s==='s')))continue;const id=P(k)[s];if(!id||id==='TA'||!R[id]||E(k)[s])continue;for(const[i,q]of ings(id)){w[i]=(w[i]||0)+q;(u[i]=u[i]||new Set).add(R[id][0])}}
 const l=Object.keys(w).filter(i=>w[i]>got(i)+.01).map(i=>{const packs=Math.max(1,Math.ceil((w[i]-got(i))/I[i][4]-.001));return{i,packs,cost:packs*priceOf(i),uses:[...u[i]]}});return l}
const useUp=(id,sign)=>{if(id!=='TA'&&R[id])for(const[i,q]of ings(id))if(S.have[i]){S.have[i].q=Math.max(0,+(S.have[i].q-q*sign).toFixed(2))}};
function stock(i,q,frozen){const h=S.have[i],d=frozen?60:I[i][10];S.have[i]={q:+((h?h.q:0)+q).toFixed(2),by:d<99?dk(d):null,frozen:!!frozen||I[i][2]==='freezer'}}

// --- Weight: is the plan working? ---
function trend(){const w=S.weights;if(w.length<3)return null;const last=w[w.length-1],l=w.filter(x=>gap(x.d,last.d)<=35);if(l.length<3||gap(l[0].d,last.d)<14)return null;const xs=l.map(x=>gap(l[0].d,x.d)),mx=sum(xs)/xs.length,my=sum(l.map(x=>x.kg))/l.length,sl=sum(xs.map((x,i)=>(x-mx)*(l[i].kg-my)))/sum(xs.map(x=>(x-mx)**2))*7,want=goal().want,off=want-sl;const by=Math.abs(off)<.12?0:clamp(Math.round(off*1100*.6/50)*50,-200,200);return{week:sl,want,by:clamp(S.adj+by,-400,600)-S.adj}}

// --- Reminders for the next week, worked out ahead so they come even if the app stays shut ---
function reminders(){const out=[],now=clock().getTime(),r=S.rem,at=(k,h,m)=>{const d=dt(k);d.setHours(h,m,0,0);return d.getTime()},add=(kind,t,title,text,tab)=>{const h=new Date(t).getHours();if(t>now+3e4&&h>=8&&h<23)out.push({id:kind+dk(0)+t,at:t,title,text,tab})},hm=s=>s.split(':').map(Number);const nm=id=>R[id][0];
 for(let k=0;k<7;k++){const p=P(k),e=E(k),w=work(k),sh=shift(k),d=p.d&&p.d!=='TA'&&R[p.d]&&!e.d?p.d:null,nl=k<6&&work(k+1)&&P(k+1).l,both=d&&nl&&nl!=='TA'&&R[nl]?[...ings(d),...ings(nl)]:d?ings(d):[],miss=new Set(both.filter(([i,q])=>got(i)<q).map(x=>x[0])).size,what=miss?`${miss} thing${miss>1?'s':''} to get for ${nm(d).toLowerCase()}${both.length>ings(d).length?' and tomorrow\'s lunch':''}.`:'';let dinner=at(k,...hm(r.dinnerAt)),late=false;if(sh){const[a,b]=[hm(sh[0]),hm(sh[1])],over=b[0]*60+b[1]<=a[0]*60+a[1],end=at(k+(over?1:0),...b);late=over||b[0]*60+b[1]>21*60;if(!late&&end+36e5>dinner&&at(k,...a)<dinner)dinner=end+R_(d)+45*6e4;
   if(r.shop&&miss){{const t=late?at(k,...a)-2.5*36e5:end>at(k,20,30)||end<at(k,10,0)?at(k,...a)-2.5*36e5:end;add('shop',t,late?'Shop before work today?':'Shop on the way home',what,'shop')}}}
  else if(r.shop&&miss)add('shop',dinner-R_(d)-2*36e5,'Shopping for tonight',what,'shop');
  if(r.cook&&d&&!late)add('cook',dinner-R[d][1]*6e4,`Start ${nm(d).toLowerCase()} now`,`Ready in about ${R[d][1]} minutes, for roughly £${Math.max(1,Math.round(nut(d).cost))} instead of £25.`,'today');
  if(r.lunch&&k<6&&work(k+1)){const l=P(k+1).l,b=P(k+1).b,x=[l,b].filter(z=>z&&z!=='TA'&&R[z]);if(x.length)add('lunch',at(k,21,0),'Get tomorrow ready',`${x.map(nm).join(', and ')}. About ${sum(x.map(z=>R[z][1]))} minutes.`,'plan')}
  if(r.weigh&&dt(k).getDay()===1)add('weigh',at(k,9,30),'Quick weigh-in?','Once a week is enough. It keeps your daily goal right.','you')}
 if(r.useby)for(const i in S.have){const l=daysLeft(i);if(got(i)>0&&l>=0&&l<7&&!S.have[i].frozen)add('useby',at(l,12,0),`Use your ${I[i][0].toLowerCase()} today`,'Its last day is about now. Cook it or freeze it.','today')}
 if(r.topup){const n=dayN(0,1).kcal,g=goal().kcal-n;if(!n)add('topup',at(0,21,15),'What did you eat today?','Tick it off and the plan stays right.','today');else if(g>300)add('topup',at(0,21,15),`About ${Math.round(g/50)*50} kcal to go today`,'A shake or a peanut butter sandwich helps.','today')}
 return out.sort((a,b)=>a.at-b.at).slice(0,40)}
const R_=d=>d?R[d][1]*6e4:0;
/** Drops what's too old to matter. */
function tidy(){for(const k of['plan','eat','extra','days'])for(const d in S[k])if(gap(d,dk(0))>21)delete S[k][d];S.log=S.log.slice(-400);S.weights=S.weights.slice(-200);S.spends=S.spends.slice(-300);S.tried=S.tried.slice(-900);for(const d in S.seen)if(S.seen[d]!==dk(0))delete S.seen[d];for(const i in S.have)if(!I[i]||!S.have[i].q)delete S.have[i]}
/** Reads a saved state, filling in anything newer versions added. */
function open(j){const f=fresh();if(j&&j.v===2){S={...f,...j,body:{...f.body,...j.body},rem:{...f.rem,...j.rem},learn:{...f.learn,...j.learn}}}else S=f;load();tidy();return S}
/** Which shop item a line on a receipt is. */
const RECEIPT=[[/drumstick/i,'drum'],[/chick.*(thigh)/i,'thigh'],[/chick.*(wing)/i,'wings'],[/chick.*(brst|breast|fillet|mini)/i,'chk'],[/(beef|steak).*(mince|ground)|mince.*beef/i,'mince'],[/sirloin|rump|ribeye|rib eye/i,'steak'],[/bacon|rasher/i,'bacon'],[/pork.*(loin|steak|chop)/i,'pork'],[/pork belly|belly slice/i,'belly'],[/egg(?!.*noodle)/i,'egg'],[/tortilla chip|dorito/i,'torts'],[/tortilla|wrap/i,'wrap'],[/oven chip|chips|fries/i,'chips'],[/(micro|pouch|uncle|ben'?s|tilda).*rice|rice.*(pouch|micro)/i,'rice']];
const receiptItem=n=>{const r=RECEIPT.find(([x])=>x.test(n));if(r)return r[1];const l=n.toLowerCase(),d=Object.keys(I).filter(i=>i[0]!=='_').find(i=>l.includes(I[i][0].toLowerCase()));if(d)return d;const f=foodOf(n);return f?Object.keys(I).find(i=>i[0]!=='_'&&foodI(i)===f&&!/sauce|season|soup|crisps/i.test(n))||null:null};
return{sum,clamp,dk,dt,ymd,gap,SLOT,ORDER,TASTE,EX,fresh,open,load,get S(){return S},set S(x){S=x},set clock(f){clock=f},now:()=>clock(),foodOf,foodI,grams,dish,meal,invented,ings,nut,foods,extra,priceOf,got,daysLeft,rated,near,uses,guesses,cookedVeg,allowed,taste,learn,goal,slots,share,target,P,E,shift,work,dayN,rank,fill,nowSlot,need,useUp,stock,trend,reminders,receiptItem,tidy}})();
if(typeof module!=='undefined')module.exports=C;
