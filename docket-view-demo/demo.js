/* DOCKET VIEW click-to-try demo: stands in for the desktop app's own code. Everything here is
   made up, and nothing leaves this browser. Steps that need the desktop app show a note instead. */
(function () {
  'use strict';
  const KEY = 'dvdemo.state.v4';
  const L = (id, date, text) => ({id, date, text});
  const lines1 = [L('1234-0001', '2025-03-03', 'COMPLAINT FOR CUSTODY FILED'), L('1234-0002', '2025-03-03', 'NOTICE OF CUSTODY CONFERENCE'), L('1234-0003', '2025-03-20', 'CERTIFICATE OF SERVICE'),
    L('1234-0004', '2025-04-09', 'ORDER OF COURT: INTERIM CUSTODY'), L('1234-0005', '2025-04-09', "RULE 236 NOTICE TO ALL PARTIES/ATTY'S OF RECORD"), L('1234-0006', '2025-06-12', 'ENTRY OF APPEARANCE: R. LEE, ESQ. FOR DEFENDANT'),
    L('1234-0007', '2025-08-01', 'PETITION FOR CONTEMPT'), L('1234-0008', '2025-08-22', 'ORDER SCHEDULING HEARING'), L('1234-0009', '2025-10-02', 'HEARING HELD'), L('1234-0010', '2025-11-14', 'TRANSCRIPT OF HEARING 10/2/2025 FILED')];
  const lines2 = [L('0877-0001', '2024-05-06', 'PETITION FOR PROTECTION FROM ABUSE'), L('0877-0002', '2024-05-06', 'TEMPORARY ORDER'), L('0877-0003', '2024-05-20', 'FINAL ORDER BY AGREEMENT')];
  const lines3 = [L('0566-0001', '2025-02-10', 'PETITION FOR PROTECTION FROM ABUSE'), L('0566-0002', '2025-02-10', 'TEMPORARY ORDER DENIED'), L('0566-0003', '2025-02-24', 'HEARING HELD'),
    L('0566-0004', '2025-02-24', 'ORDER: PETITION DISMISSED'), L('0566-0005', '2025-02-24', "RULE 236 NOTICE TO ALL PARTIES/ATTY'S OF RECORD")];
  const lines4 = [L('0091-0001', '2026-01-20', 'PETITION FOR PROTECTION FROM ABUSE'), L('0091-0002', '2026-01-20', 'TEMPORARY ORDER'), L('0091-0003', '2026-01-30', 'HEARING CONTINUED'),
    L('0091-0004', '2026-02-13', 'FINAL ORDER AFTER HEARING'), L('0091-0005', '2026-02-13', "RULE 236 NOTICE TO ALL PARTIES/ATTY'S OF RECORD")];
  const lines5 = [L('0233-0001', '2025-04-14', 'COMPLAINT FOR SUPPORT FILED'), L('0233-0002', '2025-04-14', 'ORDER SCHEDULING SUPPORT CONFERENCE'), L('0233-0003', '2025-05-21', 'INTERIM ORDER OF SUPPORT'),
    L('0233-0004', '2025-06-09', 'DEMAND FOR HEARING'), L('0233-0005', '2025-09-15', 'FINAL ORDER OF SUPPORT')];
  const lines6 = [L('0157-0001', '2022-04-04', 'PETITION FOR GRANT OF LETTERS: JOHN DOE'), L('0157-0002', '2022-04-04', 'LETTERS OF ADMINISTRATION GRANTED'), L('0157-0003', '2022-07-18', 'INVENTORY FILED'),
    L('0157-0004', '2023-05-02', 'OBJECTIONS TO ACCOUNT: JANE DOE'), L('0157-0005', '2023-06-30', 'DECREE OF DISTRIBUTION')];
  const known = ls => ls.map(l => ({id: l.id, date: l.date, keys: [l.date + '|' + l.text.replace(/\s+/g, ' ').trim().toUpperCase()], texts: [l.text]}));
  const ef = (name, line) => ({docket: '2025-1234', folder: '2025-1234', name, dest: 'C:\\DOCKET VIEW\\2025-1234\\entries\\' + name, sha256: 'demo', bytes: 20000, added_at: '2026-12-01T12:00:00Z', line_id: line, why: 'Demo file.', source: {how: 'file', label: 'court'}});
  const SAMPLE = () => ({format: 'docket-view/library@1', mode: 'prose', setup_dockets: ['2025-1234', '2024-0877', '2025-0566', '2026-0091', '00233-DR-2025', '2022-0157'],
    dockets: {'2025-1234': {docket: '2025-1234', short: '1234', next_id: 11, known: known(lines1), lines: lines1, mismatches: [], caption: 'JANE DOE v. JOHN DOE', type: 'Custody'},
      '2024-0877': {docket: '2024-0877', short: '0877', next_id: 4, known: known(lines2), lines: lines2, mismatches: [], caption: 'JANE DOE v. JOHN DOE', type: 'Abuse (PFA)'},
      '2025-0566': {docket: '2025-0566', short: '0566', next_id: 6, known: known(lines3), lines: lines3, mismatches: [], caption: 'JOHN DOE v. JANE DOE', type: 'Abuse (PFA)'},
      '2026-0091': {docket: '2026-0091', short: '0091', next_id: 6, known: known(lines4), lines: lines4, mismatches: [], caption: 'JANE M. DOE v. JOHN A. DOE', type: 'Abuse (PFA)'},
      '00233-DR-2025': {docket: '00233-DR-2025', short: '0233', next_id: 6, known: known(lines5), lines: lines5, mismatches: [], caption: 'JANE DOE v. JOHN DOE', type: 'Support'},
      '2022-0157': {docket: '2022-0157', short: '0157', next_id: 6, known: known(lines6), lines: lines6, mismatches: [], caption: 'IN RE: ESTATE OF ROBERT DOE, DECEASED', type: 'Orphans\' Court'}},
    index_files: [], entry_files: [ef('2025-1234_complaint_2025-03-03.pdf', '1234-0001'), ef('2025-1234_order_2025-04-09.pdf', '1234-0004')], line_tags: {}, activity: [{at: '2026-12-21T12:00:00Z', text: 'Demo started with made-up dockets.'}],
    office: {setup_done: true, titles: ['Prothonotary', 'First Deputy Prothonotary', 'Deputy Prothonotaries'], staff: [['A. Smith'], ['J. Smith'], ['R. Jones', 'K. Brown']],
      scanners: [{name: 'Front counter', dir: 'C:\\Scans\\Front counter', pdf: false}, {name: 'Scanner 2', dir: '', pdf: false}, {name: 'Scanner 3', dir: '', pdf: false}, {name: 'Scanner 4', dir: '', pdf: false}],
      codes: [{code: '014', meaning: 'Petition to modify custody'}, {code: '021', meaning: 'Order of court'}, {code: '036', meaning: 'Certificate of service'}],
      backup: '\\\\backup-server\\DOCKET VIEW backups', inbox: {}, mailing: {'2025-1234': {persons: [
        {name: 'Jane Doe', role: 'Plaintiff', addresses: [{text: '100 Sample St, Anytown, PA 00000', from: 'Confidential Information Form with petition to modify custody, 12/20/2026', good: true, conf: true}]},
        {name: 'R. Lee, Esq.', role: 'Attorney', addresses: []},
        {name: 'Sam Rivera', role: 'Intervenor', addresses: [{text: 'PO Box 0000, Anytown, PA 00000', from: 'Entry of appearance, 6/12/2025', good: true, acp: true}]}]}}}});
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || SAMPLE(); } catch (_) { return SAMPLE(); } };
  const t0 = Math.floor(Date.now() / 1000) - 3600;
  const SCANS = [{scanner: 0, name: 'scan_2025-1234_p1.jpg', modified: t0, bytes: 90000}, {scanner: 0, name: 'scan_2025-1234_p2.jpg', modified: t0 + 12, bytes: 90000}, {scanner: 0, name: 'scan_2025-1234_order.jpg', modified: t0 + 900, bytes: 90000}]
    .map(s => ({...s, path: 'demo/' + s.name}));
  const bytesOf = async url => new Uint8Array(await (await fetch(url)).arrayBuffer());
  const PDFS = ['2025-1234_complaint_2025-03-03.pdf', '2025-1234_order_2025-04-09.pdf'];
  const DESK = 'Demo: this step works in the DOCKET VIEW desktop app.';
  function toast(t) { let n = document.getElementById('demotoast'); if (!n) { n = document.createElement('div'); n.id = 'demotoast'; document.body.appendChild(n); } n.textContent = t; n.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { n.hidden = true; }, 5000); }
  const H = {
    library_info: () => ({dir: 'C:\\DOCKET VIEW', default: 'C:\\DOCKET VIEW', exists: true}),
    instances_info: () => ({current: 0, list: [{i: 0, name: 'Demo instance', dir: 'C:\\DOCKET VIEW'}], paid: false, test: false}),
    instances_summary: () => ({list: [], backups_dir: 'DOCKET VIEW backups'}),
    state_load: () => load(), state_save: a => { try { localStorage.setItem(KEY, JSON.stringify(a.state)); } catch (_) {} return null; },
    get_settings: () => ({}), app_info: () => ({version: '0.6.4 (demo)'}), lib_list: () => [],
    scan_list: () => SCANS, scan_read: async a => bytesOf(a.path), pdf_read: async a => bytesOf(a.path),
    lib_pdf: async a => bytesOf('demo/' + (PDFS.includes(a.name) ? a.name : PDFS[1])),
    compose_pdf: a => a.name, file_add: a => ({name: String(a.src).split(/[\\/]/).pop(), dest: 'C:\\DOCKET VIEW\\' + a.docket + '\\entries\\' + String(a.src).split(/[\\/]/).pop(), sha256: 'demo', bytes: 20000, status: 'copied'}),
    nn_load: () => null, nn_save: () => null, clerk_key: () => null, set_update_url: () => null,
  };
  window.__TAURI__ = {
    core: {invoke: async (c, a) => { if (c in H) return H[c](a || {}); toast(DESK); throw DESK; }},
    dialog: {open: async () => { toast('Demo: picking files and folders works in the DOCKET VIEW desktop app.'); return null; }},
    event: {listen: async () => () => {}}, webview: {getCurrentWebview: () => ({onDragDropEvent: () => {}})},
  };
  window.addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('div'); b.id = 'demobanner';
    b.innerHTML = '<b style="flex:none"><span class="dv">DOCKET VIEW </span>demo</b><span class="note">· Made-up dockets and people. Nothing leaves your browser. Steps that need the desktop app show a note.</span><span class="lead"><span class="ll">Start the demo over in:</span><span class="ls">Start over:</span></span>' + [['prose', 'pro se'], ['client', 'client'], ['clerk', 'clerk']].map(([m, t]) => `<button type="button" class="demoreset" data-m="${m}"><span class="lng">Start the demo over in </span>${t}<span class="md"> mode</span></button>`).join('');
    document.body.prepend(b);
    // After a restart, switch to the picked mode the normal way: open the mode menu and pick it, with that mode's usual warning.
    const want = sessionStorage.getItem('dvdemo.want');
    if (want) { sessionStorage.removeItem('dvdemo.want'); let n = 0; const go = () => { const mb = document.getElementById('modebtn');
      if (!mb || !/mode/.test(mb.textContent) || ++n < 3) { if (n < 60) setTimeout(go, 150); return; }
      mb.click(); setTimeout(() => { const p = document.querySelector(`[data-a="mode-pick"][data-m="${want}"]`); if (p) p.click(); }, 150); }; setTimeout(go, 300); }
    b.querySelectorAll('.demoreset').forEach(x => { x.onclick = ev => { ev.stopPropagation(); try { const m = x.dataset.m, st = SAMPLE(); st.mode = m === 'prose' ? 'client' : 'prose'; localStorage.setItem(KEY, JSON.stringify(st)); sessionStorage.clear(); sessionStorage.setItem('dvdemo.want', m); } catch (_) {} location.reload(); }; });
  });
})();
