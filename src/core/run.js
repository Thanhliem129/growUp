// GameRun: state machine của 1 vòng chơi 25 giây.
// Thuần logic — không đụng canvas/DOM. Vị trí entity chuẩn hoá 0..1, renderer tự map ra pixel.

import { CONFIG } from './config.js';
import { getDisasterForRun, survivesDisaster } from './disaster.js';
import { computeReward } from './reward.js';

export class GameRun {
  constructor(progress, config = CONFIG, rng = Math.random) {
    this.progress = progress;
    this.config = config;
    this.rng = rng;

    this.elapsed = 0;
    this.growth = 0;
    this.finished = false;
    this.disaster = getDisasterForRun(progress);
    this._duration = config.run.durationSeconds;
    this.overtimeActive = false; // renderer dùng để diễn cảnh tai hoạ "khựng lại"

    // Thùng đựng: chỉ dùng được nếu đã mua. active > 0 = đang hứng; cooldown > 0 = đang hồi.
    this.hasBucket = !!progress.hasBucket;
    this.bucketActive = 0;   // giây còn lại của lượt hứng
    this.bucketCooldown = 0; // giây còn lại của hồi chiêu
    this.bucketCaught = 0;   // renderer đọc để hiện hiệu ứng đổ nước (reset mỗi lần đọc)

    this.entities = []; // {id, type:'water'|'fertilizer', x, spawnedAt, lifetime, caught, expired}
    this._nextId = 1;
    this._waterTimer = config.run.water.spawnInterval * 0.5; // giọt đầu đến sớm
    this._fertTimer = config.run.fertilizer.spawnInterval * 0.6;

    // Cửa sổ tap hẹp dần theo tổng số vòng đã chơi (leo thang độ khó thao tác)
    const d = config.run.difficulty;
    this.waterFallDuration = Math.max(
      d.minFallDuration,
      config.run.water.fallDuration - d.fallShrinkPerRun * progress.totalRunsPlayed
    );
    this.fertLifetime = Math.max(
      d.minFertLifetime,
      config.run.fertilizer.lifetime - d.fertShrinkPerRun * progress.totalRunsPlayed
    );
  }

  get duration() { return this._duration; }
  get timeLeft() { return Math.max(0, this.duration - this.elapsed); }

  get stage() {
    const t = this.config.growth.stageThresholds;
    let s = 0;
    for (let i = 0; i < t.length; i++) if (this.growth >= t[i]) s = i;
    return s;
  }

  // 0..1 tiến độ tới giai đoạn kế tiếp (1 nếu đã max) — phục vụ progress bar & near-miss
  get progressToNextStage() {
    const t = this.config.growth.stageThresholds;
    const s = this.stage;
    if (s >= t.length - 1) return 1;
    return (this.growth - t[s]) / (t[s + 1] - t[s]);
  }

  // ---------- Thùng đựng ----------
  get bucketReady() {
    return this.hasBucket && this.bucketActive <= 0 && this.bucketCooldown <= 0 && !this.finished;
  }

  // Bật thùng; trả về true nếu bật được.
  activateBucket() {
    if (!this.bucketReady) return false;
    this.bucketActive = this.config.run.bucket.activeSeconds;
    return true;
  }

  tick(dt) {
    if (this.finished) return;
    this.elapsed += dt;

    // Thùng đang bật: tự hứng mọi giọt nước đang rơi, đổ vào cây
    if (this.bucketActive > 0) {
      this.bucketActive -= dt;
      for (const e of this.entities) {
        if (e.type === 'water' && !e.caught && !e.expired) {
          e.caught = true;
          e.byBucket = true;
          const g = this.config.upgrades.waterGrowth(this.progress.waterLevel);
          this.growth += g;
          this.bucketCaught += g;
        }
      }
      if (this.bucketActive <= 0) {
        this.bucketActive = 0;
        this.bucketCooldown = this.config.run.bucket.cooldownSeconds;
      }
    } else if (this.bucketCooldown > 0) {
      this.bucketCooldown = Math.max(0, this.bucketCooldown - dt);
    }

    // "Mưa rào cuối vòng": các giây cuối nước rơi dày hơn
    const finale = this.config.run.finale;
    const waterInterval = this.timeLeft <= finale.seconds
      ? this.config.run.water.spawnInterval * finale.waterIntervalFactor
      : this.config.run.water.spawnInterval;

    this._waterTimer -= dt;
    while (this._waterTimer <= 0) {
      this._spawn('water', this.waterFallDuration);
      this._waterTimer += waterInterval;
    }

    this._fertTimer -= dt;
    while (this._fertTimer <= 0) {
      this._spawn('fertilizer', this.fertLifetime);
      this._fertTimer += this.config.run.fertilizer.spawnInterval;
    }

    for (const e of this.entities) {
      if (!e.caught && !e.expired && this.elapsed - e.spawnedAt >= e.lifetime) {
        e.expired = true;
      }
    }
    // dọn entity đã xử lý (giữ 1 nhịp ngắn cho renderer chạy hiệu ứng)
    this.entities = this.entities.filter(
      (e) => !(e.caught || e.expired) || this.elapsed - e.spawnedAt < e.lifetime + 0.5
    );

    if (this.elapsed >= this.duration) {
      // Overtime near-miss: tai hoạ khựng lại 1 lần nếu cây đang "suýt" lên giai đoạn
      const ot = this.config.run.nearMissOvertime;
      const p = this.progressToNextStage;
      if (!this.overtimeActive && this.stage < 4 && p >= ot.minProgress && p < ot.maxProgress) {
        this.overtimeActive = true;
        this._duration += ot.seconds;
      } else {
        this.finished = true;
      }
    }
  }

  _spawn(type, lifetime) {
    this.entities.push({
      id: this._nextId++,
      type,
      x: 0.12 + this.rng() * 0.76, // tránh sát mép màn hình
      spawnedAt: this.elapsed,
      lifetime,
      caught: false,
      expired: false,
    });
  }

  // Tuổi entity 0..1 (0 = vừa xuất hiện, 1 = hết cửa sổ tap)
  entityAge(e) {
    return Math.min(1, (this.elapsed - e.spawnedAt) / e.lifetime);
  }

  activeEntities() {
    return this.entities.filter((e) => !e.caught && !e.expired);
  }

  // Trả về growth nhận được (0 nếu trượt/không hợp lệ)
  tryCatch(id) {
    const e = this.entities.find((en) => en.id === id);
    if (!e || e.caught || e.expired || this.finished) return 0;
    e.caught = true;
    const u = this.config.upgrades;
    const gained = e.type === 'water'
      ? u.waterGrowth(this.progress.waterLevel)
      : u.fertilizerGrowth(this.progress.fertilizerLevel);
    this.growth += gained;
    return gained;
  }

  buildResult() {
    const stage = this.stage;
    const survived = survivesDisaster(this.disaster, stage);
    const { gold, exp } = computeReward(stage, survived, this.config);
    return {
      disasterFaced: this.disaster,
      growthStageReached: stage,
      growth: this.growth,
      progressToNextStage: this.progressToNextStage,
      survivalTimeSeconds: Math.min(this.elapsed, this.duration),
      survivedDisaster: survived,
      goldEarned: gold,
      expEarned: exp,
    };
  }
}
