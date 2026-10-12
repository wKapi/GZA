// @ts-nocheck
/* eslint-disable */
export function bootGza(){
(()=>{
"use strict";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const site=$('#site'), root=document.documentElement;
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const L=(ka,en)=>`<span lang="ka">${ka}</span><span lang="en">${en}</span>`;
const lang=()=>site.dataset.lang;
const tr=(ka,en)=>lang()==='ka'?ka:en;
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const fmt=n=>Math.round(n).toLocaleString('en-US');
const first=n=>n.split(' ')[0];
const kaWith=n=>{const f=first(n);return f+(/[აეიოუ]$/.test(f)?'სთან':'თან')};

/* ---------------- avatars: flat cut-out portraits, no photos ---------------- */
const SK=['#F2C9A8','#E2AE8A','#C68D69','#8E5B3F'], HR=['#231A16','#4B2E22','#8C5A3A','#BDB5AC','#2E2A4A'];
const AV={
  nino:{s:0,h:0,st:'long',sh:'var(--brand)',bg:'--t1'},
  levan:{s:1,h:0,st:'short',sh:'#2B3BFF',bg:'--t4',gl:1},
  ana:{s:0,h:1,st:'bun',sh:'#151413',bg:'--t5'},
  davit:{s:2,h:0,st:'curly',sh:'#17834A',bg:'--t2'},
  tamar:{s:1,h:2,st:'long',sh:'#2B3BFF',bg:'--t3'},
  saba:{s:1,h:1,st:'side',sh:'#151413',bg:'--t6',bd:1},
  mariam:{s:0,h:0,st:'curly',sh:'var(--brand)',bg:'--t2'},
  armen:{s:2,h:4,st:'bald',sh:'#C2400E',bg:'--t4',bd:1},
  elene:{s:3,h:0,st:'bun',sh:'#2B3BFF',bg:'--t1',gl:1},
  student:{s:1,h:1,st:'short',sh:'#17834A',bg:'--t3'},
  q1:{s:0,h:2,st:'long',sh:'#151413',bg:'--t5'},q2:{s:3,h:0,st:'short',sh:'var(--brand)',bg:'--t2'},q3:{s:1,h:3,st:'bun',sh:'#17834A',bg:'--t4'},q4:{s:2,h:0,st:'side',sh:'#2B3BFF',bg:'--t6',gl:1}
};
function av(id){
  const a=AV[id]||AV.student, sk=SK[a.s], hr=HR[a.h];
  let back='',front='';
  if(a.st==='long'){back=`<path d="M33 56 C 29 22, 91 22, 87 56 L 91 102 C 76 108, 44 108, 29 102 Z" fill="${hr}"/>`;front=`<path d="M41 54 C 39 27, 81 25, 80 52 C 76 38, 62 33, 52 37 C 47 43, 44 48, 41 54 Z" fill="${hr}"/>`}
  else if(a.st==='short'){front=`<path d="M40 50 C 37 26, 83 24, 81 48 C 74 37, 56 34, 40 50 Z" fill="${hr}"/>`}
  else if(a.st==='side'){front=`<path d="M40 53 C 35 28, 79 20, 82 47 C 70 38, 58 33, 47 39 C 44 43, 42 48, 40 53 Z" fill="${hr}"/>`}
  else if(a.st==='bun'){back=`<circle cx="60" cy="23" r="11" fill="${hr}"/>`;front=`<path d="M41 50 C 39 28, 81 26, 79 50 C 74 38, 50 35, 41 50 Z" fill="${hr}"/>`}
  else if(a.st==='curly'){for(let i=0;i<9;i++){const an=Math.PI*(1.05+i*.11),x=60+22*Math.cos(an),y=46+20*Math.sin(an);front+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8.5" fill="${hr}"/>`}}
  const beard=a.bd?`<path d="M42 56 C 43 82, 77 82, 78 56 C 73 69, 47 69, 42 56 Z" fill="${hr}"/>`:'';
  const gl=a.gl?`<g fill="none" stroke="#151413" stroke-width="1.8"><circle cx="52" cy="55" r="6"/><circle cx="68" cy="55" r="6"/><path d="M58 55h4"/></g>`:'';
  return `<svg class="av" viewBox="0 0 120 120" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false"><rect width="120" height="120" style="fill:var(${a.bg})"/>${back}
  <path d="M14 122 C 16 96, 38 86, 60 86 C 82 86, 104 96, 106 122 Z" style="fill:${a.sh}"/><path d="M52 87 L60 97 L68 87" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2"/>
  <rect x="52" y="68" width="16" height="22" rx="7" fill="${sk}" style="filter:brightness(.92)"/><circle cx="41" cy="55" r="4.5" fill="${sk}"/><circle cx="79" cy="55" r="4.5" fill="${sk}"/>
  <ellipse cx="60" cy="52" rx="19" ry="23" fill="${sk}"/>${beard}${front}${gl}</svg>`;
}
const fillAv=(r=document)=>$$('i[data-av]',r).forEach(i=>{i.outerHTML=av(i.dataset.av)});

const BR=()=>window.__gzaBridge;
/* ---------------- data ---------------- */
const CATS=[{id:'all',ka:'ყველა',en:'All'},{id:'lang',ka:'ენები',en:'Languages'},{id:'exams',ka:'გამოცდები',en:'Exams'},{id:'abroad',ka:'უცხოეთში სწავლა',en:'Study abroad'},{id:'career',ka:'კარიერა',en:'Career'},{id:'code',ka:'პროგრამირება',en:'Coding'}];
let T=[];
const SUBJ=[
 {ka:'IELTS',en:'IELTS',cat:'lang',n:142,ab:'Aa'},{ka:'ინგლისური',en:'English',cat:'lang',n:214,ab:'Aa'},{ka:'გერმანული',en:'German',cat:'lang',n:61,ab:'De'},
 {ka:'ფრანგული',en:'French',cat:'lang',n:38,ab:'Fr'},{ka:'ქართული უცხოელებისთვის',en:'Georgian for foreigners',cat:'lang',n:48,ab:'ქა'},
 {ka:'მათემატიკა',en:'Maths',cat:'exams',n:187,ab:'∑'},{ka:'ქიმია',en:'Chemistry',cat:'exams',n:66,ab:'H₂'},{ka:'ფიზიკა',en:'Physics',cat:'exams',n:73,ab:'⚛'},
 {ka:'ისტორია',en:'History',cat:'exams',n:41,ab:'Hi'},{ka:'მაგისტრატურა ევროპაში',en:'Master’s in Europe',cat:'abroad',n:52,ab:'✈'},
 {ka:'სამოტივაციო წერილი',en:'Motivation letters',cat:'abroad',n:36,ab:'✎'},{ka:'გასაუბრებისთვის მზადება',en:'Interview prep',cat:'career',n:77,ab:'↗'},
 {ka:'CV და LinkedIn',en:'CV and LinkedIn',cat:'career',n:54,ab:'CV'},{ka:'Python',en:'Python',cat:'code',n:58,ab:'</>'},
 {ka:'მონაცემთა ანალიზი',en:'Data analysis',cat:'code',n:38,ab:'▦'},{ka:'საჯარო გამოსვლა',en:'Public speaking',cat:'career',n:27,ab:'◉'}
];
const PH={ka:['IELTS 7.0 მარტამდე','მათემატიკა ეროვნულებისთვის','გერმანული სამუშაოდ','მაგისტრატურა ევროპაში','Python ნულიდან'],en:['IELTS 7.0 by March','Maths for the national exams','German for work','A master’s in Europe','Python from zero']};
const CREDS=[['ყოფილი IELTS შემფასებლები','Former IELTS examiners'],['ოლიმპიადის პრიზიორები','Olympiad medalists'],['ყოფილი რეკრუტერები','Former recruiters'],['ევროპული უნივერსიტეტების კურსდამთავრებულები','Graduates of European universities'],['სერტიფიცირებული ქოუჩები','Certified coaches'],['მშობლიური ენის მატარებლები 30 ქვეყნიდან','Native speakers from 30 countries'],['Senior დეველოპერები','Senior developers'],['სკოლის მასწავლებლები','Public school teachers']];
const QUOTES=[
 {av:'q1',big:1,q:['ნინომ ერთ გაკვეთილზე ამიხსნა ის, რასაც ორი წელი ვერ ვიგებდი. <mark>IELTS-ზე 7.5 ავიღე</mark> და სექტემბრიდან ედინბურგში ვსწავლობ.','In one lesson Nino explained what I hadn’t understood for two years. <mark>I got a 7.5 on IELTS</mark> and I’m studying in Edinburgh from September.'],who:['ნათია, 23, ქუთაისი','Natia, 23, Kutaisi'],what:['IELTS · ნინოსთან · 18 გაკვ.','IELTS with Nino · 18 lessons']},
 {av:'q2',q:['<mark>52-დან 81 ქულამდე</mark> ავედი მათემატიკაში. ერთხელაც არ ამოუხსნია ჩემ მაგივრად.','From <mark>52 to 81 points</mark> in maths. He never once solved it for me.'],who:['ლუკა, 18, რუსთავი','Luka, 18, Rustavi'],what:['მათემატიკა · ლევანთან','Maths with Levan']},
 {av:'q3',q:['გასაუბრებაზე პირველად <mark>არ დამებნა.</mark> შეთავაზება ორ კვირაში მივიღე.','For the first time I <mark>didn’t freeze</mark> in an interview. Got the offer two weeks later.'],who:['ეკა, 31, ბათუმი','Eka, 31, Batumi'],what:['კარიერა · ანასთან','Career with Ana']},
 {av:'q4',q:['ექსელიდან Python-ზე <mark>სამ თვეში</mark> გადავედი. ახლა ანგარიშებს ავტომატურად ვაკეთებ.','From Excel to Python <mark>in three months</mark>. My reports now build themselves.'],who:['გიორგი, 28, თბილისი','Giorgi, 28, Tbilisi'],what:['Python · საბასთან','Python with Saba']},
 {av:'student',q:['ქართულად <mark>ტაქსის მძღოლს</mark> ვესაუბრე და გამიგო. ეს დიდი ამბავია.','I chatted with <mark>a taxi driver</mark> in Georgian and he understood me. Big deal for me.'],who:['ჯულია, 35, ბერლინი → თბილისი','Julia, 35, Berlin → Tbilisi'],what:['ქართული · თამართან','Georgian with Tamar']}
];

/* ---------------- small helpers ---------------- */
const vbadge=`<svg class="vbadge" viewBox="0 0 20 20" aria-label="Verified"><path d="M10 1.5l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.8 2.6-2.7-.1L10 18.5l-2.2-1.6-2.7.1-.8-2.6-2.2-1.6.9-2.6-.9-2.6 2.2-1.6.8-2.6 2.7.1z" fill="var(--acc)"/><path d="M6.5 10.2l2.3 2.2 4.7-4.9" fill="none" stroke="var(--on-acc)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const top5=`<span class="top5"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="var(--brand)"/><path d="M8 3.8l1.2 2.6 2.8.3-2.1 1.9.6 2.8L8 10l-2.5 1.4.6-2.8L4 6.7l2.8-.3z" fill="#151413"/></svg>TOP 5%</span>`;
function toast(ka,en){const t=document.createElement('div');t.className='toast';t.innerHTML=`<i aria-hidden="true">✓</i><span>${L(ka,en)}</span>`;$('#toasts').appendChild(t);
  setTimeout(()=>{t.classList.add('out');setTimeout(()=>t.remove(),300)},3600)}

/* ---------------- hero deck ---------------- */
const deck=$('#deck');
function renderDeck(){ if(!T.length){deck.innerHTML=`<article class="tcard" data-pos="0"><div class="tcard__b" style="padding:28px"><div class="tcard__n">${L('მასწავლებლები მალე','Tutors coming soon')}</div><div class="tcard__c">${L('პირველი მასწავლებლები ახლა გადიან შემოწმებას.','Our first tutors are being verified right now.')}</div></div></article>`;return}
deck.innerHTML=T.slice(0,5).map((t,i)=>{const id=t.id;return `<article class="tcard" data-pos="${Math.min(i,3)}" aria-hidden="${i?'true':'false'}">
  <div class="tcard__ph" style="background:var(${AV[id].bg})">${av(id)}<span class="tag">${t.top?top5:`<span class="card__avail" style="position:static"><span class="pulse"></span>${L(t.slot[0],t.slot[1])}</span>`}</span></div>
  <div class="tcard__b"><div class="tcard__n">${L(t.ka,t.en)}${vbadge}</div><div class="tcard__c">${L(t.cred[0],t.cred[1])}</div>
  <div class="tcard__f"><span><b class="num">${t.price} ₾</b> <span style="color:var(--muted)">/ 50 ${L('წთ','min')}</span></span><span>★ ${t.rating.toFixed(1)} <span style="color:var(--muted)">(${t.rev})</span></span></div></div></article>`}).join('');}
renderDeck();
const style=document.createElement('style');style.textContent='.tcard[data-pos="3"]{transform:translate(-40px,32px) rotate(-8deg) scale(.92);opacity:0;z-index:0}';document.head.appendChild(style);
let deckPaused=false, deckVis=true;
deck.addEventListener('pointerenter',()=>deckPaused=true); deck.addEventListener('pointerleave',()=>deckPaused=false);
new IntersectionObserver(e=>deckVis=e[0].isIntersecting).observe(deck);
function shuffle(){
  if(deckPaused||!deckVis||document.hidden)return;
  const cards=$$('.tcard',deck); if(cards.length<2)return; const topC=cards.find(c=>c.dataset.pos==='0');
  topC.classList.add('leaving');
  setTimeout(()=>{
    const order=cards.filter(c=>c!==topC).sort((a,b)=>+a.dataset.pos-+b.dataset.pos);
    order.forEach((c,i)=>{c.dataset.pos=Math.min(i,3);c.setAttribute('aria-hidden',i?'true':'false')});
    topC.style.transition='none'; topC.classList.remove('leaving'); topC.dataset.pos='3'; void topC.offsetWidth; topC.style.transition='';
    // move the old top card to the end of the queue
    deck.appendChild(topC);
  },450);
}
if(!RM) setInterval(shuffle,3800);

/* ---------------- search ---------------- */
const q=$('#q'), sugg=$('#sugg'); let sIdx=-1, sList=[];
function phCycle(){ if(RM){q.placeholder=PH[lang()][0];return}
  let i=0,c=0,dir=1;
  (function tick(){ const arr=PH[lang()], w=arr[i%arr.length];
    if(document.activeElement===q||q.value){q.placeholder=tr('რისი სწავლა გინდა?','What do you want to learn?');return setTimeout(tick,900)}
    c+=dir; q.placeholder=w.slice(0,c)+(dir>0?'▍':'');
    if(c>=w.length){dir=-1;return setTimeout(tick,1600)}
    if(c<=0){dir=1;i++;return setTimeout(tick,300)}
    setTimeout(tick,dir>0?55:25) })();
}
function esc(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
function renderSugg(){
  const v=q.value.trim().toLowerCase();
  sList=v?SUBJ.filter(s=>s.ka.toLowerCase().includes(v)||s.en.toLowerCase().includes(v)).slice(0,6):SUBJ.slice(0,6);
  if(!sList.length){sugg.innerHTML=`<li role="option" aria-disabled="true" style="cursor:default;color:var(--muted)">${tr('ზუსტი დამთხვევა ვერ ვიპოვეთ. დააჭირე ძებნას და ყველა მასწავლებელს გაჩვენებთ.','No exact match. Press search to see all tutors.')}</li>`}
  else sugg.innerHTML=sList.map((s,i)=>{const label=s[lang()];const hl=v?label.replace(new RegExp(esc(v),'i'),m=>`<mark>${m}</mark>`):label;
    return `<li role="option" id="sg${i}" aria-selected="${i===sIdx}" data-i="${i}"><span class="ico" aria-hidden="true">${s.ab}</span><span>${hl}</span><span class="k">${s.n} ${tr('მასწ.','tutors')}</span></li>`}).join('');
  sugg.hidden=false; q.setAttribute('aria-expanded','true');
  if(sIdx>=0)q.setAttribute('aria-activedescendant','sg'+sIdx); else q.removeAttribute('aria-activedescendant');
}
function closeSugg(){sugg.hidden=true;q.setAttribute('aria-expanded','false');sIdx=-1}
function goSubject(s){ closeSugg(); q.value=s?s[lang()]:q.value; setFilter(s?s.cat:'all');
  const n=s?(s.n||0):T.length; toast(`${s?s.ka:'ყველა საგანი'}: ${n} მასწავლებელი`,`${s?s.en:'All subjects'}: ${n} tutors`);
  setTimeout(()=>$('#tutors').scrollIntoView({behavior:RM?'auto':'smooth'}),RM?0:300) }
q.addEventListener('focus',renderSugg); q.addEventListener('input',()=>{sIdx=-1;renderSugg()});
q.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){sIdx=Math.min(sList.length-1,sIdx+1);renderSugg();e.preventDefault()}
  else if(e.key==='ArrowUp'){sIdx=Math.max(-1,sIdx-1);renderSugg();e.preventDefault()}
  else if(e.key==='Escape'){closeSugg()}
  else if(e.key==='Enter'&&sIdx>=0){e.preventDefault();goSubject(sList[sIdx])}
});
sugg.addEventListener('pointerdown',e=>{const li=e.target.closest('li[data-i]'); if(li){e.preventDefault();goSubject(sList[+li.dataset.i])}});
document.addEventListener('pointerdown',e=>{if(!$('#search').contains(e.target))closeSugg()});
$('#search').addEventListener('submit',e=>{e.preventDefault();const v=q.value.trim().toLowerCase();goSubject(v?SUBJ.find(s=>s.ka.toLowerCase().includes(v)||s.en.toLowerCase().includes(v)):null)});
const chip=(s,i)=>`<button type="button" class="chip" data-s="${SUBJ.indexOf(s)}">${L(s.ka,s.en)}</button>`;
$('#popular').insertAdjacentHTML('beforeend',[0,5,13,9,11].map(i=>chip(SUBJ[i])).join(''));
$('#allSubj').innerHTML=SUBJ.slice(0,12).map(chip).join('');
document.addEventListener('click',e=>{const b=e.target.closest('button.chip[data-s]'); if(b)goSubject(SUBJ[+b.dataset.s])});
$$('.tile[data-cat]').forEach(t=>t.addEventListener('click',()=>setFilter(t.dataset.cat)));
$('#faces').innerHTML=['q1','q2','q3','q4'].map(av).join('');
const credH=CREDS.map(c=>`<span>${L(c[0],c[1])}</span>`).join(''); $('#creds').innerHTML=credH+credH;

/* ---------------- tutors grid ---------------- */
const grid=$('#grid'); let filter='all', sort='rec';
function renderGrid(){
  let list=T.filter(t=>filter==='all'||t.cat===filter);
  if(sort==='lo')list=[...list].sort((a,b)=>a.price-b.price); else if(sort==='rating')list=[...list].sort((a,b)=>b.rating-a.rating||b.rev-a.rev);
  if(!T.length){grid.innerHTML=`<div class="empty" style="grid-column:1/-1"><b>${L('მასწავლებლები მალე გამოჩნდებიან','Tutors are coming soon')}</b>${L('პირველი მასწავლებლები ახლა გადიან შემოწმებას. გამოიწერე სიახლეები და პირველმა გაიგე.','Our first tutors are being verified. Subscribe to hear first.')}</div>`;return}
  if(!list.length){grid.innerHTML=`<div class="empty" style="grid-column:1/-1"><b>${L('ამ ფილტრით ჯერ არავინაა','Nobody here yet')}</b>${L('სცადე სხვა კატეგორია ან მოგვწერე, და მასწავლებელს ჩვენ ვიპოვით.','Try another category, or tell us what you need and we’ll find someone.')}<button class="btn btn--ghost btn--sm" type="button" data-f="all">${L('ფილტრის მოხსნა','Clear filter')}</button></div>`;return}
  grid.innerHTML=list.map((t,i)=>`<article class="card" data-id="${t.id}" style="--tint:var(${AV[t.id].bg})">
    <div class="card__media">${av(t.id)}
      <span class="card__avail ${t.now?'':'later'}"><span class="pulse" aria-hidden="true"></span>${L(t.slot[0],t.slot[1])}</span>
      <div class="vid" aria-hidden="true"><p data-ka="${t.sub[0].replace(/"/g,'&quot;')}" data-en="${t.sub[1].replace(/"/g,'&quot;')}"></p><div class="track"><i></i></div></div>
      <button class="card__play" type="button" aria-pressed="false" aria-label="${tr('გაცნობის ნახვა: '+t.ka,'Watch intro: '+t.en)}"><i aria-hidden="true"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M3 1.5v9l7.5-4.5z" fill="currentColor"/></svg></i><span class="tc num">0:40</span></button>
    </div>
    <div class="card__body">
      <div class="card__top"><h3 class="card__name">${L(t.ka,t.en)}${vbadge}</h3>${t.top?top5:''}</div>
      <div class="card__cred"><b>${L(t.subj[0],t.subj[1])}</b> · ${L(t.cred[0],t.cred[1])}</div>
      <div class="card__stats"><span>★ <b>${t.rating.toFixed(1)}</b> <span style="color:var(--muted)">(${t.rev})</span></span><span class="num">${fmt(t.lessons)} ${L('გაკვეთილი','lessons')}</span></div>
      <div class="card__langs">${t.langs.map(l=>`<span>${l}</span>`).join('')}</div>
      <div class="card__foot"><span class="price"><b class="num">${t.price} ₾</b> <small>/ 50 ${L('წთ','min')}</small></span>
        <span style="display:flex;gap:4px;align-items:center"><button class="icon-btn heart" type="button" aria-pressed="${BR()?.isFav(t.id)?'true':'false'}" aria-label="${tr('შენახვა','Save')}"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button>
        <button class="btn btn--sm" type="button" data-book="${t.id}">${L('საცდელი','Book trial')}</button></span></div>
    </div></article>`).join('');
  $$('.card',grid).forEach(setupCard);
}
const playing=new Map();
function setupCard(card){
  const btn=$('.card__play',card), p=$('.vid p',card), bar=$('.vid .track i',card), tc=$('.tc',card);
  let raf=0,start=0;
  const stop=()=>{cancelAnimationFrame(raf);card.classList.remove('playing');btn.setAttribute('aria-pressed','false');p.textContent='';bar.style.width='0';tc.textContent='0:40'};
  const play=()=>{card.classList.add('playing');btn.setAttribute('aria-pressed','true');start=performance.now();
    const step=now=>{const el=(now-start)/1000, dur=8, k=Math.min(1,el/dur), txt=p.dataset[lang()];
      p.textContent=RM?txt:txt.slice(0,Math.ceil(txt.length*Math.min(1,el/(dur*.75))));
      bar.style.width=k*100+'%'; tc.textContent='0:'+String(Math.floor(k*40)).padStart(2,'0');
      if(k<1)raf=requestAnimationFrame(step); else setTimeout(stop,900)};
    raf=requestAnimationFrame(step)};
  btn.addEventListener('click',()=>card.classList.contains('playing')?stop():play());
  card.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!card.classList.contains('playing'))play()});
  card.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')stop()});
}
grid.addEventListener('click',e=>{
  const h=e.target.closest('.heart'); if(h){const on=h.getAttribute('aria-pressed')!=='true';h.setAttribute('aria-pressed',on);BR()?.fav(h.closest('.card').dataset.id,on);toast(on?'შენახულია სიაში':'სიიდან ამოღებულია',on?'Saved to your list':'Removed from your list');return}
  const b=e.target.closest('[data-book]'); if(b&&BR()){BR().go('/tutors/'+b.dataset.book);return} if(b){const t=T.find(x=>x.id===b.dataset.book);toast(`საცდელი ${kaWith(t.ka)}: ${t.slot[0]}. დაადასტურე შემდეგ ეკრანზე.`,`Trial with ${first(t.en)}: ${t.slot[1]}. Confirm on the next screen.`);return}
  const f=e.target.closest('[data-f]'); if(f)setFilter(f.dataset.f);
});
function renderFilters(){$('#filters').innerHTML=CATS.map(c=>`<button class="fbtn" type="button" data-f="${c.id}" aria-pressed="${filter===c.id}">${L(c.ka,c.en)}<span class="n">${c.id==='all'?T.length:T.filter(t=>t.cat===c.id).length}</span></button>`).join('')}
function setFilter(f){const go=()=>{filter=f;renderFilters();renderGrid()}; if(document.startViewTransition&&!RM)document.startViewTransition(go);else go()}
$('#filters').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b)setFilter(b.dataset.f)});
$('#sort').addEventListener('change',e=>{sort=e.target.value;renderGrid()});


/* ---------------- how it works ---------------- */
fillAv($('.phone'));
const steps=$$('.step');
steps.forEach((s,i)=>{const c=$('#scr'+i).cloneNode(true);c.removeAttribute('id');c.classList.add('on');$('.step__screen',s).appendChild(c)});
function activate(i){
  steps.forEach((s,j)=>s.classList.toggle('on',innerWidth<1000?j<=i:j===i));
  $$('.phone .scr').forEach((s,j)=>s.classList.toggle('on',j===i));
  $('#rail').style.setProperty('height',((i+1)/steps.length*100)+'%');
}
const stepIO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)activate(+e.target.dataset.s)}),{rootMargin:'-45% 0px -45% 0px'});
steps.forEach(s=>stepIO.observe(s));

/* ---------------- match quiz ---------------- */
const quiz=$('#quiz');
const QS=[
 {k:'cat',q:['რისი მიღწევა გინდა?','What do you want to achieve?'],o:[['exams','A+','გამოცდის ჩაბარება','Pass an exam'],['lang','Aa','ენაზე თავისუფლად ლაპარაკი','Speak a language'],['abroad','✈','უცხოეთში ჩაბარება','Get into a university abroad'],['career','↗','კარიერაში წინსვლა','Move up in my career'],['code','&lt;/&gt;','პროგრამირების სწავლა','Learn to code'],['all','?','ჯერ არ ვიცი','I’m not sure yet']]},
 {k:'level',q:['სად ხარ ახლა?','Where are you right now?'],o:[['0','0','ნულიდან ვიწყებ','Starting from zero'],['1','1','საფუძვლები ვიცი','I know the basics'],['2','2','კარგად ვარ, დახვეწა მჭირდება','Good, but need polish'],['3','3','ახლოს ვარ, ბოლო ბიძგი მჭირდება','Close, need a final push']]},
 {k:'time',q:['როდის გცალია?','When are you free?'],o:[['morn','☀','დილით','Mornings'],['day','◐','დღისით','Daytime'],['eve','☾','საღამოს','Evenings'],['wkd','✦','შაბათ-კვირას','Weekends']]},
 {k:'budget',q:['რამდენი გიჯდება ერთ გაკვეთილში?','What’s your budget per lesson?']}
];
let qs=0, A={budget:50};
function qTop(){return `<div class="quiz__top">${qs>0?`<button class="icon-btn" type="button" data-back aria-label="${tr('უკან','Back')}"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`:'<span></span>'}
  <span class="qbar" aria-hidden="true"><i style="width:${(qs)/4*100}%"></i></span><span class="num">${L(`კითხვა ${qs+1} / 4`,`Question ${qs+1} of 4`)}</span></div>`}
function renderQ(){
  const Q=QS[qs]; let body='';
  if(Q.o) body=`<div class="opts" role="group" aria-label="${tr(Q.q[0],Q.q[1])}">${Q.o.map(o=>`<button class="opt" type="button" data-v="${o[0]}" aria-pressed="${A[Q.k]===o[0]}"><span class="e" aria-hidden="true">${o[1]}</span>${L(o[2],o[3])}</button>`).join('')}</div>`;
  else body=`<div class="range"><output id="bOut" class="num" for="bIn">${A.budget} ₾</output><label for="bIn" style="font-size:var(--t-sm);color:var(--muted)">${L('50-წუთიანი გაკვეთილის ფასი','Price for a 50-minute lesson')}</label>
    <input id="bIn" type="range" min="20" max="120" step="5" value="${A.budget}" style="--fill:${(A.budget-20)}%"><div class="range__ends"><span>20 ₾</span><span>120 ₾</span></div></div>`;
  quiz.innerHTML=qTop()+`<div class="qstep"><h3>${L(Q.q[0],Q.q[1])}</h3>${body}</div>`+(Q.o?'':`<div class="quiz__nav"><span></span><button class="btn btn--brand btn--lg" type="button" data-find>${L('მაჩვენე ჩემი მასწავლებელი','Show my match')} <span class="arr" aria-hidden="true">→</span></button></div>`);
  requestAnimationFrame(()=>{const bar=$('.qbar i',quiz); if(bar)bar.style.width=((qs+.5)/4*100)+'%'});
  const bIn=$('#bIn',quiz); if(bIn) bIn.addEventListener('input',()=>{A.budget=+bIn.value;$('#bOut').textContent=A.budget+' ₾';bIn.style.setProperty('--fill',((A.budget-20))+'%')});
}
quiz.addEventListener('click',e=>{
  const o=e.target.closest('.opt'); if(o){A[QS[qs].k]=o.dataset.v; $$('.opt',quiz).forEach(b=>b.setAttribute('aria-pressed',b===o)); setTimeout(()=>{qs++;renderQ();$('.opt, input',quiz)?.focus({preventScroll:true})},RM?0:260);return}
  if(e.target.closest('[data-back]')){qs=Math.max(0,qs-1);renderQ();return}
  if(e.target.closest('[data-find]')){finding();return}
  if(e.target.closest('[data-restart]')){qs=0;A={budget:50};renderQ();return}
  const b=e.target.closest('[data-trial]'); if(b&&BR()){BR().go('/tutors/'+b.dataset.trial);return} if(b){const t=T.find(x=>x.id===b.dataset.trial);toast(`საცდელი ${kaWith(t.ka)} დაჯავშნილია: ${t.slot[0]}`,`Trial with ${first(t.en)} held for you: ${t.slot[1]}`)}
});
function score(t){let s=62+(A.cat==='all'?12:(t.cat===A.cat?22:0))+(t.times.includes(A.time)?6:0)+(t.price<=A.budget?6:(t.price<=A.budget+10?1:-14))+(t.top?2:0)+(t.rating-4.8)*10;return Math.round(Math.max(70,Math.min(97,s)))}
function finding(){
  if(!T.length){quiz.innerHTML=qTop().replace(/width:[\d.]+%/,'width:100%')+`<div class="finding"><h3 style="font-size:var(--t-lg)">${L('მასწავლებლები მალე გამოჩნდებიან','Tutors are coming soon')}</h3><p style="color:var(--muted)">${L('შენს პასუხებს დავიმახსოვრებთ, როცა პირველი მასწავლებლები შემოგვიერთდებიან.','We’ll match you as soon as our first tutors join.')}</p><div class="quiz__nav"><button class="btn btn--ghost" type="button" data-restart>${L('თავიდან','Start over')}</button></div></div>`;return}
  const ranked=T.map(t=>({t,s:score(t)})).sort((a,b)=>b.s-a.s), top3=ranked.slice(0,3);
  const nest=(id,x,y,i)=>`<clipPath id="cp${i}"><circle cx="${x+28}" cy="${y+28}" r="28"/></clipPath><g clip-path="url(#cp${i})">${av(id).replace('<svg class="av"',`<svg x="${x}" y="${y}" width="56" height="56"`)}</g><circle cx="${x+28}" cy="${y+28}" r="31" fill="none" stroke="var(--brand)" stroke-width="3" class="ring${i}" opacity="0"/>`;
  quiz.innerHTML=qTop().replace(/width:[\d.]+%/,'width:100%')+`<div class="finding"><svg viewBox="0 0 360 120" aria-hidden="true">
     <path class="route" d="M10 92 C 60 92, 60 40, 108 40 S 150 92, 200 80 S 250 30, 300 40" pathLength="1000" style="stroke-dasharray:1000;stroke-dashoffset:1000;transition:stroke-dashoffset 1.4s var(--ease-io)" id="fRoute"/>
     <circle cx="10" cy="92" r="7" class="pin"/>${nest(top3[1].t.id,80,12,1)}${nest(top3[2].t.id,172,52,2)}${nest(top3[0].t.id,272,12,0)}</svg>
     <h3 style="font-size:var(--t-lg)">${L('ვამოწმებთ <span class="num" id="fN">0</span> მასწავლებელს…','Checking <span class="num" id="fN">0</span> tutors…')}</h3>
     <p style="color:var(--muted);font-size:var(--t-sm)">${L('მიზანი, დრო, ბიუჯეტი და ვისთან ბრუნდებიან ყველაზე ხშირად.','Goal, schedule, budget, and who students come back to most.')}</p></div>`;
  const r=$('#fRoute'), s0=performance.now(), dur=RM?1:1600;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{r.style.strokeDashoffset='0'}));
  const tick=now=>{const k=Math.min(1,(now-s0)/dur); $$('#fN',quiz).forEach(n=>n.textContent=fmt(T.length*k)); if(k<1)requestAnimationFrame(tick); else { const ring=$('.ring0',quiz); if(ring)ring.setAttribute('opacity','1'); setTimeout(()=>result(ranked[0]),RM?0:500)}};
  requestAnimationFrame(tick);
}
function result({t,s}){
  BR()?.quiz({cat:A.cat,level:A.level??A.lvl,time:A.time,budget:A.budget,slug:t.id,score:s});
  const lv=[['კარგად მუშაობს სრულ დამწყებებთან','Great with complete beginners'],['აშენებს იმაზე, რაც უკვე იცი','Builds on what you already know'],['ყურადღება დეტალებზე და დახვეწაზე','Focused on detail and polish'],['სპეციალიზაცია: ბოლო ბიძგი დედლაინამდე','Specialises in the final push before a deadline']][+A.level||0];
  const timeOk=t.times.includes(A.time);
  const ok=`<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  quiz.innerHTML=`<div class="quiz__top"><span class="label" style="color:var(--brand-ink)">${L('შენი მასწავლებელი','Your match')}</span><span class="qbar" aria-hidden="true"><i style="width:100%"></i></span></div>
  <div class="result"><div class="result__card">${av(t.id)}<div style="display:grid;gap:4px;min-width:0"><strong style="font-family:var(--f-display);font-weight:800;font-stretch:75%;font-size:1.5rem;line-height:1.05;display:flex;gap:6px;align-items:center">${L(t.ka,t.en)}${vbadge}</strong><span style="font-size:var(--t-sm);color:var(--muted)">${L(t.subj[0],t.subj[1])}</span></div>
    <div class="result__pct"><span class="num" id="pct">0</span>%<small>${L('დამთხვევა','match')}</small></div></div>
    <ul><li>${ok}<span>${L(t.cred[0],t.cred[1])}</span></li><li>${ok}<span>${L(lv[0],lv[1])}</span></li>
      <li>${ok}<span>${timeOk?L(`შენს დროს ასწავლის · უახლოესი: ${t.slot[0]}`,`Teaches in your window · next: ${t.slot[1]}`):L(`უახლოესი თავისუფალი დრო: ${t.slot[0]}`,`Next free slot: ${t.slot[1]}`)}</span></li>
      <li>${ok}<span>${t.price<=A.budget?L(`${t.price} ₾, შენი ${A.budget} ₾-იანი ბიუჯეტის ფარგლებში`,`${t.price} ₾, within your ${A.budget} ₾ budget`):L(`${t.price} ₾, ცოტა ზემოთ ბიუჯეტზე, მაგრამ ყველაზე ახლოსაა მიზანთან`,`${t.price} ₾, a little over budget, but the closest to your goal`)}</span></li></ul>
    <div class="quiz__nav" style="flex-wrap:wrap"><button class="btn btn--ghost" type="button" data-restart>${L('თავიდან','Start over')}</button><button class="btn btn--brand btn--lg" type="button" data-trial="${t.id}">${L(`საცდელი ${kaWith(t.ka)}`,`Book a trial with ${first(t.en)}`)} <span class="arr" aria-hidden="true">→</span></button></div></div>`;
  const pc=BR()?.pkgCard?.(t.id,A.budget); if(pc){const r=$('.result',quiz); const hot=pc.includes('data-hot'); if(hot) r.insertAdjacentHTML('afterbegin',pc); else $('.quiz__nav',quiz).insertAdjacentHTML('beforebegin',pc);}
  const p=$('#pct',quiz), s0=performance.now(); const tick=now=>{const k=Math.min(1,(now-s0)/(RM?1:900));p.textContent=Math.round(s*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(tick)};requestAnimationFrame(tick);
}

/* ---------------- trust animations ---------------- */
const once=(el,fn,th=.4)=>{const io=new IntersectionObserver(es=>{if(es[0].isIntersecting){fn();io.disconnect()}},{threshold:th});io.observe(el)};
once($('#escrow'),()=>$$('#escrow li').forEach((li,i)=>setTimeout(()=>li.classList.add('on'),RM?0:300+i*450)));
once($('#funnel'),()=>$('#funnel').classList.remove('pre-bars'));

/* ---------------- quotes ---------------- */
$('#quotes').innerHTML=QUOTES.map((x,i)=>`<figure class="quote rv ${x.big?'quote--big':''}" style="--i:${i};margin:0"><q>${L(x.q[0],x.q[1])}</q>
  <figcaption class="who">${av(x.av)}<span><b>${L(x.who[0],x.who[1])}</b><small>${L(x.what[0],x.what[1])}</small></span></figcaption></figure>`).join('');

/* ---------------- earnings calculator ---------------- */
const cP=$('#cPrice'), cH=$('#cHours'), oE=$('#oEarn'); let shown=0, calcRaf=0;
function calc(){
  const p=+cP.value, h=+cH.value, target=p*h*4.33*.85;
  $('#oPrice').textContent=p+' ₾'; $('#oHours').textContent=h;
  [cP,cH].forEach(r=>r.style.setProperty('--fill',((r.value-r.min)/(r.max-r.min)*100)+'%'));
  cancelAnimationFrame(calcRaf); const from=shown, s0=performance.now();
  const tick=now=>{const k=Math.min(1,(now-s0)/(RM?1:350)); shown=from+(target-from)*(1-Math.pow(1-k,3)); oE.textContent=fmt(shown)+' ₾'; if(k<1)calcRaf=requestAnimationFrame(tick)};
  calcRaf=requestAnimationFrame(tick);
}
[cP,cH].forEach(r=>r.addEventListener('input',calc));

/* ---------------- footer slots ---------------- */
function renderSlots(){$('#slots').innerHTML=T.slice(0,3).map((t,i)=>`<li style="animation-delay:${i*80}ms">${av(t.id)}<span><b>${L(t.ka,t.en)}</b><small>${L(t.subj[0],t.subj[1])}</small></span><b class="t">${L('თავისუფალი','Open')}</b></li>`).join('')}
renderSlots();
/* live tutors from the database */
(async()=>{for(let i=0;i<50&&!BR()?.tutors;i++)await new Promise(r=>setTimeout(r,100));
  const rows=await BR()?.tutors?.(); if(!rows)return;
  const keys=Object.keys(AV).filter(k=>!/^q\d|student/.test(k));
  rows.forEach((t,i)=>{if(!AV[t.id])AV[t.id]=AV[t.avatar_key]||AV[keys[i%keys.length]]});
  T=rows; renderDeck(); renderFilters(); renderGrid(); renderSlots(); applyReal(await BR().stats());})();
function applyReal(st){
  const n=T.length, prices=T.map(t=>t.price).filter(Boolean), min=prices.length?Math.min(...prices):0;
  // hero proof row
  const proof=$('.proof');
  if(proof){ if(!n){proof.style.display='none'} else {
    const rv=st.reviews.length, avg=rv?st.reviews.reduce((a,r)=>a+r.rating,0)/rv:0; const d=$$(':scope > div',proof);
    if(d[0]){const sp=d[0].children[1]; if(rv) sp.innerHTML=L(`${fmt(rv)} შეფასება`,`${fmt(rv)} review${rv===1?'':'s'}`); else d[0].style.display='none'}
    if(d[1]){ if(rv) $('b',d[1]).textContent=avg.toFixed(1)+' ★'; else d[1].style.display='none'}
    if(d[2]) $('b',d[2]).textContent=fmt(n);
    if(d[3]) $('b',d[3]).textContent=min+' ₾';
  }}
  // category tiles
  $$('.tile[data-cat]').forEach(tile=>{const m=$('.tile__meta > span',tile); if(!m)return; const list=T.filter(t=>t.cat===tile.dataset.cat);
    if(!list.length){m.innerHTML=L('მასწავლებლები მალე','Tutors coming soon');return}
    const lo=Math.min(...list.map(t=>t.price)); m.innerHTML=`<span class="num">${list.length}</span> ${L(`მასწავლებელი · ${lo} ₾-დან`,`tutor${list.length===1?'':'s'} · from ${lo} ₾`)}`});
  // browse-all button
  $$('a[href="/tutors"]').forEach(a=>{const k=$('span[lang="ka"]',a), e=$('span[lang="en"]',a); if(k&&/1,240/.test(k.textContent)){k.textContent=n?`ყველა ${fmt(n)} მასწავლებელი`:'ყველა მასწავლებელი'; e.textContent=n?`Browse all ${fmt(n)} tutors`:'Browse tutors'}});
  // subject counts
  SUBJ.forEach(s=>{const m=st.subjects.find(x=>x.name_en===s.en||x.name_ka===s.ka); s.n=m?m.tutor_count:0});
  // student quotes -> real featured reviews
  const qs=$('#quotes'); const real=st.reviews.filter(r=>r.body_ka||r.body_en).slice(0,5);
  if(!real.length){qs.closest('section').style.display='none'} else {
    qs.innerHTML=real.map((r,i)=>`<figure class="quote ${i===0?'quote--big':''}" style="--i:${i};margin:0"><q>${L(esc(r.body_ka||r.body_en),esc(r.body_en||r.body_ka))}</q><figcaption class="who">${av(['q1','q2','q3','q4','student'][i%5])}<span><b>${L(esc(r.author_ka),esc(r.author_en))}</b><small>${'★'.repeat(r.rating)}</small></span></figcaption></figure>`).join('')}
}
function esc(x){return String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}

/* ---------------- newsletter ---------------- */
$('#news').addEventListener('submit',e=>{e.preventDefault();const i=$('#em'),m=$('#emMsg'),ok=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.value.trim());
  i.setAttribute('aria-invalid',!ok); m.className='news__msg '+(ok?'ok':'err');
  m.innerHTML=ok?L('გამოწერილია. პირველი წერილი ნოემბერში მოვა.','You’re in. The first email arrives in November.'):L('მისამართი არასწორია. შეამოწმე @ და დომენი.','That address doesn’t look right. Check the @ and the domain.');
  if(ok){BR()?.subscribe(i.value.trim(),lang());i.value=''}});

/* ---------------- language + theme ---------------- */
function setLang(l,anim){const go=()=>{site.dataset.lang=l;root.lang=l;
    $$('[data-setlang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.setlang===l));
    $('#o1').textContent=tr('რეკომენდებული','Recommended');$('#o2').textContent=tr('ფასი: იაფიდან','Price: low to high');$('#o3').textContent=tr('შეფასება','Rating');
    q.setAttribute('aria-label',tr('რისი სწავლა გინდა?','What do you want to learn?'));
    renderGrid(); store.set('gza-lang',l)};
  if(anim&&document.startViewTransition&&!RM)document.startViewTransition(go);else go()}
$$('[data-setlang]').forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.setlang,true)));
const effTheme=()=>root.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
$('#themeBtn').addEventListener('click',()=>{const n=effTheme()==='dark'?'light':'dark';const go=()=>{root.dataset.theme=n;store.set('gza-theme',n)};
  if(document.startViewTransition&&!RM)document.startViewTransition(go);else go()});

/* ---------------- header + dock ---------------- */
const hdr=$('#hdr'), dock=$('#dock'); let ftrIn=false;
new IntersectionObserver(es=>{ftrIn=es[0].isIntersecting;onScroll()}).observe($('#footer'));
function onScroll(){hdr.classList.toggle('stuck',scrollY>8);dock.classList.toggle('on',scrollY>$('.hero').offsetHeight*.7&&!ftrIn)}
addEventListener('scroll',onScroll,{passive:true});

/* ---------------- reveals + route drawing ---------------- */
function reveals(){
  const els=[...$$('.head'),...$$('.rv')]; els.forEach(e=>e.classList.add('rv'));
  if(RM)return;
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.remove('pre');io.unobserve(e.target);setTimeout(()=>e.target.classList.remove('rv'),1200)}}),{rootMargin:'0px 0px -8% 0px'});
  els.forEach(e=>{if(e.getBoundingClientRect().top>innerHeight){e.classList.add('pre');io.observe(e)}else e.classList.remove('rv')});
  const dio=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){draw(e.target);dio.unobserve(e.target)}}),{threshold:.6});
  $$('.draw').forEach(p=>{p.classList.add('pre-draw'); const inHero=p.closest('.hero'); if(inHero)setTimeout(()=>draw(p),650); else dio.observe(p.closest('svg'))});
}
function draw(el){const p=el.matches('.draw')?el:$('.draw',el); if(!p)return; p.classList.add('go'); requestAnimationFrame(()=>p.classList.remove('pre-draw'))}

/* ---------------- boot ---------------- */
renderFilters();
const sl=store.get('gza-lang'); setLang(sl==='en'?'en':'ka',false);
const th=store.get('gza-theme'); if(th==='dark'||th==='light')root.dataset.theme=th;
phCycle(); calc(); onScroll(); reveals(); renderQ();
})();
}
