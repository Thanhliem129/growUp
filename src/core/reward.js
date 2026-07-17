// Quy đổi thưởng: Vàng/EXP là hàm theo giai đoạn LỚN NHẤT đạt được trong vòng
// (không phải điểm số trừu tượng — người chơi luôn hiểu "được thưởng vì cây lớn tới đâu").

import { CONFIG } from './config.js';

export function computeReward(growthStageReached, survivedDisaster, config = CONFIG) {
  const r = config.rewards;
  let gold = r.goldByStage[growthStageReached];
  const exp = r.expByStage[growthStageReached];
  if (survivedDisaster) gold += r.winBonusGold;
  return { gold, exp };
}
