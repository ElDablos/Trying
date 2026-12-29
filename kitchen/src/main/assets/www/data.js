// Ingredients: name, shop section, where it's kept, unit, pack size, pack price £, then kcal/protein/carbs/fat per 100 g or ml (or per 1 when unit is ''), days it keeps
const I={
chk:['Chicken breast','Meat','fridge','g',300,2.9,106,24,0,1.1,2],steak:['Sirloin steak','Meat','fridge','g',225,5,175,22,0,9.5,3],mince:['Beef mince','Meat','fridge','g',250,2.6,176,20,0,11,2],
beef:['Thin beef steak','Meat','fridge','g',200,3.4,125,22,0,4,3],pork:['Pork loin steaks','Meat','fridge','g',240,2.4,170,21,0,9,3],wings:['Chicken wings','Meat','fridge','g',500,2,130,12,0,9,2],
ribs:['Ready-cooked pork ribs','Meat','fridge','g',400,4.3,230,18,5,15,5],bacon:['Bacon','Meat','fridge','',8,2.3,65,5,0,5,7],saus:['Pork sausages','Meat','fridge','',6,2.3,150,8,4,11,3],ham:['Ham slices','Meat','fridge','',6,1.8,22,4,.2,.6,3],
egg:['Eggs','Fridge','fridge','',6,1.6,78,7,.3,5.4,14],cheese:['Grated cheese','Fridge','fridge','g',200,2,410,25,1,34,7],milk:['Whole milk','Fridge','fridge','ml',1136,1.3,64,3.4,4.7,3.6,5],yog:['Greek-style yoghurt','Fridge','fridge','g',500,1.8,130,5,5,10,6],butter:['Butter','Fridge','fridge','g',250,2.1,740,.6,.6,82,40],
cuc:['Cucumber','Fresh','fridge','',1,.9,40,2,6,.3,5],lett:['Little gem lettuce','Fresh','fridge','',2,1,15,1,2,.4,4],tom:['Cherry tomatoes','Fresh','fridge','g',250,1,20,1,4,.3,6],berry:['Blackberries','Fresh','fridge','g',150,2,43,1.4,5,.5,3],pot:['Potatoes','Fresh','cupboard','g',1000,1,77,2,17,.1,14],
bread:['Sliced bread','Bakery','cupboard','',16,1.2,95,3.5,18,.8,5],roll:['Soft rolls','Bakery','cupboard','',4,1.4,160,5,28,3,4],wrap:['Tortilla wraps','Bakery','cupboard','',8,1.4,185,5,31,4.5,10],
rice:['Microwave rice pouch','Cupboard','cupboard','',1,.9,380,8,76,5,99],pasta:['Pasta','Cupboard','cupboard','g',500,.8,355,12,72,1.5,99],curry:['Katsu sauce sachet','Cupboard','cupboard','',1,1.3,140,2,18,7,99],sauce:['Tomato pasta sauce','Cupboard','cupboard','g',500,1.2,45,1.4,7,1,99],crumb:['Breadcrumbs','Cupboard','cupboard','g',150,1.2,360,11,73,2.5,99],
bbq:['BBQ sauce','Cupboard','cupboard','g',400,1.5,150,1,36,.3,99],chili:['Sweet chilli sauce','Cupboard','cupboard','g',250,1.4,200,.5,48,.3,99],soy:['Soy sauce','Cupboard','cupboard','ml',150,1.2,60,8,6,0,99],mayo:['Mayonnaise','Cupboard','cupboard','g',400,1.8,700,1,2,76,99],oil:['Cooking oil','Cupboard','cupboard','ml',500,2,820,0,0,91,99],
pb:['Peanut butter','Cupboard','cupboard','g',340,2.3,600,26,12,50,99],nuts:['Cashews','Cupboard','cupboard','g',150,1.7,590,19,24,46,99],mpow:['Dried milk powder','Cupboard','cupboard','g',300,2.9,360,36,52,.6,99],van:['Vanilla milkshake powder','Cupboard','cupboard','g',300,2.5,390,0,96,.3,99],chips:['Oven chips','Frozen','freezer','g',900,2.3,150,2.3,25,4.5,99],
drum:['Chicken drumsticks','Meat','fridge','g',500,2,115,12.5,0,7,2],thigh:['Chicken thigh fillets','Meat','fridge','g',320,3.2,145,19,0,7.5,2],belly:['Pork belly slices','Meat','fridge','g',500,3.8,270,17,0,22,3],pull:['Ready-cooked pulled pork','Meat','fridge','g',350,3.8,180,18,10,7.5,5],balls:['Beef meatballs','Meat','fridge','g',336,3.2,220,17,5,15,3],
pep:['Pepperoni','Meat','fridge','g',80,1.6,470,20,1,43,14],chor:['Chorizo','Meat','fridge','g',200,2.8,450,24,2,38,21],mozz:['Grated mozzarella','Fridge','fridge','g',250,2.3,300,23,2,22,7],mash:['Ready-made mash','Fridge','fridge','g',400,1.5,105,1.8,14,4.5,4],crcheese:['Cream cheese','Fridge','fridge','g',180,1.5,230,5.5,4.5,21,10],
bagel:['Bagels','Bakery','cupboard','',5,1.4,230,9,45,1.6,5],naan:['Naan breads','Bakery','cupboard','',2,1.2,350,11,60,6.5,7],sub:['Sub rolls','Bakery','cupboard','',4,1.4,230,8,43,3,4],taco:['Taco shells','Bakery','cupboard','',12,1.8,60,.8,7.5,2.8,60],
nood:['Medium egg noodles','Cupboard','cupboard','g',250,1.1,350,12,69,2.2,99],torts:['Tortilla chips','Cupboard','cupboard','g',200,1.2,495,6.5,62,24,30],salsa:['Tomato salsa','Cupboard','cupboard','g',300,1.4,38,1.2,6.5,.4,14],korma:['Korma sauce','Cupboard','cupboard','g',450,1.6,125,1.5,10,8.5,99],tikka:['Tikka masala sauce','Cupboard','cupboard','g',450,1.6,95,1.4,9,5.8,99],teri:['Teriyaki sauce','Cupboard','cupboard','g',250,1.8,130,2.5,28,.3,99],sns:['Sweet and sour sauce','Cupboard','cupboard','g',450,1.3,90,.5,21,.2,99],kor:['Korean BBQ sauce','Cupboard','cupboard','g',250,2,185,2,40,1.6,99],
chsauce:['Cheese sauce pouch','Cupboard','cupboard','g',300,1.6,125,4.5,6.5,9,99],gravy:['Gravy granules','Cupboard','cupboard','g',200,1.4,420,2.5,60,19,99],beans:['Baked beans','Cupboard','cupboard','g',415,.9,80,4.6,12.5,.3,99],flour:['Self-raising flour','Cupboard','cupboard','g',500,.9,345,10,72,1.3,99],syrup:['Maple syrup','Cupboard','cupboard','g',250,3,265,0,67,.1,99],oats:['Porridge oats','Cupboard','cupboard','g',500,1,375,11,60,8,99],honey:['Honey','Cupboard','cupboard','g',340,1.7,330,.3,82,0,99],
hash:['Hash browns','Frozen','freezer','',12,2,90,.9,11,4.5,99],popc:['Popcorn chicken','Frozen','freezer','g',500,3.2,240,14,18,12,99]};
// Dishes: name, minutes, kit, moments (l lunch, d dinner, s snack, e evening, b morning), tastes, ingredients, steps [text, detail, timer minutes, setting], flags t=travels, k=cook double
const R={
katsu:['Chicken katsu curry',25,'Air fryer','d','crispy rice takeaway','chk150 crumb40 egg1 curry1 rice1 cuc.25 oil10',[['Flatten and coat the chicken','Press it to an even 2 cm. Dip in beaten egg, then breadcrumbs.'],['Air fry the chicken','Spray with the oil. Turn it halfway.',14,'190°C'],['Warm the sauce and rice','Follow the times on the packs.',3,'Microwave'],['Slice and serve','Check there is no pink in the thickest part. Cucumber on the side.']]],
steak:['Steak and chips',28,'Air fryer, pan','d','potato protein','steak225 chips250 tom80 butter10',[['Take the steak out of the fridge','Pat it dry and season it.'],['Air fry the chips','Shake them halfway.',18,'200°C'],['Fry the steak in a very hot pan','About 3 minutes a side for medium. Add the butter at the end.',6,'High heat'],['Rest the steak','It stays juicier. Then serve with the tomatoes.',4]]],
burger:['Bacon cheeseburger and chips',25,'Air fryer, pan','d','bacon takeaway potato','mince125 roll1 cheese30 bacon2 lett.5 chips200 mayo15',[['Shape the burger','Wider than the roll, with a dip in the middle.'],['Air fry the chips','Shake them halfway.',18,'200°C'],['Fry the burger and bacon','Turn halfway. Cook until there is no pink inside.',9,'Medium heat'],['Melt the cheese and build it','Cheese on for the last minute, then roll, lettuce and mayo.',1]]],
tenders:['Crispy chicken tenders and chips',30,'Air fryer','ld','crispy takeaway potato','chk150 crumb50 egg1 chips250 mayo20 oil10',[['Cut and coat the chicken','Finger-wide strips. Egg, then breadcrumbs.'],['Start the chips','Give them a head start.',10,'200°C'],['Add the chicken on top','Turn it halfway. Check there is no pink inside.',10,'200°C'],['Serve with mayo','Add a pinch of paprika if you like it smoky.']]],
wings:['BBQ wings and chips',35,'Air fryer','d','crispy takeaway','wings500 bbq40 chips150 oil5',[['Dry and season the wings','Dry skin goes crisp. Salt, pepper, paprika.'],['Air fry the wings','Shake every 8 minutes.',24,'200°C'],['Toss in BBQ sauce','Cut one open first: no pink near the bone.'],['Air fry the chips while they rest','',11,'200°C']]],
chop:['Pork steaks and crispy potatoes',30,'Air fryer','d','potato protein','pork240 pot350 oil15 lett1',[['Cut the potatoes into 2 cm cubes','Toss in the oil and salt.'],['Air fry the potatoes','Shake halfway.',15,'200°C'],['Add the pork','Turn halfway. Juices should run clear.',11,'190°C'],['Rest, then serve','Fresh lettuce on the side.',3]]],
porkrice:['Sticky chilli pork and rice',15,'Pan, microwave','ld','spicy rice','pork180 rice1 chili40 soy10 oil10 cuc.25',[['Slice the pork thinly','Thin strips cook fast.'],['Fry the pork','Keep it moving until brown, with no pink left.',6,'High heat'],['Add the sauces','Let them bubble until sticky.',2],['Microwave the rice and serve','Cucumber on the side.',2,'Microwave']],'k'],
beefrice:['Garlic beef and rice',15,'Pan, microwave','ld','rice protein','beef200 rice1 soy20 oil15 egg1',[['Slice the beef thinly','Season it with garlic powder and pepper.'],['Fry the beef','Leave it alone for a minute first so it browns.',4,'High heat'],['Add the soy sauce, then fry the egg','Push the beef aside to make room.',3],['Microwave the rice and serve','Egg on top.',2,'Microwave']],'k'],
ques:['Chicken quesadilla',20,'Pan','lds','takeaway quick','wrap2 chk150 cheese70 oil5 tom60',[['Cut the chicken into small pieces','Season with paprika.'],['Fry the chicken','No pink inside.',7,'Medium heat'],['Fill and fold the wraps','Cheese on both sides so it sticks.'],['Fry until golden','Two minutes a side. Tomatoes on the side.',4,'Medium heat']],'t'],
kebab:['Chicken kebab wrap and chips',25,'Air fryer','ld','takeaway spicy','wrap2 chk150 yog60 lett.5 tom80 cuc.25 chips150',[['Mix chicken with half the yoghurt','Add paprika and garlic powder.'],['Air fry the chicken and chips','Shake halfway. No pink inside the chicken.',16,'200°C'],['Chop the salad','All fresh, nothing cooked.'],['Build the wraps','Use the rest of the yoghurt as sauce.']],'t'],
roll:['Double bacon roll',10,'Air fryer','ls','bacon quick','roll2 bacon4 butter15',[['Air fry the bacon','Turn it once.',7,'200°C'],['Butter the rolls and fill','Ketchup or brown sauce if you like.']]],
eggrice:['Bacon and egg fried rice',12,'Pan','ld','bacon rice quick','rice1 egg2 bacon3 soy15 oil15',[['Fry the chopped bacon','Until crisp.',4,'Medium heat'],['Scramble the eggs beside it','',2],['Add the rice and soy sauce','Fry until steaming hot all the way through.',4,'High heat']]],
burrito:['Beef burrito',18,'Pan, microwave','ld','takeaway spicy rice','wrap2 mince125 rice.5 cheese40 chili15 oil5',[['Fry the mince','Paprika, garlic powder, salt. Brown, with no pink left.',8,'High heat'],['Warm the rice','',2,'Microwave'],['Fill, roll and toast','Seam side down first.',4,'Medium heat']],'t'],
jacket:['Loaded jacket potato',30,'Microwave, air fryer','ld','bacon potato','pot350 cheese70 bacon3 butter20',[['Microwave the potato','Prick it all over first. Turn halfway.',9,'Microwave'],['Crisp it in the air fryer','Rub with a little salt.',12,'200°C'],['Add the bacon beside it','',7,'200°C'],['Load it','Butter, cheese, then chopped bacon.']]],
carb:['Bacon carbonara',20,'Microwave, pan','d','bacon pasta','pasta130 egg2 bacon3 cheese35',[['Cook the pasta in a big bowl','Cover well with kettle water and salt. Stir halfway.',12,'Microwave'],['Fry the bacon','Until crisp, then take the pan off the heat.',5,'Medium heat'],['Mix egg and cheese through','Stir fast, off the heat, with a splash of pasta water until thick and hot.']]],
bolog:['Quick beef bolognese',25,'Microwave, pan','ld','pasta','pasta130 mince125 sauce200 cheese25',[['Cook the pasta in a big bowl','Cover well with kettle water and salt. Stir halfway.',12,'Microwave'],['Brown the mince','No pink left.',7,'High heat'],['Add the sauce','Let it bubble gently.',5],['Mix and top with cheese','']],'k'],
hamsand:['Two ham and cheese sandwiches',6,'No cooking','ls','quick','bread4 ham4 cheese50 mayo20 cuc.25',[['Build the sandwiches','Mayo, ham, cheese.'],['Pack them','Cucumber separately, so the bread stays dry. Keep it chilled.']],'t'],
blt:['Two bacon sandwiches with salad',12,'Air fryer','l','bacon quick crispy','bread4 bacon4 lett.5 tom80 mayo25',[['Air fry the bacon','Turn it once.',7,'200°C'],['Toast the bread',''],['Build them','Lettuce and tomato, both fresh.']],'t'],
caesar:['Chicken caesar box',20,'Air fryer','l','bacon protein','chk150 lett1 bread2 bacon2 cheese25 mayo35',[['Air fry the chicken and bacon','Bacon comes out at 7 minutes. Turn the chicken once.',14,'190°C'],['Toast and cube the bread','Quick croutons.'],['Pack it','Dressing separate. Cool it, then keep it chilled.']],'t'],
satay:['Peanut chicken and rice',20,'Air fryer','ld','rice protein spicy','chk180 rice1 pb30 soy15 oil5 cuc.5',[['Cube the chicken','Toss it in the oil and half the soy.'],['Air fry the chicken','Shake halfway. No pink inside.',11,'200°C'],['Mix the peanut sauce','Peanut butter, soy, hot kettle water.'],['Microwave the rice and serve','Cucumber on the side.',2,'Microwave']],'k'],
ribs:['Sticky ribs and chips',30,'Air fryer','d','takeaway','ribs400 bbq20 chips150',[['Air fry the ribs','They come ready cooked. Heat until steaming all through, and check the pack time.',18,'180°C'],['Brush with BBQ sauce','Let it go sticky.',2,'200°C'],['Air fry the chips','',10,'200°C']]],
loaded:['Bacon cheese fries',22,'Air fryer','lds','bacon crispy potato takeaway','chips250 bacon3 cheese60',[['Air fry the chips','Shake halfway.',14,'200°C'],['Add chopped bacon','',5,'200°C'],['Melt the cheese on top','',2,'180°C']]],
hotdog:['Two hot dogs and chips',22,'Air fryer','ld','quick takeaway','roll2 saus2 bbq20 chips150',[['Air fry the sausages and chips','Turn halfway. Cut one: no pink inside.',16,'180°C'],['Warm the rolls','',1,'180°C'],['Build them','']]],
sauseggs:['Sausage, eggs and toast',18,'Air fryer, pan','ld','protein','saus3 egg2 bread2 butter10',[['Air fry the sausages','Turn halfway. No pink inside.',13,'180°C'],['Fry the eggs','',3,'Medium heat'],['Toast, butter, serve','']]],
scram:['Scrambled eggs on toast',8,'Pan','lsb','quick protein','egg3 bread2 butter15',[['Whisk the eggs with a pinch of salt',''],['Cook them gently','Keep stirring, and stop while they still look soft.',4,'Low heat'],['Pile onto buttered toast','']]],
toastie:['Cheese toastie',8,'Pan','ls','quick','bread2 cheese60 butter15',[['Butter the outside, cheese inside',''],['Fry until golden','Turn it halfway.',6,'Medium heat']]],
pb:['Peanut butter sandwich',2,'No cooking','sebl','quick','bread2 pb40',[['Spread it thick','A glass of milk goes well with it.']],'t'],
yog:['Yoghurt, nuts and berries',2,'No cooking','sbe','quick','yog250 berry75 nuts25',[['Put it all in a bowl','Fresh berries only. Skip them if you like it plain.']],'t'],
shake:['Vanilla bottle shake',2,'No cooking','sbe','quick protein','milk500 mpow30 van25',[['Shake it all in a bottle','No blender needed. Make it at night, keep it in the fridge, and grab it on the way out.']],'t'],
omel:['Bacon and cheese omelette',12,'Pan','lsd','quick protein bacon','egg4 bacon3 cheese40 butter10',[['Fry the chopped bacon','Until crisp, then set it aside.',4,'Medium heat'],['Pour in the beaten eggs','Butter first. Pull the edges in as they set.',3,'Medium heat'],['Fill, fold and finish','Bacon and cheese inside. Cook until the egg is just set.',2,'Low heat']]],
bmac:['Bacon mac and cheese',20,'Microwave, air fryer','ld','pasta bacon','pasta110 chsauce150 bacon3 cheese25',[['Cook the pasta in a big bowl','Cover well with kettle water and salt. Stir halfway.',12,'Microwave'],['Air fry the bacon','Turn it once, then chop it.',7,'200°C'],['Heat the cheese sauce and mix','Sauce, pasta, most of the bacon.',2,'Microwave'],['Top with cheese and bacon','Let it melt for a minute.',1]],'k'],
pancakes:['Fluffy pancakes with bacon',20,'Pan','sl','bacon sweet','flour100 egg1 milk130 butter10 bacon2 syrup30',[['Whisk flour, egg and milk','A few lumps are fine.'],['Fry the bacon','Until crisp. Keep it warm.',4,'Medium heat'],['Fry small pancakes','Flip when bubbles pop on top.',8,'Medium heat'],['Stack with bacon and syrup','']]],
ftoast:['French toast',12,'Pan','sl','quick sweet','bread3 egg2 milk60 butter15 syrup25',[['Whisk eggs and milk in a shallow dish',''],['Soak the bread','About 20 seconds a side.'],['Fry until golden','Turn halfway. The middle should be set, not wet.',7,'Medium heat'],['Serve with syrup','']]],
english:['Big fry-up',25,'Air fryer, pan','ld','bacon protein','bacon2 saus2 egg2 beans200 bread2 butter10',[['Air fry the sausages','Turn halfway.',13,'180°C'],['Add the bacon','Sausages stay in. Cut one: no pink inside.',7,'200°C'],['Warm the beans','Cover and stir once.',2,'Microwave'],['Fry the eggs and make toast','',3,'Medium heat']]],
eggwrap:['Bacon and egg wrap',12,'Pan','lsb','quick bacon','wrap2 bacon3 egg3 cheese40',[['Fry the bacon','Until crisp.',5,'Medium heat'],['Scramble the eggs','Cook until set, so it travels well.',3,'Medium heat'],['Fill, add cheese and roll',''],['Toast it seam side down','',2,'Medium heat']],'t'],
tacos:['Beef tacos',15,'Pan','ld','spicy takeaway','taco4 mince125 cheese40 salsa60 lett.5 oil5',[['Fry the mince','Paprika, garlic powder, salt. Brown, with no pink left.',8,'High heat'],['Warm the shells','',2,'Air fryer, 170°C'],['Build them','Beef, cheese, salsa, then fresh lettuce.']]],
nachos:['Loaded beef nachos',18,'Pan, air fryer','dls','takeaway crispy spicy','torts100 mince125 cheese50 salsa60',[['Fry the mince','Paprika and garlic powder. No pink left.',8,'High heat'],['Layer chips, beef and cheese','Use foil or a small dish that fits the basket.'],['Melt in the air fryer','Watch it, chips brown fast.',4,'170°C'],['Spoon the salsa on top','']]],
tikka:['Chicken tikka masala',20,'Pan, microwave','ld','takeaway rice spicy','chk150 tikka170 rice1 oil10 yog30',[['Fry the diced chicken','Until golden and no pink inside.',8,'High heat'],['Add the sauce','Bubble gently.',5,'Low heat'],['Microwave the rice','',2,'Microwave'],['Serve with a spoon of yoghurt','']],'k'],
korma:['Creamy chicken korma',20,'Pan, microwave','ld','takeaway rice','chk150 korma170 rice1 oil10',[['Fry the diced chicken','Until golden and no pink inside.',8,'High heat'],['Add the sauce','Bubble gently. Mild and creamy.',5,'Low heat'],['Microwave the rice and serve','',2,'Microwave']],'k'],
teri:['Teriyaki chicken and rice',18,'Air fryer, microwave','ld','rice protein takeaway','thigh160 teri60 rice1 cuc.25',[['Coat the chicken in half the sauce',''],['Air fry the chicken','Turn halfway. No pink inside.',14,'190°C'],['Microwave the rice','',2,'Microwave'],['Slice and add the rest of the sauce','Cucumber on the side.']],'k'],
sweetsour:['Sweet and sour pork',22,'Air fryer, microwave','d','takeaway crispy rice','pork180 egg1 crumb30 sns120 rice1 oil10',[['Cube and coat the pork','Egg, then breadcrumbs.'],['Air fry the pork','Shake halfway. No pink inside.',12,'200°C'],['Warm the sauce and rice','',3,'Microwave'],['Toss and serve','Sauce on at the last second keeps it crisp.']]],
kchick:['Korean-style sticky wings',30,'Air fryer','d','takeaway crispy spicy','wings500 kor60 chips100',[['Dry and season the wings','Dry skin goes crisp.'],['Air fry the wings','Shake every 8 minutes.',24,'200°C'],['Toss in the sauce','Cut one open first: no pink near the bone.'],['Air fry the chips','',10,'200°C']]],
popcorn:['Popcorn chicken and chips',20,'Air fryer','ldse','quick crispy takeaway','popc200 chips200 mayo15',[['Air fry the chips','Give them a head start.',6,'200°C'],['Add the popcorn chicken','Shake halfway. Steaming hot all through.',12,'200°C'],['Serve with mayo','Or any sauce you like.']]],
parmo:['Cheesy chicken parmo and chips',30,'Air fryer','d','crispy takeaway potato','chk150 egg1 crumb40 cheese60 chips200 oil10',[['Flatten and coat the chicken','Egg, then breadcrumbs.'],['Air fry the chips','They keep warm while the chicken cooks.',14,'200°C'],['Air fry the chicken','Turn it halfway. No pink inside.',13,'190°C'],['Melt the cheese on top','',2,'180°C']]],
schnitz:['Pork schnitzel and potatoes',30,'Air fryer','d','crispy potato','pork120 egg1 crumb40 pot300 oil15 lett.5',[['Air fry the cubed potatoes','Shake halfway.',18,'200°C'],['Flatten and coat the pork','Thin, then egg and breadcrumbs.'],['Air fry the pork','Turn halfway. No pink inside.',9,'200°C'],['Serve with fresh lettuce','']]],
chburger:['Crispy chicken burger and chips',28,'Air fryer','ld','crispy takeaway','chk150 egg1 crumb40 roll1 chips200 mayo20 lett.5 oil5',[['Flatten and coat the chicken','Egg, then breadcrumbs.'],['Air fry the chips','Shake halfway.',12,'200°C'],['Air fry the chicken','Turn halfway. No pink inside.',13,'190°C'],['Build it','Mayo, lettuce, chicken.']]],
cheesest:['Cheesesteak sub and fries',20,'Pan, air fryer','ld','takeaway','sub1 beef150 cheese50 chips150 oil10 mayo10',[['Air fry the chips','Shake halfway.',15,'200°C'],['Fry the thin sliced beef','Hot pan, small batches.',4,'High heat'],['Melt the cheese over the beef','Off the heat, lid or plate on top.',1],['Fill the sub','']]],
steakfries:['Steak and cheese fries',22,'Air fryer, pan','d','potato takeaway','chips250 beef150 cheese50 oil10',[['Air fry the chips','Shake halfway.',17,'200°C'],['Fry the sliced beef','Hot pan, garlic powder and pepper.',4,'High heat'],['Pile up and melt the cheese','',2,'180°C']]],
mash:['Sausages, mash and gravy',18,'Air fryer, microwave','d','potato','saus3 mash300 gravy20 butter10',[['Air fry the sausages','Turn halfway. No pink inside.',13,'180°C'],['Heat the mash','Stir halfway, add butter.',4,'Microwave'],['Make the gravy','Kettle water, stir until thick.']]],
drums:['Crispy drumsticks and potatoes',35,'Air fryer','d','crispy potato protein','drum400 pot300 oil15',[['Season the drumsticks','Dry them, then oil, paprika, garlic powder, salt.'],['Air fry with the cubed potatoes','Shake and turn halfway.',25,'190°C'],['Check them','No pink near the bone, juices run clear. If unsure, 4 more minutes.',4,'190°C']]],
pbelly:['Sticky pork belly and rice',30,'Air fryer, microwave','d','rice crispy','belly200 rice1 soy15 honey20 cuc.25',[['Air fry the pork belly','Turn halfway.',22,'190°C'],['Mix soy and honey',''],['Glaze and crisp it','Watch it: honey burns.',3,'200°C'],['Microwave the rice and serve','Cucumber on the side.',2,'Microwave']]],
pulled:['Pulled pork rolls',10,'Microwave','ls','quick takeaway','roll2 pull175 bbq20 cheese25',[['Heat the pulled pork','Until steaming all through. Check the pack time.',4,'Microwave'],['Warm the rolls','',1,'Air fryer, 180°C'],['Fill them','BBQ sauce and cheese.']]],
chow:['Chicken chow mein',18,'Pan, kettle','ld','takeaway quick','nood90 chk150 soy20 oil15 honey10',[['Soak the noodles in kettle water','Until soft, then drain.',5],['Fry the sliced chicken','No pink left.',6,'High heat'],['Add noodles, soy and honey','Keep it moving.',3,'High heat']],'k'],
porknood:['Garlic pork noodles',15,'Pan, kettle','ld','quick spicy','nood90 pork120 soy20 chili20 oil10 egg1',[['Soak the noodles in kettle water','Until soft, then drain.',5],['Fry the thin sliced pork','Garlic powder and pepper. No pink left.',5,'High heat'],['Toss everything together','Add the sauces.',2,'High heat'],['Top with a fried egg','',3,'Medium heat']],'k'],
npizza:['Pepperoni naan pizza',10,'Air fryer','lds','quick takeaway crispy','naan1 sauce50 mozz80 pep30',[['Build it','Sauce, cheese, pepperoni.'],['Air fry until bubbling','',6,'180°C']]],
bpizza:['BBQ bacon naan pizza',14,'Air fryer','lds','bacon takeaway crispy','naan1 bbq30 mozz80 bacon3',[['Air fry the bacon','Not quite crisp. Chop it.',5,'200°C'],['Build it','BBQ sauce, cheese, bacon.'],['Air fry until bubbling','',6,'180°C']]],
spasta:['Sausage pasta',22,'Microwave, pan','ld','pasta','pasta110 saus2 sauce180 cheese20',[['Cook the pasta in a big bowl','Cover well with kettle water and salt. Stir halfway.',12,'Microwave'],['Fry the sausage in small pieces','Squeeze it from the skins. No pink left.',8,'Medium heat'],['Add the sauce','',4,'Low heat'],['Mix and top with cheese','']],'k'],
bpasta:['Chicken and bacon pasta',22,'Microwave, pan','ld','pasta bacon protein','pasta100 chk120 bacon2 crcheese50 oil5',[['Cook the pasta in a big bowl','Cover well with kettle water and salt. Save a splash of water.',12,'Microwave'],['Fry the bacon and diced chicken','No pink inside the chicken.',9,'Medium heat'],['Stir in cream cheese and pasta water','Until it turns into a sauce.',2,'Low heat']],'k'],
gpots:['Garlic potatoes with bacon',28,'Air fryer','se','crispy potato bacon','pot300 bacon2 oil15',[['Cube the potatoes','Oil, garlic powder, salt.'],['Air fry them','Shake halfway.',18,'200°C'],['Add chopped bacon','',7,'200°C']]],
hasheggs:['Bacon, eggs and hash browns',20,'Air fryer, pan','ld','bacon crispy potato','hash3 bacon3 egg2 bread1 butter5',[['Air fry the hash browns','Turn halfway.',14,'200°C'],['Add the bacon','Hash browns stay in.',6,'200°C'],['Fry the eggs, make toast','',3,'Medium heat']]],
bbagel:['Bacon, egg and cheese bagel',10,'Pan','lsb','quick bacon','bagel1 bacon2 egg1 cheese25 butter5',[['Fry the bacon and egg','Egg set if you are taking it with you.',5,'Medium heat'],['Toast the bagel','Butter it.'],['Stack it up','Cheese on the hot egg.']],'t'],
panini:['Ham and cheese panini',10,'Pan','lse','quick crispy','sub1 ham3 mozz60 butter10',[['Fill the roll and butter the outside',''],['Press it in the pan','Weigh it down with a plate or small pot. Turn halfway.',7,'Medium heat']]],
oyako:['Chicken and egg rice bowl',18,'Pan, microwave','ld','rice protein','chk130 egg2 rice1 soy20 honey10 oil5',[['Fry the diced chicken','No pink inside.',7,'Medium heat'],['Add soy, honey and a splash of water','',2],['Pour in the beaten eggs','Lid or plate on top until set.',3,'Low heat'],['Serve over microwaved rice','',2,'Microwave']],'k'],
bowl:['Burger rice bowl',18,'Pan, microwave','ld','rice protein','mince125 rice1 egg1 bbq30 soy10 lett.5',[['Shape and fry a thick burger','Turn halfway. No pink inside.',10,'Medium heat'],['Add BBQ sauce and soy to the pan','Spoon it over the burger.',1],['Fry the egg, microwave the rice','',3],['Build the bowl','Fresh lettuce on the side.']]],
smball:['Spaghetti and meatballs',22,'Microwave, air fryer','ld','pasta','pasta110 balls170 sauce200 cheese20',[['Cook the pasta in a big bowl','Cover well with kettle water and salt. Stir halfway.',12,'Microwave'],['Air fry the meatballs','Shake halfway. No pink inside.',11,'190°C'],['Heat the sauce with the meatballs','',2,'Microwave'],['Serve with cheese','']],'k'],
msub:['Meatball sub',18,'Air fryer','ld','takeaway','sub1 balls170 sauce60 mozz50',[['Air fry the meatballs','Shake halfway. No pink inside.',11,'190°C'],['Fill the sub','Sauce, meatballs, cheese.'],['Melt it','',3,'180°C']]],
skins:['Bacon potato skins',30,'Microwave, air fryer','sde','crispy potato bacon','pot300 bacon2 cheese40 yog30',[['Microwave the potatoes','Prick them first. Turn halfway.',8,'Microwave'],['Halve and scoop out some middle','Mix it with the cheese and put it back.'],['Air fry with the bacon beside','',10,'200°C'],['Top with bacon and yoghurt','']]],
spots:['Steak and roast potatoes',32,'Air fryer, pan','d','potato protein','steak225 pot350 oil15 butter10',[['Air fry the cubed potatoes','Shake halfway.',22,'200°C'],['Fry the steak','About 3 minutes a side for medium.',6,'High heat'],['Rest it, then slice','Toss with the potatoes and butter.',4]]],
porr:['Creamy porridge with honey',4,'Microwave','sbe','quick sweet','oats60 milk300 honey20 butter5',[['Mix oats and milk in a deep bowl','It rises, so leave room.'],['Microwave','Stir halfway.',3,'Microwave'],['Top with honey and butter','']]],
cups:['Bacon egg cups',18,'Air fryer','sb','bacon protein','bacon3 egg3 cheese25',[['Line small cups with bacon','Silicone or foil cases work.'],['Crack an egg into each','Cheese on top.'],['Air fry','Cook until the egg is set all through.',13,'180°C']],'t'],
wedges:['Paprika wedges with mayo',28,'Air fryer','se','crispy potato','pot350 oil15 mayo20',[['Cut into wedges','Oil, paprika, salt.'],['Air fry','Shake every 8 minutes.',23,'200°C'],['Dip in mayo','']]],
club:['Chicken and bacon club sandwich',20,'Air fryer','l','bacon protein','bread3 chk120 bacon2 lett.5 tom60 mayo20',[['Air fry the chicken and bacon','Bacon out at 7 minutes. Turn the chicken once.',14,'190°C'],['Toast the bread',''],['Stack it','Cool the chicken first if it is for later, and keep it chilled.']],'t'],
bdogs:['Bacon-wrapped hot dogs',22,'Air fryer','ldse','bacon takeaway','roll2 saus2 bacon2 bbq20',[['Wrap each sausage in bacon','Tuck the ends under.'],['Air fry','Turn halfway. Cut one: no pink inside.',17,'180°C'],['Warm the rolls and fill','']]],
kofta:['Beef kofta and chips',25,'Air fryer','ld','takeaway spicy','mince125 naan1 yog50 cuc.25 chips100 lett.5',[['Shape the mince onto skewers or into fingers','Garlic powder, paprika, salt.'],['Air fry the kofta and chips','Turn halfway. No pink inside.',14,'200°C'],['Warm the naan','',1,'180°C'],['Serve with yoghurt and fresh salad','']]],
bchick:['Bacon-wrapped cheesy chicken',30,'Air fryer','d','bacon protein potato','chk150 bacon2 crcheese30 pot300 oil10',[['Air fry the cubed potatoes','Shake halfway.',10,'200°C'],['Stuff and wrap the chicken','Cut a pocket, add cream cheese, wrap in bacon.'],['Add it to the basket','Turn halfway. No pink inside.',18,'190°C']]],
bcrice:['Chorizo and egg rice',14,'Pan','ld','rice spicy quick','rice1 chor60 egg2 oil5',[['Fry the diced chorizo','It makes its own tasty oil.',4,'Medium heat'],['Add the rice','Fry until steaming hot.',4,'High heat'],['Top with fried eggs','',3,'Medium heat']]]};

// Foods you can rate: name | group | families (what it's like) | words that mean it | kcal, protein, carbs, fat per 100 g | grams each | grams a cup
const T={},FAM={cured:'salty and smoky',mild:'mild meat',rich:'rich meat',melty:'melty and creamy',crunch:'fresh and crunchy',soft:'soft when cooked',sea:'from the sea',starch:'filling',nutty:'nutty',tang:'tangy',heat:'spicy',sweet:'sweet',juicy:'fresh and juicy',dried:'dried fruit',herb:'herby',strong:'strong tasting',green:'leafy',beany:'beany'};
`bacon|Bacon|Meat|cured|bacon,streaky,lardon,lardons|215,16,0,17|30|140
chicken|Chicken|Meat|mild|chicken,poussin|120,22,0,4|150|140
beef|Beef|Meat|rich|beef,steak,brisket,sirloin,mince,burger,meatball,oxtail|180,21,0,10|200|220
pork|Pork|Meat|mild rich|pork,tenderloin|170,21,0,9|150|140
sausage|Sausages|Meat|cured rich|sausage,bratwurst,kielbasa,frankfurter,black pudding,morcilla|260,14,7,20|57|140
ham|Ham|Meat|cured mild|ham,gammon,prosciutto,parma ham|120,20,1,4|20|140
turkey|Turkey|Meat|mild|turkey|115,24,0,2|150|140
chorizo|Chorizo|Meat|cured heat|chorizo|450,24,2,38|60|140
pepperoni|Pepperoni and salami|Meat|cured heat|pepperoni,salami|470,20,1,43|5|120
pancetta|Pancetta|Meat|cured|pancetta,guanciale|330,15,0,30|30|140
lamb|Lamb|Meat|rich strong|lamb,mutton|230,19,0,17|200|220
duck|Duck|Meat|rich strong|duck,goose|210,18,0,15|200|140
liver|Liver and pate|Meat|strong soft|liver,pate,kidney|135,20,3,5|100|200
fish|Fish|Seafood|sea|fish,cod,haddock,tilapia,monkfish,sea bass,mackerel,sardine,trout,pilchard|100,20,0,2|140|140
salmon|Salmon|Seafood|sea|salmon|200,20,0,13|140|140
tuna|Tuna|Seafood|sea|tuna|115,25,0,1|120|140
prawn|Prawns|Seafood|sea|prawn,shrimp,king prawn,langoustine,crab,lobster|80,18,0,1|12|140
shell|Mussels and squid|Seafood|sea strong|mussel,squid,clam,oyster,octopus,scallop,cuttlefish|85,14,4,2|15|150
anchovy|Anchovies|Seafood|sea strong|anchovy,anchovies,fish sauce,fish stock|130,20,0,5|4|100
egg|Eggs|Dairy and eggs|soft mild|egg,egg yolk,egg white|140,13,1,10|55|240
cheddar|Cheddar|Dairy and eggs|melty|cheese,cheddar,red leicester,monterey jack,gruyere,gruyère,colby,cheese curd|410,25,1,34|25|110
mozz|Mozzarella|Dairy and eggs|melty|mozzarella|280,20,2,21|125|110
parm|Parmesan|Dairy and eggs|melty strong|parmesan,parmigiano,pecorino|400,35,2,28|20|100
creamch|Cream cheese|Dairy and eggs|melty tang|cream cheese,mascarpone,ricotta|230,6,4,21|30|230
feta|Feta|Dairy and eggs|tang strong|feta,halloumi,paneer,goats cheese|270,16,2,22|50|150
blue|Blue cheese|Dairy and eggs|strong tang|blue cheese,stilton,gorgonzola|380,22,1,32|30|130
milk|Milk|Dairy and eggs|sweet|milk,buttermilk|64,3.4,4.700,3.6|250|245
cream|Cream|Dairy and eggs|melty|cream,double cream,creme fraiche,crème fraîche|350,2,3,36|50|240
yog|Yoghurt|Dairy and eggs|tang|yoghurt,yogurt|120,5,5,9|125|245
sour|Sour cream|Dairy and eggs|tang melty|sour cream,soured cream|195,3,4,19|30|230
butter|Butter|Dairy and eggs|melty|butter,ghee,margarine|740,.6,.6,82|15|225
rice|Rice|Filling|starch|rice,basmati,jasmine rice,arborio|355,7,78,1|75|190
potato|Potatoes|Filling|starch|potato,potatoes,fries,oven chips,hash brown,wedges,mash|77,2,17,.1|170|150
pasta|Pasta|Filling|starch|pasta,spaghetti,macaroni,penne,lasagne,linguine,fettuccine,farfalle,rigatoni,tagliatelle,fusilli,vermicelli|355,12,72,1.5|100|100
noodle|Noodles|Filling|starch|noodle,udon,ramen|350,12,70,2|90|100
bread|Bread and rolls|Filling|starch|bread,baguette,roll,bun,bagel,ciabatta,breadcrumb,sub,brioche,english muffin|260,9,49,3|45|60
wrap|Wraps and naan|Filling|starch|tortilla,wrap,naan,flatbread,pita,pitta,taco|300,8,50,7|62|60
sweetpot|Sweet potato|Filling|starch sweet soft|sweet potato|86,1.6,20,.1|200|135
oats|Oats|Filling|starch|oats,oatmeal,porridge|375,11,60,8|40|90
couscous|Couscous and bulgur|Filling|starch|couscous,bulgur,quinoa,barley|360,13,70,2|75|180
flour|Flour and pastry|Filling|starch|flour,pastry,cornflour,cornstarch,cornmeal,corn flour,starch,yeast,baking powder,polenta|355,9,74,2|100|125
cucumber|Cucumber|Vegetables|crunch juicy|cucumber|15,.7,3,.1|300|120
lettuce|Lettuce|Vegetables|crunch green|lettuce,little gem,romaine,iceberg|15,1.3,2,.2|100|40
tomato|Fresh tomatoes|Vegetables|juicy|tomato,tomatoes,cherry tomato|20,1,4,.2|90|180
carrot|Carrots|Vegetables|crunch sweet|carrot|40,.9,9,.2|80|120
pepper|Peppers|Vegetables|crunch sweet|bell pepper,red pepper,green pepper,yellow pepper,peppers,capsicum|28,1,5,.3|150|140
celery|Celery|Vegetables|crunch|celery|14,.7,3,.2|40|100
radish|Radishes|Vegetables|crunch heat|radish,daikon|16,.7,3,.1|10|110
snap|Sugar snap peas|Vegetables|crunch sweet|sugar snap,mange tout,mangetout,snow pea|42,2.8,7,.2|4|90
cabbage|Cabbage and slaw|Vegetables|crunch green|cabbage,coleslaw,bean sprout,beansprout,pak choi,bok choy|25,1.3,6,.1|400|90
sweetcorn|Sweetcorn|Vegetables|sweet crunch|sweetcorn,corn on the cob,corn|90,3,19,1.2|100|160
peas|Peas|Vegetables|sweet soft|peas,pea|80,5,14,.4|50|145
greenbean|Green beans|Vegetables|crunch|green bean,asparagus,runner bean|30,2,6,.2|8|110
broccoli|Broccoli|Vegetables|soft green|broccoli,cauliflower,brussels sprout|34,2.8,7,.4|300|90
spinach|Spinach|Vegetables|green soft|spinach,kale,chard,watercress,rocket,arugula|23,2.900,3.6,.4|100|30
onion|Onion|Vegetables|strong sweet|onion,shallot,leek|40,1,9,.1|120|150
spring|Spring onions|Vegetables|crunch strong|spring onion,scallion,chive|32,1.8,7,.2|15|100
mushroom|Mushrooms|Vegetables|soft strong|mushroom,shiitake,porcini|22,3,3,.3|15|80
aubergine|Aubergine|Vegetables|soft|aubergine,eggplant|25,1,6,.2|300|85
courgette|Courgette|Vegetables|soft|courgette,zucchini,squash,pumpkin,butternut|20,1.2,4,.3|200|120
beetroot|Beetroot|Vegetables|sweet strong|beetroot,beet,parsnip,swede,turnip|45,1.6,10,.2|80|135
olive|Olives|Vegetables|strong tang|olive,capers,caper|145,1,4,15|4|135
avocado|Avocado|Vegetables|soft|avocado,guacamole|160,2,9,15|150|150
kidney|Kidney and black beans|Vegetables|beany|kidney bean,black bean,pinto bean,refried bean,butter bean,cannellini,borlotti,haricot|110,7,19,.6|240|180
bakedb|Baked beans|Vegetables|beany sweet|baked beans|80,4.6,12.5,.3|200|250
chickpea|Chickpeas and lentils|Vegetables|beany|chickpea,lentil,hummus,split pea|130,8,20,2.5|240|180
apple|Fresh apple|Fruit|crunch juicy sweet|apple,pear|52,.3,14,.2|150|120
banana|Banana|Fruit|juicy sweet|banana,plantain|90,1.1,23,.3|110|150
berry|Fresh berries|Fruit|juicy sweet|berry,blackberries,strawberry,strawberries,raspberries,blueberries,raspberry,blueberry|43,1,9,.4|10|145
grape|Grapes|Fruit|juicy sweet|grape|68,.6,17,.2|5|150
orange|Oranges|Fruit|juicy tang|orange,clementine,mandarin|47,1,12,.1|140|180
melon|Melon and mango|Fruit|juicy sweet|melon,watermelon,mango,peach,pineapple,papaya|50,.7,12,.2|200|160
lemon|Lemon and lime|Fruit|tang|lemon,lime|29,1,9,.3|60|240
cookedfruit|Cooked fruit|Fruit|soft sweet|cooked fruit,apple sauce,applesauce,jam,compote,cranberry sauce,apricot jam|200,.4,50,.1|20|300
raisin|Dried fruit|Fruit|dried sweet|raisin,sultana,currant,dried apricot,date,dates,prune,dried fruit,cranberries,apricot,fig|290,2.5,70,.4|10|150
pb|Peanut butter|Nuts|nutty|peanut butter,peanuts,peanut,tahini|600,26,12,50|15|250
cashew|Cashews|Nuts|nutty crunch|cashew,cashew nut|590,19,24,46|2|140
almond|Other nuts|Nuts|nutty crunch|almond,walnut,pecan,hazelnut,pistachio,pine nut,sesame,sesame seed|600,20,14,52|2|130
coconut|Coconut|Nuts|sweet nutty|coconut,coconut milk,coconut cream|190,2,4,19|200|230
garlic|Garlic|Flavours|strong|garlic,garlic powder|149,6,33,.5|4|136
ginger|Ginger|Flavours|heat strong|ginger,galangal,lemongrass|80,2,18,.8|15|100
chilli|Fresh chilli|Flavours|heat|chilli,chili,chile,jalapeno,jalapeño,scotch bonnet,cayenne,sriracha,hot sauce,hotsauce,harissa,gochujang|60,2,12,.8|10|100
curry|Curry spice|Flavours|heat|curry,curry powder,garam masala,turmeric,cumin,coriander seed,cardamom,korma,tikka,katsu,tandoori|300,12,50,13|5|100
bbq|BBQ sauce|Flavours|sweet cured|bbq,barbecue sauce,barbeque sauce|150,1,36,.3|15|280
soy|Soy and teriyaki|Flavours|sweet strong|soy,soy sauce,teriyaki,hoisin,oyster sauce,korean bbq,mirin|100,6,18,0|15|255
sweetsour|Sweet and sour|Flavours|sweet tang|sweet and sour,sweet chilli|140,.5,33,.2|15|280
tomsauce|Cooked tomato sauce|Flavours|tang soft|tomato sauce,tomato pasta sauce,passata,tomato puree,tomato paste,chopped tomatoes,plum tomatoes,tinned tomatoes,canned tomatoes,salsa,ketchup,marinara|40,1.5,7,.4|15|245
mayo|Mayonnaise|Flavours|melty tang|mayo,mayonnaise,caesar dressing|700,1,2,76|15|230
mustard|Mustard|Flavours|strong tang|mustard,horseradish,wasabi|120,7,8,6|5|250
gravy|Gravy and stock|Flavours|rich|gravy,stock,beef stock,chicken stock,vegetable stock,bouillon,broth|8,.8,.8,.2|10|240
vinegar|Vinegar and pickles|Flavours|tang strong|vinegar,pickle,gherkin,sauerkraut,kimchi|25,.5,3,.1|15|240
honey|Honey and syrup|Flavours|sweet|honey,syrup,maple syrup,treacle,molasses,golden syrup|320,.2,80,0|15|330
sugar|Sugar|Flavours|sweet|sugar,brown sugar,icing sugar|395,0,99,0|4|200
herbs|Fresh herbs|Flavours|herb|basil,parsley,coriander,cilantro,thyme,rosemary,mint,dill,oregano,sage,bay leaf,bay leaves,tarragon,mixed herbs,herbs,marjoram,chimichurri|35,3,5,.8|5|30
pesto|Pesto|Flavours|herb nutty|pesto|450,5,6,45|15|240
choc|Chocolate|Flavours|sweet|chocolate,cocoa|530,6,55,31|25|120
van|Vanilla and milkshake|Flavours|sweet|vanilla,milkshake,milk powder|370,16,75,1|10|120
oil|Cooking oil|Flavours|mild|oil,olive oil,vegetable oil,sunflower oil,sesame oil,lard,cooking spray|820,0,0,91|10|215
spice|Everyday spices|Flavours|mild|paprika,cinnamon,nutmeg,allspice,cloves,star anise,fennel,five spice,seasoning,bicarbonate,mustard seed,caraway,saffron,msg,worcestershire|250,8,45,8|2|100
wine|Wine and beer in cooking|Flavours|strong|wine,beer,sherry,stout,brandy,sake,cider,rum|80,0,3,0|15|240`.split('\n').forEach(l=>{const[id,n,g,f,w,m,e,c]=l.split('|');T[id]={n,g,f:f.split(' '),w:w.split(','),m:m.split(',').map(Number),e:+e,c:+c}});
if(typeof module!=='undefined')module.exports={I,R,T,FAM};
