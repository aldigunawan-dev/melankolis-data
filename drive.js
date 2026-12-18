'use strict';
// Google OAuth access tokens live only in this closure. Imported files cannot supply remote IDs.
const drive=(()=>{
  // Public OAuth identifier for this deployment. Never embed a secret or API key.
  const hosted=location.origin==='https://aldigunawan-dev.github.io';
  const webClient=hosted?'848958461600-bu5l7erdmt2rkmma4ofbtp2ntteekpi3.apps.googleusercontent.com':'';
  const scope='https://www.googleapis.com/auth/drive.file';
  const root='https://www.googleapis.com/drive/v3/files';
  let auth='',expiry=0,config={},loading,gen=0;
  try{config=JSON.parse(localStorage.getItem('melankolis.oauth.web')||'{}')||{}}catch{}
  const valid=()=>auth&&Date.now()<expiry;
  function logout(){gen++;auth='';expiry=0}
  function script(src){
    return new Promise((ok,no)=>{
      const e=el('script');e.src=src;e.onload=ok;e.onerror=()=>no(Error('Pustaka Google gagal dimuat. Periksa koneksi dan izin browser.'));
      document.head.append(e);
    });
  }
  let identityLoading;
  async function identity(){
    if(!window.google?.accounts?.oauth2){
      try{await (identityLoading??=script('https://accounts.google.com/gsi/client'))}
      catch(e){identityLoading=null;throw e}
    }
  }
  async function init(){
    await identity();
    if(!window.gapi)await script('https://apis.google.com/js/api.js');
    await new Promise((ok,no)=>gapi.load('picker',{callback:ok,onerror:no,timeout:18000,ontimeout:()=>no(Error('Google Picker belum tersedia.'))}));
  }
  const safeId=id=>{if(!/^[\w-]+$/.test(id))throw Error('ID Drive tidak valid.');return id};
  function connect(body){
    const id=input('Client ID aplikasi web','text',config.id||webClient),project=input('Nomor proyek Google Cloud','text',config.project||id.value.split('-')[0]||''),key=input('API key khusus Google Picker','password',config.key||'');
    const remember=el('label','hint'),check=el('input');check.type='checkbox';check.checked=!!config.key;
    remember.append(check,' Ingat konfigurasi web di browser pribadi ini');
    const steps=el('details','guide');steps.open=!config.key;
    const link=(name,url)=>{const a=el('a','',name);a.href=url;a.target='_blank';a.rel='noreferrer';return a};
    const projectURL='?project=melankolis-gdocs';
    steps.append(el('summary','','Pengaturan Google Cloud'),
      info(hosted?'Client ID Web dan nomor proyek sudah diisi untuk Melankolis. Aktifkan kedua API di proyek yang sama.':'Aktifkan Google Drive API dan Google Picker API pada proyek yang sama.'),
      bar(link('Google Drive API','https://console.cloud.google.com/apis/library/drive.googleapis.com'+(hosted?projectURL:'')),link('Google Picker API','https://console.cloud.google.com/apis/library/picker.googleapis.com'+(hosted?projectURL:''))),
      info('Buat API key untuk web melalui Create credentials → API key. Pilih Websites dan tambahkan kedua alamat berikut secara terpisah.'),
      el('code','',location.origin+'/*'),el('br'),el('code','','https://docs.google.com/*'),
      info('Pilih Restrict key lalu Google Picker API dan Google Drive API. Simpan, kemudian tempel API key di kolom bawah. Jangan gunakan client secret atau token.'),
      link('Buka Credentials','https://console.cloud.google.com/apis/credentials'+(hosted?projectURL:'')));
    if(!hosted)steps.append(info('Gunakan OAuth Web application. Authorized JavaScript origin untuk situs ini adalah '+location.origin+'.'));
    const settings=el('details','guide');
    settings.open=!hosted;
    settings.append(el('summary','','OAuth Web · Client ID dan nomor proyek'),id,project);
    id.oninput=()=>{if(!project.value)project.value=id.value.trim().match(/^\d+/)?.[0]||''};
    const login=btn('Masuk dengan Google',()=>{
      const cfg={id:id.value.trim(),project:project.value.trim(),key:key.value.trim()};
      if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(cfg.id)||!/^\d+$/.test(cfg.project)||!/^AIza[\w-]{25,}$/.test(cfg.key))return tell('Periksa Client ID Web, nomor proyek dan API key Google Picker.',true);
      config=cfg;
      try{if(check.checked)localStorage.setItem('melankolis.oauth.web',JSON.stringify(cfg));else localStorage.removeItem('melankolis.oauth.web')}catch{}
      const request=++gen;
      const failure=()=>{if(request===gen)tell('Login belum berhasil. Periksa izin, jenis OAuth, origin dan pop-up browser.',true)};
      try{
        const client=google.accounts.oauth2.initTokenClient({client_id:cfg.id,scope,include_granted_scopes:false,
          callback:r=>{
            if(request!==gen||!body.isConnected)return;
            if(!r.access_token||!r.scope?.split(' ').includes(scope))return failure();
            auth=r.access_token;expiry=Date.now()+(Number(r.expires_in||3600)-45)*1000;
            dialog();
          },error_callback:failure});
        client.requestAccessToken({prompt:'select_account'});
      }catch{failure()}
    },'button primary');
    login.disabled=true;
    body.append(info('Pilih berkas Markdown yang boleh dibaca dan diperbarui. Token akses hanya disimpan selama sesi.'),steps,settings,key,remember,bar(login,btn('Lupakan konfigurasi',()=>{
      logout();config={};try{localStorage.removeItem('melankolis.oauth.web')}catch{}dialog();
    })));
    (loading??=init()).then(()=>login.disabled=false).catch(()=>{loading=null;tell('Tidak dapat memuat layanan Google. Buka ulang saat online.',true)});
  }
  async function request(url,opts={}){
    if(!valid())throw Error('Sesi Drive berakhir. Masuk lagi melalui Google Drive.');
    const token=auth;
    let r;
    try{r=await fetch(url,{...opts,cache:'no-store',redirect:'error',headers:{...opts.headers,Authorization:'Bearer '+token}})}
    catch{throw Error('Koneksi Drive terputus. Periksa versi di Drive sebelum mencoba lagi.')}
    if(token!==auth)throw Error('Sesi telah berubah.');
    if(!r.ok){
      if(r.status===401)logout();
      throw Error(({401:'Login ulang Google Drive diperlukan.',403:'Akses ditolak. Periksa izin berkas dan Drive API.',404:'Berkas tidak tersedia. Pilih ulang melalui Google Picker.',412:'Sumber berubah. Muat ulang sebelum menulis.',429:'Terlalu banyak permintaan. Coba lagi nanti.'})[r.status]||'Drive tidak dapat memproses permintaan ('+r.status+').');
    }
    return r;
  }
  const json=async(url,opts)=>(await request(url,opts)).json();
  const fields='id,name,mimeType,version,size,trashed,modifiedTime,capabilities(canEdit)';
  const meta=id=>json(root+'/'+safeId(id)+'?fields='+fields+'&supportsAllDrives=true');
  function validate(m){
    if(m.trashed||!eligible(m.name)||m.name.includes('/')||m.mimeType.startsWith('application/vnd.google-apps.'))throw Error('Pilih hanya berkas .md atau .markdown biasa di Drive.');
    if(!m.version||!Number(m.size)||Number(m.size)>archiveLimit)throw Error('Berkas kosong atau ukurannya melebihi batas.');
  }
  async function read(id){
    const a=await meta(id);validate(a);
    const content=await request(root+'/'+safeId(id)+'?alt=media&supportsAllDrives=true');
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await content.arrayBuffer());
    if(!raw.trim()||(await meta(id)).version!==a.version)throw Error('Berkas kosong atau berubah selama pengambilan. Silakan ulangi.');
    return {remote:a,raw};
  }
  async function batch(ids){
    if(!ids.length||ids.length>documentLimit)throw Error('Pilih 1 sampai 1.000 dokumen Markdown.');
    const startSession=state.docs;
    const pending=[...new Set(ids)],picked=[];let bytes=0;
    async function next(){
      while(pending.length){
        const f=await read(pending.shift());
        bytes+=enc.encode(f.raw).length;
        if(bytes>archiveLimit)throw Error('Total lebih dari 50 MB.');
        picked.push(f);
      }
    }
    await Promise.all(Array.from({length:Math.min(4,pending.length)},next));
    if(startSession!==state.docs)throw Error('Sesi berubah. Pilih ulang.');
    const docs=[...state.docs],matches=[];
    for(const item of picked){
      if(docs.some(d=>d.remote?.id===item.remote.id))continue;
      const path=item.remote.name;
      const same=docs.filter(d=>d.path.split('/').at(-1).toLowerCase()===path.toLowerCase());
      if(same.length){
        const d=same[0];
        if(same.length!==1||d.remote||(d.source&&d.source.id!==item.remote.id)||matches.some(pair=>pair[0]===d)||state.demo)throw Error('Nama '+path+' ambigu. Pilih satu berkas per nama di arsip kosong.');
        matches.push([d,item]);continue;
      }
      const doc=parseDocument(path,item.raw,docs.length);
      doc.remote=item.remote;docs.push(doc);
    }
    if(docs.length>documentLimit||docs.reduce((sum,d)=>sum+enc.encode(d.raw).length,0)>archiveLimit)throw Error('Arsip terlalu besar.');
    if(matches.length&&!confirm('Tautkan '+matches.length+' nama yang cocok ke berkas Drive pilihanmu? Isi lokal tidak akan diganti. Tinjau tiap berkas sebelum mengirim.'))return;
    for(const [d,item] of matches){
      d.remote=item.remote;d.changed=d.base!==item.raw;
      if(d.raw===item.raw)d.base=item.raw;
      else if(d.base!==item.raw)d.needsPull=true;
    }
    if(!state.docs.length&&!state.folder)resetSession();
    state.docs=docs.sort((a,b)=>collator.compare(a.title,b.title));state.idx=null;
    dismiss();go('home');announce('Drive terhubung. '+docs.length+' dokumen aktif. Gunakan Google Drive untuk memeriksa pembaruan.');
  }
  function picker(){
    if(!valid())return dialog();
    const p=google.picker;
    const view=new p.DocsView(p.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(false);
    const ui=new p.PickerBuilder().addView(view).enableFeature(p.Feature.MULTISELECT_ENABLED)
      .setTitle('Pilih dokumen Markdown').setDeveloperKey(config.key).setAppId(config.project).setOAuthToken(auth)
      .setCallback(data=>{
        if(data.action===p.Action.CANCEL)return dialog();
        if(data.action===p.Action.PICKED){
          const body=modal('Ambil dari Drive');
          const ids=data.docs.map(d=>d.id);
          body.append(info(ids.length+' pilihan. Berkas akan ditambahkan ke sesi ini. Berkas yang sudah ditautkan dilewati.'),task('Buka pilihan',()=>batch(ids),'button primary'));
        }
      }).build();
    dismiss();ui.setVisible(true);
  }
  async function granted(body){
    const list=el('div','listpick');let pageToken='';
    do{
      const params=new URLSearchParams({q:"trashed = false and (name contains '.md' or name contains '.markdown')",fields:'nextPageToken,files(id,name)',pageSize:'200'});
      if(pageToken)params.set('pageToken',pageToken);
      const data=await json(root+'?'+params);
      for(const f of data.files.filter(f=>eligible(f.name))){
        const label=el('label'),box=el('input');box.type='checkbox';box.value=f.id;
        label.append(box,' '+f.name);list.append(label);
      }
      pageToken=data.nextPageToken;
    }while(pageToken&&list.children.length<1000);
    if(!list.children.length)return tell('Belum ada dokumen yang diizinkan. Gunakan Pilih berkas Drive.');
    body.querySelector('.granted')?.remove();
    const group=el('section','granted');
    group.append(list,bar(btn('Pilih semua',()=>list.querySelectorAll('input').forEach(i=>i.checked=true)),task('Buka pilihan',()=>batch([...list.querySelectorAll(':checked')].map(i=>i.value)),'button primary')));
    body.append(group);
  }
  function dialog(){
    const body=modal('Google Drive');if(!body)return;
    if(!valid())return connect(body);
    const account=info('Google Drive terhubung');body.append(account);
    json('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)').then(a=>{
      if(a.user)account.textContent='Akun aktif · '+(a.user.emailAddress||a.user.displayName);
    }).catch(()=>{});
    const attached=state.docs.filter(d=>d.remote);
    body.append(info('Pilih berkas .md asli. Ulangi untuk subfolder lain. Setelah izin diberikan, kamu bisa memilihnya lagi dari daftar akses.'),
      bar(task('Pilih berkas Drive',picker,'button primary'),task('Daftar akses',()=>granted(body)),
      btn('Keluar',()=>{logout();dismiss();announce('Sesi Google ditutup. Tutup arsip untuk menghapus dokumen dari sesi ini.')})));
    if(attached.length){
      body.append(el('h3','','Dokumen tertaut'),task('Periksa pembaruan',async()=>{
        let updates=0;
        for(const d of attached){
          const newer=(await meta(d.remote.id)).version!==d.remote.version;
          if(newer)updates++;
          d.changed=newer;
        }
        dialog();tell(updates+' sumber berubah. Tinjau tiap berkas sebelum menyinkronkan.');
      }));
      for(const d of attached)body.append(btn((d.changed?'Drive berubah · ':'')+(d.base!==d.raw?'Edit lokal · ':'')+d.title,()=>review(d),'result'));
    }
    const local=state.docs.filter(d=>!d.remote);
    if(local.length&&!state.demo){
      const pick=el('select','select');pick.setAttribute('aria-label','Dokumen lokal');
      local.forEach(d=>pick.add(new Option(d.title,d.path)));
      body.append(el('h3','','Salinan baru di Drive'),info('Pilih satu berkas lokal. Membuat berkas baru di Drive Saya tanpa menimpa nama serupa.'),pick,task('Buat salinan',async()=>{
        const d=local.find(x=>x.path===pick.value);
        const name=d.path.split('/').at(-1);
        if(!confirm('Kirim '+name+' sebagai berkas BARU ke Drive akun aktif?'))return;
        const boundary='m'+crypto.randomUUID();
        const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name,mimeType:'text/markdown'})+'\r\n--'+boundary+'\r\nContent-Type: text/markdown\r\n\r\n',d.raw,'\r\n--'+boundary+'--']);
        const created=await json('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields='+fields,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
        d.remote=created;d.base=d.raw;dismiss();refreshDoc(d,'Salinan baru telah ditautkan.');
      }));
    }
  }
  async function review(d){
    if(!valid())return dialog();
    const body=modal('Tinjau Drive',true);if(!body)return;
    body.append(info('Memeriksa sumber…'));
    try{
      const {raw,remote}=await read(d.remote.id);
      if(!body.isConnected)return;
      const same=raw===d.raw, conflict=(raw!==d.base||d.needsPull)&&!same;
      body.replaceChildren(el('h3','',remote.name),info('Drive · '+when(remote.modifiedTime)+' → sesi lokal'));
      if(same){d.base=raw;d.remote=remote;d.changed=false;d.needsPull=false;body.append(info('Versi lokal dan Drive sama.'));return}
      if(conflict)body.append(el('p','notice warn','Isi di Drive berubah. Pengiriman diblokir. Unduh versi lokal sebelum mengambil sumber terbaru.'));
      body.append(diffBox(raw,d.raw));
      const controls=bar(btn('Unduh lokal',()=>download(remote.name,d.raw,'text/markdown')),btn('Ambil versi Drive',()=>{
        if(!confirm('Ganti isi lokal dengan versi Drive? Isi sebelumnya masuk riwayat sesi.'))return;
        revise(d,raw,'Ambil versi Drive');d.base=raw;d.remote=remote;d.changed=false;d.needsPull=false;dismiss();refreshDoc(d,'Versi Drive dimuat. Cadangkan riwayat melalui Simpan & ekspor.');
      },'button outline'));
      if(!conflict&&remote.capabilities?.canEdit)controls.append(task('Kirim ke Drive',async()=>{
        if(!confirm('Perbarui berkas asli '+remote.name+' di Google Drive?'))return;
        const latest=await meta(remote.id);
        if(!body.isConnected)throw Error('Tinjauan sudah ditutup.');
        if(latest.version!==remote.version||latest.trashed)throw Error('Drive berubah. Buka ulang tinjauan.');
        const url='https://www.googleapis.com/upload/drive/v3/files/'+safeId(remote.id)+'?uploadType=media&supportsAllDrives=true&fields='+fields;
        const result=await json(url,{method:'PATCH',headers:{'Content-Type':remote.mimeType},body:enc.encode(d.raw)});
        const verify=await read(remote.id);
        if(result.version!==verify.remote.version||verify.raw!==d.raw)throw Error('Tidak dapat mengonfirmasi perubahan. Periksa ulang Drive.');
        d.base=d.raw;d.remote=verify.remote;d.changed=false;d.needsPull=false;dismiss();refreshDoc(d,'Tersimpan dan diverifikasi di Drive.');
      },'button primary'));
      body.append(controls);
    }catch(e){tell(e.message,true)}
  }
  async function revisions(d,body){
    if(!valid())return dialog();
    const url=root+'/'+safeId(d.remote.id)+'/revisions';
    const list=el('div');let page='';
    do{
      const data=await json(url+'?fields=nextPageToken,revisions(id,modifiedTime,size)&pageSize=200'+(page?'&pageToken='+encodeURIComponent(page):''));
      for(const v of data.revisions||[]){
        if(+v.size>archiveLimit)continue;
        list.prepend(task('Drive · '+when(v.modifiedTime),async()=>{
          const raw=await (await request(url+'/'+safeId(v.id)+'?alt=media')).text();
          compare(d,{raw,at:v.modifiedTime,note:'Versi Drive'});
        },'result'));
      }
      page=data.nextPageToken;
    }while(page&&list.children.length<1000);
    if(!list.children.length)list.append(info('Tidak ada revisi Drive yang dapat dibaca.'));
    body.querySelector('.remoteVersions')?.remove();list.className='remoteVersions';body.append(list);
  }
  return {dialog,review,revisions,logout,identity,webClient};
})();
function driveDialog(){drive.dialog()}
function reviewDrive(d){drive.review(d)}
function driveRevisions(d,body){return drive.revisions(d,body)}
byId('clear').addEventListener('click',()=>{if(!state.docs.length)drive.logout()});
render();
