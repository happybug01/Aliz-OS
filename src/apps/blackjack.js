// ---- Blackjack (21) ----
import { shell, keys, beep, beepSeq, loadBest, saveBest, shuffle, randInt } from '../core/gamekit.js';

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];

export function makeDeck() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS) d.push({ s, r });
  return shuffle(d);
}
export function handValue(cards) {
  let v = 0, aces = 0;
  for (const c of cards) {
    if (c.r === 'A') { aces++; v += 11; }
    else if (['V', 'D', 'R'].includes(c.r)) v += 10;
    else v += Number(c.r);
  }
  while (v > 21 && aces > 0) { v -= 10; aces--; }
  return v;
}

export function mount(body, winCtx) {
  const gk = shell(body, {
    title: 'Blackjack', icon: '🃏', dom: true,
    hint: 'Battez le croupier sans dépasser 21. Tirer = nouvelle carte, Rester = le croupier joue (il tire jusqu\'à 17). Mise : 10 jetons.'
  });
  const { board, overlay } = gk;
  let best = loadBest(winCtx, 'blackjack');
  gk.setBest(best);
  let deck, player, dealer, chips, bet, running, done;

  function newGame() {
    chips = 100;
    bet = 10;
    running = true; done = false;
    nextRound();
  }
  function nextRound() {
    deck = makeDeck();
    player = [deck.pop(), deck.pop()];
    dealer = [deck.pop(), deck.pop()];
    done = false;
    render();
    const pv = handValue(player);
    if (pv === 21) stand(); // blackjack direct
  }
  function render() {
    board.innerHTML = '';
    board.style.display = 'flex';
    board.style.flexDirection = 'column';
    board.style.gap = '10px';
    const mk = (label, cards, hideOne) => {
      const box = document.createElement('div');
      box.style.cssText = 'background:var(--panel-2);border:1px solid var(--border);border-radius:10px;padding:8px;';
      const t = document.createElement('div');
      t.className = 'gk-chip';
      t.textContent = `${label} — valeur ${hideOne ? '?' : handValue(cards)}`;
      box.appendChild(t);
      const row = document.createElement('div');
      row.className = 'gk-row';
      row.style.justifyContent = 'flex-start';
      cards.forEach((c, i) => {
        const card = document.createElement('div');
        card.style.cssText = `width:44px;height:62px;border-radius:8px;background:#f8fafc;color:#0f172a;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;border:1px solid #cbd5e1;${(c.s === '♥' || c.s === '♦') ? 'color:#dc2626' : ''}`;
        card.innerHTML = hideOne && i === 1 ? '<span style="font-size:20px">🂠</span>' : `<span>${c.r}</span><span style="font-size:18px">${c.s}</span>`;
        row.appendChild(card);
      });
      box.appendChild(row);
      return box;
    };
    board.appendChild(mk('🧑 Vous', player, false));
    board.appendChild(mk('🤖 Croupier', dealer, !done));
    const row = document.createElement('div');
    row.className = 'gk-row';
    const hit = document.createElement('button');
    hit.className = 'fe-btn primary';
    hit.type = 'button';
    hit.textContent = '🂡 Tirer';
    hit.disabled = done;
    hit.addEventListener('click', () => {
      player.push(deck.pop());
      beep(600, 0.04, 'triangle');
      if (handValue(player) > 21) stand();
      else render();
    });
    const stand = document.createElement('button');
    stand.className = 'fe-btn';
    stand.type = 'button';
    stand.textContent = '✋ Rester';
    stand.disabled = done;
    stand.addEventListener('click', () => standFn());
    row.appendChild(hit, stand);
    board.appendChild(row);
    gk.hintEl.innerHTML = `Jetons : <b>${chips}</b> · Mise : <b>${bet}</b> · Score <b>${gk.scoreEl.textContent}</b> · Record <b>${best}</b>${done ? ' · ' + resultText : ''}`;
  }
  let resultText = '';
  function standFn() { stand(); }
  function stand() {
    if (done) return;
    done = true;
    while (handValue(dealer) < 17) dealer.push(deck.pop());
    const pv = handValue(player), dv = handValue(dealer);
    if (pv > 21) { chips -= bet; resultText = `💥 Vous dépassez 21 (${pv}) — perdu.`; beepSeq([[330, 0.12, 'sawtooth']]); }
    else if (dv > 21) { chips += bet; resultText = `🏆 Le croupier dépasse 21 (${dv}) — gagné +${bet} !`; beepSeq([[523, 0.08], [784, 0.12]]); }
    else if (pv > dv) { chips += bet; resultText = `🏆 ${pv} > ${dv} — gagné +${bet} !`; beepSeq([[523, 0.08], [784, 0.12]]); }
    else if (pv < dv) { chips -= bet; resultText = `❌ ${pv} < ${dv} — perdu ${bet}.`; beepSeq([[330, 0.12, 'sawtooth']]); }
    else { resultText = `🤝 Égalité ${pv} — mise rendue.`; beep(660, 0.1, 'triangle'); }
    const score = Number(gk.scoreEl.textContent) || 0;
    gk.setScore(score + (chips - 100 > 0 ? chips - 100 : 0));
    if (chips > best) { best = chips; gk.setBest(best); saveBest(winCtx, 'blackjack', best); }
    if (chips <= 0) {
      running = false;
      render();
      gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">💸 Plus de jetons !</div>
        <div class="gk-ov-score">Record de jetons <b>${best}</b></div>
        <button class="fe-btn primary gk-replay" type="button">↺ Rejouer avec 100 jetons (Entrée)</button></div>`);
      overlay.querySelector('.gk-replay').addEventListener('click', newGame);
      return;
    }
    render();
    setTimeout(nextRound, 1600);
  }

  const offKeys = keys((ev) => {
    if (ev.action === 'ok') { if (!running) newGame(); else if (!done) { player.push(deck.pop()); if (handValue(player) > 21) stand(); else render(); } }
  });
  gk.newBtn.addEventListener('click', newGame);
  gk.showOverlay(`<div class="gk-ov-card"><div class="gk-ov-title">🃏 Blackjack</div>
    <div class="gk-ov-sub">21 sans dépasser. Blackjack (A + figure) paie double au croupier… non, ici : +mise classique. 100 jetons de départ.</div>
    <button class="fe-btn primary gk-start" type="button">▶ Jouer (Entrée)</button></div>`);
  overlay.querySelector('.gk-start').addEventListener('click', newGame);
  newGame();

  return () => { offKeys(); gk.newBtn.removeEventListener('click', newGame); };
}
