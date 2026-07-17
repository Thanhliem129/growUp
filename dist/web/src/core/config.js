// Toàn bộ tham số cân bằng của game nằm ở đây — chỉnh balancing CHỈ sửa file này.
// Số liệu đã tinh chỉnh qua tests/simulate.js (mục tiêu: ~20-30 vòng thắng với người chơi trúng 75%).

export const CONFIG = {
  run: {
    durationSeconds: 25,

    water: {
      spawnInterval: 1.25, // giây giữa 2 giọt nước
      fallDuration: 1.6,   // giây giọt rơi từ trên xuống đất (cửa sổ tap)
    },

    // "Mưa rào cuối vòng": các giây cuối nước rơi dày hơn — tạo kịch tính
    // và đẩy tiến độ lúc chết lên vùng near-miss 70-95%.
    finale: {
      seconds: 5,
      waterIntervalFactor: 0.5,
    },

    // Overtime near-miss: hết giờ mà cây đang ở 55-92% tới giai đoạn kế
    // → tai hoạ "khựng lại" vài giây cho người chơi vớt vát (chỉ 1 lần/vòng).
    nearMissOvertime: {
      seconds: 2.5,
      minProgress: 0.55,
      maxProgress: 0.92,
    },

    fertilizer: {
      spawnInterval: 6.0, // giây giữa 2 lần phân xuất hiện
      lifetime: 2.6,      // giây phân nằm trên đất trước khi biến mất
    },

    // Leo thang độ khó thao tác theo tổng số vòng đã chơi:
    // giọt rơi nhanh dần + phân biến mất nhanh dần → cửa sổ tap hẹp lại.
    difficulty: {
      fallShrinkPerRun: 0.014,
      minFallDuration: 0.85,
      fertShrinkPerRun: 0.022,
      minFertLifetime: 1.3,
    },

    // Thùng đựng: click để bật, trong activeSeconds tự hứng MỌI giọt nước đang
    // rơi và đổ vào cây; sau đó phải chờ cooldownSeconds mới bật lại được.
    // Giúp các vòng sau khi nước rơi quá nhanh không kịp tap tay.
    bucket: {
      activeSeconds: 2,
      cooldownSeconds: 3,
    },
  },

  growth: {
    // Tổng growth cần đạt để LÊN tới giai đoạn i (0 = Seed, 4 = Ancient Tree)
    stageThresholds: [0, 25, 80, 170, 320],
    stageNames: ['Seed', 'Sprout', 'Sapling', 'Young Tree', 'Ancient Tree'],
  },

  upgrades: {
    maxLevel: 10,
    // Nước I = +2 growth/giọt, II = +3, III = +4...
    waterGrowth: (level) => 1 + level,
    // Phân I = +15, II = +22, III = +30, IV = +39... (bước tăng +7, +8, +9...)
    fertilizerGrowth: (level) => 15 + 6 * (level - 1) + (level * (level - 1)) / 2,

    prices: {
      fence: 20,   // Rào chắn — chống Gà, mua 1 lần
      spikes: 45,  // Chông — chống Lợn, mua 1 lần
      bucket: 60,  // Thùng đựng — trợ giúp hứng nước, mua 1 lần
      waterBase: 10,
      fertilizerBase: 16,
      levelMultiplier: 1.6, // giá cấp n = base * multiplier^(n-1)
    },
  },

  rewards: {
    // Vàng/EXP theo giai đoạn LỚN NHẤT đạt được trong vòng
    goldByStage: [4, 8, 15, 25, 40],
    expByStage: [1, 3, 6, 10, 20],
    winBonusGold: 100, // thưởng thêm khi sống sót trọn vẹn qua Voi
  },
};

export function priceForLevel(base, currentLevel, multiplier) {
  return Math.round(base * Math.pow(multiplier, currentLevel - 1));
}
