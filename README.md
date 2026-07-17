# Lớn Trước Tai Hoạ (Grow Before It Comes)

Game roguelite pixel-art HTML5: mỗi vòng ~30 giây nuôi cây bằng phản xạ trước khi tai hoạ (Gà → Lợn → Voi) ập tới. Chết là có Vàng nâng cấp vĩnh viễn — khoảng 20-30 vòng để đủ mạnh chinh phục Voi.

Tính năng chính: 5 giai đoạn cây, thao tác hứng Nước/Phân, item **Thùng đựng** (bật 2s tự hứng nước, hồi 3s), và **The Gauntlet** — cuối mỗi vòng Gà→Lợn→Voi lần lượt chạy ra, con nào có đồ chống thì bị chặn, Voi chỉ thua khi cây đã thành Cổ thụ (thắng → pháo hoa).

- Game design: [growth-roguelite-plan.md](growth-roguelite-plan.md)
- Workflow + prompt đã dùng để build: [itchio-prompt-workflow.md](itchio-prompt-workflow.md)
- Nội dung trang itch.io: [itch-page.md](itch-page.md)

## Chạy dev

```bash
npm install
npx http-server -p 8123 -c-1   # rồi mở http://localhost:8123
```

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm test` | Test core logic (Vitest) |
| `npm run simulate` | Mô phỏng cân bằng (in bảng vòng thắng / near-miss) |
| `npm run build` | Đóng gói `dist/game.zip` cho itch.io |

## Cấu trúc

- `src/core/` — logic thuần (không đụng DOM): config cân bằng, vòng chơi, tai hoạ, tiến trình, thưởng. Test được không cần trình duyệt.
- `src/game/` — render canvas, pixel art (vẽ bằng code), âm thanh Web Audio, input.
- `tests/` — unit test + script mô phỏng cân bằng.

Mọi số liệu cân bằng nằm trong `src/core/config.js` — chỉnh balancing chỉ sửa file này rồi chạy `npm run simulate` kiểm chứng.

## Giao diện

- Desktop/màn ngang: khung logic 560×480, mobile/màn dọc: 320×480 — tự chọn lúc load, luôn phóng to hết cỡ màn hình.
- Render ở **độ phân giải thiết bị** (backing store = kích thước logic × displayScale × devicePixelRatio): chữ vẽ bằng `fillText` nên nét ở mọi màn hình lớn; sprite vẽ nearest-neighbor với scale nguyên nên giữ nét pixel, không nhoè.
- Ngôn ngữ: tiếng Anh.
- Tiến trình lưu `localStorage`, không cần server.
