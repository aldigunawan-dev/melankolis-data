'use strict';
// A short-lived, read-only session, independent of the per-file writer in drive.js.
const folderReader=(()=>{
  const scope='https://www.googleapis.com/auth/drive.readonly';
  const base='https://www.googleapis.com/drive/v3/files';
  const folderType='application/vnd.google-apps.folder';
  const docType='application/vnd.google-apps.document';
  const mime='application/vnd.google-apps.';
  const id=s=>{if(!/^[\w-]+$/.test(s))throw Error('ID Drive tidak valid.');return s};
  const special=path=>/(^|\/)(old|diff|public shared)(\/|$)/i.test(path);
  const protectedName=path=>/(^|\/)(\.env|\.git|credentials?|client_secret|token|service[_-]?account|private[_-]?key)([./_-]|$)/i.test(path);
  function link(item){
    const a=el('a','button outline','Buka di Drive');
    a.href='https://drive.google.com/open?id='+encodeURIComponent(id(item.id));
    a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function start(){
    const body=modal('Buka /Melankolis');if(!body)return;
    const clientId=drive.webClient;
    const field=input('Client ID aplikasi web','text',clientId);
    const login=btn('Masuk dengan Google',()=>{
      if(!/^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(field.value.trim()))return tell('Periksa Client ID Web.',true);
      login.disabled=true;
      const fail=()=>{if(body.isConnected){login.disabled=false;tell('Login dibatalkan atau izin baca belum diberikan. Periksa izin pop-up dan akun uji Google.',true)}};
      try{
        google.accounts.oauth2.initTokenClient({
          client_id:field.value.trim(),scope,include_granted_scopes:false,error_callback:fail,
          callback:r=>{
            if(!body.isConnected||panel.querySelector('.sheet')!==body)return;
            if(!r.access_token||!r.scope?.split(/\s+/).includes(scope))return fail();
            if(state.loading||state.docs.length||state.folder)return fail();
            scan(r.access_token);
          }
        }).requestAccessToken({prompt:'select_account'});
      }catch{fail()}
    },'button primary');
    login.disabled=true;
    body.append(info('Setelah login, aplikasi mencari folder Melankolis di Drive Saya dan memuat subfoldernya. Tidak perlu API key.'),
      el('p','notice','Google memberi izin baca dan unduh untuk seluruh Drive. Aplikasi ini hanya menelusuri /Melankolis. Mode ini tidak dapat menulis ke Drive.'),
      info('Isi hanya dimuat di tab ini. Untuk membatasi izin per berkas, gunakan Google Drive dengan Picker.'));
    if(!clientId)body.append(field);
    body.append(bar(login,btn('Pilih berkas saja',driveDialog)));
    drive.identity().then(()=>login.disabled=false).catch(()=>{if(body.isConnected)tell('Layanan Google gagal dimuat. Coba buka ulang saat online.',true)});
  }
  function plain(item,raw){
    const category=item.archive?'archive':/^naskah\//i.test(item.path)?'scripts':/^ide\//i.test(item.path)?'ideas':'notes';
    return {path:item.path,title:item.name,name:item.name,raw,category,plain:true,source:item,versions:[],
      sections:[{label:'Teks',key:'teks',depth:0,markdown:raw,text:raw,id:'bagian-0'}]};
  }
  async function scan(token){
    const body=modal('Memuat /Melankolis');
    const controller=new AbortController(),signal=controller.signal;
    const catalog={controller,entries:[],extra:[],pending:0,failed:0};
    const status=info('Mencari folder di Drive Saya…');status.role='status';
    const progress=el('progress');progress.setAttribute('aria-label','Progres pemuatan');
    body.append(status,progress,btn('Batal',()=>dismiss()));
    guard=()=>{controller.abort();return true};
    async function get(path,attempt=0){
      signal.throwIfAborted();
      const response=await fetch(base+path,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal});
      if([429,500,502,503,504].includes(response.status)&&attempt<3){
        await new Promise(resolve=>setTimeout(resolve,600*2**attempt+Math.random()*400));
        return get(path,attempt+1);
      }
      if(response.status===401)throw Error('Sesi Google berakhir. Masuk kembali.');
      if(response.status===403)throw Error('Periksa izin baca dan Google Drive API pada proyek OAuth Web.');
      if(!response.ok)throw Error('Drive tidak dapat dibaca ('+response.status+').');
      return response;
    }
    async function list(q){
      const files=[];let pageToken='';
      do{
        const query=new URLSearchParams({q:'trashed = false and '+q,spaces:'drive',pageSize:'1000',
          fields:'nextPageToken,incompleteSearch,files(id,name,mimeType,size)',...(pageToken?{pageToken}:{})});
        const data=await (await get('?'+query)).json();
        if(data.incompleteSearch)throw Error('Daftar Drive belum lengkap. Coba lagi.');
        files.push(...data.files);
        if(files.length>10000)throw Error('Terlalu banyak entri dalam satu folder.');
        pageToken=data.nextPageToken;
      }while(pageToken);
      return files;
    }
    let bytes=0;
    async function readText(item){
      const url='/'+id(item.id)+(item.mimeType===docType?'/export?mimeType=text%2Fplain':'?alt=media');
      const reader=(await get(url)).body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
      let raw='';
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        bytes+=value.byteLength;
        if(bytes>archiveLimit){await reader.cancel();throw Error('Batas 50 MB tercapai.')}
        raw+=decoder.decode(value,{stream:true});
      }
      return raw+decoder.decode();
    }
    async function load(items,background){
      const queue=items.slice();
      catalog.pending=items.length;
      progress.max=Math.max(1,items.length);progress.value=0;
      async function worker(){
        while(queue.length&&!signal.aborted){
          const item=queue.shift();
          try{
            if(bytes>=archiveLimit||Number(item.size)>archiveLimit)throw Error('Batas 50 MB tercapai.');
            const raw=await readText(item);
            if(signal.aborted)return;
            if(!raw.trim())item.status='Kosong';
            else if(item.editable){
              const doc=parseDocument(item.path,raw,item.index);
              doc.source=item;item.doc=doc;
            }else item.doc=plain(item,raw);
          }catch(e){
            if(signal.aborted)return;
            item.status=e.message||'Gagal dibaca';catalog.failed++;
          }
          catalog.pending--;
          if(!background){
            progress.value=items.length-catalog.pending;
            status.textContent='Memuat dokumen aktif · '+progress.value+' dari '+items.length;
          }else if(state.folder===catalog){
            updateCount();
          }
        }
      }
      await Promise.all(Array.from({length:Math.min(6,items.length)},worker));
    }
    try{
      const roots=await list("'root' in parents and mimeType = '"+folderType+"' and (name = 'Melankolis' or name = 'melankolis')");
      if(!roots.length)throw Error('Folder /Melankolis tidak ditemukan langsung di Drive Saya. Periksa akun dan nama folder.');
      if(roots.length!==1)throw Error('Ada beberapa folder /Melankolis di Drive Saya. Bedakan namanya dahulu.');
      const dirs=[{id:roots[0].id,path:''}],seen=new Set([roots[0].id]),names=new Set();
      for(const dir of dirs){
        status.textContent='Memeriksa /Melankolis/'+dir.path;
        for(const f of await list("'"+id(dir.id)+"' in parents")){
          if(seen.has(f.id))continue;
          seen.add(id(f.id));
          if(seen.size>10001)throw Error('Folder melebihi batas 10.000 entri.');
          const name=f.name.replaceAll('/','／');
          const path=(dir.path?dir.path+'/':'')+name;
          const item={...f,path,archive:special(path),index:catalog.entries.length};
          catalog.entries.push(item);
          if(protectedName(path)){item.status='Dilindungi';continue}
          if(f.mimeType===folderType){dirs.push(item);item.status='Folder';continue}
          if(f.mimeType!==docType&&(f.mimeType.startsWith(mime)||!(/\.(md|markdown|txt|diff)$/i.test(name)||f.mimeType==='text/plain'))){
            item.status='Buka di Drive';continue;
          }
          const key=path.toLowerCase();
          item.editable=!item.archive&&eligible(path)&&f.mimeType!==docType&&!names.has(key);
          names.add(key);
          item.status='Menunggu';item.text=true;
        }
      }
      catalog.entries.sort((a,b)=>collator.compare(a.path,b.path));
      const text=catalog.entries.filter(i=>i.text);
      const active=text.filter(i=>!i.archive),archive=text.filter(i=>i.archive);
      for(const extra of active.concat(archive).slice(documentLimit)){extra.text=false;extra.status='Batas 1.000 dokumen'}
      await load(active.filter(i=>i.text),false);
      if(signal.aborted||!body.isConnected)return;
      const docs=active.filter(i=>i.doc).map(i=>i.doc);
      catalog.extra=docs.filter(d=>d.plain);
      guard=null;dismiss();resetSession();drive.logout();
      Object.assign(state,{docs:docs.filter(d=>!d.plain),folder:catalog,demo:false,recent:[],limit:resultLimit});
      const older=archive.filter(i=>i.text);
      catalog.pending=older.length;
      go(docs.length?'home':'folder');
      announce('Folder Melankolis dibuka. '+docs.length+' dokumen aktif. Lihat semua berkas di Folder Drive.');
      await load(older,true);
      if(state.folder===catalog){
        updateCount();
        if(state.page==='folder'&&!state.reader)refreshFolder();
      }
    }catch(e){
      if(!signal.aborted&&body.isConnected){
        guard=null;controller.abort();body.replaceChildren(info(e.message||'Koneksi Drive terputus.'),bar(btn('Coba lagi',start),btn('Tutup',dismiss)));
      }
    }finally{token=''}
  }
  function updateCount(){
    const c=state.folder;
    const label=byId('folderCount');
    if(!label||!c)return;
    label.textContent=c.entries.length+' entri'+(c.pending?' · Memuat '+c.pending+' arsip lagi':'')+(c.failed?' · '+c.failed+' gagal dibaca':'');
  }
  function folderBar(){
    const button=btn('Folder Drive',()=>go('folder'),'button outline');
    const count=el('span','hint');count.id='folderCount';
    view.append(bar(button,count));updateCount();
  }
  function showFolder(){
    const c=state.folder;
    const select=el('select','select');select.setAttribute('aria-label','Subfolder');
    select.add(new Option('Semua folder',''));
    for(const i of c.entries.filter(i=>i.mimeType===folderType))select.add(new Option(i.path,i.path+'/'));
    select.value=state.filters.dir||'';
    const inputField=input('Cari nama atau isi, termasuk arsip','search',state.filters.query||'');
    const count=el('span','hint');count.id='folderCount';
    view.append(bar(select,count),inputField,el('div','folderRows'));
    select.onchange=()=>{state.filters.dir=select.value;refreshFolder()};
    inputField.oninput=()=>{state.filters.query=inputField.value;refreshFolder()};
    updateCount();refreshFolder();
  }
  function refreshFolder(){
    const list=view.querySelector('.folderRows');if(!list)return;
    const q=(state.filters.query||'').toLowerCase().trim(),dir=state.filters.dir||'';
    list.replaceChildren();
    const hits=state.folder.entries.filter(i=>i.path.startsWith(dir)&&(!q||i.path.toLowerCase().includes(q)||i.doc?.raw.toLowerCase().includes(q)));
    list.append(info(hits.length+' entri cocok'));
    let offset=0;
    function next(){
      for(const i of hits.slice(offset,offset+80)){
        const label=i.doc?(i.archive?'Arsip':i.doc.plain?'Baca':'Markdown'):i.status;
        const row=el('div','folderRow');
        if(i.doc)row.append(jump(i.doc,null,i.path,'result'));
        else if(i.mimeType===folderType&&i.status==='Folder')row.append(btn(i.path,()=>{state.filters.dir=i.path+'/';state.filters.query='';render()},'result'));
        else row.append(el('span','',i.path));
        row.append(el('small','hint',label),link(i));list.append(row);
      }
      offset+=80;
      if(offset<hits.length)list.append(btn('Tampilkan lagi',e=>{e.currentTarget.remove();next()}));
    }
    next();
  }
  return {start,link,folderBar,showFolder};
})();
