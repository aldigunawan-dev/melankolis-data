'use strict';
const pages = {home:'Ikhtisar',time:'Linimasa',map:'Peta relasi',threads:'Setup & payoff',know:'Pengetahuan',ideas:'Bank ide',check:'Cek konsistensi',changes:'Riwayat'};
const el = element;
function btn(label,action,cls='button quiet'){
  const b=el('button',cls,label); b.type='button'; b.onclick=action; return b;
}
function go(page){
  Object.assign(state,{page,reader:null,category:'all',trail:[],filters:{}});
  searchInput.value=''; announce(); render(); window.scrollTo(0,0);
}
function drawNav(){
  const rail=byId('explore'); rail.replaceChildren();
  if(!hasArchive()) return;
  for(const [id,label] of Object.entries(state.folder?{...pages,folder:'Folder Drive'}:pages)){
    const b=btn(label,()=>go(id),'category');
    if(state.page===id)b.setAttribute('aria-current','true');
    rail.append(b);
  }
  if(state.page)nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
  syncLabel();
}
function field(s,key){
  const v=s?.markdown.match(new RegExp('^[ \\t]*(?:[-*] )?(?:\\*\\*)?(?:'+key+')(?:\\*\\*)?:[ \\t]*(?:\\*\\*)?([^\\r\\n]+)','im'));
  return v?v[1].trim().replace(/[\x60*]/g,''):'';
}
function jump(d,s,label,cls='button quiet'){return btn(label,()=>openDocument(d,s),cls)}
function summary(text,n=165){return text.length>n?text.slice(0,n).trim()+'…':text}
function sectionRow(d,s,meta,copy){
  const b=jump(d,s,'','result');
  b.append(el('span','metadata',meta||d.title),el('strong','',s.label));
  if(copy)b.append(el('p','',copy));
  return b;
}
function group(title){view.append(el('h2','group',title))}
function empty(message='Belum ada bagian yang cocok dengan pilihan ini.'){view.append(el('p','empty',message))}
function filter(key,label,opts){
  const select=el('select','select');
  select.setAttribute('aria-label',label);
  for(const opt of opts) select.add(new Option(opt[1],opt[0]));
  if(opts.some(o=>o[0]===state.filters[key]))select.value=state.filters[key];
  select.onchange=()=>{state.filters[key]=select.value;render()};
  byId('filters').append(select);
  return select.value;
}
function makeIndex(){
  const rows=state.docs.flatMap(d=>d.sections.map(s=>({d,s})));
  const actors=state.docs.filter(d=>d.category==='characters'&&!/SUPPORTING/.test(d.name));
  const acts=new Map(), events=[],threads=[],arcs=[],knowledge=[],issues=[];
  const files=new Map();
  for(const d of state.docs){
    if(files.has(d.name))issues.push([d,d.sections[0],'Nama berkas ganda · '+d.name]);
    files.set(d.name,d);
    const ids=new Set();
    for(const s of d.sections){
      if(!s.depth)continue;
      if(ids.has(s.key)&&/^[A-Z]/.test(s.key))issues.push([d,s,'ID bagian ganda · '+s.key]);
      ids.add(s.key);
    }
  }
  for(const {d,s} of rows){
    const a=s.key.match(/^(PL|AS)-CH(\d+)-A(\d+)(?:-|$)/i);
    if(a){
      const id=Number(a[2])+'.'+Number(a[3]);
      const act=acts.get(id)||{id,ch:+a[2],num:+a[3]};
      const kind=a[1].toUpperCase()==='AS'?'receipt':'plan';
      if(!act[kind])act[kind]={d,s};
      else (act.more??=[]).push({d,s});
      acts.set(id,act);
    }else if(/^PL-(?:B\d+-|TRACK-|CH0-|AFTER-ENDING|BABAK-)/.test(s.key))arcs.push({d,s});
    if(/^EV-BS-/.test(s.key)&&!/SCOPE/.test(s.key)&&s.depth===2)events.push({d,s});
    const status=field(s,'State');
    if(status&&/^TH-/.test(s.key))threads.push({d,s,status});
    if(s.depth && (d.category==='characters'||d.category==='plot')){
      const lines=s.markdown.split('\n').filter(l=>/pengetahuan|tidak tahu|belum tahu|tidak mengetahui|belum mengetahui|baru mengetahui|sudah tahu|knowledge|batas informasi|tidak kenal|belum mengenal/i.test(l));
      if(lines.length||/knowledge|pengetahuan/i.test(s.label))knowledge.push({d,s,lines:lines.length?lines:[s.text]});
    }
    const seen=new Set();
    for(const [ref,name,key] of s.markdown.matchAll(/\b([A-Z][A-Z0-9_]+)(?:\.md)?#([A-Z][\w-]*)/g)){
      if(ref==='FILE#SECTION_ID'||seen.has(ref))continue;seen.add(ref);
      const target=files.get(name);
      if(!target||!target.sections.some(x=>x.key===key))issues.push([d,s,(target?'Bagian tidak ditemukan':'Berkas belum dimuat')+' · '+ref]);
    }
  }
  const timeline=[...acts.values()].sort((x,y)=>x.ch-y.ch||x.num-y.num);
  for(const a of timeline){
    const p=a.plan?.s,r=a.receipt?.s;
    a.status=field(r,'Status naskah')||field(p,'Lifecycle|Status')||'Belum berstatus';
    a.focal=field(r,'Focal|POV')||field(p,'Focal|POV');
    if(r&&p&&/PLANNED|belum ditulis/i.test(field(p,'Lifecycle')))issues.push([a.plan.d,p,'Sudah ada ringkasan, plot masih berstatus rencana']);
    if(r&&!p)issues.push([a.receipt.d,r,'Ringkasan tanpa pasangan nomor act di plot']);
  }
  return {rows,actors,timeline,threads,events,arcs,knowledge,issues};
}
function showPage(){
  const p=state.page,idx=state.idx??=makeIndex();
  const head=el('div','list-head');
  head.append(el('h1','',p==='folder'?'Folder Drive':pages[p]),btn('Dokumen baru',()=>edit(null),'button outline'));
  const tools=el('div','tools');tools.id='filters';
  view.append(head,tools);
  if(p==='folder')return folderReader.showFolder();
  if(p==='ideas'){
    const items=idx.rows.concat((state.folder?.extra||[]).map(d=>({d,s:d.sections[0]}))).filter(({d,s})=>d.category==='ideas'&&s.markdown.trim());
    const statuses=[...new Set(items.map(({s})=>field(s,'Status')||'Belum berstatus'))];
    const status=filter('idea','Status ide',[['','Semua status'],...statuses.map(x=>[x,x])]);
    tools.append(btn('Catat ide',()=>edit(null,true),'button primary'));
    if(!items.length)empty('Catat satu ide per berkas. Isi Status dengan Brainstorm, Rencana, Canon, Alternatif, Ditolak, atau Arsip. Nama berkas diawali IDE_.');
    for(const {d,s} of items){
      const st=field(s,'Status')||'Belum berstatus';
      if(!status||st===status)view.append(sectionRow(d,s,d.title+' · '+st,summary(s.text,320)));
    }
    return;
  }
  if(p==='changes')return historyView();
  if(p==='map')return relations(idx);
  if(p==='time')return chronology(idx);
  if(p==='threads'){
    const status=filter('status','Status setup',[['','Semua status'],...[...new Set(idx.threads.map(t=>t.status))].map(t=>[t,t])]);
    const rows=idx.threads.filter(t=>!status||t.status===status);
    if(!rows.length)return empty('Belum ada setup dengan penanda State.');
    for(const {d,s,status} of rows){
      const b=sectionRow(d,s,status+' · '+field(s,'Type'),field(s,'Open obligation')||s.text.slice(0,180));
      for(const [tag,key] of [['Bukti','Setup evidence'],['Syarat selesai','Close condition']]){
        if(field(s,key))b.append(el('p','',tag+' • '+field(s,key)));
      }
      view.append(b);
    }
    return;
  }
  if(p==='know'){
    const who=filter('who','Karakter',[['','Semua karakter'],...idx.actors.map(d=>[d.title.split(' ')[0],d.title])]);
    empty('Cuplikan yang menyebut batas pengetahuan. Periksa konteks dan waktu di sumber sebelum menyimpulkan siapa yang tahu.');
    let count=0;
    for(const {d,s,lines} of idx.knowledge){
      const hits=lines.filter(l=>!who||(d.title+' '+s.label+' '+l).toLowerCase().includes(who.toLowerCase()));
      if(hits.length){count++;view.append(sectionRow(d,s,d.title,summary(hits.join(' '),460)))}
    }
    if(!count)empty();return;
  }
  if(p==='check'){
    empty('Pemeriksaan mencakup rujukan FILE#ID, ID ganda dan perbedaan status antara plot dan ringkasan. Catatan ini perlu ditinjau penulis.');
    group(idx.issues.length+' hal untuk diperiksa');
    for(const [d,s,msg] of idx.issues)view.append(sectionRow(d,s,d.title,msg));
    return;
  }
  const board=el('div','metrics');
  for(const [label,n,to] of [['Act terindeks',idx.timeline.length,'time'],['Punya ringkasan',idx.timeline.filter(a=>a.receipt).length,'time'],['Setup terbuka',idx.threads.filter(t=>t.status==='OPEN').length,'threads'],['Perlu dicek',idx.issues.length,'check']]){
    const b=btn(label,()=>go(to),'metric');b.prepend(el('strong','',n));board.append(b);
  }
  view.append(board);
  if(state.folder)folderReader.folderBar();
  if(state.recent.length){
    group('Lanjut membaca');
    const row=el('div','tools'); for(const d of state.recent.slice(0,4))row.append(jump(d,null,d.title,'button outline'));
    view.append(row);
  }
  const latest=idx.timeline.filter(a=>a.receipt).at(-1);
  if(latest){
    group('Act terakhir dengan ringkasan');
    view.append(sectionRow(latest.receipt.d,latest.receipt.s,'Chapter '+latest.ch+' · Act '+latest.num,latest.status));
  }
  group('Semua dokumen');
  makeCards(activeDocs());
}
function chronology(idx){
  const mode=filter('mode','Urutan',[['acts','Chapter & act'],['events','Sebelum Chapter 1'],['arcs','Babak & alur lanjutan']]);
  if(mode!=='acts'){
    const rows=idx[mode];
    if(!rows.length)return empty();
    empty('Urutan mengikuti dokumen sumber. Pilih peristiwa untuk membaca rinciannya.');
    for(const {d,s} of rows)view.append(sectionRow(d,s,field(s,'Periode')||s.key,field(s,'Peserta utama')||summary(s.text)));
    return;
  }
  const chapter=filter('chapter','Chapter',[['','Semua chapter'],...[...new Set(idx.timeline.map(a=>a.ch))].map(c=>[String(c),'Chapter '+c])]);
  let count=0;
  for(const a of idx.timeline){
    if(chapter&&+chapter!==a.ch)continue;
    count++;
    const box=el('section','block line');
    const title=(a.receipt||a.plan).s.label.replace(/^Chapter \d+ Act \d+:\s*/i,'');
    box.append(el('span','tag','Chapter '+a.ch+'  /  Act '+a.num),el('h3','',title),el('span','source-status',a.status));
    if(a.focal)box.append(el('p','', 'Focal · '+a.focal));
    const links=el('div','tools');
    if(a.plan)links.append(jump(a.plan.d,a.plan.s,'Buka plot'));
    if(a.receipt)links.append(jump(a.receipt.d,a.receipt.s,'Buka ringkasan'));
    for(const {d,s} of a.more||[])links.append(jump(d,s,s.label));
    box.append(links); view.append(box);
  }
  if(!count)empty('Belum ada ID plot PL-CH…-A… atau ringkasan AS-CH…-A… di arsip ini.');
}


function relations({actors,timeline,rows}){
  if(actors.length<2)return empty('Impor setidaknya dua profil karakter untuk melihat peta.');
  const center=filter('center','Pusat peta',actors.map(d=>[d.path,d.title]));
  const mode=filter('until','Batas cerita',[['','Profil & seluruh alur'],...timeline.map(a=>[a.id,'Ringkasan s.d. Ch '+a.ch+' Act '+a.num])]);
  const focus=actors.find(d=>d.path===center);
  const scope=mode?timeline.slice(0,timeline.findIndex(a=>a.id===mode)+1).map(a=>a.receipt).filter(Boolean):rows.filter(({d})=>['plot','characters'].includes(d.category));
  function mentions({d,s},actor){
    const name=actor.title.split(' ')[0].toLowerCase();
    return d===actor || (s.label+' '+s.text).toLowerCase().split(/[^\p{L}\p{N}]+/u).includes(name);
  }
  const focusRows=scope.filter(r=>mentions(r,focus));
  const ranked=actors.filter(d=>d!==focus).map(actor=>({actor,hits:focusRows.filter(r=>mentions(r,actor))})).sort((a,b)=>b.hits.length-a.hits.length);
  empty('Angka menunjukkan jumlah bagian yang mengaitkan kedua nama, termasuk penyebutan dalam profil. Pilih nama untuk menelusuri buktinya. Batas act hanya memakai ringkasan yang tersedia.');
  const graph=el('div','graph');
  graph.append(jump(focus,null,focus.title,'hub'));
  const links=el('div','branches');
  const active=ranked.find(r=>r.actor.path===state.filters.pair)||ranked[0];
  for(const r of ranked){
    const b=btn(r.actor.title,()=>{state.filters.pair=r.actor.path;render()},'pair'+(r===active?' chosen':''));
    b.append(el('strong','',r.hits.length)); links.append(b);
  }
  graph.append(links);view.append(graph);
  group(focus.title+' × '+active.actor.title);
  if(!active.hits.length)empty();
  for(const {d,s} of active.hits){
    const term=(d===active.actor?focus:active.actor).title.split(' ')[0].toLowerCase();
    view.append(sectionRow(d,s,d.title+' · '+s.key,snippet(s.text,[term])));
  }
}
