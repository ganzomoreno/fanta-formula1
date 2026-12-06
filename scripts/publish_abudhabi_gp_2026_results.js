/**
 * publish_abudhabi_gp_2026_results.js — GP Abu Dhabi (Yas Marina), 06/12/2026 (round 24, finale).
 *
 * Griglia = ordine delle qualifiche (nessuna penalita' di griglia trovata; confermato dalla grafica TV).
 * Arrivo: classifica finale (formula1.com, gpfans, grandprix.com) con la penalita' post-gara a NORRIS
 *   (+5s → scende 5° dietro RUS; formula1.com "McLaren lose teams' P3").
 *   Ritirati: BOR, BOT, LIN.
 * DOTD (formula1.com): VER 26.6% +3, PIA 23.2% +2, NOR 11.9% +1.
 *
 * SOSTITUZIONE: la riga OCO porta il risultato di Rafael Camara (18 → P15).
 */
require('dotenv').config({ path: '.env.local', quiet: true });
const { createClient } = require('@supabase/supabase-js');
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const DRY = process.argv.includes('--dry');

const RACE_ID = '85121b6a-82c7-42d9-bbc2-f6fe3e6682d4'; // GP Abu Dhabi

const DOTD = ['VER', 'PIA', 'NOR'];

// [griglia, arrivo, dnf]
const RESULTS = {
  VER: [4, 1, false], PIA: [5, 2, false], ANT: [2, 3, false], RUS: [3, 4, false],
  NOR: [7, 5, false], HAM: [6, 6, false], LEC: [8, 7, false], HAD: [1, 8, false],
  GAS: [11, 9, false], BEA: [14, 10, false], COL: [13, 11, false], HUL: [12, 12, false],
  LAW: [10, 13, false], SAI: [15, 14, false],
  OCO: [18, 15, false], // = Camara (sostituto di Ocon)
  ALO: [19, 16, false], ALB: [17, 17, false], STR: [20, 18, false], PER: [22, 19, false],
  BOR: [16, null, true], BOT: [21, null, true], LIN: [9, null, true],
};

async function main() {
  const { data: pilots, error } = await sb.from('pilots').select('id, abbreviation, owner_team_id');
  if (error) throw error;
  const byAbbr = Object.fromEntries(pilots.map(p => [p.abbreviation, p]));
  for (const a of Object.keys(RESULTS)) if (!byAbbr[a]) throw new Error(`Pilota mancante: ${a}`);
  if (Object.keys(RESULTS).length !== 22) throw new Error('Servono 22 righe');
  const fin = Object.values(RESULTS).filter(r => r[1]).map(r => r[1]);
  if (new Set(fin).size !== fin.length) throw new Error('Arrivi duplicati');
  if (new Set(Object.values(RESULTS).map(r => r[0])).size !== 22) throw new Error('Griglia duplicata');
  const { data: lu } = await sb.from('lineups').select('team_id, pilot_id, teams:team_id(name)').eq('race_id', RACE_ID);
  const owner = Object.fromEntries(pilots.map(p => [p.id, p.owner_team_id]));
  const bad = lu.filter(l => owner[l.pilot_id] !== l.team_id);
  if (bad.length) throw new Error(`Formazioni con piloti non in rosa: ${bad.map(b => b.teams.name).join(', ')}`);
  console.log(`✓ Validazione OK: 22 righe, ${lu.length} righe formazione coerenti`);
  const rows = Object.entries(RESULTS).map(([a, [g, pos, dnf]]) => ({
    race_id: RACE_ID, pilot_id: byAbbr[a].id, grid_position: g, position: pos,
    dotd_rank: DOTD.includes(a) ? DOTD.indexOf(a) + 1 : null, dnf }));
  if (DRY) { console.log('(--dry: nessuna scrittura)'); return; }
  const { error: eDel } = await sb.from('race_results').delete().eq('race_id', RACE_ID);
  if (eDel) throw eDel;
  const { error: eIns } = await sb.from('race_results').insert(rows);
  if (eIns) throw eIns;
  console.log(`✓ race_results GP Abu Dhabi inseriti: ${rows.length} righe (DOTD: ${DOTD.join(', ')})`);
}
main().catch(e => { console.error('ERRORE:', e.message || e); process.exit(1); });
