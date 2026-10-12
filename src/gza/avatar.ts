// @ts-nocheck
/* Flat cut-out SVG avatars shared by app pages (same recipe as the home page). */
const SK=['#F2C9A8','#E2AE8A','#C68D69','#8E5B3F'], HR=['#231A16','#4B2E22','#8C5A3A','#BDB5AC','#2E2A4A'];
export const AV={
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
export function av(id){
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
