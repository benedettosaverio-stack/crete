// Données, calculs de charge et périodisation. Aucun affichage ici.
const SP={run:'Course',bike:'Vélo',swim:'Natation',force:'Muscu',autre:'Autre sport',comp:'Compétition',repos:'Repos'};
const JO=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'],JL=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const TYPES={semi:'Semi-marathon',marathon:'Marathon','10k':'5 ou 10 km','70.3':'Triathlon 70.3',ironman:'Ironman',olympique:'Triathlon olympique',sprint:'Triathlon sprint',hyrox:'HYROX',velo:'Cyclosportive',trail:'Trail',force:'Prise de force',muscle:'Prise de muscle',autre:'Autre sport',forme:'Forme générale'},SANS=['forme','force','muscle'];
const p2=n=>String(n).padStart(2,'0'),D=s=>new Date(s+'T12:00:00'),S=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const plus=(s,n)=>{const d=D(s);d.setDate(d.getDate()+n);return S(d)},auj=()=>S(new Date()),wd=s=>(D(s).getDay()+6)%7,lundi=s=>plus(s,-wd(s)),ecart=(a,b)=>Math.round((D(b)-D(a))/864e5);
const estD=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(D(s))&&S(D(s))===s;
const dt=(s,o={weekday:'long',day:'numeric',month:'long'})=>D(s).toLocaleDateString('fr-FR',o);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hm=m=>{m=Math.round(m||0);return m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+p2(m%60):'')};
const al=s=>{s=Math.round(s);return Math.floor(s/60)+':'+p2(s%60)},born=(x,a,b)=>Math.min(b,Math.max(a,+x||0)),uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

const CFG0={p:{nom:'',ltR:170,ltB:162,max:190,rep:60,pace:330,ftp:200,css:130,poids:'',zr:[105,134,150,158,167],zb:[95,118,142,154,167]},defaut:true,
 goals:[],dispo:[{m:0,s:[]},{m:60,s:['run']},{m:45,s:['force']},{m:60,s:['run']},{m:0,s:[]},{m:90,s:['swim','bike']},{m:120,s:['run','bike']}],
 gen:{now:4,max:7,cyc:3,force:1,niveau:'intermédiaire',mat:'',notes:''},maj:''};
let cfg=structuredClone(CFG0),W={},A={},pret=false,db=null,R='';
const ch_=k=>k==='cfg/main'?R:R+'/'+(k==='chat/main'?'x/chat':k); // espace privé de la personne connectée

/* --- séances : une étape = {n nom, r répétitions, m minutes, p % du seuil, rm récup min, rp récup %} --- */
const nEt=e=>({n:String(e.n||'').slice(0,90),r:Math.round(born(e.r||1,1,40)),m:born(e.m,0,600),p:born(e.p,0,180),rm:born(e.rm,0,60),rp:born(e.rp,0,120)});
const mEt=e=>e.r*(e.m+e.rm);
const mSe=w=>w.e?.length?w.e.reduce((a,e)=>a+mEt(e),0):+w.m||0;
function tssP(w){if(w.s==='repos')return 0;const m=mSe(w);if(w.s==='force')return m*.55;if(!w.e?.length||!w.e.some(e=>e.p))return m*coefS(w);
 return w.e.reduce((a,e)=>a+e.r*(e.m*(e.p/100)**2+e.rm*(e.rp/100)**2),0)/60*100}
const ZP={run:[70,82,93,101],bike:[56,76,91,106],swim:[80,90,97,103]};
const zo=(s,p)=>{const z=ZP[s]||[60,75,88,100];let k=1;for(const b of z)if(p>=b)k++;return k};
function fcz(s,z){const f=s==='bike'?cfg.p.zb:cfg.p.zr;if(!f||f.length<5)return'';return z===5?'> '+f[4]+' bpm':f[z-1]+'-'+(f[z]-1)+' bpm'}
function cible(s,p){if(!p)return s==='force'?'120-150 bpm':'';const z=zo(s,p),P=cfg.p;
 if(s==='run')return al(P.pace*100/(p+1.5))+'-'+al(P.pace*100/Math.max(1,p-1.5))+'/km · '+fcz(s,z);
 if(s==='bike')return Math.round(P.ftp*(p-3)/100)+'-'+Math.round(P.ftp*(p+3)/100)+' W · '+fcz(s,z);
 if(s==='swim')return al(P.css*100/p)+'/100 m · zone '+z;return'Zone '+z+' · '+fcz(s,z)}
function kmP(w){if(!w.e?.length||!ZP[w.s]||w.s==='bike')return 0;const v=w.s==='run'?1/cfg.p.pace:.1/cfg.p.css;return w.e.reduce((a,e)=>a+e.r*(e.m*e.p+e.rm*e.rp)*.6*v,0)}

/* --- activités importées --- */
function tssA(a){const h=a.m/60,P=cfg.p;if(a.s==='force')return a.m*.55;if(a.s==='bike'&&a.np)return h*(a.np/P.ftp)**2*100;
 const lt=a.s==='bike'?P.ltB:P.ltR,f=x=>{const r=born((x-P.rep)/(P.max-P.rep),0,1);return r*.64*Math.exp(1.92*r)};
 return a.hr?h*100*f(a.hr)/f(lt):a.m*coefS(a)}
const acts=()=>Object.values(A).flat();

/* --- rapprochement prévu / réalisé --- */
let _j=null;const sale=()=>{_j=null;_h=null;tisser()};
function jours(){if(_j)return _j;const J={},g=d=>J[d]??={w:[],a:[]};
 for(const[id,w0]of Object.entries(W)){const w={...w0,id};g(w.d).w.push({...w,act:null})}for(const j of Object.values(J))j.w.sort((a,b)=>(a.h||'99')<(b.h||'99')?-1:(a.h||'99')>(b.h||'99')?1:0);for(const a of acts())g(a.d).a.push({...a});
 for(const j of Object.values(J)){for(const w of j.w){const ok=j.a.filter(a=>!a.pris);const a=ok.find(a=>a.s===w.s)||(w.s==='comp'&&ok.sort((x,y)=>y.m-x.m)[0]);if(a){a.pris=true;w.act=a}}}
 return _j=J}
const jour=d=>jours()[d]||{w:[],a:[]};
const fait=w=>w.act?{m:w.act.m,t:tssA(w.act)}:w.fait?{m:+w.fait.m||mSe(w),t:w.fait.t??tssP({...w,e:null,m:+w.fait.m||mSe(w)})}:null;
function etat(w){if(w.s==='repos')return['pr','Repos'];const f=fait(w);if(!f)return w.d<auj()?['ko','Manquée']:['pr','Prévue'];const r=f.m/Math.max(1,mSe(w));return r>=.8&&r<=1.2?['ok','Conforme']:r>=.5&&r<=1.5?['moy',r<1?'Écourtée':'Plus longue']:r>1?['moy','Bien plus longue']:['ko','Très écourtée']}
function bilan(d0,n=7){const o={pm:0,pt:0,fm:0,ft:0,sp:{},spp:{}};for(let i=0;i<n;i++){const j=jour(plus(d0,i));for(const w of j.w){const m=mSe(w)*(w.s!=='repos'),f=fait(w);o.pm+=m;o.pt+=tssP(w);o.spp[w.s]=(o.spp[w.s]||0)+m;if(f){o.fm+=f.m;o.ft+=f.t;const s=w.act?.s||w.s;o.sp[s]=(o.sp[s]||0)+f.m}}
 for(const a of j.a)if(!a.pris){o.fm+=a.m;o.ft+=tssA(a);o.sp[a.s]=(o.sp[a.s]||0)+a.m}}return o}

/* --- condition (42 j), fatigue (7 j), fraîcheur --- */
function charge(fin=auj()){const T=auj(),l=acts().map(a=>a.d).concat(Object.values(W).filter(w=>w.fait).map(w=>w.d)).sort(),d0=l[0]&&l[0]<T?l[0]:plus(T,-42),out=[];
 const v=d=>{const b=bilan(d,1);return d<T?b.ft:d===T?Math.max(b.ft,b.pt):b.pt};
 let s=0,n=Math.min(28,Math.max(7,ecart(d0,T)));for(let i=0;i<n;i++)s+=v(plus(d0,i));let c=l.length?s/n:0,f=c;
 for(let d=d0;d<=fin;d=plus(d,1)){const t=v(d),fr=c-f;c+=(t-c)/42;f+=(t-f)/7;out.push({d,t,c,f,b:fr})}return out}

/* --- saison : semaines périodisées à rebours depuis chaque objectif A --- */
const AFF={marathon:3,ironman:3,semi:2,'70.3':2,trail:2,velo:1,olympique:1,hyrox:1,sprint:1,'10k':1,autre:1,forme:0,force:0,muscle:0};
function saison(){const T=auj(),out=[],G=cfg.goals.filter(g=>estD(g.d)),fut=G.filter(g=>g.pr==='A'&&g.d>=T).sort((a,b)=>a.d<b.d?-1:1),der=G.filter(g=>g.d<T).sort((a,b)=>a.d<b.d?1:-1)[0];
 const cyc=+cfg.gen.cyc||3;let cur=lundi(T),h=Math.max(1.5,+cfg.gen.now||4),trans=der&&ecart(der.d,T)<=9?1:0;
 for(const g of fut){const fin=lundi(g.d);if(fin<cur)continue;const n=ecart(cur,fin)/7+1,aff=Math.min(AFF[g.k]??1,Math.max(0,n-2)),max=Math.max(2,+g.max||+cfg.gen.max||7);
  const util=n-1-aff-trans,spe=Math.min(12,Math.max(util>2?2:0,Math.round(util*.45))),prep=util>24?4:0;let k=0,pic=h;
  for(let i=0;i<n;i++){const d=plus(cur,7*i),r=n-1-i;let ph,t='Charge',x;
   if(!r&&!SANS.includes(g.k)){ph='Jour J';t='Jour J';x=pic*.4}
   else if(r&&r<=aff){ph='Affûtage';t='Affûtage';x=pic*(r===1?.5:r===2?.7:.85)}
   else if(i<trans){ph='Transition';t='Récup';x=h*.5}
   else{ph=r<=aff+spe?'Spécifique':i-trans<prep?'Préparation':'Base';const cap=max*(ph==='Spécifique'?1:ph==='Base'?.85:.65);
    if(k&&(r-aff-1)%(cyc+1)===cyc){t='Récup';x=Math.min(h,cap)*.6}else{if(k)h=Math.min(cap,h*1.07);h=Math.min(h,Math.max(cap,2));x=h;pic=Math.max(pic,h)}k++}
   if(g.k==='force'||g.k==='muscle'){ph={Base:'Volume','Préparation':'Volume','Spécifique':'Intensité'}[ph]||ph}if(queMuscu()){const J=cfg.dispo.map(z=>z.m).filter(Boolean).sort((p,q)=>q-p).slice(0,cfg.gen.force);x=J.reduce((p,q)=>p+Math.min(75,q),0)/60*(t==='Récup'?.7:1)}
   const b=G.find(o=>o.pr!=='A'&&lundi(o.d)===d);if(b&&r){t='Course '+b.pr;x*=.75}
   out.push({d,ph,t,h:Math.round(x*4)/4,g:r?(b?b.n:''):g.n,but:g})}
  cur=plus(fin,7);trans=n>12?3:2;h=Math.max(2,pic*.65)}
 return out}
const prochain=()=>cfg.goals.filter(g=>estD(g.d)&&g.d>=auj()).sort((a,b)=>a.d<b.d?-1:1)[0];

/* --- modèles de séances --- */
const E=(n,r,m,p,rm=0,rp=0)=>({n,r,m,p,rm,rp});
const BIB=[
{s:'run',t:'Footing facile',e:[E('Endurance, aisance respiratoire',1,45,75)]},{s:'run',t:'Sortie longue',e:[E('Facile du début à la fin',1,90,74)]},{s:'run',t:'Seuil 3 × 10 min',e:[E('Échauffement',1,15,72),E('Seuil',3,10,98,3,65),E('Retour au calme',1,10,68)]},{s:'run',t:'VMA 10 × 1 min',e:[E('Échauffement',1,20,72),E('Vite et relâché',10,1,113,1,60),E('Retour au calme',1,10,68)]},
{s:'bike',t:'Endurance',e:[E('Endurance souple, 85-95 tr/min',1,75,66)]},{s:'bike',t:'Sweet spot 3 × 12 min',e:[E('Échauffement',1,12,58),E('Sweet spot',3,12,90,4,52),E('Retour au calme',1,8,50)]},{s:'bike',t:'Test FTP 20 min',e:[E('Échauffement progressif',1,20,62),E('Activation',3,1,105,1,50),E('20 min à fond, régulier',1,20,105),E('Retour au calme',1,10,48)]},
{s:'swim',t:'Technique',e:[E('Souple',1,8,78),E('50 m éducatifs',8,1.2,85,.5,0),E('100 m appliqués',4,2.3,90,.5,0),E('Souple',1,5,75)]},{s:'swim',t:'CSS 8 × 100 m',e:[E('Échauffement',1,10,78),E('100 m allure CSS',8,2,100,.3,0),E('Souple',1,5,75)]},
{s:'force',t:'Push',mt:'push'},{s:'force',t:'Pull',mt:'pull'},{s:'force',t:'Jambes',mt:'jambes'},{s:'force',t:'Haut du corps',mt:'upper'},{s:'force',t:'Full body',mt:'fullA'},{s:'autre',sn:'HYROX',t:'HYROX mixte',e:[E('Échauffement',1,10,65),E('1 km puis une station',4,9,92,2,50),E('Retour au calme',1,6,60)]},{s:'repos',t:'Repos',m:0,o:''}];

function nSe(x){const s=SP[x.s]?x.s:'autre',sn=s==='autre'?nettS(x.sn||(SP[x.s]?'':x.s)).replace(/^./,c=>c.toUpperCase()):'',w={d:x.d,s,...(sn?{sn}:{}),...(/^\d\d:\d\d$/.test(x.h)?{h:x.h}:{}),t:String(x.t||sn||SP[s]).slice(0,90),e:(Array.isArray(x.e)?x.e:[]).slice(0,20).map(nEt).filter(e=>e.m>0),o:String(x.o||'').slice(0,2500)};w.m=w.e.length?Math.round(mSe(w)):Math.round(born(x.m,0,1200));if(s==='force'){if(x.mt&&SEANCES[x.mt])w.mt=x.mt;const l=nX(x.x);if(l.length){w.x=l;w.e=[];w.m||=duree_(l)}}return w}

/* --- sauvegarde --- */
let file=Promise.resolve(),attente=0,annule=null;
function ecrire(ops){attente++;const p=file.then(async()=>{for(const[k,v]of ops){if(!db)throw{code:'absent'};const go=()=>v?db.doc(ch_(k)).set(v):db.doc(ch_(k)).delete();try{await go()}catch(e){if(e.code==='unavailable'||e.code==='resource_exhausted'){await new Promise(r=>setTimeout(r,1500));await go()}else throw e}}});
 file=p.catch(e=>{info(db?'Une modification n\'a pas pu être enregistrée ('+(e.code||'erreur')+'). Recharge la page avant de continuer.':'Sauvegarde indisponible ici : tes changements disparaîtront à la fermeture.')}).then(()=>{attente--;if(!attente&&suite){const f=suite;suite=null;f()}});return p}
let suite=null;
// L = [[id, séance ou null]] : applique, enregistre, et garde de quoi annuler
function poser(L,msg){let sk=0;for(const[id,w]of L){const r=!w&&W[id]?.rt&&routine(W[id].rt);if(r){r.sauf=[...new Set([...(r.sauf||[]),W[id].rd])].slice(-200);sk=1}}if(sk)ecrire([['cfg/main',JSON.parse(JSON.stringify(cfg))]]).catch(()=>{});const av=L.map(([id])=>[id,W[id]||null]);for(const[id,w]of L)if(w)W[id]=w;else delete W[id];sale();ecrire(L.map(([id,w])=>['w/'+id,w])).catch(()=>{});rendre();if(msg)bulle(msg,()=>poser(av))}
function majCfg(f){f(cfg);sale();ecrire([['cfg/main',JSON.parse(JSON.stringify(cfg))]]).catch(()=>{});rendre()}

async function brancher(){
 const c=window.claude;let ok=0;const t=setTimeout(()=>{if(!pret){info('Ton carnet met du temps à répondre…')}},10000);
 db=c?.use?await c.use('db'):null;const moi=db&&await(await c.use('user'))?.id();if(moi)R='data/users/'+moi+'/profil';else db=null;if(!db){clearTimeout(t);pret=true;info('Ton carnet n\'a pas pu s\'ouvrir. Recharge la page.');rendre();return}
 const err=e=>{clearTimeout(t);info('Connexion au carnet perdue ('+e.code+'). Recharge la page.')};
 const vu=(k,s)=>{if(!s.metadata?.fromCache)ok|=k;if(ok===7&&!pret){pret=true;clearTimeout(t);info('');}sale();rendre()};
 const pose=f=>{if(attente)suite=f;else f()};
 const file3={};const recu=(k,f)=>{file3[k]=f;pose(()=>{for(const i in file3){file3[i]();delete file3[i]}})};
 db.doc(R).onSnapshot(s=>recu(1,()=>{if(s.exists){const x=structuredClone(s.data());cfg={...structuredClone(CFG0),defaut:false,...x,p:{...CFG0.p,...x.p},gen:{...CFG0.gen,...x.gen}}}else if(!s.metadata?.fromCache&&cfg.compte&&pret)cfg=structuredClone(CFG0);vu(1,s)}),err);
 db.collection(R+'/w').onSnapshot(s=>recu(2,()=>{W={};for(const x of s.docs){const v=x.data();if(estD(v.d))W[x.id]={...v}}vu(2,s)}),err);
 db.collection(R+'/a').onSnapshot(s=>recu(4,()=>{A={};for(const x of s.docs)A[x.id]=(x.data().l||[]).map(a=>({...a}));vu(4,s)}),err)}
