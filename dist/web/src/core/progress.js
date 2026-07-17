// PlayerProgress: tiến trình vĩnh viễn (giữ qua mọi vòng) + shop + save/load.

import { CONFIG, priceForLevel } from './config.js';

const SAVE_KEY = 'growup-progress-v1';

export function createProgress() {
  return {
    gold: 0,
    totalRunsPlayed: 0,
    bestGrowthStageReached: 0,
    hasFence: false,
    hasSpikes: false,
    hasBucket: false,
    waterLevel: 1,
    fertilizerLevel: 1,
    hasCompletedFirstFullSurvival: false,
  };
}

export const ITEMS = ['fence', 'spikes', 'bucket', 'water', 'fertilizer'];

export function getPrice(progress, itemId, config = CONFIG) {
  const p = config.upgrades.prices;
  switch (itemId) {
    case 'fence': return p.fence;
    case 'spikes': return p.spikes;
    case 'bucket': return p.bucket;
    case 'water': return priceForLevel(p.waterBase, progress.waterLevel, p.levelMultiplier);
    case 'fertilizer': return priceForLevel(p.fertilizerBase, progress.fertilizerLevel, p.levelMultiplier);
    default: throw new Error(`Unknown item: ${itemId}`);
  }
}

// Lý do không mua được (null nếu mua được) — UI dùng để disable nút.
export function buyBlockedReason(progress, itemId, config = CONFIG) {
  if (itemId === 'fence' && progress.hasFence) return 'owned';
  if (itemId === 'spikes' && progress.hasSpikes) return 'owned';
  if (itemId === 'bucket' && progress.hasBucket) return 'owned';
  if (itemId === 'water' && progress.waterLevel >= config.upgrades.maxLevel) return 'maxed';
  if (itemId === 'fertilizer' && progress.fertilizerLevel >= config.upgrades.maxLevel) return 'maxed';
  if (progress.gold < getPrice(progress, itemId, config)) return 'poor';
  return null;
}

export function buy(progress, itemId, config = CONFIG) {
  const blocked = buyBlockedReason(progress, itemId, config);
  if (blocked) return { ok: false, reason: blocked };
  progress.gold -= getPrice(progress, itemId, config);
  switch (itemId) {
    case 'fence': progress.hasFence = true; break;
    case 'spikes': progress.hasSpikes = true; break;
    case 'bucket': progress.hasBucket = true; break;
    case 'water': progress.waterLevel += 1; break;
    case 'fertilizer': progress.fertilizerLevel += 1; break;
  }
  return { ok: true, reason: null };
}

// Cộng kết quả 1 vòng vào tiến trình vĩnh viễn.
export function applyRunResult(progress, result) {
  progress.gold += result.goldEarned;
  progress.totalRunsPlayed += 1;
  progress.bestGrowthStageReached = Math.max(progress.bestGrowthStageReached, result.growthStageReached);
  if (result.survivedDisaster) progress.hasCompletedFirstFullSurvival = true;
}

// storage inject được để test không cần trình duyệt.
export function saveProgress(progress, storage) {
  storage.setItem(SAVE_KEY, JSON.stringify(progress));
}

export function loadProgress(storage) {
  const raw = storage.getItem(SAVE_KEY);
  if (!raw) return createProgress();
  try {
    return { ...createProgress(), ...JSON.parse(raw) };
  } catch {
    return createProgress();
  }
}

export function resetProgress(storage) {
  storage.removeItem(SAVE_KEY);
  return createProgress();
}
