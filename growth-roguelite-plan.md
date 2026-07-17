# PHÂN TÍCH & KẾ HOẠCH — Game Roguelite "Nuôi Lớn Trước Tai Hoạ"

## 0. Tóm tắt ý tưởng
Mỗi vòng chơi ~20-30 giây: người chơi nuôi lớn một đối tượng (cây/con vật) bằng thao tác nhanh, trong khi một tai hoạ đang đếm ngược ập tới. Tai hoạ luôn thắng — vòng nào cũng chết — nhưng mỗi lần chết đều đổi được EXP/Vàng để nâng cấp vĩnh viễn, giúp vòng sau nuôi lớn hơn/sống lâu hơn một chút. Chơi khoảng 20-30 vòng (~10-15 phút tổng) mới đủ mạnh để "qua" được — sống sót trọn vẹn qua tai hoạ.

Đây là công thức của Vampire Survivors/Loop Hero/Dead Cells thu nhỏ xuống phiên bản mobile, phiên chơi cực ngắn.

---

## 1. Xác nhận hướng đi & giả định

- **Theme mặc định: nuôi CÂY** (không phải con vật) — lý do: cây không cần animation di chuyển/AI hành vi, ít trạng thái hơn nhiều so với con vật, dễ làm hơn cho solo dev. Con vật có thể làm bản reskin sau nếu cây chạy tốt (đổi sprite + tên gọi thao tác, giữ nguyên toàn bộ logic).
- **Engine**: Unity + C# — đúng công cụ bạn đã quen (SparkCraft, AR Paint Game).
- **Nền tảng**: Android trước (nhất quán với các dự án khác của bạn).
- Nếu bạn muốn đổi sang con vật ngay từ đầu, toàn bộ kiến trúc dưới đây không đổi — chỉ đổi phần thao tác nuôi (mục 2.1) và art.

---

## 2. CORE LOOP CHI TIẾT

### 2.1 Giai đoạn Nuôi (0-25 giây, ví dụ) — ĐÃ CỤ THỂ HOÁ, tối giản đồ hoạ
Chỉ 2 loại item xuất hiện trong lúc chơi, đủ tạo thao tác liên tục mà không cần nhiều asset:
- **Nước rơi**: giọt nước rơi từ trên xuống theo chu kỳ, người chơi tap đúng lúc để "hứng" — mỗi lần hứng cho +Growth cố định (nhỏ). Đây là thao tác chính, tần suất cao.
- **Phân**: xuất hiện thưa hơn nước (hiếm hơn, có thể theo chu kỳ dài hơn hoặc random), tap để hứng — cho +Growth lớn hơn nhiều so với 1 giọt nước. Tạo nhịp "chờ phân" xen giữa các lần hứng nước liên tục.

→ Growth stage: Hạt → Mầm → Cây non → Cây trưởng thành → **Cây cổ thụ** (5 giai đoạn). Cổ thụ có ý nghĩa đặc biệt — xem mục 2.2, đây là mốc duy nhất sống sót được trước Voi.

**Asset cần vẽ cho giai đoạn này**: 5 sprite cây (theo giai đoạn) + 1 sprite giọt nước (rơi + hiệu ứng hứng) + 1 sprite phân/icon phân. Rất tối giản, đúng yêu cầu.

### 2.2 Tai hoạ — hệ thống 3 TẦNG leo thang: Gà → Lợn → Voi
> Cách hiểu của mình (xác nhận lại nếu bạn hình dung khác): **tai hoạ xuất hiện mỗi vòng luôn là tầng thấp nhất mà người chơi CHƯA vô hiệu hoá được**, không phải random. Cụ thể:

| Tầng | Tai hoạ | Cách vô hiệu hoá | Nếu chưa có |
|---|---|---|---|
| 1 | 🐔 Gà ăn | Mua **Rào chắn** (1 lần, vĩnh viễn) ở lobby | Cứ chưa mua Rào chắn thì mọi vòng đều gặp Gà |
| 2 | 🐖 Lợn ủi | Mua **Chông** (1 lần, vĩnh viễn) ở lobby | Đã có Rào chắn (Gà hết là mối đe doạ) nhưng chưa có Chông → mọi vòng gặp Lợn |
| 3 | 🐘 Voi giẫm | **KHÔNG có item chống được** — chỉ có cách duy nhất: cây phải lớn tới **Cổ thụ** TRƯỚC KHI Voi tới | Đã có cả Rào chắn + Chông → mọi vòng gặp Voi, đây là "boss cuối" thật sự |

- Cách này tạo đúng 3 "cột mốc rõ ràng" cho toàn bộ hành trình 20-30 vòng: **Mốc 1** (đủ vàng mua Rào chắn) → **Mốc 2** (đủ vàng mua Chông) → **Mốc cuối** (đủ mạnh — nhờ nâng cấp Nước/Phân — để lớn tới Cổ thụ trước khi Voi tới). Đây chính là cái "đích hướng tới" (yêu cầu ban đầu của bạn) — không mơ hồ, người chơi luôn biết rõ mình đang ở mốc nào.
- Đồng hồ đếm ngược tai hoạ **luôn hiển thị công khai**, kèm hình con vật tương ứng xuất hiện từ xa dần tới gần (báo trước rõ ràng, giữ nguyên tắc "chết do mình" — biết trước, không bất ngờ).

**Asset cần vẽ thêm**: 3 sprite con vật (gà/lợn/voi, mỗi con chỉ cần 1-2 frame: đi tới + tấn công) + 1 sprite Rào chắn + 1 sprite Chông. Tổng cộng cả mục 2.1 và 2.2: khoảng 12-14 sprite đơn giản cho toàn bộ game — rất nhẹ cho solo dev.

### 2.3 Tử vong → Quy đổi thưởng
- EXP/Vàng = hàm số theo **giai đoạn lớn nhất đạt được** trong vòng đó (không phải điểm số trừu tượng) — người chơi luôn hiểu rõ "mình được thưởng vì cây đã lớn tới đâu".
- Hiển thị ngay: "Lần này: Cây non (giai đoạn 3/5) — lần trước: Mầm (giai đoạn 2/5)" → so sánh trực tiếp, tạo cảm giác tiến bộ tức thì.

### 2.4 Setup / Nâng cấp (giữa các vòng)
- Màn hình shop đơn giản, dùng Vàng vừa nhận mua nâng cấp **vĩnh viễn** (giữ qua mọi vòng sau, không mất khi chết) — xem chi tiết mục 3.
- Cân nhắc thêm cơ chế roguelite: mỗi vòng cho chọn **1 trong 3 thẻ nâng cấp ngẫu nhiên** (giống Vampire Survivors/Slay the Spire) thay vì shop cố định — tạo cảm giác "run này khác run kia", tăng replay value. Có thể để dành Phase 2 nếu muốn MVP đơn giản trước (shop cố định dễ cân bằng hơn khi mới launch).

### 2.5 Vòng lặp tổng thể
Lặp lại 2.1 → 2.4 khoảng **20-30 lần** → khi đủ mạnh, cây sống sót **trọn vẹn** qua tai hoạ = "chinh phục" xong 1 lượt chơi hoàn chỉnh. Sau đó có thể mở "Vòng lặp mới" (New Game+) với tai hoạ mạnh hơn, làm lại từ đầu nhưng giữ một phần thành tựu (ví dụ mở khoá loại cây mới) — đây là lớp roguelite thực sự, để dành Phase 2.

---

## 3. HỆ THỐNG META-PROGRESSION (nâng cấp vĩnh viễn) — ĐÃ CỤ THỂ HOÁ

Chia 2 nhóm rõ ràng, đúng như bạn mô tả:

**Nhóm A — Phòng thủ (mua 1 lần, vĩnh viễn, nhị phân có/không):**

| Item | Chống lại | Ghi chú |
|---|---|---|
| Rào chắn | 🐔 Gà | Vô hiệu hoá hoàn toàn tầng 1 sau khi mua |
| Chông | 🐖 Lợn | Vô hiệu hoá hoàn toàn tầng 2 sau khi mua |
| *(không có item)* | 🐘 Voi | Cố tình để trống — chỉ vượt qua được bằng cách lớn tới Cổ thụ (mục 2.2), đây là "boss cuối" không thể mua tắt |

**Nhóm B — Buff tăng trưởng (nhiều cấp, mua xong cấp thấp không mất, chỉ nâng lên cấp cao hơn):**

| Item | Hiệu ứng | Ví dụ tiến trình |
|---|---|---|
| Nước (cấp 1, 2, 3...) | Mỗi cấp: giọt nước to hơn/growth mỗi lần hứng nhiều hơn cấp trước | Nước I: +2 growth/giọt → Nước II: +3 → Nước III: +4... |
| Phân (cấp 1, 2, 3...) | Mỗi cấp: phân mới cho cây lớn hơn phân cũ | Phân I: +15 growth/lần → Phân II: +22 → Phân III: +30... |

- **Nguyên tắc quan trọng**: mỗi cấp Nước/Phân phải **nhìn thấy tác dụng ngay ở vòng kế tiếp** — không để người chơi mua nhiều cấp mới thấy khác biệt.
- Giá tăng dần theo cấp (ví dụ x1.5-x2 mỗi cấp) để tự nhiên tạo đường cong khó dần mà không cần chỉnh tay từng vòng — càng lên cấp cao, càng cần nhiều vòng cày Vàng hơn mới đủ mua, đúng nhịp "20-30 vòng mới đủ mạnh để lớn tới Cổ thụ trước khi Voi tới".
- Rào chắn/Chông nên định giá sao cho đạt được **sớm hơn nhiều** so với việc max cấp Nước/Phân — vì 2 item phòng thủ chỉ cần mua 1 lần là xong hẳn tầng đó, trong khi phần "cày" thật sự của game nằm ở việc nâng Nước/Phân đủ cao để thắng Voi.

---

## 4. THIẾT KẾ "CẬN KỀ THÀNH CÔNG" (near-miss) — yếu tố giữ chân quan trọng nhất

- Vòng nào cũng nên kết thúc với cảm giác **"chỉ thiếu chút nữa"**: ví dụ tai hoạ ập tới đúng lúc cây chuẩn bị lên giai đoạn tiếp theo (progress bar giai đoạn đang ở 90%) — điều này về mặt kỹ thuật là **cố tình canh vòng lặp cân bằng sao cho đa số lần chết rơi vào khoảng 70-95% tiến trình tới mốc tiếp theo**, không phải ngẫu nhiên hoàn toàn.
- Tránh để người chơi cảm thấy "chỉ ngồi mua đồ rồi để máy tự chạy" — nếu không cần thao tác gì trong lúc nuôi thì mất hết cảm giác chinh phục bằng kỹ năng, chỉ còn lại idle-clicker (khác thể loại). Thao tác hứng nước/phân ở mục 2.1 phải **luôn đòi hỏi phản xạ thật** (giọt rơi nhanh dần theo vòng, cửa sổ tap hẹp lại) song song với việc cây mạnh hơn nhờ nâng cấp Nước/Phân — hai lớp tiến bộ (kỹ năng người chơi + cấp buff) phải cùng tăng để giữ cảm giác thử thách vừa đủ, đặc biệt quan trọng ở tầng Voi (không có item cứu, chỉ còn dựa vào cả hai lớp này).

---

## 5. KIẾN TRÚC KỸ THUẬT

Theo đúng pattern bạn hay dùng (tách logic khỏi engine — như `ARPaint.Core`, `SparkCraft.Core`):

- **`GrowthLoop.Core`** (.NET Standard, C# thuần, không phụ thuộc Unity):
  - Toàn bộ công thức: growth calculation, disaster timer, upgrade effect application, currency reward formula.
  - Test được bằng xUnit mà không cần mở Unity Editor — quan trọng để tinh chỉnh cân bằng (balancing) nhanh, vì đây là phần sẽ phải chỉnh đi chỉnh lại nhiều lần nhất trong cả dự án.
- **Lớp Unity**: chỉ lo render (sprite cây theo giai đoạn), input (tap/kéo thả), âm thanh/hiệu ứng, gọi vào `GrowthLoop.Core` để lấy kết quả tính toán.

### Điểm quan trọng nhất về chi phí: **KHÔNG CẦN BACKEND/SERVER cho MVP**
Khác hẳn dự án AR Paint Game — đây là game **single-player hoàn toàn**, tiến trình chỉ cần lưu **cục bộ trên máy** (không multiplayer, không cần đồng bộ vị trí ai với ai). Dùng:
- Lưu file JSON cục bộ (hoặc `PlayerPrefs` nếu dữ liệu đơn giản) cho: Vàng hiện có, danh sách upgrade đã mua, số vòng đã chơi, kỷ lục giai đoạn cao nhất.
- **Không cần MongoDB, không cần ASP.NET Core, không cần Docker** ở giai đoạn MVP — tiết kiệm toàn bộ effort dựng backend so với dự án AR.
- Nếu sau này muốn thêm **bảng xếp hạng** (ai chinh phục nhanh nhất) — dùng luôn **Google Play Games Services leaderboard** (miễn phí, tích hợp sẵn cho Android, không cần tự viết backend) thay vì tự dựng server riêng.

---

## 6. DATA MODEL (local, lưu JSON)

```csharp
// GrowthLoop.Core/Models/PlayerProgress.cs — lưu cục bộ trên máy
public class PlayerProgress
{
    public int Gold { get; set; }
    public int TotalRunsPlayed { get; set; }
    public int BestGrowthStageReached { get; set; }       // 0-4, kỷ lục cao nhất từng đạt
    public bool HasFence { get; set; }                    // đã mua Rào chắn (chống Gà) chưa
    public bool HasSpikes { get; set; }                   // đã mua Chông (chống Lợn) chưa
    public int WaterLevel { get; set; } = 1;              // cấp Nước hiện tại (1, 2, 3...)
    public int FertilizerLevel { get; set; } = 1;         // cấp Phân hiện tại (1, 2, 3...)
    public bool HasCompletedFirstFullSurvival { get; set; } // đã sống sót qua Voi lần đầu chưa ("chinh phục")
}

// GrowthLoop.Core/Models/RunResult.cs — kết quả 1 vòng, không lưu lâu dài, chỉ dùng tính thưởng
public class RunResult
{
    public string DisasterFaced { get; set; }     // "Chicken" | "Pig" | "Elephant" — xác định từ HasFence/HasSpikes
    public int GrowthStageReached { get; set; }   // 0-4
    public float SurvivalTimeSeconds { get; set; }
    public bool SurvivedDisaster { get; set; }    // true CHỈ khi GrowthStageReached == 4 (Cổ thụ) lúc gặp Voi
    public int GoldEarned { get; set; }
    public int ExpEarned { get; set; }
}
```

**Logic xác định tai hoạ mỗi vòng** (đơn giản, đặt trong `GrowthLoop.Core`):
```csharp
public static string GetDisasterForRun(PlayerProgress progress)
{
    if (!progress.HasFence) return "Chicken";
    if (!progress.HasSpikes) return "Pig";
    return "Elephant"; // chỉ thắng nếu GrowthStageReached đạt Cổ thụ (4) trước khi hết giờ
}
```

---

## 7. CÂN BẰNG ĐỘ KHÓ (balancing) — cần playtest kỹ, không hard-code số liệu cuối cùng

- Công thức gợi ý khởi điểm: tai hoạ đến ở giây cố định T (vd 25s); mỗi lần hứng Nước/Phân cho +Growth theo cấp hiện tại; số Growth cần để lên 1 giai đoạn tăng dần theo giai đoạn — tạo đường cong tự nhiên khó dần trong CÙNG 1 vòng.
- Giá Rào chắn và Chông nên rẻ tương đối (đạt được trong khoảng vài vòng đầu) để người chơi nhanh chóng "khoá" xong 2 tầng đầu, dồn phần lớn 20-30 vòng còn lại vào việc cày cấp Nước/Phân để đủ sức thắng Voi — đây mới là phần "core loop" thật sự người chơi lặp lại nhiều lần.
- Cần tinh chỉnh sao cho khoảng **15-20 vòng nâng cấp Nước/Phân liên tục sau khi đã có Rào chắn + Chông** là vừa đủ để lần đầu lớn tới Cổ thụ trước khi Voi tới — con số này cần playtest thực tế, nên thiết kế `GrowthLoop.Core` dễ chỉnh tham số (dùng config/scriptable object, không hardcode số trong code).

---

## 8. MONETIZATION
- **Rewarded ads**: sau mỗi vòng chết, cho tuỳ chọn "Xem quảng cáo x2 Vàng vừa nhận" — cực kỳ tự nhiên với thể loại này vì người chơi luôn muốn nâng cấp nhanh hơn.
- **IAP**: gói khởi đầu (mở khoá bớt vài cấp upgrade đầu, cho người ngại grind), bỏ quảng cáo.

---

## 9. ROADMAP & ƯỚC TÍNH THỜI GIAN (solo dev)

| Giai đoạn | Nội dung | Ước tính |
|---|---|---|
| Phase 0 — Core loop trắng (prototype) | 1 giai đoạn cây, 1 loại thao tác (tưới), tai hoạ cố định, chưa có upgrade — chỉ để test "có vui không" | 3-5 ngày |
| Phase 1 — MVP đầy đủ | 5 giai đoạn cây, 2-3 loại thao tác, hệ thống upgrade shop, lưu tiến trình local | 2-3 tuần |
| Phase 2 — Polish & Balancing | Playtest chỉnh số liệu, thêm hiệu ứng/âm thanh, near-miss tuning (mục 4) | 1-2 tuần |
| Phase 3 — Monetization + Launch | Tích hợp rewarded ads, IAP, Google Play Console | 3-5 ngày |
| Phase 4 (tuỳ chọn) | Roguelite card choice, New Game+, leaderboard, reskin con vật | Mở rộng sau khi có số liệu người chơi thật |

**Tổng ước tính tới bản launch đầu tiên: khoảng 4-6 tuần làm việc solo**, phần lớn thời gian nằm ở Phase 2 (balancing) — đây luôn là phần khó ước tính chính xác nhất trong thể loại này vì phụ thuộc playtest thực tế.

---

## 10. RỦI RO CẦN TEST KỸ TRƯỚC KHI ĐẦU TƯ NHIỀU

- **Rủi ro lớn nhất**: nếu đường cong "near-miss" (mục 4) không được, người chơi sẽ thấy "chết vô nghĩa" thay vì "suýt nữa thì được" — nên test Phase 0 (prototype trắng) với vài người dùng thật càng sớm càng tốt, trước khi đầu tư vẽ art/polish.
- Rủi ro thao tác nuôi (tưới/diệt sâu) trở nên nhàm chán nếu lặp y hệt suốt 20-30 vòng — cân nhắc thêm biến thể nhỏ (tuần tự mở khoá thao tác thứ 2, thứ 3 dần theo tiến trình thay vì có sẵn hết từ vòng 1) để giữ cảm giác mới mẻ.
