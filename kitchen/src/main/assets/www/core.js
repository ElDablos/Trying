// The thinking, with no screens in it, so it can be tested on its own (src/test/js/core.test.js).
if(typeof module!=='undefined')Object.assign(globalThis,require('./data.js'));
const C=(()=>{
const sum=a=>a.reduce((x,y)=>x+y,0),pad=n=>String(n).padStart(2,'0'),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
let clock=()=>new Date();
const dt=(k=0)=>{const d=clock();d.setHours(12,0,0,0);d.setDate(d.getDate()+k);return d},ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,dk=k=>ymd(dt(k)),gap=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const SLOT={b:'Morning, on the go',l:'Lunch',s:'Snack',d:'Dinner',e:'Evening top-up'},ORDER=['b','l','s','d','e'];
const TASTE={quick:'Quick',bacon:'Bacon',takeaway:'Like a takeaway',crispy:'Crispy',spicy:'Spicy',rice:'Rice',potato:'Potatoes',pasta:'Pasta',protein:'High protein',sweet:'Sweet'};
const fresh=()=>({v:2,setup:false,tab:'today',sex:'x',body:{kg:75,cm:175,age:25,goal:80,act:1.55,pace:.3},adj:0,skip:true,shake:false,week:[1,1,1,1,1,0,0],days:{},plan:{},eat:{},extra:{},log:[],taste:{mushroom:-1,fish:-1,salmon:-1,tuna:-1,anchovy:-1,avocado:-1,raisin:-1,cookedfruit:-1},
 learn:{f:{},g:{}},like:[],no:[],have:{},got:{},price:{},weights:[],spends:[],tried:[],online:{},made:{},onlineAt:'',seen:{},crave:'',limit:40,span:1,sort:'best',from:'all',photo:{},link:{},rem:{lunch:true,shop:true,cook:true,useby:true,topup:true,weigh:true,dinnerAt:'19:00'},own:[],ate:{},foods:{},done:{},about:{}});
let S=fresh();

// --- What food is this? ---
const W=[];for(const id in T)for(const w of T[id].w)W.push([w,id]);W.sort((a,b)=>b[0].length-a[0].length);
const RX=W.map(([w,id])=>[new RegExp('(^|[^a-zà-ÿ])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(e?s)?(?![a-zà-ÿ])','i'),id]);
const foodOf=name=>{const m=RX.find(([r])=>r.test(name));return m?m[1]:null},memo={};
const foodI=i=>i in memo?memo[i]:memo[i]=i==='jsalt'||i==='jpepper'?null:(i[0]==='_'?i.slice(1).split('~')[0]:foodOf(I[i][0]));
const plainWords=/^(water|boiling water|cold water|warm water|hot water|salt|sea salt|pepper|black pepper|salt and pepper|ice|to taste|ground black pepper|white pepper)$/i;

// --- Dishes: built in, from the internet and invented ones look the same from here on ---
// --- Spices and seasonings: shop items like the rest, kept apart because every jar lasts for weeks ---
// id: name, grams in a jar, price, kcal per 100 g, how a recipe or a receipt might say it (the first that fits wins)
const JARS={
 jgarlic:['Garlic powder',50,1,331,/garlic (powder|granules|salt)|(powdered|granulated|dried) garlic/i],
 jonion:['Onion powder',50,1,341,/onion (powder|granules|salt)/i],
 jflakes:['Chilli flakes',35,1,282,/(chill?i|chile|red pepper|pepper) flakes|crushed (red )?(chill?i|pepper)/i],
 jchilli:['Chilli powder',45,1,282,/(chill?i|chile) powder|cayenne|ground chill?i/i],
 jsmoke:['Smoked paprika',45,1,282,/smoked (sweet )?paprika/i],
 jpaprika:['Paprika',45,1,282,/paprika/i],
 jgcor:['Ground coriander',40,1,298,/(ground|powdered) coriander|coriander (powder|seeds?)/i],
 jcumin:['Ground cumin',45,1,375,/cumin/i],
 jturm:['Turmeric',45,1,312,/turmeric/i],
 jgaram:['Garam masala',45,1,379,/garam masala/i],
 jcurry:['Curry powder',80,1.2,325,/curry powder|(madras|korma|tikka|tandoori)( masala)? powder/i],
 jfive:['Chinese five spice',45,1,350,/five[- ]spice/i],
 jcajun:['Cajun seasoning',45,1,250,/cajun|creole/i],
 jginger:['Ground ginger',40,1,335,/(ground|powdered|dried) ginger|ginger powder/i],
 jcinn:['Ground cinnamon',40,1,247,/cinnamon/i],
 jnut:['Ground nutmeg',40,1.2,525,/nutmeg/i],
 jall:['Allspice',40,1.2,263,/allspice/i],
 jclove:['Cloves',30,1.2,274,/^(ground |whole )?cloves?$/i],
 jcard:['Cardamom',30,1.7,311,/cardamom/i],
 joreg:['Dried oregano',12,1,265,/oregano/i],
 jthyme:['Dried thyme',15,1,276,/(dried|ground) thyme/i],
 jrose:['Dried rosemary',20,1,331,/dried rosemary/i],
 jbasil:['Dried basil',15,1,233,/dried basil/i],
 jpars:['Dried parsley',10,1,292,/dried parsley/i],
 jbay:['Bay leaves',4,1,313,/bay lea(f|ves)/i],
 jherbs:['Mixed herbs',15,1,265,/(mixed|italian|dried) (herbs?|seasoning)|herbes de provence/i],
 jpepper:['Black pepper',50,1.4,0,/^(freshly |fresh |coarsely |coarse )*(ground |cracked |crushed )*(black |white )?pepper(corns)?( to taste)?$|(ground|black|white) pepper(?!s)|peppercorns/i],
 jsalt:['Salt',750,.7,0,/^((sea|table|cooking|kosher|rock|flaky|coarse|fine) )*salt( to taste)?$|(sea|table|cooking|kosher|rock) salt|salt flakes/i]};
for(const j in JARS){const[n,g,p,k]=JARS[j];I[j]=[n,'Spices','cupboard','g',g,p,k,k?10:0,k?55:0,k?10:0,99]}
const isJar=i=>i in JARS,jarOf=n=>/^salt (and|&) (freshly ground )?(black )?pepper$/i.test(n)?null:Object.keys(JARS).find(j=>JARS[j][4].test(n))||null;
/** What our own dishes' steps say to season with, so it's on their lists too. A portion's worth, in grams. */
const SEASONED={};for(const id in R){const t=R[id][6].map(s=>s[0]+'. '+s[1]).join(' '),l=[];if(/garlic powder/i.test(t))l.push(['jgarlic',1]);if(/paprika/i.test(t))l.push(['jpaprika',1]);if(/\bsalt\b|\bseason (it|the|them)\b/i.test(t))l.push(['jsalt',/kettle water and salt/i.test(t)?4:1]);if(/\band pepper\b|salt, pepper|(dry|pat it dry) and season\b/i.test(t))l.push(['jpepper',.5]);SEASONED[id]=l}
const cache={};
const ings=id=>{const r=R[id];if(Array.isArray(r[5]))return r[5];return cache[id]=cache[id]||r[5].split(' ').map(x=>{const m=x.match(/^([a-z]+)([\d.]+)$/);return[m[1],+m[2]]}).concat(SEASONED[id]||[])};
const priceOf=i=>S.price[i]||I[i][5];
const nut=id=>{if(id==='OWN')return{kcal:0,p:0,c:0,f:0,cost:0};if(id==='TA')return{kcal:1100,p:45,c:120,f:48,cost:25};const t={kcal:0,p:0,c:0,f:0,cost:0};for(const[i,q]of ings(id)){const g=I[i],u=g[3]?q/100:q;t.kcal+=g[6]*u;t.p+=g[7]*u;t.c+=g[8]*u;t.f+=g[9]*u;t.cost+=q/g[4]*priceOf(i)}return t};
/** What a dish is made of, for your taste. In our own dishes the seasoning is a pinch you can leave out, so it doesn't count. */
const foods=id=>[...new Set(ings(id).filter(x=>!SEASONED[id]||!isJar(x[0])).map(x=>foodI(x[0])).filter(Boolean))];
const extra=id=>R[id][8]||{};
const got=i=>S.have[i]?S.have[i].q:0,daysLeft=i=>S.have[i]&&S.have[i].by?gap(dk(0),S.have[i].by):99;
const BG={Meat:1.1,Seafood:1.4,'Dairy and eggs':.8,Vegetables:.3,Fruit:.4,Filling:.25,Nuts:1.2,Flavours:.6},SEC={Meat:['Meat','fridge',3,300],Seafood:['Meat','fridge',2,250],'Dairy and eggs':['Fridge','fridge',7,200],Vegetables:['Fresh','fridge',5,200],Fruit:['Fresh','fridge',5,200],Filling:['Cupboard','cupboard',30,400],Nuts:['Cupboard','cupboard',99,150],Flavours:['Cupboard','cupboard',99,100]};
// Which shop item an internet ingredient is, so stock and shopping join up
const SAME={bacon:['bacon',30],egg:['egg',55],cheddar:['cheese'],mozz:['mozz'],milk:['milk'],yog:['yog'],butter:['butter'],cucumber:['cuc',300],lettuce:['lett',100],potato:['pot'],pasta:['pasta'],noodle:['nood'],oil:['oil'],soy:['soy'],mayo:['mayo'],pb:['pb'],honey:['honey'],oats:['oats'],flour:['flour'],creamch:['crcheese'],chorizo:['chor'],bbq:['bbq']};
function shopItem(name,food,grams){const n=name.toLowerCase(),j=jarOf(n);if(j)return[j,grams];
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
function dish(o){const known=[],jars={};let all=0,skipped=0;for(const[name,measure]of o.items){const nm=String(name||'').trim();if(!nm)continue;if(/^salt|pepper$|^pepper| salt$|peppercorns/i.test(nm)){const a=/salt/i.test(nm)&&!/unsalted|salted/i.test(nm),b=jarOf(nm)==='jpepper'||/salt (and|&).*pepper/i.test(nm);if(a)jars.jsalt=1;if(b)jars.jpepper=.5;if(a||b)continue}if(plainWords.test(nm))continue;all++;const f=foodOf(nm),jar=jarOf(nm),g0=f?(typeof measure==='number'?measure:grams(measure,f)):null,g=f&&jar?Math.min(g0??2,40):g0;if(!f||g==null){skipped++;continue}const dry=/cooked|leftover|boiled/i.test(nm)&&['rice','pasta','noodle'].includes(f);known.push([dry?nm.replace(/(pre-?)?cooked|leftovers?|boiled/ig,'').trim().replace(/^./,c=>c.toUpperCase()):nm,f,dry?g*.38:g])}
 if(all<3||skipped/all>.3)return null;let kcal=0;for(const[,f,g]of known)kcal+=T[f].m[0]*g/100;
 // Oil for deep frying isn't eaten
 for(const k of known)if(k[1]==='oil'&&k[2]>60*Math.max(1,kcal/3000)){kcal-=T.oil.m[0]*(k[2]-40)/100;k[2]=40}
 const serves=o.serves||clamp(Math.round(kcal/750),1,10);if(kcal/serves<250||kcal/serves>1700)return null;
 const merged={};for(const[n,f,g]of known){const[i,q]=shopItem(n,f,g/serves);merged[i]=(merged[i]||0)+q}
 for(const j in jars)merged[j]=jars[j];const list=Object.entries(merged).map(([i,q])=>[i,isJar(i)?clamp(Math.round(q*2)/2,.5,8):I[i][3]?Math.max(1,Math.round(q)):Math.max(.25,Math.round(q*4)/4)]),txt=o.steps.map(s=>s.join(' ')).join(' '),fs=new Set(known.map(k=>k[1])),name=o.name;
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
function load(){for(const i in S.foods)if(Array.isArray(S.foods[i])&&S.foods[i].length===11){I[i]=S.foods[i];delete memo[i]}else delete S.foods[i];for(const id in R)if(extra(id).src)delete R[id];for(const k of['online','made'])for(const id in S[k]){const d=k==='online'?meal(S[k][id]):invented(S[k][id]);if(d&&k==='made'&&/^https:\/\/www\.themealdb\.com\/images\//.test(S[k][id].pic||''))d[8].img=S[k][id].pic;if(d)R[id]=d;else delete S[k][id]}}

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
function dayN(k,eaten){const t={kcal:0,p:0,c:0,f:0,cost:0};for(const s of slots()){const id=P(k)[s];if(id&&(id==='TA'||R[id])&&(!eaten||E(k)[s])){const n=nut(id);for(const x in t)t[x]+=n[x]}}for(const e of S.extra[dk(k)]||[]){t.kcal+=EX[e][1];t.p+=EX[e][2];t.cost+=EX[e][3]}for(const e of S.ate[dk(k)]||[]){t.kcal+=e.kcal;t.p+=e.p;t.c+=e.c;t.f+=e.f}return t}

// --- Suggestions ---
function rank(s,k,o={}){const today=dk(k),close={},open={},buying={};for(let d=k-6;d<=k+6;d++){const p=S.plan[dk(d)];if(p)for(const z in p)if(p[z]&&!(d===k&&z===s))close[p[z]]=Math.max(close[p[z]]||0,Math.abs(d-k)<2?2:1)}
 for(const d of[k-2,k-1,k,k+1])for(const z in S.plan[dk(d)]||{}){const id=S.plan[dk(d)][z];if(id&&R[id]&&!(d===k&&z===s))for(const[i,q]of ings(id)){buying[i]=1;if(I[i][10]<8&&q%I[i][4]&&(d<k||d===k))open[i]=1}}
 const left=s==='l'&&k>0&&S.plan[dk(k-1)]&&S.plan[dk(k-1)].d,lo=left&&left!=='TA'&&R[left]&&(R[left][7]||'').includes('k')?left:null;
 const tg=aim(s,k),w=work(k),out=[];for(const id in R){const r=R[id],x=extra(id),fl=r[7]||'';if(!r[3].includes(s)||!allowed(id)||o.limit&&r[1]>o.limit||o.crave&&!r[4].split(' ').includes(o.crave))continue;const pack=s==='l'&&w;if(pack&&!fl.includes('t')&&id!==lo)continue;if(o.food&&!foods(id).includes(o.food))continue;
  const list=ings(id).filter(x=>!isJar(x[0])),n=nut(id),why=[];let p=40-Math.min(1.4,Math.abs(n.kcal-tg)/tg)*42;const have=list.filter(([i,q])=>got(i)>=q).length,soon=list.find(([i])=>got(i)>0&&daysLeft(i)<=2),use=list.find(([i])=>open[i]);p+=have/list.length*18;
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
function fill(from=0,to=7){for(let k=from;k<to;k++)for(const s of['d','l','s','e','b'].filter(z=>slots().includes(z))){const p=P(k);if(p[s]&&p[s]!=='TA'&&p[s]!=='OWN'&&(!R[p[s]]||!allowed(p[s])&&!E(k)[s]))p[s]=null;if(!p[s]){const b=rank(s,k)[0];if(b)p[s]=b.id}}}
const nowSlot=()=>{const n=clock(),h=n.getHours()+n.getMinutes()/60,l=slots().filter(s=>!E(0)[s]),by={b:11,l:15.5,s:17.5,d:21.5,e:25};return l.find(s=>h<by[s])||l[l.length-1]||null};
/** What to buy for the next so many days, in packs. Food for a work day is made the night before, so the last day brings tomorrow's lunch too. */
function need(span=S.span){const w={},u={};for(let k=0;k<=span;k++)for(const s of slots()){if(k===span&&!(work(k)&&(s==='b'||s==='l'||s==='s')))continue;const id=P(k)[s];if(!id||id==='TA'||!R[id]||E(k)[s])continue;for(const[i,q]of ings(id)){if(isJar(i)&&rated(foodI(i))===-1)continue;w[i]=(w[i]||0)+q;(u[i]=u[i]||new Set).add(R[id][0])}}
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
function tidy(){for(const k of['plan','eat','extra','days','ate'])for(const d in S[k])if(gap(d,dk(0))>21)delete S[k][d];S.log=S.log.slice(-400);S.weights=S.weights.slice(-200);S.spends=S.spends.slice(-300);S.tried=S.tried.slice(-900);for(const d in S.seen)if(S.seen[d]!==dk(0))delete S.seen[d];for(const i in S.have)if(!I[i]||!S.have[i].q)delete S.have[i];for(const i in S.about)if(!R[i])delete S.about[i];const old=Object.keys(S.foods).filter(i=>!S.have[i]);for(const i of old.slice(0,Math.max(0,old.length-150)))delete S.foods[i]}
/** Reads a saved state, filling in anything newer versions added. */
function open(j){const f=fresh();if(j&&j.v===2){S={...f,...j,body:{...f.body,...j.body},rem:{...f.rem,...j.rem},learn:{...f.learn,...j.learn}}}else S=f;for(const i in S.have)if(/^_(spice|curry|herbs|garlic|chilli|ginger)~/.test(i)){const j=jarOf(i.split('~')[1].replace(/-/g,' '));if(j){if(!S.have[j])S.have[j]=S.have[i];delete S.have[i]}}load();tidy();return S}
/** Which shop item a line on a receipt is. */
const RECEIPT=[[/drumstick/i,'drum'],[/chick.*(thigh)/i,'thigh'],[/chick.*(wing)/i,'wings'],[/chick.*(brst|breast|fillet|mini)/i,'chk'],[/(beef|steak).*(mince|ground)|mince.*beef/i,'mince'],[/sirloin|rump|ribeye|rib eye/i,'steak'],[/bacon|rasher/i,'bacon'],[/pork.*(loin|steak|chop)/i,'pork'],[/pork belly|belly slice/i,'belly'],[/egg(?!.*noodle)/i,'egg'],[/tortilla chip|dorito/i,'torts'],[/tortilla|wrap/i,'wrap'],[/oven chip|chips|fries/i,'chips'],[/(micro|pouch|uncle|ben'?s|tilda).*rice|rice.*(pouch|micro)/i,'rice']];
const receiptItem=n=>{const j=/crisp|sauce|chicken|chips|butter|bread|peanut|nuts/i.test(n)?null:jarOf(n.trim());if(j)return j;const r=RECEIPT.find(([x])=>x.test(n));if(r)return r[1];const l=n.toLowerCase(),d=Object.keys(I).filter(i=>i[0]!=='_'&&!isJar(i)).find(i=>l.includes(I[i][0].toLowerCase()));if(d)return d;const f=foodOf(n);return f?Object.keys(I).find(i=>i[0]!=='_'&&!isJar(i)&&foodI(i)===f&&!/sauce|season|soup|crisps/i.test(n))||null:null};
// --- The diary: what you really ate, what a receipt brought home, and what Jarvis sent (see Door.kt) ---
// OWN in a day's plan means "had something of my own": what it was is in S.ate.
const num=(v,a,b)=>{v=+v;return Number.isFinite(v)?clamp(v,a,b):0},txt=(s,n=60)=>String(s??'').replace(/\s+/g,' ').trim().slice(0,n),plain=s=>txt(s,80).toLowerCase().replace(/[^a-z0-9à-žà-ÿ ]/g,' ').replace(/\s+/g,' ').trim();
const mealOf=m=>({breakfast:'b',morning:'b',lunch:'l',snack:'s',dinner:'d',tea:'d',supper:'e',evening:'e'})[String(m||'').toLowerCase()]||(ORDER.includes(m)?m:null);
const hourMeal=()=>{const h=clock().getHours();return h<4?'e':h<11?'b':h<15?'l':h<17?'s':h<22?'d':'e'};
/** One thing eaten, with sums that can't be nonsense: no food holds more than 900 kcal in 100 g. */
function bite(x){const n=txt(x.name);if(!n)return null;const g=num(x.grams,0,3000),pc=num(x.pieces,0,60);let p=num(x.protein,0,400),c=num(x.carbs,0,900),f=num(x.fat,0,400),k=num(x.kcal,0,6000);
 if(g&&p+c+f>g*1.05){const z=g/(p+c+f);p*=z;c*=z;f*=z}const m=p*4+c*4+f*9;
 // Alcohol has calories that aren't in the three, so only numbers that are far out give way to them
 if(m>30&&(!k||k<m*.6||k>m*1.7&&!/beer|wine|vodka|gin|rum|whisk|cider|cocktail|spirit|liqueur|lager|ale\b/i.test(n)))k=m;if(g&&k>g*9)k=g*9;
 return{n:n[0].toUpperCase()+n.slice(1),g:Math.round(g),pc,kcal:Math.round(k),p:+p.toFixed(1),c:+c.toFixed(1),f:+f.toFixed(1)}}
const ateOn=d=>S.ate[d]=S.ate[d]||[],dayOk=d=>/^\d{4}-\d\d-\d\d$/.test(d||'')&&gap(d,dk(0))>=0&&gap(d,dk(0))<=20,offset=d=>-gap(d,dk(0));
/** What at home this most likely came from. */
function fromHome(n){const l=plain(n),own=Object.keys(S.have).filter(i=>I[i]&&got(i)>0),hit=own.find(i=>plain(I[i][0])===l)||own.find(i=>i[0]==='x'&&(l.includes(plain(I[i][0]))||plain(I[i][0]).includes(l)&&l.length>3));if(hit)return hit;const i=receiptItem(n);return i&&got(i)>0?i:null}
function takeHome(i,g,pc){const u=I[i][3],want=u?g:pc||(I[i][6]&&g?Math.max(.25,Math.round(g/(T[foodI(i)]?T[foodI(i)].e:50)*4)/4):1),q=Math.min(got(i),want);if(q>0)S.have[i].q=+(S.have[i].q-q).toFixed(2);return q}
const giveBack=(i,q)=>{if(!I[i]||!q)return;if(S.have[i])S.have[i].q=+(S.have[i].q+q).toFixed(2);else stock(i,q)};
function tickOff(d,s,on){const k=offset(d),id=P(k)[s];E(k)[s]=on;if(on){S.log.push({d,s,id,k:Math.round(nut(id).kcal)});learn(id,1);if(k===0)useUp(id,1)}else{const i=S.log.findLastIndex(l=>l.d===d&&l.s===s&&l.id===id);if(i>=0)S.log.splice(i,1);learn(id,-1);if(k===0)useUp(id,-1)}}
const real=id=>id&&id!=='OWN'&&(id==='TA'||R[id]);
const DO={
 food(ev){const d=ev.date||dk(0);if(!dayOk(d))return{error:'That day is out of reach: only today and the last 20 days.'};const k=offset(d),u={t:'food',d,ids:[],ticks:[],slots:[]},done=[],used=[];
  const tick=s=>{const id=P(k)[s];if(id&&R[id]&&!E(k)[s]){tickOff(d,s,true);u.ticks.push(s);done.push(R[id][0]);return true}return false};
  for(const m of ev.planned||[]){const s=mealOf(m);if(s)tick(s)}
  const m=mealOf(ev.meal)||(k===0?hourMeal():'d');let kcal=0,n=0;
  (Array.isArray(ev.items)?ev.items:[]).slice(0,25).forEach((x,i)=>{const b=bite(x);if(!b)return;
   // Said by name, and it's the dish on the plan: tick that, its numbers are better
   const s=ORDER.find(z=>P(k)[z]&&R[P(k)[z]]&&!E(k)[z]&&plain(R[P(k)[z]][0])===plain(b.n));if(s&&tick(s))return;if(done.some(z=>plain(z)===plain(b.n)))return;
   const e={id:ev.id+'.'+i,m,at:ev.at||clock().getTime(),...b};if(k>-2){const h=fromHome(b.n);if(h){const q=takeHome(h,b.g,b.pc);if(q){e.h=[h,q];used.push(I[h][0])}}}
   ateOn(d).push(e);u.ids.push(e.id);kcal+=e.kcal;n++;const f=foodOf(b.n);if(f&&T[f].g!=='Flavours')learnFood(f,.3)});
  if(!n&&!done.length)return{error:'There was nothing in that to log.'};
  // A proper lunch of your own takes the place of the planned one
  if(n&&slots().includes(m)&&!E(k)[m]&&!u.ticks.includes(m)&&kcal>=target(m)*(m==='l'||m==='d'?.35:.6)){u.slots.push([m,P(k)[m]||null]);P(k)[m]='OWN';E(k)[m]=true}
  return{out:{ok:true,kcal,items:ateOn(d).filter(e=>u.ids.includes(e.id)).map(e=>({name:e.n,grams:e.g,kcal:e.kcal,protein:e.p})),ticked:done,used,meal:SLOT[m]},undo:u}},
 receipt(ev){const u={t:'receipt',have:[],own:[],spend:null,got:[]},names=[],ago=ev.date&&dayOk(ev.date)?gap(ev.date,dk(0)):0;
  for(const x of(Array.isArray(ev.items)?ev.items:[]).slice(0,80)){if(x.food===false)continue;const n=txt(x.name,40);if(!n)continue;const cnt=num(x.count,1,60)||1,g=num(x.grams,0,30000),pc=num(x.pieces,0,200),paid=num(x.gbp,0,500);
   let i=x.same&&Object.hasOwn(I,x.same)&&x.same[0]!=='_'?x.same:null;if(!i&&x.same===undefined)i=receiptItem(n);let q;
   if(i){q=I[i][3]?g||cnt*I[i][4]:pc||cnt*I[i][4];if(ev.gbpShop&&paid>0){const one=paid/(q/I[i][4]),was=priceOf(i);if(one>was*.4&&one<was*2.5)S.price[i]=+one.toFixed(2)}}
   else{const sl=plain(n).normalize('NFD').replace(/[^a-z0-9]/g,'').slice(0,24);if(!sl)continue;i='x'+sl;const w=['fridge','freezer','cupboard'].includes(x.where)?x.where:'cupboard',v=Array.isArray(x.per100)?x.per100:[];q=g||cnt*300;
    I[i]=S.foods[i]=[n[0].toUpperCase()+n.slice(1),w==='fridge'?'Fridge':w==='freezer'?'Frozen':'Cupboard',w,x.drink?'ml':'g',Math.max(1,Math.round(q/cnt)),+(paid/cnt||1).toFixed(2),num(v[0],0,900),num(v[1],0,100),num(v[2],0,100),num(v[3],0,100),num(x.days,1,99)||(w==='fridge'?6:60)];delete memo[i]}
   const was=S.have[i]?{...S.have[i]}:null;stock(i,q);if(ago&&S.have[i].by&&!S.have[i].frozen)S.have[i].by=dk((I[i][10]||5)-ago);u.have.push([i,q,was]);names.push(I[i][0]);if(S.got[i]){u.got.push(i);delete S.got[i]}
   const o=S.own.findIndex(o=>{const a=plain(o.t),b=plain(n);return a.length>2&&(b.includes(a)||a.includes(b))});if(o>=0)u.own.push(...S.own.splice(o,1))}
  const pay=num(ev.spent,0,2000);if(pay>0){S.spends.push({id:ev.id,d:ago?ev.date:dk(0),a:+pay.toFixed(2),k:ev.out?'t':'h'});u.spend=ev.id}
  if(!names.length&&!pay)return{error:'There was nothing for the kitchen on it.'};return{out:{ok:true,stocked:names},undo:u}},
 weight(ev){const d=ev.date||dk(0),kg=num(ev.kg,0,400);if(!dayOk(d))return{error:'That day is out of reach.'};if(kg<35||kg>250)return{error:'That weight doesn\'t look right.'};const u={t:'weight',list:S.weights.map(w=>({...w})),kg:S.body.kg};S.weights=S.weights.filter(w=>w.d!==d).concat({d,kg:+kg.toFixed(1)}).sort((a,b)=>a.d<b.d?-1:1);S.body.kg=S.weights[S.weights.length-1].kg;const t=trend();return{out:{ok:true,kg:+kg.toFixed(1),aWeek:t?+t.week.toFixed(2):null,wanted:t?+t.want.toFixed(2):null},undo:u}},
 /** Corrects something already logged: gone, or a different amount. */
 fix(ev){const d=ev.date||dk(0);if(!dayOk(d))return{error:'That day is out of reach.'};const k=offset(d),l=ateOn(d),w=plain(ev.which),u={t:'fix',d,ate:JSON.stringify(l),have:[],slot:[]},all=ev.which==='all'&&ev.remove,words=w.split(' ').filter(z=>z.length>2);
  const lately=l.reduce((a,e)=>!a||e.at>=a.at?e:a,null),of=e=>e.id.slice(0,e.id.lastIndexOf('.'));const hit=all?[...l]:ev.which==='last'?l.filter(e=>of(e)===of(lately)):ev.entry?l.filter(e=>e.id===ev.entry):(()=>{const e=l.findLast(e=>plain(e.n)===w)||l.findLast(e=>w&&(plain(e.n).includes(w)||w.includes(plain(e.n))))||l.findLast(e=>words.some(z=>plain(e.n).includes(z)));return e?[e]:[]})();
  if(!hit.length){const s=ORDER.find(z=>E(k)[z]&&R[P(k)[z]]&&(plain(R[P(k)[z]][0]).includes(w)||words.some(y=>plain(R[P(k)[z]][0]).includes(y))));if(s&&ev.remove){tickOff(d,s,false);u.tick=s;return{out:{ok:true,removed:[R[P(k)[s]][0]]},undo:u}}return{error:`I can't see ${txt(ev.which)||'that'} in the diary for that day.`}}
  const names=hit.map(e=>e.n),had=z=>sum(hit.map(e=>e[z])),x=ev.remove?1:num(ev.times,0,20)||(num(ev.grams,0,3000)&&had('g')?num(ev.grams,0,3000)/had('g'):0)||(num(ev.kcal,0,6000)&&had('kcal')?num(ev.kcal,0,6000)/had('kcal'):0);if(!x)return{error:'I need the new amount.'};for(const e of hit){if(ev.remove){l.splice(l.indexOf(e),1);if(e.h){giveBack(...e.h);u.have.push([e.h[0],e.h[1]])}continue}
   if(!ev.kcal||ev.times||ev.grams)e.g=Math.round(e.g*x);if(e.pc&&(ev.times||ev.grams))e.pc=+(e.pc*x).toFixed(2);for(const z of['p','c','f'])e[z]=+(e[z]*x).toFixed(1);e.kcal=Math.round(e.kcal*x);
   if(e.h&&!ev.kcal){const more=+(e.h[1]*x-e.h[1]).toFixed(2),q=more>0?Math.min(got(e.h[0]),more):more;if(q>0)S.have[e.h[0]].q=+(S.have[e.h[0]].q-q).toFixed(2);else giveBack(e.h[0],-q);e.h=[e.h[0],+(e.h[1]+q).toFixed(2)];u.have.push([e.h[0],-q])}}
  // Nothing of your own left in that meal: the plan is open again
  for(const s of ORDER)if(P(k)[s]==='OWN'&&!l.some(e=>e.m===s)){u.slot.push(s);P(k)[s]=null;E(k)[s]=false}if(k===0&&u.slot.length)fill(0,1);
  return{out:{ok:true,[ev.remove?'removed':'changed']:names,kcal:ev.remove?undefined:had('kcal')},undo:u}},
 undo(ev){const x=S.done[ev.of],u=x&&x.u;if(!u)return{error:'That can\'t be undone any more.'};x.u=null;
  if(u.t==='food'){const k=offset(u.d);for(const e of ateOn(u.d).filter(e=>u.ids.includes(e.id)))if(e.h)giveBack(...e.h);S.ate[u.d]=ateOn(u.d).filter(e=>!u.ids.includes(e.id));for(const s of u.ticks)if(E(k)[s]&&R[P(k)[s]])tickOff(u.d,s,false);for(const[s,id]of u.slots)if(P(k)[s]==='OWN'){P(k)[s]=id;E(k)[s]=false}}
  else if(u.t==='receipt'){for(const[i,q,was]of u.have)if(S.have[i]){const left=+(S.have[i].q-q).toFixed(2);if(left>0)S.have[i]={...(was||S.have[i]),q:left};else delete S.have[i]}if(u.spend)S.spends=S.spends.filter(z=>z.id!==u.spend);S.own.push(...u.own);for(const i of u.got)S.got[i]=true}
  else if(u.t==='weight'){S.weights=u.list;S.body.kg=u.kg}
  else if(u.t==='fix'){const k=offset(u.d);S.ate[u.d]=JSON.parse(u.ate);for(const[i,q]of u.have){if(q>0&&S.have[i])S.have[i].q=Math.max(0,+(S.have[i].q-q).toFixed(2));else if(q<0)giveBack(i,-q)}for(const s of u.slot){P(k)[s]='OWN';E(k)[s]=true}if(u.tick)tickOff(u.d,u.tick,true)}
  return{out:{ok:true}}}};
const learnFood=(f,by)=>S.learn.f[f]=clamp((S.learn.f[f]||0)+by,-8,8);
/** Takes in what was sent, each thing once however often it comes. Gives back what happened to each. */
function receive(list){const res={};for(const ev of Array.isArray(list)?list:[]){if(!ev||typeof ev.id!=='string'||!Object.hasOwn(DO,ev.type))continue;if(S.done[ev.id]){res[ev.id]=S.done[ev.id].r;continue}let r;try{r=DO[ev.type](ev)}catch(e){r={error:'The kitchen couldn\'t take that in.'}}const out=r.out||{error:r.error};S.done[ev.id]={at:clock().getTime(),r:out,u:r.undo||null};res[ev.id]=out}
 const ids=Object.keys(S.done).sort((a,b)=>S.done[b].at-S.done[a].at);for(const i of ids.slice(80))delete S.done[i];return res}
/** Today's aim for a meal, once what you've already had is counted. */
function aim(s,k=0){const t=target(s);if(k!==0)return t;const open=slots().filter(z=>!E(0)[z]),sm=sum(open.map(target));return sm?t*clamp((goal().kcal-dayN(0,1).kcal)/sm,.6,1.4):t}
const r1=n=>Math.round(n);
/** Where things stand, for Jarvis. */
function report(){if(!S.setup){const e=dayN(0,1);return{date:dk(0),setup:false,eaten:{kcal:r1(e.kcal),protein:r1(e.p)},ate:day(0)}}const g=goal(),e=dayN(0,1),s=nowSlot(),open=slots().filter(z=>!E(0)[z]),t=trend(),w=S.weights[S.weights.length-1];
 return{date:dk(0),setup:true,goal:{kcal:g.kcal,protein:g.p,carbs:g.c,fat:g.f},eaten:{kcal:r1(e.kcal),protein:r1(e.p),carbs:r1(e.c),fat:r1(e.f)},left:Math.max(0,r1(g.kcal-e.kcal)),proteinLeft:Math.max(0,r1(g.p-e.p)),ate:day(0),planned:open.filter(z=>R[P(0)[z]]).map(z=>({meal:SLOT[z],code:z,name:R[P(0)[z]][0],kcal:r1(nut(P(0)[z]).kcal)})),
  next:s?{meal:SLOT[s],aim:Math.round(aim(s)/10)*10,ideas:rank(s,0,{mix:true}).slice(0,4).map(x=>({name:R[x.id][0],minutes:R[x.id][1],kcal:r1(nut(x.id).kcal),protein:r1(nut(x.id).p),why:x.why[0]}))}:null,
  week:[-7,-6,-5,-4,-3,-2,-1,0].map(k=>({date:dk(k),kcal:r1(dayN(k,1).kcal),protein:r1(dayN(k,1).p)})),home:Object.keys(S.have).filter(i=>I[i]&&got(i)>0).sort((a,b)=>daysLeft(a)-daysLeft(b)).slice(0,40).map(i=>({name:I[i][0],amount:I[i][3]?r1(got(i))+' '+I[i][3]:String(got(i)),daysLeft:daysLeft(i)<40?daysLeft(i):undefined})),
  shopping:need().slice(0,25).map(z=>I[z.i][0]),weight:w?{kg:w.kg,date:w.d,goal:S.body.goal,aWeek:t?+t.week.toFixed(2):undefined}:null,shelf:Object.fromEntries(Object.keys(I).filter(i=>i[0]!=='_'&&i[0]!=='x').map(i=>[i,I[i][0]]))}}
/** Everything eaten on a day, dishes from the plan included. */
function day(k){const p=P(k),e=E(k);return[...ORDER.filter(s=>e[s]&&real(p[s])).map(s=>({name:p[s]==='TA'?'Takeaway':R[p[s]][0],meal:SLOT[s],kcal:r1(nut(p[s]).kcal)})),...(S.extra[dk(k)]||[]).map(x=>({name:EX[x][0],meal:'Extra',kcal:EX[x][1]})),...(S.ate[dk(k)]||[]).map(x=>({name:x.n,meal:x.m==='b'?'Breakfast':SLOT[x.m],kcal:x.kcal,protein:r1(x.p),grams:x.g||undefined}))]}
/** Things you've had lately, to log again with a tap. */
function usual(){const seen={},l=[];for(const d of Object.keys(S.ate).sort().reverse())for(const e of[...S.ate[d]].reverse()){const n=plain(e.n);if(seen[n])seen[n].n++;else l.push(seen[n]={e,n:1})}return l.sort((a,b)=>b.n-a.n).slice(0,8).map(x=>x.e)}
/** The app without its screens, for when something is sent while it's shut: opens the saved state, takes it in, hands back what to save. */
function run(state,inbox){let j=null;try{j=JSON.parse(state)}catch(e){}open(j);const results=receive(JSON.parse(inbox));if(S.setup)fill();return JSON.stringify({state:JSON.stringify(S),reminders:JSON.stringify(S.setup?reminders():[]),report:JSON.stringify(report()),results})}
return{isJar,JARS,receive,report,aim,usual,run,mealOf,sum,clamp,dk,dt,ymd,gap,SLOT,ORDER,TASTE,EX,fresh,open,load,get S(){return S},set S(x){S=x},set clock(f){clock=f},now:()=>clock(),foodOf,foodI,grams,dish,meal,invented,ings,nut,foods,extra,priceOf,got,daysLeft,rated,near,uses,guesses,cookedVeg,allowed,taste,learn,goal,slots,share,target,P,E,shift,work,dayN,rank,fill,nowSlot,need,useUp,stock,trend,reminders,receiptItem,tidy}})();
if(typeof module!=='undefined')module.exports=C;
