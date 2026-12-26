// Arena, replay, leaderboard, version-compare and developer screens.
// Every number on every screen comes from the duel engine at render time.
import { playFullDuelTwoPlayingsSeatsSwapped, explainWhyOrderWasWonOrLost }
  from './duel-engine-sealed-bid-rules.js';
import { BUILT_IN_BOTS, botByName } from './bots-sprint-marge-taktik-zufall.js';
import { roundRobinLeaderboardWinsDrawsLossesPointsAverage, compareTaktikXvsYSameOpponentsSameSeeds }
  from './leaderboard-and-version-compare.js';
import { BOT_INTERFACE_CONTRACT, exportDuelLogAsJson, importDuelLogFromJson }
  from './developer-bot-interface-export-import.js';

const params = new URLSearchParams(location.search);
const state = {
  screen: params.get('shot') || 'arena',
  botOne: params.get('a') || 'Marge',
  botTwo: params.get('b') || 'Zufall-fix',
  seed: params.get('seed') || '106',
  step: Number(params.get('step') || 12),       // orders revealed in playing 1
  replayPlaying: Number(params.get('playing') || 1),
  replayOrder: Number(params.get('order') || 16),
  timer: null,
};
let log = playFullDuelTwoPlayingsSeatsSwapped(botByName(state.botOne), botByName(state.botTwo), state.seed);
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const capBar = left => '<div class="capbar">' +
  Array.from({ length: 24 }, (_, i) => '<i class="' + (i < left ? 'full' : '') + '"></i>').join('') + '</div>';

function botCard(seat, name, tagline, bid, valid, reason, capLeft, score, isWinner) {
  return '<div class="botcard' + (isWinner ? ' winner' : '') + '">' +
    '<div class="seat">SEAT ' + seat + (seat === 'A' ? ' · WINS TIES' : '') + '</div>' +
    '<div class="botname">' + esc(name) + '</div><div class="tagline">' + esc(tagline) + '</div>' +
    '<div class="bidlabel">SEALED BID, REVEALED</div>' +
    '<div class="bid">' + (bid === null ? 'PASS' : bid) + '</div>' +
    '<div class="valid' + (valid ? '' : ' bad') + '">' + (valid ? '✓ ' : '✗ ') + esc(reason) + '</div>' +
    capBar(capLeft) +
    '<div class="scoreline"><span>Capacity ' + capLeft + ' / 24</span><span>Score <b>' + score + '</b></span></div></div>';
}
function orderCard(row, playingLabel) {
  const banner = row.winner
    ? row.winner.toUpperCase() + ' WINS — ' + (row.tie ? 'tie → Seat A'
        : row.validA && row.validB ? 'lowest valid bid ' + Math.min(row.bidA, row.bidB) + ' < ' + Math.max(row.bidA, row.bidB)
        : 'only valid bid')
    : 'NO VALID BID — order goes to nobody';
  return '<div class="ordercard"><div class="ordertitle">ORDER ' + row.order + ' / 30 · ' + playingLabel + '</div>' +
    '<div class="ordernums"><div>SIZE<b>' + row.size + '</b>units</div>' +
    '<div>CEILING<b>' + row.ceiling + '</b>points max</div>' +
    '<div>COST<b>' + row.cost + '</b>3 × ' + row.size + ' units</div></div>' +
    '<div class="winbanner' + (row.winner ? '' : ' none') + '">' + esc(banner) + '</div>' +
    (row.winner ? '<div class="profit">Profit: ' + (row.winnerSeat === 'A' ? row.bidA : row.bidB) +
      ' − ' + row.cost + ' = +' + row.profit + ' · cap −' + row.size + '</div>'
      : '<div class="profit">Nobody spends capacity, nobody scores</div>') + '</div>';
}
function ledgerRows(rows, upto) {
  return rows.slice(Math.max(0, upto - 4), upto).map(r =>
    '<tr class="' + (r.order === upto ? 'now' : '') + '"><td>#' + r.order + '</td><td>size ' + r.size +
    ' · ceil ' + r.ceiling + '</td><td>' + esc(r.seatA) + ' ' + (r.bidA === null ? 'pass' : r.bidA) +
    ' vs ' + esc(r.seatB) + ' ' + (r.bidB === null ? 'pass' : r.bidB) + '</td><td>' +
    (r.winner ? esc(r.winner) + ' +' + r.profit : 'nobody') + '</td><td>' + r.scoreA + '–' + r.scoreB + '</td></tr>').join('');
}
const RULES_STRIP = '<div class="rules"><b>30 orders</b> · <b>24 capacity</b> each · valid only if ' +
  '<b>cost &lt; bid ≤ ceiling</b> · <b>lowest valid bid wins</b> · <b>Seat A wins ties</b> · ' +
  'no valid bid → nobody · played <b>twice, seats swapped</b></div>';

function renderArena() {
  const rows = log.playings[0].rows;
  const row = rows[Math.min(30, Math.max(1, state.step)) - 1];
  const tag = n => (BUILT_IN_BOTS.find(b => b.name === n) || {}).tagline || '';
  app.innerHTML = '<section class="screen on"><div class="duelgrid">' +
    botCard('A', row.seatA, tag(row.seatA), row.bidA, row.validA, row.reasonA, row.capA, row.scoreA, row.winnerSeat === 'A') +
    orderCard(row, 'PLAYING 1 OF 2 · seats swap next') +
    botCard('B', row.seatB, tag(row.seatB), row.bidB, row.validB, row.reasonB, row.capB, row.scoreB, row.winnerSeat === 'B') +
    '</div><div class="bottomstrip"><div class="ledger"><h3>DUEL LEDGER — EVERY ORDER, BOTH BIDS</h3><table>' +
    ledgerRows(rows, row.order) + '</table></div>' +
    '<div class="controls">' + RULES_STRIP +
    '<div class="ctlrow"><button id="back">◀ Step</button><button id="play">▶ Play</button>' +
    '<button id="pause">❚❚ Pause</button><button id="fwd">Step ▶</button>' +
    '<select id="botA">' + BUILT_IN_BOTS.map(b => '<option' + (b.name === state.botOne ? ' selected' : '') + '>' + b.name + '</option>').join('') + '</select>' +
    '<select id="botB">' + BUILT_IN_BOTS.map(b => '<option' + (b.name === state.botTwo ? ' selected' : '') + '>' + b.name + '</option>').join('') + '</select>' +
    '<input id="seed" value="' + esc(state.seed) + '" aria-label="seed"><button id="rerun">Run duel</button></div>' +
    '</div></div></section>';
  const step = d => { state.step = Math.min(30, Math.max(1, state.step + d)); render(); };
  document.getElementById('fwd').onclick = () => step(1);
  document.getElementById('back').onclick = () => step(-1);
  document.getElementById('play').onclick = () => {
    clearInterval(state.timer);
    state.timer = setInterval(() => { if (state.step >= 30) clearInterval(state.timer); else step(1); }, 900);
  };
  document.getElementById('pause').onclick = () => clearInterval(state.timer);
  document.getElementById('rerun').onclick = () => {
    state.botOne = document.getElementById('botA').value;
    state.botTwo = document.getElementById('botB').value;
    state.seed = document.getElementById('seed').value || '106';
    state.step = 1;
    log = playFullDuelTwoPlayingsSeatsSwapped(botByName(state.botOne), botByName(state.botTwo), state.seed);
    render();
  };
}
function renderReplay() {
  const playing = log.playings[state.replayPlaying - 1];
  const row = playing.rows[Math.min(30, Math.max(1, state.replayOrder)) - 1];
  const tag = n => (BUILT_IN_BOTS.find(b => b.name === n) || {}).tagline || '';
  app.innerHTML = '<section class="screen on"><div class="replaygrid"><div>' +
    '<h2 class="big">Replay: reopen from seed</h2>' +
    '<div class="sub">Same seed + same bots = exactly the same duel log. Step order by order, both playings.</div>' +
    '<div class="hashbox" style="margin-top:10px"><div class="lab">SEED</div><div class="bigmono">' + esc(log.seed) + '</div>' +
    '<div class="lab">DUEL-LOG HASH</div><div class="bigmono">' + log.hash + '</div>' +
    '<div class="sub">Final: ' + esc(log.botOne) + ' ' + log.totalOne + ' — ' + log.totalTwo + ' ' + esc(log.botTwo) +
    ' · ' + esc(log.winner) + ' wins · seats swapped in playing 2</div></div>' +
    '<div class="ctlrow"><button id="rback">◀ Prev order</button><button id="rfwd">Next order ▶</button>' +
    '<button id="rswap">Playing ' + (state.replayPlaying === 1 ? '2 (seats swapped)' : '1') + '</button></div>' +
    '<div class="dots">' + playing.rows.map(r => '<i class="' +
      (r.order === row.order ? 'now' : r.order < row.order ? 'done' : '') + '">' + r.order + '</i>').join('') + '</div>' +
    '</div><div><div class="duelgrid compact" style="grid-template-columns:1fr 1.25fr 1fr;height:262px">' +
    botCard('A', row.seatA, tag(row.seatA), row.bidA, row.validA, row.reasonA, row.capA, row.scoreA, row.winnerSeat === 'A') +
    orderCard(row, 'PLAYING ' + state.replayPlaying + ' OF 2') +
    botCard('B', row.seatB, tag(row.seatB), row.bidB, row.validB, row.reasonB, row.capB, row.scoreB, row.winnerSeat === 'B') +
    '</div><div class="why">Why: ' + esc(explainWhyOrderWasWonOrLost(row)) + '</div></div></div></section>';
  document.getElementById('rfwd').onclick = () => { state.replayOrder = Math.min(30, state.replayOrder + 1); render(); };
  document.getElementById('rback').onclick = () => { state.replayOrder = Math.max(1, state.replayOrder - 1); render(); };
  document.getElementById('rswap').onclick = () => { state.replayPlaying = state.replayPlaying === 1 ? 2 : 1; render(); };
}
function renderLeaderboard() {
  const board = roundRobinLeaderboardWinsDrawsLossesPointsAverage();
  app.innerHTML = '<section class="screen on"><h2 class="big">Leaderboard — round-robin of all built-in bots</h2>' +
    '<div class="sub">Every pair, seeds ' + board.seeds.join(', ') + ', each duel played twice with seats swapped · ' +
    '3 points per win, 1 per draw · ' + board.duels.length + ' duels, all from the real engine</div>' +
    '<table class="board"><tr><th style="text-align:left">BOT</th><th>WINS</th><th>DRAWS</th><th>LOSSES</th>' +
    '<th>LEAGUE POINTS</th><th>AVG SCORE</th></tr>' +
    board.rows.map((r, i) => '<tr class="' + (i === 0 ? 'first' : '') + '"><td class="name">' + (i + 1) + '. ' +
      esc(r.name) + '<small>' + esc(r.tagline) + '</small></td><td>' + r.w + '</td><td>' + r.d + '</td><td>' + r.l +
      '</td><td>' + r.pts + '</td><td>' + r.avg.toFixed(1) + '</td></tr>').join('') + '</table>' +
    '<div class="sub" style="margin-top:10px">Sprint wins orders cheap and burns its 24 capacity early; ' +
    'margin and adaptive bidding keep scoring across all 30 orders, in both seat orders.</div></section>';
}
function renderCompare() {
  const c = compareTaktikXvsYSameOpponentsSameSeeds();
  const byOpp = ['Sprint', 'Marge', 'Zufall-fix'].map(name => {
    const ms = c.matches.filter(m => m.opponent === name);
    const sx = ms.reduce((s, m) => s + m.scoreX, 0), sy = ms.reduce((s, m) => s + m.scoreY, 0);
    return '<div class="matchrow"><span>vs ' + name + ' · seeds ' + c.seeds.join(', ') + '</span><span>X ' + sx +
      ' → Y ' + sy + ' (' + (sy - sx >= 0 ? '+' : '') + (sy - sx) + ')</span></div>';
  }).join('');
  app.innerHTML = '<section class="screen on"><h2 class="big">Version comparison — Taktik-X vs Taktik-Y</h2>' +
    '<div class="sub">Same three opponents, same seeds ' + c.seeds.join(', ') + ', both seat orders. Only the bot version changes.</div>' +
    '<div class="comparegrid" style="margin-top:10px"><div class="vscard">' +
    '<div class="vstotal"><div class="x"><span>TAKTIK-X · old fixed margin</span><b>' + c.totalX + '</b></div>' +
    '<div class="y"><span>TAKTIK-Y · new adaptive</span><b>' + c.totalY + '</b></div></div>' +
    '<div class="diffpill">Y scores +' + c.diff + ' more on identical tasks</div>' + byOpp + '</div>' +
    '<div class="vscard"><h3 style="font-size:19px">Orders where the result changed (' + c.changed.length + ' of 540) — biggest swings</h3>' +
    '<table class="changed"><tr><th>VS</th><th>SEED</th><th>ORDER</th><th>SIZE/CEIL</th><th>X BID → RESULT</th><th>Y BID → RESULT</th></tr>' +
    c.changed.slice(0, 4).map(r => '<tr><td>' + esc(r.opponent) + '</td><td>' + r.seed + '</td><td>P' + r.playing +
      ' #' + r.order + '</td><td>' + r.size + ' / ' + r.ceiling + '</td><td>' + (r.bidX === null ? 'pass' : r.bidX) +
      ' → ' + r.resultX + '</td><td>' + (r.bidY === null ? 'pass' : r.bidY) + ' → ' + r.resultY + '</td></tr>').join('') +
    '</table></div></div>' +
    '<div class="devstrip"><div><div class="devtitle">DEVELOPER: A BOT IS ONE FUNCTION — STATE IN, BID OR PASS OUT</div>' +
    '<pre>' + esc(BOT_INTERFACE_CONTRACT.split('\n').slice(0, 3).join('\n')) + '</pre></div>' +
    '<div class="pair"><div class="devtitle">FULL DUEL LOG AS JSON</div><button id="exportBtn">⬇ Export JSON</button> ' +
    '<button id="importBtn">⬆ Import JSON</button></div></div></section>';
  wireExportImport();
}
function wireExportImport() {
  const ex = document.getElementById('exportBtn'), im = document.getElementById('importBtn');
  if (ex) ex.onclick = () => {
    const blob = new Blob([exportDuelLogAsJson(log)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'botarena-seed-' + log.seed + '-' + log.hash + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  if (im) im.onclick = () => { state.screen = 'developer'; render(); };
}
function renderDeveloper() {
  app.innerHTML = '<section class="screen on"><h2 class="big">Developer — bot interface, export &amp; import</h2>' +
    '<div class="sub">A bot receives the visible state and returns a whole-number bid, or null to pass. ' +
    'Valid only if cost &lt; bid ≤ ceiling and capacityLeft ≥ size.</div>' +
    '<div class="comparegrid" style="margin-top:12px"><div class="devstrip" style="margin:0;grid-template-columns:1fr">' +
    '<div><div class="devtitle">BOT INTERFACE</div><pre>' + esc(BOT_INTERFACE_CONTRACT) + '</pre></div></div>' +
    '<div><textarea id="logjson" aria-label="duel log JSON">' + esc(exportDuelLogAsJson(log).slice(0, 900)) + '</textarea>' +
    '<div class="ctlrow"><button id="exportBtn">⬇ Export full duel log</button>' +
    '<button id="importCheck">⬆ Import &amp; verify log</button><span id="importMsg" class="sub"></span></div></div></div></section>';
  wireExportImport();
  document.getElementById('importCheck').onclick = () => {
    const msg = document.getElementById('importMsg');
    try {
      const data = importDuelLogFromJson(document.getElementById('logjson').value);
      msg.textContent = 'Imported seed ' + data.seed + ', hash ' + data.hash + ', 30 orders × 2 playings ✓';
    } catch (e) { msg.textContent = 'Import failed: ' + e.message; }
  };
}
function render() {
  document.getElementById('seedhash').textContent = 'SEED ' + log.seed + ' · HASH ' + log.hash;
  document.querySelectorAll('#tabs button').forEach(b =>
    b.classList.toggle('on', b.dataset.screen === state.screen));
  ({ arena: renderArena, replay: renderReplay, leaderboard: renderLeaderboard,
     compare: renderCompare, developer: renderDeveloper })[state.screen]();
}
document.querySelectorAll('#tabs button').forEach(b =>
  b.onclick = () => { state.screen = b.dataset.screen; clearInterval(state.timer); render(); });
render();
