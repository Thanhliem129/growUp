// Hệ thống tai hoạ 3 tầng: luôn là tầng thấp nhất người chơi CHƯA vô hiệu hoá.

export const DISASTERS = {
  CHICKEN: 'Chicken',
  PIG: 'Pig',
  ELEPHANT: 'Elephant',
};

export const DISASTER_INFO = {
  [DISASTERS.CHICKEN]: { name: 'Chicken', counter: 'fence' },
  [DISASTERS.PIG]: { name: 'Pig', counter: 'spikes' },
  [DISASTERS.ELEPHANT]: { name: 'Elephant', counter: null }, // không item nào chống được
};

export function getDisasterForRun(progress) {
  if (!progress.hasFence) return DISASTERS.CHICKEN;
  if (!progress.hasSpikes) return DISASTERS.PIG;
  return DISASTERS.ELEPHANT;
}

// Sống sót CHỈ khi gặp Voi mà cây đã đạt Cổ thụ (giai đoạn 4) trước lúc Voi tới.
// Gà/Lợn không bao giờ "sống sót" — chưa có đồ chống thì vòng nào cũng chết,
// có đồ chống rồi thì không còn gặp con đó nữa.
export function survivesDisaster(disaster, growthStageReached) {
  return disaster === DISASTERS.ELEPHANT && growthStageReached === 4;
}

// Chuỗi tai hoạ cuối vòng ("gauntlet"): Gà → Lợn → Voi lần lượt chạy ra.
// Con nào đã có đồ chống thì bị CHẶN (blocked) rồi bỏ đi; con đầu tiên CHƯA
// chống được sẽ ra tay (kill) — trừ Voi nếu cây đã Cổ thụ thì cây trụ vững (survive).
// Trả về mảng bước để lớp render diễn hoạt cảnh; luôn nhất quán với
// getDisasterForRun/survivesDisaster.
export function getDisasterGauntlet(progress, growthStageReached) {
  const order = [DISASTERS.CHICKEN, DISASTERS.PIG, DISASTERS.ELEPHANT];
  const countered = {
    [DISASTERS.CHICKEN]: progress.hasFence,
    [DISASTERS.PIG]: progress.hasSpikes,
    [DISASTERS.ELEPHANT]: false, // không có item chống Voi
  };
  const steps = [];
  for (const dis of order) {
    if (countered[dis]) {
      steps.push({ disaster: dis, outcome: 'blocked' });
      continue;
    }
    // con đầu tiên chưa chống được = "phán quyết" của vòng
    if (dis === DISASTERS.ELEPHANT && growthStageReached === 4) {
      steps.push({ disaster: dis, outcome: 'survive' });
    } else {
      steps.push({ disaster: dis, outcome: 'kill' });
    }
    break;
  }
  return steps;
}
