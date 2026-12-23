/* DOCKET VIEW 0.6.4
   Main list + search, Docket(s) Wizard (all ways in), Tags Manager, modes, instances, paid version,
   activity history, how-it-works page. Everything not finished carries a NOT BUILT YET tag. */
(() => {
  'use strict';
  const T = window.__TAURI__;
  const invoke = (c, a) => T.core.invoke(c, a);
  const P = window.DVParse;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const NBY = '<span class="nby">NOT BUILT YET</span>';
  const plural = (n, a, b) => `${Number(n).toLocaleString()} ${n === 1 ? a : (b || a + 's')}`;
  const fmtDate = iso => { if (!iso) return 'unknown'; const [y, m, d] = iso.split('-'); return `${m}/${d}/${y}`; };
  const fmtBytes = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
  const now = () => new Date().toISOString();
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toUpperCase();
  const key = e => e.date + '|' + norm(e.text);

  // Things not built yet. The same list shows on the How DOCKET VIEW works page.
  const NOT_BUILT = [
    ['Clerk mode', 'Open-items counts on the Scan Inbox and Coming Down buttons (they show 0 for now)'],
    ['Clerk mode', 'Coming Down, Going Up and Public Terminal View (View As)'],
    ['Clerk mode', 'Reading TIFF scans (JPG and PNG work; PDFs work with PDF mode)'],
    ['Clerk mode', "Reading the docket number, date and time, filer, standard code and entry text from a scan's caption, title and stamp (for now: docket number from the file name, time from the scan)"],
    ['Clerk mode', 'Page check: DOCKET VIEW flagging possible missing pages or pages out of order by itself, and dragging pages to reorder (the ↑ ↓ buttons and adding pages from another scan work)'],
    ['Clerk mode', 'Flagging confidential/sealed files and scans, marking confidential/sealed pages, and saving a public docket-file without them'],
    ['Clerk mode', "Printing the Rule 236 stamped copies and envelopes, and adjusting the stamp's placement and angle on the page"],
    ['Clerk mode', "Printing the filer's envelope and the number of copies from DOCKET VIEW itself (Print filer's copy opens the PDF in your reader)"],
    ['Clerk mode', 'Finding mailing addresses on the filings by itself (addresses are added by hand for now)'],
    ['Clerk mode', "Backups to the office's backup folder on a schedule, and checking backups against the saved fingerprints"],
    ['Clerk mode', 'Flagging any saved file later changed, moved or deleted by any means'],
    ['Clerk mode', '"Being updated by": one official per docket at a time'],
    ['Clerk mode', 'Court-Shares and Party-Shares without confidential addresses, release codes, and public-facing-terminals'],
    ['Clerk mode', 'Buying the office license and checking a real license key'],
    ['Docket(s) Wizard', 'Sign in with Google, for reading Gmail (Google requires a paid security review first)'],
    ['Docket(s) Wizard', 'Fetching files from InfoCon'],
    ['Docket(s) Wizard', 'Reading docket PDFs laid out differently from the court printouts DOCKET VIEW was first built on'],
    ['Docket(s) Wizard', 'Reading the date or title from inside an entry PDF to suggest its line'],
    ['Docket(s) Wizard', 'Linking one file to lines in two dockets'],
    ['Docket(s) Wizard', 'Opening an email\'s PDF before it\'s added'],
    ['Docket(s) Wizard', 'Spotting a court received stamp or signature on a page, for the drafts guard'],
    ['Tags Manager', 'Suggesting tags from each line\'s wording'],
    ['Clerk mode', 'Publishing the office key for you (you post its fingerprint yourself)'],
    ['Clerk mode', 'The full list of Pennsylvania\'s public access rules and statutes, with extra lines for each county, for suggesting public or confidential'],
    ['Instances', 'Automatic backup on a schedule (Clerk mode)'],
    ['Export', 'Saving each stamp as its own picture, with the stamp\'s text in its description, in the .md export (each page is one picture for now)'],
    ['Modes', 'Public Courthouse Terminal Mode, for a clerk\'s office\'s public computers'],
    ['Clerk mode', 'Reading a support docket-index (a text copy) that comes inside a clerk\'s package: PDFs in a package are read, text copies aren\'t yet'],
    ['Text reading', 'Reading handwriting, and telling how sure Windows\' reader was of each word (DOCKET VIEW marks likely misreads by their look)'],
    ['Text reading', 'Reading scanned pages on a PC that isn\'t running Windows'],
    ['Main page', 'Adding the upcoming hearing dates to a calendar app'],
    ['Phone sync', 'Putting the files themselves in the phone export'],
    ['Phone sync', 'Loading the phone export in the Android viewer'],
    ['Phone sync', 'Linking the phone to this PC over Wi-Fi so it stays up to date'],
    ['Instances', 'Backing up on a schedule, or to another drive by itself'],
    ['Instances', 'Removing an instance, and moving an added instance\'s folder'],
    ['Paid version', 'Buying the paid version and checking license keys (a test unlock stands in for now)'],
    ['Docket(s) Wizard', 'Assembling TIFF scans, straightening pages, and spotting missing or upside-down pages'],
    ['Costs', 'Reading amounts from attached invoices, and keeping county emails that have no attachment'],
    ['Folder', 'Moving DOCKET VIEW\'s folder once it has files in it'],
    ['Everywhere', 'Putting a removed file back (removed files wait in the Removed files folder, where you can move them back by hand)'],
    ['Updates', 'A place to download updates from (new versions come as zips in chat for now)'],
  ];

  const DEFAULT_TAGS = {
    party: ['Plaintiff', 'Defendant', 'Intervenor', 'Court', 'Unknown', 'Amicus Curiae', 'Officious Intermeddler', 'Imicus Curiae'],
    type: ['Caption', 'Exhibit', 'Praecipe', 'Petition', 'Motion', 'Service', 'Rule to Show Cause', 'Order', 'Notice', 'Transcript', 'Fee', 'Other', 'Unknown'],
  };
  const GROUP_NAME = {party: 'Party', type: 'Filing type'};

  let S = null;     // what DV knows, saved as docket-view-data.json
  let LIB = null;   // library folder info
  let DISK = [];    // files really in the folder
  const ui = {dockets: new Set(), tags: {party: new Set(), type: new Set()}, open: new Map(), seen: new Set(), mode: 'merged', from: '', to: '', desc: false};
  // which parts of a line are open: 't' = Info, 'f' = Files
  // The picked dockets, order and date range are remembered between openings (kept by the app on this PC, not in the docket folder).
  let VIEW_KEY = 'docket-view.view';
  const loadView = () => { try { const v = JSON.parse(localStorage.getItem(VIEW_KEY) || 'null'); if (v) { ui.dockets = new Set(v.dockets || []); ui.seen = new Set(v.seen || []); ui.desc = !!v.desc; ui.from = v.from || ''; ui.to = v.to || ''; } } catch (_) {} };
  const keepView = () => { try { localStorage.setItem(VIEW_KEY, JSON.stringify({dockets: [...ui.dockets], seen: [...ui.seen], desc: ui.desc, from: ui.from, to: ui.to})); } catch (_) {} };
  const isOpen = (k, x) => !!(ui.open.get(k) && ui.open.get(k).has(x));
  function tog(k, x, on) { const o = ui.open.get(k) || new Set(); (on ?? !o.has(x)) ? o.add(x) : o.delete(x); o.size ? ui.open.set(k, o) : ui.open.delete(k); }

  const blank = () => ({format: 'docket-view/library@1', dockets: {}, index_files: [], entry_files: [], line_tags: {}, tags: JSON.parse(JSON.stringify(DEFAULT_TAGS)), activity: []});

  function note(msg, ms) { const n = $('note'); n.textContent = msg; n.hidden = false; clearTimeout(note.t); note.t = setTimeout(() => { n.hidden = true; }, ms || 5000); }
  async function save(activity) {
    if (activity) [].concat(activity).forEach(text => S.activity.push({at: now(), text: clerk() && WHO && !/\(by [^)]*\)$/.test(text) ? `${text} (by ${WHO.name}, ${WHO.title})` : text}));
    await invoke('state_save', {state: S});
  }
  async function refreshDisk() { try { DISK = await invoke('lib_list'); } catch (_) { DISK = []; } }
  const openLib = (docket, kind, name, reveal) => invoke('lib_open', {docket: docket || null, kind: kind || null, name: name || null, reveal: !!reveal}).catch(e => note(String(e)));

  // ------------------------------------------------------------------ reading PDFs
  const pdfLib = () => window.pdfjsLib;
  if (pdfLib()) pdfLib().GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
  const printedDate = info => { const m = /D:(\d{4})(\d{2})(\d{2})/.exec((info && info.CreationDate) || ''); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };

  async function readPdf(path) {
    const bytes = new Uint8Array(await invoke('pdf_read', {path}));
    const doc = await pdfLib().getDocument({data: bytes.slice(), isEvalSupported: false, standardFontDataUrl: 'standard_fonts/'}).promise;
    const pages = []; let chars = 0;
    for (let p = 1; p <= doc.numPages; p++) {
      const pg = await doc.getPage(p);
      const vp = pg.getViewport({scale: 1});
      const tc = await pg.getTextContent();
      chars += tc.items.reduce((a, it) => a + (it.str || '').trim().length, 0);
      pages.push({lines: P.linesFromItems(tc.items, vp.height), width: vp.width, height: vp.height});
    }
    let meta = null; try { meta = await doc.getMetadata(); } catch (_) {}
    const hasText = chars >= 40;
    let parsed = null;
    if (hasText) { try { parsed = P.parse(pages); } catch (_) { parsed = null; } }
    return {pages: doc.numPages, hasText, parsed, printed: printedDate(meta && meta.info)};
  }

  // ------------------------------------------------------------------ docket numbers and dates from file names
  function docketsInName(name) {
    const out = [];
    for (const d of new Set([...Object.keys(S.dockets), ...(S.setup_dockets || [])])) {
      if (canon(d) && name.toUpperCase().match(/[A-Z]+|\d+/g) && (name.toUpperCase().match(/\d{1,6}[\s._-]*[A-Z]{0,3}[\s._-]*\d{2,6}/g) || []).some(x => canon(x) === canon(d))) { out.push(d); continue; }
      const parts = d.match(/[A-Za-z]+|\d+/g) || [];
      if (!parts.length) continue;
      const pat = p => /^\d+$/.test(p) ? (p.length === 4 && /^(19|20)/.test(p) ? `(?:${p}|${p.slice(2)})` : `0*${+p}`) : p;
      const sep = '[\\s._-]*';
      const fwd = new RegExp('(^|[^0-9])' + parts.map(pat).join(sep) + '($|[^0-9])', 'i');
      const rev = new RegExp('(^|[^0-9])' + parts.slice().reverse().map(pat).join(sep) + '($|[^0-9])', 'i');
      if (fwd.test(name) || rev.test(name)) out.push(d);
    }
    return out;
  }
  function datesInName(name) {
    const out = new Set(); let m;
    const ok = (y, mo, d) => { y = +y; if (y < 100) y += 2000; mo = +mo; d = +d; if (y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return; out.add(`${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`); };
    const s = name.replace(/\.pdf$/i, '');
    const r1 = /(\d{4})[-_. /](\d{1,2})[-_. /](\d{1,2})/g; while ((m = r1.exec(s))) ok(m[1], m[2], m[3]);
    const r2 = /(?:^|\D)(\d{1,2})[-_. /](\d{1,2})[-_. /](\d{4}|\d{2})(?!\d)/g; while ((m = r2.exec(s))) ok(m[3], m[1], m[2]);
    const r3 = /(?:^|\D)((?:19|20)\d{2})(\d{2})(\d{2})(?!\d)/g; while ((m = r3.exec(s))) ok(m[1], m[2], m[3]);
    const r4 = /(?:^|\D)(\d{2})(\d{2})((?:19|20)\d{2})(?!\d)/g; while ((m = r4.exec(s))) ok(m[3], m[1], m[2]);
    return [...out];
  }

  // ------------------------------------------------------------------ line IDs and the mismatch check
  // Every line ever seen in a docket's index copies gets one ID, matched by date and wording,
  // so IDs stay the same whichever order the copies are added in.
  function words(s) { return new Set(norm(s).split(/[^A-Z0-9]+/).filter(w => w.length > 1)); }
  function sim(a, b) { const A = words(a), B = words(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return 2 * n / (A.size + B.size); }

  function assignIds(d, entries) {
    const D = S.dockets[d];
    D.known = D.known || [];
    const used = new Set();
    return entries.map(e => {
      const k = key(e);
      let hit = D.known.find(x => !used.has(x.id) && x.keys.includes(k));
      let how = 'same';
      if (!hit) {
        let best = null, bs = 0;
        for (const x of D.known) { if (used.has(x.id) || x.date !== e.date) continue; const s = Math.max(...x.texts.map(t => sim(t, e.text))); if (s > bs) { bs = s; best = x; } }
        if (best && bs >= 0.6) { hit = best; how = 'similar'; }
      }
      if (!hit) { hit = {id: P.idOf(D.short, D.next_id++), date: e.date, keys: [], texts: []}; D.known.push(hit); how = 'new'; }
      if (!hit.keys.includes(k)) { hit.keys.push(k); hit.texts.push(e.text); }
      used.add(hit.id);
      return {id: hit.id, date: e.date, text: e.text};
    });
  }

  function lcsIds(a, b) {
    const n = a.length, m = b.length, L = Array.from({length: n + 1}, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const keep = new Set(); let i = 0, j = 0;
    while (i < n && j < m) { if (a[i] === b[j]) { keep.add(a[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    return keep;
  }

  const versions = d => S.index_files.filter(f => f.docket === d && f.lines && f.lines.length)
    .sort((a, b) => (a.printed || '').localeCompare(b.printed || '') || a.added_at.localeCompare(b.added_at));

  // Compares each copy with the next newer copy of the same docket.
  function checkDocket(d) {
    const vs = versions(d), out = [];
    for (let i = 0; i + 1 < vs.length; i++) {
      const A = vs[i], B = vs[i + 1];
      const bById = new Map(B.lines.map((l, k) => [l.id, {l, k}]));
      const aIds = new Set(A.lines.map(l => l.id));
      const common = A.lines.map(l => l.id).filter(id => bById.has(id));
      const inOrder = lcsIds(common, B.lines.map(l => l.id).filter(id => aIds.has(id)));
      const pair = {older: A.name, newer: B.name};
      A.lines.forEach((l, k) => {
        const b = bById.get(l.id);
        if (!b) { out.push({...pair, kind: 'missing', id: l.id, old: l, why: `Line ${k + 1} in the older copy isn't in the newer copy.`}); return; }
        if (b.l.date !== l.date || norm(b.l.text) !== norm(l.text)) out.push({...pair, kind: 'changed', id: l.id, old: l, new: b.l, why: b.l.date !== l.date ? 'The date changed.' : 'The wording changed.'});
        if (!inOrder.has(l.id)) out.push({...pair, kind: 'moved', id: l.id, old: l, new: b.l, why: `Line ${k + 1} in the older copy sits at line ${b.k + 1} in the newer copy, out of its old order.`});
      });
      const cutoff = A.printed || A.lines.reduce((m, l) => l.date > m ? l.date : m, '');
      const lastCommon = Math.max(-1, ...B.lines.map((l, k) => aIds.has(l.id) ? k : -1));
      B.lines.forEach((l, k) => {
        if (aIds.has(l.id)) return;
        if (k < lastCommon && l.date <= cutoff) out.push({...pair, kind: 'added_old', id: l.id, new: l, unsure: true, why: `This line is only in the newer copy, but it sits among the older lines and is dated on or before ${fmtDate(cutoff)}, when the older copy was printed. It may have been added to the record later.`});
      });
    }
    for (const m of out) { const a = S.index_files.find(f => f.docket === d && f.name === m.older), b = S.index_files.find(f => f.docket === d && f.name === m.newer); if ((a && a.ocr) || (b && b.ocr)) { m.unsure = true; m.why += ' One of these copies was read from a scan by Windows\' text reader, so check it against the paper before trusting it.'; } }
    S.dockets[d].mismatches = out;
    { const base = vs.length ? vs[vs.length - 1].lines : [], ck = S.dockets[d].clerk_lines || []; // lines docketed in the Clerk office stay, even before a newer docket-index copy has them
      S.dockets[d].lines = [...base, ...ck.filter(l => !base.some(x => x.id === l.id))]; }
    S.dockets[d].current_to = vs.length ? (vs[vs.length - 1].printed || vs[vs.length - 1].lines.reduce((m, l) => l.date > m ? l.date : m, '')) : null;
    S.dockets[d].current_from = vs.length ? vs[vs.length - 1].name : null;
    return out;
  }
  const KIND = {missing: 'Old line missing', changed: 'Old line changed', moved: 'Old line moved', added_old: 'Line added among old lines'};

  // ------------------------------------------------------------------ main list and search
  function allLines() {
    const out = [];
    for (const [d, D] of Object.entries(S.dockets)) for (const l of (D.lines || [])) out.push({d, ...l});
    return out.sort((a, b) => a.date.localeCompare(b.date) || a.d.localeCompare(b.d) || a.id.localeCompare(b.id));
  }
  const tagsOf = (d, id) => S.line_tags[d + '|' + id] || {party: [], type: []};
  const filesOf = (d, id) => S.entry_files.filter(f => f.docket === d && f.line_id === id);
  const flagsOf = (d, id) => (S.dockets[d].mismatches || []).filter(m => m.id === id);

  function searchTerms(q) {
    const t = [];
    q.replace(/"([^"]+)"|(\S+)/g, (_, a, b) => { t.push((a || b).toUpperCase()); });
    return t;
  }
  function lineMatches(l, terms) {
    if (!terms.length) return true;
    const tg = tagsOf(l.d, l.id);
    const files = S.texts ? filesOf(l.d, l.id).map(f => S.texts[`${l.d}|entries|${f.name}`] || '').join(' ') : '';
    const hay = [norm(l.text), l.id.toUpperCase(), l.d.toUpperCase(), l.date, fmtDate(l.date), ...tg.party, ...tg.type, files ? norm(files) : ''].join(' ').toUpperCase();
    return terms.every(t => {
      let iso = null, m;
      if ((m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; iso = `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; }
      return hay.includes(t) || (iso && l.date === iso);
    });
  }
  function hl(text, terms) {
    let h = esc(text);
    for (const t of terms) { if (t.length < 2 || /\//.test(t)) continue; const rx = new RegExp(esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); h = h.replace(rx, x => `<mark>${x}</mark>`); }
    return h;
  }

  // One docket line, as a row of the list (or a cell of side by side).
  function rowHTML(l, terms) {
    const tg = tagsOf(l.d, l.id), fl = flagsOf(l.d, l.id), fs = filesOf(l.d, l.id), k = l.d + '|' + l.id, ot = isOpen(k, 't'), of = isOpen(k, 'f'), open = ot || of;
    const dots = [...tg.party, ...tg.type].map(t => `<span class="dot">${esc(t)}</span>`).join('') + (fl.length ? `<span class="dot fl" title="Mismatch between docket copies">⚑ ${plural(fl.length, 'mismatch', 'mismatches')}</span>` : '') + (fs.length ? `<span class="dot">📎 ${plural(fs.length, 'file')}</span>` : '');
    const inFile = terms && terms.length && S.texts && !terms.every(t => norm(l.text).includes(t) || l.id.toUpperCase().includes(t)) ? fs.filter(f => terms.some(t => norm(S.texts[`${l.d}|entries|${f.name}`] || '').includes(t))).map(f => f.name) : [];
    return `<div class="ent${open ? ' open' : ''}" role="listitem" data-k="${esc(k)}">${inFile.length ? `<div class="infile small">Found inside: ${inFile.map(esc).join(', ')}</div>` : ''}<div class="meta"><span>${fmtDate(l.date)}</span><span class="cb">${esc(l.d)}</span><span>${esc(l.id)}</span></div>
      <button type="button" class="sum" aria-expanded="${ot}"><div class="ct">${hl(l.text, terms)}</div>${dots ? `<div>${dots}</div>` : ''}</button>
      <div class="xb"><button type="button" data-x="t" aria-pressed="${ot}">Info</button><button type="button" data-x="f" aria-pressed="${of}">Files (${fs.length})</button></div>
      ${ot ? `<div class="xp"><p class="small">DOCKET VIEW ID ${esc(l.id)} · docket ${esc(l.d)} · from ${esc(S.dockets[l.d].current_from || '')}</p>
        <p>${[...tg.party, ...tg.type].length ? [...tg.party, ...tg.type].map(t => `<span class="chip">${esc(t)}</span>`).join('') : '<span class="small">No tags. Add them in the Tags Manager.</span>'}</p>
        ${fl.map(m => `<div class="mm${m.unsure ? ' unsure' : ''}"><b>${KIND[m.kind]}</b>${m.unsure ? ' (worth a look, not sure)' : ''}: ${esc(m.why)}<div class="small">Between ${esc(m.older)} and ${esc(m.newer)}</div>${m.old ? `<div class="small">Older copy: ${fmtDate(m.old.date)} ${esc(m.old.text)}</div>` : ''}${m.new ? `<div class="small">Newer copy: ${fmtDate(m.new.date)} ${esc(m.new.text)}</div>` : ''}</div>`).join('')}</div>` : ''}
      ${of ? `<div class="xp">${S.entry_files.filter(f => f.docket === l.d && (f.served || []).includes(l.id) && PROOF[catOf(f)]).map(f => `<p class="ptr">${esc(PROOF[catOf(f)][1])}: ${esc(f.name)} <button type="button" data-open="${esc(f.docket)}|entries|${esc(f.name)}">Open</button></p>`).join('')}${S.entry_files.filter(f => f.docket === l.d && f.transcript_line_id === l.id).map(f => { const h = (S.dockets[l.d].lines || []).find(x => x.id === f.line_id); return `<p class="ptr">This transcript line stays as the court printed it. The transcript itself, ${esc(f.name)}, is kept with its hearing${h ? `: line <span class="mono">${esc(h.id)}</span> of ${fmtDate(h.date)}` : ''}.</p>`; }).join('')}<h3>Entry PDFs linked to this line</h3>${fs.length ? fs.map(f => `<div class="frame"><div class="fname">${esc(f.name)}</div><div class="small">${esc(LABEL[(f.source && f.source.label) || 'file'])}${f.source && f.source.office ? ' · ' + esc(f.source.office) : ''}</div><div class="small mono">${esc(f.dest || '')}</div><div class="btnrow"><button type="button" data-open="${esc(f.docket)}|entries|${esc(f.name)}">Open</button><button type="button" data-reveal="${esc(f.docket)}|entries|${esc(f.name)}">Show in folder</button></div></div>`).join('') : '<p class="small">No entry PDF linked to this line yet. Add one with the Docket(s) Wizard.</p>'}</div>` : ''}</div>`;
  }

  // Side by side: one shared timeline, a band per date, a column per docket. A run of dates with nothing
  // in one docket is one blank cell spanning those rows; its arrows jump to that docket's previous/next line.
  function sideHTML(shown, terms) {
    const ds = [...new Set(shown.map(l => l.d))].sort();
    const dates = [...new Set(shown.map(l => l.date || ''))].sort(); if (ui.desc) dates.reverse();
    const cells = ds.map(d => dates.map(dt => shown.filter(l => l.d === d && (l.date || '') === dt)));
    const full = cells.map(col => col.map((x, i) => x.length ? i : -1).filter(i => i >= 0));
    const nextF = (ci, di) => full[ci].find(i => i > di), prevF = (ci, di) => [...full[ci]].reverse().find(i => i < di);
    const R = di => 3 + 2 * di, has = (ci, i) => i >= 0 && i < dates.length && cells[ci][i].length > 0;
    let out = `<div class="side" style="grid-template-columns:repeat(${ds.length},minmax(0,1fr))">`;
    out += ds.map((d, ci) => { const n = shown.filter(l => l.d === d).length; return `<div class="colh" style="grid-row:1;grid-column:${ci + 1}">${esc(d)}<span>${esc(S.dockets[d].type || '')} · ${plural(n, 'line')}</span></div>`; }).join('');
    out += dates.map((dt, di) => `<div class="sdate" style="grid-row:${R(di) - 1}">${dt ? fmtDate(dt) : 'No date'}</div>`).join('');
    ds.forEach((d, ci) => {
      let di = 0;
      while (di < dates.length) {
        if (!has(ci, di)) {
          let e = di; while (e + 1 < dates.length && !has(ci, e + 1)) e++;
          const pv = prevF(ci, di), nx = nextF(ci, e);
          out += `<div class="col gap" id="sc-${ci}-${di}" data-ci="${ci}" data-up="${pv == null ? 'side-top' : 'sc-' + ci + '-' + pv}" data-dn="${nx == null ? 'side-end' : 'sc-' + ci + '-' + nx}" style="grid-column:${ci + 1};grid-row:${R(di)}/${R(e) + 1}"></div>`;
          di = e + 1;
        } else { out += `<div class="col" id="sc-${ci}-${di}" data-ci="${ci}" style="grid-column:${ci + 1};grid-row:${R(di)}">${cells[ci][di].map(l => rowHTML(l, terms)).join('')}</div>`; di++; }
      }
    });
    out += ds.map((d, ci) => `<div class="fj" data-ci="${ci}"><button type="button" class="jmp fjb" data-dir="up" aria-label="Previous ${esc(d)} line">↑</button><button type="button" class="jmp fjb" data-dir="dn" aria-label="Next ${esc(d)} line">↓</button></div>`).join('');
    return out + '</div>';
  }

  function globalButtons() {
    const shown = ui.shown || [];
    for (const [x, e, c] of [['t', 'exall', 'colall'], ['f', 'exdoc', 'coldoc']]) { const n = shown.filter(l => isOpen(l.d + '|' + l.id, x)).length; $(e).setAttribute('aria-pressed', String(shown.length > 0 && n === shown.length)); $(c).setAttribute('aria-pressed', String(n === 0)); }
  }
  // Opening or closing parts of lines changes only those rows in place. Redrawing the whole list on every click
  // swapped out the row under the pointer (and could shift the page), so a click could land on nothing.
  function redrawRows(keys) {
    const byK = new Map((ui.shown || []).map(l => [l.d + '|' + l.id, l]));
    for (const el of document.querySelectorAll('#list .ent')) {
      const k = el.dataset.k; if (keys && !keys.has(k)) continue;
      const l = byK.get(k); if (l) el.outerHTML = rowHTML(l, ui.terms || []);
    }
    globalButtons();
    if (ui.mode === 'side' && typeof fjQueue === 'function') fjQueue();
  }
  function cardStats(d) {
    const D = S.dockets[d], ls = D.lines || [], mm = (D.mismatches || []).length;
    const withFile = new Set(S.entry_files.filter(f => f.docket === d && f.line_id).map(f => f.line_id));
    const n = ls.filter(l => withFile.has(l.id)).length;
    return `<span class="cst">${mm ? `<em class="flag">⚑ ${plural(mm, 'discrepancy', 'discrepancies')}</em> · ` : ''}${ls.length ? `${n} of ${ls.length} lines have a file` : 'no docket lines yet'}</span>`;
  }
  // Hearing calendar: dates named in docket lines (like "HEARING SCHEDULED FOR 1/14/2027") that are still ahead.
  // Upcoming hearings. Nothing is dropped quietly: every docket line with a date still ahead written in it, or with
  // hearing wording and no readable date, is listed. Only a plain read (hearing wording, one full m/d/yyyy date
  // after the line's own date) goes under Hearings; everything else goes under Check these. Each one counts only
  // once you confirm it, and each shows the docket line it came from.
  const MONTHS = 'january february march april may june july august september october november december'.split(' ');
  const HWORDS = /HEARING|CONFERENCE|TRIAL|ARGUMENT|SCHEDULED|LISTED|RESCHEDULED|CONTINU|PRE-?TRIAL|STATUS|CONCILIATION|MEDIATION|APPEAR|COURTROOM|CT\s?RM/i;
  function datesIn(text) {
    const out = [];
    for (const m of text.matchAll(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b(?:\s*(?:AT|@)\s*(\d{1,2}(?::\d{2})?\s*[AP]\.?\s?M\.?))?/gi)) { let y = +m[3]; const two = y < 100; if (two) y += 2000; out.push({iso: `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`, time: m[4] || '', plain: !two, raw: m[0]}); }
    for (const m of text.matchAll(/\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|SEPT|OCT|NOV|DEC)[A-Z]*\.?\s+(\d{1,2})(?:ST|ND|RD|TH)?,?\s+(\d{4})\b/gi)) { const mo = MONTHS.findIndex(x => x.startsWith(m[1].toLowerCase().slice(0, 3))) + 1; out.push({iso: `${m[3]}-${String(mo).padStart(2, '0')}-${m[2].padStart(2, '0')}`, time: '', plain: false, raw: m[0]}); }
    return out.filter(x => okIso(x.iso));
  }
  const okIso = iso => { const d = new Date(iso + 'T12:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === iso; };
  function hearingsAhead() {
    const today = now().slice(0, 10), yearAgo = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10), out = [];
    for (const [d, D] of Object.entries(S.dockets)) for (const l of (D.lines || [])) {
      const ds = datesIn(l.text), ahead = ds.filter(x => x.iso >= today), words = HWORDS.test(l.text);
      if (ahead.length) for (const x of ahead) {
        const sure = words && x.plain && ahead.length === 1 && x.iso > (l.date || '');
        out.push({key: `${d}|${l.id}|${x.iso}`, d, iso: x.iso, time: x.time, id: l.id, text: l.text, from: l.date, sure,
          why: sure ? '' : !words ? 'A date still ahead, but no hearing wording in the line.' : !x.plain ? `The date is written as "${x.raw}", which DOCKET VIEW reads less surely.` : ahead.length > 1 ? 'More than one date still ahead in this line.' : 'The date isn\'t after the line\'s own date.'});
      }
      else if (words && !ds.length && (l.date || '') >= yearAgo) out.push({key: `${d}|${l.id}|`, d, iso: '', time: '', id: l.id, text: l.text, from: l.date, sure: false, why: 'Hearing wording, but no date DOCKET VIEW can read in the line.'});
    }
    return out.sort((a, b) => (a.iso || '9999').localeCompare(b.iso || '9999') || a.from.localeCompare(b.from));
  }
  function drawHearings() {
    const ok = S.hearing_ok || {}, all = hearingsAhead().filter(h => !ui.dockets.size || ui.dockets.has(h.d));
    const yes = all.filter(h => ok[h.key] === 'yes'), wait = all.filter(h => !ok[h.key]), no = all.filter(h => ok[h.key] === 'no');
    const sure = wait.filter(h => h.sure), check = wait.filter(h => !h.sure);
    const row = (h, btns) => `<tr><td><b>${h.iso ? fmtDate(h.iso) : 'No date read'}</b>${h.time ? ' ' + esc(h.time) : ''}</td><td>${esc(h.d)}</td><td>${esc(h.text)}<div class="small">From docket line <span class="mono">${esc(h.id)}</span> of ${fmtDate(h.from)}.${h.why ? ' ' + esc(h.why) : ''}</div></td><td class="nowrap">${btns}</td></tr>`;
    const ask = h => `<button type="button" data-a="hc-yes" data-k="${esc(h.key)}">Confirm</button> <button type="button" data-a="hc-no" data-k="${esc(h.key)}">Not a hearing</button>`;
    const undo = h => `<button type="button" data-a="hc-undo" data-k="${esc(h.key)}">Undo</button>`;
    $('hearings').innerHTML = Object.keys(S.dockets).length ? `<details class="hcal"${yes.length || wait.length ? ' open' : ''}><summary>Upcoming hearings <span class="small">(${plural(yes.length, 'confirmed date')}${wait.length ? `, ${wait.length} to check` : ''})</span></summary>
      ${yes.length ? `<table>${yes.map(h => row(h, undo(h))).join('')}</table>` : '<p class="small">No confirmed hearings yet.</p>'}
      ${sure.length ? `<h4>Read as hearings, waiting for your confirm</h4><table>${sure.map(h => row(h, ask(h))).join('')}</table>` : ''}
      ${check.length ? `<h4>Check these</h4><p class="small">DOCKET VIEW isn't sure about these, so each one is shown with its docket line for you to decide.</p><table>${check.map(h => row(h, ask(h))).join('')}</table>` : ''}
      ${no.length ? `<details><summary class="small">Set aside as not hearings (${no.length})</summary><table>${no.map(h => row(h, undo(h))).join('')}</table></details>` : ''}
      <p class="small">Listed: every docket line with a date still ahead written in it, and every line from the last year with hearing wording but no readable date. A hearing counts only once you confirm it. Check the court's notice too: a later line may move it. Adding these to a calendar app isn't built yet.${NBY}</p></details>` : '';
  }
  function drawMain() {
    drawCkMl();
    const ds = Object.keys(S.dockets).sort();
    for (const d of [...ui.dockets]) if (!S.dockets[d]) ui.dockets.delete(d);
    try { drawHearings(); } catch (_) {}
    for (const d of ds) if (!ui.seen.has(d)) { ui.seen.add(d); ui.dockets.add(d); } // a newly added docket starts picked
    for (const d of [...ui.seen]) if (!S.dockets[d]) ui.seen.delete(d);
    $('dfrom').value = ui.from; $('dto').value = ui.to;
    keepView();
    $('dhelp').hidden = !ds.length;
    $('dpills').innerHTML = ds.map(d => { const D = S.dockets[d]; return `<div class="cw"><div class="cwi"><button type="button" class="case" data-d="${esc(d)}" aria-pressed="${ui.dockets.has(d)}" title="${esc(d + (D.caption ? '\n' + D.caption : ''))}"><b>${esc(d)}</b>${D.caption ? `<span class="pty">${esc(D.caption)}</span>` : ''}<span>${esc(D.type || '')}${D.type && D.current_to ? ' · ' : ''}${D.current_to ? `current to ${fmtDate(D.current_to)}` : ''}</span>${cardStats(d)}</button><button type="button" class="only" data-only="${esc(d)}">Only</button></div></div>`; }).join('');
    const multi = ui.dockets.size > 1;
    $('modes').hidden = ds.length < 2;
    $('modes').classList.toggle('off', !multi);
    for (const b of $('modes').querySelectorAll('[data-mode]')) { b.disabled = !multi; b.setAttribute('aria-pressed', String(ui.mode === b.dataset.mode)); }
    const used = {party: new Set(), type: new Set()};
    Object.values(S.line_tags).forEach(t => { (t.party || []).forEach(x => used.party.add(x)); (t.type || []).forEach(x => used.type.add(x)); });
    $('tagfilters').innerHTML = ['party', 'type'].some(g => used[g].size) ? '<div class="fsec">' + ['party', 'type'].map(g => used[g].size ? `<div class="flt"><span>${GROUP_NAME[g]}</span>${S.tags[g].filter(t => used[g].has(t)).map(t => `<button type="button" data-g="${g}" data-t="${esc(t)}" aria-pressed="${ui.tags[g].has(t)}">${esc(t)}</button>`).join('')}</div>` : '').join('') + '</div>' : '';
    const terms = searchTerms($('q').value.trim()); ui.terms = terms;
    const all = allLines();
    const shown = all.filter(l => ui.dockets.has(l.d) && (!ui.from || l.date >= ui.from) && (!ui.to || l.date <= ui.to) && ['party', 'type'].every(g => !ui.tags[g].size || tagsOf(l.d, l.id)[g].some(x => ui.tags[g].has(x))) && lineMatches(l, terms));
    if (ui.desc) shown.reverse();
    const nd = new Set(shown.map(l => l.d)).size;
    $('dall').setAttribute('aria-pressed', String(!ui.from && !ui.to)); $('asc').setAttribute('aria-pressed', String(!ui.desc)); $('desc').setAttribute('aria-pressed', String(ui.desc));
    ui.shown = shown; globalButtons();
    $('count').textContent = all.length ? `Showing ${plural(shown.length, 'line')} of ${all.length.toLocaleString()}${nd ? ` from ${plural(nd, 'docket')}` : ''}` : '';
    if (!ds.length) { $('list').innerHTML = `<div class="empty"><h3>No dockets yet</h3><p>Start with the Docket(s) Wizard: enter this instance's docket numbers, then add docket-index PDFs, county email or a support paste. You can also drag files from File Explorer onto this window.</p><button type="button" class="primary" data-go="${clerk() ? 'bring' : 'wizard'}">${clerk() ? 'Bring Files In' : 'Open the Docket(s) Wizard'}</button></div>`; return; }
    if (!ui.dockets.size) { $('list').innerHTML = '<div class="empty">No docket picked. Pick one or more docket numbers above.</div>'; return; }
    if (!shown.length) { $('list').innerHTML = '<div class="empty">No lines match. Try fewer words, or pick more dockets.</div>'; return; }
    const cap = 600, list = shown.slice(0, cap), more = shown.length > cap ? `<p class="small">Showing the first ${cap}. Search or pick a docket to narrow the list.</p>` : '';
    if (multi && ui.mode === 'side') { $('list').innerHTML = sideHTML(list, terms) + more; fjQueue(); return; }
    let h = '';
    if (multi && ui.mode === 'dockets') {
      // docket by docket: each docket's lines in the court's own order
      for (const d of ds.filter(d => ui.dockets.has(d))) {
        const ls = list.filter(l => l.d === d), order = new Map((S.dockets[d].lines || []).map((x, i) => [x.id, i]));
        if (!ls.length) continue;
        ls.sort((a, b) => (order.get(a.id) - order.get(b.id)) * (ui.desc ? -1 : 1));
        h += `<div class="dg dgd">${esc(d)} · ${esc(S.dockets[d].type || '')}</div>` + ls.map(l => rowHTML(l, terms)).join('');
      }
    } else h = list.map(l => rowHTML(l, terms)).join('');
    $('list').innerHTML = h + more;
  }

  // Floating arrows (side by side): each column has one ↑ ↓ pair. It sits at the top of the highest blank stretch of that
  // column that has room for it on screen (just under the docket number while the stretch runs under it), and fades out when none does.
  let fjRaf = 0;
  function fjQueue() { if (!fjRaf) fjRaf = requestAnimationFrame(fjUpdate); }
  function fjUpdate() {
    fjRaf = 0; const sd = document.querySelector('.side'); if (!sd || !$('screen').hidden) return;
    const hs = sd.querySelectorAll('.colh'), vh = document.documentElement.clientHeight;
    for (const p of sd.querySelectorAll('.fj')) {
      const ci = p.dataset.ci, hr = hs[ci].getBoundingClientRect(), ph = p.offsetHeight || 32; let pick = null;
      for (const g of sd.querySelectorAll(`.col.gap[data-ci="${ci}"]`)) { const r = g.getBoundingClientRect(), a = Math.max(r.top, hr.bottom), b = Math.min(r.bottom, vh); if (b - a >= ph + 16) { pick = [g, a, b]; break; } }
      // while fading out, ride along with the edge of the blank stretch it just left, so it never hangs over a line
      if (!pick) { p.classList.remove('on'); const lg = p._g || p._lg; p._g = null; if (lg) { p._lg = lg; const r = lg.getBoundingClientRect(); p.style.top = Math.round(r.bottom < vh / 2 ? r.bottom - ph - 8 : r.top + 8) + 'px'; } continue; }
      const [g, a, b] = pick; p._g = g; const sr = sd.getBoundingClientRect();
      // an arrow that couldn't move the page (top already showing, or nothing below and already at the end) is left out
      p.children[0].hidden = sr.top >= -1; p.children[1].hidden = g.dataset.dn === 'side-end' && sr.bottom <= vh + 1;
      p.style.top = Math.round(Math.min(a + 8, b - ph - 8)) + 'px'; p.style.left = Math.round(hr.left + hr.width / 2) + 'px'; p.classList.add('on');
    }
  }
  addEventListener('scroll', fjQueue, {passive: true}); addEventListener('resize', fjQueue);
  if (window.ResizeObserver) new ResizeObserver(fjQueue).observe($('list'));
  function fjJump(j) {
    const p = j.closest('.fj'), g = p && p._g, sd = document.querySelector('.side'); if (!g || !sd) return;
    const up = j.dataset.dir === 'up', to = up ? g.dataset.up : g.dataset.dn, ci = p.dataset.ci, hb = sd.querySelectorAll('.colh')[ci].getBoundingClientRect().bottom;
    const end = w => sd.scrollIntoView({block: w, behavior: 'smooth'});
    if (to === 'side-top') return end('start'); if (to === 'side-end') return end('end');
    let t = document.getElementById(to); if (!t) return;
    // ↑ must always move the page up: if the previous line's top already shows below the docket number, go to the nearest earlier line still hidden above, or the top
    if (up && t.getBoundingClientRect().top >= hb - 1) {
      const row = el => parseInt(el.style.gridRow);
      t = [...sd.querySelectorAll(`.col:not(.gap)[data-ci="${ci}"]`)].filter(el => row(el) < row(g)).sort((x, y) => row(y) - row(x)).find(el => el.getBoundingClientRect().top < hb - 1);
      if (!t) return end('start');
    }
    t.scrollIntoView({block: 'start', behavior: 'smooth'});
  }

  // ------------------------------------------------------------------ screens
  const dropZone = (kind, what) => `<div class="drop" data-drop="${kind}"><div class="dropin"><b>Drag ${what} here</b> from File Explorer<span class="small">or</span><button type="button" class="primary" data-a="pick-${kind}">Choose ${what}…</button></div><p class="small">Either way, you'll see exactly what will happen before anything is copied.</p></div>`;
  function screen(title, body) {
    $('screen').innerHTML = `<div class="scr"><div class="scrhead"><h2>${title}</h2><button type="button" data-close>Back to the docket list</button></div>${body}</div>`;
    // A full page in place of the main page: one window scrollbar, no ☰, nothing behind it.
    if ($('screen').hidden) { mainScroll = window.scrollY; $('top').hidden = true; $('main').hidden = true; }
    $('screen').hidden = false; window.scrollTo(0, 0);
  }
  let mainScroll = 0;
  function closeScreen() { $('screen').hidden = true; $('screen').innerHTML = ''; $('top').hidden = false; $('main').hidden = false; drawMain(); window.scrollTo(0, mainScroll); }
  const pickPdfs = async () => {
    const r = await T.dialog.open({multiple: true, directory: false, filters: [{name: 'PDF files', extensions: ['pdf', 'PDF']}]});
    return r ? [].concat(r).map(x => typeof x === 'string' ? x : x.path) : [];
  };

  // ---------- Docket(s) Index(s) Wizard
  function showIndex(preview) {
    const ds = [...new Set([...Object.keys(S.dockets), ...S.index_files.map(f => f.docket)])].sort();
    const known = new Set(S.index_files.map(f => f.docket + '|' + f.name));
    const stray = DISK.filter(f => f.kind === 'index' && !S.index_files.some(x => x.folder === f.folder && x.name === f.name));
    screen('Docket-index copies and discrepancies', `
      <div class="box"><p>Every docket-index copy in this instance, with its discrepancy check. To add more, use the Docket(s) Wizard.</p><div class="btnrow"><button type="button" class="primary" data-go="${clerk() ? 'bring' : 'wizard'}">${clerk() ? 'Bring Files In' : 'Open the Docket(s) Wizard'}</button></div></div>
      <div id="ipreview">${preview || ''}</div>
      <div class="box"><h3>How the discrepancy check works</h3>
        <p>When a docket has two or more copies with text, DOCKET VIEW compares each copy with the next newer one, line by line. Lines are matched by their date and wording.</p>
        <p>It flags an <b>old line</b> that changed, went missing or moved between file X and file Y. Lines that only appear at the end of the newer copy are new entries, and they are not flagged.</p>
        <p>A line that is only in the newer copy but sits among the older lines, dated before the older copy was printed, is marked "worth a look", because it may have been added to the record later.</p>
      </div>
      <h3>Docket index files in DOCKET VIEW's folder</h3>
      ${ds.length ? ds.map(d => {
        const D = S.dockets[d] || {}, fs = S.index_files.filter(f => f.docket === d).sort((a, b) => (b.printed || '').localeCompare(a.printed || ''));
        const mm = D.mismatches || [];
        return `<div class="grp"><h3>${esc(d)} <span class="small">${esc(D.caption || '')}</span></h3>
          <p>${D.current_to ? `Current to <b>${fmtDate(D.current_to)}</b> <span class="small">(the newest copy with text, ${esc(D.current_from)})</span>` : '<span class="warn">No copy with readable text yet, so there are no docket lines.</span>'}
          · ${mm.length ? `<span class="flag">⚑ ${plural(mm.length, 'older-line mismatch', 'older-line mismatches')}</span> <button type="button" data-a="mm" data-d="${esc(d)}">See them</button>` : (versions(d).length > 1 ? '<span class="ok">No older-line mismatches</span>' : '<span class="small">Add a second copy to compare</span>')}
          <button type="button" data-folder="${esc(d)}|index">Open folder</button> <button type="button" data-a="rm-ask" data-f="docket|${esc(d)}|">Remove this whole docket…</button></p>
          <table><tr><th>File (name unchanged)</th><th>Printed</th><th>Text</th><th>Lines read</th><th>Mismatches</th><th></th></tr>
          ${fs.map(f => { const n = mm.filter(m => m.older === f.name || m.newer === f.name).length; return `<tr><td>${esc(f.name)}<div class="small mono">${esc(f.dest)}</div></td><td>${fmtDate(f.printed)}</td><td>${f.has_text ? '<span class="ok">Yes</span>' : '<span class="warn">No built-in text</span>'}</td><td>${f.lines ? f.lines.length : (f.has_text ? '<span class="warn">Couldn\'t read the layout</span>' : '–')}</td><td>${n ? `<span class="flag">⚑ ${n}</span>` : '–'}</td><td><button type="button" data-open="${esc(d)}|index|${esc(f.name)}">Open</button> <button type="button" data-reveal="${esc(d)}|index|${esc(f.name)}">Show in folder</button> <button type="button" data-a="rm-ask" data-f="index|${esc(d)}|${esc(f.name)}">Remove…</button></td></tr>`; }).join('')}
          </table></div>`;
      }).join('') : '<p class="small">None yet.</p>'}
      ${stray.length ? `<div class="box"><h3>Files in the folder DOCKET VIEW has no record of</h3><p class="small">These sit in a docket-index folder but weren't added through the wizard, so they aren't read or compared.</p>${stray.map(f => `<div class="mono small">${esc(f.path)}</div>`).join('')}</div>` : ''}
    `);
    screenFor = 'index';
  }

  // ------------------------------------------------------------------ removing files and dockets
  // Nothing is deleted: removed files are moved into "<library>\Removed files\<date time>\".
  let rm = null;
  const stampNow = () => new Date().toISOString().slice(0, 19).replace('T', ' ').replace(/:/g, '-');
  function afterIndexRemoval(d, names) {
    const keepD = JSON.stringify(S.dockets[d]), keepF = S.index_files;
    S.index_files = keepF.filter(f => !(f.docket === d && names.includes(f.name)));
    checkDocket(d); const after = JSON.parse(JSON.stringify(S.dockets[d]));
    S.index_files = keepF; S.dockets[d] = JSON.parse(keepD);
    return after;
  }
  function rmAsk(kind, d, name) {
    const box = screenFor === 'wizard' ? 'ipreview' : kind === 'entries' ? 'epreview' : 'ipreview', where = `${LIB.dir || 'DOCKET VIEW\'s folder'}\\Removed files\\(today's date and time)\\`;
    const lines = [];
    let files;
    if (kind === 'docket') {
      files = [...S.index_files.filter(f => f.docket === d).map(f => ['index', f.name]), ...S.entry_files.filter(f => f.docket === d).map(f => ['entries', f.name])];
      const nt = Object.keys(S.line_tags).filter(k => k.startsWith(d + '|')).length;
      lines.push(`Docket ${d} leaves DOCKET VIEW: its ${plural((S.dockets[d] || {}).lines ? S.dockets[d].lines.length : 0, 'docket line')} stop showing on the main page.`);
      lines.push(files.length ? `${plural(files.length, 'file')} move out of its folder: ${files.map(f => f[1]).join(', ')}.` : 'It has no files in DOCKET VIEW\'s folder, so nothing is moved.');
      if (nt) lines.push(`The tags on ${plural(nt, 'line')} of this docket are dropped. Your tag names stay in the Tags Manager.`);
      lines.push('Adding the docket again later starts it fresh, with new DOCKET VIEW IDs.');
    } else if (kind === 'index') {
      files = [['index', name]];
      const before = JSON.parse(JSON.stringify(S.dockets[d] || {})), after = afterIndexRemoval(d, [name]);
      lines.push(`The docket index copy ${name} leaves docket ${d}.`);
      if (before.current_from === name) lines.push(after.current_from ? `Docket ${d} will then be read from ${after.current_from}, current to ${fmtDate(after.current_to)} (now current to ${fmtDate(before.current_to)}).` : `Docket ${d} will then have no copy with readable text, so its lines stop showing on the main page. Entry PDFs and tags stay, and come back once you add a copy again.`);
      else lines.push(`The docket lines on the main page don't change, because ${before.current_from || 'another copy'} is still the newest copy.`);
      const mb = (before.mismatches || []).length, ma = (after.mismatches || []).length;
      lines.push(mb === ma ? `The mismatch check stays at ${plural(ma, 'older-line mismatch', 'older-line mismatches')}.` : `The mismatch check is run again: ${plural(mb, 'older-line mismatch', 'older-line mismatches')} now, ${plural(ma, 'older-line mismatch', 'older-line mismatches')} after.`);
    } else {
      files = [['entries', name]];
      const f = S.entry_files.find(x => x.docket === d && x.name === name);
      lines.push(`The docket entry PDF ${name} leaves docket ${d}.`);
      lines.push(f && f.line_id ? `Docket line ${f.line_id} loses this file from its Files list.` : 'It isn\'t linked to a docket line, so no line changes.');
    }
    lines.push(`Nothing is deleted. The files move to ${where}, where you can still open them. Putting one back isn't built yet: move it back into the docket's folder by hand, then add it again with the wizard.`);
    rm = {kind, d, name, files};
    $(box).innerHTML = `<div class="box"><b>Before anything happens:</b><ul>${lines.map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="btnrow"><button type="button" class="primary danger" data-a="rm-do">${kind === 'docket' ? `Remove docket ${esc(d)}` : 'Remove this file'}</button><button type="button" data-a="rm-no">Cancel</button></div></div>`;
    $(box).scrollIntoView && $(box).scrollIntoView({block: 'nearest'});
  }
  async function rmDo() {
    const {kind, d, name, files} = rm; rm = null;
    const stamp = stampNow(), moved = [], failed = [];
    for (const [k, n] of files) {
      try { moved.push([k, n, await invoke('lib_remove', {docket: d, kind: k, name: n, stamp})]); }
      catch (e) { failed.push(`${n}, so it was left where it was. ${e}`); }
    }
    const gone = new Set(moved.map(m => m[0] + '|' + m[1]));
    S.index_files = S.index_files.filter(f => !(f.docket === d && gone.has('index|' + f.name)));
    S.entry_files = S.entry_files.filter(f => !(f.docket === d && gone.has('entries|' + f.name)));
    const act = moved.map(m => `Removed ${m[0] === 'index' ? 'docket index copy' : 'docket entry PDF'} ${m[1]} from docket ${d}; moved it to ${m[2]}.`);
    if (kind === 'docket' && !failed.length) {
      delete S.dockets[d]; ui.dockets.delete(d); ui.seen.delete(d);
      for (const k of Object.keys(S.line_tags)) if (k.startsWith(d + '|')) delete S.line_tags[k];
      act.push(`Removed docket ${d} from DOCKET VIEW.`);
    } else if (S.dockets[d]) {
      checkDocket(d);
      if (kind === 'index') act.push(`Ran the mismatch check again for docket ${d}: ${plural(S.dockets[d].mismatches.length, 'older-line mismatch', 'older-line mismatches')}.`);
    }
    failed.forEach(x => act.push(`Couldn't remove ${x}`));
    await save(act); await refreshDisk(); drawMain();
    const msg = `<div class="box">${act.map(x => `<p>${esc(x)}</p>`).join('')}</div>`;
    if (screenFor === 'wizard') { showWizard(msg); const b = $('ipreview'); b && b.scrollIntoView && b.scrollIntoView({block: 'nearest'}); }
    else kind === 'entries' ? showEntries(msg) : showIndex(msg);
  }

  let plan = null;
  async function planIndex(paths) {
    if (!paths.length) return;
    $('ipreview').innerHTML = '<div class="box">Reading the PDFs you picked (read only)…</div>';
    const rows = [];
    for (const path of paths) {
      const name = path.split(/[\\/]/).pop();
      const r = {path, name};
      try {
        const x = await readPdf(path);
        Object.assign(r, x);
        const h = x.parsed && x.parsed.header;
        r.docket = (h && h.number) || docketsInName(name)[0] || '';
        r.docket_found = h && h.number ? 'read from the PDF' : (r.docket ? 'from the file name' : '');
        r.caption = h && h.caption; r.number_printed = h && h.number_printed; r.type_printed = h && h.type_printed; r.filed = h && h.filed;
        r.count = x.parsed ? x.parsed.entries.length : 0;
      } catch (e) { r.error = String(e); }
      rows.push(r);
    }
    plan = rows;
    drawIndexPlan();
  }
  async function drawIndexPlan() {
    for (const r of plan) {
      r.dest = ''; r.status = '';
      if (r.error || !r.docket.trim()) continue;
      try { const p = await invoke('file_plan', {docket: r.docket.trim(), kind: 'index', src: r.path}); r.dest = p.dest; r.status = p.status; r.sha256 = p.sha256; } catch (e) { r.status = 'error'; r.why = String(e); }
    }
    const go = plan.filter(r => !r.error && r.docket.trim() && (r.status === 'new' || r.status === 'already'));
    const n = go.filter(r => r.status === 'new').length;
    $('ipreview').innerHTML = `<div class="box"><h3>Before anything happens: check this</h3>
      <table><tr><th>File</th><th>Docket number</th><th>Printed</th><th>Built-in text</th><th>What will happen</th></tr>
      ${plan.map((r, i) => `<tr><td>${esc(r.name)}</td>
        <td>${r.error ? '' : `<input data-pi="${i}" data-f="docket" value="${esc(r.docket)}" size="14"><div class="small">${esc(r.docket_found || 'type the docket number')}</div>`}</td>
        <td>${r.error ? '' : `<input data-pi="${i}" data-f="printed" type="date" value="${esc(r.printed || '')}"><div class="small">${r.printed ? 'from the PDF\'s creation date' : 'unknown, type it if you know it'}</div>`}</td>
        <td>${r.error ? '' : r.hasText ? (r.count ? `<span class="ok">Yes, ${plural(r.count, 'line')} read</span>` : '<span class="warn">Yes, but DOCKET VIEW couldn\'t read its layout</span>' + NBY) : '<span class="warn">No. It will be kept and listed, but not read or compared.</span>'}</td>
        <td>${r.error ? `<span class="bad">Can't be added: ${esc(r.error)}</span>` : !r.docket.trim() ? '<span class="warn">Needs a docket number</span>' : r.status === 'new' ? `Copy to <span class="mono small">${esc(r.dest)}</span>` : r.status === 'already' ? 'Already in DOCKET VIEW\'s folder (same file). Only its details get updated.' : r.status === 'name_taken' ? '<span class="bad">A different file with this name is already there. It will be skipped.</span>' : `<span class="bad">${esc(r.why || '')}</span>`}</td></tr>`).join('')}
      </table>
      <p class="small">Your original files are only read. ${LIB.has_files ? '' : `DOCKET VIEW will create its folder at <span class="mono">${esc(LIB.dir)}</span>.`}</p>
      <div class="btnrow"><button type="button" class="primary" data-a="do-index" ${go.length ? '' : 'disabled'}>${n ? `Copy ${plural(n, 'file')} into DOCKET VIEW` : 'Save these details'}${go.length - n ? ` (${go.length - n} already there)` : ''}</button><button type="button" data-a="cancel-index">Cancel</button></div></div>`;
  }
  async function doIndex() {
    const go = plan.filter(r => !r.error && r.docket.trim() && (r.status === 'new' || r.status === 'already'));
    const log = [], touched = new Set();
    for (const r of go) {
      const d = r.docket.trim();
      try {
        const res = await invoke('file_add', {docket: d, kind: 'index', src: r.path});
        if (!S.dockets[d]) S.dockets[d] = {docket: d, short: P.shortOf(d), next_id: 1, known: [], lines: [], mismatches: []};
        const D = S.dockets[d];
        if (r.caption && !D.caption) D.caption = r.caption;
        if (r.type_printed && !D.type) D.type = r.type_printed.replace(/\b\w/g, c => c.toUpperCase()).replace(/\B\w+/g, w => w.toLowerCase());
        if (r.filed && !D.filed) D.filed = r.filed;
        S.index_files = S.index_files.filter(f => !(f.docket === d && f.name === res.name));
        S.index_files.push({docket: d, folder: d.replace(/[^A-Za-z0-9-]/g, '_'), name: res.name, dest: res.dest, sha256: res.sha256, bytes: res.bytes, added_at: now(), printed: r.printed || null, has_text: !!r.hasText, pages: r.pages, lines: r.count ? assignIds(d, r.parsed.entries.map(e => ({date: e.date, text: e.text}))) : null});
        log.push(res.status === 'copied' ? `Copied docket index "${res.name}" into ${res.dest} (copy checked: identical to the original).` : `Updated the details of docket index "${res.name}" (already in the folder).`);
        touched.add(d);
      } catch (e) { log.push(`Didn't add "${r.name}": ${e}`); }
    }
    for (const d of touched) {
      const before = (S.dockets[d].mismatches || []).length;
      const mm = checkDocket(d);
      log.push(`Compared the copies of docket ${d}: ${mm.length ? plural(mm.length, 'older-line mismatch', 'older-line mismatches') : 'no older-line mismatches'}${mm.length !== before ? ` (was ${before})` : ''}. ${S.dockets[d].current_to ? `Current to ${fmtDate(S.dockets[d].current_to)}.` : ''}`);
    }
    await save(log); await refreshDisk();
    plan = null;
    showIndex(`<div class="box"><h3>Done</h3>${log.map(x => `<p>${esc(x)}</p>`).join('')}</div>`);
  }
  function showMismatches(d) {
    const mm = S.dockets[d].mismatches || [];
    const groups = {};
    mm.forEach(m => { const k = m.older + ' → ' + m.newer; (groups[k] = groups[k] || []).push(m); });
    screen(`Older-line mismatches in ${esc(d)}`, `<p>Each one is an old line that differs between two copies of the docket index. New lines at the end of a newer copy aren't listed.</p>
      ${Object.entries(groups).map(([k, ms]) => `<div class="grp"><h3>Between ${esc(k.split(' → ')[0])} and ${esc(k.split(' → ')[1])}</h3>${ms.map(m => `<div class="mm${m.unsure ? ' unsure' : ''}"><b>${KIND[m.kind]}</b>${m.unsure ? ' (worth a look, not sure)' : ''} · <span class="mono small">${esc(m.id)}</span><div>${esc(m.why)}</div>${m.old ? `<div class="small">Older copy: ${fmtDate(m.old.date)} ${esc(m.old.text)}</div>` : ''}${m.new ? `<div class="small">Newer copy: ${fmtDate(m.new.date)} ${esc(m.new.text)}</div>` : ''}</div>`).join('')}</div>`).join('') || '<p>None.</p>'}
      <div class="btnrow">${mm.length ? `<button type="button" class="primary" data-a="fixlog" data-d="${esc(d)}">Export court-fix log</button>` : ''}<button type="button" data-go="${clerk() ? 'bring' : 'wizard'}">Back to ${WT()}</button></div>`);
  }

  // ---------- Docket(s) Entries Wizard
  let eplan = null;
  // During the Docket(s) Wizard, the lines a docket will have once the docket-index copies being added are in.
  const linesOf = d => (W && W.pre && W.pre[d]) || (S.dockets[d] && S.dockets[d].lines) || [];
  function lineOptions(d, sel, dates) {
    const ls = linesOf(d);
    const first = ls.filter(l => dates.includes(l.date));
    const opt = l => `<option value="${esc(l.id)}" ${l.id === sel ? 'selected' : ''}>${esc(l.id)} · ${fmtDate(l.date)} · ${esc(l.text.slice(0, 70))}</option>`;
    return `<option value="">Not linked yet</option>${first.length ? `<optgroup label="On the date in the file name">${first.map(opt).join('')}</optgroup>` : ''}<optgroup label="All lines of ${esc(d)}">${ls.map(opt).join('')}</optgroup>`;
  }
  function showEntries(msg) {
    const ds = Object.keys(S.dockets).sort();
    const stray = DISK.filter(f => f.kind === 'entries' && !S.entry_files.some(x => x.folder === f.folder && x.name === f.name));
    screen('Docket entry files and links', `
      <div class="box"><h3>Making PDFs from court printout scans?</h3><p>Our companion app, Entry Compiler, will turn scans of court printouts into one PDF per entry.${NBY}</p></div>
      <div class="box"><h3>Adding docket entries</h3><p>To add more, use the Docket(s) Wizard. <button type="button" data-go="${clerk() ? 'bring' : 'wizard'}">${clerk() ? 'Bring Files In' : 'Open the Docket(s) Wizard'}</button></p>
        <p>Only PDF files are accepted, one PDF per docket entry. DOCKET VIEW copies each into the docket's own folder with the file name unchanged and checks the copy matches the original exactly.</p>
        <p>It suggests the docket line from the date in the file name, and you confirm or change it before anything is saved. Reading the date from inside the PDF isn't built yet.${NBY}</p>

      </div>
      <div id="epreview">${msg || ''}</div>
      <h3>Docket entry files in DOCKET VIEW's folder</h3>
      ${ds.map(d => { const fs = S.entry_files.filter(f => f.docket === d); return fs.length ? `<div class="grp"><h3>${esc(d)} <button type="button" data-folder="${esc(d)}|entries">Open folder</button></h3><table><tr><th>File (name unchanged)</th><th>Linked to docket line</th><th></th></tr>
        ${fs.map(f => { const l = (S.dockets[d].lines || []).find(x => x.id === f.line_id); return `<tr><td>${esc(f.name)}<div class="small mono">${esc(f.dest)}</div></td><td>${l ? `<b class="mono">${esc(l.id)}</b> · ${fmtDate(l.date)} · ${esc(l.text.slice(0, 90))}<div class="small">${esc(f.why || '')}</div>` : f.line_id ? `<span class="warn">${esc(f.line_id)}, which isn't in the newest docket copy</span>` : '<span class="warn">Not linked yet</span>'}
          <div class="btnrow"><select data-relink="${esc(d)}|${esc(f.name)}">${lineOptions(d, f.line_id, datesInName(f.name))}</select><button type="button" data-a="relink" data-f="${esc(d)}|${esc(f.name)}">Save link</button></div></td>
          <td><button type="button" data-open="${esc(d)}|entries|${esc(f.name)}">Open</button> <button type="button" data-reveal="${esc(d)}|entries|${esc(f.name)}">Show in folder</button> <button type="button" data-a="rm-ask" data-f="entries|${esc(d)}|${esc(f.name)}">Remove…</button></td></tr>`; }).join('')}</table></div>` : ''; }).join('') || '<p class="small">None yet.</p>'}
      ${S.entry_files.length ? '' : '<p class="small">None yet.</p>'}
      ${stray.length ? `<div class="box"><h3>Files in the folder DOCKET VIEW has no record of</h3>${stray.map(f => `<div class="mono small">${esc(f.path)}</div>`).join('')}</div>` : ''}
    `);
    screenFor = 'entries';
  }
  async function planEntries(paths) {
    if (!paths.length) return;
    const ds = Object.keys(S.dockets).sort();
    eplan = paths.map(path => {
      const name = path.split(/[\\/]/).pop();
      const inName = docketsInName(name);
      const d = inName[0] || (ds.length === 1 ? ds[0] : '');
      return {path, name, docket: d, dwhy: inName.length ? 'docket number found in the file name' : (ds.length === 1 ? 'your only docket' : 'pick the docket'), dates: datesInName(name)};
    });
    eplan.forEach(suggest);
    await drawEntriesPlan();
  }
  // Transcripts go with the hearing they belong to. The court's later "transcript filed" line stays as printed and points to it.
  function suggestTranscript(r) {
    const ls = linesOf(r.docket), hear = /HEARING|PROCEEDING|TRIAL|CONFERENCE|ARGUMENT/i;
    const hits = ls.filter(l => r.dates.includes(l.date) && hear.test(l.text) && !/TRANSCRIPT/i.test(l.text));
    if (hits.length !== 1) return false;
    const h = hits[0];
    r.line_id = h.id; r.unsure = false;
    // the court's own transcript line names the hearing date, like "TRANSCRIPT OF PROCEEDINGS OF 3/27/2025 FILED"
    const [y, mo, dd] = h.date.split('-'), forms = [`${+mo}/${+dd}/${y}`, `${+mo}/${+dd}/${y.slice(2)}`, `${mo}/${dd}/${y}`, `${mo}/${dd}/${y.slice(2)}`];
    const tl = ls.find(l => l.date >= h.date && /TRANSCRIPT/i.test(l.text) && !/REQUEST|CERTIFICATE OF SERVICE|ORDER FOR/i.test(l.text) && forms.some(f => new RegExp('(^|[^0-9])' + f.replace(/\//g, '\\/') + '($|[^0-9])').test(l.text)));
    r.tline_id = tl ? tl.id : null;
    r.why = `Transcripts go with their hearing: the hearing line of ${fmtDate(h.date)}.${tl ? ` The court's later transcript line ${tl.id} (${fmtDate(tl.date)}) stays as printed and points here.` : ''}`;
    return true;
  }
  function suggest(r) {
    if (r.cat === 'transcript' && r.dates && suggestTranscript(r)) return;
    const ls = linesOf(r.docket);
    const hits = ls.filter(l => r.dates.includes(l.date));
    if (!r.dates.length) { r.line_id = ''; r.why = 'No date in the file name or email, so pick the line yourself.'; r.unsure = true; }
    else if (hits.length === 1) { r.line_id = hits[0].id; r.why = `Suggested: the only line dated ${fmtDate(hits[0].date)}, the date in the file name or email.`; r.unsure = false; }
    else if (hits.length > 1) { r.line_id = ''; r.why = `${hits.length} lines are dated ${r.dates.map(fmtDate).join(' or ')}. Pick the right one.`; r.unsure = true; }
    else { r.line_id = ''; r.why = `No line is dated ${r.dates.map(fmtDate).join(' or ')}. Pick the line yourself.`; r.unsure = true; }
  }
  async function drawEntriesPlan() {
    const ds = Object.keys(S.dockets).sort();
    for (const r of eplan) {
      r.status = ''; r.dest = '';
      if (!r.docket) continue;
      try { const p = await invoke('file_plan', {docket: r.docket, kind: 'entries', src: r.path}); r.status = p.status; r.dest = p.dest; } catch (e) { r.status = 'error'; r.err = String(e); }
    }
    const go = eplan.filter(r => r.docket && (r.status === 'new' || r.status === 'already'));
    const n = go.filter(r => r.status === 'new').length, linked = go.filter(r => r.line_id).length;
    $('epreview').innerHTML = `<div class="box"><h3>Before anything happens: check this</h3>
      <table><tr><th>File</th><th>Docket</th><th>Docket line</th><th>What will happen</th></tr>
      ${eplan.map((r, i) => `<tr><td>${esc(r.name)}</td>
        <td><select data-ei="${i}" data-f="docket"><option value="">Pick…</option>${ds.map(d => `<option ${d === r.docket ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select><div class="small">${esc(r.dwhy)}</div></td>
        <td>${r.docket ? `<select data-ei="${i}" data-f="line">${lineOptions(r.docket, r.line_id, r.dates)}</select><div class="${r.unsure ? 'warn' : 'small'}">${esc(r.why)}</div>` : ''}</td>
        <td>${!r.docket ? '<span class="warn">Needs a docket</span>' : r.status === 'new' ? `Copy to <span class="mono small">${esc(r.dest)}</span>` : r.status === 'already' ? 'Already in the folder (same file). Only its link gets saved.' : r.status === 'name_taken' ? '<span class="bad">A different file with this name is already there. It will be skipped.</span>' : `<span class="bad">${esc(r.err || '')}</span>`}</td></tr>`).join('')}
      </table>
      <p class="small">Your original files are only read.</p>
      <div class="btnrow"><button type="button" class="primary" data-a="do-entries" ${go.length ? '' : 'disabled'}>Copy ${plural(n, 'file')} and save ${plural(linked, 'link')}</button><button type="button" data-a="cancel-entries">Cancel</button></div></div>`;
  }
  async function doEntries() {
    const go = eplan.filter(r => r.docket && (r.status === 'new' || r.status === 'already'));
    const log = [];
    for (const r of go) {
      try {
        const res = await invoke('file_add', {docket: r.docket, kind: 'entries', src: r.path});
        S.entry_files = S.entry_files.filter(f => !(f.docket === r.docket && f.name === res.name));
        const l = (S.dockets[r.docket].lines || []).find(x => x.id === r.line_id);
        S.entry_files.push({docket: r.docket, folder: r.docket.replace(/[^A-Za-z0-9-]/g, '_'), name: res.name, dest: res.dest, sha256: res.sha256, bytes: res.bytes, added_at: now(), line_id: r.line_id || null, why: r.line_id ? (r.unsure ? 'Picked by you.' : 'Suggested by the date in the file name, confirmed by you.') : ''});
        log.push(`${res.status === 'copied' ? `Copied entry "${res.name}" into ${res.dest} (copy checked: identical to the original)` : `Entry "${res.name}" was already in the folder`}; ${l ? `linked to line ${l.id} (${fmtDate(l.date)})` : 'not linked to a line yet'}.`);
      } catch (e) { log.push(`Didn't add "${r.name}": ${e}`); }
    }
    await save(log); await refreshDisk();
    eplan = null;
    showEntries(`<div class="box"><h3>Done</h3>${log.map(x => `<p>${esc(x)}</p>`).join('')}</div>`);
  }

  // ---------- Tags Manager
  const tm = {d: '', q: '', checked: new Set()};
  function showTags(msg) {
    const ds = Object.keys(S.dockets).sort();
    const count = (g, t) => Object.values(S.line_tags).filter(x => (x[g] || []).includes(t)).length;
    const terms = searchTerms(tm.q);
    const ls = allLines().filter(l => (!tm.d || l.d === tm.d) && lineMatches(l, terms));
    screen('Tags Manager', `
      <div class="box"><p>Tags are yours: they never change the court's wording. Use them to filter the docket list by party and by filing type. Suggesting tags from each line's wording isn't built yet.${NBY}</p></div>
      <div id="tmmsg">${msg || ''}</div>
      <div class="cols">${['party', 'type'].map(g => `<div class="box"><h3>${GROUP_NAME[g]} tags</h3>
        <div class="taglist">${S.tags[g].map(t => `<span class="t">${esc(t)} <span class="small">${count(g, t)}</span><button type="button" title="Rename" data-a="tag-ren" data-g="${g}" data-t="${esc(t)}">✎</button><button type="button" title="Remove" data-a="tag-rm" data-g="${g}" data-t="${esc(t)}">✕</button></span>`).join('')}</div>
        <div class="btnrow"><input id="new-${g}" placeholder="New ${GROUP_NAME[g].toLowerCase()} tag"><button type="button" data-a="tag-add" data-g="${g}">Add tag</button></div></div>`).join('')}</div>
      <div class="box"><h3>Tag docket lines</h3>
        <div class="btnrow"><select id="tm-d"><option value="">All dockets</option>${ds.map(d => `<option ${d === tm.d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select><input id="tm-q" type="search" value="${esc(tm.q)}" placeholder="Search the lines to tag" style="flex:1"><span class="small">${plural(ls.length, 'line')} · ${tm.checked.size} ticked</span></div>
        <div class="btnrow"><button type="button" data-a="tm-all">Tick all shown</button><button type="button" data-a="tm-none">Untick all</button>
          <select id="tm-tag">${['party', 'type'].map(g => `<optgroup label="${GROUP_NAME[g]}">${S.tags[g].map(t => `<option value="${g}|${esc(t)}">${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select>
          <button type="button" data-a="tm-apply" data-on="1" ${tm.checked.size ? '' : 'disabled'}>Add tag to ticked lines</button><button type="button" data-a="tm-apply" data-on="0" ${tm.checked.size ? '' : 'disabled'}>Take tag off ticked lines</button></div>
        <div class="pick">${ls.slice(0, 400).map(l => { const k = l.d + '|' + l.id, tg = tagsOf(l.d, l.id); return `<label><input type="checkbox" data-tk="${esc(k)}" ${tm.checked.has(k) ? 'checked' : ''}><span class="small">${fmtDate(l.date)}</span><span class="mono small">${esc(l.id)}</span><span>${esc(l.text.slice(0, 140))} ${[...tg.party, ...tg.type].map(t => `<span class="chip">${esc(t)}</span>`).join('')}</span></label>`; }).join('') || '<p class="small" style="padding:8px">No lines.</p>'}</div>
        ${ls.length > 400 ? '<p class="small">Showing the first 400. Search to narrow.</p>' : ''}
      </div>`);
    screenFor = 'tags';
  }
  function tagConfirm(text, yes) {
    $('tmmsg').innerHTML = `<div class="box"><b>Before anything happens:</b> ${esc(text)}<div class="btnrow"><button type="button" class="primary" data-a="tm-yes">Yes, do it</button><button type="button" data-a="tm-no">Cancel</button></div></div>`;
    tagConfirm.yes = yes;
  }

  // ---------- menu screens
  function showHow() {
    const groups = {}; NOT_BUILT.forEach(([w, t]) => { (groups[w] = groups[w] || []).push(t); });
    screen('How DOCKET VIEW works', `
      <div class="box">
        <p><b>Your files stay yours.</b> DOCKET VIEW only reads the files and email you give it. It copies each file into its own folder, <span class="mono">${esc(LIB.dir)}</span>, with the file name unchanged, checks the copy is identical to the original, and never copies over a file. Your own folders and your mailbox are never changed.</p>
        <p><b>Plain folders.</b> Each docket gets a folder named by its docket number, with <span class="mono">docket-index</span>, <span class="mono">docket-entries</span> and <span class="mono">source-emails</span> inside. You can open them without DOCKET VIEW.</p>
        <p><b>It says before it acts.</b> Every copy, link and removal shows you what will happen first, and everything it did is in the Activity history. Nothing is deleted: removed files go to a Removed files folder.</p>
      </div>
      <div class="box"><h3>The Docket(s) Wizard</h3>
        <p>It starts by asking which dockets this instance is for: up to 6 docket numbers. Files for any other docket number are flagged for you to check, never added on their own. The list can be changed later.</p>
        <p>Then it runs in four steps: <b>Where from</b>, <b>What DOCKET VIEW found</b>, <b>Check and link</b> (only what it isn't sure of), and <b>Preview and import</b>.</p>
        <p>The ways in, from most official to least:</p>
        <ol class="nums"><li><b>Package from the clerk's office</b> (.dvpkg), the most official, with its signature and every file checked.</li>
          <li><b>InfoCon</b>${NBY}</li>
          <li><b>County email</b>, with the sender's signature checked on this PC: saved emails (.eml), a Google Takeout export (.mbox), or your mailbox read with an app password. Options: sender domains (mercercountypa.gov by default) and a date range.</li>
          <li><b>Support paste</b>: a Domestic-Relations-Section (child support) docket-index copied from the DRS website, or loaded from a saved copy, with the date of that copy.</li>
          <li><b>Court files, added by hand</b>: PDFs from the prothonotary or court reporter.</li>
          <li><b>Assemble scans</b>, the last resort: your scanned pages put together into one PDF, exactly as scanned, labelled your copy.</li>
          <li><b>Your own copies</b>: any other PDF.</li></ol>
        <p>Add-by-hand options let you say what the files are (Docket-Indexes, Confidential information form, Sealed files, Filings, Delivered subpoenas, Transcripts, Service proof, Notice proof, Other, Confidential document form) and which docket they're for. Under the steps, the wizard lists what's already in this instance in those same sections, with Open, Show in folder and Remove.</p>
      </div>
      <div class="box"><h3>Labels and the signature check</h3>
        <p>Every file is labelled with where it came from:</p>
        <ul><li><b>${esc(LABEL.signed)}</b>: DOCKET VIEW checked the email's signature itself (DKIM) and saved the county's public key with the email.</li>
          <li><b>${esc(LABEL.google)}</b>: DOCKET VIEW couldn't check it itself, often because the county has since changed its key, but Gmail recorded a pass when the email arrived.</li>
          <li><b>${esc(LABEL.court)}</b>, <b>${esc(LABEL.paste)}</b>, <b>${esc(LABEL.copy)}</b>, and <b>${esc(LABEL.none)}</b> for an email with no signature.</li></ul>
        <p>Each emailed file keeps its whole original email and its signature record, in the docket's <span class="mono">source-emails</span> folder.</p>
      </div>
      <div class="box"><h3>Docket lines and the discrepancy check</h3>
        <p>Docket lines come from the docket-index copies, however they arrive. The newest copy is the one shown. Each line gets a DOCKET VIEW ID, like 802-0015, that stays the same across copies.</p>
        <p>Whenever a docket has two or more copies, DOCKET VIEW compares each one with the next newer one, line by line, matching lines by date and wording. It flags an old line that changed, went missing or moved. New lines at the end aren't flagged. A new line among old ones, dated before the older copy was made, is marked "worth a look". Support dockets have no dates on their lines, so their copies are matched by wording and order. Discrepancies show on each docket's card on the main page and in the wizard's Docket-Indexes section.</p>
        <p>Entry files are linked to docket lines. DOCKET VIEW suggests a line from the dates in the file name or email, and you confirm it. <b>Transcripts</b> go with the hearing they belong to; the court's later transcript line stays as printed, with a note pointing to the hearing.</p>
        <p><b>Docket numbers written different ways</b>, like 00257-DR-2024 and 257 DR 2024, are matched as the same docket.</p>
        <p><b>Earlier versions:</b> adding a changed file with the same name never writes over the old one. The old one moves to an <span class="mono">Earlier versions</span> folder beside it.</p>
        <p><b>Search</b> on the main page looks in the docket lines and inside the text of every docket file DOCKET VIEW has read.</p>
        <p><b>Confidential information form, Sealed files and Confidential document form</b> have their own sections too; their files are left out of .html and .md exports unless you tick to include them. <b>Service proof, Notice proof and Delivered subpoenas</b> each have their own section in the wizard. A file there can be linked to the docket lines it covers (a certificate of service, the postmarked envelope or court email a notice came in, a delivered subpoena), and those lines show it under Files.</p>
        <p><b>Costs</b> lists every county email about deposits, invoices, payments, copies and transcripts, per docket.</p>
        <p><b>Export court-fix log</b> saves a dated, plain-text list of everything the discrepancy check found for a docket, for your record of what the court changed.</p>
        <p><b>Drafts guard:</b> drafts are never added as filings. Word files are left out. A PDF made in a word processor that didn't come signed is flagged as a possible draft, and only goes in once you confirm it's the filed copy. Spotting a court stamp on the page isn't built yet, so the guard goes by how the PDF was made.${NBY}</p>
      </div>
      <div class="box"><h3>Buttons at the top left</h3>
        <p><b>Mode</b>: Client mode and Pro se mode change the wording at the top, "Your client's" or "Your". Switching to Pro se mode shows a warning and takes 14 clicks. Each instance remembers its own mode.</p>
        <p><b>Clerk mode</b> is for a clerk's office. It has its own short page, How clerk-mode works, in the More menu while Clerk mode is on.</p>
        <p><b>Instance</b> shows the instance you're in. Its bubble switches to another one, or opens Configure instances. Each instance is a separate DOCKET VIEW setup with its own folder, dockets, tags and history. More than one instance is part of the paid version.</p>
        <p><b>Export</b> opens its own page, part of the paid version, with two choices. <b>Export to .html file</b>: ${esc(EXPORT_TAG)} It can also make site-ready pages for GitHub. <b>Export to .md file</b>: a Markdown file, plain text with each page's picture saved beside it, shown in place on GitHub. Both make one file for the instance or one per docket, mark text read off a scan, and show each file's source and fingerprint, with a link to its original PDF when the originals go with it.</p>
        <p><b>Check an export</b>, in the More menu: every .html or .md export has a manifest beside it listing each file with its fingerprint. Pick the export's folder and DOCKET VIEW says whether any file was changed, is missing, or was added. These exports are never signed as coming from a court.</p>
        <p><b>Upgrade</b> shows the paid version: more than one instance, backing up and restoring instances, and Export. $10 a year in Pro se mode and $100 a year in Client mode, renewing every Christmas (December 25); buying after December 1 covers you through the next Christmas too.</p>
      </div>
      <div class="box"><p><b>Upcoming hearings</b>, above the search box, lists every docket line with a date still ahead written in it, and every line from the last year with hearing wording but no readable date. Plain ones wait for your confirm; any DOCKET VIEW isn't sure of go under Check these, each with its docket line. A hearing counts only once you confirm it.</p>
        <p><b>N/N list</b>, in the ☰ menu, shows how many of Pennsylvania's 67 county venues are in line, maintained by DOCKET VIEW and updated with the app. It has three sections: Public access (can anyone get public docket files), Party access (what format a party can get their docket files in, and whether a party has to prove their identity), and DOCKET VIEW compatibility (which county offices send signed DOCKET VIEW packages, have published their key's fingerprint, or run Clerk mode or Courthouse terminal mode). A county not checked yet is never counted against it.</p>
        <p><b>Text reading:</b> scanned pages are read offline by Windows' own text reader (part of Windows 10 and 11). What it reads is kept in a Read text folder beside your files, by each file's fingerprint, so the files never change. It feeds search inside files, the plain-text export, scanned docket-index copies (which then join the discrepancy check, marked worth a look) and scanned DRS copies. Words that may be misread are marked, and Read text… beside any file lets you correct its text.</p><p> <b>Phone sync</b> (in More) exports this instance as one file for the Android viewer.</p></div>
      <div class="box"><p><b>Tags are yours.</b> They never change the court's wording. <b>What DOCKET VIEW knows</b> is saved in <span class="mono">docket-view-data.json</span> in its folder, with the version before each save kept as <span class="mono">docket-view-data.previous.json</span>.</p></div>
      <h3>Not built yet</h3>
      <p class="small">Each of these is marked on its own screen with ${NBY}</p>
      ${Object.entries(groups).map(([w, ts]) => `<div class="grp"><b>${esc(w)}</b><ul>${ts.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}`);
    screenFor = 'how';
  }
  function showHowClerk() {
    screen('How clerk-mode works', `<p class="small">Parts not finished yet carry a NOT BUILT YET tag on the Clerk mode screens.${NBY}</p>${window.DV_CLERK_HOW || ''}`);
    screenFor = 'how';
  }

  function showActivity() {
    screen('Activity history', `<p class="small">Everything DOCKET VIEW did, newest first.</p>${S.activity.length ? `<table><tr><th>When</th><th>What happened</th></tr>${S.activity.slice().reverse().map(a => `<tr><td class="small">${esc(new Date(a.at).toLocaleString())}</td><td>${esc(a.text)}</td></tr>`).join('')}</table>` : '<p>Nothing yet.</p>'}
      <h3>Backup activity history ${NBY}</h3>${(() => { const bk = S.activity.filter(a => /^(Backed up|The backup is at|Restored)/.test(a.text)).reverse();
        return `<p class="small">Backups and restores of this instance, newest first. A full backup log of its own is not built yet; for now this lists the backup lines from the Activity history above.</p>${bk.length ? `<table><tr><th>When</th><th>What happened</th></tr>${bk.map(a => `<tr><td class="small">${esc(new Date(a.at).toLocaleString())}</td><td>${esc(a.text)}</td></tr>`).join('')}</table>` : '<p>No backups yet.</p>'}`; })()}`);
    screenFor = 'activity';
  }
  async function showFolder(msg) {
    LIB = await invoke('library_info');
    screen('DOCKET VIEW\'s folder', `${msg || ''}<div class="box">
      <p>DOCKET VIEW keeps its copies of your files, and what it knows about them, in:</p>
      <p class="mono">${esc(LIB.dir)}</p>
      <p class="small">${LIB.exists ? `${plural(DISK.length, 'file')} added so far.` : 'It will be created the first time you add a file.'}</p>
      <div class="btnrow">${LIB.exists ? '<button type="button" data-a="open-lib">Open folder</button>' : ''}
      ${LIB.has_files ? `<span class="small">Moving the folder once it has files in it isn't built yet.</span>${NBY}` : '<button type="button" data-a="change-lib">Use a different folder…</button>'}</div></div>`);
    screenFor = 'folder';
  }
  async function showUpdates(msg) {
    const st = await invoke('get_settings'), info = await invoke('app_info');
    screen(clerk() ? 'Install your requested update' : 'Check for updates', `${msg || ''}<div class="box">
      <p>This is DOCKET VIEW ${esc(info.version)}.</p>
      <p>New versions come as zips in chat for now. A place to download updates from isn't set up yet.${NBY}</p>
      <p class="small">When there is one, put its https address here. DOCKET VIEW only installs an update signed with the project's key, and only when you press Install.</p>
      <div class="btnrow"><input id="upurl" style="flex:1" placeholder="https://…/latest.json" value="${esc(st.update_url || '')}"><button type="button" data-a="up-save">Save address</button><button type="button" data-a="up-check" ${st.update_url ? '' : 'disabled'}>Check now</button></div>
      <div id="upres"></div></div>`);
    screenFor = 'updates';
  }

  let screenFor = '';
  async function onDrop(paths) {
    if (!paths || !paths.length) return;
    if (!LIST().length) { showWizard(); note('Enter this instance\'s docket list first. Then drop the files again.', 7000); return; }
    return wizDrop(paths);
  }
  try {
    const wv = window.__TAURI__.webview.getCurrentWebview();
    wv.onDragDropEvent(ev => {
      const t = ev.payload.type;
      document.body.classList.toggle('dragging', t === 'enter' || t === 'over');
      if (t === 'drop') onDrop(ev.payload.paths).catch(e => note(String(e)));
    });
  } catch (_) {}
  const SHOW = {down: () => screen('Coming Down', `<div class="box"><p>Coming Down isn't built yet.${NBY}</p></div>`), up: () => screen('Going Up', `<div class="box"><p>Going Up isn't built yet.${NBY}</p></div>`), ptview: () => showPT(), ptcfg: () => screen('Configure Userkeys / Set Pricing', `<div class="box"><p>Configure Userkeys / Set Pricing isn't built yet.${NBY}</p></div>`), inbox: () => goOffice('inbox'), bring: () => goOffice('bring'), setup: () => goOffice('setup'), phone: () => showPhone(), wizard: async () => { await loadCk(); await loadOther(); showWizard(); }, nn: () => showNN(), inst: () => showInstances(), paid: () => showPaid(), convert: () => showConvert(), index: () => showIndex(), entries: () => showEntries(), tags: () => showTags(), how: () => clerk() ? showHowClerk() : showHow(), export: () => showExport(), check: () => showCheckExport(), activity: showActivity, folder: () => showFolder(), updates: () => showUpdates()};

  // ================================================================== 0.5: Docket(s) Wizard, modes, instances, paid version
  const TAG_TAIL = ' A modern one-page docket maintainer/viewer, with sort and search functionality built-in.';
  const IDXW = () => { try { return localStorage.getItem('dv-indice') === '1' ? 'docket-indice(s)' : 'docket-index/indices'; } catch (_) { return 'docket-index/indices'; } };
  const TAGS = {prose: 'Your copy of the {I}, your copies of the docket(s)-files.', client: 'Your client\'s copy of the {I}, your client\'s copies of the docket(s)-files.', clerk: 'The court\'s {I} and docket(s)-files, in your office\'s custody.'};
  const tagFor = m => TAGS[m].replace('{I}', IDXW()) + (m === 'clerk' ? TAG_TAIL.replace('maintainer/viewer', 'maintainer/viewer/exporter') : TAG_TAIL);
  let idxClicks = 0, idxTimer = 0;
  function idxClick() {
    idxClicks++; clearTimeout(idxTimer); idxTimer = setTimeout(() => { idxClicks = 0; }, 4000);
    if (idxClicks < 7) return; idxClicks = 0;
    try { localStorage.setItem('dv-indice', IDXW() === 'docket-indice(s)' ? '0' : '1'); } catch (_) {}
    drawTop();
  }
  const EXPORT_TAG = 'One web page (HTML) with every docket line and the plain text of every docket file, with stamps, photos and other images shown in place. Opens in any web browser.';
  const clerk = () => S.mode === 'clerk';
  const TEST_KEY = '\u0000no test unlock in the demo';
  const DRS_URL = 'https://www.humanservices.dhs.pa.gov/CSWS/docket_controller.aspx?PageId=DocketLien/docket_search.ascx&SelectionId=0';
  let INST = {current: 0, list: [], paid: false, test: false};
  const LABEL = {signed: 'Official, signed by the sender\'s domain', google: 'Official, by Gmail\'s check only (weaker proof)', court: 'Official, unsigned: from the court, on your word', paste: 'From the DRS website, unsigned', office: 'Official: filed by this clerk\'s office', clerkok: 'Official, signed by the clerk\'s office key (matched by you)', clerk: 'Signed by a clerk key you haven\'t matched yet to one the office published', scan: 'Your copy, assembled from scans', copy: 'Your copy', none: 'Your copy, not official (no signature on the email)', file: 'Added from your files'};
  const sigBadge = s => s === 'clerk' ? '<span class="sig s1">✓ Clerk-signed</span>' : s === 'bad' ? '<span class="sig s3">✕ Doesn\'t check out</span>' : s === 'signed' ? '<span class="sig s1">✓ Signed</span>' : s === 'google' ? '<span class="sig s2">◐ Gmail\'s check only</span>' : s === 'none' ? '<span class="sig s3">✕ Not verified</span>' : '';
  const CATS = {filing: 'Filing', transcript: 'Transcript', service: 'Service proof', notice: 'Notice proof', subpoena: 'Delivered subpoena', other: 'Other', cif: 'Confidential information form', sealed: 'Sealed file', cdf: 'Confidential document form'};
  const CONF_CATS = ['cif', 'sealed', 'cdf'];
  const PROOF = {service: ['served', 'Served by', 'proves service of'], notice: ['served', 'Court notice proved by', 'proves the court\'s notice of'], subpoena: ['served', 'Subpoena delivered', 'is a delivered subpoena for']};
  const catOf = f => f.cat || (f.transcript ? 'transcript' : 'filing');
  const guessCat = h => /confidential information form/i.test(h) ? 'cif' : /confidential document form/i.test(h) ? 'cdf' : /\b(sealed|impounded)\b/i.test(h) ? 'sealed' : /transcript|errata/i.test(h) ? 'transcript' : /subpoena/i.test(h) && /return|served|deliver|receipt|green card/i.test(h) ? 'subpoena' : /proof of service|certificate of service|affidavit of service|return of service/i.test(h) ? 'service' : /envelope|postmark|notice of (entry|order)|court notice/i.test(h) ? 'notice' : 'filing';
  const kindName0 = it => it.draft ? 'Word file (draft)' : it.kind === 'index' ? 'Docket-index copy' : it.kind === 'support' ? 'Support docket-index (paste)' : it.kind === 'none' ? 'Email, no PDF attached' : 'Docket entry';
  const kindName = it => it.kind === 'entries' ? CATS[it.cat || 'filing'] : kindName0(it);

  // Clerk mode shows a default instance name as "Party/Matter Instance N"; other modes keep the stored name.
  const iname = x => (x && S.mode === 'clerk' && /^(Instance \d+|Demo instance)$/i.test(x.name)) ? `Party/Matter Instance ${x.i + 1}` : (x ? x.name : 'Instance 1');
  function drawTop() {
    const m = S.mode === 'prose' ? 'prose' : S.mode === 'clerk' ? 'clerk' : 'client';
    const tg = tagFor(m), iw = IDXW(), at = tg.indexOf(iw);
    $('tagline').innerHTML = at < 0 ? esc(tg) : `${esc(tg.slice(0, at))}<span id="idxw">${esc(iw)}</span>${esc(tg.slice(at + iw.length))}`;
    $('modebtn').textContent = {prose: 'Pro se mode', client: 'Client mode', clerk: 'Clerk mode'}[m] + ' ▾';
    $('modebtn').title = 'Switch between Pro se, Client and Clerk mode';
    const cur = INST.list.find(x => x.i === INST.current);
    $('instbtn').textContent = (cur ? iname(cur) : (S.mode === 'clerk' ? 'Party/Matter Instance 1' : 'Instance 1')) + ' ▾';
    $('instbtn').title = 'Switch instance, or configure instances';
    const ck = m === 'clerk';
    document.querySelectorAll('[data-go="tags"]').forEach(b => { b.hidden = ck; });
    document.querySelectorAll('#menu [data-go="phone"]').forEach(b => { b.hidden = ck; });
    if ($('topexport')) $('topexport').hidden = !ck;
    if ($('cktop')) { $('cktop').hidden = !ck; document.querySelector('.topbar').hidden = ck; const mw = document.querySelector('.menuwrap'); if (mw) (ck ? $('ckmore') : document.querySelector('.topbar')).appendChild(mw); }
    const up = document.querySelector('#menu [data-go="updates"]'); if (up) up.textContent = ck ? 'Install your requested update' : 'Check for updates';
    document.querySelectorAll('.topbar > [data-go="wizard"]').forEach(b => { b.hidden = ck; });
    document.querySelectorAll('#menu [data-go="folder"]').forEach(b => { b.hidden = ck; });
    document.querySelectorAll('#menu [data-go="check"]').forEach(b => { b.hidden = ck; });
    const hw = document.querySelector('#menu [data-go="how"]'); if (hw) hw.textContent = ck ? 'How clerk-mode works' : 'How DOCKET VIEW works';
    if ($('hearings')) $('hearings').hidden = ck;
    $('paidbtn').textContent = INST.paid ? (INST.test ? 'Paid (test unlock)' : 'Paid version') : 'Upgrade';
  }
  async function setMode(m) {
    const n = {prose: 'Pro se', client: 'Client', clerk: 'Clerk'}[m];
    S.mode = m; await save(`Switched to ${n} mode.`); drawTop(); note(`${n} mode is on.`);
  }
  // Switching to Pro se mode takes 14 clicks in all, with the warning showing from the first one.
  const pw = {left: 0, t: 0};
  function proseReset() { pw.left = 0; pw.tg = null; clearTimeout(pw.t); $('prosewarn').hidden = true; $('prosewarn').innerHTML = ''; }
  function modeMenu() {
    if (pw.left) return proseClick();
    const cur = S.mode || 'client';
    $('prosewarn').hidden = false;
    $('prosewarn').innerHTML = `<b>Switch to:</b>${[['prose', 'Pro se mode', 'You manage your own docket(s).'], ['client', 'Client mode', 'An attorney managing a client\'s docket(s).'], ['clerk', 'Clerk mode', 'A clerk\'s office: drag files in, DOCKET VIEW files them by docket, and makes signed packages for parties.']].map(([k, t, d]) => k === cur ? `<button type="button" class="cur" disabled title="The mode you're in now">✓ ${t} <span>(current)</span></button>` : `<button type="button" data-a="mode-pick" data-m="${k}" title="${esc(d)}">${t}</button>`).join('')}<button type="button" disabled title="Public Courthouse Terminal Mode: DOCKET VIEW on a clerk's office's public computers">Courthouse terminal mode ${NBY}</button><button type="button" data-a="prose-no">Cancel</button>`;
    $('prosewarn').classList.add('menu');
  }
  const INSTW = () => clerk() ? {use: 'In Clerk mode, use one per party and area of law: say "Jane Doe Family Law", "Jane Doe Civil Law", "John Doe Family Law".', eg: 'Name, like Jane Doe Family Law', lock: 'More than one party or area of law is part of the paid version.'}
    : S.mode === 'prose' ? {use: 'In Pro se mode, use one per matter of yours: say your family law dockets in one and your criminal dockets in another.', eg: 'Name, like Family law or Criminal', lock: 'More than one matter is part of the paid version.'}
    : {use: 'In Client mode, use one per client and matter: say "Smith family law", "Smith civil" and "Smith criminal" kept apart.', eg: 'Name, like Smith family law', lock: 'More than one client or matter is part of the paid version.'};
  function instMenu() {
    proseReset();
    const others = INST.list;
    $('prosewarn').hidden = false; $('prosewarn').classList.add('menu');
    $('prosewarn').innerHTML = `<b>Switch to:</b>${others.length ? others.map(x => x.i === INST.current ? `<button type="button" class="cur" disabled title="The instance you're in now">✓ <b>${esc(x.name)}</b> <span>(current)</span></button>` : INST.paid ? `<button type="button" data-a="inst-go" data-i="${x.i}"><b>${esc(x.name)}</b></button>` : `<button type="button" data-a="go-paid" title="More than one instance is part of the paid version"><b>${esc(x.name)}</b><span>🔒 ${esc(INSTW().lock)}</span></button>`).join('') : '<span class="small">No other instances yet.</span>'}<button type="button" data-a="inst-config">Configure instances</button><button type="button" data-a="prose-no">Cancel</button>`;
  }
  // Switching to Clerk mode takes 3 clicks in all, with its own warning.
  function proseClick(tg) {
    $('prosewarn').classList.remove('menu');
    if (tg) pw.tg = tg; pw.tg = pw.tg || 'prose';
    pw.left = pw.left ? pw.left - 1 : (pw.tg === 'clerk' ? 4 : 13);
    clearTimeout(pw.t); pw.t = setTimeout(proseReset, 30000);
    if (pw.left <= 0) { const m = pw.tg; proseReset(); setMode(m); return; }
    if (pw.tg === 'clerk') { $('prosewarn').hidden = false; $('prosewarn').innerHTML = `<div class="pwbig">Clerk mode is only available in court installs and demo mode</div><button type="button" class="pwgo" data-a="prose-click">CLICK AGAIN TO ENTER CLERK MODE (${pw.left})</button><button type="button" data-a="prose-no">Stay in ${{prose: 'Pro se', client: 'Client', clerk: 'Clerk'}[S.mode || 'client']} mode</button>`; return; }
    $('prosewarn').hidden = false;
    $('prosewarn').innerHTML = `<div class="pwbig">THIS IS NOT LEGAL ADVICE CONSULT AN ATTORNEY</div><button type="button" class="pwgo" data-a="prose-click">CLICK AGAIN TO ENTER PRO SE MODE (${pw.left})</button><button type="button" data-a="prose-no">Stay in ${{prose: 'Pro se', client: 'Client', clerk: 'Clerk'}[S.mode || 'client']} mode</button>`;
  }

  const AREAS_ALL = ['Family', 'Criminal', 'Civil', 'Orphans\' Court'];
  // Criminal dockets are kept on the state's own system, so Clerk mode leaves Criminal out.
  const AREAS = new Proxy([], {get: (_, k) => { const a = clerk() ? AREAS_ALL.filter(x => x !== 'Criminal') : AREAS_ALL; const v = a[k]; return typeof v === 'function' ? v.bind(a) : v; }});
  const IC = {q: '', area: '', sort: 'name', add: false, party: '', newArea: 'Family', other: '', ren: null, dirs: false, sum: null, rs: null};
  const splitName = n => { for (const a of AREAS) if (n.endsWith(` ${a} Law`)) return [n.slice(0, -(a.length + 5)), a]; const m = n.match(/^(.*) (\S[^ ]*) Law$/); return m ? [m[1], 'Other', m[2]] : [n, 'Other', '']; };
  const areaOf = n => splitName(n)[1];
  const icName = (party, area, other) => `${party.trim()} ${area === 'Other' ? (other.trim() || 'Other') : area} Law`;
  const dayOf = x => x ? fmtDate(String(x).slice(0, 10)) : '–';
  function icRows() {
    const sum = (IC.sum && IC.sum.list) || [], lastAll = IC.sum && IC.sum.last_all ? new Date(IC.sum.last_all.secs * 1000).toISOString() : null;
    let list = INST.list.map(x => ({...x, ...(sum.find(y => y.i === x.i) || {}), area: areaOf(x.name), party: splitName(x.name)[0]}));
    const q = IC.q.trim().toLowerCase();
    if (q) list = list.filter(x => x.name.toLowerCase().includes(q) || (x.dockets || []).some(d => d.toLowerCase().includes(q)));
    if (IC.area) list = list.filter(x => x.area === IC.area);
    list.sort((a, b) => IC.sort === 'export' ? String(b.last_export || '').localeCompare(String(a.last_export || '')) : a.name.localeCompare(b.name));
    const lb = x => { const own = x.last_backup || ''; return own && (!lastAll || own > lastAll) ? own : lastAll; };
    return `<table class="itab"><tr><th>Party</th><th>Area of law</th><th>Dockets in it</th><th>Last export</th><th>Last backup</th><th></th></tr>${list.map(x => `<tr class="${x.i === INST.current ? 'cur' : ''}"><td><b>${esc(x.party)}</b></td><td>${esc(x.area === 'Other' ? (splitName(x.name)[2] || 'Other') : x.area)}</td><td class="mono small">${esc((x.dockets || []).join(', ') || '–')}</td><td>${dayOf(x.last_export)}</td><td>${dayOf(lb(x))}</td>
      <td>${x.i === INST.current ? '<span class="pill g">✓ Open now</span>' : INST.paid ? `<button type="button" class="primary" data-a="inst-go" data-i="${x.i}">Open</button>` : ''} <button type="button" data-a="ic-ren" data-i="${x.i}">Rename…</button> <button type="button" data-a="ic-bk" data-i="${x.i}">Back up</button>${IC.dirs ? `<div class="mono small">${esc(x.dir)}</div>` : ''}</td></tr>
      ${IC.ren === x.i ? `<tr><td colspan="6">${icForm('ren', ...splitName(x.name))}</td></tr>` : ''}`).join('') || '<tr><td colspan="6" class="small">No instance matches.</td></tr>'}</table>`;
  }
  function icForm(kind, party, area, other) {
    const a = kind === 'new' ? IC.newArea : (IC.renArea || area), o = kind === 'new' ? IC.other : (IC.renOther != null ? IC.renOther : other || '');
    return `<div class="formgrid"><label>Party name <input id="ic-${kind}-party" value="${esc(kind === 'new' ? IC.party : (IC.renParty != null ? IC.renParty : party))}"></label></div>
      <div class="btnrow"><span class="small">Area of law:</span>${[...AREAS, 'Other'].map(x => `<button type="button" data-a="ic-area-pick" data-k="${kind}" data-v="${esc(x)}" aria-pressed="${a === x}">${esc(x === 'Other' ? 'Other…' : x)}</button>`).join('')}${a === 'Other' ? `<input id="ic-${kind}-other" placeholder="Area of law" value="${esc(o)}">` : ''}</div>
      <div class="btnrow"><button type="button" class="primary" data-a="ic-${kind}-go">${kind === 'new' ? 'Add it and switch' : 'Save the name'}</button><button type="button" data-a="ic-cancel">Cancel</button></div>
      <p class="small">${kind === 'new' ? 'DOCKET VIEW makes a new, empty instance and switches to it. Nothing in your other instances changes.' : 'Only the name shown changes; its folder and files stay as they are.'}</p>`;
  }
  async function showInstancesClerk(msg) {
    try { IC.sum = await invoke('instances_summary'); } catch (_) { IC.sum = null; }
    const counts = a => INST.list.filter(x => !a || areaOf(x.name) === a).length;
    const lastAll = IC.sum && IC.sum.last_all ? new Date(IC.sum.last_all.secs * 1000) : null, days = lastAll ? Math.floor((Date.now() - lastAll) / 864e5) : null;
    screen('Instances', `${msg || ''}<p>One instance per party and area of law. Open one to work on that party's dockets; nothing in the others changes.</p>
      <div class="btnrow"><input id="instq" placeholder="Search by party name or docket number" value="${esc(IC.q)}" style="flex:1;max-width:560px"><button type="button" class="primary" data-a="ic-new">+ New instance</button></div>
      ${IC.add ? (INST.paid ? `<div class="box"><h3>New instance</h3>${icForm('new')}</div>` : `<div class="box"><h3>New instance</h3>${PAIDV(icForm('new'))}</div><div class="box warnbox2"><p><b>Free version: 1 instance.</b> You're using it for <b>${esc((INST.list.find(x => x.i === INST.current) || {}).name || 'Instance 1')}</b>. More instances, one per party and area of law, come with the office license ($1,000 a year, renewing every Christmas).</p><div class="btnrow"><button type="button" data-a="go-paid">See the paid version</button></div></div>`) : ''}
      <div class="btnrow"><span class="small">Area of law:</span>${['', ...AREAS, 'Other'].map(a => `<button type="button" data-a="ic-af" data-v="${esc(a)}" aria-pressed="${IC.area === a}">${a ? esc(a) : 'All'} (${counts(a)})</button>`).join('')}<span class="small" style="margin-left:auto">Sort:</span><button type="button" data-a="ic-sort" data-v="name" aria-pressed="${IC.sort === 'name'}">Party A–Z</button><button type="button" data-a="ic-sort" data-v="export" aria-pressed="${IC.sort === 'export'}">Last export</button></div>
      <div id="insttab">${icRows()}</div>
      <p class="small">${plural(INST.list.length, 'instance')} · ${INST.paid ? 'paid version' : 'free version'}. <button type="button" data-a="ic-dirs">${IC.dirs ? 'Hide folders' : 'Show folders…'}</button></p>
      <div class="box"><h3>Back up and restore</h3>
        <p><b>Last backup of all instances: ${lastAll ? fmtDate(lastAll.toISOString().slice(0, 10)) : 'none yet'}</b>${days != null ? ` <span class="pill y">${plural(days, 'day')} ago</span>` : ''}</p>
        ${days == null || days > 7 ? `<p class="warn">${days == null ? 'No backup of all instances yet.' : 'It\'s been more than 7 days since all instances were backed up.'} Keep a recent backup somewhere safe.</p>` : ''}
        ${INST.paid ? '' : '<p class="warn">Backups come with the office license ($1,000 a year, renewing every Christmas).</p>'}<div class="btnrow"><button type="button" class="primary" data-a="ic-bkall" ${INST.paid ? '' : 'disabled'}>Back up all instances</button><button type="button" data-a="ic-bk" data-i="${INST.current}" ${INST.paid ? '' : 'disabled'}>Back up only the open instance</button></div>
        <p class="small">One checked .dvbackup file holding every instance's folder, dockets, files, labels and activity history, with a checksum for every file, saved in <span class="mono">${esc((IC.sum && IC.sum.backups_dir) || 'Docket View backups')}</span>. DOCKET VIEW reads it back after writing it.</p>
        <h3>Automatic backup ${NBY}</h3><p class="small">Daily or weekly, at a set time, to a folder you pick, keeping the last few backups. Not built yet.</p>
        <h3>Restore</h3><div class="btnrow"><button type="button" data-a="ic-rs-pick">Restore from a backup file…</button></div><div id="bkres">${W.bk || ''}</div>
        <p class="small">Restoring never writes over an instance you have. A restored instance with the same name as one you have comes back as a separate copy, so you can compare the two and remove the one you don't want.</p>
        <p><b>The office signing key is never in a backup.</b> It stays protected to this Windows user on this PC. To move it to another PC, use Export the key on the Export page, locked with a passphrase.</p></div>`);
    screenFor = 'instances';
    const q = $('instq'); if (q) q.addEventListener('input', () => { IC.q = q.value; $('insttab').innerHTML = icRows(); });
  }
  async function icClick(a, t) {
    const keepNew = () => { if ($('ic-new-party')) IC.party = $('ic-new-party').value; if ($('ic-new-other')) IC.other = $('ic-new-other').value; if ($('ic-ren-party')) IC.renParty = $('ic-ren-party').value; if ($('ic-ren-other')) IC.renOther = $('ic-ren-other').value; };
    keepNew();
    if (a === 'ic-new') { IC.add = !IC.add; IC.ren = null; }
    else if (a === 'ic-af') IC.area = t.dataset.v;
    else if (a === 'ic-sort') IC.sort = t.dataset.v;
    else if (a === 'ic-dirs') IC.dirs = !IC.dirs;
    else if (a === 'ic-cancel') { IC.add = false; IC.ren = null; IC.renParty = IC.renOther = IC.renArea = null; }
    else if (a === 'ic-ren') { IC.ren = +t.dataset.i; IC.add = false; IC.renParty = IC.renOther = IC.renArea = null; }
    else if (a === 'ic-area-pick') { if (t.dataset.k === 'new') IC.newArea = t.dataset.v; else IC.renArea = t.dataset.v; }
    else if (a === 'ic-new-go') {
      if (!IC.party.trim()) { note('Type the party name.'); return; }
      const n = icName(IC.party, IC.newArea, IC.other);
      if (INST.list.some(x => x.name.toLowerCase() === n.toLowerCase())) { note(`There's already an instance named ${n}.`); return; }
      await save(`Added the instance "${n}" and switched to it.`); await invoke('instance_add', {name: n}); location.reload(); return;
    }
    else if (a === 'ic-ren-go') {
      const cur = INST.list.find(x => x.i === IC.ren), [p0, a0, o0] = splitName(cur.name);
      const party = IC.renParty != null ? IC.renParty : p0, area = IC.renArea || a0, other = IC.renOther != null ? IC.renOther : o0;
      if (!party.trim()) { note('Type the party name.'); return; }
      const n = icName(party, area, other);
      try { await invoke('instance_rename', {i: IC.ren, name: n}); await save(`Renamed the instance "${cur.name}" to "${n}". Its folder didn't change.`); IC.ren = null; IC.renParty = IC.renOther = IC.renArea = null; INST = await invoke('instances_info'); drawTop(); note(`Renamed to "${n}".`); }
      catch (e) { note(String(e), 8000); }
    }
    else if (a === 'ic-bk' || a === 'ic-bkall') {
      t.disabled = true; $('bkres').innerHTML = '<div class="box">Backing up and checking the backup…</div>';
      try {
        if (a === 'ic-bkall') { const r = await invoke('backup_all', {stamp: stampNow()}); S.last_backup = now(); await save(`Backed up all ${plural(r.instances, 'instance')} (${plural(r.files, 'file')}) to ${r.path}, checked.`); W.bk = `<div class="box ok"><p>Done: ${plural(r.instances, 'instance')}, ${plural(r.files, 'file')}, ${fmtBytes(r.bytes)}, checked after writing.</p><p class="mono small">${esc(r.path)}</p></div>`; }
        else { const i = +t.dataset.i, x = INST.list.find(y => y.i === i); const r = await invoke('instance_backup', {name: x.name, stamp: stampNow(), i}); if (i === INST.current) S.last_backup = now(); await save(`Backed up the instance ${x.name} to ${r.path}, checked.`); W.bk = `<div class="box ok"><p>Done: ${esc(x.name)}, ${plural(r.files, 'file')}, ${fmtBytes(r.bytes)}, checked after writing.</p><p class="mono small">${esc(r.path)}</p></div>`; }
      } catch (e) { W.bk = `<div class="box bad">${esc(String(e))}</div>`; }
    }
    else if (a === 'ic-rs-pick') {
      const r = await T.dialog.open({multiple: false, directory: false, filters: [{name: 'DOCKET VIEW backup', extensions: ['dvbackup']}]});
      const path = r && (typeof r === 'string' ? r : r.path); if (!path) return;
      try {
        const b = await invoke('office_backup_read', {path});
        if (!b.office) { IC.rs = null; await wizClick('w-restore-pick-path', {dataset: {p: path}}); return; }
        const taken = n => INST.list.some(x => x.name.toLowerCase() === n.toLowerCase());
        IC.rs = {path, b, pick: new Set(b.instances.map(x => x.k))};
        const day = fmtDate(now().slice(0, 10));
        IC.rs.names = Object.fromEntries(b.instances.map(x => [x.k, taken(x.name) ? `${x.name} (restored ${day})` : x.name]));
      } catch (e) { W.bk = `<div class="box bad">${esc(String(e))}</div>`; }
    }
    else if (a === 'ic-rs-tog') { const k = +t.dataset.k; IC.rs.pick.has(k) ? IC.rs.pick.delete(k) : IC.rs.pick.add(k); }
    else if (a === 'ic-rs-all') { IC.rs.pick = t.dataset.v === 'all' ? new Set(IC.rs.b.instances.map(x => x.k)) : new Set(); }
    else if (a === 'ic-rs-go') {
      const picks = [...IC.rs.pick].map(k => ({k, name: IC.rs.names[k]})); if (!picks.length) { note('Tick at least one instance.'); return; }
      t.disabled = true;
      try { const r = await invoke('office_restore', {path: IC.rs.path, picks}); await save(`Restored ${plural(r.restored.length, 'instance')} from ${IC.rs.path}: ${r.restored.map(x => x.name).join(', ')}.`); IC.rs = null; W.bk = ''; location.reload(); return; }
      catch (e) { W.bk = `<div class="box bad">${esc(String(e))}</div>`; }
    }
    if (IC.rs && a.startsWith('ic-rs')) {
      const b = IC.rs.b;
      W.bk = `<div class="box"><h3>Before anything happens</h3><p><b>${esc(IC.rs.path.split(/[\\/]/).pop())}</b> · ${plural(b.instances.length, 'instance')} · ${b.ok ? '<span class="ok">all checksums check out</span>' : '<span class="bad">some files don\'t match their checksums, so it can\'t be restored</span>'}</p>
        <div class="btnrow"><button type="button" data-a="ic-rs-all" data-v="all">All instances</button><button type="button" data-a="ic-rs-all" data-v="none">Pick instances</button></div>
        <table><tr><th></th><th>Instance in the backup</th><th>What happens</th></tr>${b.instances.map(x => `<tr><td><button type="button" data-a="ic-rs-tog" data-k="${x.k}" aria-pressed="${IC.rs.pick.has(x.k)}">${IC.rs.pick.has(x.k) ? '☑' : '☐'}</button></td><td>${esc(x.name)}</td><td>${!IC.rs.pick.has(x.k) ? 'Left out.' : IC.rs.names[x.k] !== x.name ? `Restored as a new instance, <b>${esc(IC.rs.names[x.k])}</b>, because one with this name exists. The current one isn't touched.` : `Restored as <b>${esc(x.name)}</b>: no instance with this name now.`}</td></tr>`).join('')}</table>
        <div class="btnrow"><button type="button" class="primary" data-a="ic-rs-go" ${b.ok && IC.rs.pick.size ? '' : 'disabled'}>Restore ${plural(IC.rs.pick.size, 'instance')}</button><button type="button" data-a="ic-rs-x">Cancel</button></div></div>`;
    }
    if (a === 'ic-rs-x') { IC.rs = null; W.bk = ''; }
    await showInstancesClerk();
  }
  async function showInstances(msg) {
    INST = await invoke('instances_info'); drawTop();
    if (clerk()) return showInstancesClerk(msg);
    screen('DOCKET VIEW instances', `${msg || ''}<div class="box"><p>Each instance is a separate, fresh DOCKET VIEW with its own folder, dockets, tags, mode and history. ${esc(INSTW().use)}</p>
      <table><tr><th>Instance</th><th>Folder</th><th></th></tr>${INST.list.map(x => `<tr><td><b>${esc(x.name)}</b>${x.i === INST.current ? ' <span class="ok">(open now)</span>' : ''}</td><td class="mono small">${esc(x.dir)}</td><td>${x.i === INST.current ? '' : `<button type="button" data-a="inst-go" data-i="${x.i}" ${INST.paid || x.i === 0 ? '' : 'disabled'}>Switch to it</button> `}<button type="button" data-a="inst-ren" data-i="${x.i}">Rename…</button></td></tr>
        ${W.ren === x.i ? `<tr><td colspan="3"><div class="btnrow"><input id="renname" value="${esc(x.name)}" style="flex:1"><button type="button" class="primary" data-a="inst-ren-go" data-i="${x.i}">Save the name</button><button type="button" data-a="inst-ren-x">Cancel</button></div><div class="small">Only the name shown changes. The instance's folder and files stay exactly where they are.</div></td></tr>` : ''}`).join('')}</table>
      <p class="small">Removing an instance isn't built yet.${NBY}</p></div>
      <div class="box"><h3>Back up and restore</h3>${INST.paid || clerk() ? `<p><b>Back up this instance</b> puts everything in its folder (docket-index copies, filings, saved emails and packages, labels, tags and the activity history) into one .dvbackup file, with a checksum for every file, and checks the backup after writing it. It's saved in a <span class="mono">Docket View backups</span> folder next to your instance folders. Copy it to a USB stick or another drive to keep it safe. Nothing in the instance changes.</p>
        <div class="btnrow"><button type="button" class="primary" data-a="w-backup">Back up this instance</button><button type="button" data-a="w-restore-pick">Restore from a backup…</button></div>
        <p class="small">Restoring checks every file first, then unpacks the backup into a new instance and switches to it. It never writes over an instance you have. Backing up on a schedule, and to another drive by itself, isn't built yet.${NBY}</p><div id="bkres">${W.bk || ''}</div>` : PAIDV(`<p><b>Back up this instance</b> puts everything in its folder into one .dvbackup file, with a checksum for every file, and checks the backup after writing it.</p><div class="btnrow"><button type="button" class="primary">Back up this instance</button><button type="button">Restore from a backup…</button></div>`) + '<div class="btnrow"><button type="button" data-a="go-paid">See the paid version</button></div>'}</div>
      <div class="box"><h3>New instance</h3>${INST.paid ? `<p>DOCKET VIEW adds a new, empty instance and switches to it. Its folder is made next to the first one, the first time you add a file. Nothing in your other instances changes.</p><div class="btnrow"><input id="instname" placeholder="${esc(INSTW().eg)}" style="flex:1"><button type="button" class="primary" data-a="inst-add">Add it and switch</button></div>` : PAIDV(`<p>DOCKET VIEW adds a new, empty instance and switches to it. Nothing in your other instances changes.</p><div class="btnrow"><input placeholder="${esc(INSTW().eg)}" style="flex:1"><button type="button" class="primary">Add it and switch</button></div>`) + `<p class="small">${esc(INSTW().lock)}</p><div class="btnrow"><button type="button" data-a="go-paid">See the paid version</button></div>`}</div>`);
    screenFor = 'instances';
  }
  // ---------- N/N (Naughty/Nice) list: Pennsylvania's 67 county venues. Every county starts as Not checked yet,
  // and moves to Naughty or Nice only when you set it. Kept per install, not per instance.
  const COUNTIES = 'Adams Allegheny Armstrong Beaver Bedford Berks Blair Bradford Bucks Butler Cambria Cameron Carbon Centre Chester Clarion Clearfield Clinton Columbia Crawford Cumberland Dauphin Delaware Elk Erie Fayette Forest Franklin Fulton Greene Huntingdon Indiana Jefferson Juniata Lackawanna Lancaster Lawrence Lebanon Lehigh Luzerne Lycoming McKean Mercer Mifflin Monroe Montgomery Montour Northampton Northumberland Perry Philadelphia Pike Potter Schuylkill Snyder Somerset Sullivan Susquehanna Tioga Union Venango Warren Washington Wayne Westmoreland Wyoming York'.split(' ');
  const FILES_HOW = [['', 'Not checked yet'], ['online', 'Online'], ['emailed', 'Emailed on request'], ['paper', 'Paper copies only'], ['none', 'Not available'], ['other', 'Other (see notes)']];
  // N/N: how many of the 67 counties are in line. Maintained by DOCKET VIEW (nn-data.js), read only here.
  // Not checked yet is never counted as not in line; it shows grey on the bar.
  const NNT = () => (window.DV_NN && DV_NN.types) || ['Divorce', 'Custody', 'Abuse (PFA)', 'Support', 'Orphans\' Court'];
  const nnR = (c, ty) => ((((window.DV_NN || {}).counties || {})[c] || {})[ty]) || {};
  const AVAIL = {'': 'Not checked yet', none: 'Not available in any way shape or form', intranet_digital: 'Available on intranet (digital)', intranet_paper: 'Available on intranet (paper)', intranet: 'Available on intranet (unknown whether paper and/or digital)', internet: 'Available on internet'};
  const FORM = {'': 'Not checked yet', digital: 'Digital', paper: 'Paper', both: 'Paper or digital'};
  const ui2 = {pubType: 'Custody', pubShow: '', partyType: 'Custody', partyShow: '', cpShow: '', open: {pub: false, party: false, cp: false}};
  // public: per type in / out / ''; for all types a county is in line only when every type is in line, not in line when any type isn't
  const pubOf = (c, ty) => { if (ty) return nnR(c, ty).pub || ''; const v = NNT().map(t => nnR(c, t).pub || ''); return v.includes('out') ? 'out' : v.every(x => x === 'in') ? 'in' : ''; };
  // party: gives only when both docket-indexes and docket-files are given; digital when both can be had digitally
  const partyOne = (c, ty) => { const p = nnR(c, ty).party || {}, a = FORM[p.index] ? p.index || '' : '', b = FORM[p.files] ? p.files || '' : ''; if (!a || !b) return ''; return [a, b].every(x => x === 'digital' || x === 'both') ? 'digital' : 'paper'; };
  const partyOf = (c, ty) => { if (ty) return partyOne(c, ty); const v = NNT().map(t => partyOne(c, t)); return v.includes('') ? '' : v.every(x => x === 'digital') ? 'digital' : 'paper'; };
  const nnBar = parts => `<div class="nnbar">${parts.map(([n, cls]) => n ? `<i class="${cls}" style="width:${(n / 67 * 100).toFixed(1)}%"></i>` : '').join('')}</div>`;
  function nnCards(kind) {
    return `<div class="nncards">${['', ...NNT()].map(ty => { const v = COUNTIES.map(c => kind === 'pub' ? pubOf(c, ty) : partyOf(c, ty));
      if (kind === 'pub') { const a = 33, b = 34, n = 0; // demo: made-up totals only, no county is given a verdict
        return `<div class="nncard${ty === (kind === 'pub' ? ui2.pubType : ui2.partyType) ? ' all' : ''}"><b>${a}/67</b><span>${ty ? esc(ty) : 'All types'}, sharing as they must</span>${nnBar([[a, 'g'], [b, 'r'], [n, 'n']])}<small>${a} sharing as they must · ${b} not sharing</small></div>`; }
      { const p = 67; // demo: all 67 counties give paper copies, on the DOCKET VIEW maker's word
        return `<div class="nncard${ty === ui2.partyType ? ' all' : ''}"><b>${p}/67</b><span>${ty ? esc(ty) : 'All types'}, give paper copies</span>${nnBar([[p, 'y']])}<small>${p} give paper copies · source: the DOCKET VIEW maker's own word</small></div>`; }
      const d = v.filter(x => x === 'digital').length, p = v.filter(x => x === 'paper').length, n = 67 - d - p;
      return `<div class="nncard${ty === (kind === 'pub' ? ui2.pubType : ui2.partyType) ? ' all' : ''}"><b>${d + p}/67</b><span>${ty ? esc(ty) : 'All types'}, give a party both</span>${nnBar([[d, 'b'], [p, 'y'], [n, 'n']])}<small>${d} digital · ${p} paper only · ${n} not checked yet</small></div>`; }).join('')}</div>`;
  }
  const typeRow = (k, cur) => `<div class="btnrow"><span class="small">Docket type:</span>${['', ...NNT()].map(t => `<button type="button" data-a="nn2-type" data-k="${k}" data-t="${esc(t)}" aria-pressed="${cur === t}">${t ? esc(t) : 'All types'}</button>`).join('')}</div>`;
  const pill = (cls, t) => `<span class="pill ${cls}">${esc(t)}</span>`;
  const PUBPILL = {in: ['g', 'In line'], out: ['r', 'Not in line'], '': ['n', 'Not checked yet']};
  const PARTYPILL = {digital: ['b', 'Digital'], paper: ['y', 'Paper'], both: ['p', 'Paper or digital'], '': ['n', 'Not checked yet']};
  const ppill = k => pill(...(PARTYPILL[k] || PARTYPILL['']));
  const IDPILL = {yes: ['y', 'ID required'], no: ['g', 'No ID needed'], '': ['n', 'Not checked yet']};
  const idpill = k => pill(...(IDPILL[k] || IDPILL['']));
  function nnPublic() {
    const ty = ui2.pubType, show = ui2.pubShow, list = COUNTIES.filter(c => !show || pubOf(c, ty) === show);
    const cnt = k => COUNTIES.filter(c => pubOf(c, ty) === k).length;
    return `${nnCards('pub')}<div class="nncards nnmustnot"><div class="nncard bad"><b>1/67</b><span>Custody, sharing as they must not</span>${nnBar([[1, 'r'], [66, 'n']])}<small>Mercer · source: the DOCKET VIEW maker's own word [based upon info(con)mation &amp; be(clerk)lief]</small></div></div><p class="warn">Demo: 34 not sharing and 33 sharing are approximated sample totals, real finding  rough estimates, this section not yet populated with real data.</p><p class="small">The count shows counties in line, out of all 67. A county not checked yet is never counted as not in line: it stays grey on the bar until it's checked.</p>
      ${typeRow('pub', ty)}<div class="btnrow"><span class="small">Show:</span>${[['', 'Every county'], ['in', `In line (${cnt('in')})`], ['out', `Not in line (${cnt('out')})`], ['', `Not checked yet (${cnt('')})`, 'nc']].map(([k, t, x]) => `<button type="button" data-a="nn2-show" data-k="pub" data-s="${x || k}" aria-pressed="${(x || k) === (show || '')}">${t}</button>`).join('')}</div>
      <table><tr><th>County</th><th>Status</th><th>Availability</th><th>Access</th><th>Checked</th><th>Source</th></tr>${list.map(c => { const r = ty ? nnR(c, ty) : {}, st = pubOf(c, ty);
        return `<tr><td><button type="button" class="linkbtn" data-a="nn2-county" data-c="${esc(c)}">${esc(c)}</button></td><td>${pill(...PUBPILL[st])}</td><td class="small">${ty ? esc(AVAIL[r.avail || '']) : '–'}</td><td class="small">${esc(r.access || '–')}</td><td>${r.checked ? fmtDate(r.checked) : '–'}</td><td class="small">${esc(r.source || '–')}</td></tr>`; }).join('')}</table>`;
  }
  function nnParty() {
    const ty = ui2.partyType, show = ui2.partyShow, list = COUNTIES.filter(c => !show || (show === 'nc' ? partyOf(c, ty) === '' : partyOf(c, ty) === show));
    const cnt = k => COUNTIES.filter(c => partyOf(c, ty) === k).length;
    return `${nnCards('party')}<p class="warn">Demo: 67/67 give paper copies comes from the DOCKET VIEW maker's own word, not a county-by-county check.</p><p class="small">The count shows counties that give a party both their docket-indexes and their docket-files, out of all 67. The bar splits it into digital, paper only, and not checked yet. Proof of identity says whether a party has to prove who they are to get their public files.</p>
      ${typeRow('party', ty)}<div class="btnrow"><span class="small">Show:</span>${[['', 'Every county'], ['digital', `Digital (${cnt('digital')})`], ['paper', `Paper only (${cnt('paper')})`], ['nc', `Not checked yet (${cnt('')})`]].map(([k, t]) => `<button type="button" data-a="nn2-show" data-k="party" data-s="${k}" aria-pressed="${k === (show || '')}">${t}</button>`).join('')}</div>
      <table><tr><th>County</th><th>Docket-indexes to a party</th><th>Docket-files to a party</th><th>Proof of identity</th><th>Checked</th><th>Source</th></tr>${list.map(c => { const r = ty ? nnR(c, ty) : {}, p = r.party || {};
        return `<tr><td><button type="button" class="linkbtn" data-a="nn2-county" data-c="${esc(c)}">${esc(c)}</button></td><td>${ty ? ppill(p.index || '') : '–'}</td><td>${ty ? ppill(p.files || '') : '–'}</td><td>${ty ? idpill(p.id || '') : '–'}</td><td>${r.checked ? fmtDate(r.checked) : '–'}</td><td class="small">${esc(r.source || '–')}</td></tr>`; }).join('')}</table>`;
  }
  // Section 3: DOCKET VIEW compatibility, per county (maintained by DOCKET VIEW, all start not checked).
  const cpR = c => (((window.DV_NN || {}).compat || {})[c]) || {};
  const YNPILL = {yes: ['g', 'Yes'], no: ['r', 'No'], '': ['n', 'Not checked yet']};
  const ynpill = k => pill(...(YNPILL[k] || YNPILL['']));
  const keyCell = r => r.key ? `<span class="mono small">${esc(r.key)}</span>` : ynpill(r.key_published || '');
  function nnCompat() {
    const show = ui2.cpShow || '', list = COUNTIES.filter(c => !show || (show === 'nc' ? !cpR(c).pkg : cpR(c).pkg === show));
    const y = COUNTIES.filter(c => cpR(c).pkg === 'yes').length, n = COUNTIES.filter(c => cpR(c).pkg === 'no').length;
    return `<div class="nncards"><div class="nncard all"><b>${y}/67</b><span>send DOCKET VIEW packages</span>${nnBar([[y, 'g'], [n, 'r'], [67 - y - n, 'n']])}<small>${y} yes · ${n} no · ${67 - y - n} not checked yet</small></div></div>
      <p class="small">Which county offices work with DOCKET VIEW: whether they send signed .dvpkg packages, whether they've published their key's fingerprint so parties can match it, and whether they run Clerk mode or Courthouse terminal mode.</p>
      <div class="btnrow"><span class="small">Show:</span>${[['', 'Every county'], ['yes', `Send packages (${y})`], ['no', `Don't (${n})`], ['nc', `Not checked yet (${67 - y - n})`]].map(([k, t]) => `<button type="button" data-a="nn2-show" data-k="cp" data-s="${k}" aria-pressed="${k === show}">${t}</button>`).join('')}</div>
      <table><tr><th>County</th><th>Sends signed packages</th><th>Key fingerprint published</th><th>Runs Clerk mode</th><th>Runs Courthouse terminal mode</th><th>Checked</th><th>Source</th></tr>${list.map(c => { const r = cpR(c);
        return `<tr><td><button type="button" class="linkbtn" data-a="nn2-county" data-c="${esc(c)}">${esc(c)}</button></td><td>${ynpill(r.pkg || '')}</td><td>${keyCell(r)}</td><td>${ynpill(r.clerk || '')}</td><td>${ynpill(r.terminal || '')}</td><td>${r.checked ? fmtDate(r.checked) : '–'}</td><td class="small">${esc(r.source || '–')}</td></tr>`; }).join('')}</table>`;
  }
  function showNN(msg) {
    const D = window.DV_NN || {}, pubIn = COUNTIES.filter(c => pubOf(c, '') === 'in').length, partyIn = COUNTIES.filter(c => ['digital', 'paper'].includes(partyOf(c, ''))).length;
    screen('N/N list: Pennsylvania\'s 67 county venues', `${msg || ''}<p>Maintained by DOCKET VIEW. <span class="small">Last updated ${D.updated ? fmtDate(D.updated) : '–'}</span></p>
      <details class="nnsec" data-k="pub"${ui2.open.pub ? ' open' : ''}><summary><b>1. Public access</b><span class="small">Can anyone get public docket files? Can anyone get non-public / confidential docket files?</span></summary><div class="nnbody">${nnPublic()}</div></details>
      <details class="nnsec" data-k="party"${ui2.open.party ? ' open' : ''}><summary><b>2. Party access</b><span class="small">What format can a party get their docket files in? Does a party have to prove their identity to get their public files?</span></summary><div class="nnbody">${nnParty()}</div></details>`);
    const cy = COUNTIES.filter(c => cpR(c).pkg === 'yes').length;
    document.querySelector('details.nnsec[data-k="party"]').insertAdjacentHTML('afterend', `<details class="nnsec" data-k="cp"${ui2.open.cp ? ' open' : ''}><summary><b>3. DOCKET VIEW compatibility</b><span class="small">Can a party get signed DOCKET VIEW copies on request? Does the office have DOCKET VIEW on its public terminals?</span></summary><div class="nnbody">${nnCompat()}</div></details>`);
    screenFor = 'nn';
    document.querySelectorAll('details.nnsec').forEach(d => d.addEventListener('toggle', () => { ui2.open[d.dataset.k] = d.open; }));
  }
  function showNNCounty(c) {
    const D = window.DV_NN || {}, acc = (D.access || {})[c] || {}, checks = (D.checks || {})[c] || [];
    const st = NNT().map(t => pubOf(c, t)), a = st.filter(x => x === 'in').length, b = st.filter(x => x === 'out').length;
    screen(`N/N list › ${esc(c)} County`, `<div class="nncards"><div class="nncard"><b>${a}/${NNT().length}</b><span>docket types in line</span><div class="nnbar">${[[a, 'g'], [b, 'r'], [NNT().length - a - b, 'n']].map(([n, k]) => n ? `<i class="${k}" style="width:${(n / NNT().length * 100).toFixed(1)}%"></i>` : '').join('')}</div><small>${a} in line · ${b} not in line · ${NNT().length - a - b} not checked yet</small></div></div>
      <div class="box"><h3>By docket type</h3><table><tr><th>Type</th><th>Public access</th><th>Availability</th><th>Docket-indexes to a party</th><th>Docket-files to a party</th><th>Proof of identity</th><th>Fees</th><th>Checked</th></tr>${NNT().map(t => { const r = nnR(c, t), p = r.party || {}; return `<tr><td><b>${esc(t)}</b></td><td>${pill(...PUBPILL[r.pub || ''])}</td><td class="small">${esc(AVAIL[r.avail || ''])}</td><td>${ppill(p.index || '')}</td><td>${ppill(p.files || '')}</td><td>${idpill(p.id || '')}</td><td class="small">${esc(r.fees || '–')}</td><td>${r.checked ? fmtDate(r.checked) : '–'}</td></tr>`; }).join('')}</table></div>
      <div class="box"><h3>Access</h3><p><b>Online system:</b> ${esc(acc.system || '–')} · <b>Where:</b> ${esc(acc.where || '–')}</p><p><b>How to ask for files:</b> ${esc(acc.how || '–')}</p></div>
      <div class="box"><h3>Sources and checks</h3>${checks.length ? `<table><tr><th>Date checked</th><th>What was checked</th><th>Source</th></tr>${checks.map(x => `<tr><td>${fmtDate(x.date)}</td><td>${esc(x.what)}</td><td class="small">${esc(x.source)}</td></tr>`).join('')}</table>` : '<p class="small">Not checked yet.</p>'}</div>
      <div class="box"><h3>DOCKET VIEW compatibility</h3>${(() => { const r = cpR(c); return `<table><tr><th>Sends signed packages</th><th>Key fingerprint published</th><th>Runs Clerk mode</th><th>Runs Courthouse terminal mode</th><th>Checked</th><th>Source</th></tr><tr><td>${ynpill(r.pkg || '')}</td><td>${keyCell(r)}</td><td>${ynpill(r.clerk || '')}</td><td>${ynpill(r.terminal || '')}</td><td>${r.checked ? fmtDate(r.checked) : '–'}</td><td class="small">${esc(r.source || '–')}</td></tr></table>`; })()}</div>
      ${(D.notes || {})[c] ? `<div class="box"><h3>Notes</h3><p>${esc(D.notes[c])}</p></div>` : ''}
      <div class="btnrow"><button type="button" data-go="nn">Back to the N/N list</button></div>`);
    screenFor = 'nn';
  }
  async function showPaid(msg) {
    INST = await invoke('instances_info'); drawTop();
    const ck = clerk(), mname = {prose: 'Pro se mode', client: 'Client mode', clerk: 'Clerk mode'}[S.mode === 'prose' ? 'prose' : ck ? 'clerk' : 'client'];
    const until = () => { const d = new Date(), y = d.getMonth() === 11 && d.getDate() > 1 ? d.getFullYear() + 1 : d.getFullYear(); return 'December 25, ' + y; };
    screen(ck ? 'DOCKET VIEW office license' : 'DOCKET VIEW paid version', `${msg || ''}<div class="box"><h3>What the ${ck ? 'office license' : 'paid version'} adds in ${mname}</h3>${ck ? `<ul>
      <li><b>More than one instance:</b> one per party and area of law, like "Jane Doe Family Law" and "John Doe Civil Law", switched from the Instance button in the ☰ menu.</li>
      <li><b>Backups:</b> backing up and restoring instances, to a folder you pick, best kept on a different server.</li></ul>
      <p>One license covers all offices in the courthouse &amp; any extensions of such, on any number of computers. Party-Shares, Court-Shares and Public-Shares are included at no extra cost. Without a license: no multiple Instance-Profiles and no backups.</p>` : `<ul>
      <li><b>More than one instance:</b> separate, fresh DOCKET VIEW setups, one per matter or per client, switched from the Instance button in the ☰ menu.</li>
      <li><b>Back up and restore an instance:</b> one checked backup file of everything in an instance, and restoring it as a new instance, on this PC or another.</li>
      <li><b>Export</b> (in the ☰ menu): an .html file (${esc(EXPORT_TAG)}), with site-ready pages for GitHub as an option, or an .md file (plain text with images).</li></ul>`}</div>
      <div class="box"><h3>Buying</h3><p>${ck ? 'Get the office license: $1,000 a year, renewing every Christmas. Buy after December 1 and it covers you through next Christmas too.' : `Get the paid version: ${S.mode === 'prose' ? '$10' : '$100'} a year, renewing every Christmas. Buy after December 1 and it covers you through next Christmas too.`}</p>
        <div class="btnrow"><button type="button" class="primary" disabled>${ck ? 'Buy the office license' : 'Buy the paid version'}</button>${NBY}</div></div>
      <div class="box"><h3>License key</h3>${INST.paid ? `${INST.test ? '<p class="warn">Test unlock is on. It lets you try the paid features now, and it will be removed before release.</p>' : `<p class="ok">${ck ? 'Office license' : 'Paid version'} active, through ${until()}.</p>`}<div class="btnrow">${ck ? '' : '<button type="button" class="primary" data-a="convert">Open Export…</button>'}<button type="button" data-a="go-inst">Instances…</button>${INST.test ? '<button type="button" data-a="test-off">Turn off test unlock</button>' : ''}</div>`
        : `<p>Already bought it? Enter the license key you received from DOCKET VIEW.</p><div class="btnrow"><input id="lkey" placeholder="License key" style="flex:1"><button type="button" data-a="lkey">Unlock</button></div><p class="small">Checking a real license key isn't built yet.${NBY}</p>`}</div>`);
    screenFor = 'paid';
  }

  // ---------- Export (paid): pick dockets and what to include once, then the output
  const EX = {dockets: null, text: true, pics: true, per: 'instance', orig: true, conf: false};
  // Demo only: a paid feature is shown, clearly marked, with its buttons turned off.
  const PAIDV = h => `<div class="paidonly"><span class="paidtag">PAID VERSION ONLY</span>${h.replace(/<button (?![^>]*data-a="go-paid")/g, '<button disabled title="Paid version only" ').replace(/<input /g, '<input disabled ')}</div>`;
  const exOpen = {html: false, md: false, pdf: false};
  function exportHTML() {
    const intro = '<p><b>Export features are part of the paid version</b></p>';
    const who = S.mode === 'prose' ? 'your' : 'your client\'s';
    const H = `${INST.paid ? '' : intro}<p>Pick ${who} dockets and what to include, then open one of the three below. Everything is saved in DOCKET VIEW's folder and nothing else changes.</p>${exOpts()}
      <details class="nnsec" data-ex="html"${exOpen.html ? ' open' : ''}><summary><b>Export to .html file</b><span class="small">${esc(EXPORT_TAG)}</span></summary><div class="nnbody">
        <p>Text read off a scan is marked in a yellow box. Each file shows where it came from and its fingerprint (SHA-256), with a link to its original PDF when the originals go with it.</p>
        <div class="btnrow"><button type="button" class="primary" data-a="ex-html">Make the .html file</button><button type="button" data-a="ex-site">Make site-ready pages for GitHub</button></div>
        <p class="small">Site-ready pages are a folder with an index page and one page per docket. Lines that differ between copies of the court's index stand out loudly.</p></div></details>
      <details class="nnsec" data-ex="md"${exOpen.md ? ' open' : ''}><summary><b>Export to .md file (plain text with images)</b><span class="small">A Markdown file: plain text that opens in Notepad, with each page's picture saved beside it and shown in place on GitHub.</span></summary><div class="nnbody">
        <p>Every docket line and each file's text, with source and fingerprint lines. Each page picture is its own image file in an <span class="mono">images</span> folder, linked where it belongs. Text read off a scan is marked as such.</p>
        <p class="small">Saving each stamp as its own picture, with the stamp's text in the picture's description, isn't built yet; each page is saved as one picture for now.${NBY}</p>
        <div class="btnrow"><button type="button" class="primary" data-a="ex-md">Make the .md file</button></div></div></details>
      <details class="nnsec" data-ex="pdf"${exOpen.pdf ? ' open' : ''}><summary><b>Export to a single .pdf file</b> ${NBY}<span class="small">One PDF holding every selected docket's index and files in order.</span></summary><div class="nnbody">
        <p>Making one PDF of all the selected dockets isn't built yet.${NBY}</p></div></details>
      <div id="convprog"></div>`;
    return INST.paid ? H : PAIDV(H) + '<div class="btnrow"><button type="button" data-a="go-paid">See the paid version</button></div>';
  }
  function exOpts() {
    const ds = Object.keys(S.dockets).sort(); if (!EX.dockets) EX.dockets = new Set(ds);
    return `<div class="btnrow">${ds.map(d => `<label><input type="checkbox" data-exd="${esc(d)}" ${EX.dockets.has(d) ? 'checked' : ''}> ${esc(d)}</label>`).join('')}</div>
      <div class="btnrow"><label><input type="checkbox" id="ex-text" ${EX.text ? 'checked' : ''}> Each file's text</label><label><input type="checkbox" id="ex-pics" ${EX.pics ? 'checked' : ''}> A picture of each page (stamps, photos, handwriting)</label><label><input type="checkbox" id="ex-orig" ${EX.orig ? 'checked' : ''}> Copies of the original PDFs beside the pages, linked from each file</label></div>
      <div class="btnrow"><label><input type="radio" name="ex-per" value="instance" ${EX.per === 'instance' ? 'checked' : ''}> One file for this instance</label><label><input type="radio" name="ex-per" value="docket" ${EX.per === 'docket' ? 'checked' : ''}> One file per docket</label></div>
      ${clerk() ? '' : `<div class="btnrow"><label><input type="checkbox" id="ex-conf" ${EX.conf ? 'checked' : ''}> Include files from Confidential information form, Sealed files and Confidential document form</label></div><p class="small">Those files are left out unless you tick this, because they're confidential.</p>`}`;
  }
  // In Clerk mode the .html and .md exports hold only what's ticked as public.
  const pubOk = f => (EX.conf || !CONF_CATS.includes(catOf(f))) && (!EX.pubOnly || (S.public || []).includes(`entries|${f.docket}|${f.name}`));
  const pubLines = d => !EX.pubOnly || S.index_files.some(f => f.docket === d && (S.public || []).includes(`index|${d}|${f.name}`));
  function exPick() { EX.text = !!($('ex-text') && $('ex-text').checked); EX.pics = !!($('ex-pics') && $('ex-pics').checked); EX.orig = !!($('ex-orig') && $('ex-orig').checked); EX.conf = !!($('ex-conf') && $('ex-conf').checked); const per = document.querySelector('input[name="ex-per"]:checked'); if (per) EX.per = per.value; return [...EX.dockets].filter(d => S.dockets[d]).sort(); }
  // ---------- Convert all to plain text (paid)
  async function showExport(msg) {
    INST = await invoke('instances_info'); drawTop();
    if (clerk()) return showClerkExport(msg);
    EX.pubOnly = false;
    screen('Export', `${msg || ''}<div class="box">${exportHTML()}</div>`);
    screenFor = 'export';
    document.querySelectorAll('details[data-ex]').forEach(d => d.addEventListener('toggle', () => { exOpen[d.dataset.ex] = d.open; }));
  }
  // Clerk mode: party copies (everything on that party's docket) and public copies (only files ticked public). Free.
  // DOCKET VIEW's rules list for suggesting public or confidential. A small starting set; the full list isn't built yet.
  const PUB_RULES = {current_to: '2026-12-20', rules: [
    'Support (Domestic Relations) dockets and their files are treated as confidential.',
    'A Confidential Information Form or a Confidential Document Form is confidential.',
    'A docket line or order with sealed or impounded wording marks what it names as confidential, and every file on that docket as one to check.',
    'Files in the Confidential information form, Sealed files and Confidential document form sections are always confidential and never go in a public copy.']};
  const sealRe = /\b(seal(ed|ing)?|impound(ed|ing)?)\b/i;
  function pubSuggest(k, f) {
    const D = S.dockets[f.docket] || {}, l = (D.lines || []).find(x => x.id === f.line_id), txt = `${f.name} ${l ? l.text : ''}`;
    if (k === 'entries' && CONF_CATS.includes(catOf(f))) return ['x', `${CATS[catOf(f)]}: always confidential, never in a public copy`];
    if (/-DR-/i.test(f.docket) || /support/i.test(D.type || '') || f.kind === 'support') return ['c', 'Support docket'];
    if (/confidential (information|document) form/i.test(txt)) return ['c', 'Confidential Information or Document Form'];
    if (sealRe.test(txt)) return ['c', 'Sealed or impounded wording on its line'];
    const so = (D.lines || []).find(x => sealRe.test(x.text));
    if (so) return ['k', `Check this: the docket has sealing or impounding wording (line ${so.id})`];
    return ['p', 'No rule in the list marks it confidential'];
  }
  const SUGPILL = {x: ['r', 'Confidential'], c: ['r', 'Suggested: confidential'], p: ['g', 'Suggested: public'], k: ['y', 'Check this']};
  async function showClerkExport(msg) {
    await loadCk();
    S.public = S.public || [];
    const ds = [...new Set([...LIST(), ...Object.keys(S.dockets)])].sort();
    const fid = (k, f) => `${k}|${f.docket}|${f.name}`;
    const files = d => [...S.index_files.filter(f => f.docket === d).map(f => ['index', f]), ...S.entry_files.filter(f => f.docket === d).map(f => ['entries', f])];
    screen('Export', `${msg || ''}<div id="ipreview"></div>
      <div class="box"><h3>Court copies ${NBY}</h3><p>A court copy will hold everything on a docket, confidential addresses included, signed with this office's key, made by an official for the court.</p></div>
      <div class="box"><h3>Party / client copies</h3><p>A party copy is a single .dvpkg file holding everything on that party's docket, signed with this office's key. Give it to the party by email. They add it in their DOCKET VIEW under 'Package from the clerk's office', which checks that nothing was changed.</p>
        ${ds.length ? ds.map(d => `<div class="btnrow"><b>${esc(d)}</b> <span class="small">${plural(files(d).length, 'file')}</span><button type="button" class="primary" data-a="w-export" data-d="${esc(d)}">Make a party copy…</button></div>`).join('') : '<p class="small">No dockets in this instance yet.</p>'}</div>
      <div class="box"><h3>Party (w/ abuse-confidentiality redaction) ${NBY}</h3><p>A party copy with abuse-confidentiality redaction applied, for a party who isn't entitled to another person's confidential details.</p></div>
      <div class="box"><h3>Public copies</h3><p>A public copy holds only the files you tick as public. Nothing is ticked to start. DOCKET VIEW suggests which files are confidential and which are public based on Pennsylvania's public access rules and statutes (current to ${fmtDate(PUB_RULES.current_to)}) and any sealing orders it finds on the docket, but the final call is yours.</p>
        <details class="small"><summary>The rules list DOCKET VIEW uses</summary><ul>${PUB_RULES.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p>This is a starting set. The full list of Pennsylvania's rules and statutes, with extra lines for each county, isn't built yet.${NBY}</p></details>
        ${ds.map(d => { const fs = files(d), on = fs.filter(([k, f]) => S.public.includes(fid(k, f)) && !(k === 'entries' && CONF_CATS.includes(catOf(f)))).length;
          return `<div class="grp"><h3>${esc(d)} <span class="small">${on} of ${fs.length} ticked as public</span></h3>${fs.length ? `<table>${fs.map(([k, f]) => { const [m, why] = pubSuggest(k, f); return `<tr><td><label><input type="checkbox" data-pub="${esc(fid(k, f))}" ${m === 'x' ? 'disabled' : S.public.includes(fid(k, f)) ? 'checked' : ''}> ${esc(f.name)}</label></td><td class="small">${k === 'index' ? 'Docket-index copy' : esc(CATS[catOf(f)])}</td><td>${pill(...SUGPILL[m])}<div class="small">${esc(why)}</div></td></tr>`; }).join('')}</table>` : '<p class="small">None yet.</p>'}
            <div class="btnrow"><button type="button" data-a="pub-export" data-d="${esc(d)}" ${on ? '' : 'disabled'}>Make a public copy (${on})…</button></div></div>`; }).join('')}</div>
      <div class="box"><h3>Check an export</h3><p>Pick the folder of an export DOCKET VIEW made, and DOCKET VIEW says whether any file was changed, added or removed since it was made.</p><div class="btnrow"><button type="button" data-go="check">Check an export…</button></div></div>
      <div class="box"><h3>Clerk key</h3><p class="small">You'll rarely need this: the key signs every copy above.</p>${clerkKeyHTML()}</div>`);
    screenFor = 'export';
  }
  function showConvert() { return showExport(); }
  function showConvertOld() {
    if (!INST.paid) return showPaid();
    const ds = Object.keys(S.dockets).sort(), nl = ds.reduce((a, d) => a + (S.dockets[d].lines || []).length, 0);
    screen('Convert all to plain text', `<div class="box">
      <p>DOCKET VIEW makes one page, an .html file you can open in any web browser. It has every docket, every docket line in the court's order, and under each line the text of its linked docket entry PDFs, page by page. Each page also shows as a picture, so stamps, photos and handwriting appear in place.</p>
      <p>Pages with no built-in text (scans) show as the picture with a note, because reading scanned pages isn't built yet.${NBY}</p>
      <p>It reads ${plural(ds.length, 'docket')}, ${plural(nl, 'docket line')} and ${plural(S.entry_files.length, 'docket entry file')}, and saves the page in <span class="mono">${esc(LIB.dir)}\\Plain text export\\</span>, then opens it. Nothing else changes.</p>
      <div class="btnrow"><button type="button" class="primary" data-a="convert-go" ${ds.length ? '' : 'disabled'}>Make the page</button></div><div id="convprog"></div></div>`);
    screenFor = 'convert';
  }
  async function bundleGo() {
    const ds = exPick(); if (!ds.length) { note('Pick at least one docket.'); return; }
    const out = [];
    for (const d of ds) {
      const D = S.dockets[d], items = [];
      const newest = S.index_files.filter(f => f.docket === d && /\.pdf$/i.test(f.name)).sort((a, b) => (b.printed || '').localeCompare(a.printed || ''))[0];
      if (newest) items.push({kind: 'index', name: newest.name, title: `Docket index (copy of ${fmtDate(newest.printed)})`});
      for (const l of (D.lines || [])) for (const f of S.entry_files.filter(x => x.docket === d && x.line_id === l.id)) items.push({kind: 'entries', name: f.name, title: `${fmtDate(l.date)}  ${l.id}  ${l.text}`.slice(0, 140)});
      for (const f of S.entry_files.filter(x => x.docket === d && !(D.lines || []).some(l => l.id === x.line_id))) items.push({kind: 'entries', name: f.name, title: `Not linked: ${f.name}`});
      if (!items.length) { out.push(`${d}: no PDF files to put in a bundle (a support docket-index is text, not a PDF).`); continue; }
      $('convprog').textContent = `Making the bundle for ${d} (${plural(items.length, 'file')})…`;
      try { out.push(await invoke('bundle_pdf', {docket: d, items, stamp: stampNow()})); } catch (e) { out.push(`${d}: ${e}`); }
    }
    await save(`Made PDF court bundles: ${out.join('; ')}.`);
    $('convprog').innerHTML = `<div class="box ok">${out.map(x => `<p class="mono small">${esc(x)}</p>`).join('')}<div class="btnrow"><button type="button" data-folder="|">Open DOCKET VIEW's folder</button></div></div>`;
  }
  async function pageParts(doc, p) {
    const pg = await doc.getPage(p), vp1 = pg.getViewport({scale: 1});
    const tc = await pg.getTextContent();
    const lines = P.linesFromItems(tc.items, vp1.height).map(l => l.text);
    let img = '';
    try {
      const vp = pg.getViewport({scale: 1.25}), c = document.createElement('canvas'), cx = c.getContext('2d');
      c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      if (cx) { await pg.render({canvasContext: cx, viewport: vp}).promise; img = c.toDataURL('image/jpeg', 0.6); }
      c.width = c.height = 0;
    } catch (_) { img = ''; }
    return {text: lines.join('\n').trim(), img};
  }
  async function fileHTML(f) {
    let h = `<div class="file"><h4>${esc(f.name)}</h4><p class="src">${esc(LABEL[(f.source && f.source.label) || 'file'] || '')}${f.source && f.source.office ? ' · ' + esc(f.source.office) : ''}</p>`;
    try {
      const bytes = new Uint8Array(await invoke('lib_pdf', {docket: f.docket, kind: 'entries', name: f.name}));
      const sha = await sha256(bytes);
      h += `<p class="src">Fingerprint (SHA-256): <span class="id">${sha}</span>${EX.orig ? ` · <a href="originals/${encodeURIComponent(folderOf(f.docket))}/${encodeURIComponent(f.name)}">Open the original PDF</a>` : ''}</p>`;
      const doc = await pdfLib().getDocument({data: bytes, isEvalSupported: false, standardFontDataUrl: 'standard_fonts/'}).promise;
      let rec = null; if (EX.text && OCR.on) { try { rec = await ocrDoc(doc, sha, f.name, m => { if ($('convprog')) $('convprog').textContent = m; }); } catch (_) { rec = null; } }
      for (let p = 1; p <= doc.numPages; p++) {
        const x = await pageParts(doc, p);
        if (!x.text && rec) { const o = rec.pages.find(q => q.p === p); if (o) { x.text = rec.fixes && rec.fixes[p] != null ? rec.fixes[p] : o.text; x.ocr = true; } }
        if (!EX.text) x.text = ''; if (!EX.pics) x.img = '';
        h += `<div class="page"><div class="pn">Page ${p} of ${doc.numPages}</div>${x.text && x.ocr ? `<div class="ocr"><div class="ocrh">Read from the scan by Windows' text reader. It may have misread words, and it isn't the court's own text: check it against the picture.</div><pre>${esc(x.text)}</pre></div>` : x.text ? `<pre>${esc(x.text)}</pre>` : !EX.text ? '' : '<p class="nt">No built-in text on this page, and it couldn\'t be read on this PC, so it shows as a picture only.</p>'}${x.img ? `<img src="${x.img}" alt="Page ${p}">` : EX.pics ? '<p class="nt">The picture of this page couldn\'t be made.</p>' : ''}</div>`;
        $('convprog').textContent = `Reading ${f.name}, page ${p} of ${doc.numPages}…`;
      }
    } catch (e) { h += `<p class="nt">This file couldn't be read: ${esc(String(e))}</p>`; }
    return h + '</div>';
  }
  async function docketBody(d, site) {
      const D = S.dockets[d], mmIds = new Map((D.mismatches || []).map(m => [m.id, m]));
      let body = `<section><h2>${esc(d)}</h2><p class="cap">${esc(D.caption || '')}${D.type ? ' · ' + esc(D.type) : ''}${D.current_to ? ' · current to ' + fmtDate(D.current_to) : ''}</p>`;
      if (!pubLines(d)) body += '<p class="cap">Docket lines left out: no docket-index copy of this docket is ticked as public.</p>';
      for (const l of (pubLines(d) ? D.lines || [] : [])) {
        const mm = site ? mmIds.get(l.id) : null;
        body += `<div class="line${mm ? ' differs' : ''}"><div class="lh"><b>${fmtDate(l.date)}</b> <span class="id">${esc(l.id)}</span></div><div class="lt">${esc(l.text)}</div>${mm ? `<div class="warnbox">⚠ THIS LINE DIFFERS BETWEEN COPIES OF THE COURT'S DOCKET INDEX: ${esc(mm.why)}${mm.old ? ` Earlier copy said: "${esc(mm.old.text)}" (${fmtDate(mm.old.date)}).` : ''}</div>` : ''}`;
        for (const f of S.entry_files.filter(x => x.docket === d && x.line_id === l.id && pubOk(x))) body += await fileHTML(f);
        body += '</div>';
      }
      const loose = S.entry_files.filter(x => x.docket === d && pubOk(x) && !(pubLines(d) ? D.lines || [] : []).some(l => l.id === x.line_id));
      if (loose.length) { body += '<h3>Files in this docket not linked to a line</h3>'; for (const f of loose) body += await fileHTML(f); }
      body += '</section>';
      return body;
  }
  const PAGE_CSS = 'body{font:15px/1.5 system-ui,sans-serif;max-width:900px;margin:30px auto;padding:0 16px;color:#101418}h1{font-size:30px}section{border-top:3px solid #101418;margin-top:30px}.cap{color:#55606c}.line{border-top:1px solid #dde2e7;padding:10px 0}.id{font-family:monospace;color:#55606c}.file{margin:10px 0 10px 18px;padding:10px;background:#f4f6f8;border-radius:8px}.src{color:#55606c;font-size:13px}.page{margin:12px 0}.pn{font-size:12px;color:#55606c}pre{white-space:pre-wrap;font:13px/1.4 monospace;background:#fff;padding:8px;border:1px solid #dde2e7}img{max-width:100%;border:1px solid #dde2e7}.nt{color:#9a6a00}.differs{background:#fff0f0;border:4px solid #c8102e;padding:10px;margin:8px 0}.warnbox{color:#c8102e;font-weight:800;margin-top:6px}nav a{margin-right:14px}.ocr{background:#fff7e0;border-left:5px solid #d08a00;padding:6px 10px;margin:6px 0}.ocrh{color:#7a5200;font-weight:700;font-size:13px;margin-bottom:4px}';
  async function convertGo(site) {
    const ds = exPick(), client = S.mode !== 'prose', tag = tagFor(S.mode === 'clerk' ? 'clerk' : client ? 'client' : 'prose');
    if (!ds.length) { note('Pick at least one docket.'); return; }
    if (site) {
      const pages = [];
      for (const d of ds) pages.push({name: `docket-${folderOf(d)}.html`, html: `<!doctype html><html><head><meta charset="utf-8"><title>${esc(d)}</title><style>${PAGE_CSS}</style></head><body><nav><a href="index.html">All dockets</a></nav><h1>${esc(d)}</h1>${await docketBody(d, true)}<footer class="cap">${esc(footText())}</footer></body></html>`});
      const diff = ds.reduce((a, d) => a + (S.dockets[d].mismatches || []).length, 0);
      pages.unshift({name: 'index.html', html: `<!doctype html><html><head><meta charset="utf-8"><title>Dockets</title><style>${PAGE_CSS}</style></head><body><h1>DOCKET VIEW</h1><p>${esc(tag)}</p><ul>${ds.map(d => `<li><a href="docket-${folderOf(d)}.html">${esc(d)}</a> ${esc(S.dockets[d].caption || '')}${(S.dockets[d].mismatches || []).length ? ` <b style="color:#c8102e">⚠ ${(S.dockets[d].mismatches || []).length} line(s) differ between copies of the court's index</b>` : ''}</li>`).join('')}</ul><p class="cap">Made ${esc(new Date().toLocaleString())} by DOCKET VIEW. Docket lines are the court's wording.${diff ? ' Lines in red boxes differ between copies of the court\'s own docket index.' : ''}</p><footer class="cap">${esc(footText())}</footer></body></html>`});
      const folder = `Site export ${stampNow()}`;
      const dir = await invoke('export_site', {folder, pages});
      const nOrig = await exOriginals(folder, ds); const man = await exManifest(folder);
      await save(`Made site-ready pages for ${plural(ds.length, 'docket')} in ${dir}${nOrig ? `, with ${plural(nOrig, 'original PDF')} beside them` : ''}.`);
      $('convprog').innerHTML = `<p class="ok">Done. Saved and opened ${esc(dir)}.${nOrig ? ` The ${plural(nOrig, 'original PDF')} sit in its originals folder, linked from each file.` : ''}</p>${manHTML(man)}`;
      return;
    }
    const head = `<p class="cap">Made ${esc(new Date().toLocaleString())} by DOCKET VIEW. Docket lines are the court's wording as read from the docket-index copies. Text in plain boxes is built into each PDF. Text in yellow boxes was read off a scan and may have misread words. Each file shows where it came from and its fingerprint (SHA-256).</p>`;
    const page = async (title, list) => { let body = ''; for (const d of list) body += await docketBody(d, false); return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PAGE_CSS}</style></head><body><h1>DOCKET VIEW</h1><p>${esc(tag)}</p>${head}${body}<footer class="cap">${esc(footText())}</footer></body></html>`; };
    const pages = EX.per === 'docket' ? await Promise.all(ds.map(async d => ({name: `docket-${folderOf(d)}.html`, html: await page(d, [d])}))) : [{name: 'DOCKET VIEW plain text.html', html: await page('DOCKET VIEW plain text', ds)}];
    const folder = `Plain text ${stampNow()}`;
    const dir = await invoke('export_site', {folder, pages});
    const nOrig = await exOriginals(folder, ds); const man = await exManifest(folder);
    await save(`Made ${plural(pages.length, 'plain-text page')} in ${dir} (${plural(ds.length, 'docket')})${nOrig ? `, with ${plural(nOrig, 'original PDF')} beside them` : ''}.`);
    $('convprog').innerHTML = `<p class="ok">Done. Saved and opened ${esc(dir)}: ${plural(pages.length, 'page')}${nOrig ? `, and ${plural(nOrig, 'original PDF')} in its originals folder` : ''}.</p>${manHTML(man)}`;
  }
  // ---------- Export to .md (plain text with images)
  const mdEsc = t => String(t || '').replace(/([\\`*_[\]#<>|])/g, '\\$1');
  const slug = t => String(t).replace(/\.pdf$/i, '').replace(/[^A-Za-z0-9-]+/g, '_').slice(0, 60);
  async function fileMD(f, imgs) {
    let m = `\n#### ${mdEsc(f.name)}\n\n${mdEsc(LABEL[(f.source && f.source.label) || 'file'] || '')}${f.source && f.source.office ? ' · ' + mdEsc(f.source.office) : ''}\n\n`;
    try {
      const bytes = new Uint8Array(await invoke('lib_pdf', {docket: f.docket, kind: 'entries', name: f.name}));
      const sha = await sha256(bytes);
      m += `Fingerprint (SHA-256): \`${sha}\`${EX.orig ? ` · [Original PDF](originals/${encodeURIComponent(folderOf(f.docket))}/${encodeURIComponent(f.name)})` : ''}\n`;
      const doc = await pdfLib().getDocument({data: bytes, isEvalSupported: false, standardFontDataUrl: 'standard_fonts/'}).promise;
      let rec = null; if (EX.text && OCR.on) { try { rec = await ocrDoc(doc, sha, f.name, x => { if ($('convprog')) $('convprog').textContent = x; }); } catch (_) { rec = null; } }
      for (let p = 1; p <= doc.numPages; p++) {
        const x = await pageParts(doc, p);
        if (!x.text && rec) { const o = rec.pages.find(q => q.p === p); if (o) { x.text = rec.fixes && rec.fixes[p] != null ? rec.fixes[p] : o.text; x.ocr = true; } }
        if (!EX.text) x.text = ''; if (!EX.pics) x.img = '';
        m += `\n**Page ${p} of ${doc.numPages}**\n\n`;
        if (x.img) { const name = `${slug(f.name)}-p${p}.jpg`, sub = `images/${folderOf(f.docket)}`; imgs.push({sub, name, b64: x.img.split(',')[1]}); m += `![Page ${p} of ${mdEsc(f.name)}${x.ocr ? ' (scan; text below read off the scan)' : ''}](${sub}/${encodeURIComponent(name)})\n\n`; }
        if (x.text) m += `${x.ocr ? '> Read off the scan by Windows\' text reader. It may have misread words, and it isn\'t the court\'s own text.\n\n' : ''}\`\`\`text\n${x.text.replace(/```/g, "'''")}\n\`\`\`\n`;
        else if (EX.text) m += '_No built-in text on this page, and it couldn\'t be read on this PC._\n';
        $('convprog').textContent = `Reading ${f.name}, page ${p} of ${doc.numPages}…`;
      }
    } catch (e) { m += `\n_This file couldn't be read: ${mdEsc(String(e))}_\n`; }
    return m;
  }
  async function docketMD(d, imgs) {
    const D = S.dockets[d]; let m = `\n## ${mdEsc(d)}\n\n${mdEsc(D.caption || '')}${D.type ? ' · ' + mdEsc(D.type) : ''}${D.current_to ? ' · current to ' + fmtDate(D.current_to) : ''}\n`;
    if (!pubLines(d)) m += '\n_Docket lines left out: no docket-index copy of this docket is ticked as public._\n';
    for (const l of (pubLines(d) ? D.lines || [] : [])) {
      m += `\n### ${fmtDate(l.date)} · ${mdEsc(l.id)}\n\n${mdEsc(l.text)}\n`;
      for (const f of S.entry_files.filter(x => x.docket === d && x.line_id === l.id && pubOk(x))) m += await fileMD(f, imgs);
    }
    const loose = S.entry_files.filter(x => x.docket === d && pubOk(x) && !(pubLines(d) ? D.lines || [] : []).some(l => l.id === x.line_id));
    if (loose.length) { m += '\n### Files in this docket not linked to a line\n'; for (const f of loose) m += await fileMD(f, imgs); }
    return m;
  }
  async function mdGo() {
    const ds = exPick(), tag = tagFor(S.mode === 'clerk' ? 'clerk' : S.mode === 'prose' ? 'prose' : 'client');
    if (!ds.length) { note('Pick at least one docket.'); return; }
    const foot = `\n---\n\n_${mdEsc(footText())}_\n`;
    const head = `# DOCKET VIEW\n\n${mdEsc(tag)}\n\n_Made ${new Date().toLocaleString()} by DOCKET VIEW. Docket lines are the court's wording as read from the docket-index copies. Text marked as read off a scan may have misread words. Each file shows where it came from and its fingerprint (SHA-256)._\n`;
    const imgs = [], files = [];
    if (EX.per === 'docket') { for (const d of ds) files.push({name: `docket-${folderOf(d)}.md`, text: head + await docketMD(d, imgs) + foot}); }
    else { let body = ''; for (const d of ds) body += await docketMD(d, imgs); files.push({name: 'DOCKET VIEW plain text.md', text: head + body + foot}); }
    const folder = `Markdown ${stampNow()}`;
    const dir = await invoke('export_files', {folder, files: [...files, ...imgs]});
    const nOrig = await exOriginals(folder, ds); const man = await exManifest(folder);
    await save(`Made ${plural(files.length, '.md file')} with ${plural(imgs.length, 'picture')} in ${dir} (${plural(ds.length, 'docket')})${nOrig ? `, with ${plural(nOrig, 'original PDF')} beside them` : ''}.`);
    $('convprog').innerHTML = `<p class="ok">Done. Saved and opened ${esc(dir)}: ${plural(files.length, '.md file')} and ${plural(imgs.length, 'picture')}${nOrig ? `, and ${plural(nOrig, 'original PDF')} in its originals folder` : ''}.</p>${manHTML(man)}`;
  }
  const modeName = () => ({prose: 'Pro se mode', client: 'Client mode', clerk: 'Clerk mode'}[S.mode === 'prose' ? 'prose' : S.mode === 'clerk' ? 'clerk' : 'client']);
  const footText = () => `Made by DOCKET VIEW in ${modeName()}. This is not issued by a court. A list of every file in this export with its fingerprint is saved beside it as "DOCKET VIEW manifest.json". To check that nothing was changed, open DOCKET VIEW, then More, then Check an export, and pick this folder.`;
  const manHTML = m => m ? `<p class="small">Manifest saved beside it: ${plural(m.files, 'file')} listed with their fingerprints. The manifest's own fingerprint (SHA-256) is <span class="mono">${esc(m.fingerprint)}</span>. It shows whether anything changed; it is not a court's signature.</p>` : '';
  async function showCheckExport(msg) {
    screen('Check an export', `${msg || ''}<div class="box"><p>Pick the folder of an export DOCKET VIEW made (an .html or .md export). DOCKET VIEW reads its <span class="mono">DOCKET VIEW manifest.json</span> and checks every file against its fingerprint. It reports any file that was changed, is missing, or was added since the export was made. It only reads the folder.</p>
      <div class="btnrow"><button type="button" class="primary" data-a="chk-pick">Pick the export folder…</button></div><div id="chkres"></div>
      <p class="small">An export made in Pro se or Client mode carries fingerprints only. It can show it wasn't changed, but never that a court issued it. A clerk's signed copies are .dvpkg packages: add those under Package from the clerk's office, which checks their signature.</p></div>`);
    screenFor = 'check';
  }
  async function checkPick() {
    const r = await T.dialog.open({directory: true, multiple: false}); const path = r && (typeof r === 'string' ? r : r.path); if (!path) return;
    try {
      const c = await invoke('check_export', {path});
      const list = (t, a) => a.length ? `<p><b>${t}:</b></p><ul>${a.map(x => `<li class="mono small">${esc(x)}</li>`).join('')}</ul>` : '';
      $('chkres').innerHTML = `<div class="box ${c.ok ? 'ok' : 'bad'}"><p><b>${c.ok ? `Nothing was changed. All ${plural(c.files, 'file')} match the manifest.` : 'This export was changed since it was made.'}</b></p><p class="small">Made ${esc(String(c.made_at || ''))} in ${esc(String(c.mode || ''))} mode. Manifest fingerprint <span class="mono">${esc(c.fingerprint)}</span>. Not signed by a court.</p>${list('Changed', c.changed)}${list('Missing', c.missing)}${list('Added', c.added)}</div>`;
      await save(`Checked the export at ${path}: ${c.ok ? 'nothing changed' : `${c.changed.length} changed, ${c.missing.length} missing, ${c.added.length} added`}.`);
    } catch (e) { $('chkres').innerHTML = `<div class="box bad">${esc(String(e))}</div>`; }
  }
  async function exManifest(folder) {
    const r = await invoke('export_manifest', {folder, stamp: stampNow(), mode: S.mode || 'client'});
    return r;
  }
  async function exOriginals(folder, ds) {
    if (!EX.orig) return 0;
    const files = S.entry_files.filter(f => ds.includes(f.docket) && pubOk(f) && /\.pdf$/i.test(f.name)).map(f => ({docket: f.docket, kind: 'entries', name: f.name, sub: folderOf(f.docket)}));
    return files.length ? invoke('export_originals', {folder, files}) : 0;
  }

  // ---------- Docket(s) Wizard: 1 Where from, 2 What DV found, 3 Check and link, 4 Preview and import
  const W = {asm: [], pkgs: [], opt: {domains: 'mercercountypa.gov', from: '', to: '', kind: 'auto', docket: 'auto', minutes: 20, missing: true}, step: 1, src: new Set(), how: 'eml', mail: [], mailNote: '', files: [], paste: '', pasteDocket: '', items: [], done: ''};
  const wizClear = () => Object.assign(W, {asm: [], pkgs: [], pre: null, step: 1, mail: [], mailNote: '', files: [], paste: '', pasteDocket: '', pasteDate: null, items: [], done: ''});
  const STEPS = ['Where from', 'What DOCKET VIEW found', 'Check and link', 'Preview and import'];
  const LIST = () => S.setup_dockets || [];
  // The county writes one docket number several ways (00257-DR-2024, 257 DR 2024, 2018-00802, 2018-802). Same canon = same docket.
  const canon = d => (String(d || '').toUpperCase().match(/[A-Z]+|\d+/g) || []).map(p => /^\d+$/.test(p) ? String(+p) : p).join('-');
  const matchDocket = d => { const c = canon(d); if (!c) return ''; return [...LIST(), ...Object.keys(S.dockets)].find(x => canon(x) === c) || ''; };
  const onList = d => clerk() ? !!String(d || '').trim() : LIST().includes(String(d || '').trim());
  const fixDocket = it => { const m = matchDocket(it.docket); if (m && m !== it.docket) { it.docket_seen = it.docket; it.docket = m; it.dwhy = (it.dwhy ? it.dwhy + ', ' : '') + `written as ${it.docket_seen}`; } };
  let OTHER = {};
  async function loadOther() { OTHER = {}; if (!clerk()) return; try { const r = await invoke('instances_summary'); for (const x of r.list) if (x.i !== INST.current) for (const d of x.dockets || []) OTHER[canonD(d)] = {i: x.i, name: x.name}; } catch (_) {} }
  const canonD = d => String(d || '').toUpperCase().replace(/\s+/g, '');
  const otherOf = it => clerk() && it.docket ? OTHER[canonD(it.docket)] : null;
  const unsureOf = it => it.skip || it.kind === 'none' ? '' : otherOf(it) ? `This docket belongs to the instance ${otherOf(it).name}. DOCKET VIEW can file it there: it switches to that instance and shows the file in its own preview, and files nothing until you say yes.` : it.possibleDraft && !it.notDraft ? `Possible draft: this PDF was made in ${it.maker}, and nothing shows it was filed. Drafts are never added as filings. Confirm it's the filed copy, or skip it.` : it.kind === 'support' && !it.pdate ? 'Enter the date of this copy in step 1.' : it.error ? `Can't be read: ${it.error}` : !(it.docket || '').trim() ? 'No docket number found. Pick the docket.' : !onList(it.docket) ? `Docket ${it.docket} isn't on this instance's docket list. Pick a docket from the list, or add it to the list.` : it.kind === 'entries' && !linesOf(it.docket).length ? `Docket ${it.docket} has no docket lines yet. Add its docket-index too, or pick another docket.` : it.kind === 'entries' && !it.line_id ? (it.why || 'Pick the docket line.') : it.kind === 'support' && !it.count ? 'Nothing was found in the paste.' : '';
  const goes = it => !it.skip && it.kind !== 'none' && !unsureOf(it);
  const srcText = it => it.origin === 'scan' ? 'Assembled from your scans' : it.src === 'pkg' ? `Clerk's package, key ${it.p.r.fingerprint.slice(0, 9)}…` : it.origin === 'office' ? 'This clerk\'s office' : it.src === 'mail' ? `Email from ${it.m.from_name || it.m.from}${it.m.date ? ', ' + fmtDate(it.m.date.slice(0, 10)) : ''}` : it.src === 'paste' ? 'Pasted from the DRS website' : it.origin === 'court' ? 'Court file, added by hand' : 'Your own copy';
  const labelOf = it => it.origin === 'scan' ? 'scan' : it.src === 'pkg' ? ((S.trusted_keys || []).includes(it.p.r.fingerprint) ? 'clerkok' : 'clerk') : it.origin === 'office' ? 'office' : it.src === 'mail' ? it.sig : it.src === 'paste' ? 'paste' : it.origin === 'court' ? 'court' : 'copy';

  const WT = () => clerk() ? 'Bring Files In' : 'Docket(s) Wizard';
  function wizStepsBar() { if (clerk()) return ''; return `<div class="steps">${STEPS.map((s, i) => `<span class="${i + 1 === W.step ? 'on' : i + 1 < W.step ? 'done' : ''}">${i + 1 < W.step ? '✓ ' : ''}${i + 1} ${s}</span>`).join('')}</div>`; }
  function wizSetup() {
    const cur = LIST().length ? LIST() : Object.keys(S.dockets).sort().slice(0, 6);
    return `<div class="box"><h3>Enter which dockets do you want to setup in this instance of DOCKET VIEW</h3>
      <p>Type up to 6 docket numbers, like 2018-802 or 00257-DR-2024. The rest of the wizard opens once at least one is entered. Files found for any other docket number are flagged for you to check, never added on their own. You can change this list later from the wizard.</p>
      <div class="formgrid">${[0, 1, 2, 3, 4, 5].map(i => `<label>Docket ${i + 1} <input id="dk${i}" value="${esc(cur[i] || '')}" placeholder="${i ? '' : 'like 2018-802'}"></label>`).join('')}</div>
      <div class="btnrow"><button type="button" class="primary" data-a="w-list">Save this docket list</button>${LIST().length ? '<button type="button" data-a="w-list-no">Keep the list as it was</button>' : ''}</div></div>`;
  }
  async function wizSaveList() {
    const vals = [0, 1, 2, 3, 4, 5].map(i => $('dk' + i).value.trim()).filter(Boolean);
    const bad = vals.filter(v => !/^[A-Za-z0-9][A-Za-z0-9-]{1,39}$/.test(v));
    if (!vals.length) { note('Enter at least one docket number.'); return; }
    if (bad.length) { note(`${bad.join(', ')} can't be used: a docket number has only letters, digits and dashes.`); return; }
    const list = [...new Set(vals)];
    const same = list.filter((d, i) => list.findIndex(x => canon(x) === canon(d)) !== i);
    if (same.length) { note(`${same.join(', ')} is the same docket number as another one on the list, written differently.`, 8000); return; }
    const dropped = Object.keys(S.dockets).filter(d => !list.includes(d));
    if (dropped.length) { note(`${dropped.join(', ')} already has files in DOCKET VIEW, so it stays on the list. To take it out, use Remove this whole docket on the Docket-index copies screen.`, 9000); return; }
    const was = LIST().join(', ');
    S.setup_dockets = list; W.editList = false;
    await save(was ? `Changed this instance's docket list from ${was} to ${list.join(', ')}.` : `Set this instance's docket list: ${list.join(', ')}.`);
    showWizard();
  }
  // Costs and transcripts: what county emails say about money and transcripts, per docket.
  const MONEY = [['deposit', /deposit/i], ['invoice', /invoice|amount due|balance due|bill/i], ['payment', /payment|paid|receipt/i], ['delivery', /transcript (is )?(attached|enclosed|ready|complete)|delivered|delivery/i], ['request', /request(ed)? (a |the )?transcript|order(ed)? (a |the )?transcript/i], ['copies', /cop(y|ies)\b.*(ready|fee|cost)|copy fee/i]];
  function mailEvent(m) {
    const text = `${m.subject || ''} ${m.body || ''}`, kinds = MONEY.filter(([, rx]) => rx.test(text)).map(([k]) => k);
    const amounts = [...new Set((text.match(/\$\s?\d[\d,]*(?:\.\d{2})?/g) || []).map(x => x.replace(/\s/g, '')))];
    if (!kinds.length && !amounts.length && !/transcript/i.test(text)) return null;
    const ds = docketsInName(text), gen = (text.match(/\b\d{3,6}-DR-\d{4}\b|\b(?:19|20)\d{2}-\d{1,6}\b/i) || [''])[0].toUpperCase();
    return {key: m.key, docket: ds[0] || matchDocket(gen) || gen || '', date: (m.date || '').slice(0, 10), from: m.from_name || m.from, subject: m.subject || '', kinds: kinds.length ? kinds : ['transcript'], amounts, sig: m.sig ? m.sig.sig : ''};
  }
  function moneyHTML() {
    const ev = (S.mail_log || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    if (!ev.length) return '<p class="small">Nothing yet. When you add county email, DOCKET VIEW notes every email about deposits, invoices, payments, copies and transcripts here, even ones with nothing attached. Pulling the amounts from attached invoices isn\'t built yet.' + NBY + '</p>';
    const by = {}; ev.forEach(e => (by[e.docket || 'Not matched to a docket'] = by[e.docket || 'Not matched to a docket'] || []).push(e));
    return Object.entries(by).map(([d, es]) => `<div class="grp"><h3>${esc(d)}</h3><table><tr><th>Date</th><th>What</th><th>Amounts named</th><th>Email</th></tr>${es.map(e => `<tr><td>${fmtDate(e.date)}</td><td>${e.kinds.map(k => `<span class="chip">${esc(k)}</span>`).join('')}</td><td>${esc(e.amounts.join(', ') || '–')}</td><td>${esc(e.subject)}<div class="small">${esc(e.from)} ${sigBadge(e.sig)}</div></td></tr>`).join('')}</table><p class="small">Amounts are as written in each email. DOCKET VIEW doesn't add them up, because one email can repeat another's amount.</p></div>`).join('');
  }
  async function showReadText(ref, msg) {
    const [d, kind, name] = ref.split('|'); const bytes = new Uint8Array(await invoke('lib_pdf', {docket: d, kind, name}));
    const sha = await sha256(bytes); let rec = await ocrRec(sha);
    const doc = await pdfLib().getDocument({data: bytes, isEvalSupported: false, standardFontDataUrl: 'standard_fonts/'}).promise;
    const built = []; for (let p = 1; p <= doc.numPages; p++) { const tc = await (await doc.getPage(p)).getTextContent(); built.push(P.linesFromItems(tc.items, 800).map(l => l.text).join('\n')); }
    const pages = built.map((t, k) => { const o = rec && rec.pages.find(x => x.p === k + 1); return {p: k + 1, src: o ? 'ocr' : t.replace(/\s/g, '').length >= 20 ? 'pdf' : 'none', text: o ? (rec.fixes && rec.fixes[k + 1] != null ? rec.fixes[k + 1] : o.text) : t, fixed: !!(o && rec.fixes && rec.fixes[k + 1] != null), unsure: o ? o.unsure : []}; });
    screen(`Text of ${name}`, `${msg || ''}<div class="box"><p>Docket ${esc(d)}. Pages with built-in text show it as it is. Scanned pages show what Windows' text reader read; words it may have misread are listed under the page. Your corrections are kept with the read text, and the PDF itself never changes.</p>
      ${pages.some(x => x.src === 'none') ? `<div class="btnrow"><button type="button" class="primary" data-a="rt-read" data-f="${esc(ref)}">Read the scanned pages now</button></div>` : ''}</div>
      ${pages.map(x => `<div class="box"><h3>Page ${x.p} <span class="small">${x.src === 'ocr' ? `read from the scan${x.fixed ? ', corrected by you' : ''}` : x.src === 'pdf' ? 'built-in text' : 'not read yet'}</span></h3>
        ${x.src === 'ocr' ? `<textarea data-rtp="${x.p}" rows="10" style="width:100%" class="mono">${esc(x.text)}</textarea>${x.unsure.length ? `<p class="small warn">May be misread: ${x.unsure.slice(0, 40).map(w => `<span class="chip">${esc(w)}</span>`).join(' ')}${x.unsure.length > 40 ? ` and ${x.unsure.length - 40} more` : ''}</p>` : ''}` : `<pre class="mono small">${esc(x.text) || '–'}</pre>`}</div>`).join('')}
      ${pages.some(x => x.src === 'ocr') ? `<div class="btnrow"><button type="button" class="primary" data-a="rt-save" data-f="${esc(ref)}" data-sha="${sha}">Save my corrections</button></div>` : ''}
      <div class="btnrow"><button type="button" data-go="${clerk() ? 'bring' : 'wizard'}">Back to ${WT()}</button></div>`);
  }
  function clerkKeyHTML() {
    return `<p>This office's signing key signs every package made for a party. Its private half is kept protected to this Windows user on this PC, so a copy of the key file is useless anywhere else. It is never put in instance backups, so a restored instance can't sign until you import the key or make a new one.</p>
      ${W.ck ? `<p>Fingerprint: <b class="mono">${esc(W.ck.fingerprint)}</b>. Publish this so parties can match it.</p>
        <div class="formgrid"><label>Passphrase (10 characters or more) <input type="password" id="ckpass" autocomplete="new-password"></label><label>Same again <input type="password" id="ckpass2" autocomplete="new-password"></label></div>
        <div class="btnrow"><button type="button" data-a="ck-export">Export the key, locked with this passphrase…</button></div><p class="small">The locked key file is saved in <span class="mono">Documents\\Docket View clerk keys</span>. Keep it and the passphrase apart: anyone holding both can sign as this office.</p>`
      : `<div class="btnrow"><button type="button" class="primary" data-a="ck-make">Make a new key</button></div><div class="btnrow"><label>Passphrase of the key file <input type="password" id="ckin" autocomplete="off"></label><button type="button" data-a="ck-import">Import this office's key…</button></div><p class="small">A new key has a new fingerprint, so parties who matched the old one have to match the new one.</p>`}
      <div id="ckres">${W.ckMsg || ''}</div>`;
  }
  function wizSections(msg) {
    const ds = clerk() ? [...new Set([...LIST(), ...Object.keys(S.dockets)])].sort() : LIST();
    const fileRow = (f, k) => { const ls = linesOf(f.docket), l = ls.find(x => x.id === f.line_id); const ref = `${esc(f.docket)}|${k}|${esc(f.name)}`;
      const served = PROOF[catOf(f)] ? `<div class="btnrow"><select multiple size="3" data-served="${esc(f.docket)}|${esc(f.name)}">${ls.map(x => `<option value="${esc(x.id)}" ${(f.served || []).includes(x.id) ? 'selected' : ''}>${esc(x.id)} · ${fmtDate(x.date)} · ${esc(x.text.slice(0, 60))}</option>`).join('')}</select><button type="button" data-a="served-save" data-f="${esc(f.docket)}|${esc(f.name)}">Save the lines it covers</button></div><div class="small">Pick the docket lines this ${esc(CATS[catOf(f)].toLowerCase())} covers (hold Ctrl to pick more than one).</div>` : '';
      return `<tr><td>${esc(f.name)}<div class="small">${clerk() ? '' : esc(LABEL[(f.source && f.source.label) || 'file'] || '')}${f.earlier && f.earlier.length ? ` · ${plural(f.earlier.length, 'earlier version')} kept` : ''}${f.draft_check ? ' · ' + esc(f.draft_check) : ''}</div></td>
        <td>${k === 'index' ? `printed ${fmtDate(f.printed)}${f.lines ? ', ' + plural(f.lines.length, 'line') : f.has_text ? '' : ', no built-in text'}` : `${l ? `<span class="mono">${esc(l.id)}</span> ${fmtDate(l.date)} ${esc(l.text.slice(0, 60))}` : '<span class="warn">Not linked</span>'}
          <div class="btnrow"><select data-relink="${esc(f.docket)}|${esc(f.name)}">${lineOptions(f.docket, f.line_id, datesInName(f.name))}</select><button type="button" data-a="relink" data-f="${esc(f.docket)}|${esc(f.name)}">Save link</button></div>${served}`}</td>
        <td><button type="button" data-open="${ref}">Open</button> <button type="button" data-reveal="${ref}">Show in folder</button> ${/\.pdf$/i.test(f.name) ? `<button type="button" data-a="rt-open" data-f="${ref}">Read text…</button>` : ''} <button type="button" data-a="rm-ask" data-f="${k}|${esc(f.docket)}|${esc(f.name)}">Remove…</button></td></tr>`; };
    const sec = (key, title, files, k) => `<details class="wsec"${W.secOpen === key ? ' open' : ''}><summary>${title} <span class="small">(${files.length})</span></summary>
      ${ds.map(d => { const fs = files.filter(f => f.docket === d); const D = S.dockets[d] || {}; const mm = (D.mismatches || []).length;
        return `<div class="grp"><h3>${esc(d)} <span class="small">${esc(D.caption || '')}</span></h3>
          ${k === 'index' ? `<p>${D.current_to ? `Current to <b>${fmtDate(D.current_to)}</b> <span class="small">(from ${esc(D.current_from || '')})</span> · ` : ''}${mm ? `<span class="flag">⚑ ${plural(mm, 'discrepancy', 'discrepancies')}</span> <button type="button" data-a="mm" data-d="${esc(d)}">See them</button> <button type="button" data-a="fixlog" data-d="${esc(d)}">Export court-fix log</button>` : fs.length > 1 ? '<span class="ok">No discrepancies</span>' : fs.length ? '<span class="small">Add a second copy to check for discrepancies</span>' : ''}</p>` : ''}
          <div class="btnrow"><button type="button" data-folder="${esc(d)}|${k}">Open folder</button><button type="button" data-a="w-addkind" data-k="${key}" data-d="${esc(d)}">Add ${title.toLowerCase()}…</button>${k === 'index' && S.dockets[d] ? `<button type="button" data-a="rm-ask" data-f="docket|${esc(d)}|">Remove this whole docket…</button>` : ''}</div>
          ${fs.length ? `<table>${fs.map(f => fileRow(f, k)).join('')}</table>` : '<p class="small">None yet.</p>'}</div>`; }).join('')}</details>`;
    const stray = DISK.filter(f => !(f.kind === 'index' ? S.index_files : S.entry_files).some(x => x.folder === f.folder && x.name === f.name));
    const money = (S.mail_log || []).length;
    return `<h2 class="wsech">What's in this instance</h2><div id="ipreview">${msg || ''}</div><div id="epreview"></div>
      ${sec('index', 'Docket-Indexes', S.index_files, 'index')}
      ${sec('cif', 'Confidential information form', S.entry_files.filter(f => catOf(f) === 'cif'), 'entries')}
      ${sec('sealed', 'Sealed files', S.entry_files.filter(f => catOf(f) === 'sealed'), 'entries')}
      ${sec('filing', 'Filings', S.entry_files.filter(f => catOf(f) === 'filing'), 'entries')}
      ${sec('subpoena', 'Delivered subpoenas', S.entry_files.filter(f => catOf(f) === 'subpoena'), 'entries')}
      ${sec('transcript', 'Transcripts', S.entry_files.filter(f => catOf(f) === 'transcript'), 'entries')}
      ${sec('service', 'Service proof', S.entry_files.filter(f => catOf(f) === 'service'), 'entries')}
      ${sec('notice', 'Notice proof', S.entry_files.filter(f => catOf(f) === 'notice'), 'entries')}
      ${sec('other', 'Other', S.entry_files.filter(f => catOf(f) === 'other'), 'entries')}
      ${sec('cdf', 'Confidential document form', S.entry_files.filter(f => catOf(f) === 'cdf'), 'entries')}
      <details class="wsec"${W.secOpen === 'money' ? ' open' : ''}><summary>Costs <span class="small">(${money} county email${money === 1 ? '' : 's'})</span></summary>${moneyHTML()}</details>

      ${clerk() ? '' : `<details class="wsec"><summary>Search inside files <span class="small">(${Object.keys(S.texts || {}).length} files read)</span></summary><p>The search box on the main page also looks inside the text of every docket file DOCKET VIEW has read. Scanned pages are read offline by Windows' own text reader, and what it reads is kept in a <span class="mono">Read text</span> folder beside your files, so the files never change. Words it may have misread are marked, and you can correct the text of any file with Read text… beside it.</p><div class="btnrow"><button type="button" data-a="read-all">Read all files and scanned pages</button></div><div id="readres"></div></details>`}
      ${stray.length ? `<details class="wsec"><summary>Files in the folder with no record <span class="small">(${stray.length})</span></summary><p class="small">These sit in a docket folder but weren't added through the wizard, so they aren't read or linked.</p>${stray.map(f => `<div class="mono small">${esc(f.path)}</div>`).join('')}</details>` : ''}`;
  }
  async function loadCk() { if (clerk()) { try { W.ck = await invoke('clerk_key', {make: false}); } catch (e) { W.ck = null; W.ckMsg = `<p class="bad">${esc(String(e))}</p>`; } } }
  function showWizard(msg) {
    if (!clerk() && (!LIST().length || W.editList)) { screen(WT(), wizSetup()); screenFor = 'wizard'; return; }
    if (W.done) { screen(WT(), `<div class="box"><h3>Done</h3>${W.done}</div><div class="btnrow"><button type="button" class="primary" data-a="w-again">Add more</button><button type="button" data-close>Back to the docket list</button></div>` + wizSections(msg)); screenFor = 'wizard'; return; }
    let body = wizStepsBar();
    if (W.step === 1) body += wizStep1();
    else if (W.step === 2) body += wizStep2();
    else if (W.step === 3) body += wizStep3();
    else body += wizStep4();
    screen(WT(), body + wizSections(msg));
    screenFor = 'wizard';
  }
  function wizStep1() {
    if (clerk()) {
      const fs = W.files.filter(f => f.origin === 'office');
      return `<div class="box"><h3>Drop docket-index pdfs and docket-file pdfs</h3><p class="small">Pick them from anywhere. DOCKET VIEW makes an exact, unchanged copy and never touches your originals.</p><p>Drag docket-index PDFs and filings onto this window, or choose them. DOCKET VIEW reads each one, files it under its docket number and links it to its docket line, then shows you one preview to confirm. Dockets are added as they're found, with no list to set up first.</p>${dropZone('woffice', 'PDF files')}${fs.length ? `<p>${plural(fs.length, 'file')} waiting: ${fs.map(f => esc(f.path.split(/[\\/]/).pop())).join(', ')}</p><div class="btnrow"><button type="button" class="primary" data-a="w-next">Next</button></div>` : ''}
        <p class="small" id="clerkkey">${W.key ? `This office's signing key: <b class="mono">${esc(W.key.fingerprint)}</b>. Publish this fingerprint (on your office's website or a posted notice) so parties can match the packages you give them.` : 'This office\'s signing key is made the first time you export a package for a party.'}</p></div>`;
    }
    // Round 9 layout: area-of-law tabs, each with the ways in that fit it.
    const card = (s, n, t, d, bi) => `<button type="button" class="srcc" data-a="w-src" data-s="${s}" aria-pressed="${W.src.has(s)}"><b>${n}. ${t}</b><span>${d}</span><span class="bi">Brings in: ${bi}</span>${s === 'infocon' ? NBY : ''}</button>`;
    const S9 = '<b>Signed.</b> ', U9 = '<b>Unsigned.</b> ', portal = "its docket sheet from the state courts' web portal, with where and when you downloaded it.";
    const pkg = (n, o) => card('pkg', n, `Package from the ${o}`, S9 + `Most official: a DOCKET VIEW package (.dvpkg) the ${o} made for you, sealed with the office's digital signature.`, 'docket-index and files');
    const mail = (n, x) => card('email', n, 'County email', S9 + "Official: email from your county's own email domain (set in the options), with the county's mail signature checked on this PC." + (x || ''), 'files, and docket-indexes sent as files');
    const ifc = n => card('infocon', n, 'InfoCon', 'Official: fetch missing docket-indexes and files from InfoCon, where your county uses it.', 'docket-index and files');
    const crt = (n, w) => card('court', n, 'Court files, added by hand', U9 + `Official: files ${w} gave you, labelled on your word.`, 'files, or a docket-index file');
    const scn = (n, w) => card('scans', n, 'Assemble scans (last resort)', U9 + `Your scanned pages of ${w || 'a filed packet'}. You mark which pages go with which docket line, and DOCKET VIEW makes one file per line, kept exactly as scanned, labelled on your word.`, 'files');
    const own = n => card('copy', n, 'Your own copies', U9 + 'Least official: any other file, kept as your copy, labelled on your word.', 'files');
    const mdj = (n, k, t) => card(k, n, 'Magisterial District Court', U9 + t + ' ' + portal, 'docket-index');
    const AREAS9 = [
      ['fam', 'Family Law (Custody, Protection From Abuse, Divorce)', 'Custody, Protection From Abuse and divorce at the prothonotary.', () => [pkg(1, "prothonotary's office"), mail(2), ifc(3), crt(4, 'the prothonotary or court reporter'),
        card('emerg', 5, 'Emergency order (magisterial district court)', U9 + "An after-hours emergency Protection From Abuse order moves up to the county court, which opens its own docket. Protection order details aren't posted online, so add these papers by hand or as scans.", 'files'), scn(6), own(7)]],
      ['drs', 'Family Law (DRS and divorce support c0unts)', 'Child support, spousal support and alimony pendente lite at the Domestic Relations Section (DRS). Paternity, where it comes up in a support docket.', () => [
        card('paste', 1, 'Support docket-index text (paste)', U9 + 'For the support docket-index text only: paste it from your Domestic Relations Section website.', 'docket-index'),
        card('sfiles', 2, 'Support files (digital)', U9 + "Orders and opinions from the section's public record online, where it keeps one, and a docket-index file or filings the office emails you, where it will. Most offices do neither digitally; their paper copies go in through Assemble scans. Labelled on your word unless they come signed.", 'docket-index and files'),
        mail(3, ' This covers the Domestic Relations Section when it emails from the county\'s domain.'), scn(4, 'support papers'), own(5)]],
      ['inter', 'Interstate & Federal Child Support', 'When a parent or the child lives in another state.', () => [
        card('ostate', 1, "Other state's support docket", U9 + "The other state's support docket, if your order was registered there to enforce or change it. Your home docket stays where it is; the other state's office opens its own docket, linked to yours. From that office's website or sent to you, labelled on your word unless it comes signed.", 'docket-index and files'),
        card('fed', 2, 'Federal criminal non-payment docket', U9 + "Not paying support for a child who lives in another state can become a federal crime when it's unpaid for over a year or over $5,000, or when the parent crosses state lines to avoid paying. Its docket sheet and filings from the federal courts' public access system, with where and when you downloaded them.", 'docket-index and files'),
        scn(3, 'interstate or federal papers'), own(4)]],
      ['oc', "Family Law / Civil Law (Orphans' Court)", "Adoption, termination of parental rights, estates, wills and guardianship. Adoption and termination records are confidential; estate records generally aren't.", () => [
        pkg(1, "Clerk of the Orphans' Court or Register of Wills"), mail(2), ifc(3), crt(4, "the Clerk of the Orphans' Court, the Register of Wills or a court reporter"), scn(5), own(6)]],
      ['juv', 'Juvenile Law (Juvenile Court)', 'Dependency (abuse or neglect) and delinquency. These records are closed to the public; parties, their lawyers and agencies can see them.', () => [
        crt(1, 'the juvenile court clerk or court reporter'), scn(2, 'juvenile court papers'), own(3)]],
      ['civ', 'Civil Law (Non-Family Law Related)', "Civil dockets at the prothonotary: contract, injury, judgments, appeals from a magisterial district court, and protection orders for sexual violence (from someone who isn't family, a household member or a partner) or intimidation (a minor protected from an adult).", () => [
        pkg(1, "prothonotary's office"), mail(2), ifc(3), crt(4, 'the prothonotary or court reporter'),
        mdj(5, 'mdj', 'Small claims and landlord and tenant start at a magisterial district court, which can also grant emergency sexual violence and intimidation orders:'), scn(6), own(7)]],
      ['crim', 'Criminal Law', 'County court criminal dockets, kept by the Clerk of Courts.', () => [
        pkg(1, 'Clerk of Courts'), mail(2),
        card('portal', 3, 'Statewide court web docket sheet', U9 + "Official: the public docket sheet PDF from the state courts' web portal, with where and when you downloaded it.", 'docket-index'),
        crt(4, 'the Clerk of Courts or court reporter'),
        mdj(5, 'mdj', 'Traffic and summary dockets stay at the magisterial district court; other criminal dockets start there before moving to the county court:'), scn(6), own(7)]],
      ['app', 'Appeals', 'Each appellate court keeps its own docket numbers. Appeals from a magisterial district court go to the county court first, under the section that fits.', () => [
        card('sup', 1, 'Superior Court docket', U9 + 'Most appeals in family, civil and criminal dockets: ' + portal, 'docket-index'),
        card('cwc', 2, 'Commonwealth Court docket', U9 + 'Appeals involving state and local government agencies, and some others: ' + portal, 'docket-index'),
        card('spc', 3, 'Supreme Court docket', U9 + 'The state\'s highest court, which usually decides first whether to take an appeal: ' + portal, 'docket-index'),
        scn(4, 'appeal papers'), own(5)]],
      ['fedc', 'Federal Court', 'Federal district, appeals and bankruptcy dockets.', null]];
    if (!W.area) W.area = 'fam';
    const A9 = AREAS9.find(x => x[0] === W.area) || AREAS9[0];
    let h = `<p class="small">Dockets in this instance: <b>${LIST().map(esc).join(', ')}</b> <button type="button" data-a="w-editlist">Change the list</button></p>
      <p><b>Which area of law is this docket in?</b> Pick the section that fits each docket. A docket can fit more than one, like a federal non-payment docket.</p>
      <div class="btnrow wtabs">${AREAS9.map((x, n) => `<button type="button" data-a="w-area" data-v="${x[0]}" aria-pressed="${x[0] === A9[0]}">${n + 1}. ${esc(x[1])}${x[3] ? '' : ' ' + NBY}</button>`).join('')}</div>
      <p><b>Where are the files coming from?</b> Pick one or more.</p>
      <p class="small"><b>Signed:</b> DOCKET VIEW can check who sent it and that it hasn't changed since. It doesn't prove the record is complete or current. <b>Unsigned:</b> nothing proves where it came from, so it's labelled on your word.</p>
      <div class="box"><h3>${AREAS9.indexOf(A9) + 1}. ${esc(A9[1])}${A9[3] ? '' : ' ' + NBY}</h3><p class="small">${esc(A9[2])}</p>
      ${A9[3] ? `<div class="srcs">${A9[3]().join('')}</div>` : '<p class="small"><i>No ways in yet.</i></p>'}</div>
      <p class="small">From most official to least in each section. Each file is labelled with how it came in.</p>`;
    // Each picked way in gets its panel below, always in card order (1 to 7), whatever order they were picked in.
    const P = {}; let st = h.length; const cut = k => { P[k] = h.slice(st); h = h.slice(0, st); };
    if (W.src.has('email')) {
      const hb = (k, t, d) => `<button type="button" class="srcc small2" data-a="w-how" data-h="${k}" aria-pressed="${W.how === k}"><b>${t}</b><span>${d}</span>${k === 'google' ? NBY : ''}</button>`;
      h += `<div class="box"><h3>County email: how DOCKET VIEW gets it</h3><div class="srcs">
        ${hb('eml', 'Drop in saved emails', 'Emails saved as .eml files, or a Google Takeout mail export (.mbox). No sign-in.')}
        ${hb('imap', 'Read my mailbox (app password)', 'DOCKET VIEW reads your mailbox itself, read-only, with an app password.')}
        ${hb('google', 'Sign in with Google', 'Google\'s own sign-in button.')}</div>`;
      if (W.how === 'eml') h += `<p>In Gmail, open an email, press ⋮ then <b>Download message</b>: that saves it as an .eml file with the county's signature intact. For all past years at once, use Google Takeout (takeout.google.com) and pick Mail: it gives an .mbox file.</p>${dropZone('mail', '.eml files or a Takeout .mbox file')}`;
      else if (W.how === 'imap') h += `<p>Make an app password once: in your Google Account, open <b>Security</b>, turn on <b>2-Step Verification</b> if it's off, then open <b>App passwords</b> and make one named DOCKET VIEW. Paste it below. DOCKET VIEW uses it for this one look only and doesn't keep it. It opens the folder read-only and leaves every email as it is, not even marked as read.</p>
        <div class="formgrid"><label>Mail server <input id="imaphost" value="imap.gmail.com"></label><label>Email address <input id="imapuser" autocomplete="off"></label><label>App password <input id="imappass" type="password" autocomplete="off"></label><label>Folder <input id="imapbox" value="[Gmail]/All Mail"></label></div>
        <p class="small">Other email providers work too: type their IMAP server name and folder (often INBOX).</p>
        <div class="btnrow"><button type="button" class="primary" data-a="imap-go">Look for county email</button></div>`;
      else h += `<p>Not built yet.${NBY} Google only lets an app read Gmail through its own sign-in button after the app passes a paid security review by Google. Until then, that button works only for test users listed in the app's own Google Cloud project, and the sign-in runs out every 7 days. For now, use one of the other two ways: they reach the same email and the same signature check.</p>`;
      h += `<details class="opts"${W.optOpen === 'email' ? ' open' : ''}><summary>Email options</summary><div class="formgrid">
        <label>Sender domains (comma between) <input id="o-domains" value="${esc(W.opt.domains)}"></label>
        <label>Emails from <input id="o-from" type="date" value="${esc(W.opt.from)}"></label><label>Emails to <input id="o-to" type="date" value="${esc(W.opt.to)}"></label></div>
        <p class="small">Only email from these domains is read and kept. A file is labelled official only when its email is signed by one of them. Leave the dates empty for all years.</p></details>
        <div id="mailres">${W.mailNote}</div></div>`;
    }
    cut('email');
    if (W.src.has('pkg')) {
      h += `<div class="box"><h3>Package from the clerk's office</h3><p>Drop or choose the .dvpkg file. DOCKET VIEW checks the package's signature and every file in it. A package is only as good as its key: match the key's fingerprint against the one the clerk's office published, then say so here.</p>${dropZone('pkg', 'a .dvpkg package')}
        ${W.pkgs.map((p, n) => `<div class="grp"><b>${esc(p.path.split(/[\\/]/).pop())}</b>: docket ${esc(p.r.docket)}, ${plural(p.r.files.length, 'file')}, made ${esc(p.r.made_at)}.<br>${p.r.signed && p.r.files.every(f => f.intact) ? '<span class="ok">Signature and files check out.</span>' : '<span class="bad">The signature or a file doesn\'t check out. Nothing from this package can be added as official.</span>'}<br>Key fingerprint: <b class="mono">${esc(p.r.fingerprint)}</b> ${(S.trusted_keys || []).includes(p.r.fingerprint) ? '<span class="ok">(you matched this key)</span>' : `<button type="button" data-a="w-trust" data-i="${n}">I've matched this key to the one the office published</button>`}</div>`).join('')}</div>`;
    }
    cut('pkg');
    if (W.src.has('court') || W.src.has('copy')) {
      h += `<div class="box"><h3>Add files by hand</h3><p>PDF files only. With the options left on Automatic, DOCKET VIEW reads each one: a court docket-index print is filed by the docket number printed in it, and anything else becomes a filing linked to a docket line.</p>
      <details class="opts"${W.optOpen === 'files' || W.opt.kind !== 'auto' || W.opt.docket !== 'auto' ? ' open' : ''}><summary>Add-by-hand options</summary><div class="formgrid">
        <label>These files are <select id="o-kind">${[['auto', 'Automatic'], ['index', 'Docket-Indexes'], ['cif', 'Confidential information form'], ['sealed', 'Sealed files'], ['filing', 'Filings'], ['subpoena', 'Delivered subpoenas'], ['transcript', 'Transcripts'], ['service', 'Service proof'], ['notice', 'Notice proof'], ['other', 'Other'], ['cdf', 'Confidential document form']].map(([v, t]) => `<option value="${v}" ${W.opt.kind === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>For docket <select id="o-docket"><option value="auto">Automatic</option>${LIST().map(d => `<option ${W.opt.docket === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></label></div></details>`;
      for (const o of ['court', 'copy']) if (W.src.has(o)) {
        const fs = W.files.filter(f => f.origin === o);
        h += `<h3>${o === 'court' ? 'Court files (official, unsigned)' : 'Your own copies'}</h3>${dropZone(o === 'court' ? 'wcourt' : 'wcopy', o === 'court' ? 'PDFs from the court' : 'your PDFs')}${fs.length ? `<p>${plural(fs.length, 'file')} picked: ${fs.map(f => esc(f.path.split(/[\\/]/).pop())).join(', ')} <button type="button" data-a="w-clearfiles" data-o="${o}">Clear</button></p>` : ''}`;
      }
      h += `<p class="small">Files dropped anywhere on the window go to ${W.src.has('court') && !W.src.has('copy') ? 'court files' : 'your own copies'}${W.src.has('court') && W.src.has('copy') ? ' (open only one of the two to choose)' : ''}.</p></div>`;
    }
    cut('files');
    if (W.src.has('scans')) h += `<div class="box"><h3>Assemble scans into one PDF (last resort)</h3><p>For when there's no email, InfoCon or court file: pick your scanned pages (JPEG or PNG), put them in order, and DOCKET VIEW makes one PDF, one image per page, exactly as scanned. Nothing is straightened, shrunk or resampled. The PDF is labelled your copy, assembled from scans.</p>
      <div class="btnrow"><button type="button" data-a="asm-pick">Pick scanned pages…</button></div>
      ${W.asm.length ? `<ol class="nums">${W.asm.map((p, n) => `<li>${esc(p.split(/[\\/]/).pop())} <button type="button" data-a="asm-up" data-i="${n}" ${n ? '' : 'disabled'}>↑</button><button type="button" data-a="asm-down" data-i="${n}" ${n < W.asm.length - 1 ? '' : 'disabled'}>↓</button><button type="button" data-a="asm-x" data-i="${n}">Take out</button></li>`).join('')}</ol>
      <div class="btnrow"><label>File name <input id="asmname" value="${esc(W.asmName || 'assembled scans.pdf')}"></label><button type="button" class="primary" data-a="asm-go">Make one PDF and add it</button></div>` : ''}
      <p class="small">TIFF scans, straightening, and spotting missing or upside-down pages aren't built yet.${NBY}</p></div>`;
    cut('scans');
    if (W.src.has('paste')) h += `<div class="box"><h3>What / how to add (for Domestic-Relations-Section ie Child-Support dockets)</h3>
      <ol class="nums"><li>Open the DRS docket search in your web browser and sign in: <button type="button" data-a="open-drs">Open the DRS website</button> DOCKET VIEW never sees or keeps your login.</li><li>Open the docket you want.</li><li>Click on the docket text, press <b>Ctrl+A</b> to select it all, then <b>Ctrl+C</b> to copy it.</li><li>Click in the box below and press <b>Ctrl+V</b> to paste.</li></ol>
      <textarea id="paste" rows="9" placeholder="Paste the support docket-index here">${esc(W.paste)}</textarea>
      <p class="small">Older copies: <button type="button" data-a="pick-drs">Load a saved copy…</button> a saved DRS web page, a text file, or a PDF with built-in text. Its text goes into the box above; the file itself stays where it is. A mailed paper copy that was scanned can't be read yet.${NBY}</p>
      <div class="btnrow"><label>Date of this copy <input id="pastedate" type="date" value="${esc(W.pasteDate == null ? now().slice(0, 10) : W.pasteDate)}"></label><label>Docket number <select id="pastedocket"><option value="">Found in the paste</option>${LIST().map(d => `<option ${d === W.pasteDocket ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></label></div>
      <p class="small">Each copy is saved as a dated text file, so copies from different days are compared for discrepancies, like docket-index PDFs. Support lines have no dates of their own, so they're matched by wording and order. Check the date of the copy: it's today for a fresh paste. The real DRS layout hasn't been tried yet, so check the next step closely.</p></div>`;
    cut('paste');
    if (W.src.has('infocon')) h += `<div class="box"><h3>InfoCon${NBY}</h3><p>Fetching files from InfoCon isn't built yet. These are the options it will have:</p>
      <details class="opts" open><summary>InfoCon options</summary><div class="formgrid"><label>Stop after this many minutes <input type="number" value="${W.opt.minutes}" disabled></label><label><input type="checkbox" ${W.opt.missing ? 'checked' : ''} disabled> Only fetch entries with no file yet</label></div>
      <p class="small">InfoCon bills by the minute, so DOCKET VIEW would show the estimated minutes first and stop at the limit. You'd sign in yourself.</p></details></div>`;
    cut('infocon');
    h += W.src.has('court') ? [P.pkg, P.infocon, P.email, P.paste, P.files, P.scans].join('') : [P.pkg, P.infocon, P.email, P.paste, P.scans, P.files].join('');
    const NEW9 = {sfiles: 'Support files (digital)', emerg: 'Emergency order (magisterial district court)', ostate: "Other state's support docket", fed: 'Federal criminal non-payment docket', mdj: 'Magisterial District Court', portal: 'Statewide court web docket sheet', sup: 'Superior Court docket', cwc: 'Commonwealth Court docket', spc: 'Supreme Court docket'};
    Object.keys(NEW9).filter(k => W.src.has(k)).forEach(k => { h += `<div class="box"><h3>${esc(NEW9[k])} ${NBY}</h3><p>Adding files this way isn't built yet. For now, use Court files, added by hand, or Assemble scans.</p></div>`; });
    h += `<div class="btnrow"><button type="button" class="primary" data-a="w-next">Next: see what DOCKET VIEW found</button></div>`;
    return h;
  }
  function mailSummary(r) {
    const pdfs = W.mail.reduce((a, m) => a + m.attachments.filter(x => x.pdf).length, 0);
    W.mailNote = `<div class="box"><p>Looked at ${plural(r.looked_at, 'email')}. ${plural(W.mail.length, 'email')} from ${esc(doms().join(', '))} so far, with ${plural(pdfs, 'PDF attachment')}. Other email was skipped and not kept.</p>${(r.errors || []).map(e => `<p class="warn">${esc(e)}</p>`).join('')}</div>`;
  }
  function addMail(r) { const keys = new Set(W.mail.map(m => m.key)); for (const m of r.found) if (!keys.has(m.key)) W.mail.push(m); mailSummary(r); }

  // ---------- Text reading of scanned pages (Windows' own offline reader). Results are kept beside the files,
  // by each file's SHA-256, so the files never change. Corrections are kept in the same record.
  const OCR = {cache: new Map(), on: true};
  async function sha256(bytes) { const h = await crypto.subtle.digest('SHA-256', bytes); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
  async function ocrRec(sha) {
    if (OCR.cache.has(sha)) return OCR.cache.get(sha);
    let r = null; try { const t = await invoke('ocr_load', {sha}); r = t ? JSON.parse(t) : null; } catch (_) { r = null; }
    if (r) OCR.cache.set(sha, r); return r;
  }
  async function ocrKeep(rec) { OCR.cache.set(rec.sha, rec); await invoke('ocr_save', {sha: rec.sha, data: JSON.stringify(rec)}); }
  // A word Windows' reader may have got wrong: odd characters, letters and digits mixed in a way words rarely are.
  const unsureWord = w => /[^A-Za-z0-9.,;:'"()\/$&%#@!?\-–—§*]/.test(w) || /[A-Za-z][0-9]|[0-9][A-Za-z]/.test(w.replace(/^\d+(st|nd|rd|th)$/i, '').replace(/^[A-Z]{1,4}-?\d+$/, '')) || /^[^A-Za-z0-9]{2,}$/.test(w) || /[|~^]/.test(w);
  // Rebuilds each read line with its spacing, from where its words sit, so the court-printout reader can use it.
  function ocrLines(pg) {
    const ws = pg.lines.flatMap(l => l.words); if (!ws.length) return [];
    const cw = Math.max(1, ws.reduce((a, w) => a + w.w / Math.max(1, w.t.length), 0) / ws.length), x0 = Math.min(...ws.map(w => w.x));
    return pg.lines.map(l => { let t = ''; for (const w of l.words) { const col = Math.round((w.x - x0) / cw); if (t.length < col) t += ' '.repeat(col - t.length); else if (t) t += ' '; t += w.t; } const y = l.words.length ? l.words[0].y : 0; return {text: t.replace(/\s+$/, ''), y, top: y, bottom: y + 10}; });
  }
  const recText = rec => rec.pages.map(pg => rec.fixes && rec.fixes[pg.p] != null ? rec.fixes[pg.p] : pg.text).join('\n\f\n');
  // Reads every page that has no built-in text. Returns the record (kept), or null off Windows.
  async function ocrDoc(doc, sha, name, progress) {
    const old = await ocrRec(sha); if (old && old.done) return old;
    const rec = old || {format: 'docket-view/read-text@1', sha, name, made_at: now(), reader: 'Windows.Media.Ocr', pages: [], fixes: {}};
    for (let p = 1; p <= doc.numPages; p++) {
      if (rec.pages.some(x => x.p === p)) continue;
      const pg = await doc.getPage(p), tc = await pg.getTextContent();
      if (tc.items.reduce((a, it) => a + (it.str || '').trim().length, 0) >= 20) continue; // built-in text is used as it is
      if (progress) progress(`Reading page ${p} of ${doc.numPages} of ${name}…`);
      const vp = pg.getViewport({scale: 2.5}), c = document.createElement('canvas'), cx = c.getContext('2d');
      if (!cx) return null;
      c.width = Math.min(9000, Math.ceil(vp.width)); c.height = Math.min(9000, Math.ceil(vp.height));
      await pg.render({canvasContext: cx, viewport: vp}).promise;
      const png = c.toDataURL('image/png'); c.width = c.height = 0;
      let r; try { r = await invoke('ocr_image', {png}); } catch (e) { rec.error = String(e); if (/only works on Windows|isn't set up/.test(rec.error)) { OCR.on = !/only works/.test(rec.error); return null; } continue; }
      const lines = r.lines.map(l => ({text: l.text, words: l.words}));
      rec.lang = r.lang; rec.pages.push({p, text: lines.map(l => l.text).join('\n'), lines, unsure: lines.flatMap(l => l.words.map(w => w.t)).filter(unsureWord)});
    }
    rec.pages.sort((a, b) => a.p - b.p); rec.done = true; delete rec.error;
    await ocrKeep(rec); return rec;
  }
  async function readPdfBytes(bytes) {
    const sha = await sha256(bytes);
    const doc = await pdfLib().getDocument({data: bytes, isEvalSupported: false, standardFontDataUrl: 'standard_fonts/'}).promise;
    const pages = []; let chars = 0;
    for (let p = 1; p <= doc.numPages; p++) {
      const pg = await doc.getPage(p), vp = pg.getViewport({scale: 1}), tc = await pg.getTextContent();
      chars += tc.items.reduce((a, it) => a + (it.str || '').trim().length, 0);
      pages.push({lines: P.linesFromItems(tc.items, vp.height), width: vp.width, height: vp.height});
    }
    let meta = null; try { meta = await doc.getMetadata(); } catch (_) {}
    let hasText = chars >= 40, ocr = null;
    if (!hasText && OCR.on) {
      try { ocr = await ocrDoc(doc, sha, 'this PDF', m => { if ($('note')) note(m, 4000); }); } catch (_) { ocr = null; }
      if (ocr && ocr.pages.length) {
        for (const pg of ocr.pages) pages[pg.p - 1] = {lines: ocrLines(pg), width: pages[pg.p - 1].width, height: pages[pg.p - 1].height};
        chars = ocr.pages.reduce((a, pg) => a + pg.text.replace(/\s/g, '').length, 0); hasText = chars >= 40;
      }
    }
    let parsed = null;
    if (hasText) { try { parsed = P.parse(pages); } catch (_) { parsed = null; } }
    const text = pages.map(pg => pg.lines.map(l => l.text).join('\n')).join('\n\f\n');
    const inf = (meta && meta.info) || {}, otext = ocr && ocr.pages.length ? recText(ocr) : '';
    return {sha, ocr: !!(ocr && ocr.pages.length), ocrUnsure: ocr ? ocr.pages.reduce((a, pg) => a + pg.unsure.length, 0) : 0, pages: doc.numPages, hasText, parsed, printed: printedDate(meta && meta.info), text: hasText ? (otext || text) : '', maker: [inf.Creator, inf.Producer].filter(Boolean).join(' / ')};
  }
  const ocrNote = it => it.ocr ? ` Read from the scan by Windows' text reader${it.ocrUnsure ? `; ${plural(it.ocrUnsure, 'word')} may be misread` : ''}.` : '';
  async function examine(it) {
    it.sig = it.src === 'mail' ? it.m.sig.sig : it.src === 'pkg' ? (it.p.r.signed && it.f.intact ? 'clerk' : 'bad') : '';
    if (it.sig === 'bad') { it.error = 'The package\'s signature or this file\'s checksum didn\'t check out'; return; }
    if (it.kind === 'none') return;
    if (it.src === 'paste') {
      const r = P.parsePasted(it.text), plain = it.text.split(/\r?\n/).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => x && !/^[-=_*\s]+$/.test(x));
      const dated = r.entries.length && r.entries.length * 2 >= plain.length - r.problems.length;
      it.kind = 'support'; it.entries = dated ? r.entries : plain.map(t => ({date: '', text: t})); it.problems = dated ? r.problems : []; it.count = it.entries.length; it.pdate = W.pasteDate == null ? now().slice(0, 10) : W.pasteDate;
      it.docket = it.docket || ((it.text.match(/\b\d{3,6}-DR-\d{4}\b/i) || [''])[0]).toUpperCase();
      it.dwhy = it.docket ? 'from the paste' : '';
      return;
    }
    try {
      const bytes = new Uint8Array(it.src === 'mail' ? await invoke('mail_att', {key: it.m.key, i: it.a.i}) : it.src === 'pkg' ? await invoke('pkg_file', {path: it.p.path, i: it.f.i}) : await invoke('pdf_read', {path: it.path}));
      Object.assign(it, await readPdfBytes(bytes));
    } catch (e) { it.error = String(e); return; }
    const h = it.parsed && it.parsed.header, hint = it.name + ' ' + (it.m ? it.m.subject + ' ' + it.m.body : '');
    const inN = docketsInName(hint), ds = Object.keys(S.dockets);
    if ((h && h.number) || /PYS511|case detail print/i.test(it.name)) {
      it.kind = 'index';
      it.docket = (h && h.number) || inN[0] || ((hint.match(/\b(?:19|20)\d{2}-\d{1,6}\b/) || [''])[0]);
      it.dwhy = h && h.number ? 'read from the PDF' : it.docket ? 'from the file name or email' : '';
      if (h) { it.caption = h.caption; it.type_printed = h.type_printed; it.filed = h.filed; }
      it.count = it.parsed ? it.parsed.entries.length : 0;
    } else {
      it.kind = 'entries';
      const gen = (hint.match(/\b\d{3,6}-DR-\d{4}\b|\b(?:19|20)\d{2}-\d{1,6}\b/i) || [''])[0].toUpperCase();
      it.docket = inN[0] || gen || (LIST().length === 1 ? LIST()[0] : '');
      it.dwhy = inN.length ? (it.m ? 'docket number in the email or file name' : 'docket number in the file name') : ds.length === 1 ? 'your only docket' : '';
      it.dates = datesInName(hint);
      it.cat = guessCat(hint); it.transcript = it.cat === 'transcript';
      if (it.docket) suggest(it);
    }
    if (it.src === 'pkg') {
      const f = it.f, d = String(it.p.r.docket || '');
      if (f.kind === 'index') { it.kind = 'index'; it.docket = it.docket || d; }
      else { it.kind = 'entries'; it.cat = f.cat || 'filing'; it.docket = d; it.dwhy = 'from the package'; it.pline = f.line || null; it.dates = f.line && f.line.date ? [f.line.date] : (it.dates || []); }
    }
    // Drafts guard: a PDF made in a word processor, from a source with no signature, may be a draft.
    if (it.kind === 'entries' && (it.src === 'file' || (it.src === 'mail' && it.sig === 'none')) && it.origin !== 'office' && /word|libreoffice|openoffice|pages|google docs|wps/i.test(it.maker || '')) it.possibleDraft = true;
    if (it.src === 'file' && (W.opt.kind !== 'auto' || W.opt.docket !== 'auto')) {
      if (W.opt.docket !== 'auto') { it.docket = W.opt.docket; it.dwhy = 'set in the options'; }
      if (W.opt.kind === 'index') it.kind = 'index';
      else if (W.opt.kind !== 'auto') { it.kind = 'entries'; it.cat = W.opt.kind; }
      if (it.kind === 'entries') { it.dates = it.dates || datesInName(it.name); it.line_id = ''; }
    }
  }
  async function wizAnalyze() {
    const items = [];
    const inRange = m => { const d = (m.date || '').slice(0, 10); return (!W.opt.from || !d || d >= W.opt.from) && (!W.opt.to || !d || d <= W.opt.to); };
    for (const m of (W.src.has('email') ? W.mail : []).filter(inRange)) {
      const pdfs = m.attachments.filter(a => a.pdf);
      if (!pdfs.length) items.push({src: 'mail', m, kind: 'none', name: m.subject || '(no subject)'});
      for (const a of pdfs) items.push({src: 'mail', m, a, name: a.name});
    }
    for (const p of (W.src.has('pkg') ? W.pkgs : [])) for (const f of p.r.files) items.push({src: 'pkg', p, f, name: f.name});
    for (const f of W.files.filter(f => clerk() ? f.origin === 'office' : W.src.has(f.origin) || f.origin === 'scan')) items.push({src: 'file', path: f.path, origin: f.origin, name: f.path.split(/[\\/]/).pop()});
    if (W.src.has('paste') && W.paste.trim()) items.push({src: 'paste', name: 'Support docket paste', text: W.paste, docket: W.pasteDocket.trim()});
    screen(WT(), wizStepsBar() + `<div class="box" id="wprog">Reading ${plural(items.length, 'item')} (read only)…</div>`);
    for (let i = 0; i < items.length; i++) { $('wprog').textContent = `Reading ${i + 1} of ${items.length}: ${items[i].name}…`; await examine(items[i]); }
    items.forEach(fixDocket);
    W.items = items;
    previewLines();
    for (const it of items) if (it.kind === 'entries' && it.docket && !it.error) {
      suggest(it);
      if (it.pline) { const hit = linesOf(it.docket).find(l => l.date === it.pline.date && norm(l.text) === norm(it.pline.text)); if (hit) { it.line_id = hit.id; it.why = 'Matched the clerk\'s docket line by date and wording.'; it.unsure = false; } }
    }
  }
  // Works out the docket lines each docket will have once this run's docket-index copies are in, then puts
  // everything back: nothing is saved until Add. The same steps run again, in the same order, on Add.
  function previewLines() {
    W.pre = {};
    const snap = JSON.stringify(S);
    try {
      for (const it of W.items.filter(x => !x.skip && (x.kind === 'index' || x.kind === 'support') && !x.error && onList(x.docket))) {
        const d = it.docket.trim(); ensureDocket(d, it);
        const entries = it.kind === 'support' ? it.entries : (it.count ? it.parsed.entries : []);
        S.index_files.push({docket: d, name: '(preview) ' + it.name, added_at: now(), printed: it.kind === 'support' ? it.pdate : (it.printed || null), has_text: true, lines: entries.length ? assignIds(d, entries.map(e => ({date: e.date, text: e.text}))) : null});
        checkDocket(d);
      }
      for (const d of Object.keys(S.dockets)) W.pre[d] = S.dockets[d].lines || [];
    } finally { S = JSON.parse(snap); }
  }
  function itemRow(it, i) {
    const u = unsureOf(it);
    return `<tr class="${u ? 'red' : ''}${it.skip ? ' skipped' : ''}"><td>${esc(it.name)}${it.src === 'mail' ? `<div class="small">${esc(it.m.subject || '')}</div>` : ''}</td><td>${kindName(it)}</td>${clerk() ? '' : `<td>${esc(srcText(it))}</td><td>${sigBadge(it.sig)}</td>`}
      <td>${it.skip ? 'Skipped' : it.kind === 'none' ? '<span class="small">Kept out: nothing to add</span>' : u ? `<span class="flag">${esc(u)}</span>` : it.kind === 'index' ? (it.hasText ? (it.count ? `${plural(it.count, 'line')} read${it.ocr ? ' <span class="warn">from the scan by Windows\' text reader; its discrepancies are marked worth a look</span>' : ''}` : '<span class="warn">Layout not read</span>') : `<span class="warn">No built-in text: kept and listed, not compared${OCR.on ? '' : ' (reading scans only works on Windows)'}</span>`) : it.kind === 'support' ? `${plural(it.count, 'line')} (copy of ${fmtDate(it.pdate)})${it.problems.length ? ` <span class="warn">(${plural(it.problems.length, 'line')} before any date left out)</span>` : ''}` : esc(it.why || '')}</td>
      <td>${it.kind === 'none' ? '' : `<button type="button" data-a="w-skip" data-i="${i}">${it.skip ? 'Include' : 'Skip'}</button>`}${otherOf(it) && !it.skip && INST.paid ? ` <button type="button" data-a="${it.src === 'file' ? 'inst-file' : 'inst-go'}" data-i="${otherOf(it).i}" data-p="${esc(it.path || '')}">${it.src === 'file' ? 'File it in ' : 'Switch to '}${esc(otherOf(it).name)}</button>` : ''}</td></tr>`;
  }
  function wizStep2() {
    const rows = W.items.map((it, i) => [it, i]);
    const sure = rows.filter(([it]) => !unsureOf(it)), unsure = rows.filter(([it]) => unsureOf(it));
    const byD = {}; sure.forEach(r => { const d = r[0].kind === 'none' ? 'Emails with nothing to add' : r[0].docket; (byD[d] = byD[d] || []).push(r); });
    const head = clerk() ? '<tr><th>File</th><th>Kind</th><th>Status</th><th></th></tr>' : '<tr><th>File</th><th>Kind</th><th>Source</th><th>Signature</th><th>Status</th><th></th></tr>';
    let h = `<p>DOCKET VIEW found ${plural(W.items.filter(it => it.kind !== 'none').length, 'item')} to add${W.mail.length ? ` in ${plural(W.mail.length, 'county email')}` : ''}. ${unsure.length ? `${plural(unsure.length, 'item needs', 'items need')} you in the next step.` : 'Nothing needs checking.'}</p>`;
    for (const d of Object.keys(byD).sort()) h += `<h3>${esc(d)}</h3><table>${head}${byD[d].map(([it, i]) => itemRow(it, i)).join('')}</table>`;
    if (unsure.length) h += `<h3 class="flag">Not sure yet</h3><table>${head}${unsure.map(([it, i]) => itemRow(it, i)).join('')}</table>`;
    if (!clerk()) h += `<p class="small">Signature: ✓ Signed means DOCKET VIEW checked the county's signature itself. ◐ means it couldn't, often because the county has since changed its key, but Gmail recorded a pass when the email arrived, which is weaker proof. ✕ means no county signature, so the file is kept as your copy, never labelled official.</p>`;
    h += `<div class="btnrow"><button type="button" class="primary" data-a="w-to3">Next: check and link</button><button type="button" data-a="w-back">Back</button></div>`;
    return h;
  }
  function wizStep3() {
    const ds = clerk() ? [...new Set([...LIST(), ...Object.keys(S.dockets), ...W.items.map(x => x.docket).filter(Boolean)])].sort() : LIST();
    const list = W.items.map((it, i) => [it, i]).filter(([it]) => !it.skip && it.kind !== 'none' && (unsureOf(it) || it.unsure || it.checked));
    let h = '<p>Only what DOCKET VIEW isn\'t sure of is shown here. Everything else is matched already, with the reason shown in the next step.</p>';
    if (!list.length) h += '<div class="box ok">Nothing needs checking.</div>';
    for (const [it, i] of list) {
      it.checked = true;
      const u = unsureOf(it);
      h += `<div class="grp${u ? ' red' : ''}"><h3>${esc(it.name)} ${sigBadge(it.sig)}</h3>${u ? `<p class="flag">${esc(u)}</p>` : `<p class="ok">${esc(it.why || 'Linked.')}</p>`}
        ${it.sig === 'none' ? '<p>No county signature, so this file is kept as <b>your copy</b>, never labelled official.</p>' : ''}
        <div class="btnrow">${it.src === 'paste' ? '' : `<label>Kind <select data-wi="${i}" data-f="kind">${[['index', 'Docket-Indexes'], ['cif', 'Confidential information form'], ['sealed', 'Sealed files'], ['filing', 'Filings'], ['subpoena', 'Delivered subpoenas'], ['transcript', 'Transcripts'], ['service', 'Service proof'], ['notice', 'Notice proof'], ['other', 'Other'], ['cdf', 'Confidential document form']].map(([v, t]) => `<option value="${v}" ${(it.kind === 'index' ? 'index' : it.cat || 'filing') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`}
        <label>Docket <select data-wi="${i}" data-f="docket"><option value="">Pick…</option>${ds.map(d => `<option ${d === it.docket ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select>${it.docket && !onList(it.docket) ? ` <span class="small">(found: ${esc(it.docket)})</span>` : ''}</label>
        ${it.kind === 'entries' && linesOf(it.docket).length ? `<label>Docket line <select data-wi="${i}" data-f="line">${lineOptions(it.docket, it.line_id, it.dates || [])}</select></label>` : ''}
        ${it.possibleDraft ? `<button type="button" data-a="w-notdraft" data-i="${i}">${it.notDraft ? 'Undo: it may be a draft' : 'It\'s the filed copy, not a draft'}</button>` : ''}
        <button type="button" data-a="w-skip" data-i="${i}">Skip this file</button>${it.src === 'mail' ? ` <button type="button" data-a="w-openatt" data-i="${i}">Look at the PDF</button>` : it.src === 'file' ? '' : ''}</div></div>`;
    }
    h += `<p class="small">Linking one file to lines in two dockets isn't built yet.${NBY}</p>`;
    h += `<div class="btnrow"><button type="button" class="primary" data-a="w-to4">Next: preview</button><button type="button" data-a="w-back">Back</button></div>`;
    return h;
  }
  const folderOf = d => String(d).trim().replace(/[^A-Za-z0-9-]/g, '_');
  function destOf(it) { return `${LIB.dir}\\${folderOf(it.docket)}\\${it.kind === 'entries' ? 'docket-entries' : 'docket-index'}\\${it.src === 'paste' ? it.pname : it.name}`; }
  function wizStep4() {
    const go = W.items.filter(goes), left = W.items.filter(it => !it.skip && it.kind !== 'none' && unsureOf(it));
    W.items.filter(it => it.src === 'paste').forEach(it => { it.pname = `${folderOf(it.docket || 'support')} support docket ${fmtDate(it.pdate).replace(/\//g, '-')} (saved ${stampNow()}).txt`; });
    let h = `<p>DOCKET VIEW will do exactly this. Nothing in your mailbox or your own folders is changed: your files are only read.</p>
      <table><tr><th>File</th><th>Copied to (name unchanged)</th><th>Linked to</th>${clerk() ? '' : '<th>Label</th>'}</tr>${go.map(it => {
        const l = it.kind === 'entries' ? linesOf(it.docket).find(x => x.id === it.line_id) : null;
        return `<tr><td>${esc(it.name)}</td><td class="mono small">${esc(destOf(it))}</td><td>${it.kind === 'index' ? `A docket-index copy of ${esc(it.docket)}. ${S.dockets[it.docket] ? 'The discrepancy check runs again with the other copies.' : 'This adds docket ' + esc(it.docket) + ' to DOCKET VIEW.'}` : it.kind === 'support' ? `Support docket-index of ${esc(it.docket)}, copy of ${fmtDate(it.pdate)}, ${plural(it.count, 'line')}. ${S.dockets[it.docket] ? 'Compared with your earlier pastes.' : 'This adds docket ' + esc(it.docket) + '.'}` : `${esc(it.docket)} line <span class="mono">${esc(l.id)}</span>, ${fmtDate(l.date)}: ${esc(l.text.slice(0, 80))}<div class="small">${esc(it.why || '')}</div>`}</td>${clerk() ? '' : `<td>${esc(LABEL[labelOf(it)])}</td>`}</tr>`;
      }).join('')}</table>
      ${W.items.some(it => it.src === 'mail' && goes(it)) ? `<p class="small">Every file from an email keeps the whole original email and its signature check, in <span class="mono">${esc(LIB.dir)}\\(docket number)\\source-emails\\</span>.</p>` : ''}
      ${(n => n ? `<p class="warn">Unsure: ${plural(n, 'line')} suggested by date, please check each.</p>` : '')(go.filter(it => it.kind === 'entries' && !it.checked && /date/i.test(it.why || '') && !/Matched the clerk/.test(it.why || '')).length)}
      ${left.length ? `<p class="warn">${plural(left.length, 'file')} still need${left.length === 1 ? 's' : ''} checking and won't be added: ${left.map(it => esc(it.name)).join(', ')}.</p>` : ''}
      <p class="small">If a different file with the same name is already in that folder, nothing is written over it: the earlier one moves to an <span class="mono">Earlier versions</span> folder beside it, named with today's date. Everything done goes into the Activity history.</p>
      <div class="btnrow"><button type="button" class="primary" data-a="w-import" ${go.length ? '' : 'disabled'}>Add ${plural(go.length, 'item')} to DOCKET VIEW</button><button type="button" data-a="w-back">Back</button></div>`;
    return h;
  }
  function ensureDocket(d, it) {
    if (!S.dockets[d]) S.dockets[d] = {docket: d, short: P.shortOf(d), next_id: 1, known: [], lines: [], mismatches: []};
    const D = S.dockets[d];
    if (it.caption && !D.caption) D.caption = it.caption;
    if (it.kind === 'support' && !D.type) D.type = 'Support';
    if (it.type_printed && !D.type) D.type = it.type_printed.replace(/\b\w/g, c => c.toUpperCase()).replace(/\B\w+/g, w => w.toLowerCase());
    if (it.filed && !D.filed) D.filed = it.filed;
    return D;
  }
  async function wizImport() {
    const log = [], touched = new Set();
    const order = W.items.filter(goes).sort((a, b) => (a.kind === 'entries') - (b.kind === 'entries'));
    S.texts = S.texts || {};
    for (const it of order) {
      const d = it.docket.trim();
      try {
        const res = it.src === 'file' ? await invoke('file_add', {docket: d, kind: it.kind, src: it.path})
          : it.src === 'pkg' ? await invoke('pkg_import', {path: it.p.path, i: it.f.i, docket: d, kind: it.kind})
          : it.src === 'mail' ? await invoke('mail_import', {key: it.m.key, i: it.a.i, docket: d, kind: it.kind})
          : await invoke('support_save', {docket: d, name: it.pname, text: it.text});
        const source = {how: it.src, label: labelOf(it), office: it.m ? (it.m.from_name || it.m.from) : null, from: it.m ? it.m.from : null, subject: it.m ? it.m.subject : null, email_date: it.m ? it.m.date : null, eml: res.eml || res.package || null, signature: it.m ? it.m.sig : it.src === 'pkg' ? {fingerprint: it.p.r.fingerprint, signed: it.p.r.signed} : null};
        if (clerk() && !LIST().includes(d)) S.setup_dockets = [...LIST(), d];
        const got = res.status === 'copied' ? `Saved "${res.name}" to ${res.dest} (read back: identical)` : `"${res.name}" was already in ${res.dest}`;
        if (it.kind === 'entries') {
          S.entry_files = S.entry_files.filter(f => !(f.docket === d && f.name === res.name));
          const l = (S.dockets[d].lines || []).find(x => x.id === it.line_id);
          S.entry_files.push({docket: d, folder: folderOf(d), name: res.name, dest: res.dest, sha256: res.sha256, bytes: res.bytes, added_at: now(), ocr: !!it.ocr, line_id: it.line_id, why: it.checked ? 'Picked or confirmed by you.' : (it.why || ''), draft_check: it.possibleDraft ? 'Made in a word processor; you confirmed it is the filed copy, not a draft.' : null, transcript_line_id: it.tline_id || null, cat: it.cat || 'filing', transcript: it.cat === 'transcript', source});
          if (it.text) S.texts[`${d}|entries|${res.name}`] = it.text.slice(0, 400000);
          if (res.earlier) { const f2 = S.entry_files.find(f => f.docket === d && f.name === res.name); f2.earlier = [...(f2.earlier || []), res.earlier]; log.push(`A different file named "${res.name}" was already there, so the earlier one was kept in ${res.earlier}.`); }
          log.push(`${got} as ${(CATS[it.cat] || 'Filing').toLowerCase()}; linked to ${d} line ${l ? l.id : it.line_id}. Label: ${LABEL[source.label]}.`);
        } else {
          ensureDocket(d, it);
          const entries = it.kind === 'support' ? it.entries : (it.count ? it.parsed.entries : []);
          S.index_files = S.index_files.filter(f => !(f.docket === d && f.name === res.name));
          S.index_files.push({docket: d, folder: folderOf(d), name: res.name, dest: res.dest, sha256: res.sha256, bytes: res.bytes, added_at: now(), printed: it.kind === 'support' ? it.pdate : (it.printed || null), has_text: it.kind === 'support' || !!it.hasText, ocr: !!it.ocr, pages: it.pages || null, lines: entries.length ? assignIds(d, entries.map(e => ({date: e.date, text: e.text}))) : null, source});
          if (res.earlier) log.push(`A different file named "${res.name}" was already there, so the earlier one was kept in ${res.earlier}.`);
          log.push(`${got} as a ${it.kind === 'support' ? 'support docket-index paste' : 'docket-index copy'} of ${d}. Label: ${LABEL[source.label]}.`);
          touched.add(d);
        }
      } catch (e) { log.push(`Didn't add "${it.name}": ${e}`); }
    }
    if (W.src.has('email')) {
      S.mail_log = S.mail_log || []; let n = 0;
      for (const m of W.mail) { const e = mailEvent(m); if (e && !S.mail_log.some(x => x.key === e.key)) { S.mail_log.push(e); n++; } }
      if (n) log.push(`Noted ${plural(n, 'county email')} about costs or transcripts in Costs.`);
    }
    for (const d of touched) {
      const before = (S.dockets[d].mismatches || []).length, mm = checkDocket(d);
      log.push(`Compared the copies of docket ${d}: ${mm.length ? plural(mm.length, 'discrepancy', 'discrepancies') : 'no discrepancies'}${mm.length !== before ? ` (was ${before})` : ''}. ${S.dockets[d].current_to ? `Current to ${fmtDate(S.dockets[d].current_to)}.` : ''}`);
    }
    await save(log); await refreshDisk();
    W.done = log.map(x => `<p>${esc(x)}</p>`).join(''); W.pre = null;
    showWizard();
  }
  const doms = () => W.opt.domains.split(/[,\s]+/).map(x => x.trim()).filter(Boolean);
  // A dated, plain-text list of what changed between docket-index copies, for your record of court fixes.
  async function fixLog(d) {
    const D = S.dockets[d], mm = D.mismatches || [];
    const groups = {}; mm.forEach(m => { const k = m.older + '\n' + m.newer; (groups[k] = groups[k] || []).push(m); });
    const vs = S.index_files.filter(f => f.docket === d);
    let t = `COURT-FIX LOG, DOCKET ${d}\n${D.caption || ''}\nMade by DOCKET VIEW on ${fmtDate(now().slice(0, 10))}.\n\nWhat changed in the docket-index between copies. Each copy is compared with the next newer one.\nNew lines at the end of a newer copy aren't listed.\n\nCopies compared:\n${vs.map(f => `  ${f.name} (copy of ${fmtDate(f.printed)}, ${LABEL[(f.source && f.source.label) || 'file'] || ''})`).join('\n')}\n`;
    for (const [k, ms] of Object.entries(groups)) {
      const [a, b] = k.split('\n');
      t += `\n==== Between ${a}\n     and     ${b}\n`;
      ms.forEach((m, n) => { t += `\n${n + 1}. ${KIND[m.kind]}${m.unsure ? ' (worth a look, not sure)' : ''}, DOCKET VIEW line ${m.id}\n   ${m.why}\n${m.old ? `   Older copy: ${fmtDate(m.old.date)}  ${m.old.text}\n` : ''}${m.new ? `   Newer copy: ${fmtDate(m.new.date)}  ${m.new.text}\n` : ''}`; });
    }
    if (!mm.length) t += '\nNo discrepancies found.\n';
    const path = await invoke('export_write', {name: `Court-fix log ${folderOf(d)} ${stampNow()}.txt`, html: t});
    await save(`Exported the court-fix log of docket ${d} (${plural(mm.length, 'item')}) to ${path}.`);
    note(`Saved and opened: ${path}`, 8000);
  }
  // Phone sync: a file the Android viewer can load. Pairing over Wi-Fi isn't built yet.
  function showPhone(msg) {
    const nl = Object.values(S.dockets).reduce((a, D) => a + (D.lines || []).length, 0);
    screen('Phone sync', `${msg || ''}<div class="box"><h3>Export for the phone</h3><p>DOCKET VIEW writes one .dvphone file with this instance's dockets, docket lines, tags, labels and the list of files (${plural(Object.keys(S.dockets).length, 'docket')}, ${plural(nl, 'line')}). The files themselves aren't in it yet.${NBY} It's saved in <span class="mono">${esc(LIB.dir)}\\Plain text export\\</span>. Copy it to your phone by USB or cloud drive.</p>
      <p>Loading a .dvphone file in the Android viewer isn't built yet.${NBY}</p>
      <div class="btnrow"><button type="button" class="primary" data-a="phone-export">Export for the phone</button></div></div>
      <div class="box"><h3>Link to PC${NBY}</h3><p>Pairing the phone with this PC over your home Wi-Fi, by scanning a code shown here, so the phone stays up to date by itself, isn't built yet.</p></div>`);
    screenFor = 'phone';
  }
  async function phoneExport() {
    const body = JSON.stringify({format: 'docket-view/phone@1', made_at: now(), mode: S.mode || 'client', dockets: Object.fromEntries(Object.entries(S.dockets).map(([d, D]) => [d, {caption: D.caption || '', type: D.type || '', current_to: D.current_to || null, lines: D.lines || [], mismatches: D.mismatches || []}])), line_tags: S.line_tags, files: S.entry_files.map(f => ({docket: f.docket, name: f.name, line_id: f.line_id, cat: catOf(f), label: (f.source && f.source.label) || 'file', sha256: f.sha256})), hearings: hearingsAhead().filter(h => (S.hearing_ok || {})[h.key] === 'yes')});
    const path = await invoke('export_write', {name: `DOCKET VIEW for phone ${stampNow()}.dvphone`, html: body});
    await save(`Exported this instance for the phone: ${path}.`);
    showPhone(`<div class="box ok">Saved: <span class="mono">${esc(path)}</span></div>`);
  }
  async function exportAsk(d) {
    const fs = [...S.index_files.filter(f => f.docket === d).map(f => ['index', f]), ...S.entry_files.filter(f => f.docket === d).map(f => ['entries', f])];
    let key = null; try { key = await invoke('clerk_key', {make: false}); } catch (_) {}
    $('ipreview').innerHTML = `<div class="box"><h3>Party copy of docket ${esc(d)}</h3><p>DOCKET VIEW makes one package file with ${plural(fs.length, 'file')}: every docket-index copy and every filing of this docket, plus a list of them with each file's fingerprint (SHA-256), signed with this office's key. Anyone's DOCKET VIEW can check that nothing in it was changed.</p>
      <p>${key ? `Signed with this office's key <b class="mono">${esc(key.fingerprint)}</b>.` : '<b class="warn">This instance has no clerk key, so it can\'t sign yet.</b> Make a new key or import this office\'s key in the Clerk key section at the bottom of this page first.'} It's saved in <span class="mono">${esc(LIB.dir)}\\Packages for parties\\</span>. Nothing else changes.</p>
      <div class="btnrow"><button type="button" class="primary" data-a="w-export-go" data-d="${esc(d)}" ${fs.length && key ? '' : 'disabled'}>Make the package</button><button type="button" data-a="w-export-no">Cancel</button></div></div>`;
    $('ipreview').scrollIntoView && $('ipreview').scrollIntoView({block: 'nearest'});
  }
  async function pubAsk(d) {
    const fs = [...S.index_files.filter(f => f.docket === d && S.public.includes(`index|${d}|${f.name}`)), ...S.entry_files.filter(f => f.docket === d && S.public.includes(`entries|${d}|${f.name}`) && !CONF_CATS.includes(catOf(f)))];
    $('ipreview').innerHTML = `<div class="box"><h3>Public copy of docket ${esc(d)}</h3><p>DOCKET VIEW makes one package file with only the ${plural(fs.length, 'file')} you ticked as public:</p><ul>${fs.map(f => `<li>${esc(f.name)}</li>`).join('')}</ul>
      <p>${W.ck ? `Signed with this office's key <b class="mono">${esc(W.ck.fingerprint)}</b>.` : '<b class="warn">This instance has no clerk key, so it can\'t sign yet.</b> Make or import one in the Clerk key section at the bottom of this page.'} It's saved in <span class="mono">${esc(LIB.dir)}\\Packages for parties\\</span>. Nothing else changes.</p>
      <div class="btnrow"><button type="button" class="primary" data-a="pub-export-go" data-d="${esc(d)}" ${fs.length && W.ck ? '' : 'disabled'}>Make the public copy</button><button type="button" data-a="w-export-no">Cancel</button></div></div>`;
    window.scrollTo && window.scrollTo(0, 0);
  }
  async function exportGo(d, pub) {
    const line = f => { const l = (S.dockets[d] && S.dockets[d].lines || []).find(x => x.id === f.line_id); return l ? {id: l.id, date: l.date, text: l.text} : null; };
    const ok = (k, f) => !pub || ((S.public || []).includes(`${k}|${d}|${f.name}`) && !(k === 'entries' && CONF_CATS.includes(catOf(f))));
    const files = [...S.index_files.filter(f => f.docket === d && ok('index', f)).map(f => ({kind: 'index', name: f.name, printed: f.printed || null, copy: pub ? 'public' : 'party'})), ...S.entry_files.filter(f => f.docket === d && ok('entries', f)).map(f => ({kind: 'entries', name: f.name, cat: catOf(f), line: line(f), copy: pub ? 'public' : 'party'}))];
    try {
      const path = await invoke('clerk_export', {docket: d, files, stamp: stampNow()});
      W.key = await invoke('clerk_key', {make: false});
      S.last_export = now();
      await save(`Made a ${pub ? 'public' : 'party'} copy of docket ${d} (${plural(files.length, 'file')}), signed with key ${W.key.fingerprint}: ${path}.`);
      $('ipreview').innerHTML = `<div class="box ok"><p>Done. The package is saved at <span class="mono">${esc(path)}</span>.</p><p>Signed with this office's key <b class="mono">${esc(W.key.fingerprint)}</b>. Publish this fingerprint so parties can match it.</p><div class="btnrow"><button type="button" data-folder="|">Open DOCKET VIEW's folder</button></div></div>`;
    } catch (e) { $('ipreview').innerHTML = `<div class="box bad">${esc(String(e))}</div>`; }
  }
  async function wizDrop(paths) {
    keepInputs();
    const mail = paths.filter(p => /\.(eml|mbox)$/i.test(p)), pdf = paths.filter(p => /\.pdf$/i.test(p)), pkg = paths.filter(p => /\.dvpkg$/i.test(p)), word = paths.filter(p => /\.(docx?|odt|rtf|pages|wpd)$/i.test(p)), other = paths.length - mail.length - pdf.length - pkg.length - word.length;
    if (word.length) note(`${plural(word.length, 'Word file')} left out: ${word.map(p => p.split(/[\\/]/).pop()).join(', ')}. Word files are treated as drafts, and drafts are never added as filings.`, 9000);
    if (clerk()) {
      if (W.done || W.step !== 1) wizClear();
      for (const p of pdf) if (!W.files.some(f => f.path === p)) W.files.push({path: p, origin: 'office'});
      if (other + mail.length + pkg.length) note('In Clerk mode only PDF files are taken.', 6000);
      if (!pdf.length) return showWizard();
      await wizAnalyze(); W.step = W.items.some(it => !it.skip && it.kind !== 'none' && unsureOf(it)) ? 3 : 4; showWizard(); return;
    }
    for (const p of pkg) { try { const r = await invoke('pkg_read', {path: p}); if (!W.pkgs.some(x => x.path === p)) W.pkgs.push({path: p, r}); W.src.add('pkg'); } catch (e) { note(String(e), 8000); } }
    if (W.step !== 1 || W.done) { wizClear(); }
    if (mail.length) { W.src.add('email'); W.how = 'eml'; showWizard(); $('mailres').innerHTML = '<div class="box">Reading the emails (read only) and checking signatures…</div>'; addMail(await invoke('mail_read_files', {paths: mail, domains: doms()})); }
    if (pdf.length) {
      const o = W.dropOrigin || (W.src.has('court') && !W.src.has('copy') ? 'court' : 'copy'); W.dropOrigin = null; W.src.add(o);
      for (const p of pdf) if (!W.files.some(f => f.path === p)) W.files.push({path: p, origin: o});
      if (o === 'copy' && !W.src.has('court')) note('Dropped PDFs were added as your own copies. To add them as court files instead, open "Court files, added by hand" and drop them there.', 8000);
    }
    showWizard();
    if (other) note(`${plural(other, 'file')} skipped: only PDF, .eml, .mbox and .dvpkg files can be added.`);
  }

  const keepInputs = () => { if ($('o-domains')) { W.opt.domains = $('o-domains').value; W.opt.from = $('o-from').value; W.opt.to = $('o-to').value; } if ($('o-kind')) { W.opt.kind = $('o-kind').value; W.opt.docket = $('o-docket').value; } if ($('paste')) { W.paste = $('paste').value; W.pasteDate = $('pastedate').value; } if ($('pastedocket')) W.pasteDocket = $('pastedocket').value; };
  async function wizClick(a, t) {
    keepInputs();
    const i = +t.dataset.i;
    if (a === 'w-list') await wizSaveList();
    else if (a === 'w-list-no') { W.editList = false; showWizard(); }
    else if (a === 'w-editlist') { W.editList = true; showWizard(); }
    else if (a === 'w-area') { W.area = t.dataset.v; showWizard(); }
    else if (a === 'w-src') { const k = t.dataset.s; W.src.has(k) ? W.src.delete(k) : W.src.add(k); showWizard(); }
    else if (a === 'w-how') { W.how = t.dataset.h; showWizard(); }
    else if (a === 'pick-mail') { const r = await T.dialog.open({multiple: true, directory: false, filters: [{name: 'Saved emails', extensions: ['eml', 'EML', 'mbox', 'MBOX']}]}); const ps = r ? [].concat(r).map(x => typeof x === 'string' ? x : x.path) : []; if (ps.length) await wizDrop(ps); }
    else if (a === 'pick-wcourt' || a === 'pick-wcopy') { const ps = await pickPdfs(); if (ps.length) { W.dropOrigin = a === 'pick-wcourt' ? 'court' : 'copy'; await wizDrop(ps); } }
    else if (a === 'w-clearfiles') { W.files = W.files.filter(f => f.origin !== t.dataset.o); showWizard(); }
    else if (a === 'imap-go') {
      const args = {host: $('imaphost').value, user: $('imapuser').value, password: $('imappass').value, mailbox: $('imapbox').value, domains: doms()};
      if (!args.user.trim() || !args.password.trim()) { note('Type your email address and the app password.'); return; }
      t.disabled = true; $('mailres').innerHTML = '<div class="box">Reading your mailbox (read only) and checking signatures. This can take a few minutes…</div>';
      try { addMail(await invoke('mail_imap', args)); await save(`Looked for county email in ${args.user.trim()} (${args.mailbox}), read-only: found ${plural(W.mail.length, 'county email')}. The app password wasn't kept.`); } catch (e) { W.mailNote = `<div class="box bad">${esc(String(e))}</div>`; }
      showWizard();
    }
    else if (a === 'pick-drs') {
      const r = await T.dialog.open({multiple: false, directory: false, filters: [{name: 'Saved DRS copy', extensions: ['htm', 'html', 'txt', 'pdf', 'HTM', 'HTML', 'TXT', 'PDF']}]});
      const path = r && (typeof r === 'string' ? r : r.path); if (!path) return;
      let text = '';
      if (/\.pdf$/i.test(path)) {
        const doc = await pdfLib().getDocument({data: new Uint8Array(await invoke('pdf_read', {path})), isEvalSupported: false, standardFontDataUrl: 'standard_fonts/'}).promise;
        for (let p = 1; p <= doc.numPages; p++) { const pg = await doc.getPage(p), vp = pg.getViewport({scale: 1}); text += P.linesFromItems((await pg.getTextContent()).items, vp.height).map(l => l.text).join('\n') + '\n'; }
        if (text.replace(/\s/g, '').length < 40) {
          note('That PDF is a scan, so Windows\' text reader is reading it…', 8000);
          const bytes = new Uint8Array(await invoke('pdf_read', {path})), rec = await ocrDoc(doc, await sha256(bytes), path.split(/[\\/]/).pop(), m => note(m, 4000));
          if (!rec || !rec.pages.length) { note('That PDF is a scan, and it couldn\'t be read on this PC.' + (rec && rec.error ? ' ' + rec.error : ''), 9000); return; }
          text = recText(rec); W.pasteOcr = true;
        }
      } else {
        const raw = await invoke('text_read', {path});
        if (/<html|<body|<table/i.test(raw)) { const d = new DOMParser().parseFromString(raw, 'text/html'); d.querySelectorAll('script,style').forEach(x => x.remove()); d.querySelectorAll('br,p,div,tr,li,h1,h2,h3').forEach(x => x.append('\n')); text = d.body ? d.body.textContent : raw; }
        else text = raw;
      }
      W.paste = text.split(/\r?\n/).map(x => x.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(Boolean).join('\n'); W.pasteDate = ''; W.src.add('paste');
      showWizard(); note(W.pasteOcr ? 'Read from the scan. Check the text in the box for misread words, then enter the date of that copy.' : 'Loaded. Now enter the date of that copy.', 9000);
    }
    else if (a === 'open-drs') { try { await T.opener.openUrl(DRS_URL); } catch (e) { note(String(e)); } }
    else if (a === 'w-next') {
      const any = W.files.some(f => f.origin === 'scan') || (clerk() && W.files.some(f => f.origin === 'office')) || (W.src.has('pkg') && W.pkgs.length) || (W.src.has('email') && W.mail.length) || W.files.some(f => W.src.has(f.origin)) || (W.src.has('paste') && W.paste.trim());
      if (!any) { note('Nothing to look at yet: drop files, load email or paste a support docket first.', 6000); return; }
      await wizAnalyze(); W.step = 2; showWizard(); }
    else if (a === 'w-to3') { W.step = 3; showWizard(); }
    else if (a === 'w-to4') { W.step = 4; showWizard(); }
    else if (a === 'w-back') { W.step = Math.max(1, W.step - 1); showWizard(); }
    else if (a === 'w-notdraft') { W.items[i].notDraft = !W.items[i].notDraft; showWizard(); }
    else if (a === 'w-skip') { W.items[i].skip = !W.items[i].skip; showWizard(); }
    else if (a === 'w-openatt') note('Opening a PDF before it\'s added isn\'t built yet. Its name and email are shown above.');
    else if (a === 'w-import') { t.disabled = true; await wizImport(); }
    else if (a === 'w-again') { wizClear(); showWizard(); }
    else if (a === 'pick-pkg') { const r = await T.dialog.open({multiple: true, directory: false, filters: [{name: 'DOCKET VIEW package', extensions: ['dvpkg']}]}); const ps = r ? [].concat(r).map(x => typeof x === 'string' ? x : x.path) : []; if (ps.length) await wizDrop(ps); }
    else if (a === 'pick-woffice') { const ps = await pickPdfs(); if (ps.length) await wizDrop(ps); }
    else if (a === 'w-trust') { const p = W.pkgs[i]; S.trusted_keys = [...new Set([...(S.trusted_keys || []), p.r.fingerprint])]; await save(`You matched the clerk key ${p.r.fingerprint} to the one the office published.`); showWizard(); }
    else if (a === 'asm-pick') { const r = await T.dialog.open({multiple: true, directory: false, filters: [{name: 'Scanned pages', extensions: ['jpg', 'jpeg', 'png', 'JPG', 'JPEG', 'PNG']}]}); const ps = r ? [].concat(r).map(x => typeof x === 'string' ? x : x.path) : []; W.asm.push(...ps.filter(p => !W.asm.includes(p))); showWizard(); }
    else if (a === 'asm-up' || a === 'asm-down') { const j = a === 'asm-up' ? i - 1 : i + 1; [W.asm[i], W.asm[j]] = [W.asm[j], W.asm[i]]; W.asmName = $('asmname') ? $('asmname').value : W.asmName; showWizard(); }
    else if (a === 'asm-x') { W.asm.splice(i, 1); showWizard(); }
    else if (a === 'asm-go') {
      let name = ($('asmname').value || 'assembled scans.pdf').trim().replace(/[\\/:*?"<>|]/g, '_'); if (!/\.pdf$/i.test(name)) name += '.pdf';
      t.disabled = true;
      try { const path = await invoke('assemble_pdf', {paths: W.asm, name}); W.files.push({path, origin: 'scan'}); W.src.add('scan'); await save(`Assembled ${plural(W.asm.length, 'scanned page')} into one PDF, ${name}, waiting to be added.`); W.asm = []; W.asmName = ''; note('Made the PDF. It now waits with your other files: press Next.', 7000); }
      catch (e) { note(String(e), 9000); }
      showWizard();
    }
    else if (a === 'w-export') await exportAsk(t.dataset.d);
    else if (a === 'chk-pick') await checkPick();
    else if (a === 'inst-config') { proseReset(); await showInstances(); }
    else if (a === 'pub-export') await pubAsk(t.dataset.d);
    else if (a === 'pub-export-go') { t.disabled = true; await exportGo(t.dataset.d, true); }
    else if (a === 'w-export-no') $('ipreview').innerHTML = '<div class="box">Cancelled. No package was made.</div>';
    else if (a === 'ck-make') { try { W.ck = await invoke('clerk_key', {make: true}); W.ckMsg = `<p class="ok">Made. New fingerprint ${esc(W.ck.fingerprint)}.</p>`; await save(`Made a new clerk signing key, fingerprint ${W.ck.fingerprint}.`); } catch (e) { W.ckMsg = `<p class="bad">${esc(String(e))}</p>`; } showClerkExport(); }
    else if (a === 'ck-export') {
      const p1 = $('ckpass').value, p2 = $('ckpass2').value;
      if (p1 !== p2) { note('The two passphrases don\'t match.'); return; }
      try { const path = await invoke('clerk_key_export', {passphrase: p1, stamp: stampNow()}); W.ckMsg = `<p class="ok">Saved the locked key at <span class="mono">${esc(path)}</span>.</p>`; await save(`Exported the clerk key, locked with a passphrase, to ${path}.`); } catch (e) { W.ckMsg = `<p class="bad">${esc(String(e))}</p>`; }
      showClerkExport();
    }
    else if (a === 'ck-import') {
      const r = await T.dialog.open({multiple: false, directory: false, filters: [{name: 'DOCKET VIEW clerk key', extensions: ['dvclerkkey']}]});
      const path = r && (typeof r === 'string' ? r : r.path); if (!path) return;
      const pass = $('ckin') ? $('ckin').value : ''; if (!pass) { note('Type the key file\'s passphrase first.'); return; }
      try { const k = await invoke('clerk_key_import', {path, passphrase: pass}); W.ck = await invoke('clerk_key', {make: false}); W.ckMsg = `<p class="ok">Imported. Fingerprint ${esc(k.fingerprint)}.</p>`; await save(`Imported the clerk key with fingerprint ${k.fingerprint}.`); } catch (e) { W.ckMsg = `<p class="bad">${esc(String(e))}</p>`; }
      showClerkExport();
    }
    else if (a === 'w-export-go') { t.disabled = true; await exportGo(t.dataset.d); }
    else if (a === 'w-addkind') { const k = t.dataset.k; wizClear(); W.src = new Set(['court']); W.opt.kind = k; W.opt.docket = t.dataset.d; W.optOpen = 'files'; showWizard(); window.scrollTo(0, 0); }
    else if (a === 'inst-ren') { W.ren = i; await showInstances(); }
    else if (a === 'inst-ren-x') { W.ren = null; await showInstances(); }
    else if (a === 'inst-ren-go') {
      const n = $('renname').value.trim(), old = (INST.list.find(x => x.i === i) || {}).name;
      try { await invoke('instance_rename', {i, name: n}); W.ren = null; await save(`Renamed the instance "${old}" to "${n}". Its folder didn't change.`); note(`Renamed to "${n}".`); } catch (e) { note(String(e), 8000); }
      await showInstances();
    }
    else if (a === 'inst-go') { await invoke('instance_switch', {i}); location.reload(); }
    else if (a === 'inst-file') { localStorage.setItem('dv.pending', JSON.stringify({i, paths: [t.dataset.p]})); await invoke('instance_switch', {i}); location.reload(); }
    else if (a === 'inst-add') { const n = $('instname').value.trim(); if (!n) { note('Give the new instance a name.'); return; } await save(`Added the instance "${n}" and switched to it.`); await invoke('instance_add', {name: n}); location.reload(); }
    else if (a === 'w-backup') {
      const cur = INST.list.find(x => x.i === INST.current), name = cur ? cur.name : 'Instance 1';
      t.disabled = true; $('bkres').innerHTML = '<div class="box">Backing up and checking the backup…</div>';
      try { S.last_backup = now(); await save(`Backed up this instance (${name}).`); const r = await invoke('instance_backup', {name, stamp: stampNow()}); W.bk = `<div class="box ok"><p>Done: ${plural(r.files, 'file')}, ${fmtBytes(r.bytes)}, checked after writing.</p><p class="mono small">${esc(r.path)}</p></div>`; await save(`The backup is at ${r.path} (${plural(r.files, 'file')}, checked).`); }
      catch (e) { W.bk = `<div class="box bad">${esc(String(e))}</div>`; }
      await showInstances();
    }
    else if (a === 'w-restore-pick' || a === 'w-restore-pick-path') {
      const r = a === 'w-restore-pick-path' ? t.dataset.p : await T.dialog.open({multiple: false, directory: false, filters: [{name: 'DOCKET VIEW backup', extensions: ['dvbackup']}]});
      const path = r && (typeof r === 'string' ? r : r.path); if (!path) return;
      try {
        const b = await invoke('backup_read', {path});
        W.bk = `<div class="box"><h3>Before anything happens</h3><p>Backup of <b>${esc(b.instance)}</b>, made ${esc(b.made_at)}: ${plural(b.files, 'file')}, ${fmtBytes(b.bytes)}.</p>${b.ok ? '<p class="ok">Every file matches its checksum.</p>' : `<p class="bad">${plural(b.bad.length, 'file doesn\'t', 'files don\'t')} match the checksum list, so this backup can't be restored: ${b.bad.slice(0, 5).map(esc).join(', ')}</p>`}
          ${b.ok ? `<p>DOCKET VIEW will make a new instance with this name, unpack the backup into its own new folder, check every file, and switch to it. Your other instances don't change.</p><div class="btnrow"><input id="rsname" value="${esc(b.instance + ' (restored)')}" style="flex:1"><button type="button" class="primary" data-a="w-restore-go" data-p="${esc(path)}">Restore as a new instance</button></div>` : ''}</div>`;
      } catch (e) { W.bk = `<div class="box bad">${esc(String(e))}</div>`; }
      await showInstances();
    }
    else if (a === 'w-restore-go') {
      const name = $('rsname').value.trim(); if (!name) { note('Give the restored instance a name.'); return; }
      t.disabled = true;
      try { const r = await invoke('instance_restore', {path: t.dataset.p, name}); W.bk = ''; location.reload(); return r; }
      catch (e) { W.bk = `<div class="box bad">${esc(String(e))}</div>`; await showInstances(); }
    }
    else if (a === 'phone-export') await phoneExport();
    else if (a === 'go-paid') await showPaid();
    else if (a === 'go-inst') await showInstances();
    else if (a === 'lkey') { if ($('lkey').value.trim().toUpperCase() === TEST_KEY) { await invoke('paid_test_set', {on: true}); await save('Turned on the test unlock of the paid version.'); await showPaid('<div class="box ok">Test unlock is on.</div>'); } else note('Checking license keys isn\'t built yet, so that key can\'t be used.', 7000); }
    else if (a === 'test-off') { await save('Turned off the test unlock of the paid version.'); await invoke('paid_test_set', {on: false}); location.reload(); }
    else if (a === 'convert') showConvert();
    else if (a === 'convert-go' || a === 'ex-html' || a === 'ex-site') { t.disabled = true; try { await convertGo(a === 'ex-site'); } catch (e) { $('convprog').innerHTML = `<p class="bad">${esc(String(e))}</p>`; } t.disabled = false; }
    else if (a === 'ex-md') { t.disabled = true; try { await mdGo(); } catch (e) { $('convprog').innerHTML = `<p class="bad">${esc(String(e))}</p>`; } t.disabled = false; }
    else if (a === 'ex-pdf') { t.disabled = true; try { await bundleGo(); } catch (e) { $('convprog').innerHTML = `<p class="bad">${esc(String(e))}</p>`; } t.disabled = false; }
  }
  document.addEventListener('change', async ev => {
    const e = ev.target;
    if (e.dataset && e.dataset.pub) { S.public = (S.public || []).filter(x => x !== e.dataset.pub); if (e.checked) S.public.push(e.dataset.pub); await save(`${e.checked ? 'Ticked' : 'Unticked'} ${e.dataset.pub.split('|').pop()} as public.`); showClerkExport(); return; }
    if (e.dataset && e.dataset.exd) { e.checked ? EX.dockets.add(e.dataset.exd) : EX.dockets.delete(e.dataset.exd); return; }
    const wi = e.dataset && e.dataset.wi;
    if (wi == null) return;
    const it = W.items[+wi], f = e.dataset.f;
    if (f === 'kind') { it.kind = e.value === 'index' ? 'index' : 'entries'; if (it.kind === 'entries') it.cat = e.value; previewLines(); if (it.kind === 'entries' && it.docket) suggest(Object.assign(it, {dates: it.dates || datesInName(it.name + ' ' + (it.m ? it.m.subject + ' ' + it.m.body : ''))})); }
    else if (f === 'docket') { it.docket = e.value; it.line_id = ''; previewLines(); if (it.kind === 'entries' && linesOf(it.docket).length) { it.dates = it.dates || []; suggest(it); } }
    else if (f === 'line') { it.line_id = e.value; it.why = e.value ? 'Picked by you.' : 'Pick the docket line.'; }
    showWizard();
  });

  // ------------------------------------------------------------------ events
  document.addEventListener('click', async ev => {
    if (ev.target.closest && ev.target.closest('#idxw')) { idxClick(); return; }
    const t = ev.target.closest('button');
    if (!t) { $('menu').hidden = true; $('tlmenu').hidden = true; return; }
    if (t.id === 'menubtn') { $('menu').hidden = !$('menu').hidden; $('tlmenu').hidden = true; t.setAttribute('aria-expanded', String(!$('menu').hidden)); return; }
    if (t.id === 'tlbtn') { $('tlmenu').hidden = !$('tlmenu').hidden; $('menu').hidden = true; t.setAttribute('aria-expanded', String(!$('tlmenu').hidden)); return; }
    $('menu').hidden = true; $('tlmenu').hidden = true;
    if (t.dataset.go) { SHOW[t.dataset.go](); return; }
    if (t.id === 'modebtn') { modeMenu(); return; }
    if (t.id === 'instbtn') { instMenu(); return; }
    if (t.dataset.a === 'prose-click') { proseClick(); return; }
    if (t.dataset.a === 'mode-pick') { const m = t.dataset.m; if (m === 'prose' || m === 'clerk') { proseReset(); proseClick(m); } else { proseReset(); setMode(m); } return; }
    if (t.dataset.a === 'prose-no') { proseReset(); return; }
    if (t.hasAttribute('data-close')) { closeScreen(); return; }
    if (t.classList.contains('sum')) { const k = t.parentElement.dataset.k; tog(k, 't'); redrawRows(new Set([k])); return; }
    if (t.dataset.x) { const k = t.closest('[data-k]').dataset.k; tog(k, t.dataset.x); redrawRows(new Set([k])); return; }
    if (t.id === 'exall' || t.id === 'exdoc') { for (const l of ui.shown || []) tog(l.d + '|' + l.id, t.id === 'exall' ? 't' : 'f', true); redrawRows(); return; }
    if (t.id === 'colall' || t.id === 'coldoc') { for (const k of [...ui.open.keys()]) tog(k, t.id === 'colall' ? 't' : 'f', false); redrawRows(); return; }
    if (t.id === 'dall') { ui.from = ui.to = ''; $('dfrom').value = $('dto').value = ''; drawMain(); return; }
    if (t.id === 'asc' || t.id === 'desc') { ui.desc = t.id === 'desc'; drawMain(); return; }
    if (t.classList.contains('fjb')) { fjJump(t); return; }
    if (t.dataset.mode) { ui.mode = t.dataset.mode; drawMain(); return; }
    if (t.dataset.only) { ui.dockets.clear(); ui.dockets.add(t.dataset.only); drawMain(); return; }
    if (t.dataset.d && t.closest('#dpills')) { const d = t.dataset.d; ui.dockets.has(d) ? ui.dockets.delete(d) : ui.dockets.add(d); drawMain(); return; }
    if (t.dataset.g && t.closest('#tagfilters')) { const s = ui.tags[t.dataset.g]; s.has(t.dataset.t) ? s.delete(t.dataset.t) : s.add(t.dataset.t); drawMain(); return; }
    if (t.dataset.open) { const [d, k, n] = t.dataset.open.split('|'); openLib(d, k, n, false); return; }
    if (t.dataset.reveal) { const [d, k, n] = t.dataset.reveal.split('|'); openLib(d, k, n, true); return; }
    if (t.dataset.folder) { const [d, k] = t.dataset.folder.split('|'); openLib(d || null, k || null, null, false); return; }
    const a = t.dataset.a;
    if (a && a.startsWith('ic-')) { try { await icClick(a, t); } catch (e) { note(String(e), 8000); } return; }
    try {
      if (a && a.startsWith('w-') || ['pick-mail', 'pick-drs', 'pick-pkg', 'pick-woffice', 'pick-wcourt', 'pick-wcopy', 'imap-go', 'open-drs', 'inst-go', 'inst-add', 'w-backup', 'w-restore-pick', 'w-restore-go', 'go-paid', 'go-inst', 'phone-export', 'lkey', 'test-off', 'ck-make', 'ck-export', 'ck-import', 'inst-ren', 'inst-ren-x', 'inst-ren-go', 'convert', 'convert-go', 'ex-html', 'ex-site', 'ex-pdf', 'asm-pick', 'asm-up', 'asm-down', 'asm-x', 'asm-go', 'ex-md', 'chk-pick', 'inst-config', 'pub-export', 'pub-export-go'].includes(a)) { await wizClick(a, t); return; }
      if (a === 'pick-index') await planIndex(await pickPdfs());
      else if (a === 'do-index') { t.disabled = true; await doIndex(); }
      else if (a === 'cancel-index') { plan = null; $('ipreview').innerHTML = '<div class="box">Cancelled. Nothing was copied.</div>'; }
      else if (a === 'mm') showMismatches(t.dataset.d);
      else if (a === 'fixlog') await fixLog(t.dataset.d);
      else if (a === 'hc-yes' || a === 'hc-no' || a === 'hc-undo') {
        const k = t.dataset.k, [d, id, iso] = k.split('|'); S.hearing_ok = S.hearing_ok || {};
        if (a === 'hc-undo') delete S.hearing_ok[k]; else S.hearing_ok[k] = a === 'hc-yes' ? 'yes' : 'no';
        await save(a === 'hc-undo' ? `Put the date from ${d} line ${id} back to check.` : a === 'hc-yes' ? `Confirmed the hearing${iso ? ' on ' + fmtDate(iso) : ''} from ${d} line ${id}.` : `Set aside ${d} line ${id} as not a hearing.`);
        drawHearings();
      }
      else if (a === 'nn2-type') { ui2[t.dataset.k + 'Type'] = t.dataset.t; ui2.open[t.dataset.k] = true; showNN(); }
      else if (a === 'nn2-show') { ui2[t.dataset.k + 'Show'] = t.dataset.s; ui2.open[t.dataset.k] = true; showNN(); }
      else if (a === 'nn2-county') showNNCounty(t.dataset.c);
      else if (a === 'rt-open') await showReadText(t.dataset.f);
      else if (a === 'rt-read') {
        const [d, kind, name] = t.dataset.f.split('|'); t.disabled = true;
        const bytes = new Uint8Array(await invoke('lib_pdf', {docket: d, kind, name})), sha = await sha256(bytes), doc = await pdfLib().getDocument({data: bytes, isEvalSupported: false, standardFontDataUrl: 'standard_fonts/'}).promise;
        const rec = await ocrDoc(doc, sha, name, m => note(m, 4000));
        if (rec && rec.pages.length) { const f = (kind === 'index' ? S.index_files : S.entry_files).find(x => x.docket === d && x.name === name); if (f) f.ocr = true; if (kind === 'entries') (S.texts = S.texts || {})[`${d}|entries|${name}`] = recText(rec).slice(0, 400000); await save(`Read ${plural(rec.pages.length, 'scanned page')} of ${name} with Windows' text reader.`); }
        await showReadText(t.dataset.f, rec ? '' : '<div class="box bad">The scanned pages couldn\'t be read on this PC. Reading scans uses Windows\' own text reader.</div>');
      }
      else if (a === 'rt-save') {
        const [d, kind, name] = t.dataset.f.split('|'), rec = await ocrRec(t.dataset.sha); if (!rec) return;
        rec.fixes = rec.fixes || {}; let n = 0;
        for (const ta of document.querySelectorAll('textarea[data-rtp]')) { const p = +ta.dataset.rtp, o = rec.pages.find(x => x.p === p); if (o && ta.value !== (rec.fixes[p] != null ? rec.fixes[p] : o.text)) { if (ta.value === o.text) delete rec.fixes[p]; else rec.fixes[p] = ta.value; n++; } }
        await ocrKeep(rec); if (kind === 'entries') (S.texts = S.texts || {})[`${d}|entries|${name}`] = recText(rec).slice(0, 400000);
        await save(`Saved corrections to the read text of ${plural(n, 'page')} of ${name}. The PDF didn't change.`);
        await showReadText(t.dataset.f, `<div class="box ok">Saved ${plural(n, 'corrected page')}.</div>`);
      }
      else if (a === 'read-all') {
        t.disabled = true; S.texts = S.texts || {}; let n = 0, scans = 0, none = 0, idx = 0;
        const all = [...S.entry_files.map(f => ['entries', f]), ...S.index_files.filter(f => /\.pdf$/i.test(f.name)).map(f => ['index', f])];
        for (const [kind, f] of all) {
          const k = `${f.docket}|${kind}|${f.name}`; if (kind === 'entries' && S.texts[k] && !f.ocr_pending) continue; if (kind === 'index' && f.has_text) continue;
          $('readres').textContent = `Reading ${f.name}…`;
          try {
            const x = await readPdfBytes(new Uint8Array(await invoke('lib_pdf', {docket: f.docket, kind, name: f.name})));
            if (!x.text) { none++; continue; }
            if (x.ocr) { scans++; f.ocr = true; }
            if (kind === 'entries') { S.texts[k] = x.text.slice(0, 400000); n++; }
            else if (x.parsed && x.parsed.entries && x.parsed.entries.length) { f.has_text = true; f.lines = assignIds(f.docket, x.parsed.entries.map(e => ({date: e.date, text: e.text}))); f.printed = f.printed || x.printed; idx++; checkDocket(f.docket); }
          } catch (_) { none++; }
        }
        await save(`Read the text of ${plural(n, 'file')} for searching (${scans} read from scans by Windows' text reader)${idx ? `, and ${plural(idx, 'docket-index copy', 'docket-index copies')} from scans, now in the discrepancy check` : ''}${none ? `; ${none} couldn't be read` : ''}.`);
        $('readres').innerHTML = `<p class="ok">Done: ${plural(n, 'file')} read for searching, ${scans} of them from scans${idx ? `; ${plural(idx, 'scanned docket-index copy', 'scanned docket-index copies')} read and added to the discrepancy check` : ''}${none ? `; ${none} couldn't be read${OCR.on ? '' : ' (reading scans only works on Windows)'}` : ''}.</p>`;
      }
      else if (a === 'rm-ask') { const [k, d, n] = t.dataset.f.split('|'); rmAsk(k, d, n); }
      else if (a === 'rm-no') { const b = rm && rm.kind === 'entries' && screenFor !== 'wizard' ? 'epreview' : 'ipreview'; rm = null; $(b).innerHTML = '<div class="box">Cancelled. Nothing was removed.</div>'; }
      else if (a === 'rm-do') { t.disabled = true; await rmDo(); }
      else if (a === 'pick-entries') await planEntries(await pickPdfs());
      else if (a === 'do-entries') { t.disabled = true; await doEntries(); }
      else if (a === 'cancel-entries') { eplan = null; $('epreview').innerHTML = '<div class="box">Cancelled. Nothing was copied.</div>'; }
      else if (a === 'relink') {
        const [d, name] = t.dataset.f.split('|'); const sel = document.querySelector(`select[data-relink="${CSS.escape(d + '|' + name)}"]`);
        const f = S.entry_files.find(x => x.docket === d && x.name === name); const id = sel.value || null;
        if (f.line_id === id) { note('That link is already saved.'); return; }
        const l = (S.dockets[d].lines || []).find(x => x.id === id);
        f.line_id = id; f.why = id ? 'Picked by you.' : '';
        await save(`Changed the link of entry "${name}" to ${l ? `line ${l.id} (${fmtDate(l.date)})` : 'no line'}.`);
        const m2 = `<div class="box">Saved: "${esc(name)}" is now ${l ? `linked to line ${esc(l.id)}` : 'not linked to a line'}.</div>`;
        screenFor === 'wizard' ? showWizard(m2) : showEntries(m2);
      }
      else if (a === 'served-save') {
        const [d, name] = t.dataset.f.split('|'); const sel = document.querySelector(`select[data-served="${CSS.escape(d + '|' + name)}"]`);
        const f = S.entry_files.find(x => x.docket === d && x.name === name);
        f.served = [...sel.selectedOptions].map(o => o.value).filter(Boolean);
        const what = (CATS[catOf(f)] || 'Proof').toLowerCase();
        await save(`Linked the ${what} "${name}" to ${f.served.length ? 'line' + (f.served.length > 1 ? 's ' : ' ') + f.served.join(', ') : 'no lines'} of docket ${d}.`);
        showWizard(`<div class="box">Saved: the ${esc(what)} "${esc(name)}" now covers ${f.served.length ? plural(f.served.length, 'docket line') : 'no docket lines'}.</div>`);
      }
      else if (a === 'tag-add') {
        const g = t.dataset.g, v = $('new-' + g).value.trim();
        if (!v) return; if (S.tags[g].some(x => x.toLowerCase() === v.toLowerCase())) { note('That tag is already there.'); return; }
        S.tags[g].push(v); await save(`Added the ${GROUP_NAME[g].toLowerCase()} tag "${v}".`); showTags();
      }
      else if (a === 'tag-rm') {
        const g = t.dataset.g, v = t.dataset.t, n = Object.values(S.line_tags).filter(x => (x[g] || []).includes(v)).length;
        tagConfirm(`Remove the ${GROUP_NAME[g].toLowerCase()} tag "${v}"${n ? ` and take it off ${plural(n, 'line')}` : ''}? The court's wording doesn't change.`, async () => {
          S.tags[g] = S.tags[g].filter(x => x !== v); Object.values(S.line_tags).forEach(x => { x[g] = (x[g] || []).filter(y => y !== v); });
          await save(`Removed the ${GROUP_NAME[g].toLowerCase()} tag "${v}"${n ? ` from ${plural(n, 'line')}` : ''}.`); showTags();
        });
      }
      else if (a === 'tag-ren') {
        const g = t.dataset.g, v = t.dataset.t;
        $('tmmsg').innerHTML = `<div class="box">Rename the ${GROUP_NAME[g].toLowerCase()} tag "${esc(v)}" to <input id="renv" value="${esc(v)}"> <button type="button" data-a="tag-ren-do" data-g="${g}" data-t="${esc(v)}">Rename</button> <button type="button" data-a="tm-no">Cancel</button></div>`;
      }
      else if (a === 'tag-ren-do') {
        const g = t.dataset.g, v = t.dataset.t, nv = $('renv').value.trim();
        if (!nv || nv === v) return; if (S.tags[g].includes(nv)) { note('There is already a tag with that name.'); return; }
        const n = Object.values(S.line_tags).filter(x => (x[g] || []).includes(v)).length;
        tagConfirm(`Rename "${v}" to "${nv}"${n ? ` on ${plural(n, 'line')}` : ''}?`, async () => {
          S.tags[g] = S.tags[g].map(x => x === v ? nv : x); Object.values(S.line_tags).forEach(x => { x[g] = (x[g] || []).map(y => y === v ? nv : y); });
          await save(`Renamed the ${GROUP_NAME[g].toLowerCase()} tag "${v}" to "${nv}".`); showTags();
        });
      }
      else if (a === 'tm-all') { const terms = searchTerms(tm.q); allLines().filter(l => (!tm.d || l.d === tm.d) && lineMatches(l, terms)).slice(0, 400).forEach(l => tm.checked.add(l.d + '|' + l.id)); showTags(); }
      else if (a === 'tm-none') { tm.checked.clear(); showTags(); }
      else if (a === 'tm-apply') {
        const [g, v] = $('tm-tag').value.split('|'), on = t.dataset.on === '1', n = tm.checked.size;
        tagConfirm(`${on ? 'Add' : 'Take'} the ${GROUP_NAME[g].toLowerCase()} tag "${v}" ${on ? 'to' : 'off'} ${plural(n, 'ticked line')}?`, async () => {
          for (const k of tm.checked) { const x = S.line_tags[k] = S.line_tags[k] || {party: [], type: []}; x[g] = x[g] || []; if (on && !x[g].includes(v)) x[g].push(v); if (!on) x[g] = x[g].filter(y => y !== v); }
          await save(`${on ? 'Added' : 'Took'} the ${GROUP_NAME[g].toLowerCase()} tag "${v}" ${on ? 'to' : 'off'} ${plural(n, 'line')}.`); tm.checked.clear(); showTags(`<div class="box">Done: "${esc(v)}" ${on ? 'added to' : 'taken off'} ${plural(n, 'line')}.</div>`);
        });
      }
      else if (a === 'tm-yes') { const f = tagConfirm.yes; tagConfirm.yes = null; if (f) await f(); }
      else if (a === 'tm-no') { $('tmmsg').innerHTML = ''; }
      else if (a === 'open-lib') openLib(null, null, null, false);
      else if (a === 'change-lib') {
        const dir = await T.dialog.open({directory: true, multiple: false});
        if (!dir) return;
        await invoke('library_set', {dir: String(dir)}); LIB = await invoke('library_info');
        S = (await invoke('state_load')) || blank(); await refreshDisk();
        showFolder(`<div class="box">DOCKET VIEW will use <span class="mono">${esc(LIB.dir)}</span>. Nothing was moved.</div>`);
      }
      else if (a === 'up-save') { await invoke('set_update_url', {url: $('upurl').value}); showUpdates('<div class="box">Saved.</div>'); }
      else if (a === 'up-check') {
        const st = await invoke('get_settings'); $('upres').textContent = 'Checking…';
        const u = await invoke('update_check', {url: st.update_url});
        $('upres').innerHTML = u ? `<p>Version ${esc(u.version)} is available (you have ${esc(u.current)}). Installing it downloads it, checks its signature, installs it and restarts DOCKET VIEW.</p><button type="button" class="primary" data-a="up-install">Install ${esc(u.version)}</button>` : '<p>You have the newest version.</p>';
      }
      else if (a === 'up-install') { const st = await invoke('get_settings'); $('upres').textContent = 'Installing…'; await invoke('update_install', {url: st.update_url}); }
    } catch (e) { note(String(e), 8000); }
  });
  document.addEventListener('change', async ev => {
    const t = ev.target;
    if (t.dataset.pi != null) { const r = plan[+t.dataset.pi]; r[t.dataset.f] = t.value; if (t.dataset.f === 'docket') { r.docket_found = 'typed by you'; await drawIndexPlan(); } }
    else if (t.dataset.ei != null) {
      const r = eplan[+t.dataset.ei];
      if (t.dataset.f === 'docket') { r.docket = t.value; r.dwhy = 'picked by you'; suggest(r); await drawEntriesPlan(); }
      else { r.line_id = t.value; r.unsure = true; r.why = t.value ? 'Picked by you.' : 'Not linked yet.'; }
    }
    else if (t.dataset.tk) { t.checked ? tm.checked.add(t.dataset.tk) : tm.checked.delete(t.dataset.tk); const b = document.querySelectorAll('[data-a="tm-apply"]'); b.forEach(x => { x.disabled = !tm.checked.size; }); }
    else if (t.id === 'tm-d') { tm.d = t.value; tm.checked.clear(); showTags(); }
  });
  {
    let dt;
    const judge = () => {
      clearTimeout(dt); const f = $('dfrom').value, t = $('dto').value;
      if (!f || !t || +f.slice(0, 4) < 1000 || +t.slice(0, 4) < 1000 || f <= t) return;
      ui.from = ui.to = ''; $('dfrom').value = $('dto').value = ''; drawMain();
      note("Don't enter the dates backwards. From has to come before To. Both dates were cleared.", 5000);
    };
    for (const [id, k] of [['dfrom', 'from'], ['dto', 'to']]) {
      $(id).addEventListener('change', () => { ui[k] = $(id).value; drawMain(); clearTimeout(dt); dt = setTimeout(judge, 1000); });
      $(id).addEventListener('blur', judge);
    }
  }
  document.addEventListener('input', ev => {
    if (ev.target.id === 'q') drawMain();
    else if (ev.target.id === 'tm-q') { clearTimeout(tm.t); tm.t = setTimeout(() => { tm.q = ev.target.value; const pos = ev.target.selectionStart; showTags(); const q = $('tm-q'); q.focus(); try { q.setSelectionRange(pos, pos); } catch (_) {} }, 300); }
  });

  // ================================================================== 0.6.0: Clerk mode: Scan Inbox (approve inside), Bring files in, Setup; mailing lists per docket
  const OFF = () => { S.office = S.office || {}; const O = S.office;
    O.scanners = O.scanners || [1, 2, 3, 4].map(n => ({name: n === 1 ? 'Front counter' : 'Scanner ' + n, dir: '', pdf: false}));
    O.titles = O.titles || ['Prothonotary', 'First Deputy Prothonotary', 'Deputy Prothonotaries'];
    O.staff = O.staff || [[], [], []]; O.codes = O.codes || []; O.inbox = O.inbox || {}; O.mailing = O.mailing || {};
    O.stamp = O.stamp || 'NOTICE IS HEREBY GIVEN OF THE ENTRY OF THIS ORDER OR DECREE PURSUANT TO RULE P.C.P. 236.';
    return O; };
  let WHO = (() => { try { return JSON.parse(sessionStorage.getItem('dv.who') || 'null'); } catch (_) { return null; } })();
  const whoText = () => WHO ? `${WHO.name}, ${WHO.title}` : 'someone';
  const OS = {item: null, edit: {}, msg: '', ml: null, done: null, after: null, add: null, adding: false};
  const offLog = async text => { await save(text); };
  const tstr = iso => { try { return new Date(iso).toLocaleString([], {month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'}); } catch (_) { return iso; } };
  const tOnly = iso => { try { return new Date(iso).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}); } catch (_) { return iso; } };
  const hostOf = p => { const s = String(p || '').replace(/\//g, '\\'); const m = s.match(/^\\\\([^\\]+)/); return m ? m[1].toLowerCase() : /^[A-Za-z]:/.test(s) ? s[0].toUpperCase() + ':' : ''; };
  const badge = (t, c) => `<span class="obadge" style="background:${c}">${t}</span>`;
  const CONF = badge('Confidential address', '#c0262d'), ACP = badge('ACP substitute address', '#1f5fa8');
  const IMG = n => /\.(jpe?g|png)$/i.test(n), TIF = n => /\.tiff?$/i.test(n), PDFN = n => /\.pdf$/i.test(n);
  const keyOf = d => { const t = String(d || '').trim(); return Object.keys(S.dockets).find(k => canon(k) === canon(t)) || t; };
  const fkey = f => f.path + '|' + f.modified;

  function dupScanners(O) { const out = {}; O.scanners.forEach((s, k) => { if (!s.dir) return; const j = O.scanners.findIndex(x => x.dir && x.dir.toLowerCase() === s.dir.toLowerCase()); if (j !== k) out[k] = j; }); return out; }

  // The three Clerk mode buttons. Scan Inbox and Bring files in need setup finished and a name picked.
  function showPT() {
    screen('Public Terminal View', `<div class="box"><div class="btnrow"><label>View As <select id="pt-as"><option>The Public</option><option>Courtkey</option><option>Userkey1</option><option>Userkey2</option><option>Userkey3</option><option>See More Recently Configured Userkey Profiles</option></select></label></div>
      <div class="btnrow"><button type="button" data-go="ptcfg">Configure Userkeys / Set Pricing</button></div>
      <p>Public Terminal View isn't built yet.${NBY}</p></div>`);
    screenFor = 'ptview';
  }
  async function goOffice(target) {
    const O = OFF(); OS.ml = null;
    if (target === 'setup') return officeSetup();
    if (!O.setup_done) { OS.after = target; OS.msg = '<p class="warn">Finish setup first.</p>'; return officeSetup(); }
    if (!WHO) { OS.after = target; return whoPicker(); }
    if (target === 'bring') { await loadCk(); await loadOther(); return showWizard(); }
    OS.item = null; OS.done = null; OS.adding = false; return inboxScreen();
  }
  function drawCkMl() {
    const el = $('ckml'); if (!el) return;
    if (!clerk() || !Object.keys(S.dockets).length) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false; el.innerHTML = `Mailing list: ${Object.keys(S.dockets).sort().map(d => `<button type="button" data-a="of-ml" data-d="${esc(d)}">${esc(d)}</button>`).join(' ')}`;
  }

  const OTH = O => { if (!Array.isArray(O.others2)) O.others2 = [0, 1, 2].map(() => ({title: '', names: []})); return O.others2; };
  const grabOth = O => OTH(O).forEach((r, k) => { if ($('of-ot' + k)) { r.title = val('of-ot' + k).trim(); r.names = val('of-on' + k).split('\n').map(x => x.trim()).filter(Boolean); } });
  function officeSetup() {
    grabOth(OFF());
    const O = OFF(), dup = dupScanners(O), lib = (LIB && LIB.dir) || '';
    const bh = hostOf(O.backup), lh = hostOf(lib);
    const typed = O.titles.map((_, k) => $('of-st' + k) ? $('of-st' + k).value.split('\n').map(x => x.trim()).filter(Boolean) : O.staff[k]);
    const names = typed.reduce((a, x) => a + x.length, 0);
    const blockers = [...Object.keys(dup).map(k => `Give ${esc(O.scanners[k].name)} its own folder before you can finish setup.`), ...(names ? [] : ['Add at least one name under 4. Who works here before you can finish setup.'])];
    screen('Setup', `${OS.msg}
      ${O.setup_done ? `<p class="small">Using DOCKET VIEW: <b>${esc(whoText())}</b> <button type="button" class="linkbtn" data-a="of-switch">Switch</button></p>` : ''}
      <div class="box"><h3>1. Where DOCKET VIEW keeps everything</h3><p class="small">One folder on your office's server. Every office computer opens it.</p>
        <p class="mono">${esc(lib)}</p><div class="btnrow"><button type="button" data-a="of-lib">Choose folder…</button><button type="button" data-go="folder">Open shared folder</button></div></div>
      <div class="box"><h3>2. Where backups go</h3><p class="small">Best on a different server than DOCKET VIEW's folder.</p>
        <p class="mono">${esc(O.backup || 'Not picked yet')}</p>${O.backup ? (bh && lh && bh === lh ? '<p class="flag">This folder is on the same server or drive as DOCKET VIEW\'s folder. Pick one on a different server.</p>' : '<p class="ok">✓ Different server from DOCKET VIEW\'s folder.</p>') : ''}
        <div class="btnrow"><button type="button" data-a="of-backup">Choose folder…</button><button type="button" data-go="inst">Back up now…</button></div>
        <p class="small">Backups come with the office license.${INST.paid ? '' : ' You don\'t have one yet.'} Backing up to this folder on a schedule isn't built yet.${NBY}</p></div>
      <div class="box"><h3>3. Where your scanners send scans</h3><p class="small">Each scanner saves to its own folder. DOCKET VIEW checks every folder and lists new scans in its Scan Inbox.</p>
        <p class="small">Set each scanner to save one image per page, as JPG or PNG. Reading TIFF isn't built yet.${NBY} For a scanner that saves PDFs, turn on PDF mode: DOCKET VIEW splits each PDF into its pages for sorting, and the scanner's original PDF stays untouched.</p>
        <table><tr><th>Scanner</th><th></th><th>Its scan-to folder</th><th></th><th>PDF mode</th></tr>${O.scanners.map((s, k) => `<tr><td>${OS.edit['sc' + k] ? `<input id="of-scn${k}" value="${esc(s.name)}">` : `<b>${esc(s.name)}</b>`}</td>
          <td>${OS.edit['sc' + k] ? `<button type="button" data-a="of-scn-ok" data-k="${k}">Save name</button>` : `<button type="button" data-a="of-scn" data-k="${k}">✎ Rename</button>`}</td>
          <td class="mono ${dup[k] != null ? 'flag' : ''}">${esc(s.dir || 'Not picked yet')}${dup[k] != null ? `<div class="flag small">Same folder as ${esc(O.scanners[dup[k]].name)}</div>` : ''}</td>
          <td><button type="button" data-a="of-scdir" data-k="${k}">Choose folder…</button></td><td><label><input type="checkbox" data-a="of-pdfmode" data-k="${k}" ${s.pdf ? 'checked' : ''}> On</label></td></tr>`).join('')}</table></div>
      <div class="box"><h3>4. Standard codes</h3><p class="small">These are your office's own codes. DOCKET VIEW suggests one for each new entry.</p>
        ${O.codes.length ? `<table><tr><th>Code</th><th>Meaning</th><th></th></tr>${O.codes.map((c, k) => OS.edit['co' + k] ? `<tr><td><input id="of-cc${k}" value="${esc(c.code)}" size="6"></td><td><input id="of-cm${k}" value="${esc(c.meaning)}" style="width:100%"></td><td><button type="button" data-a="of-code-ok" data-k="${k}">Save</button></td></tr>`
          : `<tr><td class="mono">${esc(c.code)}</td><td>${esc(c.meaning)}</td><td><button type="button" data-a="of-code-ed" data-k="${k}">Edit</button> <button type="button" data-a="of-code-rm" data-k="${k}">Remove</button></td></tr>`).join('')}</table>` : '<p class="small">No codes yet.</p>'}
        <div class="btnrow"><button type="button" data-a="of-code-add">+ Add code</button><button type="button" data-a="of-code-imp">Import list</button></div>
        <p class="small">Import list reads a .txt or .csv file with one code per line: the code, then a comma or tab, then its meaning.</p></div>
      <div class="box"><h3>5. Who works here</h3><p class="small">Home rule counties can rename each title to match their own positions. One name per line.</p>
        <table><tr><th>Title</th><th></th><th>Names</th></tr>${O.titles.map((t, k) => `<tr><td>${OS.edit['ti' + k] ? `<input id="of-ti${k}" value="${esc(t)}">` : `<b>${esc(t)}</b>`}</td>
          <td>${OS.edit['ti' + k] ? `<button type="button" data-a="of-ti-ok" data-k="${k}">Save title</button>` : `<button type="button" data-a="of-ti" data-k="${k}">✎ Rename title</button>`}</td>
          <td><textarea id="of-st${k}" data-a="of-st" rows="${Math.max(2, typed[k].length + 1)}" style="width:100%">${esc(typed[k].join('\n'))}</textarea></td></tr>`).join('')}</table>
        <div class="btnrow"><button type="button" data-a="of-staff">Save names</button></div></div>
      <div class="box"><h3>6. Who else works here (who has access to 'Coming Down' &amp; 'Going Up')</h3>
        <table><tr><th>Title</th><th>Names</th></tr>${OTH(O).map((r, k) => `<tr><td><input id="of-ot${k}" data-a="of-st" value="${esc(r.title)}"></td><td><textarea id="of-on${k}" data-a="of-st" rows="${Math.max(2, r.names.length + 1)}" style="width:100%">${esc(r.names.join('\n'))}</textarea></td></tr>`).join('')}</table>
        <div class="btnrow"><button type="button" data-a="of-else">Save names</button></div></div>
      <div class="box"><p class="small">One license covers all offices in the courthouse &amp; any extensions of such, on any number of computers.</p>
        <div class="btnrow"><button type="button" class="primary" data-a="of-finish" ${blockers.length ? 'disabled' : ''}>${O.setup_done ? 'Save setup' : 'Finish setup'}</button></div>
        ${blockers.map(b => `<p class="small flag">${b}</p>`).join('')}</div>`);
    OS.msg = ''; screenFor = 'office';
  }

  function whoPicker() {
    const O = OFF(), all = O.titles.flatMap((t, k) => O.staff[k].map(n => ({name: n, title: k === 2 && /ies$/.test(t) ? t.replace(/ies$/, 'y') : t})));
    screen("Who's using DOCKET VIEW?", `<div class="box"><p>Pick your name. Each action is logged with a name, title and time.</p>
      ${all.map((p, k) => `<label class="whorow"><input type="radio" name="of-who" value="${k}" ${k === 0 ? 'checked' : ''}> <b>${esc(p.name)}</b> · ${esc(p.title)}</label>`).join('<br>')}
      <div class="btnrow"><button type="button" class="primary" data-a="of-who">Continue</button></div></div>`);
    OS.who = all; screenFor = 'office';
  }

  // Scan Inbox: scanner files grouped into scans (same scanner, saved within 90 seconds of each other).
  async function scanFiles() {
    const O = OFF(); let fs = [];
    try { fs = await invoke('scan_list', {dirs: O.scanners.map(s => s.dir || '')}); } catch (e) { OS.msg = `<p class="warn">Couldn't read the scanner folders: ${esc(e)}</p>`; }
    return fs.filter(f => IMG(f.name) || TIF(f.name) || (PDFN(f.name) && O.scanners[f.scanner].pdf));
  }
  function batches(fs) {
    const out = []; fs.slice().sort((a, b) => a.scanner - b.scanner || a.modified - b.modified || a.name.localeCompare(b.name)).forEach(f => {
      const last = out[out.length - 1], lf = last && last.files[last.files.length - 1];
      if (last && lf.scanner === f.scanner && f.modified - lf.modified <= 90 && !PDFN(f.name) && !PDFN(lf.name)) last.files.push(f); else out.push({files: [f]});
    });
    return out.sort((a, b) => b.files[0].modified - a.files[0].modified);
  }
  async function inboxScreen() {
    const O = OFF(), fs = await scanFiles(), wait = fs.filter(f => !(O.inbox[fkey(f)] || {}).status), done = fs.length - wait.length;
    const bs = batches(wait); OS.batches = bs;
    screen('Scan Inbox', `${OS.msg}<p class="small">Using DOCKET VIEW: <b>${esc(whoText())}</b> <button type="button" class="linkbtn" data-a="of-switch">Switch</button></p>
      <div class="box"><p class="small">Scans land here as proposed docket-file entries. Nothing here is docketed or kept out of public view, whole or split, until a prothonotary, a deputy prothonotary or an equivalent official in a home rule county approves such.</p>
        ${O.scanners.some(s => s.dir) ? '' : '<p class="warn">No scanner folders are set up yet. Pick them in Setup.</p>'}
        ${bs.length ? `<table><tr><th>Scanned at the counter</th><th>Scanner</th><th>Pages</th><th></th></tr>${bs.map((b, k) => { const f0 = b.files[0], tif = b.files.some(f => TIF(f.name));
          return `<tr><td>${esc(tstr(new Date(f0.modified * 1000).toISOString()))}</td><td>${esc(O.scanners[f0.scanner].name)}</td><td>${PDFN(f0.name) ? `PDF: ${esc(f0.name)}` : plural(b.files.length, 'image')}${tif ? ' <span class="flag small">TIFF can\'t be read yet</span>' : ''}</td>
          <td><button type="button" data-a="of-open" data-k="${k}" ${tif ? 'disabled' : ''}>Open</button></td></tr>`; }).join('')}</table>
          <p class="small">${plural(bs.length, 'scan')} waiting to be docketed${done ? `; ${plural(done, 'file')} already docketed` : ''}.</p>` : `<p class="small">Nothing waiting to be docketed${done ? ` (${plural(done, 'file')} already docketed)` : ''}.</p>`}
        <div class="btnrow"><button type="button" data-a="of-refresh">Check the scanners now</button></div></div>`);
    OS.msg = ''; screenFor = 'office';
  }

  // Pages of a scan: an image file is one page; a PDF (PDF mode) is split into its pages.
  async function pagesOf(files) {
    const out = [];
    for (const f of files) {
      if (PDFN(f.name)) { let n = 1; try { const doc = await pdfLib().getDocument({data: new Uint8Array(await invoke('scan_read', {path: f.path})), isEvalSupported: false, standardFontDataUrl: 'standard_fonts/'}).promise; n = doc.numPages; } catch (_) {}
        for (let p = 1; p <= n; p++) out.push({f, page: p}); }
      else out.push({f});
    }
    return out;
  }
  async function openScan(b) {
    const O = OFF(), f0 = b.files[0], ds = docketsInName(f0.name), at = new Date(f0.modified * 1000);
    OS.item = {files: b.files.slice(), pages: await pagesOf(b.files), docket: ds[0] || '', date: at.toISOString().slice(0, 10), time: at.toTimeString().slice(0, 5), by: '', code: '', text: '', paper: 'Not requested', copies: 1, env: true,
      office: !!O.office_save, check: '', recips: null, prEnv: true, prCopy: true, stampEdit: false};
    OS.done = null; OS.adding = false; approveScreen();
  }
  const goodAddr = p => (p.addresses || []).find(a => a.good) || (p.addresses || [])[0] || null;
  const pageLabel = (pg, k) => `p${k + 1}${pg.page ? ` <span class="small">(PDF page ${pg.page})</span>` : ''}`;

  async function approveScreen() {
    const O = OFF(), it = OS.item, d = keyOf(it.docket), D = S.dockets[d], court = it.by === 'Court', r = OS.done;
    const persons = ((O.mailing[d] || {}).persons || []);
    if (court && it.recips == null) it.recips = persons.map((p, k) => k);
    const missing = court ? (it.recips || []).map(k => persons[k]).filter(p => p && !goodAddr(p)) : [];
    const nextId = D ? P.idOf(D.short, D.next_id) : '(new docket)', nextId2 = D ? P.idOf(D.short, D.next_id + 1) : '';
    let others = [];
    if (OS.adding && !r) { const used = new Set(it.files.map(fkey)); others = (await scanFiles()).filter(f => !(O.inbox[fkey(f)] || {}).status && !used.has(fkey(f)) && !TIF(f.name)).sort((a, b) => b.modified - a.modified); }
    const f0 = it.files[0];
    screen(r ? `Docketed ${esc(r.id)}` : 'Scan Inbox · ' + esc(tstr(new Date(f0.modified * 1000).toISOString())), `${OS.msg}
      <div class="box"><p class="small">${esc(OFF().scanners[f0.scanner].name)} · ${plural(it.pages.length, 'page')}${r ? '' : ' · drag is not built yet, use ↑ ↓ to reorder'}</p>
        <div class="othumbs">${it.pages.map((pg, k) => `<div class="othumb"><div id="of-th${k}" class="othumbimg"></div><div class="small">${pageLabel(pg, k)}</div>
          ${r ? '' : `<div class="btnrow tight"><button type="button" data-a="of-up" data-k="${k}" ${k ? '' : 'disabled'}>↑</button><button type="button" data-a="of-down" data-k="${k}" ${k < it.pages.length - 1 ? '' : 'disabled'}>↓</button><button type="button" data-a="of-pgopen" data-k="${k}">Open</button><button type="button" data-a="of-rm" data-k="${k}" ${it.pages.length > 1 ? '' : 'disabled'}>Remove</button></div>`}</div>`).join('')}</div>
        ${r ? '' : `<div class="obox"><b>Page check</b><p class="small">DOCKET VIEW flagging possible missing pages or pages out of order by itself isn't built yet.${NBY} Look through the pages, put them in order, and add any missed pages.</p>
          <div class="btnrow"><button type="button" data-a="of-addpages">${OS.adding ? 'Hide other scans' : 'Add pages from another scan'}</button><button type="button" data-a="of-checked">${it.check ? '✓ ' : ''}Checked, nothing missing or out of order</button></div>
          ${OS.adding ? (others.length ? `<table><tr><th>Scanned</th><th>Scanner</th><th>File</th><th></th></tr>${others.map(f => `<tr><td>${esc(tstr(new Date(f.modified * 1000).toISOString()))}</td><td>${esc(OFF().scanners[f.scanner].name)}</td><td>${esc(f.name)}</td><td><button type="button" data-a="of-addpage" data-p="${esc(f.path)}" data-m="${f.modified}">Add</button></td></tr>`).join('')}</table>` : '<p class="small">No other scans are waiting.</p>') : ''}</div>
        <div class="obox"><b>Confidential/sealed</b> ${NBY}<p class="small">Flagging confidential/sealed scans and marking confidential/sealed pages aren't built yet.</p><div class="btnrow"><button type="button" disabled>Mark confidential/sealed pages</button></div></div>`}</div>
      ${r ? '' : `<div class="box"><p><b>DOCKET VIEW filled in the following fields based on the scan's caption, title and stamp. Check each field before approving.</b></p>
        <p class="small">Reading the caption, title and stamp isn't built yet${NBY}, so for now the docket number comes from the file name and the date and time from when the scanner saved it.</p>
        <div class="formgrid"><label>Docket <input id="of-f-docket" value="${esc(it.docket)}" list="of-dl"></label><datalist id="of-dl">${Object.keys(S.dockets).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
          <label>Date <input type="date" id="of-f-date" value="${esc(it.date)}"></label><label>Time <input type="time" id="of-f-time" value="${esc(it.time)}"></label>
          <label>Standard code <select id="of-f-code"><option value="">(none)</option>${O.codes.map(c => `<option value="${esc(c.code)}" ${c.code === it.code ? 'selected' : ''}>${esc(c.code)} · ${esc(c.meaning)}</option>`).join('')}</select></label></div>
        <p>Filed by ${['Plaintiff', 'Defendant', 'Intervenor', 'Court'].map(x => `<label class="chipl"><input type="radio" name="of-by" value="${x}" ${it.by === x ? 'checked' : ''}> ${x}</label>`).join(' ')}</p>
        <label>Entry text <input id="of-f-text" value="${esc(it.text)}" style="width:100%"></label>
        ${it.docket.trim() && d !== it.docket.trim() ? `<p class="small ok">Matched to docket ${esc(d)}.</p>` : ''}${d && !D ? `<p class="warn small">${esc(d)} isn't in DOCKET VIEW yet. Approving starts it with this line.</p>` : ''}</div>`}
      ${court && !r ? `<div class="box"><h3>Rule 236 notice</h3><p class="small">Required for court filings. Mailed to each attorney of record or party of record.</p>
        ${persons.length ? `<table><tr><th></th><th>Name</th><th>Address</th><th>From</th></tr>${persons.map((p, k) => { const a = goodAddr(p); return `<tr><td><input type="checkbox" data-a="of-recip" data-k="${k}" ${it.recips.includes(k) ? 'checked' : ''}></td><td><b>${esc(p.name)}</b><div class="small">${esc(p.role || '')}</div></td>
          <td>${a ? `${esc(a.text)}<br>${a.conf ? CONF : ''}${a.acp ? ACP : ''}` : '<span class="flag">No address found</span>'}</td><td class="small">${a ? esc(a.from) : `<button type="button" data-a="of-ml" data-d="${esc(d)}">Add address</button>`}</td></tr>`; }).join('')}</table>` : '<p class="flag">No one is on this docket\'s mailing list yet.</p>'}
        <div class="btnrow"><button type="button" data-a="of-ml" data-d="${esc(d)}">+ Add someone from the mailing list</button></div>
        <p>Print: <label class="chipl"><input type="checkbox" id="of-pr-env" ${it.prEnv ? 'checked' : ''}> envelopes</label> <label class="chipl"><input type="checkbox" id="of-pr-copy" ${it.prCopy ? 'checked' : ''}> copy of the order for each party, with Rule 236 stamp</label>
          <button type="button" data-a="of-stamp">Edit Rule 236 stamp wording</button> <button type="button" disabled>Adjust placement and angle of stamp on page</button>${NBY}</p>
        ${it.stampEdit ? `<textarea id="of-stamp" rows="3" style="width:100%">${esc(O.stamp)}</textarea><div class="btnrow"><button type="button" data-a="of-stamp-ok">Save stamp wording</button></div>` : `<p class="small mono">${esc(O.stamp)}</p>`}
        <p class="small">Printing the stamped copies and the envelopes isn't built yet.${NBY}</p></div>` : ''}
      ${r ? '' : `<div class="box"><table><tr><th>ID</th><th>Docket-index line</th><th>Docket-file</th></tr><tr><td class="mono">${esc(nextId)}</td><td>${esc(it.text || '(entry text)')}</td><td>${plural(it.pages.length, 'page')}</td></tr>
        ${court ? `<tr><td class="mono">${esc(nextId2)}</td><td>RULE 236 NOTICE TO ALL PARTIES/ATTY'S OF RECORD</td><td class="small">No docket-file</td></tr>` : ''}</table>
        <p><label><input type="checkbox" id="of-office" ${it.office ? 'checked' : ''}> Also save to your office's folder</label> <span class="small mono">${esc(O.office_dir || '')}</span> <button type="button" data-a="of-office-dir">${O.office_dir ? 'Change…' : 'Pick the folder…'}</button></p>
        <div class="btnrow"><button type="button" class="primary" data-a="of-approve" ${missing.length || !d ? 'disabled' : ''}>${court ? 'Approve and mail notices' : 'Approve'}</button><button type="button" data-a="of-back">Back to the Scan Inbox</button></div>
        ${missing.map(p => `<p class="flag small">${esc(p.name)} needs a mailing address before notices can go out. Add one in the mailing list.</p>`).join('')}</div>`}
      ${r ? doneBox(r) : ''}
      ${!court || r ? paperBox(r) : ''}`);
    OS.msg = ''; screenFor = 'office';
    thumbs();
  }
  async function thumbs() {
    const it = OS.item, docs = {};
    for (let k = 0; k < it.pages.length; k++) {
      const box = $('of-th' + k); if (!box) return; const pg = it.pages[k];
      try {
        if (pg.page) {
          docs[pg.f.path] = docs[pg.f.path] || await pdfLib().getDocument({data: new Uint8Array(await invoke('scan_read', {path: pg.f.path})), isEvalSupported: false, standardFontDataUrl: 'standard_fonts/'}).promise;
          const p = await docs[pg.f.path].getPage(pg.page), vp = p.getViewport({scale: 0.22}), c = document.createElement('canvas');
          c.width = vp.width; c.height = vp.height; await p.render({canvasContext: c.getContext('2d'), viewport: vp}).promise; box.appendChild(c);
        } else {
          const url = URL.createObjectURL(new Blob([new Uint8Array(await invoke('scan_read', {path: pg.f.path}))])); const im = document.createElement('img'); im.src = url; box.appendChild(im);
        }
      } catch (e) { box.textContent = 'Can\'t show'; }
    }
  }
  function paperBox(r) {
    const it = OS.item, ch = ['Mailed after approval', 'Picked up after approval', 'Not requested', 'Scan-and-printed or copied before approval'];
    return `<div class="box"><h3>Filer's paper copy</h3>
      <div class="btnrow"><button type="button" data-a="of-print" ${r ? '' : 'disabled'}>Print filer's copy</button> <span class="small">${r ? '' : 'works after approved'}</span>
        <label class="chipl"><input type="checkbox" id="of-env" ${it.env ? 'checked' : ''}> Print envelope</label> <label class="chipl">Copies requested <input type="number" id="of-copies" min="1" value="${it.copies}" style="width:60px"></label></div>
      <p>${ch.map(x => `<label class="chipl"><input type="radio" name="of-paper" value="${esc(x)}" ${it.paper === x ? 'checked' : ''}> ${esc(x)}</label>`).join(' ')}</p>
      <p class="small">If the filer asks for a paper copy, offer to have it ready for pickup shortly (while pointing to your public-facing-terminal if they are filing in person) or to mail it once the scan is approved for docketing. DOCKET VIEW's "Print filer's copy" button prints the docket-file as approved (with an envelope if desired) ensuring the filer's copy matches the record. Scanner's scan-and-print type features copy the pages only as initially scanned.</p>
      <p class="small">Print filer's copy opens the docket-file in your PDF reader to print. Printing the envelope and the number of copies from DOCKET VIEW itself isn't built yet.${NBY}</p>
      ${r ? `<div class="btnrow"><button type="button" data-a="of-paper-save">Log the filer's paper copy</button><button type="button" data-a="of-back">Back to the Scan Inbox</button></div>` : ''}</div>`;
  }
  function doneBox(r) {
    return `<div class="box okbox"><h3>Docketed ${esc(r.id)}${r.court ? (r.mailed ? ' · notices mailed' : ' · notices not yet mailed') : ''}</h3>
      <p>Stamp time ${esc(r.stamp)} · Scan time ${esc(r.scanT)} · Docketed time ${esc(tOnly(r.at))}, by ${esc(r.who)}</p>
      <p>${r.check ? `Page check: ${esc(r.check)}.` : 'Page check: not marked.'}</p>
      ${r.paper ? `<p>Filer's paper copy: ${esc(r.paper)}.</p>` : ''}
      ${r.court ? `<p>Rule 236 notice for all parties/attorneys of record: ${esc(r.recips.join(', ') || 'no one picked')}.</p>
        ${r.mailed ? `<p>Marked mailed ${esc(tstr(r.mailed))} by ${esc(r.mailedBy)}.</p>` : `<div class="btnrow"><button type="button" class="primary" data-a="of-mailed">Mark notices mailed</button> <span class="small">Once they are in the mail. Logged with your name, title and the time.</span></div>`}` : ''}
      ${r.officeDest ? `<p class="small">Also saved to your office's folder: ${esc(r.officeDest)}</p>` : ''}</div>`;
  }

  async function approveGo() {
    const O = OFF(), it = OS.item, d = keyOf(it.docket), court = it.by === 'Court';
    if (!d) return;
    if (!it.text.trim()) { OS.msg = '<p class="warn">Type the entry text first.</p>'; return approveScreen(); }
    const fname = `${folderOf(d)} ${it.date || 'undated'} ${String(it.time || '').replace(':', '')}`.trim().replace(/\s+/g, '_') + '.pdf';
    let res;
    try {
      const built = await invoke('compose_pdf', {items: it.pages.map(pg => pg.page ? {path: pg.f.path, page: pg.page} : {path: pg.f.path}), name: fname});
      res = await invoke('file_add', {docket: d, kind: 'entries', src: built});
    } catch (e) { OS.msg = `<p class="warn">Nothing was docketed: ${esc(e)}</p>`; return approveScreen(); }
    ensureDocket(d, {}); const D = S.dockets[d];
    const mk = text => { const id = P.idOf(D.short, D.next_id++); D.known = D.known || []; D.known.push({id, date: it.date, keys: [it.date + '|' + norm(text)], texts: [text]}); const l = {id, date: it.date, text, clerk: {by: whoText(), at: now(), code: it.code || null, filed_by: it.by}}; D.lines = D.lines || []; D.lines.push(l); D.clerk_lines = D.clerk_lines || []; D.clerk_lines.push(l); return l; };
    const line = mk(it.text.trim());
    S.entry_files = S.entry_files.filter(f => !(f.docket === d && f.name === res.name));
    S.entry_files.push({docket: d, folder: folderOf(d), name: res.name, dest: res.dest, sha256: res.sha256, bytes: res.bytes, added_at: now(), line_id: line.id, why: `Approved from the Scan Inbox by ${whoText()}.`, source: {how: 'scan_inbox', label: 'court', scanner: O.scanners[it.files[0].scanner].name, scanned_at: new Date(it.files[0].modified * 1000).toISOString(), from: it.pages.map(pg => pg.f.name + (pg.page ? ' p' + pg.page : ''))}});
    const persons = ((O.mailing[d] || {}).persons || []);
    const recips = court ? (it.recips || []).map(k => persons[k]).filter(Boolean) : [];
    let r236 = null; if (court) { r236 = mk("RULE 236 NOTICE TO ALL PARTIES/ATTY'S OF RECORD"); r236.no_file = true; }
    if (!LIST().includes(d)) S.setup_dockets = [...LIST(), d];
    let officeDest = '';
    if (it.office && O.office_dir) { try { const c = await invoke('office_copy', {docket: d, kind: 'entries', name: res.name, dir: O.office_dir}); officeDest = c.dest; } catch (e) { OS.msg = `<p class="warn">Docketed, but not saved to your office's folder: ${esc(e)}</p>`; } }
    O.office_save = !!it.office;
    const r = {id: line.id, docket: d, name: res.name, court, at: now(), who: whoText(), stamp: it.time ? tOnly(`${it.date}T${it.time}`) : '', scanT: tOnly(new Date(it.files[0].modified * 1000).toISOString()), check: it.check, paper: '', recips: recips.map(p => p.name), officeDest, r236: r236 ? r236.id : null};
    it.files.forEach(f => { O.inbox[fkey(f)] = {status: 'docketed', id: r.id, at: r.at, by: r.who}; });
    await offLog(`Docketed ${line.id} on ${d} from the Scan Inbox (${plural(it.pages.length, 'page')}, ${it.by || 'filer not picked'}${it.code ? ', code ' + it.code : ''})${court ? `; Rule 236 line ${r236.id} added, notice for ${r.recips.join(', ') || 'no one'}` : ''}`);
    OS.done = r; approveScreen();
  }

  // Mailing list for one docket, opened from the main page (Mailing list row) or a court notice.
  function mailingList(d) {
    const O = OFF(); O.mailing[d] = O.mailing[d] || {persons: []}; const L = O.mailing[d];
    screen('Mailing list · ' + esc(d), `${OS.msg}<p class="small">Only officials see this list. Every mailing address DOCKET VIEW has found on this docket's filings, newest first. Notices go to the last known good address by default.</p>
      <p class="small">Finding addresses on the filings by itself isn't built yet${NBY}; for now addresses are added by hand.</p>
      ${L.persons.map((p, k) => `<div class="box"><h3>${esc(p.name)} <span class="small">${esc(p.role || '')}</span></h3>
        ${(p.addresses || []).length ? `<table><tr><th>Address</th><th>From</th><th></th></tr>${p.addresses.map((a, j) => `<tr><td>${esc(a.text).replace(/\n/g, '<br>')}${a.good ? ' <span class="ok small">✓ Last known good</span>' : ''}<br>${a.conf ? CONF : ''}${a.acp ? ACP : ''}</td><td class="small">${esc(a.from)}${a.conf ? '<br>Kept from the other parties and the public.' : ''}${a.switched ? `<br>${esc(a.switched)}` : ''}</td>
          <td>${a.good ? '' : `<button type="button" data-a="of-good" data-k="${k}" data-j="${j}">Use as good address</button>`} <button type="button" data-a="of-conf" data-k="${k}" data-j="${j}">${a.conf ? 'Unmark confidential' : 'Mark confidential'}</button></td></tr>`).join('')}</table>` : '<p class="flag small">No address yet.</p>'}
        ${OS.add === k ? `<div class="formgrid"><label>Address <textarea id="of-addr" rows="2"></textarea></label></div><p><label><input type="checkbox" id="of-acp"> Address Confidentiality Program substitute address</label></p><div class="btnrow"><button type="button" data-a="of-addr-ok" data-k="${k}">Save address</button></div>`
          : `<div class="btnrow"><button type="button" data-a="of-addr" data-k="${k}">+ Add address</button></div>`}</div>`).join('')}
      <div class="box"><h3>Add someone</h3><div class="formgrid"><label>Name <input id="of-pn"></label><label>Role <select id="of-pr"><option>Plaintiff</option><option>Defendant</option><option>Intervenor</option><option>Attorney</option></select></label></div>
        <div class="btnrow"><button type="button" data-a="of-person">Add to the mailing list</button></div><p class="small">Each change is logged with a name, title and time.</p></div>
      <div class="btnrow"><button type="button" data-a="of-ml-back">Done</button></div>`);
    OS.msg = ''; screenFor = 'office';
  }

  async function pickDir() { const r = await T.dialog.open({directory: true, multiple: false}); return r && (typeof r === 'string' ? r : r.path); }
  const val = id => ($(id) || {}).value || '';
  function grabApprove() {
    const it = OS.item; if (!it) return;
    const p = document.querySelector('input[name="of-paper"]:checked'); if (p) it.paper = p.value;
    if ($('of-env')) it.env = $('of-env').checked; if ($('of-copies')) it.copies = Number($('of-copies').value) || 1;
    if (OS.done) return;
    if ($('of-f-docket')) { it.docket = val('of-f-docket'); it.date = val('of-f-date'); it.time = val('of-f-time'); it.code = val('of-f-code'); it.text = val('of-f-text'); }
    const b = document.querySelector('input[name="of-by"]:checked'); if (b) it.by = b.value;
    if ($('of-office')) it.office = $('of-office').checked; if ($('of-pr-env')) it.prEnv = $('of-pr-env').checked; if ($('of-pr-copy')) it.prCopy = $('of-pr-copy').checked;
  }
  const afterSetup = () => { const t = OS.after; OS.after = null; if (t) return goOffice(t); closeScreen(); };
  const backFromMl = () => { OS.ml = null; OS.add = null; if (OS.item && screenFor === 'office' && OS.fromItem) { OS.fromItem = false; OS.item.recips = null; return approveScreen(); } closeScreen(); };

  document.addEventListener('change', ev => { const t = ev.target; if (screenFor !== 'office' || !OS.item || OS.done) return; if (t.name === 'of-by' || t.id === 'of-f-docket') { grabApprove(); if (t.name === 'of-by') OS.item.recips = null; approveScreen(); } });
  document.addEventListener('click', async ev => {
    const t = ev.target.closest && ev.target.closest('[data-a^="of-"]'); if (!t) return;
    const a = t.dataset.a, O = OFF(), k = Number(t.dataset.k);
    if (a === 'of-st') return;
    if (a !== 'of-recip' && a !== 'of-pdfmode') ev.stopPropagation();
    try {
      if (a === 'of-lib') { const p = await pickDir(); if (!p) return; try { await invoke('library_set', {dir: p}); LIB = await invoke('library_info'); } catch (e) { OS.msg = `<p class="warn">${esc(e)}</p>`; } return officeSetup(); }
      if (a === 'of-backup') { const p = await pickDir(); if (!p) return; O.backup = p; await offLog(`Backup folder set to ${p}`); return officeSetup(); }
      if (a === 'of-scdir') { const p = await pickDir(); if (!p) return; O.scanners[k].dir = p; await offLog(`${O.scanners[k].name} scan-to folder set to ${p}`); return officeSetup(); }
      if (a === 'of-pdfmode') { O.scanners[k].pdf = t.checked; await offLog(`PDF mode ${t.checked ? 'turned on' : 'turned off'} for ${O.scanners[k].name}`); return officeSetup(); }
      if (a === 'of-scn') { OS.edit['sc' + k] = 1; return officeSetup(); }
      if (a === 'of-scn-ok') { const n = val('of-scn' + k).trim(); if (n) { await offLog(`Scanner renamed from "${O.scanners[k].name}" to "${n}"`); O.scanners[k].name = n; } delete OS.edit['sc' + k]; return officeSetup(); }
      if (a === 'of-ti') { OS.edit['ti' + k] = 1; return officeSetup(); }
      if (a === 'of-ti-ok') { const n = val('of-ti' + k).trim(); if (n) { await offLog(`Title renamed from "${O.titles[k]}" to "${n}"`); O.titles[k] = n; } delete OS.edit['ti' + k]; return officeSetup(); }
      if (a === 'of-else') { grabOth(O); await offLog('Names under "Who else works here" saved'); OS.msg = '<p class="ok">Names saved.</p>'; return officeSetup(); }
      if (a === 'of-staff') { O.staff = O.titles.map((_, j) => val('of-st' + j).split('\n').map(x => x.trim()).filter(Boolean)); await offLog('Names under "Who works here" saved'); OS.msg = '<p class="ok">Names saved.</p>'; return officeSetup(); }
      if (a === 'of-code-add') { O.codes.push({code: '', meaning: ''}); OS.edit['co' + (O.codes.length - 1)] = 1; return officeSetup(); }
      if (a === 'of-code-ed') { OS.edit['co' + k] = 1; return officeSetup(); }
      if (a === 'of-code-ok') { const c = val('of-cc' + k).trim(), m = val('of-cm' + k).trim(); if (!c) O.codes.splice(k, 1); else { O.codes[k] = {code: c, meaning: m}; await offLog(`Standard code ${c} saved (${m})`); } delete OS.edit['co' + k]; return officeSetup(); }
      if (a === 'of-code-rm') { const c = O.codes.splice(k, 1)[0]; await offLog(`Standard code ${c.code} removed`); return officeSetup(); }
      if (a === 'of-code-imp') { const r = await T.dialog.open({multiple: false, directory: false, filters: [{name: 'Code list', extensions: ['txt', 'csv', 'TXT', 'CSV']}]}); const path = r && (typeof r === 'string' ? r : r.path); if (!path) return;
        const raw = await invoke('text_read', {path}); let n = 0; raw.split(/\r?\n/).forEach(l => { const m = l.match(/^\s*"?([^,\t"]+)"?\s*[,\t]\s*"?(.*?)"?\s*$/); if (m && m[1].trim() && !/^code$/i.test(m[1].trim())) { const c = m[1].trim(); O.codes = O.codes.filter(x => x.code !== c); O.codes.push({code: c, meaning: m[2].trim()}); n++; } });
        await offLog(`Imported ${plural(n, 'standard code')} from ${path.split(/[\\/]/).pop()}`); OS.msg = `<p class="ok">Imported ${plural(n, 'code')}.</p>`; return officeSetup(); }
      if (a === 'of-finish') { grabOth(O); O.staff = O.titles.map((_, j) => $('of-st' + j) ? val('of-st' + j).split('\n').map(x => x.trim()).filter(Boolean) : O.staff[j]); const first = !O.setup_done; O.setup_done = true; await offLog(first ? 'Setup finished' : 'Setup saved'); if (!WHO) { OS.after = OS.after || 'inbox'; return whoPicker(); } return afterSetup(); }
      if (a === 'of-who') { const c = document.querySelector('input[name="of-who"]:checked'); if (!c) return; WHO = OS.who[Number(c.value)]; sessionStorage.setItem('dv.who', JSON.stringify(WHO)); await offLog(`${WHO.name} started using DOCKET VIEW`); return afterSetup(); }
      if (a === 'of-switch') { WHO = null; sessionStorage.removeItem('dv.who'); OS.after = 'inbox'; return whoPicker(); }
      if (a === 'of-refresh') return inboxScreen();
      if (a === 'of-open') return openScan(OS.batches[k]);
      if (a === 'of-back') { grabApprove(); OS.item = null; OS.done = null; OS.adding = false; return inboxScreen(); }
      if (a === 'of-pgopen') { await invoke('scan_open', {path: OS.item.pages[k].f.path}); return; }
      if (a === 'of-up' || a === 'of-down') { grabApprove(); const ps = OS.item.pages, j = a === 'of-up' ? k - 1 : k + 1; [ps[k], ps[j]] = [ps[j], ps[k]]; OS.item.check = ''; return approveScreen(); }
      if (a === 'of-rm') { grabApprove(); const pg = OS.item.pages.splice(k, 1)[0]; if (!OS.item.pages.some(x => x.f === pg.f)) OS.item.files = OS.item.files.filter(f => f !== pg.f); OS.item.check = ''; return approveScreen(); }
      if (a === 'of-addpages') { grabApprove(); OS.adding = !OS.adding; return approveScreen(); }
      if (a === 'of-addpage') { grabApprove(); const f = (await scanFiles()).find(x => x.path === t.dataset.p && String(x.modified) === t.dataset.m); if (f) { OS.item.files.push(f); OS.item.pages.push(...await pagesOf([f])); OS.item.check = ''; await offLog(`Added "${f.name}" to the scan being docketed`); } return approveScreen(); }
      if (a === 'of-checked') { grabApprove(); OS.item.check = 'checked by ' + whoText() + ', nothing missing or out of order'; await offLog(`Page check: checked, nothing missing or out of order (${plural(OS.item.pages.length, 'page')})`); return approveScreen(); }
      if (a === 'of-recip') { const it = OS.item; grabApprove(); it.recips = t.checked ? [...new Set([...(it.recips || []), k])] : (it.recips || []).filter(x => x !== k); return approveScreen(); }
      if (a === 'of-stamp') { grabApprove(); OS.item.stampEdit = true; return approveScreen(); }
      if (a === 'of-stamp-ok') { const s = val('of-stamp').trim(); if (s) { O.stamp = s; await offLog('Rule 236 stamp wording changed'); } OS.item.stampEdit = false; return approveScreen(); }
      if (a === 'of-office-dir') { grabApprove(); const p = await pickDir(); if (p) { O.office_dir = p; OS.item.office = true; await offLog(`Office folder set to ${p}`); } return approveScreen(); }
      if (a === 'of-approve') { grabApprove(); return approveGo(); }
      if (a === 'of-print') { const r = OS.done; grabApprove(); await invoke('lib_open', {docket: r.docket, kind: 'entries', name: r.name, reveal: false}); await offLog(`Filer's copy of ${r.id} opened to print (${OS.item.copies} requested${OS.item.env ? ', envelope wanted' : ''})`); return; }
      if (a === 'of-paper-save') { grabApprove(); const r = OS.done; r.paper = `${OS.item.paper.toLowerCase()}, recorded by ${whoText()}`; OS.item.files.forEach(f => { if (O.inbox[fkey(f)]) O.inbox[fkey(f)].paper = r.paper; }); await offLog(`Filer's paper copy for ${r.id}: ${OS.item.paper}`); return approveScreen(); }
      if (a === 'of-mailed') { const r = OS.done; r.mailed = now(); r.mailedBy = whoText(); OS.item.files.forEach(f => { if (O.inbox[fkey(f)]) O.inbox[fkey(f)].mailed = r.mailed; }); await offLog(`Rule 236 notices for ${r.id} marked mailed`); return approveScreen(); }
      if (a === 'of-ml') { if (!WHO) { if (!O.setup_done) return officeSetup(); OS.after = null; return whoPicker(); } OS.fromItem = screenFor === 'office' && !!OS.item; grabApprove(); OS.ml = keyOf(t.dataset.d || ''); if (!OS.ml) return; return mailingList(OS.ml); }
      if (a === 'of-ml-back') return backFromMl();
      if (a === 'of-person') { const n = val('of-pn').trim(); if (!n) return; O.mailing[OS.ml].persons.push({name: n, role: val('of-pr'), addresses: []}); await offLog(`${n} added to the mailing list of ${OS.ml}`); return mailingList(OS.ml); }
      if (a === 'of-addr') { OS.add = k; return mailingList(OS.ml); }
      if (a === 'of-addr-ok') { const txt = val('of-addr').trim(); if (!txt) return; const p = O.mailing[OS.ml].persons[k]; p.addresses = p.addresses || []; const first = !p.addresses.length;
        p.addresses.unshift({text: txt, from: `Added by hand by ${whoText()}, ${new Date().toLocaleDateString()}`, good: first, acp: $('of-acp').checked, conf: false, at: now()}); OS.add = null; await offLog(`Address added by hand for ${p.name} on ${OS.ml}`); return mailingList(OS.ml); }
      if (a === 'of-good') { const p = O.mailing[OS.ml].persons[k]; p.addresses.forEach(x => { x.good = false; }); const ad = p.addresses[Number(t.dataset.j)]; ad.good = true; ad.switched = `Switched by ${whoText()}, ${new Date().toLocaleDateString()}`; await offLog(`Good address for ${p.name} on ${OS.ml} switched`); return mailingList(OS.ml); }
      if (a === 'of-conf') { const p = O.mailing[OS.ml].persons[k], ad = p.addresses[Number(t.dataset.j)]; ad.conf = !ad.conf; await offLog(`${p.name}'s address on ${OS.ml} ${ad.conf ? 'marked' : 'unmarked'} confidential`); return mailingList(OS.ml); }
    } catch (e) { note(String(e), 9000); }
  }, true);

  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('screen').hidden) closeScreen(); });

  // ------------------------------------------------------------------ start
  (async () => {
    try {
      LIB = await invoke('library_info');
      try { INST = await invoke('instances_info'); } catch (_) {}
      if (INST.current) VIEW_KEY = 'docket-view.view.' + INST.current;
      loadView();
      S = (await invoke('state_load')) || blank();
      S.tags = S.tags || JSON.parse(JSON.stringify(DEFAULT_TAGS)); S.activity = S.activity || []; S.line_tags = S.line_tags || {};
      await refreshDisk();
    } catch (e) { S = blank(); note('DOCKET VIEW couldn\'t read its data: ' + e, 12000); }
    try { const info = await invoke('app_info'); $('ver').textContent = 'DOCKET VIEW ' + info.version; $('tlver').textContent = 'DOCKET VIEW ' + info.version; document.title = 'DOCKET VIEW ' + info.version; } catch (_) {}
    drawTop(); drawMain();
    try { const pd = JSON.parse(localStorage.getItem('dv.pending') || 'null'); if (pd && INST && pd.i === INST.current) { localStorage.removeItem('dv.pending'); await loadCk(); await loadOther(); showWizard(); await wizDrop(pd.paths); } } catch (_) {}
    window.__dvLean = {S: () => S, checkDocket, assignIds, datesInName, docketsInName, draw: () => drawMain(), canon, ocrLines, unsureWord, W: () => W, step1: () => wizStep1()};
  })();
})();
