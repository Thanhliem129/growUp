# PROMPT & WORKFLOW — Build game "Nuôi Lớn Trước Tai Hoạ" bản HTML5 pixel-art cho itch.io

> Tài liệu này chuyển [growth-roguelite-plan.md](growth-roguelite-plan.md) thành workflow thực thi + bộ prompt sẵn dùng (đưa cho Claude Code / AI coding assistant) để làm bản **web HTML5** upload lên itch.io. Toàn bộ game design (core loop, 3 tầng tai hoạ, meta-progression, near-miss) giữ nguyên theo plan gốc.

---

## 0. Điều chỉnh so với plan gốc (Unity/Android → HTML5/itch.io)

| Hạng mục | Plan gốc | Bản itch.io | Lý do |
|---|---|---|---|
| Engine | Unity + C# | **Vanilla JS + Canvas 2D** (hoặc Phaser 3 nếu muốn) | itch.io ưu tiên game chơi ngay trên trình duyệt; game này chỉ ~15 sprite + logic đơn giản, không cần engine nặng. Unity WebGL build ~30-50MB load chậm, bản JS thuần < 1MB load tức thì |
| Nền tảng | Android | Web (desktop + mobile browser) | Input tap/click giống hệt nhau, canvas responsive là chạy được cả 2 |
| Kiến trúc tách logic | `GrowthLoop.Core` (.NET Standard) | `src/core/` (JS module thuần, không đụng DOM/canvas) | Giữ nguyên nguyên tắc: logic test được không cần render. Test bằng Vitest thay xUnit |
| Lưu tiến trình | JSON local / PlayerPrefs | `localStorage` (JSON) | Tương đương 1:1 với `PlayerProgress` trong plan |
| Monetization | Rewarded ads + IAP | **Bỏ ở bản itch.io** (miễn phí / donate) | itch.io không có hạ tầng ads/IAP tự nhiên; bản web là kênh test gameplay + kéo wishlist, bản Android sau này mới gắn ads |
| Backend | Không cần | Không cần | Giữ nguyên |

**Điều KHÔNG đổi**: 5 giai đoạn cây, thao tác hứng Nước/Phân, hệ thống Gà→Lợn→Voi, công thức xác định tai hoạ theo `hasFence/hasSpikes`, shop nâng cấp vĩnh viễn, thiết kế near-miss 70-95%, roadmap 4 phase.

**Đồ hoạ**: pixel art độ phân giải thấp (sprite 16×16 hoặc 32×32, canvas nội bộ ~320×480 scale nguyên lần lên màn hình, `image-rendering: pixelated`). ~14 sprite theo đúng danh sách trong plan (mục 2.1 + 2.2).

---

## 1. WORKFLOW TỔNG THỂ (5 bước, mỗi bước có prompt riêng ở mục 2)

```
Bước 1: Skeleton + Core logic thuần (có test)        ~1 buổi
Bước 2: Prototype trắng chơi được (hình khối, chưa art) ~1-2 buổi   ← test "có vui không" TẠI ĐÂY
Bước 3: Pixel art + juice (hiệu ứng, âm thanh)        ~2-3 buổi
Bước 4: Balancing theo config + near-miss tuning       ~2-3 buổi
Bước 5: Đóng gói + trang itch.io + upload              ~1 buổi
```

Nguyên tắc chạy workflow:
- **Không nhảy cóc sang Bước 3 khi Bước 2 chưa "vui"** — đúng cảnh báo rủi ro mục 10 plan gốc: nếu vòng chơi trắng 25 giây không tạo được cảm giác "suýt nữa thì được" thì art/polish không cứu nổi.
- Mỗi bước kết thúc bằng việc **mở game chơi thử thật** (không chỉ chạy test), vì cảm giác nhịp tap là thứ test tự động không đo được.
- Toàn bộ số liệu cân bằng nằm trong **1 file config duy nhất** (`src/core/config.js`) — đúng yêu cầu mục 7 plan gốc "không hardcode số trong code".

Cấu trúc thư mục đích:

```
growUp/
├─ index.html
├─ src/
│  ├─ core/            # logic thuần — KHÔNG import gì từ DOM/canvas
│  │  ├─ config.js     # toàn bộ số liệu cân bằng
│  │  ├─ run.js        # state machine 1 vòng chơi: growth, timer, kết quả
│  │  ├─ disaster.js   # getDisasterForRun + hành vi 3 con
│  │  ├─ progress.js   # PlayerProgress + shop (mua/nâng cấp) + save/load
│  │  └─ reward.js     # công thức quy đổi Vàng/EXP theo giai đoạn đạt được
│  ├─ game/            # render, input, scene, âm thanh
│  └─ assets/          # spritesheet .png + âm thanh
├─ tests/              # Vitest cho src/core
└─ dist/               # build 1 file zip để upload itch.io
```

---

## 2. BỘ PROMPT SẴN DÙNG (copy nguyên văn từng prompt cho từng bước)

### PROMPT 1 — Skeleton + Core logic (kèm test)

```
Đọc file growth-roguelite-plan.md trong thư mục này để nắm game design.

Tạo project web game HTML5 thuần (không framework UI, không bundler phức tạp —
dùng ES modules chạy trực tiếp, Vitest cho test) theo cấu trúc:
index.html, src/core/, src/game/, tests/.

Trong src/core/ hiện thực logic THUẦN (không đụng DOM/canvas) theo đúng plan:

1. config.js — export mọi tham số cân bằng: thời điểm tai hoạ đến (25s),
   chu kỳ rơi nước, chu kỳ xuất hiện phân, growth mỗi lần hứng theo cấp
   Nước/Phân (Nước I=+2, II=+3, III=+4...; Phân I=+15, II=+22, III=+30...),
   ngưỡng growth 5 giai đoạn cây (Hạt→Mầm→Cây non→Trưởng thành→Cổ thụ,
   ngưỡng tăng dần), giá shop (Rào chắn, Chông rẻ; Nước/Phân giá x1.75 mỗi cấp),
   công thức thưởng Vàng theo giai đoạn đạt được.

2. run.js — class GameRun: tick(dt) cập nhật timer + spawn nước/phân theo chu kỳ,
   catchWater()/catchFertilizer() cộng growth theo cấp trong PlayerProgress,
   growthStage tính từ tổng growth, kết thúc vòng khi timer hết →
   trả RunResult { disasterFaced, growthStageReached, survivedDisaster, goldEarned }.
   survivedDisaster = true CHỈ khi disaster là Elephant và đạt giai đoạn Cổ thụ (4).
   Với Gà/Lợn: nếu đã có Rào chắn/Chông thì không bao giờ gặp con đó nữa
   (getDisasterForRun: !hasFence→Chicken, !hasSpikes→Pig, else→Elephant).

3. progress.js — PlayerProgress đúng các trường trong plan (gold, totalRunsPlayed,
   bestGrowthStageReached, hasFence, hasSpikes, waterLevel, fertilizerLevel,
   hasCompletedFirstFullSurvival) + hàm buy(itemId) kiểm tra giá/điều kiện +
   save()/load() qua localStorage (inject storage để test được).

4. reward.js — Vàng/EXP là hàm theo giai đoạn LỚN NHẤT đạt được trong vòng
   (không phải điểm trừu tượng).

Viết test Vitest cho: chuyển giai đoạn đúng ngưỡng, getDisasterForRun đủ 3 nhánh,
mua đồ trừ vàng đúng + không mua được khi thiếu, survivedDisaster chỉ true với
Voi+Cổ thụ, save/load round-trip. Chạy test, sửa tới khi xanh hết.
```

### PROMPT 2 — Prototype trắng chơi được (quan trọng nhất)

```
Dựng src/game/ + index.html thành prototype CHƠI ĐƯỢC NGAY, chưa cần art —
chỉ hình khối màu trên canvas 320x480 (scale nguyên lần, image-rendering: pixelated):

- Cây = hình chữ nhật xanh cao dần theo 5 giai đoạn, kèm progress bar
  tới giai đoạn kế tiếp (bar này bắt buộc — phục vụ cảm giác near-miss).
- Giọt nước = chấm xanh dương rơi từ trên xuống vị trí ngẫu nhiên theo chu kỳ;
  click/tap TRÚNG giọt trong lúc rơi để hứng (+growth). Trượt thì mất.
- Phân = ô nâu xuất hiện thưa hơn, tap để nhận growth lớn.
- Đồng hồ tai hoạ đếm ngược LUÔN hiển thị to rõ + icon tai hoạ (tạm là ô màu
  có chữ Gà/Lợn/Voi) tiến dần từ mép màn hình vào theo % thời gian còn lại.
- Hết giờ: tai hoạ ập vào → màn hình kết quả: giai đoạn đạt được so với
  vòng trước ("Lần này: Cây non 3/5 — lần trước: Mầm 2/5"), Vàng nhận được.
- Màn shop giữa các vòng: 4 nút mua (Rào chắn, Chông, Nước+1, Phân+1) hiện giá,
  disable khi thiếu vàng hoặc đã mua; nút "Chơi tiếp".
- Vòng lặp đầy đủ: title → chơi → chết → kết quả → shop → chơi... ;
  tiến trình lưu localStorage, refresh trang không mất.
- Thắng lần đầu (sống qua Voi): màn hình chúc mừng riêng.

Mọi hằng số đọc từ src/core/config.js, game/ chỉ gọi vào core/, không tính toán
gameplay trong lớp render. Xong thì chạy dev server, mở game lên chơi thử
2-3 vòng, tự kiểm tra: hứng nước có "đã tay" không, đồng hồ có tạo áp lực không,
chết có thấy tiếc không — báo lại nhận xét.
```

**⛔ CỔNG KIỂM TRA sau Bước 2** — tự chơi 10-15 vòng liên tục và đưa vài người khác chơi thử. Chỉ đi tiếp khi trả lời "có" cho cả 3 câu: (1) có muốn bấm "chơi tiếp" ngay sau khi chết không? (2) lúc chết có thấy "suýt nữa" không? (3) mua nâng cấp xong vòng sau có THẤY khác ngay không? Nếu "không" → chỉnh config.js và lặp lại, đừng viết thêm tính năng.

### PROMPT 3 — Pixel art + juice

```
Thay hình khối bằng pixel art. Vẽ toàn bộ sprite bằng cách sinh spritesheet PNG
(16x16 hoặc 32x32/sprite, palette giới hạn ~16 màu, phong cách pixel art ấm áp
kiểu game nông trại) gồm đúng danh sách trong plan:

- 5 sprite cây theo giai đoạn: Hạt, Mầm, Cây non, Trưởng thành, Cổ thụ
  (Cổ thụ phải to & rực rỡ nổi bật hẳn — đây là mốc thắng game)
- Giọt nước (2 frame: rơi + vỡ toé khi hứng trúng)
- Phân (1 sprite + hiệu ứng lấp lánh)
- Gà, Lợn, Voi: mỗi con 2 frame (đi tới + tấn công)
- Rào chắn, Chông (hiện quanh cây khi đã mua — người chơi phải NHÌN THẤY
  đồ mình đã mua)
- Nền: đất + bầu trời đổi màu dần theo % thời gian còn lại (xanh → đỏ cam
  khi tai hoạ sắp tới)

Juice (giữ nhẹ, không đổi gameplay):
- Screen shake nhỏ khi tai hoạ ập vào; cây rung khi lên giai đoạn
- Số growth bay lên khi hứng trúng; flash progress bar khi gần đầy
- Âm thanh: sinh bằng Web Audio (kiểu jsfxr): hứng nước, nhận phân,
  lên giai đoạn, tai hoạ tới, mua đồ, thắng
- Font pixel cho UI, tiếng Việt hiển thị đúng

Xong mở game chơi lại, chụp screenshot các màn: gameplay, shop, kết quả, thắng.
```

*(Tuỳ chọn thay thế: nếu không muốn AI sinh art, dùng asset miễn phí — Kenney.nl `Tiny Town`/`Pixel Platformer`, hoặc tự vẽ bằng Aseprite/Piskel rồi đổi prompt thành "load spritesheet tôi đặt ở src/assets/".)*

### PROMPT 4 — Balancing + near-miss

```
Tinh chỉnh cân bằng CHỈ qua src/core/config.js theo mục 4 và 7 của plan:

1. Viết script mô phỏng (tests/simulate.js, chạy bằng node): giả lập người chơi
   với tỉ lệ hứng trúng 60%/75%/90%, luôn mua nâng cấp rẻ nhất có thể mỗi vòng,
   in ra bảng: vòng thứ mấy mua được Rào chắn, vòng thứ mấy mua được Chông,
   vòng thứ mấy lần đầu đạt Cổ thụ trước khi Voi tới.

2. Chỉnh config đạt mục tiêu: người chơi 75% trúng cần TỔNG ~20-30 vòng để
   thắng lần đầu; Rào chắn đạt được trong ~3-4 vòng đầu, Chông ~vòng 7-9;
   phần lớn thời lượng còn lại là cày cấp Nước/Phân đấu với Voi.

3. Near-miss: chỉnh ngưỡng giai đoạn sao cho trong mô phỏng, đa số vòng thua
   kết thúc khi progress bar tới giai đoạn kế đạt 70-95% (in phân bố % này
   ra từ script để kiểm chứng, chỉnh tới khi đạt).

4. Độ khó thao tác leo thang: tốc độ rơi của nước tăng nhẹ + cửa sổ tap hẹp
   dần theo số vòng đã chơi (đặt hệ số trong config) — chạy song song với
   buff để giữ thử thách, đặc biệt ở tầng Voi.

In bảng kết quả mô phỏng trước/sau khi chỉnh để so sánh.
```

### PROMPT 5 — Đóng gói + upload itch.io

```
Chuẩn bị bản phát hành itch.io:

1. Build: gom index.html + src/ + assets thành thư mục dist/ tự chứa
   (đường dẫn tương đối, không phụ thuộc server — itch.io serve tĩnh),
   nén thành game.zip. index.html phải nằm ở GỐC file zip.
2. Mobile web: canvas co giãn vừa màn hình dọc điện thoại, xử lý touch
   (không delay 300ms, không zoom khi double-tap), thử ở viewport 375px.
3. Màn hình title có tên game + nút Play (itch.io cần user gesture
   trước khi phát âm thanh).
4. Viết sẵn nội dung trang itch.io vào file itch-page.md: mô tả ngắn (tagline
   1 câu), mô tả dài (cách chơi 3-4 dòng, có nhắc "mỗi vòng chỉ 30 giây"),
   hướng dẫn điều khiển, danh sách tag đề xuất
   (roguelite, pixel-art, incremental, short, singleplayer, casual, html5).
5. Kiểm tra cuối: chơi trọn 1 lượt từ localStorage trống tới lúc thắng Voi
   không lỗi console.
```

**Thao tác upload thủ công trên itch.io** (làm tay, ~15 phút):
1. Tạo project mới → *Kind of project: HTML* → upload `game.zip` → tick **"This file will be played in the browser"**.
2. Viewport: đặt đúng kích thước canvas (vd 360×540), tick *Mobile friendly* + *Fullscreen button*.
3. Cover image 630×500 (chụp cảnh Cổ thụ + Voi cho bắt mắt), 3-5 screenshot từ Bước 3, GIF gameplay ~10 giây nếu có.
4. Giá: *Free / No payments* (hoặc *Donate*). Dán nội dung từ `itch-page.md`.
5. Publish → tự chơi lại 1 vòng ngay trên trang itch.io bằng cả desktop lẫn điện thoại trước khi share.
6. Đăng devlog đầu tiên + share lên các kênh (itch.io community, r/incremental_games, r/WebGames) kèm GIF.

---

## 3. LỘ TRÌNH SAU KHI LÊN ITCH.IO

- Thu feedback từ itch.io comments → quay lại Bước 4 chỉnh config (đây là "playtest thực tế" mà plan mục 7 yêu cầu, nhưng miễn phí và nhanh hơn Google Play).
- Khi gameplay đã được xác nhận vui: quay về plan gốc làm bản **Unity/Android** cho Google Play (Phase 3 monetization: rewarded ads x2 vàng, IAP) — port logic từ `src/core/` sang `GrowthLoop.Core` C# gần như 1:1 vì đã tách sạch khỏi render.
- Phase 4 (roguelite card 1-trong-3, New Game+, reskin con vật) làm trên nền nào đang có người chơi nhiều hơn.
