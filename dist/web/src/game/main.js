// Lớp game: render + input + scene. Toàn bộ tính toán gameplay gọi vào src/core/.

import { CONFIG } from '../core/config.js';
import { GameRun } from '../core/run.js';
import { DISASTERS, getDisasterForRun, getDisasterGauntlet } from '../core/disaster.js';
import {
  loadProgress, saveProgress, resetProgress, applyRunResult,
  getPrice, buy, buyBlockedReason,
} from '../core/progress.js';
import { getSprites } from './sprites.js';
import { initAudio, sfx } from './audio.js';

// Desktop/laptop (màn ngang, đủ rộng) dùng khung rộng hơn; mobile giữ nguyên 320×480.
const IS_WIDE = window.innerWidth >= 700 && window.innerWidth > window.innerHeight;
const W = IS_WIDE ? 560 : 320;
const H = 480;
const GROUND_Y = 400;
const TREE_X = Math.round(W / 2); // tâm cây — chính giữa màn hình
const SKY_TOP = 56; // giọt nước bắt đầu rơi từ đây

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// Render ở ĐỘ PHÂN GIẢI THIẾT BỊ để text + sprite sắc nét trên màn hình lớn.
// Toạ độ game vẫn dùng hệ logic W×H; backing store = W×H × RS (displayScale × dpr),
// một transform RS lo việc phóng to. Chữ vẽ bằng fillText nên nét ở mọi độ phân giải;
// sprite vẽ nearest-neighbor nên vẫn giữ nét pixel.
let RS = 1;
function fitCanvas() {
  const vw = window.innerWidth || W;
  const vh = window.innerHeight || H;
  const displayScale = Math.min(vw / W, vh / H);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // clamp RS >= 1 để canvas không bao giờ có kích thước 0 (tránh màn hình trắng
  // khi viewport tạm thời 0×0 lúc khởi tạo); resize sau đó sẽ căn lại đúng.
  RS = Math.max(1, Math.min(displayScale * dpr, 6));
  canvas.width = Math.round(W * RS);
  canvas.height = Math.round(H * RS);
  canvas.style.width = `${Math.floor(W * displayScale)}px`;
  canvas.style.height = `${Math.floor(H * displayScale)}px`;
  // đổi canvas.width reset toàn bộ context → phải set lại transform + smoothing
  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const SPR = getSprites();

// ---------- trạng thái ----------
let progress = loadProgress(localStorage);
let scene = 'title'; // title | run | result | shop | win
let run = null;
let result = null;
let lastStage = null; // giai đoạn đạt được vòng TRƯỚC (so sánh trên màn kết quả)
let buttons = [];
let time = 0;
let shake = 0;
let flash = 0;
let floaties = []; // {x,y,text,color,t,big}
let particles = []; // {x,y,vx,vy,color,t,life}
let seenStage = 0;
let overtimeBanner = 0;
let overtimePlayed = false;
let endSeq = null; // {steps, i, t, impacted, survived} — chuỗi tai hoạ cuối vòng
let resetArmed = 0;

const STAGE_NAMES = CONFIG.growth.stageNames;
const DISASTER_EN = { Chicken: 'CHICKEN', Pig: 'PIG', Elephant: 'ELEPHANT' };
const STEP_DUR = 1.2; // thời lượng mỗi bước trong chuỗi tai hoạ (gauntlet)
const DISASTER_SPR = {
  Chicken: ['chickenA', 'chickenB'],
  Pig: ['pigA', 'pigB'],
  Elephant: ['elephantA', 'elephantB'],
};

// ---------- helpers ----------
function save() { saveProgress(progress, localStorage); }

function px(n) { return Math.round(n); }

function text(str, x, y, { size = 10, color = '#f4f4f4', align = 'center', bold = true, outline = true } = {}) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px "Courier New", monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.fillStyle = '#1a1c2c';
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(str, px(x) + dx, px(y) + dy);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, px(x), px(y));
}

function sprite(name, x, y, scale = 2, flip = false) {
  const s = SPR[name];
  // Vẽ trong không gian THIẾT BỊ với scale NGUYÊN → mỗi pixel nguồn thành khối
  // vuông đều nhau, nét tuyệt đối (không bị nhoè do scale lẻ). Lấy transform hiện
  // tại (đã gồm RS + rung màn hình) để quy đổi toạ độ logic ra device px.
  const t = ctx.getTransform();
  const dScale = Math.max(1, Math.round(scale * t.a));
  const dw = s.width * dScale, dh = s.height * dScale;
  // Scale nguyên (device) lệch vài % so với scale logic → phải neo theo
  // TÂM-ngang + ĐÁY-dọc của rect logic dự kiến, nếu neo góc trên-trái thì
  // chân cây/con vật sẽ hụt hoặc lún so với mặt đất khi RS lẻ.
  const cx = (x + (s.width * scale) / 2) * t.a + t.e; // tâm ngang dự kiến (device px)
  const by = (y + s.height * scale) * t.d + t.f;      // đáy dự kiến (device px)
  const dx = Math.round(cx - dw / 2);
  const dy = Math.round(by - dh);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (flip) {
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(s, 0, 0, dw, dh);
  } else {
    ctx.drawImage(s, dx, dy, dw, dh);
  }
  ctx.restore();
}

// sprite neo đáy-giữa (cây, con vật đứng trên đất)
function spriteAnchored(name, cx, bottomY, scale = 2, flip = false) {
  const s = SPR[name];
  sprite(name, cx - (s.width * scale) / 2, bottomY - s.height * scale, scale, flip);
}

function button(x, y, w, h, label, onClick, { disabled = false, color = '#38b764', size = 11, sub = null } = {}) {
  ctx.fillStyle = '#1a1c2c';
  ctx.fillRect(px(x) + 2, px(y) + 3, w, h);
  ctx.fillStyle = disabled ? '#566c86' : color;
  ctx.fillRect(px(x), px(y), w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(px(x), px(y), w, 3);
  text(label, x + w / 2, y + h / 2 - (sub ? 5 : 0), { size, color: disabled ? '#94b0c2' : '#fff' });
  if (sub) text(sub, x + w / 2, y + h / 2 + 8, { size: 8, color: disabled ? '#94b0c2' : '#ffd866' });
  if (!disabled) buttons.push({ x, y, w, h, onClick });
}

function addFloaty(x, y, str, color = '#a7f070', big = false) {
  floaties.push({ x, y, text: str, color, t: 0, big });
}

function burst(x, y, color, n = 8, speed = 60) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, color, t: 0, life: 0.5 + Math.random() * 0.4 });
  }
}

function lerp(a, b, t) { return a + (b - a) * Math.max(0, Math.min(1, t)); }

function lerpColor(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const [r1, g1, b1] = p(c1), [r2, g2, b2] = p(c2);
  return `rgb(${px(lerp(r1, r2, t))},${px(lerp(g1, g2, t))},${px(lerp(b1, b2, t))})`;
}

// ---------- vòng đời ----------
function startRun() {
  run = new GameRun(progress, CONFIG, Math.random);
  seenStage = run.stage;
  overtimePlayed = false;
  overtimeBanner = 0;
  endSeq = null;
  result = null;
  scene = 'run';
}

function finishRun() {
  result = run.buildResult();
  lastStageBeforeApply();
  applyRunResult(progress, result);
  save();
  scene = result.survivedDisaster ? 'win' : 'result';
  if (result.survivedDisaster) sfx.win(); else sfx.lose();
}

let prevRunStage = null;
function lastStageBeforeApply() {
  lastStage = prevRunStage;
  prevRunStage = result.growthStageReached;
}

// ---------- input ----------
canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (W / rect.width);
  const y = (e.clientY - rect.top) * (H / rect.height);

  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.onClick(); return; }
  }

  if (scene === 'run' && run && !run.finished && !endSeq) {
    let best = null, bestD = Infinity;
    for (const en of run.activeEntities()) {
      const pos = entityPos(en);
      const r = en.type === 'water' ? 20 : 24; // bán kính tap rộng rãi cho mobile
      const d = Math.hypot(pos.x - x, pos.y - y);
      if (d < r && d < bestD) { best = en; bestD = d; }
    }
    if (best) {
      const pos = entityPos(best);
      const gained = run.tryCatch(best.id);
      if (gained > 0) {
        if (best.type === 'water') {
          sfx.catchWater();
          burst(pos.x, pos.y, '#73eff7', 7, 70);
        } else {
          sfx.catchFert();
          burst(pos.x, pos.y, '#ffd866', 10, 80);
        }
        addFloaty(pos.x, pos.y - 12, `+${gained}`, best.type === 'water' ? '#73eff7' : '#ffd866');
      }
    } else {
      sfx.miss();
    }
  }
});

function entityPos(en) {
  const age = run.entityAge(en);
  if (en.type === 'water') {
    return { x: en.x * W, y: SKY_TOP + age * (GROUND_Y - SKY_TOP - 8) };
  }
  return { x: en.x * W, y: GROUND_Y - 10 };
}

// ---------- update ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
  lastT = now;
  time += dt;

  if (scene === 'run') updateRun(dt);

  floaties = floaties.filter((f) => (f.t += dt) < 1);
  particles = particles.filter((p) => {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 220 * dt;
    return p.t < p.life;
  });
  shake = Math.max(0, shake - dt * 18);
  flash = Math.max(0, flash - dt * 3);
  overtimeBanner = Math.max(0, overtimeBanner - dt);
  resetArmed = Math.max(0, resetArmed - dt);

  render();
}

function updateRun(dt) {
  if (endSeq) {
    updateGauntlet(dt);
    return;
  }
  run.tick(dt);

  if (run.stage > seenStage) {
    seenStage = run.stage;
    sfx.stageUp();
    flash = 0.6;
    burst(TREE_X, GROUND_Y - 40, '#a7f070', 14, 90);
    addFloaty(TREE_X, GROUND_Y - 100, STAGE_NAMES[run.stage].toUpperCase() + '!', '#a7f070', true);
  }

  // Thùng vừa hứng nước → hiệu ứng đổ vào cây
  if (run.bucketCaught > 0) {
    addFloaty(TREE_X, GROUND_Y - 70, `+${run.bucketCaught}`, '#73eff7');
    burst(TREE_X, GROUND_Y - 30, '#73eff7', 8, 70);
    sfx.catchWater();
    run.bucketCaught = 0;
  }

  if (run.overtimeActive && !overtimePlayed) {
    overtimePlayed = true;
    overtimeBanner = 1.6;
    sfx.overtime();
    shake = 0.5;
  }

  if (run.finished) {
    // Bắt đầu chuỗi tai hoạ tuần tự (gauntlet)
    const steps = getDisasterGauntlet(progress, run.stage);
    endSeq = { steps, i: 0, t: 0, impacted: false, survived: steps[steps.length - 1].outcome === 'survive' };
  }
}

// Diễn từng bước gauntlet: mỗi con chạy ra → va chạm → (chặn thì bỏ đi / giẫm cây / cây trụ)
function updateGauntlet(dt) {
  endSeq.t += dt;
  const step = endSeq.steps[endSeq.i];

  // hiệu ứng lúc va chạm (t ~ 0.5), mỗi bước 1 lần
  if (!endSeq.impacted && endSeq.t >= 0.5) {
    endSeq.impacted = true;
    if (step.outcome === 'blocked') {
      sfx.deny();
      shake = 0.35;
    } else if (step.outcome === 'kill') {
      sfx.disasterHit();
      shake = 1;
    } else { // survive: cây trụ vững, voi khựng lại
      sfx.stageUp();
      shake = 0.4;
      burst(TREE_X, GROUND_Y - 60, '#a7f070', 16, 90);
    }
  }

  if (endSeq.t >= STEP_DUR) {
    endSeq.i++;
    endSeq.t = 0;
    endSeq.impacted = false;
    if (endSeq.i >= endSeq.steps.length) finishRun();
  }
}

// ---------- render ----------
function render() {
  buttons = [];
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 8, (Math.random() - 0.5) * shake * 8);

  if (scene === 'title') drawTitle();
  else if (scene === 'run') drawRun();
  else if (scene === 'result') drawResult();
  else if (scene === 'shop') drawShop();
  else if (scene === 'win') drawWin();

  // hiệu ứng chung
  for (const p of particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(px(p.x), px(p.y), 3, 3);
  }
  ctx.globalAlpha = 1;
  for (const f of floaties) {
    ctx.globalAlpha = 1 - f.t;
    text(f.text, f.x, f.y - f.t * 26, { size: f.big ? 15 : 11, color: f.color });
  }
  ctx.globalAlpha = 1;
  if (flash > 0) {
    ctx.globalAlpha = flash * 0.25;
    ctx.fillStyle = '#a7f070';
    ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawWorld(dangerT, treeStage, { hideTree = false } = {}) {
  // trời đổi màu theo mức nguy hiểm (0 = yên bình, 1 = tai hoạ sát nút)
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, lerpColor('#5aa9e6', '#c2461e', dangerT));
  sky.addColorStop(1, lerpColor('#a8d8f0', '#f0a35e', dangerT));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND_Y);

  // mây trôi
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 3; i++) {
    const cx = ((time * (7 + i * 4) + i * 130) % (W + 90)) - 45;
    const cy = 36 + i * 26;
    ctx.fillRect(px(cx), cy, 34, 8);
    ctx.fillRect(px(cx) + 6, cy - 5, 20, 6);
  }

  // đất
  ctx.fillStyle = '#38b764';
  ctx.fillRect(0, GROUND_Y, W, 14);
  ctx.fillStyle = '#1e6f50';
  ctx.fillRect(0, GROUND_Y, W, 3);
  ctx.fillStyle = '#7a4a2b';
  ctx.fillRect(0, GROUND_Y + 14, W, H - GROUND_Y - 14);
  ctx.fillStyle = '#4a2d12';
  const nStones = Math.round(W / 32);
  for (let i = 0; i < nStones; i++) {
    ctx.fillRect((i * 47 + 13) % W, GROUND_Y + 22 + ((i * 29) % (H - GROUND_Y - 34)), 5, 3);
  }
  // cỏ
  ctx.fillStyle = '#a7f070';
  const nGrass = Math.round(W / 36);
  for (let i = 0; i < nGrass; i++) ctx.fillRect((i * 41 + 7) % W, GROUND_Y - 3, 2, 3);

  // đồ phòng thủ đã mua — người chơi phải NHÌN THẤY
  if (progress.hasSpikes) {
    spriteAnchored('spikes', TREE_X + 74, GROUND_Y + 2, 2);
    spriteAnchored('spikes', TREE_X - 74, GROUND_Y + 2, 2);
  }
  if (progress.hasFence) {
    spriteAnchored('fence', TREE_X - 52, GROUND_Y + 1, 2);
    spriteAnchored('fence', TREE_X + 52, GROUND_Y + 1, 2);
  }

  if (!hideTree) spriteAnchored(`tree${treeStage}`, TREE_X, GROUND_Y + 2, 2);
}

function drawHUD() {
  const timeLeft = run.timeLeft;
  const urgent = timeLeft < 6;

  // vàng + cấp buff
  sprite('coin', 6, 6, 2);
  text(`${progress.gold}`, 24, 12, { size: 11, color: '#ffd866', align: 'left' });
  text(`Water ${progress.waterLevel} • Fert ${progress.fertilizerLevel}`, 6, 28, { size: 8, color: '#dff6ff', align: 'left' });

  // đồng hồ tai hoạ (ẩn khi đang diễn chuỗi tai hoạ cuối vòng)
  if (endSeq) {
    text('THE GAUNTLET', W / 2, 20, { size: 13, color: '#ffd866' });
  } else {
    const tStr = timeLeft.toFixed(1);
    text(tStr, W / 2, 16, {
      size: urgent ? 22 : 18,
      color: urgent ? (Math.floor(time * 6) % 2 ? '#ff5555' : '#ffd866') : '#ffffff',
    });
    text(`${DISASTER_EN[run.disaster]} INCOMING`, W / 2, 34, { size: 8, color: urgent ? '#ffb0a0' : '#ffe0c0' });
  }

  // progress bar giai đoạn (bề rộng cố định, canh giữa — mobile lẫn desktop)
  const bw = 220, bx = W / 2 - bw / 2, by = 44;
  ctx.fillStyle = '#1a1c2c';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 9);
  ctx.fillStyle = '#566c86';
  ctx.fillRect(bx, by, bw, 7);
  const p = run.progressToNextStage;
  const nearMiss = p >= 0.7 && run.stage < 4;
  ctx.fillStyle = nearMiss && Math.floor(time * 5) % 2 ? '#ffd866' : '#a7f070';
  ctx.fillRect(bx, by, px(bw * p), 7);
  const label = run.stage < 4
    ? `${STAGE_NAMES[run.stage]} → ${STAGE_NAMES[run.stage + 1]}`
    : `${STAGE_NAMES[4]} — SURVIVE!`;
  text(label, W / 2, by + 14, { size: 8, color: '#f4f4f4' });
}

// Nút Thùng đựng góc dưới-trái (chỉ khi đã mua): ready / catching / cooldown
function drawBucketControl() {
  if (!progress.hasBucket || !run) return;
  const bw = 96, bh = 44;
  const bx = 12, by = H - bh - 12; // trong vùng đất, không đè giọt nước
  const active = run.bucketActive > 0;
  const cd = run.bucketCooldown;
  const ready = run.bucketReady;

  ctx.fillStyle = '#1a1c2c';
  ctx.fillRect(bx + 2, by + 3, bw, bh);
  ctx.fillStyle = active ? '#41a6f6' : ready ? '#38b764' : '#566c86';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(bx, by, bw, 3);

  const ic = SPR.bucket;
  const isc = Math.min(2, (bh - 8) / ic.height);
  sprite('bucket', bx + 6, by + (bh - ic.height * isc) / 2, isc);
  const tx = bx + 6 + ic.width * isc + 6;

  if (active) {
    text('CATCHING', tx, by + bh / 2 - 6, { size: 9, color: '#fff', align: 'left' });
    text(`${run.bucketActive.toFixed(1)}s`, tx, by + bh / 2 + 8, { size: 12, color: '#dff6ff', align: 'left' });
  } else if (cd > 0) {
    text('COOLDOWN', tx, by + bh / 2 - 6, { size: 9, color: '#dfe6ef', align: 'left' });
    text(`${cd.toFixed(1)}s`, tx, by + bh / 2 + 8, { size: 12, color: '#ffd866', align: 'left' });
  } else {
    text('BUCKET', tx, by + bh / 2 - 6, { size: 10, color: '#fff', align: 'left' });
    text('TAP!', tx, by + bh / 2 + 8, { size: 11, color: '#ffd866', align: 'left' });
  }

  if (ready) {
    buttons.push({ x: bx, y: by, w: bw, h: bh, onClick: () => {
      if (run.activateBucket()) { sfx.bucket(); }
    } });
  }
}

// Trong lúc chơi: telegraph con tai hoạ "chốt" của vòng đang tiến tới từ xa
function drawTelegraph() {
  const names = DISASTER_SPR[run.disaster];
  const sprName = names[Math.floor(time * 5) % 2];
  const s = SPR[sprName];
  const stopX = TREE_X + 74 + (s.width * 2) / 2;
  let x = lerp(W + 40, stopX, run.elapsed / run.duration);
  if (run.overtimeActive) x = stopX + Math.sin(time * 30) * 2;
  const bob = Math.abs(Math.sin(time * 7)) * 3;
  spriteAnchored(sprName, x, GROUND_Y + 2 - bob, 2);
  if (run.overtimeActive) {
    text('!', x, GROUND_Y - s.height * 2 - 12, { size: 16, color: '#ffd866' });
  }
}

// Chuỗi tai hoạ cuối vòng: con hiện tại chạy ra → va chạm → chặn / giẫm / khựng
function drawGauntlet() {
  const step = endSeq.steps[endSeq.i];
  const blocked = step.outcome === 'blocked';
  const names = DISASTER_SPR[step.disaster];
  const sprName = names[Math.floor(time * 6) % 2];
  const s = SPR[sprName];
  const targetX = blocked
    ? (step.disaster === DISASTERS.CHICKEN ? TREE_X + 64 : TREE_X + 86)
    : TREE_X + 28;
  const t = endSeq.t;
  let x;
  if (t < 0.5) {
    x = lerp(W + 50, targetX, t / 0.5);                       // chạy tới
  } else if (t < 0.85) {
    const k = (t - 0.5) / 0.35;
    x = targetX - Math.sin(k * Math.PI) * (blocked ? 16 : 6); // va chạm / giật lùi
  } else {
    const k = (t - 0.85) / (STEP_DUR - 0.85);
    if (blocked) x = lerp(targetX, W + 60, k);                // bị chặn → bỏ chạy
    else if (step.outcome === 'survive') x = lerp(targetX, targetX + 34, k); // voi lùi
    else x = targetX;                                          // giẫm → đứng lại
  }
  const bob = Math.abs(Math.sin(time * 8)) * 3;
  spriteAnchored(sprName, x, GROUND_Y + 2 - bob, 2);

  if (t >= 0.5) {
    if (blocked) {
      text('BLOCKED!', x, GROUND_Y - s.height * 2 - 12, { size: 13, color: '#a7f070' });
    } else if (step.outcome === 'kill') {
      text('SMASH!', TREE_X + 8, GROUND_Y - 98, { size: 22, color: '#ff5555' });
    } else {
      text('TOO BIG!', W / 2, 150, { size: 20, color: '#a7f070' });
    }
  }
}

function drawRun() {
  const step = endSeq ? endSeq.steps[endSeq.i] : null;
  const treeDestroyed = step && step.outcome === 'kill' && endSeq.t >= 0.5;
  const dangerT = endSeq ? 1 : Math.pow(1 - run.timeLeft / run.duration, 1.6);
  drawWorld(dangerT, seenStage, { hideTree: treeDestroyed });

  // xác cây bị giẫm nát
  if (treeDestroyed) {
    ctx.fillStyle = '#7a4a2b';
    ctx.fillRect(TREE_X - 6, GROUND_Y - 8, 12, 10);
  }

  if (endSeq) {
    drawGauntlet();
  } else {
    drawTelegraph();

    // giọt nước & phân (chỉ khi vòng còn chạy)
    for (const en of run.activeEntities()) {
      const pos = entityPos(en);
      if (en.type === 'water') {
        sprite('drop', pos.x - 7, pos.y - 12, 2);
      } else {
        const age = run.entityAge(en);
        if (age > 0.72 && Math.floor(time * 8) % 2) continue; // nhấp nháy sắp mất
        sprite('fert', pos.x - 12, pos.y - 12, 2);
        text('!', pos.x, pos.y - 22, { size: 12, color: '#ffd866' });
      }
    }

    // Thùng đang bật: hiện thùng nghiêng đổ nước xuống cây
    if (run.bucketActive > 0) {
      spriteAnchored('bucket', TREE_X + 26, GROUND_Y - 56, 2, true);
      ctx.fillStyle = '#73eff7';
      for (let i = 0; i < 3; i++) {
        const yy = GROUND_Y - 52 + ((time * 260 + i * 14) % 46);
        ctx.fillRect(px(TREE_X + 8), px(yy), 3, 7);
      }
    }
  }

  drawHUD();
  if (!endSeq) drawBucketControl();

  if (overtimeBanner > 0) {
    ctx.fillStyle = 'rgba(26,28,44,0.65)';
    ctx.fillRect(0, 180, W, 52);
    text(`${DISASTER_EN[run.disaster]} STALLED!`, W / 2, 198, { size: 16, color: '#ffd866' });
    text('GROW NOW!', W / 2, 216, { size: 10, color: '#a7f070' });
  }
}

function drawTitle() {
  drawWorld(0, Math.max(2, progress.bestGrowthStageReached), {});
  ctx.fillStyle = 'rgba(26,28,44,0.45)';
  ctx.fillRect(0, 0, W, H);

  text('GROW BEFORE', W / 2, 92, { size: 26, color: '#a7f070' });
  text('IT COMES', W / 2, 122, { size: 26, color: '#ffd866' });
  text('Grow your tree by reflex — disaster always comes,', W / 2, 156, { size: 9 });
  text('dying earns Gold; upgrade and replant!', W / 2, 170, { size: 9 });

  const hasSave = progress.totalRunsPlayed > 0;
  button(W / 2 - 70, 210, 140, 44, hasSave ? 'CONTINUE ▶' : 'START ▶', () => {
    initAudio();
    scene = 'shop';
  }, { color: '#38b764', size: 14 });

  if (hasSave) {
    text(`Played ${progress.totalRunsPlayed} runs • Best: ${STAGE_NAMES[progress.bestGrowthStageReached]}`,
      W / 2, 276, { size: 9, color: '#dff6ff' });
    if (progress.hasCompletedFirstFullSurvival) {
      text('★ ELEPHANT CONQUERED ★', W / 2, 292, { size: 9, color: '#ffd866' });
    }
    // đặt góc trên-phải để không đè lên cây ở giữa màn hình
    const label = resetArmed > 0 ? 'TAP AGAIN TO WIPE!' : 'Reset data';
    button(W - 116, 6, 110, 20, label, () => {
      if (resetArmed > 0) {
        progress = resetProgress(localStorage);
        prevRunStage = null;
        lastStage = null;
        resetArmed = 0;
      } else {
        resetArmed = 2;
      }
    }, { color: resetArmed > 0 ? '#b13e53' : '#566c86', size: 9 });
  }

  text('Tap water drops and fertilizer to grow bigger', W / 2, 434, { size: 9, color: '#dff6ff' });
  text('Reach ANCIENT TREE before the ELEPHANT arrives!', W / 2, 450, { size: 9, color: '#ffd866' });
}

function drawResult() {
  drawWorld(0.85, 0, { hideTree: true });
  ctx.fillStyle = 'rgba(26,28,44,0.72)';
  ctx.fillRect(0, 0, W, H);

  const d = result.disasterFaced;
  const dName = DISASTER_EN[d];
  const verb = d === 'Chicken' ? 'PECKED' : d === 'Pig' ? 'PLOWED' : 'STOMPED';
  text(`${dName} ${verb} YOUR TREE!`, W / 2, 58, { size: 15, color: '#ff8866' });
  spriteAnchored(DISASTER_SPR[d][0], W / 2, 118, 2);

  const s = result.growthStageReached;
  text(`Reached: ${STAGE_NAMES[s]} (${s + 1}/5)`, W / 2, 150, { size: 14, color: '#a7f070' });
  if (lastStage !== null) {
    const diff = s - lastStage;
    const cmp = diff > 0 ? '▲ better than last!' : diff === 0 ? '= same as last' : '▼ worse than last';
    text(`Last time: ${STAGE_NAMES[lastStage]} (${lastStage + 1}/5)  ${cmp}`, W / 2, 170,
      { size: 9, color: diff > 0 ? '#ffd866' : '#dff6ff' });
  }

  // near-miss: nói rõ "chỉ thiếu chút nữa"
  if (s < 4 && result.progressToNextStage >= 0.55) {
    const pct = px(result.progressToNextStage * 100);
    text(`Only ${100 - pct}% short of ${STAGE_NAMES[s + 1]}!`, W / 2, 194, { size: 10, color: '#ffd866' });
  }

  sprite('coin', W / 2 - 36, 214, 2);
  text(`+${result.goldEarned} Gold`, W / 2 + 8, 220, { size: 13, color: '#ffd866' });

  button(W / 2 - 80, 258, 160, 42, 'UPGRADE ▶', () => { scene = 'shop'; }, { color: '#ef7d57', size: 13 });

  const next = getDisasterForRun(progress);
  text(`Next disaster: ${DISASTER_EN[next]}`, W / 2, 330, { size: 10, color: '#dff6ff' });
  const hint = next === 'Chicken' ? 'Tip: a FENCE stops the Chicken forever!'
    : next === 'Pig' ? 'Tip: SPIKES stop the Pig forever!'
      : 'The Elephant fears nothing — only ANCIENT TREE survives!';
  text(hint, W / 2, 346, { size: 9, color: '#ffd866' });
}

function drawShop() {
  ctx.fillStyle = '#29366f';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1a1c2c';
  ctx.fillRect(0, 0, W, 40);

  text('SHOP', W / 2, 14, { size: 14, color: '#ffd866' });
  sprite('coin', W / 2 - 30, 22, 2);
  text(`${progress.gold}`, W / 2 + 6, 29, { size: 12, color: '#ffd866' });

  const next = getDisasterForRun(progress);
  text(`Next disaster: ${DISASTER_EN[next]}`, W / 2, 52, { size: 10, color: '#ff8866' });

  const items = [
    {
      id: 'fence', icon: 'fence', name: 'FENCE',
      desc: 'Stops the CHICKEN forever',
    },
    {
      id: 'spikes', icon: 'spikes', name: 'SPIKES',
      desc: 'Stops the PIG forever',
    },
    {
      id: 'bucket', icon: 'bucket', name: 'BUCKET',
      desc: 'Tap in-game: auto-catch water 2s',
    },
    {
      id: 'water', icon: 'drop', name: `WATER Lv ${progress.waterLevel + 1}`,
      desc: `Each drop: +${CONFIG.upgrades.waterGrowth(progress.waterLevel)} → +${CONFIG.upgrades.waterGrowth(progress.waterLevel + 1)}`,
    },
    {
      id: 'fertilizer', icon: 'fert', name: `FERTILIZER Lv ${progress.fertilizerLevel + 1}`,
      desc: `Each fert: +${CONFIG.upgrades.fertilizerGrowth(progress.fertilizerLevel)} → +${CONFIG.upgrades.fertilizerGrowth(progress.fertilizerLevel + 1)}`,
    },
  ];

  // panel gọn 320px canh giữa — trên desktop rộng không kéo giãn hàng item
  const PW = 320;
  const PX = (W - PW) / 2;
  const rowH = 52, boxH = 48;
  let y = 60;
  for (const it of items) {
    const blocked = buyBlockedReason(progress, it.id);
    ctx.fillStyle = '#1a1c2c';
    ctx.fillRect(PX + 10, y, PW - 20, boxH);
    ctx.fillStyle = '#29366f';
    ctx.fillRect(PX + 12, y + 2, PW - 24, boxH - 4);

    const icon = SPR[it.icon];
    const iscale = Math.min(2, 32 / icon.height);
    sprite(it.icon, PX + 20 + (32 - icon.width * iscale) / 2, y + 8 + (32 - icon.height * iscale) / 2, iscale);

    text(it.name, PX + 62, y + 15, { size: 11, color: '#f4f4f4', align: 'left' });
    text(it.desc, PX + 62, y + 32, { size: 8, color: '#dff6ff', align: 'left' });

    if (blocked === 'owned') {
      text('OWNED ✔', PX + PW - 46, y + 25, { size: 10, color: '#a7f070' });
    } else if (blocked === 'maxed') {
      text('MAX', PX + PW - 46, y + 25, { size: 10, color: '#ffd866' });
    } else {
      const price = getPrice(progress, it.id);
      const byy = y + 9;
      button(PX + PW - 82, byy, 64, 30, `${price}`, () => {
        const r = buy(progress, it.id);
        if (r.ok) { sfx.buy(); save(); burst(PX + PW - 50, byy + 15, '#ffd866', 8, 60); }
        else sfx.deny();
      }, { disabled: blocked === 'poor', color: '#ef7d57', size: 12, sub: 'gold' });
    }
    y += rowH;
  }

  // trạng thái mục tiêu — người chơi luôn biết mình ở mốc nào
  const goal = !progress.hasFence ? 'Goal 1/3: buy the FENCE to stop the Chicken'
    : !progress.hasSpikes ? 'Goal 2/3: buy SPIKES to stop the Pig'
      : 'FINAL GOAL: reach ANCIENT TREE before the ELEPHANT!';
  text(goal, W / 2, y + 6, { size: 9, color: '#ffd866' });

  button(W / 2 - 80, y + 20, 160, 44, 'PLANT ▶', () => { initAudio(); startRun(); }, { color: '#38b764', size: 15 });

  text(`Run #${progress.totalRunsPlayed + 1}`, W / 2, y + 74, { size: 9, color: '#94b0c2' });
}

function drawWin() {
  drawWorld(0, 4, {});
  // pháo hoa
  if (Math.random() < 0.12) {
    burst(40 + Math.random() * (W - 80), 60 + Math.random() * 150,
      ['#ffd866', '#a7f070', '#73eff7', '#ff8866'][px(Math.random() * 3.99)], 12, 90);
  }
  ctx.fillStyle = 'rgba(26,28,44,0.35)';
  ctx.fillRect(0, 0, W, H);

  text('CONQUERED!', W / 2, 70, { size: 24, color: '#ffd866' });
  text('The Ancient Tree withstood the ELEPHANT!', W / 2, 98, { size: 11, color: '#a7f070' });
  spriteAnchored('elephantA', W - 50, GROUND_Y + 2, 2, true); // voi bỏ đi

  text(`Conquered in ${progress.totalRunsPlayed} runs`, W / 2, 130, { size: 10 });
  text(`+${result ? result.goldEarned : 0} Gold (big bonus!)`, W / 2, 148, { size: 11, color: '#ffd866' });

  button(W / 2 - 80, 176, 160, 42, 'CONTINUE ▶', () => { scene = 'shop'; }, { color: '#38b764', size: 13 });
  text('The Elephant still comes — hold the tree each run!', W / 2, 236, { size: 9, color: '#dff6ff' });
}

// Vòng lặp chính: ưu tiên requestAnimationFrame; nếu môi trường nhúng
// treo rAF (iframe/tab nền) thì fallback sang setInterval 30fps.
let rafOk = false;
let intervalId = null;
function rafLoop(now) {
  rafOk = true;
  if (intervalId !== null) { clearInterval(intervalId); intervalId = null; }
  frame(now);
  requestAnimationFrame(rafLoop);
}
requestAnimationFrame(rafLoop);
setTimeout(() => {
  if (!rafOk) intervalId = setInterval(() => frame(performance.now()), 1000 / 30);
}, 800);

// Hook cho playtest tự động / debug (không ảnh hưởng gameplay)
window.__dbg = {
  get scene() { return scene; },
  get run() { return run; },
  get progress() { return progress; },
  get buttons() { return buttons; },
  get result() { return result; },
  consts: { W, H, GROUND_Y, TREE_X, SKY_TOP },
};
