import { describe, it, expect } from 'vitest';
import { CONFIG, priceForLevel } from '../src/core/config.js';
import { DISASTERS, getDisasterForRun, survivesDisaster, getDisasterGauntlet } from '../src/core/disaster.js';
import {
  createProgress, getPrice, buy, buyBlockedReason, applyRunResult,
  saveProgress, loadProgress, resetProgress,
} from '../src/core/progress.js';
import { computeReward } from '../src/core/reward.js';
import { GameRun } from '../src/core/run.js';

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

describe('disaster — 3 tầng leo thang', () => {
  it('chưa có gì → Gà', () => {
    expect(getDisasterForRun(createProgress())).toBe(DISASTERS.CHICKEN);
  });
  it('có Rào chắn, chưa Chông → Lợn', () => {
    const p = createProgress();
    p.hasFence = true;
    expect(getDisasterForRun(p)).toBe(DISASTERS.PIG);
  });
  it('có cả hai → Voi', () => {
    const p = createProgress();
    p.hasFence = true;
    p.hasSpikes = true;
    expect(getDisasterForRun(p)).toBe(DISASTERS.ELEPHANT);
  });
  it('sống sót CHỈ khi Voi + Cổ thụ', () => {
    expect(survivesDisaster(DISASTERS.ELEPHANT, 4)).toBe(true);
    expect(survivesDisaster(DISASTERS.ELEPHANT, 3)).toBe(false);
    expect(survivesDisaster(DISASTERS.CHICKEN, 4)).toBe(false);
    expect(survivesDisaster(DISASTERS.PIG, 4)).toBe(false);
  });
});

describe('gauntlet — chuỗi tai hoạ tuần tự', () => {
  const mk = (over) => ({ ...createProgress(), ...over });

  it('chưa có gì → chỉ Gà ra tay', () => {
    expect(getDisasterGauntlet(mk({}), 2)).toEqual([{ disaster: DISASTERS.CHICKEN, outcome: 'kill' }]);
  });
  it('có rào → Gà bị chặn rồi Lợn ra tay', () => {
    expect(getDisasterGauntlet(mk({ hasFence: true }), 2)).toEqual([
      { disaster: DISASTERS.CHICKEN, outcome: 'blocked' },
      { disaster: DISASTERS.PIG, outcome: 'kill' },
    ]);
  });
  it('rào + chông, cây chưa Cổ thụ → Gà & Lợn chặn, Voi giẫm', () => {
    expect(getDisasterGauntlet(mk({ hasFence: true, hasSpikes: true }), 3)).toEqual([
      { disaster: DISASTERS.CHICKEN, outcome: 'blocked' },
      { disaster: DISASTERS.PIG, outcome: 'blocked' },
      { disaster: DISASTERS.ELEPHANT, outcome: 'kill' },
    ]);
  });
  it('rào + chông, cây Cổ thụ → Voi tới nhưng cây trụ vững (survive)', () => {
    const steps = getDisasterGauntlet(mk({ hasFence: true, hasSpikes: true }), 4);
    expect(steps[steps.length - 1]).toEqual({ disaster: DISASTERS.ELEPHANT, outcome: 'survive' });
  });
  it('bước cuối survive nhất quán với survivesDisaster', () => {
    for (const [fence, spikes, stage] of [[false, false, 4], [true, false, 4], [true, true, 3], [true, true, 4]]) {
      const p = mk({ hasFence: fence, hasSpikes: spikes });
      const steps = getDisasterGauntlet(p, stage);
      const last = steps[steps.length - 1];
      const survivedByGauntlet = last.outcome === 'survive';
      expect(survivedByGauntlet).toBe(survivesDisaster(getDisasterForRun(p), stage));
    }
  });
});

describe('Thùng đựng (bucket)', () => {
  it('chưa mua thì không bật được', () => {
    const run = new GameRun(createProgress());
    expect(run.hasBucket).toBe(false);
    expect(run.bucketReady).toBe(false);
    expect(run.activateBucket()).toBe(false);
  });

  it('bật → tự hứng nước đang rơi, cộng growth; hết lượt vào cooldown rồi hồi lại', () => {
    const p = createProgress();
    p.hasBucket = true;
    const run = new GameRun(p, CONFIG, () => 0.5);
    run.entities.push({ id: 901, type: 'water', x: 0.5, spawnedAt: 0, lifetime: 3, caught: false, expired: false });
    run.entities.push({ id: 902, type: 'water', x: 0.5, spawnedAt: 0, lifetime: 3, caught: false, expired: false });

    expect(run.bucketReady).toBe(true);
    expect(run.activateBucket()).toBe(true);
    const before = run.growth;
    run.tick(0.1);
    expect(run.growth).toBe(before + 2 * CONFIG.upgrades.waterGrowth(p.waterLevel));
    expect(run.bucketCaught).toBeGreaterThan(0);
    // đang bật không kích lại được
    expect(run.activateBucket()).toBe(false);

    // hết activeSeconds → cooldown
    run.tick(CONFIG.run.bucket.activeSeconds);
    expect(run.bucketActive).toBe(0);
    expect(run.bucketCooldown).toBeGreaterThan(0);
    expect(run.bucketReady).toBe(false);
    expect(run.activateBucket()).toBe(false);

    // hết cooldown → sẵn sàng lại
    run.tick(CONFIG.run.bucket.cooldownSeconds);
    expect(run.bucketReady).toBe(true);
  });
});

describe('growth stage theo ngưỡng', () => {
  it('chuyển giai đoạn đúng tại từng ngưỡng', () => {
    const run = new GameRun(createProgress());
    const t = CONFIG.growth.stageThresholds;
    expect(run.stage).toBe(0);
    for (let i = 1; i < t.length; i++) {
      run.growth = t[i] - 1;
      expect(run.stage).toBe(i - 1);
      run.growth = t[i];
      expect(run.stage).toBe(i);
    }
  });
  it('progressToNextStage đúng và = 1 khi max', () => {
    const run = new GameRun(createProgress());
    const t = CONFIG.growth.stageThresholds;
    run.growth = t[1] / 2;
    expect(run.progressToNextStage).toBeCloseTo(0.5);
    run.growth = t[4];
    expect(run.progressToNextStage).toBe(1);
  });
});

describe('shop — mua và nâng cấp', () => {
  it('không mua được khi thiếu vàng', () => {
    const p = createProgress();
    p.gold = getPrice(p, 'fence') - 1;
    expect(buy(p, 'fence')).toEqual({ ok: false, reason: 'poor' });
    expect(p.hasFence).toBe(false);
  });
  it('mua Rào chắn trừ vàng đúng, không mua lại được', () => {
    const p = createProgress();
    const price = getPrice(p, 'fence');
    p.gold = price + 5;
    expect(buy(p, 'fence').ok).toBe(true);
    expect(p.gold).toBe(5);
    expect(p.hasFence).toBe(true);
    expect(buyBlockedReason(p, 'fence')).toBe('owned');
  });
  it('giá Nước tăng theo cấp với hệ số cấu hình', () => {
    const p = createProgress();
    const { waterBase, levelMultiplier } = CONFIG.upgrades.prices;
    expect(getPrice(p, 'water')).toBe(priceForLevel(waterBase, 1, levelMultiplier));
    p.gold = 100000;
    buy(p, 'water');
    expect(p.waterLevel).toBe(2);
    expect(getPrice(p, 'water')).toBe(priceForLevel(waterBase, 2, levelMultiplier));
    expect(getPrice(p, 'water')).toBeGreaterThan(priceForLevel(waterBase, 1, levelMultiplier));
  });
  it('không nâng quá maxLevel', () => {
    const p = createProgress();
    p.gold = 10_000_000;
    p.waterLevel = CONFIG.upgrades.maxLevel;
    expect(buy(p, 'water')).toEqual({ ok: false, reason: 'maxed' });
  });
});

describe('công thức buff theo plan', () => {
  it('Nước: I=+2, II=+3, III=+4', () => {
    expect(CONFIG.upgrades.waterGrowth(1)).toBe(2);
    expect(CONFIG.upgrades.waterGrowth(2)).toBe(3);
    expect(CONFIG.upgrades.waterGrowth(3)).toBe(4);
  });
  it('Phân: I=+15, II=+22, III=+30', () => {
    expect(CONFIG.upgrades.fertilizerGrowth(1)).toBe(15);
    expect(CONFIG.upgrades.fertilizerGrowth(2)).toBe(22);
    expect(CONFIG.upgrades.fertilizerGrowth(3)).toBe(30);
  });
});

describe('reward theo giai đoạn', () => {
  it('vàng/exp lấy theo giai đoạn đạt được', () => {
    for (let s = 0; s <= 4; s++) {
      const { gold, exp } = computeReward(s, false);
      expect(gold).toBe(CONFIG.rewards.goldByStage[s]);
      expect(exp).toBe(CONFIG.rewards.expByStage[s]);
    }
  });
  it('thắng Voi được cộng bonus', () => {
    const { gold } = computeReward(4, true);
    expect(gold).toBe(CONFIG.rewards.goldByStage[4] + CONFIG.rewards.winBonusGold);
  });
});

describe('GameRun — vòng chơi', () => {
  it('spawn nước theo chu kỳ và hứng được → cộng growth theo cấp', () => {
    const p = createProgress();
    const run = new GameRun(p, CONFIG, () => 0.5);
    // tick tới lúc chắc chắn có giọt nước
    for (let i = 0; i < 100 && run.activeEntities().length === 0; i++) run.tick(0.05);
    const drop = run.activeEntities().find((e) => e.type === 'water');
    expect(drop).toBeDefined();
    const gained = run.tryCatch(drop.id);
    expect(gained).toBe(CONFIG.upgrades.waterGrowth(p.waterLevel));
    expect(run.growth).toBe(gained);
    // không hứng lại được cùng 1 giọt
    expect(run.tryCatch(drop.id)).toBe(0);
  });

  it('entity hết cửa sổ tap thì expired, không hứng được nữa', () => {
    const run = new GameRun(createProgress(), CONFIG, () => 0.5);
    for (let i = 0; i < 100 && run.activeEntities().length === 0; i++) run.tick(0.05);
    const drop = run.activeEntities()[0];
    for (let i = 0; i < 100 && !drop.expired; i++) run.tick(0.05);
    expect(drop.expired).toBe(true);
    expect(run.tryCatch(drop.id)).toBe(0);
  });

  it('vòng kết thúc đúng thời lượng, kết quả đúng disaster + reward', () => {
    const p = createProgress();
    const run = new GameRun(p, CONFIG, () => 0.5);
    while (!run.finished) run.tick(0.1);
    const r = run.buildResult();
    expect(r.disasterFaced).toBe(DISASTERS.CHICKEN);
    expect(r.survivedDisaster).toBe(false);
    expect(r.goldEarned).toBe(CONFIG.rewards.goldByStage[r.growthStageReached]);
  });

  it('cửa sổ tap hẹp dần theo số vòng đã chơi, không dưới sàn', () => {
    const fresh = new GameRun(createProgress());
    const vet = createProgress();
    vet.totalRunsPlayed = 20;
    const vetRun = new GameRun(vet);
    expect(vetRun.waterFallDuration).toBeLessThan(fresh.waterFallDuration);
    const ancient = createProgress();
    ancient.totalRunsPlayed = 10000;
    expect(new GameRun(ancient).waterFallDuration).toBe(CONFIG.run.difficulty.minFallDuration);
  });

  it('overtime near-miss: hết giờ ở 55-92% tới giai đoạn kế → gia hạn đúng 1 lần', () => {
    const run = new GameRun(createProgress(), CONFIG, () => 0.5);
    const t = CONFIG.growth.stageThresholds;
    run.growth = t[1] + Math.floor((t[2] - t[1]) * 0.8); // ~80% tới giai đoạn 2
    const base = CONFIG.run.durationSeconds;
    while (!run.finished) run.tick(0.1);
    expect(run.overtimeActive).toBe(true);
    expect(run.duration).toBeCloseTo(base + CONFIG.run.nearMissOvertime.seconds, 5);
    // tiến độ thấp thì KHÔNG có overtime
    const run2 = new GameRun(createProgress(), CONFIG, () => 0.5);
    while (!run2.finished) run2.tick(0.1);
    expect(run2.overtimeActive).toBe(false);
    expect(run2.duration).toBe(base);
  });

  it('Voi + đạt Cổ thụ → survivedDisaster + bonus vàng', () => {
    const p = createProgress();
    p.hasFence = true;
    p.hasSpikes = true;
    const run = new GameRun(p);
    run.growth = CONFIG.growth.stageThresholds[4];
    while (!run.finished) run.tick(0.1);
    const r = run.buildResult();
    expect(r.survivedDisaster).toBe(true);
    expect(r.goldEarned).toBe(CONFIG.rewards.goldByStage[4] + CONFIG.rewards.winBonusGold);
  });
});

describe('applyRunResult + save/load', () => {
  it('cộng vàng, đếm vòng, cập nhật kỷ lục và cờ thắng', () => {
    const p = createProgress();
    applyRunResult(p, { goldEarned: 14, growthStageReached: 2, survivedDisaster: false });
    expect(p.gold).toBe(14);
    expect(p.totalRunsPlayed).toBe(1);
    expect(p.bestGrowthStageReached).toBe(2);
    applyRunResult(p, { goldEarned: 7, growthStageReached: 1, survivedDisaster: false });
    expect(p.bestGrowthStageReached).toBe(2); // kỷ lục không tụt
    applyRunResult(p, { goldEarned: 140, growthStageReached: 4, survivedDisaster: true });
    expect(p.hasCompletedFirstFullSurvival).toBe(true);
  });

  it('save/load round-trip qua storage inject', () => {
    const storage = memoryStorage();
    const p = createProgress();
    p.gold = 123;
    p.hasFence = true;
    p.waterLevel = 4;
    saveProgress(p, storage);
    expect(loadProgress(storage)).toEqual(p);
  });

  it('load storage trống hoặc hỏng → progress mới', () => {
    const storage = memoryStorage();
    expect(loadProgress(storage)).toEqual(createProgress());
    storage.setItem('growup-progress-v1', '{broken json');
    expect(loadProgress(storage)).toEqual(createProgress());
  });

  it('reset xoá save', () => {
    const storage = memoryStorage();
    const p = createProgress();
    p.gold = 999;
    saveProgress(p, storage);
    const fresh = resetProgress(storage);
    expect(fresh.gold).toBe(0);
    expect(loadProgress(storage)).toEqual(createProgress());
  });
});
