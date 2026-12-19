# Game Concept Document: Tiệm Cắm Hoa Làng Quê

> **Tên dự kiến (Working Titles):** *Vườn Hoa Cuối Ngõ* / *Tiệm Hoa Sớm Mai* / *Petal & Porch*  
> **Thể loại:** **100% Pure 3D** Cozy Shopkeeper · Gardening · 3D Creative Flower Arranging (AAA Multi-Layered Stylized Visuals)  
> **Nền tảng & Công nghệ:** **Web Browser 3D sử dụng Three.js** (Phát triển song song bằng **Đa Agent / Swarm**)  
> **Tài liệu liên kết:** [Danh mục 80 loài hoa](cac-loai-hoa-pho-bien-toan-cau.md) · [Art Direction 3D AAA](game-art-direction.md) · [Kiến trúc 3D AAA Three.js](threejs-web-architecture.md) · [Kế hoạch Đa Agent / Swarm](multi-agent-swarm-plan.md)

---

## 1. Tổng Quan Ý Tưởng (High Concept)

Người chơi vào vai chủ nhân của một **tiệm hoa nhỏ nằm giữa vùng quê yên bình**. Phía trước là **cửa tiệm gỗ ấm cúng** tiếp đón dân làng, phía sau cánh cửa hậu là **khu vườn hoa xanh mát** do chính tay bạn chăm sóc.

Mỗi ngày, bạn mở cửa đón nắng sớm, bước ra vườn sau cắt những cành hoa tươi nhất, quay vào quầy lắng nghe câu chuyện của khách hàng để cắm nên những bó hoa, bình hoa mang đúng cảm xúc họ cần — hoặc đơn giản là **tự do cắm hoa theo ý thích** để trưng bày lên kệ gỗ, trang trí tiệm và lưu vào cuốn sổ tác phẩm của riêng mình.

### 3 Trụ Cột Trải Nghiệm (Core Pillars)
1. **Từ Vườn Ra Quầy (Garden-to-Vase):** Sự kết nối trực tiếp, hữu hình giữa việc trồng trọt ở vườn sau và sáng tạo ở cửa tiệm phía trước. Không chỉ bấm nút nhập hàng từ menu — bạn thực sự bước ra sau nhà, nghe tiếng chim hót và tự tay cắt từng cành hoa.
2. **Sáng Tạo Không Áp Lực (Stress-Free Creativity):** Song song với chế độ nhận đơn hàng có định hướng, người chơi luôn có không gian **cắm hoa tự do (Freeform)** không bị giới hạn thời gian hay điểm số khắt khe.
3. **Nhịp Sống Làng Quê Chữa Lành (Countryside Cozy Vibe):** Tốc độ chậm rãi, âm thanh ASMR dễ chịu (tiếng kéo cắt cành, tiếng giấy gói sột soạt, chuông gió cửa tiệm), cùng những câu chuyện đời thường ấm áp của dân làng qua 4 mùa.

---

## 2. Nghiên Cứu Thị Trường & Game Tham Khảo

Dòng game *Cozy Shopkeeper + Crafting* đang tăng trưởng rất mạnh trên Steam và Mobile nhờ nhu cầu giải trí nhẹ nhàng, giảm căng thẳng.

| Game tham khảo | Điểm mạnh đáng học hỏi | Hạn chế / Khoảng trống để ta khác biệt |
| :--- | :--- | :--- |
| **Puni the Florist** | Cắm hoa dạng kéo-thả sáng tạo, đồ họa vẽ tay ấm áp, khách hàng có câu chuyện riêng. | Không tập trung vào việc trực tiếp ra vườn sau trồng và cắt hoa. |
| **BloomTale** | Vòng lặp trồng – thu hoạch – cắm hoa – mở rộng tiệm rất rõ ràng. | Thiên về quản lý hiệu suất, ít cảm giác "chill" và cắm tự do nghệ thuật. |
| **Flowers and Favours** | Mô phỏng làm chủ tiệm hoa thị trấn nhỏ, đơn hàng theo gợi ý khách. | Trải nghiệm không gian vườn – tiệm chưa thật sự gắn kết cảm xúc. |
| **Sticky Business** | Tự do thiết kế sản phẩm, đóng gói siêu thỏa mãn (tactile), đọc tin nhắn khách hàng cực ấm lòng. | Là game làm sticker; nếu áp dụng cảm giác "tự thiết kế + gói hàng + câu chuyện khách" sang hoa tươi sẽ cực kỳ cuốn. |
| **Strange Horticulture** | Giải mã yêu cầu khách dựa trên **sổ tay thực vật** và đặc tính/ý nghĩa từng loài cây. | Tông màu u tối/huyền bí; bản làng quê tươi sáng sẽ dễ tiếp cận đại chúng hơn. |

### Điểm Khác Biệt Cốt Lõi (USP) Của Game
- **Kiến trúc không gian 2 mặt liền mạch:** Chỉ cần đi qua cánh cửa sau quầy là từ không gian gỗ ấm áp trong tiệm bước ngay ra khu vườn đầy nắng và gió.
- **Cắm hoa theo 5 lớp thực tế (nhưng cực kỳ dễ chơi):** Áp dụng quy tắc thật của florist (*Lá nền – Tạo dáng – Tạo khối – Hoa chính – Hoa đệm*) kết hợp với **Ngôn ngữ hoa (Floriography)** giúp người chơi vừa chơi vừa cảm thấy mình thực sự biết cắm hoa đẹp.
- **Kệ trưng bày tác phẩm tự cắm:** Bó hoa/bình hoa bạn tự cắm theo ngẫu hứng không bị bỏ phí — bạn có thể bày lên kệ bán cho khách vãng lai, trang trí tiệm, hoặc tặng dân làng để tăng độ thân thiết.

---

## 3. Kiến Trúc Không Gian (World & Layout Design)

Toàn bộ game diễn ra trong một không gian nhỏ gọn, thân thuộc gồm **2 khu vực thông nhau**:

```mermaid
flowchart TB
    subgraph STREET["Đường Làng (Mặt Tiền)"]
        S1["Khách dân làng đi ngang qua & ghé tiệm"]
    end

    subgraph SHOP["Khu Vực 1: Cửa Tiệm Phía Trước"]
        A["Cửa chính & Chuông gió"]
        B["Quầy tiếp khách & Nhận đơn"]
        C["Bàn cắm hoa (Workbench)"]
        D["Kệ trưng bày hoa tự cắm"]
        E["Sổ tay loài hoa & Album ảnh"]
    end

    subgraph GARDEN["Khu Vực 2: Khu Vườn Hoa Sau Tiệm"]
        F["Cửa hậu thông ra vườn"]
        G["Các khóm & luống cây hoa<br/>(Nhổ hoa / Cắt cành trực tiếp)"]
        H["Giếng nước làng quê<br/>(Lấy nước tưới tái tạo hoa)"]
        I["Góc để Phân bón & Bình tưới<br/>(Bón thúc hoa nở lại nhanh)"]
    end

    S1 <--> A
    A --- B
    B --- C
    B --- D
    C --- E
    C <--> F
    F --- G
    G --- H
    G --- I
    H --- I
```

### Chi tiết từng khu vực
1. **Cửa Tiệm Phía Trước (Front Shop):**
   - **Quầy tiếp khách:** Nơi dân làng bước vào trò chuyện, đặt đơn hàng, hoặc khen ngợi không gian tiệm.
   - **Bàn cắm hoa (Workbench):** Góc nhìn cận cảnh (zoom-in) khi bắt đầu cắm hoa. Có xô đựng hoa vừa cắt từ vườn, kéo cắt tỉa, các loại bình (gốm mộc, thủy tinh, giỏ mây), giấy gói, ruy băng, thiệp viết tay.
   - **Kệ trưng bày (Display Shelf):** Chứa các bó hoa/bình hoa do người chơi **tự cắm theo ý thích**. Khách bước vào có thể bất ngờ mua luôn nếu đúng gu của họ.
   - **Sổ tay thực vật (Flower Almanac):** Ghi chép các loài hoa đã khám phá, màu sắc, ý nghĩa và các công thức phối đẹp.
2. **Khu Vườn Sau Tiệm (Backyard Flower Garden) – Tinh gọn & Đúng chất thơ:**
   - Không làm rườm rà kiểu nông trại phức tạp; không gian phía sau thuần khiết chỉ là **một khu vườn trồng các khóm/cây hoa** rực rỡ nắng gió cùng **một chiếc giếng đá làng quê**.
   - **Các khóm & luống cây hoa:** Gốc cây hoa sống lâu năm trong vườn; người chơi ra vườn để **nhổ hoa, cắt cành** trực tiếp bỏ vào giỏ mang vào tiệm.
   - **Giếng nước & Góc phân bón bên hiên:** Sau khi cắt cành, người chơi ra **giếng múc nước tưới** và dùng **phân bón** để cây nhanh chóng **tái tạo, đơm nụ và nở lại đợt hoa mới**.

---

## 4. Vòng Lặp Gameplay Cốt Lõi (Core Gameplay Loop)

```mermaid
flowchart LR
    M["1. Mở Tiệm Đón Nắng<br/>Khách vào đặt đơn<br/>hoặc mình muốn tự cắm hoa"] --> H["2. Ra Vườn Sau<br/>Nhổ hoa & cắt cành trực tiếp<br/>từ các khóm cây đang nở"]
    H --> R["3. Tái Tạo Hoa<br/>Múc nước từ Giếng & Bón phân<br/>để khóm cây mọc lại đợt hoa mới"]
    R --> C["4. Vào Tiệm Cắm & Gói Hoa<br/>Cắm theo đơn khách<br/>HOẶC tự cắm theo ý thích"]
    C --> S["5. Giao Hoa / Trưng Kệ<br/>Nhận tiền, mua thêm phân bón<br/>& mở khóa giống cây hoa mới"]
    S --> M
```

### A. Cơ Chế Vườn Sau: Nhổ Hoa – Cắt Cành – Tái Tạo Bằng Nước Giếng & Phân Bón
- **Tập trung vào niềm vui lấy hoa, bỏ qua cày cuốc rườm rà:** Người chơi không phải cuốc đất, mua hạt gieo lại từ đầu mỗi lần thu hoạch. Mỗi loài hoa đã mở khóa sẽ là một **khóm/bụi cây hoa cố định** trong vườn.
- **Nhổ hoa & Cắt cành trực quan:** Khi khóm cây đang nở hoa, người chơi bước lại gần bấm nhổ hoa / dùng kéo cắt cành cho vào **giỏ mây** mang vào tiệm. Khóm cây sau khi lấy hết bông sẽ chuyển sang trạng thái *Đang dưỡng nụ* (còn lá xanh).
- **Cơ chế Tái tạo hoa (Nước Giếng + Phân Bón):**
  - **Nước Giếng (Miễn phí):** Ra **giếng nước** giữa/góc vườn kéo gàu múc nước đầy bình tưới rồi tưới cho khóm cây → kích hoạt quá trình cây tự tái tạo và nở lại hoa sau một khoảng thời gian ngắn (hoặc sang buổi/ngày mới).
  - **Phân Bón (Mua bằng tiền bán hoa / Phần thưởng từ khách):** Rải thêm phân bón kết hợp tưới nước giếng giúp **tái tạo hoa nhanh tức thì (hoặc rút ngắn mạnh thời gian chờ)** và cho ra nhiều cành hoa tươi rộ hơn — cực kỳ hữu ích khi tiệm đông đơn hoặc khi người chơi đang hứng thú muốn lấy nhiều hoa để cắm tự do!

### B. Cơ Chế Cắm Hoa Trên Bàn Xoay 3D Three.js (Pure 3D Floral Workbench)
Đây là **trái tim của game**, vận hành hoàn toàn trong không gian **3D thuần khiết** với chiều sâu vật liệu, ánh sáng xuyên cánh hoa và xóa phông điện ảnh chuẩn AAA, nhưng thao tác điều khiển cực kỳ trực quan:
1. **Chọn dáng cắm:** Bó hoa gói giấy (*Hand-tied Bouquet*), Cắm bình gốm (*Vase Arrangement*), hoặc Giỏ hoa đồng quê (*Rustic Basket*) đặt trên bàn gỗ có thể **xoay nhẹ góc nhìn 3D quanh bình**.
2. **Kéo & Cắm tự nhiên theo cơ chế Neo Cổ Bình (Anchor-Cone Placement):**
   - Kéo từng cành hoa/lá từ xô nước thả vào vùng vòm trên miệng bình (`THREE.Raycaster`).
   - Hệ thống **tự động hướng gốc cành đi qua tâm cổ bình/điểm buộc bó**, giúp người chơi không cần vật lộn với trục tọa độ 3D phức tạp mà vẫn cắm được bố cục có chiều sâu không gian thật (trước – sau – cao – thấp – xòe tán).
   - Tinh chỉnh mượt bằng con lăn chuột / thanh trượt: **cắt ngắn/giữ dài thân cành**, **xoay hướng mặt bông hoa**, kèm lực đàn hồi nhẹ giúp các bông hoa nép vào nhau tự nhiên không bị đâm xuyên khối.
3. **Hoàn thiện & Đóng gói:**
   - Chọn giấy gói (giấy dó, giấy kraft mộc, giấy lụa pastel, vải đũi), buộc dây cói/ruy băng nơ, kẹp thêm tấm thiệp nhỏ và đóng **dấu triện của tiệm**.
   - Xịt sương nước nhẹ (*phụt phụt*) kích hoạt hạt sương 3D lấp lánh tăng độ tươi.
   - Bình hoa hoàn chỉnh là một `THREE.Group` nhẹ, có thể **đặt thẳng lên Kệ Trưng Bày 3D trong tiệm** hoặc chụp ảnh xóa phông lưu vào Sổ Tác Phẩm.

### C. Hai Chế Độ Chơi Song Song (Order Mode & Freeform Mode)

| Chế độ | Cách hoạt động | Mục đích & Phần thưởng |
| :--- | :--- | :--- |
| **1. Nhận Đơn Hàng (Order Mode)** | Khách bước vào đưa yêu cầu từ dễ đến sâu:<br>• *Đơn cụ thể:* "Cho bác 3 bông Hướng Dương và ít Lá Bạc."<br>• *Đơn theo chủ đề/màu:* "Một bình hoa tông xanh trắng mát mắt."<br>• *Đơn theo cảm xúc/ngôn ngữ hoa:* "Cháu gái tôi sắp thi đại học, muốn tặng hoa mang ý nghĩa may mắn và vững tin." | Tiền vàng, tăng độ thân thiết với dân làng, mở khóa hạt giống hiếm và câu chuyện tiếp theo của NPC. |
| **2. Tự Cắm Theo Ý Thích (Freeform / Studio Mode)** | Bất cứ lúc nào (trong giờ mở cửa hoặc sau giờ đóng tiệm), người chơi có thể lấy hoa từ vườn cắm hoàn toàn tự do không theo đơn nào. | • Đặt lên **Kệ Trưng Bày** để khách vãng lai tự mua.<br>• Đặt trang trí góc tiệm.<br>• Chụp ảnh lưu vào **Sổ Tác Phẩm (Lookbook)** và xuất ảnh chia sẻ. |

### D. Hệ Thống Đánh Giá Mềm (Soft Scoring)
Thay vì chấm điểm gắt gao kiểu "Thất bại / Sai công thức", game đánh giá bằng **phản hồi cảm xúc & 4 tiêu chí nhẹ**:
- **Đúng ý khách** (Loài hoa / màu sắc / ý nghĩa).
- **Hài hòa bố cục** (Có đủ lớp hoa chính + lá/hoa đệm thay vì chỉ 1 cành trơ trọi).
- **Độ tươi của hoa** (Vừa cắt từ vườn sau hay hoa để lâu).
- **Thẩm mỹ đóng gói** (Giấy gói/bình phù hợp phong cách).
*Mọi bó hoa đều có thể giao được — làm tốt thì khách tặng thêm tiền boa, quà quê (mứt dâu, trà thảo mộc, hạt giống lạ) và những lời khen dễ thương.*

---

## 5. Tiến Trình Nội Dung & Lộ Trình 80 Loài Hoa

Ta có thể chia danh mục từ [cac-loai-hoa-pho-bien-toan-cau.md](cac-loai-hoa-pho-bien-toan-cau.md) thành **4 giai đoạn mở khóa** để người chơi không bị ngợp lúc mới vào game:

- **Giai đoạn 1 – Khởi đầu mộc mạc (12–15 loài):** Các khóm hoa đồng nội & phổ thông có sẵn hoặc mở sớm (*Hồng, Cúc Họa Mi, Hướng Dương, Baby, Cẩm Chướng, Đồng Tiền, Salem, Lá Bạc Eucalyptus, Dương Xỉ*).
- **Giai đoạn 2 – Vườn hoa rực rỡ (20–25 loài tiếp theo):** Mở rộng thêm khóm hoa tạo dáng & sắc màu mới (*Tulip, Cát Tường, Cẩm Tú Cầu, Phi Yến, Mõm Sói, Thanh Liễu, Tuyết Mai, Lay Ơn, Oải Hương, Cúc Thạch Thảo, Ruscus*).
- **Giai đoạn 3 – Mùa cưới & Lễ hội làng (20 loài cao cấp):** Mở khóa các gốc hoa quý đòi hỏi chăm tưới nước giếng & phân bón tốt hơn (*Mẫu Đơn, Mao Lương, Phong Quỳ, Hồng Vườn David Austin, Thược Dược, Rum, Đậu Thơm, Tử Đinh Hương, Linh Lan, Lá Oliu*).
- **Giai đoạn 4 – Bộ sưu tập hoa hiếm & ngoại lai (15–20 loài đặc biệt):** Các gốc hoa độc đáo ở góc vườn sâu (*Lan Hồ Điệp, Địa Lan, Lan Vũ Nữ, Hồng Môn, Thiên Điểu, Hoa Đế Vương Protea, Đào Đông, Mộc Lan, Lá Monstera*).

### Hệ Thống Nâng Cấp & Mục Tiêu Dài Hạn
- **Nâng cấp Vườn Hoa & Dụng Cụ Tái Tạo:** Mở rộng diện tích vườn để trồng thêm khóm loài hoa mới, nâng cấp bình tưới lớn hơn (múc 1 gàu nước giếng tưới được nhiều khóm), mua các loại **phân bón hữu cơ / phân bón thảo mộc cao cấp** giúp tái tạo hoa tức thì.
- **Trang trí Cửa Tiệm:** Đổi màu gỗ, rèm cửa vải đũi, treo đèn dây vàng, mua thêm kệ trưng bày, nhận nuôi 1 chú mèo mướp hoặc chó cỏ hay nằm sưởi nắng bên thành giếng.
- **Sự kiện Làng Quê theo mùa:** Lễ hội Hoa Xuân, Đám cưới cô giáo làng, Chợ phiên Mùa Thu, Đêm Giáng Sinh ấm áp — những ngày đặc biệt có các đơn hàng lớn (làm bó hoa cưới, cổng hoa nhỏ, bình hoa trung tâm).

---

## 6. Phong Cách Nghệ Thuật & Âm Thanh (Art & Audio Direction)

### Định Hướng Đồ Họa 3D Đa Lớp Chuẩn AAA Trên Three.js (Visual Style)
Dự án tuân thủ nguyên tắc **100% Pure 3D (cấm dùng 2D/2.5D sprite phẳng)** với chất lượng hình ảnh đa lớp tầm cỡ game AAA theo phong cách **"Thủy Mặc Điền Viên Tươi Sáng 3D"** (chi tiết tại [game-art-direction.md](game-art-direction.md)):
- **Thế giới 3D 5 tầng chiều sâu liền mạch:** Toàn bộ kiến trúc tiệm gỗ, bình gốm tráng men (`clearcoat`), giếng đá có mặt nước khúc xạ thật (`transmission`), nhân vật và rặng đồi xa đều là khối 3D thật, chiếu sáng bởi bầu trời HDR, bóng lá cây đung đưa (`Canopy Gobo`) và tia nắng thể tích (`Volumetric God Rays`).
- **Hoa 3D đa tầng cánh xuyên sáng:** Từng bông hoa trong 80 loài có cấu trúc cánh uốn cong 3 chiều nhiều lớp (Phyllotaxis), ánh nắng xuyên thấu qua cánh hoa (`Subsurface Scattering`), kết hợp chuỗi hậu kỳ điện ảnh (`GTAO` + viền bút lông 3D mực nâu + `Bokeh DOF` + hạt vân Giấy Dó vi mô).

### Thiết Kế Âm Thanh (Cozy ASMR Soundscape)
- **Trong tiệm:** Tiếng chuông gió *leng keng* khi khách đẩy cửa, tiếng giấy gói sột soạt, tiếng kéo bấm cành *tách*, tiếng nước rót vào bình thủy tinh.
- **Ngoài vườn:** Tiếng gió lùa qua lá, chim hót buổi sáng, tiếng bình tưới róc rách, tiếng dế kêu lúc hoàng hôn.
- **Nhạc nền:** Acoustic guitar, piano nhẹ, accordion hoặc sáo gỗ đồng quê — tự động dịu xuống khi người chơi đang tập trung cắm hoa.

---

## 7. Đề Xuất Phạm Vi MVP & Kỹ Thuật Phát Triển

Để sớm có bản chơi thử (Playable Prototype) kiểm chứng độ "cuốn" của gameplay, nên làm theo từng mốc nhỏ thay vì làm ngay 80 loài hoa:

### Tech Stack Chủ Lực & Tổ Chức Đội Ngũ Đa Agent (Swarm)
Chi tiết kiến trúc 7 lớp đồ họa xem tại [threejs-web-architecture.md](threejs-web-architecture.md) và quy trình chia việc đa agent tại [multi-agent-swarm-plan.md](multi-agent-swarm-plan.md):
- **Core Engine 100% Pure 3D:** **Three.js** + **TypeScript** + **Vite** với pipeline đồ họa 7 lớp chuẩn AAA (HDR IBL, Volumetric God Rays, GTAO, SSS xuyên sáng cánh hoa 3D, Clearcoat Ceramic, Refractive Well Water, Bokeh DOF, Calligraphic 3D Outline & SMAA).
- **Phát triển song song bằng Đa Agent (Multi-Agent / Swarm):** Khi bắt đầu code, dự án tách thành **7 phân hệ độc lập** (`coordinator`, `shader-lighting-agent`, `botanical-3d-agent`, `world-shop-agent`, `world-garden-agent`, `gameplay-workbench-agent`, `ui-audio-qa-agent`) làm việc đồng thời theo hợp đồng `src/contracts/types.ts` để đạt độ chi tiết AAA trong thời gian ngắn nhất.

### Phạm Vi MVP Trên Web (4–8 Tuần)
- [ ] **Scene Three.js liền mạch:** Cửa tiệm gỗ phía trước + Khu vườn phía sau trong cùng 1 `THREE.Scene`, camera lướt mượt giữa 3 góc (*Quầy Tiệm ↔ Vườn Sau ↔ Bàn Cắm Hoa*).
- [ ] **Vườn hoa & Giếng nước:** Một khu vườn mộc mạc có **1 chiếc giếng đá**, góc để **phân bón** và 10–12 khóm cây hoa/lá cơ bản (Hồng, Cúc, Hướng Dương, Tulip, Baby, Cát Tường, Cẩm Tú Cầu, Cẩm Chướng, Oải Hương, Salem + Lá Bạc, Dương Xỉ) — cắt hoa xong múc nước giếng tưới & bón phân để hoa tái tạo lại.
- [ ] **Bàn cắm hoa 3D (Anchor-Cone):** Kéo-thả cành hoa bằng `Raycaster` tự động neo qua cổ bình, xoay bàn cắm xem các góc, chỉnh độ dài cành, chọn 3 loại bình gốm & 3 loại giấy gói.
- [ ] **Chế độ chơi:** 10–15 đơn hàng mẫu + **Chế độ tự cắm** đặt thẳng bình hoa 3D lên kệ trưng bày trong tiệm & chụp ảnh đóng dấu triện tải về máy (PNG).
- [ ] **Vòng lặp ngày & Lưu tự động:** Đổi ánh sáng nắng Sáng – Chiều – Tối, lưu tiến trình vào `IndexedDB`.

### Những Cạm Bẫy Thiết Kế Cần Tránh (Anti-Patterns)
1. **Làm vườn quá mệt:** Nếu tưới 50 chậu cây mỗi sáng tốn 5 phút bấm chuột, người chơi sẽ chán trước khi kịp cắm hoa → *Giải pháp:* Tưới theo vùng (vòi sen), cho phép mở khóa tưới tự động sớm.
2. **Cắm hoa khó điều khiển:** Nếu xoay/chỉnh cành hoa bị rối tay hoặc khó nhìn đẹp → *Giải pháp:* Tự động neo gốc cành vào tâm bó/miệng bình, tự động tạo độ xòe nhẹ tự nhiên.
3. **Áp lực thời gian quá gắt:** Khách nổi giận bỏ về vì chờ lâu sẽ phá hỏng cảm giác *cozy* → *Giải pháp:* Không có thanh thời gian đếm ngược gây stress; khách sẵn sàng thong thả ngắm tiệm trong khi bạn ra vườn cắt hoa.
