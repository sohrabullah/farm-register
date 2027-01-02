// Veterinary medicine reference and sign matching. A guide for talking to a vet, never a prescription.
// A dose figure is written only where the named source gives it. Everything else says "vet or label".
const MED_SOURCES = {
  d1: ['Anthelmintic table, Veterinary Clinics: Food Animal Practice 2017 (cattle, sheep, goats)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7126705/table/tbl2'],
  d2: ['ACSRPC dewormer chart for sheep and goats', 'https://web.uri.edu/sheepngoat/wp-content/uploads/sites/2281/ACSRPC-Dewormer-Charts_Sept-2014.pdf'],
  bloat: ['Merck Veterinary Manual: drugs for the ruminant digestive system', 'https://merckvetmanual.com/pharmacology/systemic-pharmacotherapeutics-of-the-digestive-system/drugs-for-specific-purposes-in-the-ruminant-digestive-system'],
  sheepfeed: ['Merck Veterinary Manual: nutritional diseases of sheep', 'https://www.merckvetmanual.com/management-and-nutrition/nutrition-sheep/nutritional-diseases-of-sheep'],
  entero: ['Merck Veterinary Manual: enterotoxemias', 'https://www.merckvetmanual.com/infectious-diseases/clostridial-diseases/enterotoxemias-in-animals'],
  pkvac: ['ACIAR vaccination factsheet for Sindh and Punjab, Pakistan', 'https://research.aciar.gov.au/aik-saath/sites/_co-lab.aciar.gov.au.aik-saath/files/2022-08/Vaccination%20Factsheet%20in%20English.pdf'],
  ppr: ['Merck Veterinary Manual: peste des petits ruminants', 'https://www.merckvetmanual.com/en-pr/generalized-conditions/peste-des-petits-ruminants/overview-of-peste-des-petits-ruminants'],
  pprimm: ['PPR vaccine study, Pakistan: protection measured up to 3 years', 'https://file.scirp.org/Html/48991.html'],
  merck: ['Merck Veterinary Manual (general)', 'https://www.merckvetmanual.com/'],
};

const MED_CATS = ['Emergency', 'Dewormers', 'Parasites outside and blood', 'Vaccines', 'Antibiotics', 'Fever and pain', 'Flu and breathing', 'Diarrhoea and stomach',
  'Vitamins and minerals', 'Weight and nutrition', 'Seasonal disease', 'General'];
const MED_SPECIES = { sheep: 'Sheep', goat: 'Goat', cattle: 'Cow', buffalo: 'Buffalo' };
const MED_AGES = [['newborn', 'Newborn (under 1 month)'], ['young', 'Young (1 to 12 months)'], ['adult', 'Adult'], ['pregnant', 'Pregnant'], ['milking', 'Giving milk']];
const NO_DOSE = 'No figure is shown here. The vet or the product label gives it, by body weight.';
const NO_WITHDRAWAL = 'Differs between products: read the label and write the date down. If the label is silent, ask the vet before eating or selling meat or milk.';

const A = 'all', SG = 'sg', CB = 'cb'; // species groups
const who = { all: ['sheep', 'goat', 'cattle', 'buffalo'], sg: ['sheep', 'goat'], cb: ['cattle', 'buffalo'] };
const speciesList = (sp) => sp.split(' ').flatMap((k) => who[k] || [k]); // 'sg cattle' → sheep, goat, cattle
// name, category, species, purpose, how given, precautions, extra { dose, wd, src, rx }
const med = (id, name, cat, sp, use, route, care, extra = {}) => ({ id, name, cat, species: speciesList(sp), use, route, care, dose: '', wd: '', src: '', ...extra });
const VET = 'Only on a vet’s prescription. The vet chooses the drug, dose and days. Give the full course. Wrong use makes germs resistant.';
const RESIST = 'Worms often resist this. Check droppings before and after. Weigh the animal; do not guess the weight.';
const VAC = 'Do not vaccinate sick, wet or dirty animals. Keep the vial cold. Give in the morning or evening.';

const MEDICINES = [
  /* dewormers */
  med('albendazole', 'Albendazole', 'Dewormers', A, 'Roundworms, tapeworms, some liver fluke', 'Drench by mouth', 'Avoid in early pregnancy unless a vet says so. ' + RESIST,
    { dose: 'Sheep 7.5 mg per kg of body weight; goats and cows 10 mg per kg; by mouth. Buffalo: vet decides.', src: 'd1' }),
  med('fenbendazole', 'Fenbendazole', 'Dewormers', A, 'Stomach, gut and lung worms', 'Drench by mouth', RESIST,
    { dose: 'Sheep, goats and cows 5 mg per kg of body weight, by mouth. Vets sometimes use more in goats. Buffalo: vet decides.', src: 'd1' }),
  med('ivermectin', 'Ivermectin', 'Dewormers', A, 'Roundworms, lung worms, mites and lice', 'By mouth or under the skin', 'Check that the bottle is made for this animal. ' + RESIST,
    { dose: 'Sheep, goats and cows 0.2 mg per kg, by mouth or under the skin. Some guides use 0.4 mg per kg by mouth in goats: vet decides. Buffalo: vet decides.', src: 'd1 d2' }),
  med('levamisole', 'Levamisole', 'Dewormers', A, 'Roundworms, lung worms', 'By mouth', 'A small overdose can poison. Weigh first. ' + RESIST,
    { dose: 'Sheep and cows 7.5 mg per kg; goats 12 mg per kg; by mouth. Buffalo: vet decides.', src: 'd1' }),
  med('moxidectin', 'Moxidectin', 'Dewormers', A, 'Resistant roundworms, mites', 'By mouth or under the skin', 'Keep for when a vet finds other drugs failing. ' + RESIST,
    { dose: 'Sheep, goats and cows 0.2 mg per kg, by mouth or under the skin. Buffalo: vet decides.', src: 'd1' }),
  med('doramectin', 'Doramectin', 'Dewormers', CB, 'Worms, mites and lice in large animals', 'Injection', RESIST, { dose: 'Cows 0.2 mg per kg, under the skin or into muscle. Buffalo: vet decides.', src: 'd1' }),
  med('eprinomectin', 'Eprinomectin (pour-on)', 'Dewormers', CB, 'Worms and external parasites in milking animals', 'Pour along the back', RESIST, { dose: 'Cows 0.5 mg per kg on the skin. Buffalo: vet decides.', src: 'd1' }),
  med('triclabendazole', 'Triclabendazole', 'Dewormers', A, 'Liver fluke, including young fluke', 'Drench by mouth', 'Use where fluke is confirmed or common after floods and standing water.'),
  med('closantel', 'Closantel or oxyclozanide', 'Dewormers', A, 'Liver fluke and blood-sucking worms', 'By mouth (some by injection)', 'Do not exceed the label: overdose can cause blindness.'),
  med('praziquantel', 'Praziquantel', 'Dewormers', A, 'Tapeworms', 'By mouth', 'Often sold mixed with another dewormer. Do not double the other drug.'),
  /* external and blood parasites */
  med('cypermethrin', 'Cypermethrin or deltamethrin', 'Parasites outside and blood', A, 'Ticks, flies, lice', 'Pour-on or diluted spray', 'Wear gloves. Keep off feed and water. Poisonous to fish.'),
  med('amitraz', 'Amitraz', 'Parasites outside and blood', SG + ' cattle buffalo', 'Ticks and mange', 'Diluted dip or spray', 'Mix exactly as the label says. Do not use near horses or on sick, weak animals.'),
  med('diminazene', 'Diminazene', 'Parasites outside and blood', CB, 'Blood parasites spread by ticks and flies', 'Injection by a vet', VET, { rx: true }),
  med('buparvaquone', 'Buparvaquone', 'Parasites outside and blood', CB, 'Theileriosis (tick fever)', 'Injection by a vet', VET, { rx: true }),
  med('imidocarb', 'Imidocarb', 'Parasites outside and blood', CB, 'Babesiosis (red water)', 'Injection by a vet', VET, { rx: true }),
  /* vaccines */
  med('v-ppr', 'PPR vaccine', 'Vaccines', SG, 'Peste des petits ruminants (goat plague)', 'Injection under the skin', VAC + ' A common timing in Pakistan is February, before the spring peak.', { src: 'pkvac pprimm ppr' }),
  med('v-ccpp', 'CCPP vaccine', 'Vaccines', 'goat', 'Contagious goat pneumonia', 'Injection', VAC + ' Commonly November to December, before the winter peak.', { src: 'pkvac' }),
  med('v-etv', 'Enterotoxaemia vaccine', 'Vaccines', SG, 'Sudden death from overeating disease', 'Injection under the skin', VAC + ' First time: two shots at least 10 days apart. Important before rich feeding.', { src: 'sheepfeed entero pkvac' }),
  med('v-pox', 'Sheep pox and goat pox vaccine', 'Vaccines', SG, 'Pox', 'Injection', VAC, { src: 'pkvac' }),
  med('v-fmd', 'Foot and mouth disease vaccine', 'Vaccines', A, 'Foot and mouth disease', 'Injection', VAC + ' Ask the local livestock office how often: it depends on the vaccine.', { src: 'pkvac' }),
  med('v-hs', 'Haemorrhagic septicaemia vaccine', 'Vaccines', CB, 'Deadly throat-swelling fever, worst in the rains', 'Injection', VAC + ' Give before the monsoon; confirm timing locally.'),
  med('v-bq', 'Black quarter vaccine', 'Vaccines', CB + ' sheep', 'Black quarter', 'Injection', VAC),
  med('v-anthrax', 'Anthrax vaccine', 'Vaccines', A, 'Anthrax, where it is known in the area', 'Injection under the skin', VAC + ' Live vaccine: do not give with antibiotics.', { src: 'pkvac' }),
  med('v-lsd', 'Lumpy skin disease vaccine', 'Vaccines', 'cattle buffalo', 'Lumpy skin disease', 'Injection', VAC),
  med('v-brucella', 'Brucella vaccine', 'Vaccines', CB, 'Brucellosis (abortions); female calves only', 'Injection by a vet', 'Vet only. It can infect people. Not for pregnant animals or males.', { rx: true }),
  med('v-tetanus', 'Tetanus vaccine or antitoxin', 'Vaccines', A, 'Lockjaw after wounds, castration or birth', 'Injection', VAC),
  /* antibiotics */
  med('oxytet', 'Oxytetracycline (also long-acting)', 'Antibiotics', A, 'Pneumonia, foot rot, some tick diseases', 'Injection', VET + ' Large injections hurt muscle: the vet splits the sites.', { rx: true }),
  med('penicillin', 'Procaine penicillin', 'Antibiotics', A, 'Wound infection, navel ill, some fevers', 'Injection into muscle', VET + ' Watch for sudden collapse after the shot.', { rx: true }),
  med('amoxicillin', 'Amoxicillin', 'Antibiotics', A, 'Wound, womb and breathing infections', 'Injection', VET, { rx: true }),
  med('tylosin', 'Tylosin', 'Antibiotics', A, 'Breathing infections including mycoplasma', 'Injection', VET, { rx: true }),
  med('florfenicol', 'Florfenicol', 'Antibiotics', A, 'Serious pneumonia', 'Injection', VET, { rx: true }),
  med('ceftiofur', 'Ceftiofur', 'Antibiotics', A, 'Pneumonia, foot infection', 'Injection', VET + ' A reserve drug: not for everyday use.', { rx: true }),
  med('enrofloxacin', 'Enrofloxacin', 'Antibiotics', A, 'Serious infections when others fail', 'Injection', VET + ' A reserve drug important for people: use only after a vet’s test.', { rx: true }),
  med('sulfa', 'Sulfadimidine and other sulfas', 'Antibiotics', A, 'Some diarrhoea, coccidiosis, foot infection', 'By mouth or injection', VET + ' The animal must drink well.', { rx: true }),
  med('mastitis-tube', 'Mastitis udder tube', 'Antibiotics', 'cattle buffalo goat sheep', 'Udder infection', 'Into the teat after cleaning', VET + ' Do not sell or drink the milk until the label period ends.', { rx: true }),
  med('eye-oint', 'Oxytetracycline eye ointment', 'Antibiotics', A, 'Pink eye', 'Into the eye', 'Keep the tube tip clean. Separate the sick animal. See a vet if the eye turns white.'),
  /* fever and pain */
  med('meloxicam', 'Meloxicam', 'Fever and pain', A, 'Fever, pain, swelling', 'Injection or by mouth', 'Vet decides. Do not combine two pain drugs. Risky in a dried-out animal.', { rx: true }),
  med('flunixin', 'Flunixin', 'Fever and pain', A, 'High fever, colic, severe swelling', 'Injection into the vein by a vet', 'Vet only. Injecting into muscle can cause serious damage.', { rx: true }),
  med('ketoprofen', 'Ketoprofen', 'Fever and pain', A, 'Fever and pain', 'Injection', 'Vet decides. Never use diclofenac: veterinary diclofenac is banned in Pakistan because it kills vultures.', { rx: true }),
  /* flu and breathing */
  med('bromhexine', 'Bromhexine', 'Flu and breathing', A, 'Loosens thick mucus with cough', 'Injection or powder by mouth', 'Helps only. Fever with cough needs a vet to look for pneumonia.'),
  med('chlorpheniramine', 'Antihistamine (chlorpheniramine)', 'Flu and breathing', A, 'Allergy, swelling after bites or injections', 'Injection', 'Can make the animal sleepy. Not a cure for infection.'),
  med('tilmicosin', 'Tilmicosin', 'Flu and breathing', 'sheep cattle', 'Bacterial pneumonia', 'Injection under the skin by a vet only', 'Vet only. An accidental injection can kill a person. Never inject goats with it.', { rx: true }),
  /* diarrhoea and stomach */
  med('ors', 'Oral rehydration (electrolytes)', 'Diarrhoea and stomach', A, 'Water and salt lost through diarrhoea or heat', 'Drink or drench', 'Mix with the water amount printed on the packet. Keep milk feeding going in young ones. Drench slowly so it does not go into the lungs.'),
  med('kaolin', 'Kaolin and pectin', 'Diarrhoea and stomach', A, 'Soothes mild diarrhoea', 'By mouth', 'Does not treat the cause. Do not delay the vet for a weak or bloody case.'),
  med('amprolium', 'Amprolium', 'Diarrhoea and stomach', A, 'Coccidiosis in young animals', 'In water or drench', 'Vet decides the dose and days. Long use can cause vitamin B1 shortage. Clean wet bedding.', { src: 'merck' }),
  med('toltrazuril', 'Toltrazuril or diclazuril', 'Diarrhoea and stomach', A, 'Coccidiosis', 'Drench by mouth', 'Vet decides. Treat the whole age group and clean the shed.', { src: 'merck' }),
  med('poloxalene', 'Anti-bloat liquid (silicone or poloxalene)', 'Emergency', A, 'Frothy bloat', 'Drench or stomach tube', 'Left side swollen and hard to breathe is an emergency: call the vet now. Drench carefully.',
    { dose: 'Merck: 3.3% silicone emulsion, sheep 7–15 mL, cattle 30–60 mL; poloxalene, cattle 25–50 g. Goats and buffalo: vet decides.', src: 'bloat' }),
  med('veg-oil', 'Vegetable oil (sunflower, soybean)', 'Emergency', A, 'First aid for frothy bloat', 'Drench slowly', 'Give slowly with the head level so oil does not enter the lungs. Call the vet.',
    { dose: 'Merck: cattle 60 mL; sheep 10–15 mL, by mouth. Goats and buffalo: vet decides.', src: 'bloat' }),
  med('bicarb', 'Sodium bicarbonate or magnesium hydroxide', 'Diarrhoea and stomach', A, 'Sour stomach after too much grain', 'By mouth', 'Grain overload can kill: call the vet. Do not give if the belly is already badly swollen.'),
  med('probiotic', 'Probiotic or yeast powder', 'Diarrhoea and stomach', A, 'Supports appetite after illness or feed change', 'With feed', 'A support, not a treatment.'),
  /* vitamins and minerals */
  med('mineral-sheep', 'Sheep mineral mixture', 'Vitamins and minerals', 'sheep', 'Daily minerals', 'Lick or with feed', 'Use a sheep product: cattle mineral can hold enough copper to poison sheep.', { src: 'sheepfeed' }),
  med('mineral', 'Mineral mixture and salt lick', 'Vitamins and minerals', 'goat cattle buffalo', 'Daily minerals', 'Lick or with feed', 'Follow the packet. Clean water must always be there.'),
  med('ade', 'Vitamins A, D3 and E', 'Vitamins and minerals', A, 'Shortage when there is no green fodder', 'Injection or by mouth', 'More is not better: too much A or D harms.'),
  med('bcomplex', 'Vitamin B complex and thiamine (B1)', 'Vitamins and minerals', A, 'Weak appetite; blind or circling animals (B1 shortage)', 'Injection', 'Circling or blindness is an emergency: vet now.'),
  med('se-e', 'Selenium with vitamin E', 'Vitamins and minerals', A, 'White muscle disease: stiff, weak young animals', 'Injection or by mouth', 'Selenium poisons easily. Vet decides.', { src: 'sheepfeed', rx: true }),
  med('iron', 'Iron for kids and calves', 'Vitamins and minerals', A, 'Pale, weak young animals on milk only', 'Injection or by mouth', 'Check for worms and lice first. Vet decides.'),
  /* weight and nutrition */
  med('colostrum', 'Colostrum (first milk) or replacer', 'Weight and nutrition', A, 'Protection for newborns', 'Suckle, bottle or tube', 'Give as early as possible after birth. Merck gives 10 to 20% of body weight for orphan lambs.'),
  med('milkreplacer', 'Milk replacer', 'Weight and nutrition', A, 'Orphans or poor mothers', 'Bottle', 'Use the replacer made for the species: calf replacer can scour lambs.'),
  med('creep', 'Creep feed for young', 'Weight and nutrition', A, 'Extra feed the mother cannot reach', 'Free choice', 'Keep fresh and dry. Start small.'),
  med('deworm-note', 'Weight gain: feed, worms, water', 'Weight and nutrition', A, 'Healthy weight gain', 'Use the feeding planner', 'No injection makes healthy weight. Do not use steroids or hormones to fatten animals for sale or Qurbani.'),
  /* emergency */
  med('calcium', 'Calcium borogluconate', 'Emergency', A, 'Milk fever: down or shaking around birth', 'Injection by a vet', 'Vet now. Too fast into the vein can stop the heart.', { rx: true }),
  med('propylene', 'Propylene glycol', 'Emergency', SG + ' cattle buffalo', 'Pregnancy sickness or ketosis: off feed, dull', 'Drench', 'Vet now, especially in late pregnancy with twins.'),
  med('antiserum', 'Enterotoxaemia antiserum', 'Emergency', SG + ' cattle buffalo', 'Sudden overeating disease', 'Injection by a vet', 'Vet now. Vaccinate the rest of the flock as advised.', { src: 'entero', rx: true }),
  med('atropine', 'Atropine', 'Emergency', A, 'Poisoning by some insect sprays', 'Injection by a vet', 'Vet only.', { rx: true }),
  med('charcoal', 'Activated charcoal', 'Emergency', A, 'Swallowed poison', 'Drench', 'Call the vet first. Do not drench an animal that cannot swallow.'),
  med('adrenaline', 'Adrenaline (epinephrine)', 'Emergency', A, 'Collapse right after an injection or vaccine', 'Injection', 'Vet only.', { rx: true }),
  /* seasonal and general */
  med('footbath', 'Zinc sulphate foot bath', 'Seasonal disease', A, 'Foot rot in wet months', 'Stand feet in the solution', 'Mix as the label says. Do not let animals drink it. Keep the ground dry.'),
  med('flyrep', 'Wound spray and fly repellent', 'Seasonal disease', A, 'Maggot wounds in hot, wet weather', 'Clean, then spray', 'Do not spray into eyes or udder. Deep wounds need a vet.'),
  med('iodine', 'Povidone iodine', 'General', A, 'Navel of newborns and small wounds', 'On the skin', 'Dip the navel of every newborn.'),
  med('saline', 'Normal saline', 'General', A, 'Washing wounds and eyes', 'Rinse', 'Use a clean, unopened or freshly opened bottle.'),
];

const ageCautions = (age) => ({
  newborn: 'Newborn: organs are still developing and a small mistake in dose matters. Do not treat without a vet. Make sure first milk was taken.',
  young: 'Young animal: weigh it before any medicine; doses go by body weight.',
  adult: 'Weigh the animal, or measure it with a weigh band, before any medicine.',
  pregnant: 'Pregnant: some dewormers, antibiotics and most hormones can cause loss of the young. Tell the vet before anything is given.',
  milking: 'Giving milk: many medicines stay in milk. Check the milk withdrawal period before selling or drinking.',
}[age] || '');

/* ---------- signs ---------- */
const SIGNS = {
  fever: 'Fever or very hot', dull: 'Dull, separates from others', offfeed: 'Not eating', sudden: 'Sudden death in the flock', cough: 'Cough', nose: 'Runny nose or eyes', breath: 'Hard breathing',
  mouth: 'Sores in mouth or drooling', diarrhoea: 'Diarrhoea', blood: 'Blood in droppings', bloat: 'Left side swollen', belly: 'Belly pain, kicking', thin: 'Losing weight', pale: 'Pale gums or eyes',
  jaw: 'Swelling under the jaw', throat: 'Swollen throat or neck', lame: 'Limping', feet: 'Sores on feet', itch: 'Itching, hair or wool loss', ticks: 'Ticks seen', redurine: 'Red or dark urine',
  skin: 'Lumps or pox on skin', udder: 'Hot, hard udder or bad milk', down: 'Cannot stand', shake: 'Shaking or fits', stiff: 'Stiff body or locked jaw', circle: 'Circling or blind',
  latepreg: 'Late pregnancy or just gave birth', abortion: 'Lost a pregnancy', eye: 'Cloudy or watering eye', heat: 'Panting in hot weather',
};
// title, species, signs, urgency (2 = now, 1 = today or tomorrow), first steps, medicine ids a vet may consider
const condition = (title, sp, signs, urgent, steps, meds, src = '') => ({ title, species: speciesList(sp), signs: signs.split(' '), urgent, steps, meds, src });
const CONDITIONS = [
  condition('Goat plague (PPR)', SG, 'fever nose mouth diarrhoea cough offfeed dull', 2, 'Separate at once. Call the vet and the livestock office: this spreads fast. Do not move or sell animals.', ['v-ppr', 'ors'], 'ppr'),
  condition('Enterotoxaemia (overeating disease)', SG + ' cattle', 'sudden belly diarrhoea shake down dull', 2, 'Stop rich feed for the group, give hay, call the vet now.', ['v-etv', 'antiserum'], 'entero'),
  condition('Bloat', A, 'bloat breath belly down offfeed', 2, 'Call the vet now. Keep the animal standing with front end higher. Stop wet legume fodder.', ['poloxalene', 'veg-oil']),
  condition('Grain overload (acidosis)', A, 'offfeed diarrhoea dull belly down bloat', 2, 'Remove grain, give hay and water, call the vet.', ['bicarb', 'bcomplex']),
  condition('Pneumonia', A, 'fever cough nose breath offfeed dull', 2, 'Shade or shelter with fresh air, separate, call the vet today.', ['oxytet', 'florfenicol', 'meloxicam', 'bromhexine']),
  condition('Contagious goat pneumonia (CCPP)', 'goat', 'fever cough breath dull sudden', 2, 'Separate at once and call the vet and livestock office.', ['v-ccpp', 'tylosin']),
  condition('Haemorrhagic septicaemia', CB, 'fever throat breath sudden down', 2, 'Emergency, can kill within hours. Call the vet now.', ['v-hs', 'oxytet']),
  condition('Black quarter', CB + ' sheep', 'fever lame sudden down dull', 2, 'Emergency. Call the vet now. Do not cut the swelling.', ['v-bq', 'penicillin']),
  condition('Anthrax (suspected)', A, 'sudden blood fever', 2, 'Danger to people. Do not touch, open or move the body. Call the livestock office at once.', ['v-anthrax']),
  condition('Foot and mouth disease', A, 'fever mouth feet lame offfeed', 2, 'Separate, stop movement, tell the livestock office. Soft feed and clean water.', ['v-fmd', 'meloxicam']),
  condition('Sheep or goat pox', SG, 'fever skin nose eye offfeed', 2, 'Separate and call the vet.', ['v-pox'], 'pkvac'),
  condition('Lumpy skin disease', CB, 'fever skin offfeed nose', 2, 'Separate, control flies, call the vet.', ['v-lsd', 'meloxicam', 'flyrep']),
  condition('Stomach worms', A, 'thin pale diarrhoea jaw dull', 1, 'Have droppings tested, then deworm the right way.', ['albendazole', 'fenbendazole', 'ivermectin', 'levamisole'], 'd2'),
  condition('Liver fluke', A, 'thin pale jaw offfeed', 1, 'Ask the vet for a dropping test. Keep animals off standing water.', ['triclabendazole', 'closantel']),
  condition('Coccidiosis (young animals)', A, 'diarrhoea blood thin offfeed dull', 1, 'Dry clean bedding, separate, keep drinking. Vet today if blood.', ['amprolium', 'toltrazuril', 'ors']),
  condition('Tick fever or red water', CB + ' sheep goat', 'fever ticks redurine pale dull offfeed', 2, 'Call the vet now: a blood test picks the drug.', ['buparvaquone', 'imidocarb', 'diminazene', 'cypermethrin']),
  condition('Mange, lice or ticks', A, 'itch ticks skin thin', 1, 'Treat the whole group and clean the shed.', ['ivermectin', 'cypermethrin', 'amitraz']),
  condition('Foot rot', A, 'lame feet', 1, 'Dry ground, clean and trim the foot, separate.', ['footbath', 'oxytet']),
  condition('Mastitis', A, 'udder fever offfeed', 2, 'Milk out, keep clean, call the vet today.', ['mastitis-tube', 'meloxicam']),
  condition('Pregnancy sickness (toxaemia or ketosis)', A, 'latepreg offfeed dull down circle', 2, 'Vet now. Offer good feed.', ['propylene', 'bcomplex']),
  condition('Milk fever (low calcium)', A, 'latepreg down shake dull', 2, 'Vet now.', ['calcium']),
  condition('Tetanus', A, 'stiff shake down', 2, 'Vet now. Keep in a quiet, dark place.', ['v-tetanus', 'penicillin']),
  condition('Brain disease or vitamin B1 shortage', A, 'circle shake down offfeed', 2, 'Vet now.', ['bcomplex', 'penicillin']),
  condition('Pink eye', A, 'eye', 1, 'Separate, keep out of sun and dust.', ['eye-oint', 'saline']),
  condition('Brucellosis or other abortion disease', A, 'abortion fever', 1, 'Wear gloves: some causes infect people. Keep the dead young for the vet to test.', ['v-brucella']),
  condition('Heat stress', A, 'heat breath dull offfeed down', 2, 'Shade, plenty of cool water, wet the body, no transport in the heat.', ['ors']),
];

// conditions that share signs with the ones ticked, most matching first; emergencies before others on a tie
function matchSigns(picked, species) {
  const chosen = new Set(picked);
  return CONDITIONS.filter((x) => !species || x.species.includes(species))
    .map((x) => ({ ...x, hits: x.signs.filter((s) => chosen.has(s)) }))
    .filter((x) => x.hits.length)
    .sort((a, b) => b.hits.length - a.hits.length || b.urgent - a.urgent || a.signs.length - b.signs.length)
    .slice(0, 6);
}
// signs that need a vet straight away whatever matched
const DANGER = ['sudden', 'breath', 'bloat', 'down', 'shake', 'stiff', 'circle', 'blood'];
const needsVetNow = (picked) => picked.some((s) => DANGER.includes(s));

// Daily feed estimate. Starting figures come from the named sources and every one can be changed by the farm.
const RATION_SOURCES = [
  ['University of Guelph: sheep and goats eat about 2 to 4% of body weight as dry feed', 'https://ovc.uoguelph.ca/ruminant_health_management/sites/default/files/files/mdsmallruminant%20_%20Introfeeding.pdf'],
  ['Merck Veterinary Manual: feeding practices in sheep', 'https://www.merckvetmanual.com/management-and-nutrition/nutrition-sheep/feeding-practices-in-sheep'],
  ['FAO dairy manual: feeding of cattle and buffalo', 'https://www.fao.org/4/t1265e/t1275e01.htm'],
  ['EFSA Journal 2017, table D.1: daily dry feed intake of cattle and sheep', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7009830/table/efs24851-tbl-0027'],
];
const RATION_SPECIES = { sheep: 'Sheep', goat: 'Goat', cattle: 'Cow or bull', buffalo: 'Buffalo' };
const STATES = [['keep', 'Keeping (not growing much)'], ['grow', 'Growing'], ['eid', 'Eid fattening'], ['pregnant', 'Late pregnancy (last 6 to 8 weeks)'], ['milking', 'Giving milk']];
const HEALTH = [['ok', 'Healthy'], ['sick', 'Sick or weak']];
const FEEDS = [['green', 'Green fodder'], ['dry', 'Dry fodder (hay, straw)'], ['bran', 'Wheat bran'], ['maize', 'Maize'], ['barley', 'Barley'], ['cake', 'Oilseed cake'],
  ['commercial', 'Commercial feed'], ['mineral', 'Mineral mix and salt']];
// share of dry matter in the feed as it is given
const DRY_PART = { green: 0.2, dry: 0.9, bran: 0.9, maize: 0.9, barley: 0.9, cake: 0.9, commercial: 0.9, mineral: 1 };
// intake: dry feed as % of body weight. rich: % of that which is grain-type feed. green: % of the fodder given green.
const DEFAULTS = {
  sheep: { keep: [2, 0], grow: [3, 25], eid: [3.5, 35], pregnant: [2.5, 15], milking: [3.3, 30] },
  goat: { keep: [2.5, 0], grow: [3.3, 25], eid: [3.7, 40], pregnant: [3, 15], milking: [4, 35] },
  cattle: { keep: [2, 0], grow: [2.5, 20], eid: [2.5, 35], pregnant: [2.5, 15], milking: [3, 35] },
  buffalo: { keep: [2, 0], grow: [2.5, 20], eid: [2.5, 35], pregnant: [2.5, 15], milking: [3, 35] },
};
const DEFAULT_GREEN = 60;
const DEFAULT_MIX = { maize: 40, barley: 30, bran: 15, cake: 15, commercial: 0 };

function ageGroup(species, months) {
  const big = species === 'cattle' || species === 'buffalo';
  if (months < 1) return 'newborn';
  if (months < 3) return 'suckling';
  if (months < (big ? 12 : 6)) return 'weaned';
  if (months < (big ? 30 : 12)) return 'growing';
  return 'adult';
}
const AGE_GROUPS = { newborn: 'Newborn (under 1 month)', suckling: 'Suckling (1 to 3 months)', weaned: 'Weaned young', growing: 'Growing', adult: 'Adult' };
const big = (species) => species === 'cattle' || species === 'buffalo';
const round = (n, step = 0.001) => Math.round(n / step) * step;

function checkRation(x) {
  if (!(x.species in DEFAULTS)) return ['species', 'Choose the animal.'];
  if (!(x.months >= 0 && x.months <= 300)) return ['months', 'Write the age in months (0 to 300).'];
  const most = big(x.species) ? 1500 : 200;
  if (!(x.kg >= 1 && x.kg <= most)) return ['kg', `Write the weight in kg (1 to ${most}).`];
  return null;
}

/* x = { species, months, kg, state, health, milk (litres a day), intake, rich, green, mix } */
function ration(x) {
  const group = ageGroup(x.species, x.months);
  const out = { group, rows: [], dry: 0, notes: [], water: '' };
  if (x.health === 'sick') {
    out.notes.push('A sick or weak animal needs a vet’s feeding advice. No amounts are calculated. Offer clean water, shade and good soft fodder.');
    return out;
  }
  if (group === 'newborn' || group === 'suckling') {
    out.notes.push(group === 'newborn' ? 'First milk (colostrum) as early as possible after birth, then mother’s milk. No fodder or grain ration yet.'
      : 'Mother’s milk stays the main food. Offer soft green leaves, good hay and a little creep feed, free to nibble, with clean water.');
    if (group === 'newborn' && !big(x.species)) out.notes.push(`If there is no mother: Merck gives milk replacer at 10 to 20% of body weight a day (here ${round(x.kg * 0.1, 0.01).toFixed(2)} to ${round(x.kg * 0.2, 0.01).toFixed(2)} litres), split into 4 to 6 feeds in the first week.`);
    if (group === 'newborn' && big(x.species)) out.notes.push('For an orphan calf ask a vet or nutritionist for the milk amount.');
    return out;
  }
  const [baseIntake, baseRich] = DEFAULTS[x.species][x.state] || DEFAULTS[x.species].keep;
  const intake = x.intake > 0 ? x.intake : baseIntake;
  const rich = x.rich >= 0 && x.rich !== '' && x.rich !== undefined ? Math.min(Number(x.rich), 60) : baseRich;
  const green = x.green >= 0 && x.green !== '' && x.green !== undefined ? Math.min(Number(x.green), 100) : DEFAULT_GREEN;
  let dry = (x.kg * intake) / 100;
  // FAO: a milking cow or buffalo eats about 2.5% of body weight plus a tenth of the milk yield
  if (x.state === 'milking' && big(x.species) && x.milk > 0 && !(x.intake > 0)) dry = x.kg * 0.025 + x.milk * 0.1;
  out.dry = round(dry);
  const grain = (dry * rich) / 100, fodder = dry - grain;
  const mix = x.mix || DEFAULT_MIX, total = Object.values(mix).reduce((a, b) => a + (Number(b) || 0), 0);
  const add = (key, dm) => { if (dm > 0.0005) out.rows.push({ key, name: FEEDS.find(([k]) => k === key)[1], kg: round(dm / DRY_PART[key]) }); };
  add('green', fodder * (green / 100));
  add('dry', fodder * (1 - green / 100));
  if (grain > 0 && total > 0) for (const [k, part] of Object.entries(mix)) add(k, (grain * (Number(part) || 0)) / total);
  add('mineral', grain > 0 ? grain * 0.01 : dry * 0.005);
  if (rich > 0) out.notes.push('Raise grain slowly over about two weeks. A sudden change can cause bloat, acidosis or sudden death. Vaccinate against enterotoxaemia first.');
  if (x.state === 'eid') out.notes.push('Keep long fodder every day: grain alone makes animals ill. Do not use steroids or salt-and-water tricks to add weight.');
  if (x.state === 'pregnant' && x.species === 'sheep') out.notes.push('Merck: in the last 6 to 8 weeks ewes usually get 225 to 350 g of supplement a day.');
  if (x.state === 'milking' && x.species === 'sheep') out.notes.push('Merck: a ewe feeding lambs in a pen gets about 450 to 675 g of grain mix a day on top of forage.');
  if (x.state === 'milking' && x.species === 'buffalo' && x.milk > 0) out.notes.push(`FAO: about 1 kg of concentrate for every 2 to 2.5 litres of milk (here ${(x.milk / 2.5).toFixed(1)} to ${(x.milk / 2).toFixed(1)} kg).`);
  if (x.species === 'sheep') out.notes.push('Use only sheep mineral and sheep feed: cattle products can poison sheep with copper.');
  if ((x.species === 'sheep' || x.species === 'goat') && grain > 0) out.notes.push('Males on much grain or bran can get urine stones: give plenty of water and do not add extra phosphorus.');
  out.water = x.species === 'sheep' ? 'Water: always available. At least about 2 to 6 litres a day, much more in heat.'
    : x.species === 'goat' ? 'Water: always available. About 1.5 to 3.5 litres a day when not milking, more in heat or milk.'
      : `Water: always available. A milking animal drinks about 4 to 6 litres for each kg of dry feed (here about ${Math.round(dry * 4)} to ${Math.round(dry * 6)} litres), more in heat.`;
  return out;
}

// cost of one animal for a day and for 30 days; lists feeds that still need a price
function rationCost(rows, prices) {
  let day = 0;
  const missing = [];
  for (const r of rows) {
    const p = Number(prices?.[r.key]);
    if (p > 0) day += r.kg * p; else if (r.key !== 'mineral') missing.push(r.name);
  }
  return { day: Math.round(day), month: Math.round(day * 30), missing };
}

// average daily gain from the weighings on the animal, in kg
function gainOf(weights) {
  const w = [...(weights || [])].sort((a, b) => a.date.localeCompare(b.date));
  if (w.length < 2) return null;
  const days = (Date.parse(w.at(-1).date) - Date.parse(w[0].date)) / 86400000;
  return days > 0 ? { perDay: (w.at(-1).kg - w[0].kg) / days, days, change: w.at(-1).kg - w[0].kg } : null;
}

// typical good daily gains, used only to warn when a target asks for more
const FAST_GAIN = { sheep: 0.25, goat: 0.2, cattle: 1.4, buffalo: 1 };
function eidPlan({ species, kg, target, today, eid }) {
  const days = Math.round((Date.parse(eid) - Date.parse(today)) / 86400000);
  if (!(days > 0)) return { error: 'Set a coming Eid date first.' };
  if (!(target > kg)) return { days, perDay: 0, warning: '' };
  const perDay = (target - kg) / days;
  return { days, perDay, warning: perDay > FAST_GAIN[species] ? `This needs more than ${FAST_GAIN[species]} kg a day, which is faster than animals normally grow. Lower the target or ask a nutritionist. Forcing feed can kill.` : '' };
}

// Market calendar, price figures, distances and route choice. No market day, price or place is assumed here.
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PRICE_KINDS = { sheep: 'Sheep', goat: 'Goat', ram: 'Ram', ewe: 'Ewe', young_sheep: 'Young sheep', young_goat: 'Young goat', calf: 'Cow calf', cattle: 'Adult cattle', buffalo: 'Buffalo', breeding: 'Breeding animal' };
const MARKET_ANIMALS = { sheep: 'Sheep', goat: 'Goats', cattle: 'Cows and calves', buffalo: 'Buffaloes' };
const MARKET_KINDS = { buy: 'Buying', sell: 'Selling', wholesale: 'Wholesale buying', breeding: 'Breeding animals', eid: 'Bakra Eid selling' };
const EVENT_KINDS = { ramadan: 'Ramadan', eid_fitr: 'Eid-ul-Fitr', eid_adha: 'Bakra Eid', exhibition: 'Livestock exhibition', market: 'Special market day', other: 'Other' };
// expected dates; the moon sighting committee decides
const DEFAULT_EVENTS = [
  { kind: 'ramadan', title: 'Ramadan begins', starts: '2027-02-08', expected: true },
  { kind: 'eid_fitr', title: 'Eid-ul-Fitr', starts: '2027-03-10', expected: true },
];
// names found in public sources, offered to the administrator to check. Days, hours and map point are left empty on purpose.
const LEADS = [
  { name: 'Goat and Sheep Market, Old Mall Mandi', place: 'Bannu', district: 'Bannu', animals: ['sheep', 'goat'], source: 'KP Local Government auction notice, 2026 (cfmis.lgkp.gov.pk)' },
  { name: 'Kala Mandi cattle market', place: 'GT Road near Nasirpur, Peshawar', district: 'Peshawar', animals: [], source: 'Dawn news report (dawn.com/news/2002818)' },
];

const DAY = 86400000;
const at = (d) => Date.parse(d + 'T00:00:00Z');
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const weekdayOf = (d) => new Date(at(d)).getUTCDay();
const weekStart = (d) => iso(at(d) - ((weekdayOf(d) + 6) % 7) * DAY); // the Monday
const opensOn = (market, date) => (market.days || []).includes(weekdayOf(date));

// the events shown: the administrator's own, plus expected dates that nothing of the same kind and year replaces
function eventList(saved = [], eidDate = '') {
  const have = new Set(saved.map((e) => e.kind + e.starts.slice(0, 4)));
  const built = [...DEFAULT_EVENTS, ...(eidDate ? [{ kind: 'eid_adha', title: 'Bakra Eid (your Eid date)', starts: eidDate, expected: true }] : [])];
  return [...saved, ...built.filter((e) => !have.has(e.kind + e.starts.slice(0, 4)))].sort((a, b) => a.starts.localeCompare(b.starts));
}
const eventsOn = (events, date) => events.filter((e) => date >= e.starts && date <= (e.ends || e.starts));

// weekly and monthly averages of one kind of animal. Only the statuses asked for are counted.
function priceSummary(prices, { category, market = '', side = 'sell', statuses = ['verified'] }) {
  const rows = prices.filter((p) => p.category === category && (!market || p.market_id === market) && statuses.includes(p.status) && Number(p[side]) > 0);
  const group = (key) => {
    const out = new Map();
    for (const p of rows) {
      const k = key(p.seen_on), g = out.get(k) || { key: k, sum: 0, count: 0, min: Infinity, max: 0 };
      const v = Number(p[side]);
      g.sum += v; g.count += 1; g.min = Math.min(g.min, v); g.max = Math.max(g.max, v);
      out.set(k, g);
    }
    return [...out.values()].sort((a, b) => a.key.localeCompare(b.key)).map((g) => ({ ...g, avg: Math.round(g.sum / g.count) }));
  };
  const weeks = group(weekStart), months = group((d) => d.slice(0, 7));
  const current = weeks.at(-1) || null;
  // "previous week" means the calendar week just before, not simply the last one with a price
  const previous = current ? weeks.find((w) => w.key === iso(at(current.key) - 7 * DAY)) || null : null;
  const diff = current && previous ? current.avg - previous.avg : null;
  return { rows: rows.length, weeks, months, current, previous, diff, pct: diff === null ? null : Math.round((diff / previous.avg) * 1000) / 10 };
}

// straight-line distance, km
function km(a, b) {
  const r = Math.PI / 180, h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// "32.98, 70.60", or a pasted Google Maps address containing the point
function readPoint(text) {
  const t = String(text || '').trim();
  const m = t.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) || t.match(/[?&](?:q|query|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/) || t.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 } : null;
}

// share of a route that is on numbered roads (highways), from 0 to 1
function numberedShare(route) {
  const steps = (route.legs || []).flatMap((l) => l.steps || []);
  const total = steps.reduce((s, x) => s + x.distance, 0);
  return total ? steps.filter((x) => x.ref).reduce((s, x) => s + x.distance, 0) / total : 0;
}
// choose among the routes the service offered
function pickRoutes(routes) {
  if (!routes.length) return [];
  const best = (score) => routes.reduce((a, b) => (score(b) < score(a) ? b : a));
  const picks = [['Fastest', best((r) => r.duration)], ['Shortest', best((r) => r.distance)]];
  if (routes.some((r) => numberedShare(r) > 0)) picks.push(['Most main road', best((r) => -numberedShare(r))]);
  return routes.map((route, i) => ({ route, labels: picks.filter(([, r]) => r === route).map(([t]) => t), name: `Route ${i + 1}` }));
}

const roadName = (step) => [step.ref, step.name].filter(Boolean).join(' · ') || 'a road with no name on the map';
function stepText(step) {
  const { type, modifier = '', exit } = step.maneuver, on = roadName(step);
  const turn = modifier === 'uturn' ? 'Make a U-turn' : modifier === 'straight' ? 'Go straight' : 'Turn ' + modifier;
  if (type === 'depart') return `Start on ${on}`;
  if (type === 'arrive') return 'You have arrived';
  if (type === 'roundabout' || type === 'rotary') return `At the roundabout take exit ${exit || ''} to ${on}`;
  if (type === 'fork') return `Keep ${modifier || 'ahead'} on ${on}`;
  if (type === 'merge') return `Join ${on}`;
  if (type === 'on ramp' || type === 'off ramp') return `Take the ramp to ${on}`;
  if (type === 'end of road') return `At the end of the road ${turn.toLowerCase()} to ${on}`;
  if (type === 'new name' || type === 'continue' || type === 'notification') return modifier && modifier !== 'straight' ? `${turn} to stay on ${on}` : `Continue on ${on}`;
  return `${turn} onto ${on}`;
}
const duration = (s) => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

// map tile arithmetic (256 px tiles)
const toPixel = ({ lat, lng }, z) => {
  const size = 256 * 2 ** z, s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size };
};
const toPoint = ({ x, y }, z) => {
  const size = 256 * 2 ** z, n = Math.PI - (2 * Math.PI * y) / size;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng: (x / size) * 360 - 180 };
};
// the closest zoom at which all points fit in the box
function fitView(points, width, height) {
  const lats = points.map((p) => p.lat), lngs = points.map((p) => p.lng);
  const centre = { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lng: (Math.min(...lngs) + Math.max(...lngs)) / 2 };
  let z = 14;
  for (; z > 4; z--) {
    const px = points.map((p) => toPixel(p, z));
    if (Math.max(...px.map((p) => p.x)) - Math.min(...px.map((p) => p.x)) < width - 60 && Math.max(...px.map((p) => p.y)) - Math.min(...px.map((p) => p.y)) < height - 60) break;
  }
  return { centre, z };
}
