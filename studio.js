'use strict';
const panel=byId('panel');
const enc=new TextEncoder();
const stamp=()=>new Date().toISOString();
const when=date=>new Date(date).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});
let guard=null;
function dismiss(event){
  if(panel.getAttribute('aria-busy')==='true'&&event)return false;
  if(guard&&!guard())return false;
  guard=null;panel.close();panel.replaceChildren();return true;
}
panel.oncancel=e=>{e.preventDefault();if(!state.busy)dismiss()};
function modal(title,wide=false){
  if(panel.open&&!dismiss())return;
  panel.className=wide?'wide':'';
  const head=el('div','panelhead'),h=el('h2','',title);h.id='panelTitle';
  const close=btn('×',dismiss);close.setAttribute('aria-label','Tutup');
  head.append(h,close);panel.replaceChildren(head);
  const body=el('div','sheet');panel.append(body);panel.showModal();panel.scrollTop=0;
  return body;
}
function input(placeholder,type='text',value=''){
  const f=el('input','entry'); f.type=type; f.placeholder=placeholder;
  f.setAttribute('aria-label',placeholder); f.autocomplete='off'; f.value=value;return f;
}
function bar(...buttons){const row=el('div','tools');row.append(...buttons);return row}
function info(s){return el('p','hint',s)}
function tell(msg,error=false){
  if(!panel.open){announce(msg,error);return}
  panel.querySelector('.notice')?.remove();
  const note=el('p','notice'+(error?' warn':''),msg);
  note.role='status';panel.querySelector('.sheet').prepend(note);panel.scrollTop=0;
}
function task(label,fn,css='button outline'){
  return btn(label,async e=>{
    const b=e.currentTarget;
    if(state.busy)return;
    b.disabled=true;state.busy=true;
    const current=panel.querySelector('.sheet');
    if(current){current.inert=true;panel.setAttribute('aria-busy','true')}
    const old=b.textContent;b.textContent='Memproses…';
    try{await fn()}catch(err){tell(err.message||'Tidak dapat menyelesaikan operasi.',true)}
    finally{
      if(current)current.inert=false;
      panel.removeAttribute('aria-busy');
      b.disabled=false;state.busy=false;b.textContent=old;
    }
  },css);
}
function resetSession(){
  state.folder?.controller.abort();state.folder=null;
  Object.assign(state,{page:'home',filters:{},idx:null,dirty:false,cache:null,selected:null});
}
function allowReplace(){
  return !state.busy&&(!state.dirty||confirm('Ada perubahan yang belum dicadangkan. Lanjutkan tanpa menyimpannya?'));
}
window.addEventListener('beforeunload',e=>{
  if(state.dirty||state.busy||guard){e.preventDefault();e.returnValue=''}
});
function syncLabel(){
  const n=state.docs.filter(d=>d.remote).length;
  byId('mode').textContent=n?'Drive · '+n+' berkas':state.folder?'Salinan Drive · baca':state.cache?'Simpanan terenkripsi':'Sesi lokal';
  byId('modeInfo').textContent=state.dirty?'Cadangkan perubahan lewat Simpan & ekspor.':'Perubahan dikirim ke Drive hanya saat kamu memilihnya.';
  byId('storage').textContent=state.dirty?'Simpan & ekspor •':'Simpan & ekspor';
}
function restoreMeta(docs,meta){
  if(meta?.format!==1||!Array.isArray(meta.records))throw Error('Riwayat tidak dikenal.');
  for(const d of docs){
    const record=meta.records.find(r=>r.path===d.path);
    if(!record)continue;
    if(typeof record.base!=='string'||!Array.isArray(record.versions)||!record.versions.every(v=>typeof v.raw==='string'&&typeof v.note==='string'&&typeof v.at==='string'&&Number.isFinite(Date.parse(v.at))))throw Error('Isi riwayat rusak.');
    d.base=record.base;d.versions=record.versions;
  }
}
function pack(history=true){
  const files=Object.create(null);
  for(const d of state.docs)files[d.path]=enc.encode(d.raw);
  if(history)files['arsip-riwayat.json']=enc.encode(JSON.stringify({format:1,records:state.docs.filter(d=>d.versions.length||d.base!==d.raw).map(({path,versions,base})=>({path,versions,base}))}));
  if(Object.values(files).reduce((n,v)=>n+v.length,0)>archiveLimit)throw Error('Arsip lebih dari 50 MB. Ekspor Markdown tanpa riwayat atau unduh dokumen satu per satu.');
  const bytes=fflate.zipSync(files);
  if(bytes.length>archiveLimit)throw Error('ZIP melebihi batas 50 MB.');
  return bytes;
}
function download(name,content,type){
  const a=el('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function exportZIP(full){
  download('Melankolis-'+(full?'riwayat-':'konteks-')+stamp().slice(0,19).replaceAll(':','')+'.zip',pack(full),'application/zip');
  if(full){state.dirty=false;syncLabel()}
  tell('Unduhan dimulai. Simpan berkas ini secara privat.');
}
function patch(){
  const ts=stamp().replace(/\D/g,'').slice(0,14).replace(/^(.{8})/,'$1_');
  const norm=t=>t.replace(/\r\n?/g,'\n').replace(/[“”]/g,'"').replace(/[‘’]/g,"'");
  const dokumentasi=state.docs.filter(d=>d.base&&norm(d.raw)!==norm(d.base)).map(d=>({
    file:d.path.replace(/^.*?\/(?=(bootstrap|references|mapping)\/)/i,''),
    ops:[{type:'replace',find:norm(d.base),replace:norm(d.raw)}]
  }));
  if(!dokumentasi.length)throw Error('Tidak ada perubahan berkas lama untuk diekspor. Dokumen baru tersedia melalui ZIP.');
  download('update_'+ts+'_melankolis.diff',JSON.stringify({meta:{timestamp:ts,session:'Editor arsip'},naskah:[],dokumentasi},null,2),'application/json');
  tell('Diff untuk '+dokumentasi.length+' berkas. Periksa kesesuaian salinan lokal dan Drive sebelum menjalankan skrip.');
}
function diffBox(old,now){
  const area=el('div','diff');
  const chunks=Diff.diffLines(old,now,{maxEditLength:2800,timeout:650})||[{removed:true,value:old},{added:true,value:now}];
  for(const c of chunks){
    const lines=c.value.split('\n');
    if(!c.added&&!c.removed&&lines.length>7)lines.splice(3,lines.length-6,'⋯ '+(lines.length-6)+' baris sama ⋯');
    area.append(el('pre',c.added?'added':c.removed?'removed':'same',(c.added?'+ ':c.removed?'− ':'  ')+lines.join('\n')));
  }
  return area;
}
function revise(d,raw,note){
  const parsed=parseDocument(d.path,raw,d.id);
  const versions=[{at:stamp(),raw:d.raw,note},...d.versions];
  Object.assign(d,parsed,{base:d.base,versions});
  state.dirty=true;state.idx=null;
}
function refreshDoc(d,msg){
  if(state.reader===d)render();else openDocument(d);
  announce(msg);window.scrollTo(0,0);
}
function edit(d,idea=false){
  const body=modal(d?'Edit konteks':'Dokumen baru',true);
  if(!body)return;
  const path=input('Nama berkas, misalnya CATATAN.md','text',d?.path||'');path.readOnly=!!d;
  if(idea)path.value='IDE_'+stamp().replace(/\D/g,'').slice(0,14)+'.md';
  const raw=d?.raw??(idea?'# Judul ide\n\n## Gagasan\n\nStatus: Brainstorm\n\nTokoh dan latar: \n\nIde: \n\nAlasan keputusan: \n':'# Judul\n\n');const box=el('textarea','editor');
  box.spellcheck=false;box.value=raw;box.setAttribute('aria-label','Markdown');
  const initial=box.value;
  const initialPath=path.value;
  const note=input('Ringkasan perubahan (opsional)');
  const preview=el('div','preview');preview.hidden=true;
  const tabs=bar();let mode=0;
  const buttons=['Tulis','Pratinjau','Perbedaan'].map((label,i)=>btn(label,()=>switchTab(i)));
  function switchTab(i){
    mode=i;buttons.forEach((b,j)=>b.classList.toggle('active',j===i));
    box.hidden=i!==0;preview.hidden=!i;preview.replaceChildren();
    if(i===1){
      const article=el('article');
      article.append(DOMPurify.sanitize(marked.parse(box.value),{ALLOWED_TAGS:'p b i em strong h1 h2 h3 h4 h5 h6 ul ol li pre code blockquote table thead tbody tr th td br hr del'.split(' '),ALLOWED_ATTR:[],RETURN_DOM_FRAGMENT:true}));
      preview.append(article);
    }else if(i===2)preview.append(diffBox(initial,box.value));
  }
  buttons.forEach(b=>tabs.append(b));switchTab(0);
  const jumpTo=el('select','select');jumpTo.setAttribute('aria-label','Lompat ke bagian');
  function outline(){
    jumpTo.replaceChildren(new Option('Lompat ke bagian',''));
    for(const m of box.value.matchAll(/^#{1,6}\s+(.+)$/gm))jumpTo.add(new Option(m[1].slice(0,95),String(m.index)));
  }
  outline();
  jumpTo.onchange=()=>{if(jumpTo.value!==''){switchTab(0);position(+jumpTo.value)}};
  function position(n){
    box.focus();box.setSelectionRange(n,n);
    const shadow=box.cloneNode();shadow.className='editor measure';shadow.style.width=box.offsetWidth+'px';shadow.value=box.value.slice(0,n);
    body.append(shadow);box.scrollTop=Math.max(0,shadow.scrollHeight-80);shadow.remove();
  }
  box.onchange=outline;
  const save=task('Simpan versi',async()=>{
    const file=path.value.trim();
    if(!eligible(file)||file.length>240)throw Error('Gunakan nama atau jalur berkas .md yang valid.');
    if(!box.value.trim())throw Error('Isi dokumen masih kosong.');
    if(!d&&state.docs.some(o=>o.path.toLowerCase()===file.toLowerCase()))throw Error('Nama berkas sudah ada.');
    if(!d&&state.docs.length>=documentLimit)throw Error('Arsip sudah berisi 1.000 berkas.');
    if(d&&box.value===initial)throw Error('Belum ada perubahan.');
    const text=raw.includes('\r\n')?box.value.replaceAll('\n','\r\n'):box.value;
    if(state.docs.reduce((n,x)=>n+(x===d?0:enc.encode(x.raw).length),enc.encode(text).length)>archiveLimit)throw Error('Isi akan melebihi 50 MB.');
    if(d)revise(d,text,note.value.trim()||'Edit konteks');
    else{
      d=parseDocument(file,text,state.docs.length);d.base='';state.docs.push(d);state.idx=null;state.dirty=true;
    }
    guard=null;dismiss();refreshDoc(d,'Versi tersimpan di sesi ini. Gunakan Simpan & ekspor untuk membuat cadangan.');
  },'button primary');
  body.append(path,tabs,jumpTo,box,preview,note,bar(save,btn('Batal',dismiss)),info('Versi disimpan di sesi aktif. Menulis ke Drive memerlukan langkah terpisah.'));
  guard=()=>(box.value===initial&&initialPath===path.value&&!note.value)||confirm('Buang perubahan yang belum disimpan?');
  box.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();save.click()}};
  const key=state.selected;
  if(d&&key&&raw.includes(key+' |'))position(box.value.indexOf(key+' |'));else (d?box:path).focus();
}
function compare(d,v){
  const body=modal('Bandingkan versi',true);
  if(!body)return;
  body.append(info(d.title+' · '+when(v.at)+' → sekarang'),info('Merah menunjukkan teks lama, hijau menunjukkan teks saat ini.'),diffBox(v.raw,d.raw),bar(btn('Pulihkan sebagai versi baru',()=>{
    if(!confirm('Pulihkan isi lama di sesi ini? Versi sekarang tetap ada di riwayat.'))return;
    revise(d,v.raw,'Pemulihan dari '+when(v.at));dismiss();refreshDoc(d,'Versi dipulihkan secara lokal.');
  },'button primary'),btn('Kembali',()=>historyPanel(d))));
}
function versionButton(d,v){
  const b=btn('',()=>compare(d,v),'result');
  b.append(el('span','metadata',when(v.at)+' · Sebelum perubahan'),el('strong','',d.title),el('p','',v.note));
  return b;
}
function historyPanel(d){
  const body=modal('Riwayat versi');
  body.append(info('Pilih versi sebelumnya untuk melihat perbedaan atau memulihkannya.'));
  if(d.remote)body.append(task('Muat revisi Drive',()=>driveRevisions(d,body)));
  if(!d.versions.length)body.append(info('Belum ada versi lokal sebelumnya.'));
  for(const v of d.versions)body.append(versionButton(d,v));
}
function historyView(){
  const items=state.docs.flatMap(d=>d.versions.map(v=>({d,v}))).sort((a,b)=>Date.parse(b.v.at)-Date.parse(a.v.at));
  if(!items.length)empty('Setelah kamu mengedit dokumen, versi sebelumnya muncul di sini.');
  for(const {d,v} of items)view.append(versionButton(d,v));
}
function readerTools(d,header){
  if(d.source)header.append(bar(folderReader.link(d.source),info(d.plain?'Hanya baca':'Edit lokal sampai ditautkan melalui Picker.')));
  if(d.plain)return;
  const tools=bar(btn('Edit konteks',()=>edit(d),'button primary'),btn('Riwayat ('+d.versions.length+')',()=>historyPanel(d),'button outline'),btn('Unduh .md',()=>download(d.path.split('/').at(-1),d.raw,'text/markdown')));
  if(d.remote)tools.append(btn('Tinjau Drive',()=>reviewDrive(d),'button outline'));
  header.append(tools);
  if(d.category==='characters'){
    const buttons=bar();
    for(const [label,re] of [['Identitas',/IDENTITAS/i],['Fisik',/PENAMPILAN|FISIK/i],['Psikologi',/INTI.KARAKTER|PSIKOLOGI/i],['Relasi',/RELASI|HUBUNGAN/i],['Dialog',/SPEECH|DIALOG|CARA.BICARA/i],['Perkembangan',/EMOTIONAL.ARC|PERKEMBANGAN/i],['Pengetahuan',/KNOWLEDGE|PENGETAHUAN/i]]){
      const s=d.sections.find(s=>s.depth&&re.test(s.key+' '+s.label));
      if(s)buttons.append(btn(label,()=>{byId(s.id)?.focus({preventScroll:true});byId(s.id)?.scrollIntoView()},'chip'));
    }
    header.append(buttons);
  }
}


// A single encrypted checkpoint. Browser storage never includes access tokens or Drive IDs.
function vault(next,expected){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('melankolis-data-v2',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('saves');
    req.onerror=()=>reject(Error('Penyimpanan browser tidak tersedia.'));
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('saves',next===undefined?'readonly':'readwrite'),store=tx.objectStore('saves'),get=store.get('archive');
      let conflict=false;
      get.onsuccess=()=>{
        if(next===undefined)return;
        if((get.result?.id||'')!==expected){conflict=true;tx.abort();return}
        if(next===null)store.delete('archive');else store.put(next,'archive');
      };
      tx.oncomplete=()=>{db.close();resolve(get.result)};
      tx.onabort=()=>{db.close();reject(Error(conflict?'Simpanan sudah berubah di tab lain. Ekspor ZIP dahulu.':'Penyimpanan gagal. Periksa ruang browser.'))};
    };
  });
}
async function derive(pass,salt){
  const base=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function unlock(record,pass){
  const key=await derive(pass,record.salt);
  try{return await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},key,record.data)}
  catch{throw Error('Frasa sandi tidak cocok atau cadangan rusak.')}
}
function localSave(read){
  const body=modal(read?'Buka simpanan':'Simpan di perangkat');if(!body)return;
  const pass=input('Frasa sandi','password'),verify=input('Ulangi frasa sandi','password');
  const submit=task(read?'Buka arsip':'Simpan terenkripsi',async()=>{
    const old=await vault();
    if(read){
      if(!old)throw Error('Simpanan tidak ditemukan.');
      const bytes=await unlock(old,pass.value);
      loadDocuments(readArchive(bytes));state.cache=old.id;dismiss();syncLabel();
    }else{
      if(pass.value.length<12||pass.value!==verify.value)throw Error('Isi dua frasa sandi identik, minimal 12 karakter.');
      if(old){
        if(state.cache&&old.id!==state.cache)throw Error('Ada versi baru di tab lain. Ekspor ZIP dahulu.');
        await unlock(old,pass.value);
        if(!state.cache&&!confirm('Ganti satu simpanan perangkat yang sudah ada dengan arsip ini?'))return;
      }
      const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),id=crypto.randomUUID();
      const key=await derive(pass.value,salt),data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,pack());
      await vault({id,salt,iv,data},old?.id||'');
      state.cache=id;state.dirty=false;dismiss();syncLabel();announce('Arsip dan riwayat disimpan terenkripsi di browser ini.');
    }
  },'button primary');
  body.append(info(read?'Simpanan ini hanya tersedia pada profil browser yang sama.':'Satu arsip per browser. Gunakan frasa sandi unik minimal 12 karakter. Tidak dapat direset. Ekspor ZIP cadangan sebelum menghapus data browser.'),pass);
  if(!read)body.append(verify);
  body.append(bar(submit,btn('Batal',dismiss)));
  if(read)body.append(task('Hapus simpanan perangkat',async()=>{
    const record=await vault();if(!record)return;
    if(confirm('Hapus permanen satu salinan terenkripsi di browser ini? Tindakan ini tidak dapat dibatalkan.')){
      await vault(null,record.id);dismiss();render();
    }
  },'button quiet'));
  pass.focus();
}
function setupStart(){
  const resume=view.querySelector('.resume');
  resume.onclick=()=>localSave(true);
  vault().then(old=>{resume.hidden=!old}).catch(()=>{});
  view.querySelector('.connect').onclick=driveDialog;
  view.querySelector('.autoDrive').onclick=folderReader.start;
}
function storage(){
  const body=modal('Simpan & ekspor');if(!body)return;
  if(state.folder)body.append(info('Salinan dan ekspor hanya menyertakan Markdown aktif. Naskah Google Docs dan arsip tetap di Drive.'));
  body.append(info('Simpan ulang setelah mengedit. ZIP berisi dokumen privat dalam bentuk terbaca.'),
    bar(btn('Simpan di perangkat',()=>localSave(false),'button primary'),btn('Google Drive',driveDialog,'button outline')),
    el('h3','','Unduh salinan'),
    bar(task('ZIP + riwayat',()=>exportZIP(true)),task('Markdown saja (.zip)',()=>exportZIP(false)),task('Ekspor .diff',patch)),
    info('ZIP memuat berkas Markdown yang dibaca aplikasi. Gambar dan berkas lain dalam arsip asal tidak disalin. File .diff berisi isi lama dan baru berkas yang diedit untuk skrip sinkronisasi lama, dengan normalisasi tanda kutip. Jangan terapkan .diff setelah mengirim perubahan yang sama ke Drive.'));
}
byId('storage').onclick=storage;
