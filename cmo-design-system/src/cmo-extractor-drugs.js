/*!
 * CMO Clinical Extractor — farmacoterapia (v1.0.0). Sin dependencias, red ni DOM.
 * Reconoce principios activos, marcas habituales en España, abreviaturas y asociaciones a dosis fija;
 * extrae dosis, pauta, vía y forma; distingue medicación activa / suspendida / prevista / no tomada / alergia;
 * detecta duplicidades de registro y cambios; y cuenta SEPARADAMENTE medicamentos, principios activos y formas.
 *
 * NO deduce diagnósticos a partir de un medicamento. La «clase» es solo informativa (no se usa para atribuir enfermedad).
 * NO contiene listados de riesgo (ISMP, fármacos que empeoran una patología…): los aporta cada adaptador.
 */
import { contextOf, evidenceOf, confidenceOf, parseDates, toNumber, evalWindow } from './cmo-extractor-core.js';
import { NUM_PATTERN } from './cmo-extractor-lexicon.js';

export const DRUG_DICTIONARY_VERSION = '1.0.0';
export const DRUG_DICTIONARY_STATUS = '[PENDIENTE: revisión por farmacéutico de hospital] Diccionario inicial ampliable; no exhaustivo. Una marca o principio no incluido NO se interpreta como ausencia de tratamiento.';

// id | clase informativa | alias (principio y abreviaturas) | marcas (España) | componentes (ids, si es asociación a dosis fija)
const T = `
metformina|biguanida|metformina,metformina clorhidrato|dianben,metformina cinfa|
glibenclamida|sulfonilurea|glibenclamida|daonil,euglucon|
gliclazida|sulfonilurea|gliclazida|diamicron|
glimepirida|sulfonilurea|glimepirida|amaryl|
repaglinida|glinida|repaglinida|novonorm|
pioglitazona|glitazona|pioglitazona|actos|
sitagliptina|iDPP4|sitagliptina|januvia,xelevia|
vildagliptina|iDPP4|vildagliptina|galvus|
linagliptina|iDPP4|linagliptina|trajenta|
saxagliptina|iDPP4|saxagliptina|onglyza|
empagliflozina|iSGLT2|empagliflozina|jardiance|
dapagliflozina|iSGLT2|dapagliflozina|forxiga|
canagliflozina|iSGLT2|canagliflozina|invokana|
semaglutida|aGLP1|semaglutida|ozempic,rybelsus,wegovy|
liraglutida|aGLP1|liraglutida|victoza,saxenda|
dulaglutida|aGLP1|dulaglutida|trulicity|
insulina|insulina|insulina,insulina glargina,insulina degludec,insulina detemir,insulina aspart,insulina lispro,insulina glulisina,insulina nph,insulina rapida|lantus,toujeo,abasaglar,semglee,tresiba,levemir,novorapid,fiasp,humalog,apidra,humulina,insulatard|
enalapril|IECA|enalapril|renitec,enalapril cinfa|
ramipril|IECA|ramipril|cardiopril,trianal,acovil|
lisinopril|IECA|lisinopril|zestril|
captopril|IECA|captopril|capoten|
perindopril|IECA|perindopril|coversyl|
losartan|ARA2|losartan,losartan potasico|cozaar|
valsartan|ARA2|valsartan|diovan|
irbesartan|ARA2|irbesartan|karvea,aprovel|
candesartan|ARA2|candesartan|atacand,blopress|
telmisartan|ARA2|telmisartan|micardis,pritor|
olmesartan|ARA2|olmesartan|openvas,olmetec|
sacubitrilo|ARNI|sacubitrilo||
entresto|ARNI||entresto|sacubitrilo+valsartan
amlodipino|antagonista del calcio|amlodipino|norvas|
nifedipino|antagonista del calcio|nifedipino|adalat|
diltiazem|antagonista del calcio|diltiazem|masdil,dinisor|
verapamilo|antagonista del calcio|verapamilo|manidon|
atenolol|betabloqueante|atenolol|tenormin|
bisoprolol|betabloqueante|bisoprolol|emconcor,concor|
carvedilol|betabloqueante|carvedilol|coropres|
metoprolol|betabloqueante|metoprolol|beloken,lopresor|
nebivolol|betabloqueante|nebivolol|lobivon,nebilet|
propranolol|betabloqueante|propranolol|sumial,sumial retard|
labetalol|betabloqueante|labetalol|trandate|
hidroclorotiazida|diuretico|hidroclorotiazida,hctz,htz|esidrex|
clortalidona|diuretico|clortalidona|hygroton|
indapamida|diuretico|indapamida|natrilix|
furosemida|diuretico|furosemida|seguril|
torasemida|diuretico|torasemida|dilutol|
espironolactona|antagonista mineralocorticoide|espironolactona|aldactone|
eplerenona|antagonista mineralocorticoide|eplerenona|inspra|
doxazosina|alfabloqueante|doxazosina|carduran|
digoxina|glucosido cardiaco|digoxina|digoxina boehringer|
amiodarona|antiarritmico|amiodarona|trangorex|
flecainida|antiarritmico|flecainida|apocard|
dronedarona|antiarritmico|dronedarona|multaq|
ivabradina|inhibidor if|ivabradina|procoralan|
ranolazina|antianginoso|ranolazina|ranexa|
atorvastatina|estatina|atorvastatina|cardyl,prevencor,zarator|
simvastatina|estatina|simvastatina|zocor,simvastatina cinfa|
rosuvastatina|estatina|rosuvastatina|crestor,provisacor|
pravastatina|estatina|pravastatina|pravaselect|
pitavastatina|estatina|pitavastatina|alipza|
ezetimiba|inhibidor absorcion colesterol|ezetimiba|ezetrol,absorcol|
fenofibrato|fibrato|fenofibrato|secalip,lipofin|
evolocumab|iPCSK9|evolocumab|repatha|
alirocumab|iPCSK9|alirocumab|praluent|
inclisiran|siRNA PCSK9|inclisiran|leqvio|
aas|antiagregante|aas,acido acetilsalicilico,acetilsalicilico|adiro,aspirina|
clopidogrel|antiagregante|clopidogrel|plavix,iscover|
ticagrelor|antiagregante|ticagrelor|brilique|
prasugrel|antiagregante|prasugrel|efient|
acenocumarol|antivitamina k|acenocumarol,sintrom,sintron|sintrom|
warfarina|antivitamina k|warfarina|aldocumar|
apixaban|ACOD|apixaban|eliquis|
rivaroxaban|ACOD|rivaroxaban|xarelto|
edoxaban|ACOD|edoxaban|lixiana|
dabigatran|ACOD|dabigatran|pradaxa|
enoxaparina|heparina de bajo peso molecular|enoxaparina|clexane|
salbutamol|SABA|salbutamol|ventolin|
terbutalina|SABA|terbutalina|terbasmin|
formoterol|LABA|formoterol|foradil,formatris|
salmeterol|LABA|salmeterol|serevent|
indacaterol|LABA|indacaterol|onbrez,hirobriz|
olodaterol|LABA|olodaterol|striverdi|
vilanterol|LABA|vilanterol||
tiotropio|LAMA|tiotropio,tiotropio bromuro|spiriva|
umeclidinio|LAMA|umeclidinio||
glicopirronio|LAMA|glicopirronio|seebri,tovanor|
aclidinio|LAMA|aclidinio|bretaris,eklira|
ipratropio|SAMA|ipratropio|atrovent|
budesonida|corticoide inhalado|budesonida|pulmicort,miflonil|
fluticasona|corticoide inhalado|fluticasona,fluticasona propionato,fluticasona furoato|flixotide,flixonase|
beclometasona|corticoide inhalado|beclometasona|qvar,becloforte|
mometasona|corticoide inhalado|mometasona|asmanex,nasonex|
ciclesonida|corticoide inhalado|ciclesonida|alvesco|
symbicort|asociacion inhalada||symbicort,rilast,bufomix,biresp|budesonida+formoterol
seretide|asociacion inhalada||seretide,anasma,inalacor,airflusal|salmeterol+fluticasona
foster|asociacion inhalada||foster,formodual,luforbec|beclometasona+formoterol
relvar|asociacion inhalada||relvar,revinty|vilanterol+fluticasona
trelegy|triple inhalada||trelegy|fluticasona+umeclidinio+vilanterol
trimbow|triple inhalada||trimbow|beclometasona+formoterol+glicopirronio
ultibro|LABA/LAMA||ultibro,ulunar,xoterna|indacaterol+glicopirronio
anoro|LABA/LAMA||anoro,laventair|umeclidinio+vilanterol
spiolto|LABA/LAMA||spiolto,yanimo|tiotropio+olodaterol
duaklir|LABA/LAMA||duaklir,brimica|aclidinio+formoterol
montelukast|antileucotrieno|montelukast|singulair,montelukast cinfa|
teofilina|metilxantina|teofilina|theo-dur,theolair|
roflumilast|iPDE4|roflumilast|daxas|
azitromicina|macrolido|azitromicina|zitromax|
omalizumab|biologico|omalizumab|xolair|
mepolizumab|biologico|mepolizumab|nucala|
benralizumab|biologico|benralizumab|fasenra|
reslizumab|biologico|reslizumab|cinqaero|
dupilumab|biologico|dupilumab|dupixent|
tezepelumab|biologico|tezepelumab|tezspire|
pirfenidona|antifibrotico|pirfenidona|esbriet,pirfenidona cinfa|
nintedanib|antifibrotico|nintedanib|ofev|
ivacaftor|modulador CFTR|ivacaftor|kalydeco|
kaftrio|modulador CFTR||kaftrio|elexacaftor+tezacaftor+ivacaftor
tobramicina|aminoglucosido|tobramicina|tobi,bramitob|
dornasa|mucolitico|dornasa alfa,dornasa|pulmozyme|
sertralina|ISRS|sertralina|besitran,aremis|
escitalopram|ISRS|escitalopram|cipralex,esertia|
citalopram|ISRS|citalopram|seropram|
fluoxetina|ISRS|fluoxetina|prozac|
paroxetina|ISRS|paroxetina|seroxat,motivan|
venlafaxina|IRSN|venlafaxina|vandral,dobupal|
duloxetina|IRSN|duloxetina|cymbalta,xeristar|
mirtazapina|antidepresivo|mirtazapina|rexer,rexer flas|
trazodona|antidepresivo|trazodona|deprax|
amitriptilina|triciclico|amitriptilina|tryptizol|
lorazepam|benzodiacepina|lorazepam|orfidal|
diazepam|benzodiacepina|diazepam|valium|
alprazolam|benzodiacepina|alprazolam|trankimazin|
lormetazepam|benzodiacepina|lormetazepam|noctamid|
clonazepam|benzodiacepina|clonazepam|rivotril|
zolpidem|hipnotico|zolpidem|dalparan,stilnox|
quetiapina|antipsicotico|quetiapina|seroquel|
olanzapina|antipsicotico|olanzapina|zyprexa|
risperidona|antipsicotico|risperidona|risperdal|
aripiprazol|antipsicotico|aripiprazol|abilify|
haloperidol|antipsicotico|haloperidol|haloperidol|
litio|estabilizador|litio|plenur|
valproato|antiepileptico|valproato,acido valproico|depakine|
lamotrigina|antiepileptico|lamotrigina|lamictal|
levetiracetam|antiepileptico|levetiracetam|keppra|
carbamazepina|antiepileptico|carbamazepina|tegretol|
topiramato|antiepileptico|topiramato|topamax|
gabapentina|antiepileptico|gabapentina|neurontin|
pregabalina|antiepileptico|pregabalina|lyrica|
donepezilo|anticolinesterasico|donepezilo|aricept|
memantina|antidemencia|memantina|ebixa,axura|
paracetamol|analgesico|paracetamol|gelocatil,termalgin,efferalgan|
ibuprofeno|aine|ibuprofeno|dalsy,espidifen,neobrufen|
naproxeno|aine|naproxeno|naprosyn|
diclofenaco|aine|diclofenaco|voltaren|
dexketoprofeno|aine|dexketoprofeno|enantyum|
celecoxib|aine|celecoxib|celebrex|
etoricoxib|aine|etoricoxib|arcoxia|
metamizol|analgesico|metamizol|nolotil|
tramadol|opioide|tramadol|adolonta,tramadol cinfa|
tapentadol|opioide|tapentadol|palexia|
oxicodona|opioide|oxicodona|oxycontin,targin|
morfina|opioide|morfina|sevredol,mst|
fentanilo|opioide|fentanilo|durogesic,actiq|
buprenorfina|opioide|buprenorfina|transtec|
prednisona|corticoide sistemico|prednisona|dacortin|
prednisolona|corticoide sistemico|prednisolona|estilsona|
metilprednisolona|corticoide sistemico|metilprednisolona|urbason|
deflazacort|corticoide sistemico|deflazacort|zamene,dezacor|
dexametasona|corticoide sistemico|dexametasona|fortecortin|
omeprazol|IBP|omeprazol|losec,mopral|
pantoprazol|IBP|pantoprazol|pantecta,anagastra|
esomeprazol|IBP|esomeprazol|nexium|
lansoprazol|IBP|lansoprazol|opiren|
levotiroxina|hormona tiroidea|levotiroxina|eutirox,levothroid|
alopurinol|hipouricemiante|alopurinol|zyloric|
febuxostat|hipouricemiante|febuxostat|adenuric|
colchicina|antigotoso|colchicina|colchimax|
colecalciferol|vitamina d|colecalciferol,vitamina d|vitamina d3,hidroferol|
alendronato|bifosfonato|alendronato|fosamax|
denosumab|antirresortivo|denosumab|prolia,xgeva|
tamsulosina|alfabloqueante|tamsulosina|omnic,urolosin|
finasterida|inhibidor 5 alfa reductasa|finasterida|proscar|
metotrexato|FAME|metotrexato,mtx|metoject,imeth|
leflunomida|FAME|leflunomida|arava|
hidroxicloroquina|FAME|hidroxicloroquina|dolquine|
sulfasalazina|FAME|sulfasalazina|salazopyrina|
azatioprina|inmunosupresor|azatioprina|imurel|
micofenolato|inmunosupresor|micofenolato|cellcept,myfortic|
ciclosporina|inmunosupresor|ciclosporina|sandimmun,neoral|
tacrolimus|inmunosupresor|tacrolimus|prograf,advagraf|
adalimumab|anti-TNF|adalimumab|humira,amgevita,hyrimoz,idacio,hulio,yuflyma|
etanercept|anti-TNF|etanercept|enbrel,benepali|
infliximab|anti-TNF|infliximab|remicade,remsima,inflectra,flixabi|
certolizumab|anti-TNF|certolizumab|cimzia|
golimumab|anti-TNF|golimumab|simponi|
tocilizumab|anti-IL6|tocilizumab|roactemra|
secukinumab|anti-IL17|secukinumab|cosentyx|
ixekizumab|anti-IL17|ixekizumab|taltz|
ustekinumab|anti-IL12/23|ustekinumab|stelara|
guselkumab|anti-IL23|guselkumab|tremfya|
risankizumab|anti-IL23|risankizumab|skyrizi|
vedolizumab|anti-integrina|vedolizumab|entyvio|
abatacept|modulador coestimulacion|abatacept|orencia|
rituximab|anti-CD20|rituximab|mabthera,truxima,rixathon|
tofacitinib|JAK|tofacitinib|xeljanz|
baricitinib|JAK|baricitinib|olumiant|
upadacitinib|JAK|upadacitinib|rinvoq|
apremilast|iPDE4|apremilast|otezla|
interferon beta|EM|interferon beta,interferon|avonex,rebif,betaferon,plegridy|
glatiramero|EM|glatiramero|copaxone,glatiramero mylan|
teriflunomida|EM|teriflunomida|aubagio|
dimetilfumarato|EM|dimetilfumarato|tecfidera|
fingolimod|EM|fingolimod|gilenya|
siponimod|EM|siponimod|mayzent|
ozanimod|EM|ozanimod|zeposia|
natalizumab|EM|natalizumab|tysabri|
ocrelizumab|EM|ocrelizumab|ocrevus|
ofatumumab|EM|ofatumumab|kesimpta|
cladribina|EM|cladribina|mavenclad|
alemtuzumab|EM|alemtuzumab|lemtrada
ublituximab|anti-CD20|ublituximab|briumvi
ponesimod|EM|ponesimod|ponvory
mitoxantrona|antineoplásico|mitoxantrona|
biktarvy|TAR||biktarvy|bictegravir+emtricitabina+tenofovir alafenamida
dolutegravir|TAR|dolutegravir|tivicay|
dovato|TAR||dovato|dolutegravir+lamivudina
triumeq|TAR||triumeq|abacavir+dolutegravir+lamivudina
juluca|TAR||juluca|dolutegravir+rilpivirina
genvoya|TAR||genvoya|elvitegravir+cobicistat+emtricitabina+tenofovir alafenamida
descovy|TAR||descovy|emtricitabina+tenofovir alafenamida
truvada|TAR||truvada|emtricitabina+tenofovir disoproxilo
delstrigo|TAR||delstrigo|doravirina+lamivudina+tenofovir disoproxilo
doravirina|TAR|doravirina|pifeltro|
rilpivirina|TAR|rilpivirina|edurant|
rezolsta|TAR||rezolsta|darunavir+cobicistat
symtuza|TAR||symtuza|darunavir+cobicistat+emtricitabina+tenofovir alafenamida
raltegravir|TAR|raltegravir|isentress|
cabotegravir|TAR|cabotegravir|vocabria,apretude|
lenacapavir|TAR|lenacapavir|sunlenca|
epclusa|VHC||epclusa|sofosbuvir+velpatasvir
maviret|VHC||maviret|glecaprevir+pibrentasvir
entecavir|VHB|entecavir|baraclude|
tenofovir disoproxilo|VHB/TAR|tenofovir,tenofovir disoproxilo|viread|
vemlidy|VHB||vemlidy|tenofovir alafenamida
bulevirtida|VHD|bulevirtida|hepcludex|
capecitabina|antineoplasico|capecitabina|xeloda|
imatinib|ITK|imatinib|glivec|
osimertinib|ITK|osimertinib|tagrisso|
pembrolizumab|inmunoterapia|pembrolizumab|keytruda|
nivolumab|inmunoterapia|nivolumab|opdivo|
trastuzumab|anticuerpo monoclonal|trastuzumab|herceptin|
bevacizumab|anticuerpo monoclonal|bevacizumab|avastin|
lenalidomida|inmunomodulador|lenalidomida|revlimid|
bortezomib|inhibidor proteasoma|bortezomib|velcade|
ibrutinib|ITK|ibrutinib|imbruvica|
venetoclax|iBCL2|venetoclax|venclyxto|
abiraterona|hormonoterapia|abiraterona|zytiga|
enzalutamida|hormonoterapia|enzalutamida|xtandi|
palbociclib|iCDK4/6|palbociclib|ibrance|
tamoxifeno|hormonoterapia|tamoxifeno|nolvadex|
letrozol|hormonoterapia|letrozol|femara|
anastrozol|hormonoterapia|anastrozol|arimidex|
erenumab|anti-CGRP|erenumab|aimovig|
fremanezumab|anti-CGRP|fremanezumab|ajovy|
galcanezumab|anti-CGRP|galcanezumab|emgality|
eptinezumab|anti-CGRP|eptinezumab|vyepti|
sumatriptan|triptan|sumatriptan|imigran|
rizatriptan|triptan|rizatriptan|maxalt|
zolmitriptan|triptan|zolmitriptan|zomig|
eletriptan|triptan|eletriptan|relpax|
almotriptan|triptan|almotriptan|almogran|
naratriptan|triptan|naratriptan|naramig|
flunarizina|preventivo migrana|flunarizina|sibelium|
atogepant|gepante|atogepant|aquipta|
rimegepant|gepante|rimegepant|vydura|
onabotulinumtoxina|toxina botulinica|onabotulinumtoxina,toxina botulinica|botox|
emicizumab|hemofilia|emicizumab|hemlibra|
nusinersen|rara|nusinersen|spinraza|
risdiplam|rara|risdiplam|evrysdi|
migalastat|rara|migalastat|galafold|
eculizumab|rara|eculizumab|soliris|
ravulizumab|rara|ravulizumab|ultomiris|
burosumab|rara|burosumab|crysvita|
`;

/** @returns {Array<{id,class,aliases:string[],brands:string[],components:string[]|null}>} */
export const DRUGS = Object.freeze(T.trim().split('\n').map(line => {
  const [id, cls, aliases, brands, comps] = line.split('|');
  return Object.freeze({ id, class: cls, aliases: (aliases || '').split(',').filter(Boolean), brands: (brands || '').split(',').filter(Boolean), components: comps ? comps.split('+') : null });
}));

const BY_ID = new Map(DRUGS.map(d => [d.id, d]));
export const drugById = id => BY_ID.get(id) || null;

let COMPILED = null;
function compile() {
  if (COMPILED) return COMPILED;
  const map = new Map(); // alias normalizado → {drug, brand:boolean}
  for (const d of DRUGS) {
    map.set(d.id, { drug: d, brand: false });
    for (const a of d.aliases) map.set(a, { drug: d, brand: false });
    for (const b of d.brands) if (!/\(/.test(b)) map.set(b, { drug: d, brand: true });
  }
  const keys = [...map.keys()].sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
  // «mst», «aas», «htz»…: solo con límites de palabra estrictos
  COMPILED = { map, re: new RegExp(`(?<![a-z0-9])(?:${keys.join('|')})(?![a-z0-9])`, 'g') };
  return COMPILED;
}
/** Principios activos y marcas ≥ 8 letras: vocabulario para la corrección tipográfica. */
export const drugVocabulary = () => [...compile().map.keys()].filter(k => k.length >= 8 && !/\s/.test(k));

const ALLERGY_CUE = /(alergi[ac]o?s?\s+a|alergia|intolerancia\s+a|intolerante\s+a|reaccion\s+(?:adversa\s+)?a|hipersensibilidad\s+a|rams?\s*:?|anafilaxia\s+(?:a|por)|contraindicad[oa]|no\s+tolera)\s*(?:[a-z]+\s*){0,3}$/;
const DOSE = new RegExp(`(\\d+(?:[.,]\\d+)?(?:\\s*\\/\\s*\\d+(?:[.,]\\d+)?)*)\\s*(mg\\/ml|mg\\/kg|mg|g|mcg|ug|ui|u\\.i\\.|ml|gotas|%|comprimidos?|comp|capsulas?|caps|puffs?|pulsaciones|inhalaciones|parches?|amp|viales?|plumas?|jeringas?)(?![a-z])`);
const FREQ = [
  [/cada\s+(\d+|una|dos|tres|cuatro|seis|ocho|doce)\s*(horas?|h|dias?|semanas?|meses|mes)\b/, 'every'], [/\bc\/\s*(\d+)\s*h\b/, 'everyh'], [/\b(\d)\s*-\s*(\d)\s*-\s*(\d)(?:\s*-\s*(\d))?\b/, 'pattern'],
  [/(\d+|una|dos|tres|cuatro)\s+vec(?:es)?\s*(?:al|por|\/)\s*(dia|semana|mes)/, 'times'], [/\b(?:1|una)\s+vez\s+(?:al|por|\/)\s*(dia|semana|mes)/, 'once'],
  [/\b(diari[oa]|semanal(?:mente)?|quincenal|mensual(?:mente)?|trimestral|anual|nocturn[oa]|a\s+diario)\b/, 'word'], [/\b(?:por|en)\s+la\s+(manana|noche|tarde)\b|\ben\s+(desayuno|comida|cena)\b/, 'moment'], [/\b(bid|tid|qd|qid)\b/, 'abbr']
];
const ROUTE = /\b(via\s+oral|vo|oral|sc|subcutane[oa]|iv|intravenos[oa]|im|intramuscular|inhalad[oa]|inh|nebuliz[a-z]*|topic[oa]|transdermic[oa]|sublingual|oftalmic[oa]|nasal|rectal)\b/;
const FORM = /\b(comprimidos?|comp|capsulas?|caps|solucion|jarabe|pluma|jeringa|inhalador|polvo\s+seco|cartucho|parche|gotas|suspension|sobres?|vial|ampolla|colirio|spray|aerosol|crema|pomada|gel|liofilizado)\b/;
const PRN = /\b(si\s+precisa|a\s+demanda|de\s+rescate|rescate|puntual(?:mente)?|pauta\s+corta|durante\s+\d+\s+dias|ciclo\s+corto|si\s+dolor|sos|en\s+caso\s+de|segun\s+necesidad|prn|ocasional(?:mente)?|cuando\s+precisa)\b/;
const CHRONIC = /\b(cronic[oa]|habitual|de\s+base|a\s+diario|desde\s+hace\s+(?:\w+\s+)?anos|de\s+mantenimiento|mantenimiento|continuo|continua)\b/;
const CHANGE_SWITCH = /\b(?:cambia(?:do)?|cambio|sustituye|sustituido|rota(?:cion)?|switch|pasa)\s+(?:de\s+)?(?:el\s+)?([a-z][a-z ]{3,28}?)\s+(?:por|a)\s+([a-z][a-z ]{3,28})/;
const CHANGE_DOSE = /\b(aument(?:a|ar|o|ada)|increment(?:a|ar|o|ada)|sub(?:e|ir)|reduc(?:e|ir|ida)|disminu(?:ye|ir|ida)|baj(?:a|ar)|ajust(?:a|ar|e)|escal(?:a|ar))\b[^.;]{0,25}\bdosis\b/;

function parseRegimen(s) {
  const out = { dose: null, doseUnit: null, frequency: null, route: null, form: null, regimen: 'unknown' };
  const d = DOSE.exec(s); if (d) { out.dose = d[1].replace(/\s+/g, ''); out.doseUnit = d[2]; }
  for (const [re] of FREQ) { const m = re.exec(s); if (m) { out.frequency = m[0].replace(/\s+/g, ' ').trim(); break; } }
  const r = ROUTE.exec(s); if (r) out.route = r[1].replace(/^via\s+/, '');
  const f = FORM.exec(s); if (f) out.form = f[1].replace(/s$/, '');
  if (PRN.test(s)) out.regimen = 'prn'; else if (CHRONIC.test(s)) out.regimen = 'chronic';
  return out;
}

/**
 * Extrae la medicación del documento preparado.
 * @returns {{entries, principles, changes, duplicates, counts, stated, warnings}}
 */
export function extractMedications(doc, { referenceDate = null, extraBlockers = [] } = {}) {
  const { map, re } = compile(); re.lastIndex = 0;
  const hits = []; for (const m of doc.t.matchAll(re)) hits.push({ start: m.index, end: m.index + m[0].length, alias: m[0].replace(/\s+/g, ' '), ...map.get(m[0].replace(/\s+/g, ' ')) });
  // «aas»/«mst» etc. dentro de otra palabra ya quedan excluidos por los límites.
  const entries = [];
  hits.forEach((h, i) => {
    if (!h.drug) return;
    const blockers = [...hits.filter((_, j) => j !== i), ...extraBlockers];
    const ctx = contextOf(doc, h.start, h.end, { blockers, referenceDate });
    const sentT = doc.t.slice(ctx.sentence.start, ctx.sentence.end);
    const next = hits[i + 1]; const limit = Math.min(ctx.sentence.end, next && next.start > h.end ? next.start : ctx.sentence.end, h.end + 90);
    const tail = doc.t.slice(h.end, limit);
    const preText = doc.t.slice(ctx.sentence.start, h.start);
    let status = 'active'; const reasons = [];
    if (ctx.section === 'allergy' || ALLERGY_CUE.test(preText)) { status = 'allergy'; reasons.push('alergia/intolerancia (no es tratamiento)'); }
    else if (ctx.family) { status = 'family'; reasons.push('atribuido a un familiar'); }
    else if (ctx.noInfo) { status = 'noinfo'; reasons.push('falta de información'); }
    else if (ctx.uncertain) { status = 'uncertain'; reasons.push('incertidumbre'); }
    else if (ctx.negated) { status = 'negated'; reasons.push(`no se administra: ${ctx.negationTrigger}`); }
    else if (ctx.suspended || ctx.resolved) { status = 'suspended'; reasons.push('suspendido/retirado'); }
    else if (ctx.planned || ctx.section === 'plan') { status = 'planned'; reasons.push('previsto o propuesto'); }
    else if (ctx.historical) { status = 'previous'; reasons.push('tratamiento previo'); }
    const regimen = parseRegimen(tail);
    const comps = h.drug.components ? h.drug.components : [h.drug.id];
    const codes = ['E1', ctx.cues.length ? 'T0' : 'T1']; if (doc.repairs.some(r => r.rawStart <= h.start && r.rawEnd >= h.start)) codes.push('F1');
    entries.push({
      principles: comps, product: h.alias, productId: h.drug.id, brand: h.brand, fixedDose: !!h.drug.components, class: h.drug.class,
      status, reasons, ...regimen, date: ctx.date, dateWindow: ctx.date ? evalWindow(ctx.date, 6, referenceDate) : 'unknown',
      cues: ctx.cues, evidence: evidenceOf(doc, h.start, h.end, ctx), start: h.start, end: h.end, sentenceId: ctx.sentence.id,
      confidence: confidenceOf({ codes }), section: ctx.section
    });
  });

  // Cambios de tratamiento (cambio de fármaco, ajuste de dosis, inicio, retirada)
  const changes = [];
  for (const s of doc.sentences) {
    const txt = doc.t.slice(s.start, s.end);
    const mm = CHANGE_SWITCH.exec(txt);
    if (mm) { const ds = parseDates(txt); changes.push({ type: 'switch', from: mm[1].trim(), to: mm[2].trim(), date: ds[0] || null, evidence: doc.raw.slice(...doc.toRaw(s.start, s.end)).trim() }); continue; }
    if (CHANGE_DOSE.test(txt)) { const ds = parseDates(txt); changes.push({ type: 'dose', date: ds[0] || null, evidence: doc.raw.slice(...doc.toRaw(s.start, s.end)).trim() }); }
  }
  for (const e of entries) {
    if (e.status === 'suspended') changes.push({ type: 'stop', principles: e.principles, date: e.date, evidence: e.evidence.text });
    if (e.status === 'planned') changes.push({ type: 'start-planned', principles: e.principles, date: e.date, evidence: e.evidence.text });
  }

  // Duplicidades de registro: mismo conjunto de principios, mismo estado, más de una línea.
  const duplicates = []; const byKey = new Map();
  for (const e of entries.filter(x => x.status === 'active')) { const k = [...e.principles].sort().join('+'); (byKey.get(k) || byKey.set(k, []).get(k)).push(e); }
  for (const [k, list] of byKey) if (list.length > 1) {
    const doses = new Set(list.map(e => `${e.dose || '?'}|${e.frequency || '?'}`)); const known = [...doses].filter(d => !d.startsWith('?|?'));
    duplicates.push({ principles: k.split('+'), count: list.length, conflicting: new Set(known).size > 1, items: list.map(e => ({ product: e.product, dose: e.dose, frequency: e.frequency, evidence: e.evidence })) });
  }

  // Recuentos: medicamentos ≠ principios activos ≠ formas farmacéuticas.
  const active = entries.filter(e => e.status === 'active');
  const uniq = a => [...new Set(a)];
  const activePrinciples = uniq(active.flatMap(e => e.principles));
  const counts = {
    activePrinciples: activePrinciples.length, activeMedicines: uniq(active.map(e => [...e.principles].sort().join('+'))).length,
    activeForms: uniq(active.filter(e => e.form).map(e => e.form)).length, activeEntries: active.length,
    chronicPrinciples: uniq(active.filter(e => e.regimen === 'chronic').flatMap(e => e.principles)).length,
    prnPrinciples: uniq(active.filter(e => e.regimen === 'prn').flatMap(e => e.principles)).length,
    regimenUndetermined: uniq(active.filter(e => e.regimen === 'unknown').flatMap(e => e.principles)).length,
    suspended: uniq(entries.filter(e => e.status === 'suspended').flatMap(e => e.principles)).length, planned: uniq(entries.filter(e => e.status === 'planned').flatMap(e => e.principles)).length,
    definitions: 'activePrinciples = principios activos distintos (asociaciones a dosis fija expandidas); activeMedicines = combinaciones distintas (una asociación = 1 medicamento); activeForms = formas farmacéuticas distintas con forma indicada'
  };

  // Recuento declarado en el texto («toma 8 medicamentos»).
  const stated = [];
  for (const m of doc.t.matchAll(new RegExp(`\\b(?:toma|tomando|polimedicad[oa]\\s+con|en\\s+tratamiento\\s+con|total\\s+de|con|recibe|pauta)\\s+(?:un\\s+total\\s+de\\s+)?${NUM_PATTERN}\\s+(medicamentos|farmacos|principios\\s+activos|pa|tratamientos|fármacos)\\b`, 'g'))) {
    const n = toNumber(m[1]); if (n !== null) { const ctx = contextOf(doc, m.index, m.index + m[0].length, { referenceDate }); stated.push({ n, unit: /principios|pa/.test(m[2]) ? 'principios activos' : 'medicamentos', negated: ctx.negated, family: ctx.family, evidence: evidenceOf(doc, m.index, m.index + m[0].length, ctx) }); }
  }
  const warnings = [];
  for (const s of stated) { const c = s.unit === 'principios activos' ? counts.activePrinciples : counts.activeMedicines; if (counts.activeEntries && c !== s.n) warnings.push(`Recuento declarado (${s.n} ${s.unit}) distinto del detectado (${c}): revise la lista.`); }
  if (duplicates.some(d => d.conflicting)) warnings.push('Misma sustancia con pautas distintas en el texto: posible duplicidad de registro o cambio de pauta.');
  return { entries, principles: activePrinciples, changes, duplicates, counts, stated, warnings, dictionaryVersion: DRUG_DICTIONARY_VERSION };
}
