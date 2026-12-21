// The N/N list, maintained by DOCKET VIEW and shipped with the app. Users can't change it.
// Every county starts as not checked yet; real checked data replaces this file in a later version.
// counties[name][type] = {pub: 'in'|'out'|'', avail: ''|'none'|'intranet_digital'|'intranet_paper'|'intranet'|'internet',
//   access, fees, checked (YYYY-MM-DD), source, party: {index: ''|'digital'|'paper'|'both'|'no', files: same}}
// checks[name] = [{date, what, source}], notes[name] = text, access[name] = {system, where, how}
window.DV_NN = {format: 'docket-view/nn-public@1', updated: '2026-12-19', types: ['Divorce', 'Custody', 'Abuse (PFA)', 'Support', "Orphans' Court"], counties: {}, checks: {}, notes: {}, access: {}, compat: {}};
