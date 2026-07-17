// Mô phỏng người chơi để cân bằng game — chạy: npm run simulate
//
// Người chơi giả lập: tap trúng với tỉ lệ cố định (60/75/90%), sau mỗi vòng
// luôn ưu tiên mua: Rào chắn → Chông → món nâng cấp rẻ nhất còn mua được.
// Mục tiêu cân bằng (theo plan mục 7):
//   - Người chơi 75%: thắng lần đầu trong TỔNG ~20-30 vòng
//   - Rào chắn ~vòng 3-4, Chông ~vòng 7-9
//   - Near-miss: đa số vòng thua kết thúc ở 70-95% tiến độ tới giai đoạn kế

import { CONFIG } from '../src/core/config.js';
import { GameRun } from '../src/core/run.js';
import { createProgress, buy, buyBlockedReason, getPrice, applyRunResult } from '../src/core/progress.js';

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function playOneRun(progress, catchRate, rng) {
  const run = new GameRun(progress, CONFIG, rng);
  const dt = 1 / 60;
  const tried = new Set();
  while (!run.finished) {
    run.tick(dt);
    // người chơi có thùng thì spam bật ngay khi sẵn sàng (mô hình dùng tối đa)
    if (run.bucketReady) run.activateBucket();
    for (const e of run.activeEntities()) {
      // quyết định 1 lần cho mỗi entity, tại giữa cửa sổ tap
      if (!tried.has(e.id) && run.entityAge(e) >= 0.5) {
        tried.add(e.id);
        if (rng() < catchRate) run.tryCatch(e.id);
      }
    }
  }
  return run.buildResult();
}

function shopPhase(progress) {
  // ưu tiên phòng thủ trước, sau đó mua món rẻ nhất có thể tới khi hết tiền
  for (;;) {
    let bought = false;
    for (const pref of ['fence', 'spikes', 'bucket']) {
      if (!buyBlockedReason(progress, pref)) { buy(progress, pref); bought = true; }
    }
    const candidates = ['water', 'fertilizer']
      .filter((i) => !buyBlockedReason(progress, i))
      .sort((a, b) => getPrice(progress, a) - getPrice(progress, b));
    if (candidates.length) { buy(progress, candidates[0]); bought = true; }
    if (!bought) return;
  }
}

function simulate(catchRate, seed, maxRuns = 200) {
  const rng = mulberry32(seed);
  const progress = createProgress();
  const log = { fenceRun: null, spikesRun: null, bucketRun: null, winRun: null, nearMissPcts: [] };

  for (let runNo = 1; runNo <= maxRuns; runNo++) {
    const result = playOneRun(progress, catchRate, rng);
    applyRunResult(progress, result);
    if (result.survivedDisaster) { log.winRun = runNo; break; }
    if (result.growthStageReached < 4) {
      log.nearMissPcts.push(result.progressToNextStage);
    }
    shopPhase(progress);
    if (log.fenceRun === null && progress.hasFence) log.fenceRun = runNo;
    if (log.spikesRun === null && progress.hasSpikes) log.spikesRun = runNo;
    if (log.bucketRun === null && progress.hasBucket) log.bucketRun = runNo;
  }
  return log;
}

function summarize(catchRate, seeds = 40) {
  const wins = [], fences = [], spikes = [], buckets = [], nearMiss = [];
  for (let s = 1; s <= seeds; s++) {
    const log = simulate(catchRate, s * 7919);
    if (log.winRun) wins.push(log.winRun);
    if (log.fenceRun) fences.push(log.fenceRun);
    if (log.spikesRun) spikes.push(log.spikesRun);
    if (log.bucketRun) buckets.push(log.bucketRun);
    nearMiss.push(...log.nearMissPcts);
  }
  const avg = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length) : NaN);
  const inBand = nearMiss.filter((p) => p >= 0.7 && p <= 0.95).length;
  const hist = [0, 0, 0, 0, 0]; // <30, 30-50, 50-70, 70-95, >95
  for (const p of nearMiss) {
    if (p < 0.3) hist[0]++;
    else if (p < 0.5) hist[1]++;
    else if (p < 0.7) hist[2]++;
    else if (p <= 0.95) hist[3]++;
    else hist[4]++;
  }
  return {
    catchRate,
    winRunAvg: avg(wins).toFixed(1),
    winRate: `${wins.length}/${seeds}`,
    fenceAvg: avg(fences).toFixed(1),
    spikesAvg: avg(spikes).toFixed(1),
    bucketAvg: avg(buckets).toFixed(1),
    nearMissBand: `${((inBand / nearMiss.length) * 100).toFixed(0)}%`,
    distribution: hist.map((b) => ((b / nearMiss.length) * 100).toFixed(0) + '%').join(' | '),
  };
}

console.log('Mô phỏng cân bằng (40 seed mỗi mức) — phân bố near-miss: <30 | 30-50 | 50-70 | 70-95 | >95\n');
console.table([summarize(0.6), summarize(0.75), summarize(0.9)]);
console.log('\nMục tiêu: 75% thắng ở vòng ~20-30; Rào chắn ~3-4; Chông ~7-9; near-miss band (70-95%) chiếm đa số.');
