'use strict';

const categories = [
  ['all', 'Semua dokumen'],
  ['characters', 'Karakter'],
  ['plot', 'Plot dan act'],
  ['world', 'Latar dan dunia'],
  ['motifs', 'Tema dan simbol'],
  ['notes', 'Referensi'],
  ['ideas','Ide'],
  ['scripts','Naskah'],
  ['archive','Arsip Drive'],
  ['recent', 'Terakhir dibaca']
];
const archiveLimit = 50 * 1024 * 1024;
const documentLimit = 1000;
const resultLimit = 100;
const markdownFile = /\.(?:md|markdown)$/i;
const byId = (id) => document.getElementById(id);
const filePicker = byId('files');
const searchInput = byId('search');
const view = byId('view');
const nav = byId('categories');
const messageBar = byId('status');
const state = { docs: [], category: 'all', reader: null, demo: false, loading: false, recent: [], trail: [], limit: resultLimit };
const collator = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function announce(message = '', error = false) {
  messageBar.textContent = message;
  messageBar.classList.toggle('error', error);
}

function stem(path) {
  return path.split('/').at(-1).replace(/^\d+-/, '').replace(markdownFile, '').toUpperCase();
}

function classify(path) {
  const name = stem(path);
  if (/^(IDE_|BANK_IDE|IDEA_)/.test(name)) return 'ideas';
  if (/THEME|SYMBOL|SIMBOL|MOTIF/.test(name)) return 'motifs';
  if (/CHARACTER|KARAKTER|TOKOH/i.test(path)) return 'characters';
  if (/PLOT|CHAPTER|BAB_|ACT_SUMMAR|SETUP_THREADS|EVENTS_BACKSTORY|^CH\d+_/.test(name)) return 'plot';
  if (/WORLD|DENAH|LOKASI|LATAR/.test(name) || /(?:^|\/)mapping\//i.test(path)) return 'world';
  return 'notes';
}

function headingLabel(text) {
  const separator = text.match(/^([A-Z0-9]+(?:-[A-Z0-9_]+)+)\s*\|\s*(.+)$/);
  if (separator) return { key: separator[1], label: cleanText(separator[2]) };
  const label = cleanText(text);
  return { key: label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''), label };
}

function cleanText(value) {
  return value.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*_~]/g, '').replace(/\s+/g, ' ').trim();
}

function parseDocument(path, text, index) {
  const name = stem(path);
  const tokens = marked.lexer(text);
  const rawTitle = tokens.find((token) => token.type === 'heading' && token.depth === 1)?.text;
  const title = rawTitle
    ? cleanText(rawTitle.replaceAll('_', ' ').replace(/\s+-+\s+CHARACTER FILE\s*$/i, ''))
    : name.replaceAll('_', ' ');
  const sections = [{ label: 'Pengantar', key: 'pengantar', depth: 0, markdown: '', id: 'bagian-0' }];
  let active = sections[0];
  let skippedTitle = false;
  for (const token of tokens) {
    if (token.type !== 'heading') {
      active.markdown += token.raw;
      continue;
    }
    if (!skippedTitle && token.depth === 1) {
      skippedTitle = true;
      continue;
    }
    const heading = headingLabel(token.text);
    active = { ...heading, depth: Math.max(2, token.depth), markdown: '', id: 'bagian-' + sections.length };
    sections.push(active);
  }
  if (!sections[0].markdown.trim() && sections.length > 1) sections.shift();
  for (const section of sections) {
    section.text = cleanText(section.markdown.replaceAll('_', ' '));
    const label = section.markdown.match(/^\s*(?:[-*]\s+)?(?:\*\*)?(Status(?: file)?|Information)(?:\*\*)?:(?:\*\*)?\s*([^\r\n]+)/im);
    section.status = label ? label[1] + ': ' + cleanText(label[2]) : '';
  }
  const pretty = title === title.toUpperCase() ? title.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bUks\b/g, 'UKS').replace(/\bSma\b/g, 'SMA') : title;
  return { raw:text, base:text, versions:[], id: index, name, title: pretty, path, category: classify(path), sections };
}

function eligible(path) {
  return markdownFile.test(path) && !/[\\:\x00-\x1f]/.test(path) && !path.split('/').some((part) => !part || part.startsWith('.') || part === '__MACOSX' || part === '..');
}

function readArchive(buffer) {
  let entries = 0;
  let bytes = 0;
  try {
    return Object.entries(fflate.unzipSync(new Uint8Array(buffer), {
      filter(entry) {
        if (entry.name !== 'arsip-riwayat.json' && !eligible(entry.name)) return false;
        if (entry.name !== 'arsip-riwayat.json') entries += 1;
        bytes += entry.originalSize;
        if (entries > documentLimit || bytes > archiveLimit) {
          throw new RangeError('Ukuran hasil ekstrak melebihi 50 MB atau 1.000 dokumen.');
        }
        return true;
      }
    })).map(([path, data]) => [path, new TextDecoder().decode(data)]);
  } catch (error) {
    if (error instanceof RangeError) throw error;
    throw new Error('ZIP tidak dapat dibuka. Periksa apakah arsip utuh dan tidak dilindungi kata sandi.');
  }
}

function loadDocuments(entries, demo = false) {
  const usable = entries.filter(([path, body]) => eligible(path) && body.trim());
  if (new Set(usable.map(([p])=>p.toLowerCase())).size !== usable.length) throw Error('Ada nama berkas yang sama. Impor ZIP dengan jalur folder berbeda.');
  const extra = entries.find(([path])=>path==='arsip-riwayat.json');
  if (!usable.length) throw new Error('Tidak ada berkas Markdown yang berisi teks.');
  const docs = usable.map(([path, body], index) => parseDocument(path, body, index));
  if (extra) restoreMeta(docs,JSON.parse(extra[1]));
  resetSession();
  docs.sort((a, b) => collator.compare(a.title, b.title) || collator.compare(a.path, b.path));
  state.trail = [];
  state.recent = [];
  state.limit = resultLimit;
  Object.assign(state, { docs, category: 'all', reader: null, demo });
  searchInput.value = '';
  render();
  announce(demo ? 'Contoh fiktif dimuat.' : docs.length + ' dokumen siap dicari.');
}

async function importFiles() {
  const files = Array.from(filePicker.files);
  filePicker.value = '';
  if (!files.length || state.loading) return;
  if (!allowReplace()) return;
  state.loading = true;
  document.querySelector('.workspace').inert=true;
  byId('import').disabled = true;
  announce('Membaca berkas…');
  try {
    if (files.length > documentLimit || files.reduce((sum, file) => sum + file.size, 0) > archiveLimit) {
      throw new Error('Batas impor adalah 50 MB atau 1.000 dokumen.');
    }
    const singleZip = files.length === 1 && /\.zip$/i.test(files[0].name);
    if (!singleZip && files.some((file) => !markdownFile.test(file.name))) {
      throw new Error('Pilih satu ZIP atau beberapa berkas Markdown.');
    }
    const entries = singleZip
      ? readArchive(await files[0].arrayBuffer())
      : await Promise.all(files.map(async (file) => [file.name, await file.text()]));
    loadDocuments(entries);
  } catch (error) {
    announce(error.message, true);
  } finally {
    state.loading = false;
    document.querySelector('.workspace').inert=false;
    byId('import').disabled = false;
  }
}

function activeDocs(){return state.folder?state.docs.concat(state.folder.extra):state.docs}
function hasArchive(){return Boolean(state.folder||state.docs.length)}
function renderNavigation() {
  const docs=activeDocs();
  document.body.classList.toggle('start', !hasArchive());
  nav.replaceChildren();
  for (const [id, label] of categories) {
    if(id==='archive'||(id==='scripts'&&!state.folder))continue;
    const count = id === 'recent' ? state.recent.length : id === 'all' ? docs.length : docs.filter((doc) => doc.category === id).length;
    const button = element('button', 'category', label);
    button.type = 'button';
    button.dataset.category = id;
    if (id === state.category) button.setAttribute('aria-current', 'true');
    if (hasArchive()) button.append(element('span', 'count', count));
    nav.append(button);
  }
  byId('archive').textContent = state.demo
    ? 'Contoh fiktif · ' + state.docs.length + ' dokumen'
    : hasArchive() ? docs.length + ' dokumen dimuat' : 'Belum ada berkas';
  byId('clear').hidden = !hasArchive();
  byId('shortcut').hidden = !hasArchive();
  searchInput.disabled = !hasArchive();
}

function render() {
  renderNavigation();
  drawNav();
  if (state.reader) return renderReader();
  view.replaceChildren();
  if (!hasArchive()) {
    view.append(byId('welcome').content.cloneNode(true));
    setupStart();
    return;
  }
  if (state.page && !searchInput.value.trim()) return showPage();
  const docs = state.category === 'recent' ? state.recent : activeDocs().filter((doc) => state.category === 'all' || state.category === doc.category);
  const query = searchInput.value.trim();
  if (query) return renderResults(docs, query);
  const label = categories.find(([id]) => id === state.category)[1];
  const header = element('div', 'list-head');
  header.append(element('h1', '', label), element('p', '', docs.length + ' dokumen'));
  view.append(header);
  if (!docs.length) {
    view.append(element('p', 'empty', state.category === 'recent' ? 'Dokumen yang kamu buka akan muncul di sini selama sesi ini.' : 'Arsip ini belum berisi dokumen untuk kategori tersebut.'));
    return;
  }
  makeCards(docs);
}
function makeCards(docs){
  const cards = element('div', 'cards');
  for (const doc of docs) {
    const card = element('button', 'card');
    card.type = 'button';
    card.dataset.group = doc.category;
    card.append(element('span', 'tag', categories.find(([id]) => id === doc.category)[1]));
    card.append(element('strong', '', doc.title), element('span', 'metadata', doc.sections.length + ' bagian · ' + doc.path.split('/').at(-1)));
    card.addEventListener('click', () => openDocument(doc));
    cards.append(card);
  }
  view.append(cards);
}

function snippet(text, words) {
  const lower = text.toLowerCase();
  const positions = words.map(word => lower.search(makePattern([word]))).filter(index => index >= 0);
  const start = positions.length ? Math.max(0, Math.min(...positions) - 45) : 0;
  const end = Math.min(start + 185, text.length);
  return (start ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}

function makePattern(words) {
  const escaped = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const inner = '(?:' + escaped.join('|') + ')';
  return new RegExp(byId('exact').checked ? '(?<![\\p{L}\\p{N}])' + inner + '(?![\\p{L}\\p{N}])' : inner, 'giu');
}

function highlight(node, text, words) {
  const pattern = makePattern(words);
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    node.append(text.slice(offset, match.index), element('mark', '', match[0]));
    offset = match.index + match[0].length;
  }
  node.append(text.slice(offset));
}

function renderResults(docs, query) {
  const words = [...new Set(query.toLowerCase().split(/\s+/))];
  const patterns = words.map(word => makePattern([word]));
  const hits = [];
  for (const doc of docs) {
    for (const section of doc.sections) {
      const title = (doc.title + ' ' + doc.name + ' ' + section.label + ' ' + section.key).toLowerCase();
      const text = section.text.toLowerCase();
      const matches = (pattern, value) => { pattern.lastIndex = 0; return pattern.test(value); };
      if (patterns.every(pattern => matches(pattern, title) || matches(pattern, text))) {
        const score = Number(title.includes(query.toLowerCase())) * 4
          + patterns.filter(pattern => matches(pattern, title)).length * 2
          + Number(text.includes(query.toLowerCase()));
        hits.push({ doc, section, score });
      }
    }
  }
  hits.sort((a, b) => b.score - a.score);
  const header = element('div', 'list-head');
  header.append(element('h1', '', 'Hasil pencarian'), element('p', '', hits.length + ' bagian'));
  view.append(header);
  if (!hits.length) {
    view.append(element('p', 'empty', 'Coba kata kunci lain, matikan Kata utuh, atau pilih Semua dokumen.'));
    return;
  }
  for (const { doc, section } of hits.slice(0, state.limit)) {
    const row = element('button', 'result');
    row.type = 'button';
    row.append(element('span', 'metadata', doc.title), element('strong', '', section.label));
    if (section.status) row.append(element('span', 'source-status', section.status));
    const excerpt = element('p');
    highlight(excerpt, snippet(section.text, words), words);
    row.append(excerpt);
    row.addEventListener('click', () => openDocument(doc, section));
    view.append(row);
  }
  if (hits.length > state.limit) {
    const more = element('button', 'button primary', 'Tampilkan lebih banyak (' + (hits.length - state.limit) + ' tersisa)');
    more.onclick = () => { state.limit += resultLimit; render(); };
    view.append(more);
  }
}

function openDocument(doc, section) {
  state.selected = section?.key;
  state.trail.push({doc: state.reader, y: window.scrollY});
  state.recent = [doc, ...state.recent.filter(item => item !== doc)].slice(0, 15);
  state.reader = doc;
  render();
  const heading = section?.depth ? byId(section.id) : byId('reader-title');
  heading?.focus({ preventScroll: true });
  if (section?.depth) heading?.scrollIntoView();
  else window.scrollTo(0, 0);
}

function resolvePath(directory, reference) {
  const parts = reference.startsWith('/') ? [] : directory.slice(0, -1);
  for (const part of reference.split('/')) {
    if (part === '..') parts.pop();
    else if (part && part !== '.') parts.push(part);
  }
  return parts.join('/');
}

function jumpLink(link, doc, section) {
  link.href = section?.depth ? '#' + section.id : '#reader-title';
  link.addEventListener('click', (event) => {
    event.preventDefault();
    openDocument(doc, section);
  });
}

function textNodes(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  return nodes;
}

function wireReferences(article, current) {
  // Referensi proyek juga muncul sebagai teks biasa di luar backtick.
  for (const node of textNodes(article)) {
    if (node.parentElement.closest('a, code, pre')) continue;
    const fragment = document.createDocumentFragment();
    let offset = 0;
    for (const match of node.data.matchAll(/\b([A-Z][A-Z0-9_]+)(?:\.md)?#([\w-]+)/g)) {
      const target = state.docs.find(item => item.name === match[1]);
      if (!target?.sections.some(item => item.key === match[2])) continue;
      fragment.append(node.data.slice(offset,match.index),element('code','',match[0]));
      offset = match.index + match[0].length;
    }
    if (offset) {
      fragment.append(node.data.slice(offset));
      node.replaceWith(fragment);
    }
  }
  for (const code of article.querySelectorAll('code')) {
    if (code.closest('pre, a')) continue;
    const ref = code.textContent.trim().match(/^([A-Z][A-Z0-9_]+)(?:\.md)?(?:#([\w-]+))?$/);
    if (!ref) continue;
    const doc = state.docs.find((item) => item.name === ref[1]);
    if (!doc) continue;
    const section = ref[2] && doc.sections.find((item) => item.key.toLowerCase() === ref[2].toLowerCase());
    if (ref[2] && !section) continue;
    const link = element('a');
    code.replaceWith(link);
    link.append(code);
    jumpLink(link, doc, section);
  }
  for (const link of article.querySelectorAll('a[href]')) {
    if (link.firstElementChild?.tagName === 'CODE' && link.getAttribute('href').startsWith('#')) continue;
    let href;
    try {
      href = decodeURIComponent(link.getAttribute('href'));
    } catch {
      link.replaceWith(...link.childNodes);
      continue;
    }
    if (/^https?:\/\//i.test(href)) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      continue;
    }
    const [reference, anchor] = href.split('#');
    const resolved = resolvePath(current.path.split('/'), reference);
    const doc = reference
      ? state.docs.find((item) => item.path === resolved) || state.docs.find((item) => item.name === stem(reference))
      : current;
    const section = anchor && doc?.sections.find((item) => item.key.toLowerCase() === anchor.toLowerCase());
    if (doc && (!anchor || section)) jumpLink(link, doc, section);
    else link.replaceWith(...link.childNodes);
  }
}

function renderReader() {
  const doc = state.reader;
  const back = element('button', 'button quiet back', searchInput.value.trim() ? 'Kembali ke hasil pencarian' : 'Kembali ke daftar');
  if (state.trail.at(-1)?.doc) back.textContent = 'Kembali ke ' + state.trail.at(-1).doc.title;
  back.type = 'button';
  back.addEventListener('click', () => {
    const previous = state.trail.pop();
    state.reader = previous?.doc || null;
    state.selected = undefined;
    render();
    byId('content').focus({preventScroll:true});
    window.scrollTo(0, previous?.y || 0);
  });
  const header = element('header', 'reader-header');
  const title = element('h1', '', doc.title);
  title.id = 'reader-title';
  title.tabIndex = -1;
  header.append(element('p', 'overline', categories.find(([id]) => id === doc.category)[1]), title, element('span', 'metadata', doc.path));

  const article = element('article');
  article.addEventListener('focusin',e=>{ if(e.target.id?.startsWith('bagian-')) state.selected=doc.sections.find(s=>s.id===e.target.id)?.key; });
  const details = element('details', 'toc');
  details.open = window.matchMedia('(min-width: 901px)').matches;
  details.append(element('summary', '', 'Daftar bagian'));
  const toc = element('ul');
  for (const section of doc.sections) {
    if (section.depth) {
      const heading = element('h' + section.depth, '', section.label);
      heading.id = section.id;
      heading.tabIndex = -1;
      article.append(heading);
      const entry = element('li');
      const link = element('a', '', section.label);
      link.href = '#' + section.id;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        heading.focus({ preventScroll: true });
        heading.scrollIntoView();
      });
      entry.append(link);
      toc.append(entry);
    }
    if(doc.plain){
      article.append(element('div','literal',section.text));
      continue;
    }
    const safe = DOMPurify.sanitize(marked.parse(section.markdown), {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['base','meta','link','dialog','textarea','select','input','object','embed','img', 'picture', 'audio', 'video', 'source', 'style', 'form', 'button', 'iframe'],
      FORBID_ATTR: ['class','autofocus','tabindex','contenteditable','target','id', 'name', 'style', 'src', 'srcset', 'ping', 'download'],
      RETURN_DOM_FRAGMENT: true
    });
    for (const input of safe.querySelectorAll('input')) {
      if (input.type === 'checkbox') input.disabled = true;
      else input.remove();
    }
    article.append(safe);
  }
  if(!doc.plain)wireReferences(article, doc);
  const query = searchInput.value.trim();
  if (query) {
    const words = query.toLowerCase().split(/\s+/);
    const nodes = textNodes(article);
    const regex = makePattern(words);
    for (const node of nodes) {
      regex.lastIndex = 0;
      if (!regex.test(node.data)) continue;
      const content = document.createDocumentFragment();
      highlight(content, node.data, words);
      node.replaceWith(content);
    }
  }
  for (const table of article.querySelectorAll('table')) {
    const wrap = element('div', 'table-wrap');
    table.replaceWith(wrap);
    wrap.append(table);
  }
  const filter = element('input','filter');
  filter.type = 'search';
  filter.placeholder = 'Cari bagian…';
  filter.setAttribute('aria-label','Cari judul bagian');
  filter.oninput = () => {
    for (const item of toc.children) item.hidden = !item.textContent.toLowerCase().includes(filter.value.toLowerCase());
  };
  if (toc.children.length > 6) details.append(filter);
  details.append(toc);
  details.hidden = !toc.children.length;
  const layout = element('div', 'reader-layout');
  layout.append(article, details);
  const up = element('button','up','↑');
  up.setAttribute('aria-label','Ke atas');
  up.onclick = () => window.scrollTo(0,0);
  view.replaceChildren(back, header, layout, up);
  readerTools(doc,header);
}

const demoEntries = [
  ['contoh/NARA_CHARACTER_FILE.md', '# Nara\n\n## NARA-KEBIASAAN | Kebiasaan\n\nNara mengarsipkan surat yang tidak dikirim. Ia menyimpannya di `WORLD_CONTEXT#WORLD-RUMAH-POS`.\n\n## NARA-KEHENDAK | Kehendak\n\nIa ingin mengembalikan surat terakhir sebelum rumah pos ditutup.'],
  ['contoh/PLOT_FILE_MELANKOLIS.md', '# Plot contoh\n\n## PL-CH1-A1 | Chapter 1 Act 1\n\n**Status:** Provisional.\n\nNara menemukan surat terakhir. Alamatnya menunjuk ke rumah pos.'],
  ['contoh/WORLD_CONTEXT.md', '# Latar contoh\n\n## WORLD-RUMAH-POS | Rumah pos\n\nBangunan di ujung jalan pelabuhan. Laci terakhir di meja layanan dipakai untuk surat tanpa alamat.']
];

byId('import').addEventListener('click', () => filePicker.click());
filePicker.addEventListener('change', importFiles);
byId('clear').addEventListener('click', () => {
  if (!allowReplace()) return;
  resetSession();
  state.trail = [];
  state.recent = [];
  state.limit = resultLimit;
  Object.assign(state, { docs: [], category: 'all', reader: null, demo: false });
  searchInput.value = '';
  render();
  announce('Arsip ditutup.');
});
document.querySelector('.brand').addEventListener('click', (event) => {
  event.preventDefault();
  state.trail = [];
  state.page = 'home';
  state.category = 'all';
  state.reader = null;
  searchInput.value = '';
  render();
  window.scrollTo(0, 0);
});
nav.addEventListener('click', (event) => {
  const button = event.target.closest('[data-category]');
  if (!button || !hasArchive()) return;
  state.trail = [];
  state.limit = resultLimit;
  state.page = '';
  state.category = button.dataset.category;
  state.reader = null;
  render();
  nav.querySelector('[aria-current]').focus({ preventScroll: true });
});
view.addEventListener('click', (event) => {
  if (event.target.closest('.pick')) filePicker.click();
  if (event.target.closest('#demo')) loadDocuments(demoEntries, true);
});
byId('exact').addEventListener('change', () => searchInput.dispatchEvent(new Event('input')));
searchInput.addEventListener('input', () => {
  if (state.page) state.category = 'all';
  state.page = '';
  state.trail = [];
  state.limit = resultLimit;
  state.reader = null;
  render();
});
document.addEventListener('keydown', (event) => {
  if (byId('panel').open) return;
  if (event.key === 'Escape' && state.reader && !event.target.closest('input')) {
    view.querySelector('.back').click();
    return;
  }
  if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey || searchInput.disabled) return;
  if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable]')) return;
  event.preventDefault();
  searchInput.focus();
  searchInput.select();
});
