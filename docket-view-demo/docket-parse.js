// Docket View: reads a court docket ("Civil Case Print") into entries.
// Pure functions, no DOM, so the same code runs in the app and in tests.
//
// Rules (see README, stage 3):
// - The court's text is kept exactly: every printed line is kept as printed, and
//   the joined text only puts one space where a printed line wrapped.
// - The court's order is kept, even where dates step backwards.
// - The header that repeats on every page is dropped, and an entry that runs
//   across a page break is joined back together (and flagged for a look).
// - The party and address section is returned apart, so the app can keep it private.
// - Self-checks: entries vs separators, start and end markers, every line accounted
//   for, costs rows add up to the printed totals.
(function (root) {
  'use strict';
  const CW = 7.2; // Courier 12 pt: one character is 7.2 pt wide

  // pdf.js text items of one page -> printed lines, with their height on the page.
  function linesFromItems(items, pageHeight) {
    const rows = new Map();
    for (const it of items) {
      if (!it.str) continue;
      const y = Math.round(it.transform[5] * 2) / 2;
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(it);
    }
    const ys = [...rows.keys()].sort((a, b) => b - a); // top of the page first
    let x0 = Infinity;
    for (const y of ys) for (const it of rows.get(y)) if (it.str.trim()) x0 = Math.min(x0, it.transform[4]);
    x0 = Math.min(x0, 18);
    return ys.map(y => {
      const its = rows.get(y).sort((a, b) => a.transform[4] - b.transform[4]);
      let s = '';
      for (const it of its) {
        const col = Math.max(0, Math.round((it.transform[4] - x0) / CW));
        if (s.length < col) s += ' '.repeat(col - s.length);
        if (it.str.trim()) s = s.slice(0, col) + it.str;
        else if (s.length < col + it.str.length) s += ' '.repeat(col + it.str.length - s.length);
      }
      return {text: s.replace(/\s+$/, ''), y, top: pageHeight - y - 10, bottom: pageHeight - y + 2};
    });
  }

  const RX = {
    pageHead: /^\s*PYS\d+\s+.*Page\s+(\d+)\s*$/,
    printTitle: /^\s*Civil Case Print\s*$/,
    numCaption: /^(\d{4}-\d{3,6}(?:-[A-Z]{1,4}(?:-\d{4})?)?|\d{3,6}-[A-Z]{1,4}-\d{4})\s+(.+)$/,
    headField: /^\s*(Reference No|Case Type|Judgment\.|Judge Assigned|Disposed Desc|-+ Case Comments|Higher Crt)/,
    stars: /^\*{20,}$/,
    first: /^\s*(-\s+)+FIRST ENTRY(\s+-)+\s*$/,
    last: /^\s*(-\s+)+LAST ENTRY(\s+-)+\s*$/,
    sep: /^\s*-{20,}\s*$/,
    start: /^\s{0,3}(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\S.*)$/,
    cont: /^\s{8,}(\S.*)$/,
    escrow: /^\*\s*Escrow Information\s*\*$/,
    end: /^\*\s*End of Case Information\s*\*$/,
    money: /^\s+(\S.*?\S)\s{2,}(-?[\d,]*\.\d\d)\s+(-?[\d,]*\.\d\d)\s+(-?[\d,]*\.\d\d)\s*$/,
    totals: /^\s+(-?[\d,]*\.\d\d)\s+(-?[\d,]*\.\d\d)\s+(-?[\d,]*\.\d\d)\s*$/,
  };
  const iso = (m, d, y) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const okDate = (m, d, y) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === +y && t.getUTCMonth() === m - 1 && t.getUTCDate() === +d; };
  const num = s => Math.round(parseFloat(s.replace(/,/g, '')) * 100);
  const title = s => s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());

  // pages: [{lines:[{text, y, top, bottom}], width, height}]
  function parse(pages) {
    const out = {header: {}, parties: [], entries: [], costs: {rows: [], totals: null}, checks: [], warnings: [], unknown: []};
    const flat = []; // lines of the document with the page headers taken out
    let headRef = null;
    pages.forEach((pg, pi) => {
      const ls = pg.lines;
      let i = 0;
      const head = [];
      // A page's repeating header: page line, title, number + caption, then the case fields.
      while (i < ls.length && i < 14) {
        const t = ls[i].text;
        if (RX.pageHead.test(t) || RX.printTitle.test(t) || (head.length <= 3 && RX.numCaption.test(t.trim())) || RX.headField.test(t) || (!t.trim() && head.length)) { head.push(t); i++; }
        else break;
      }
      const norm = head.filter(t => !RX.pageHead.test(t)).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
      if (pi === 0) { headRef = norm; out.header.lines = head; }
      else if (norm !== headRef) out.warnings.push(`The repeated header on page ${pi + 1} differs from page 1.`);
      for (; i < ls.length; i++) flat.push({...ls[i], page: pi + 1});
    });

    // Header fields, from page 1.
    for (const t of out.header.lines || []) {
      let m;
      if ((m = t.trim().match(RX.numCaption)) && !out.header.number_printed) { out.header.number_printed = m[1]; out.header.caption = m[2].trim(); }
      if ((m = t.match(/^\s*PYS\d+\s+(.+?)\s{2,}Page/))) out.header.court_line = m[1].trim();
      if ((m = t.match(/Case Type\.*:\s*(.*?)\s{2,}/))) out.header.type_printed = m[1].trim();
      if ((m = t.match(/Filed\.*:\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/))) out.header.filed = iso(m[1], m[2], m[3]);
      if ((m = t.match(/Judge Assigned:\s*(.*?)\s{2,}/))) out.header.judge = m[1].trim();
    }
    const h = out.header;
    if (h.number_printed) {
      const m = h.number_printed.match(/^(\d{4})-0*(\d+)$/);
      h.number = m ? `${m[1]}-${m[2]}` : h.number_printed;
    }
    if (h.type_printed) h.type = title(h.type_printed);
    if (h.court_line) {
      const m = h.court_line.match(/^(.+?)\s+(PA|OH),\s*(.+)$/);
      if (m) { h.court = `${m[1]}, ${m[2]}`; h.office = /prothonotary/i.test(m[3]) ? 'Prothonotary' : /domestic/i.test(m[3]) ? 'Domestic Relations' : m[3].replace(/'s Office$/i, ''); }
    }

    // Walk the document.
    let k = 0;
    const take = () => flat[k++];
    // 1. Before FIRST ENTRY: the party section and the column title.
    let sawFirst = false, inParties = false;
    while (k < flat.length) {
      const l = take();
      const t = l.text;
      if (RX.first.test(t)) { sawFirst = true; break; }
      if (/General Index/.test(t) && /Attorney Info/.test(t)) { inParties = true; continue; }
      if (RX.stars.test(t.trim())) { inParties = false; continue; }
      if (/^\*\s*Date\s+Entries\s*\*$/.test(t.trim())) continue;
      if (inParties) { out.parties.push(t); continue; }
      if (t.trim()) out.unknown.push({page: l.page, text: t});
    }
    out.checks.push({ok: sawFirst, text: sawFirst ? 'FIRST ENTRY marker found' : 'No FIRST ENTRY marker found'});

    // 2. Entries.
    let cur = null, seps = 0, sawLast = false;
    const close = () => { if (cur) { cur.text = cur.lines.map(x => x.text).join(' '); out.entries.push(cur); cur = null; } };
    while (k < flat.length) {
      const l = take();
      const t = l.text;
      let m;
      if (RX.last.test(t)) { sawLast = true; break; }
      if (RX.sep.test(t)) { seps++; close(); continue; }
      if ((m = t.match(RX.start))) {
        close();
        const [, mo, d, y, rest] = m;
        if (!okDate(+mo, +d, +y)) out.warnings.push(`Entry ${out.entries.length + 1} has a date that doesn't exist: ${mo}/${d}/${y}.`);
        cur = {n: out.entries.length + 1, date: iso(mo, d, y), date_printed: `${mo}/${d}/${y}`, lines: [{text: rest.trim(), page: l.page, top: l.top, bottom: l.bottom}], pages: [l.page]};
        continue;
      }
      if ((m = t.match(RX.cont)) && cur) {
        cur.lines.push({text: m[1].trim(), page: l.page, top: l.top, bottom: l.bottom});
        if (!cur.pages.includes(l.page)) cur.pages.push(l.page);
        continue;
      }
      if (!t.trim()) continue;
      out.unknown.push({page: l.page, text: t});
    }
    close();
    out.checks.push({ok: sawLast, text: sawLast ? 'LAST ENTRY marker found' : 'No LAST ENTRY marker found, so the docket may be cut short'});

    // 3. Costs table and the end marker.
    let sawEnd = false, inEsc = false;
    while (k < flat.length) {
      const l = take();
      const t = l.text;
      let m;
      if (RX.end.test(t.trim())) { sawEnd = true; continue; }
      if (RX.escrow.test(t.trim())) { inEsc = true; continue; }
      if (RX.stars.test(t.trim()) || /^\*\s*Fees & Debits/.test(t.trim()) || /^\s*-{10,}\s+-{10,}\s*$/.test(t)) continue;
      if (inEsc && (m = t.match(RX.money))) { out.costs.rows.push({what: m[1], begin: m[2], paid: m[3], end: m[4]}); continue; }
      if (inEsc && (m = t.match(RX.totals))) { out.costs.totals = {begin: m[1], paid: m[2], end: m[3]}; continue; }
      if (t.trim()) out.unknown.push({page: l.page, text: t});
    }
    out.checks.push({ok: sawEnd, text: sawEnd ? '"End of Case Information" found, so no pages are missing at the end' : 'No "End of Case Information" line, so pages may be missing at the end'});

    // Self-checks.
    const n = out.entries.length;
    out.checks.push({ok: n > 0 && seps === n - 1, text: `${n} entries between FIRST and LAST, with ${seps} separator lines between them` + (seps === n - 1 ? '' : ` (expected ${n - 1})`)});
    out.checks.push({ok: out.entries.every(e => e.text.trim()), text: 'Every entry has a date and text'});
    let back = 0;
    out.entries.forEach((e, i) => {
      e.page_break = e.pages.length > 1;
      e.out_of_order = i > 0 && e.date < out.entries[i - 1].date;
      if (e.out_of_order) back++;
    });
    out.back_steps = back;
    out.page_breaks = out.entries.filter(e => e.page_break).length;
    if (out.costs.rows.length) {
      const s = k => out.costs.rows.reduce((a, r) => a + num(r[k]), 0);
      const t = out.costs.totals;
      const ok = !!t && s('begin') === num(t.begin) && s('paid') === num(t.paid) && s('end') === num(t.end);
      out.checks.push({ok, text: ok ? `Costs table: ${out.costs.rows.length} rows add up to the printed totals` : `Costs table: ${out.costs.rows.length} rows don't add up to the printed totals`});
    }
    out.checks.push({ok: out.unknown.length === 0, text: out.unknown.length ? `${out.unknown.length} printed line(s) didn't fit the layout and need a look` : 'Every printed line was accounted for'});
    return out;
  }

  // Typed or pasted entries: a line that starts with a date starts an entry, other lines continue it.
  function parsePasted(text) {
    const entries = [], problems = [];
    for (const raw of String(text || '').split(/\r?\n/)) {
      const t = raw.replace(/\s+$/, '');
      if (!t.trim() || RX.sep.test(t)) continue;
      const m = t.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+(\S.*)$/);
      if (m) {
        let [, mo, d, y, rest] = m;
        if (y.length === 2) y = '20' + y;
        if (!okDate(+mo, +d, +y)) problems.push(`"${mo}/${d}/${y}" isn't a real date.`);
        entries.push({n: entries.length + 1, date: iso(mo, d, y), date_printed: `${m[1]}/${m[2]}/${m[3]}`, lines: [{text: rest.trim()}], pages: []});
      } else if (entries.length) entries[entries.length - 1].lines.push({text: t.trim()});
      else problems.push(`This line comes before any date, so it was left out: ${t.trim().slice(0, 60)}`);
    }
    entries.forEach((e, i) => { e.text = e.lines.map(x => x.text).join(' '); e.page_break = false; e.out_of_order = i > 0 && e.date < entries[i - 1].date; });
    return {entries, problems};
  }

  // Short form of a docket number for entry IDs: 2018-802 -> 802, 00257-DR-2024 -> 257DR.
  function shortOf(docket) {
    const s = String(docket || '').trim();
    let m;
    if ((m = s.match(/^\d{4}-0*(\d+)$/))) return m[1];
    if ((m = s.match(/^0*(\d+)-([A-Z]+)-\d{4}$/i))) return m[1] + m[2].toUpperCase();
    return s.replace(/[^A-Za-z0-9]/g, '').slice(-8) || 'D';
  }
  const idOf = (short, seq) => `${short}-${String(seq).padStart(4, '0')}`;

  const api = {linesFromItems, parse, parsePasted, shortOf, idOf};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DVParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
