'use strict';
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const root=document.documentElement;
root.classList.add('js');
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const go=sel=>{const el=$(sel);if(el)el.scrollIntoView({behavior:still?'auto':'smooth'})};

const toast=$('#toast');let tt;
const say=m=>{toast.textContent=m;toast.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>toast.classList.remove('on'),2000)};
const copyText=async(t,ok)=>{try{await navigator.clipboard.writeText(t);say(ok)}catch(e){say('Kopieren ging nicht, bitte von Hand markieren')}};

const code=[
  [['c','// hallo, schön dass du da bist']],
  [['k','const '],['v','dropzz'],['p',' = {']],
  [['pr','  name'],['p',': '],['s','"Max"'],['p',',']],
  [['pr','  alias'],['p',': '],['s','"DropzZ"'],['p',',']],
  [['pr','  alter'],['p',': '],['nu','27'],['p',',']],
  [['pr','  ort'],['p',': '],['s','"Gelsenkirchen"'],['p',',']],
  [['pr','  codetSeit'],['p',': '],['nu','2021'],['p',',']],
  [['pr','  weg'],['p',': '],['s','"Fachinformatiker AE"'],['p',',']],
  [['pr','  stack'],['p',': ['],['s','"Python"'],['p',', '],['s','"TS"'],['p',', '],['s','"Rust"'],['p','],']],
  [['pr','  hobbys'],['p',': ['],['s','"Coden"'],['p',', '],['s','"Musik"'],['p',', '],['s','"Gaming"'],['p','],']],
  [['pr','  ziel'],['p',': '],['s','"Backend"'],['p',',']],
  [['p','};']],
  [],
  [['k','export default '],['v','dropzz'],['p',';']]
];
const total=code.reduce((a,l)=>a+l.reduce((b,t)=>b+t[1].length,0)+1,0);
const ecode=$('#ecode'),pos=$('#pos');
const drawCode=n=>{
  let left=n,html='',ln=1,col=1;
  for(let i=0;i<code.length;i++){
    let row='';
    for(const [c,t] of code[i]){
      if(left<=0)break;
      const part=t.slice(0,left);left-=part.length;col=part.length;
      row+=`<span class="${c}">${esc(part)}</span>`;
    }
    const len=code[i].reduce((b,t)=>b+t[1].length,0);
    const done=left>0;
    const cur=(!done||i===code.length-1)?'<span class="cur"></span>':'';
    html+=`<div class="l"><span class="n">${i+1}</span><span>${row}${cur}</span></div>`;
    if(!done){ln=i+1;col=row?col+1:1;break}
    left-=1;ln=i+1;col=len+1;
  }
  ecode.innerHTML=html;
  pos.textContent=`Ln ${ln}, Col ${col}`;
};

const pd=t=>{const [y,m,d]=t.split('-').map(Number);return new Date(y,m-1,d)};
const DAY=864e5,today=new Date();today.setHours(0,0,0,0);
const uS=pd('2026-08-03'),uE=pd('2028-07-31'),ap1=pd('2027-09-29');
const U={total:Math.round((uE-uS)/DAY)+1};
U.day=Math.max(0,Math.min(U.total,Math.round((today-uS)/DAY)+1));
U.pct=Math.round(U.day/U.total*100);
U.toAp=Math.max(0,Math.round((ap1-today)/DAY));

const LEK=(window.LEKS||[]).map(x=>({...x,d:pd(x.datum),has:x.note!=null})).sort((a,b)=>a.d-b.d);
const lekDone=LEK.filter(x=>x.has),lekNext=LEK.filter(x=>!x.has&&x.d>=today);
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const lekAvgN=avg(lekDone.map(x=>x.note)),lekAvgP=avg(lekDone.filter(x=>x.prozent!=null).map(x=>x.prozent));
const dec=(n,k=2)=>n.toLocaleString('de-DE',{minimumFractionDigits:k,maximumFractionDigits:k});
const dmy=d=>d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
const inDays=d=>{const n=Math.round((d-today)/DAY);return n===0?'heute':n===1?'morgen':`in ${n} Tagen`};
const NOTE=['','sehr gut','gut','befriedigend','ausreichend','mangelhaft','ungenügend'];

const term=$('#term'),tout=$('#tout'),inl=$('#inl'),tin=$('#tin');
const P='<span class="q">➜</span> <span class="k">~</span> ';
const print=(html,cls='o')=>{const d=document.createElement('div');d.className=cls;d.innerHTML=html;tout.appendChild(d);term.scrollTop=term.scrollHeight;return d};
const h=t=>`<span class="hl">${t}</span>`;
const cmds={
  help:()=>`Befehle: ${['whoami','projekte','skills','hobbys','umschulung','lek','ziel','r6','musik','discord','code','clear'].map(h).join(', ')}`,
  whoami:()=>`max, 27, gelsenkirchen  ${h('(aka DropzZ)')}`,
  projekte:()=>'dropzz-bot   dropzzster   game-library\nretalhos   minecraft-server\nwebsite-cheats   autoclicker',
  skills:()=>'Python · SQL · PHP · TypeScript · JavaScript · Rust · GDScript',
  hobbys:()=>'zocken, sport, lego, rätsel, backen, kochen,\nmusik, filme und natürlich programmieren',
  r6:()=>`Rainbow Six Siege: ${h('15.000+ Stunden')} auf PC und PS.\nHöchster Rang: ${h('Champion')} (Konsole) · Mains: IQ & Ela\nDabei seit der Beta.`,
  siege:()=>cmds.r6(),
  musik:()=>`Deutschrap, ganz vorne ${h('Gzuz')}. Sonst fast alles.\nSpotify: ${h('rs_dropzz')}`,
  ziel:()=>`Nach der Umschulung: ${h('Backend-Entwicklung')}.`,
  ibb:()=>'Institut für berufliche Bildung. Gerade dran:\nPython, SQL, MariaDB, phpMyAdmin, PHP, HTML',
  discord:()=>`Name: ${h('vdropzz')}\nServer: Gaming, Programmieren und Changelogs\ndiscord.gg/6SBat4xr5S`,
  steam:()=>`steamcommunity.com/id/${h('therealdropzz')}`,
  twitch:()=>`twitch.tv/${h('therealdropzz')}`,
  github:()=>`github.com/${h('maxpazdzior')}`,
  linkedin:()=>`linkedin.com/in/${h('max-pazdzior')}`,
  umschulung:()=>`Fachinformatiker · Anwendungsentwicklung · IBB\n03.08.2026 bis Juli 2028 · ${h(U.pct+' % geschafft')}\nNoch ${U.toAp} Tage bis zur ersten IHK-Prüfung.`,
  lek:()=>{
    if(!LEK.length)return 'Noch keine LEKs eingetragen.';
    const w=Math.max(...LEK.map(x=>x.fach.length))+2;
    const rows=LEK.map(x=>`${esc(x.fach.padEnd(w))}${dmy(x.d).slice(0,6)}  `+(x.has?h(`Note ${x.note}`)+(x.prozent!=null?`  ${dec(x.prozent)} %`:''):x.d>=today?inDays(x.d):'Note ausstehend'));
    if(lekAvgN!=null)rows.push(`Schnitt: ${h(dec(lekAvgN))}`+(lekAvgP!=null?` · Ø ${dec(lekAvgP)} %`:''));
    return rows.join('\n');
  },
  noten:()=>cmds.lek(),
  kontakt:()=>{setTimeout(()=>go('#kontakt'),500);return `Discord: ${h('vdropzz')}  · springe zu Kontakt …`},
  code:()=>{setTimeout(()=>go('#code'),500);return 'öffne Code-Schnipsel …'},
  ls:()=>'about.txt   projekte/   code/   kontakt.txt',
  'cat about.txt':()=>'Hi, ich bin Max. Ich baue Bots, Tools und Apps.',
  date:()=>new Date().toLocaleString('de-DE'),
  exit:()=>'Hier gibt es keinen Ausgang. Scroll einfach weiter.',
  pwd:()=>'/home/dropzz'
};
const hist=[];let hi=0;
const run=raw=>{
  const c=raw.trim();
  print(P+esc(c),'ln');
  if(!c)return;
  hist.push(c);hi=hist.length;
  const lc=c.toLowerCase();
  if(lc==='clear'){tout.innerHTML='';return}
  if(lc.startsWith('sudo')){print('Netter Versuch. Root-Rechte hat hier nur Max.');return}
  if(lc.startsWith('echo ')){print(esc(c.slice(5)));return}
  if(lc.startsWith('rm ')){print('Lieber nicht. Hier wird nichts gelöscht.');return}
  const f=cmds[lc];
  print(f?f():`Befehl nicht gefunden: ${esc(c)}. Tippe ${h('help')}.`);
};
tin.addEventListener('keydown',e=>{
  if(e.key==='Enter'){run(tin.value);tin.value=''}
  else if(e.key==='ArrowUp'&&hist.length){hi=Math.max(0,hi-1);tin.value=hist[hi];e.preventDefault()}
  else if(e.key==='ArrowDown'&&hist.length){hi=Math.min(hist.length,hi+1);tin.value=hist[hi]||''}
});
term.addEventListener('click',()=>{if(inl.classList.contains('on')&&!getSelection().toString())tin.focus({preventScroll:true})});
const intro=async()=>{
  for(const c of ['whoami','projekte']){
    const d=print('','ln');
    for(let i=0;i<=c.length;i++){
      d.innerHTML=P+esc(c.slice(0,i))+'<span class="cur"></span>';
      if(!still)await wait(45+Math.random()*55);
    }
    d.innerHTML=P+esc(c);
    print(cmds[c]());
    if(!still)await wait(380);
  }
  print(`Jetzt du: tippe ${h('help')} und drück Enter.`);
  inl.classList.add('on');
  term.scrollTop=term.scrollHeight;
};
if(still){drawCode(total);intro()}
else{
  let n=0;drawCode(0);
  const tick=()=>{n+=2;drawCode(Math.min(n,total));if(n<total)setTimeout(tick,16+Math.random()*22);else intro()};
  setTimeout(tick,650);
}

const snips=(window.SNIPPETS||[]).map(x=>({...x,code:x.code.replace(/^\n/,'').replace(/\s+$/,'')}));
const stabs=$('#stabs'),scc=$('#scc'),gut=$('#gut'),sdesc=$('#sdesc'),scnt=$('#scnt'),scode=$('#scode');
stabs.innerHTML=snips.map((s,i)=>`<button class="stab" type="button" role="tab" id="tab-${s.id}" aria-selected="false" data-i="${i}"><i class="${s.icon}"></i>${esc(s.file)}</button>`).join('');
const tabs=$$('.stab');
const hsv=(hh,s,v)=>{const i=Math.floor(hh*6),f=hh*6-i,p=v*(1-s),q=v*(1-f*s),t=v*(1-(1-f)*s);const m=[[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6];return m.map(x=>Math.round(x*255))};
const swatches=()=>{const sw=sdesc.querySelector('.sw');if(!sw)return;sw.innerHTML=[1950,1960,1970,1980,1990,2000,2010,2020].map(y=>{const hue=(((y-1900)/10*0.083+0.55)%1+1)%1;const [r,g,b]=hsv(hue,.68,.66);return `<div style="background:rgb(${r},${g},${b})">${String(y).slice(2)}er</div>`}).join('')};
let cur=0;
const show=(i,focus)=>{
  cur=(i+snips.length)%snips.length;
  const s=snips[cur];
  tabs.forEach((t,k)=>{t.setAttribute('aria-selected',k===cur);t.tabIndex=k===cur?0:-1});
  let html;
  try{html=window.hljs?hljs.highlight(s.code,{language:s.lang,ignoreIllegals:true}).value:esc(s.code)}catch(e){html=esc(s.code)}
  scc.innerHTML=html;
  gut.textContent=s.code.split('\n').map((_,k)=>k+1).join('\n');
  sdesc.innerHTML=s.info;
  if(s.id==='cards')swatches();
  scnt.textContent=`${cur+1} / ${snips.length}`;
  scode.scrollTop=0;scode.scrollLeft=0;
  for(const el of [scode,sdesc]){el.classList.remove('swap');void el.offsetWidth;el.classList.add('swap')}
  stabs.scrollTo({left:Math.max(0,tabs[cur].offsetLeft-24),behavior:still?'auto':'smooth'});
  if(focus)tabs[cur].focus();
};
stabs.addEventListener('click',e=>{const b=e.target.closest('.stab');if(b)show(+b.dataset.i)});
stabs.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){show(cur+1,true);e.preventDefault()}if(e.key==='ArrowLeft'){show(cur-1,true);e.preventDefault()}});
$('#sprev').addEventListener('click',()=>show(cur-1));
$('#snext').addEventListener('click',()=>show(cur+1));
$('#scopy').addEventListener('click',()=>copyText(snips[cur].code,`${snips[cur].file} kopiert`));
const openSnip=id=>{const i=snips.findIndex(s=>s.id===id);if(i>=0)show(i);go('#code')};
$$('.see').forEach(b=>b.addEventListener('click',()=>openSnip(b.dataset.snip)));
show(0);

const cards=$$('#pg .card');
$$('.fb').forEach(b=>b.addEventListener('click',()=>{
  $$('.fb').forEach(x=>x.classList.toggle('on',x===b));
  const f=b.dataset.f;
  cards.forEach(c=>{
    const ok=f==='alle'||c.dataset.t.split(' ').includes(f);
    c.hidden=!ok;
    if(ok){c.classList.add('in');c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop')}
  });
}));

const steps=$$('#track li'),sd=steps.map(li=>pd(li.dataset.d));
let nextSet=false;
steps.forEach((li,i)=>{if(sd[i]<=today)li.classList.add('done');else if(!nextSet){li.classList.add('next');nextSet=true}});
const here=document.createElement('span');here.className='here';here.title='Heute';$('#track').appendChild(here);
let fillPct=0;
for(let i=0;i<sd.length-1;i++){
  if(today>=sd[i]){const k=Math.min(1,(today-sd[i])/(sd[i+1]-sd[i]));fillPct=(i+k)*(100/sd.length)}
}
if(today>=sd[sd.length-1])fillPct=100;
$('#pDay').textContent=U.day>0?`${U.day} / ${U.total}`:'–';
$('#pDayL').textContent=U.day>0?'Tage der Umschulung':'Die Umschulung startet am 03.08.2026';
$('#pPct').textContent=`${U.pct} %`;
$('#pAp').textContent=U.toAp>0?String(U.toAp):'geschafft';
$('#pApL').textContent=U.toAp>0?'Tage bis zur ersten IHK-Prüfung am 29.09.2027':'Erste IHK-Prüfung am 29.09.2027';
const tog=pd('2020-09-29');let yrs=today.getFullYear()-tog.getFullYear();if(today<new Date(today.getFullYear(),8,29))yrs--;$('#yrs').textContent=String(yrs);
const lsum=$('#lsum'),llist=$('#llist');
if(LEK.length){
  const nx=lekNext[0];
  lsum.innerHTML=[
    [lekAvgN!=null?dec(lekAvgN):'–','Notenschnitt'],
    [lekAvgP!=null?dec(lekAvgP,1)+' %':'–','im Schnitt erreicht'],
    [`${lekDone.length} / ${LEK.length}`,'LEKs mit Note'],
    [nx?esc(nx.fach):'–',nx?`nächste LEK, ${inDays(nx.d)} (${dmy(nx.d)})`:'keine LEK geplant']
  ].map(([b,s])=>`<div class="pc"><b>${b}</b><span>${s}</span></div>`).join('');
  llist.innerHTML=LEK.map(x=>{
    const st=x.has?'ok':x.d>=today?(x===nx?'up nx':'up'):'wait';
    const pct=x.prozent!=null?`<span class="lbar"><i style="--w:${Math.min(100,x.prozent)}%"></i></span><span class="mono">${dec(x.prozent)} %</span>`:'';
    const info=x.has?(NOTE[x.note]||'bewertet'):x.d>=today?`steht an · ${inDays(x.d)}`:'geschrieben · Note ausstehend';
    return `<li class="lr ${st}" data-n="${x.has?x.note:''}"><span class="ld mono">${dmy(x.d)}</span><span class="lf"><b>${esc(x.fach)}</b><small>${info}</small></span><span class="lp">${pct}</span><span class="lg" aria-label="${x.has?'Note '+x.note:'noch keine Note'}">${x.has?x.note:'?'}</span></li>`;
  }).join('');
}else{lsum.remove();llist.innerHTML='<li class="lr wait"><span class="lf"><small>Noch keine LEKs eingetragen.</small></span></li>'}
function fillTrack(){$('#track').style.setProperty('--fill',fillPct.toFixed(2)+'%');$('#pBar').style.width=U.pct+'%'}

const items=$$('.rv'),track=$('#track');
const count=el=>{
  const to=+el.dataset.to,pre=el.dataset.pre||'',suf=el.dataset.suf||'';
  if(still){el.textContent=pre+to.toLocaleString('de-DE')+suf;return}
  const t0=performance.now();
  const step=t=>{const k=Math.min(1,(t-t0)/1400);el.textContent=pre+Math.round(to*(1-(1-k)**3)).toLocaleString('de-DE')+suf;if(k<1)requestAnimationFrame(step)};
  requestAnimationFrame(step);
};
if('IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>{for(const e of es){if(e.isIntersecting){e.target.classList.add('in');const n=e.target.querySelector('.num');if(n)count(n);io.unobserve(e.target)}}},{threshold:.12,rootMargin:'0px 0px -40px 0px'});
  items.forEach(el=>io.observe(el));
  const tio=new IntersectionObserver(es=>{if(es[0].isIntersecting){fillTrack();tio.disconnect()}},{threshold:.4});
  tio.observe(track);
}else{items.forEach(el=>el.classList.add('in'));fillTrack()}

const bar=$('#bar'),navLinks=$$('.links a');
const secs=navLinks.map(a=>$(a.getAttribute('href')));
const onScroll=()=>{
  const hh=root.scrollHeight-innerHeight;
  bar.style.transform=`scaleX(${hh>0?scrollY/hh:0})`;
  let c=-1;secs.forEach((s,i)=>{if(s&&s.getBoundingClientRect().top<innerHeight*.4)c=i});
  if($('#tools').getBoundingClientRect().top<innerHeight*.4&&$('#kontakt').getBoundingClientRect().top>=innerHeight*.4)c=-1;
  navLinks.forEach((a,i)=>a.classList.toggle('on',i===c));
};
addEventListener('scroll',onScroll,{passive:true});onScroll();

const glow=$('#glow');
if(!still&&matchMedia('(pointer:fine)').matches){
  let tx=innerWidth*.7,ty=innerHeight*.3,x=tx,y=ty;
  addEventListener('pointermove',e=>{tx=e.clientX;ty=e.clientY},{passive:true});
  const loop=()=>{x+=(tx-x)*.08;y+=(ty-y)*.08;glow.style.transform=`translate(${x}px,${y}px)`;requestAnimationFrame(loop)};
  loop();
}else{glow.style.transform=`translate(${innerWidth*.7}px,${innerHeight*.25}px)`}

cards.forEach(c=>c.addEventListener('pointermove',e=>{
  const r=c.getBoundingClientRect();
  c.style.setProperty('--mx',`${e.clientX-r.left}px`);c.style.setProperty('--my',`${e.clientY-r.top}px`);
}));

$('#copy').addEventListener('click',()=>copyText('vdropzz','Discord-Name kopiert'));

const G={
  bot:[['img/bot-start.jpg','DropzZ Bot: die Desktop-App mit Songsuche, zuletzt gespielten Titeln und Player'],['img/bot-info.jpg','DropzZ Bot: Live-Infos mit Gateway-Ping, meistgenutzten Befehlen und Server-Statistik']],
  gl:[['img/gl-desk.jpg','Game Library: der Schreibtisch im 3D-Zimmer, mit Synthwave-Monitor und RGB-Lüftern'],['img/gl-shelf.jpg','Game Library: das Regal, Spiele nach Plattform sortiert'],['img/gl-r6.jpg','Game Library: ein Spiel aus dem Regal genommen, mit Spielzeit und Beschreibung'],['img/gl-r6-back.jpg','Game Library: umgedreht zeigt die Hülle ihre Rückseite'],['img/gl-sign.jpg','Game Library: das DropzZ-Leuchtschild an der Wand']],
  rt:[['img/rt-start.jpg','Retalhos de Portugal: der Startbildschirm'],['img/rt-home.jpg','Retalhos de Portugal: Übersicht mit nächster Probe und Anwesenheit (Namen geschwärzt)'],['img/rt-music.jpg','Retalhos de Portugal: Proben-Musik mit Tempo-Regler und Notizen (Namen geschwärzt)'],['img/rt-form.jpg','Retalhos de Portugal: Formationen auf der Bühne (Namen geschwärzt)'],['img/rt-plan.jpg','Retalhos de Portugal: druckfertiger Trainingsplan']]
};
const lb=$('#lb'),lbi=$('#lbimg'),lbc=$('#lbcap'),lbn=$('#lbn');
let lg=null,lix=0,lbLast=null;
const lbShow=i=>{
  lix=(i+lg.length)%lg.length;
  const [src,cap]=lg[lix];
  lbi.classList.add('ld');
  const pre=new Image();
  pre.onload=pre.onerror=()=>{lbi.src=src;lbi.alt=cap;requestAnimationFrame(()=>lbi.classList.remove('ld'))};
  pre.src=src;
  lbc.textContent=cap;lbn.textContent=`${lix+1} / ${lg.length}`;
  const nx=lg[(lix+1)%lg.length];if(nx){const n=new Image();n.src=nx[0]}
};
const lbOpen=(g,i)=>{lg=G[g];if(!lg)return;lbLast=document.activeElement;lb.classList.add('open');document.body.style.overflow='hidden';lbShow(i||0);$('#lbx').focus({preventScroll:true})};
const lbClose=()=>{lb.classList.remove('open');document.body.style.overflow='';if(lbLast&&lbLast.focus)lbLast.focus({preventScroll:true})};
$$('.shot').forEach(b=>b.addEventListener('click',()=>lbOpen(b.dataset.g,+(b.dataset.i||0))));
$('#lbx').addEventListener('click',lbClose);
$('#lbp').addEventListener('click',()=>lbShow(lix-1));
$('#lbnx').addEventListener('click',()=>lbShow(lix+1));
lb.addEventListener('click',e=>{if(e.target===lb||e.target.tagName==='FIGURE')lbClose()});
let tx0=null;
lb.addEventListener('touchstart',e=>{tx0=e.touches[0].clientX},{passive:true});
lb.addEventListener('touchend',e=>{if(tx0===null)return;const dx=e.changedTouches[0].clientX-tx0;if(Math.abs(dx)>50)lbShow(lix+(dx<0?1:-1));tx0=null});

const isMac=/Mac|iPhone|iPad/.test(navigator.platform||'');
if(isMac)$('#kkey').textContent='⌘K';
const pal=$('#pal'),pin=$('#pinput'),plist=$('#plist');
const acts=[
  {t:'Über mich',k:'Abschnitt',i:'fa-solid fa-user',a:()=>go('#ueber')},
  {t:'Umschulung',k:'Abschnitt',i:'fa-solid fa-graduation-cap',a:()=>go('#umschulung')},
  {t:'LEK-Tracker und Noten',k:'Abschnitt',i:'fa-solid fa-clipboard-check',a:()=>go('#lek')},
  {t:'Projekte',k:'Abschnitt',i:'fa-solid fa-folder-open',a:()=>go('#projekte')},
  {t:'Code-Schnipsel',k:'Abschnitt',i:'fa-solid fa-file-code',a:()=>go('#code')},
  {t:'Werkzeugkiste',k:'Abschnitt',i:'fa-solid fa-toolbox',a:()=>go('#tools')},
  {t:'Kontakt',k:'Abschnitt',i:'fa-solid fa-paper-plane',a:()=>go('#kontakt')},
  {t:'Hobbys und Rainbow Six',k:'Abschnitt',i:'fa-solid fa-gamepad',a:()=>go('#ueber')},
  {t:'Screenshots: Game Library',k:'Bilder',i:'fa-regular fa-images',a:()=>lbOpen('gl',0)},
  {t:'Screenshots: Retalhos de Portugal',k:'Bilder',i:'fa-regular fa-images',a:()=>lbOpen('rt',0)},
  {t:'Screenshots: DropzZ Bot',k:'Bilder',i:'fa-regular fa-images',a:()=>lbOpen('bot',0)},
  ...snips.map(s=>({t:`Code: ${s.file}`,k:'Datei',i:s.icon,a:()=>openSnip(s.id)})),
  {t:'Zufälliger Code-Schnipsel',k:'Aktion',i:'fa-solid fa-shuffle',a:()=>openSnip(snips[Math.floor(Math.random()*snips.length)].id)},
  {t:'Discord-Name kopieren',k:'Aktion',i:'fa-brands fa-discord',a:()=>copyText('vdropzz','Discord-Name kopiert')},
  {t:'Terminal benutzen',k:'Aktion',i:'fa-solid fa-terminal',a:()=>{go('#top');setTimeout(()=>tin.focus({preventScroll:true}),600)}},
  {t:'Nach oben',k:'Aktion',i:'fa-solid fa-arrow-up',a:()=>go('#top')}
];
let sel=0,shown=[],lastFocus=null;
const renderPal=()=>{
  const q=pin.value.trim().toLowerCase();
  shown=acts.filter(x=>x.t.toLowerCase().includes(q));
  sel=Math.max(0,Math.min(sel,shown.length-1));
  plist.innerHTML=shown.length?shown.map((x,n)=>`<li role="option" data-n="${n}" class="${n===sel?'on':''}" aria-selected="${n===sel}"><i class="${x.i}"></i><span>${esc(x.t)}</span><small>${x.k}</small></li>`).join(''):'<li class="none">Nichts gefunden</li>';
  const on=plist.querySelector('.on');if(on)on.scrollIntoView({block:'nearest'});
};
const openPal=()=>{lastFocus=document.activeElement;pal.classList.add('open');pin.value='';sel=0;renderPal();pin.focus()};
const closePal=()=>{pal.classList.remove('open');if(lastFocus&&lastFocus.focus)lastFocus.focus({preventScroll:true})};
const exec=n=>{const x=shown[n];if(!x)return;pal.classList.remove('open');x.a()};
$('#kbtn').addEventListener('click',openPal);
pin.addEventListener('input',()=>{sel=0;renderPal()});
pin.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){sel=Math.min(sel+1,shown.length-1);renderPal();e.preventDefault()}
  else if(e.key==='ArrowUp'){sel=Math.max(sel-1,0);renderPal();e.preventDefault()}
  else if(e.key==='Enter'){exec(sel);e.preventDefault()}
});
plist.addEventListener('click',e=>{const li=e.target.closest('li[data-n]');if(li)exec(+li.dataset.n)});
plist.addEventListener('mousemove',e=>{const li=e.target.closest('li[data-n]');if(li&&+li.dataset.n!==sel){sel=+li.dataset.n;renderPal()}});
pal.addEventListener('click',e=>{if(e.target===pal)closePal()});
addEventListener('keydown',e=>{
  if(lb.classList.contains('open')){
    if(e.key==='Escape')lbClose();
    else if(e.key==='ArrowRight')lbShow(lix+1);
    else if(e.key==='ArrowLeft')lbShow(lix-1);
    return;
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();pal.classList.contains('open')?closePal():openPal()}
  else if(e.key==='Escape'&&pal.classList.contains('open'))closePal();
});
})();
