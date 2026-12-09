'use strict';
/* ---------------- modello carta ---------------- */
const DEF0=()=>({v:1,id:null,name:'Drago della Forgia',cost:'{3}{R}{R}',type:'Creatura — Drago',
  rules:'Volare, rapidità\nQuando ~ entra nel campo di battaglia, infligge 3 danni a qualsiasi bersaglio.\n{R}: ~ prende +1/+0 fino alla fine del turno.',
  flavor:'«Il metallo ricorda ogni colpo di martello.»',pt:'5/4',loyalty:'4',
  layout:'normal',style:'modern',colors:['R'],frame:'auto',legendary:false,nyx:false,snow:false,devoid:false,foil:false,border:'black',rounded:false,
  rarity:'rare',setCode:'',setSymbol:'',setTint:true,
  art:'',artZoom:1,artX:0,artY:0,artBox:{x:'',y:'',w:'',h:''},
  artist:'Nome Artista',collector:'001/250',lang:'IT',copyright:'',proxy:true,
  nameFont:'Cinzel',textFont:'Crimson Pro',nameScale:1,textMax:38,textAlign:'left',remIt:true,symStyle:'scryfall',
  ov:{frame:'',pin:'',bar:'',box:'',ink:'',title:'',info:''},
  abilities:[{cost:'+1',text:'Pesca una carta.'},{cost:'−2',text:'~ infligge 3 danni a qualsiasi bersaglio.'},{cost:'−7',text:'Ottieni un emblema con «Le creature che controlli hanno volare e rapidità.»'}],
  chapters:[{n:'I',text:'Ogni avversario scarta una carta.'},{n:'II',text:'Pesca due carte.'},{n:'III',text:'Fai ritornare in mano al suo proprietario una creatura bersaglio.'}],
  sagaRem:'(Quando questa Saga entra e dopo la tua acquisizione, aggiungi un segnalino sapere. Sacrificala dopo III.)',
  adv:{name:'Soffio Rovente',cost:'{1}{R}',type:'Istantaneo — Avventura',rules:'Soffio Rovente infligge 2 danni a una creatura bersaglio. (Poi esilia questa carta. Potrai lanciare la creatura più tardi dall\'esilio.)'},
  boxAlpha:.82,watermark:'',wmAlpha:.15,overlay:'',overlayMode:'over',presetId:'',layerOn:{},backId:'',defense:'5',mdfc:false,mdfcText:'',flip:{name:'Lato capovolto',type:'Creatura leggendaria — Spirito',rules:'Volare',pt:'4/4'},
  levels:[{cost:'{1}{R}',n:'2',text:'Le creature che controlli prendono +1/+0.'},{cost:'{3}{R}',n:'3',text:'All\'inizio del tuo combattimento, crea una pedina creatura Goblin 1/1 rossa.'}],
  lvl:[{range:'1-3',text:'Volare',pt:'4/4'},{range:'4+',text:'Volare, travolgere',pt:'6/6'}],
  split:{name:'Ghiaccio Rovente',cost:'{1}{U}',type:'Istantaneo',rules:'TAPpa un permanente bersaglio.\nPesca una carta.',flavor:'',art:'',artZoom:1}});
let _defEN=null;
const DEF=()=>LANG==='en'?JSON.parse(_defEN||(_defEN=JSON.stringify(deepT(DEF0())))):DEF0();
function mergeCard(d){const b=DEF();return Object.assign(b,d||{},{ov:{...b.ov,...(d?.ov||{})},adv:{...b.adv,...(d?.adv||{})},artBox:{...b.artBox,...(d?.artBox||{})},
  layerOn:{...(d?.layerOn||{})},split:{...b.split,...(d?.split||{})},flip:{...b.flip,...(d?.flip||{})},levels:Array.isArray(d?.levels)?d.levels:b.levels,lvl:Array.isArray(d?.lvl)?d.lvl:b.lvl,abilities:Array.isArray(d?.abilities)?d.abilities:b.abilities,chapters:Array.isArray(d?.chapters)?d.chapters:b.chapters,colors:Array.isArray(d?.colors)?d.colors:b.colors});}
