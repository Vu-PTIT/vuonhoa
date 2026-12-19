# Art Direction & Visual Bible: Thủy Mặc Điền Viên Tươi Sáng

> **Dự án:** Game 3D Tiệm Cắm Hoa Làng Quê  
> **Định danh phong cách (Art Style):** *AAA Stylized 3D Sunlit Botanical Ink-Wash* (Đồ họa 3D Thuần Khiết Đa Lớp mang hồn Thủy Mặc & Khoáng Thạch Tươi Sáng)  
> **Nguồn cảm hứng gốc:** Phân tích & chuyển hóa sang không gian 3D AAA từ video tham chiếu `tiktok_tinhtam.tinh.tam_7719402326686993716.mp4`  
> **Nền tảng Render:** **Web Browser 100% Pure 3D với Three.js** (Multi-Layered Physical + Painterly Shaders, Volumetric Lighting, GTAO & Post-Processing)  
> **Tài liệu liên kết:** [Game Concept](game-idea-tiem-cam-hoa-lang-que.md) · [Kiến trúc 3D AAA Three.js](threejs-web-architecture.md) · [Kế hoạch Đa Agent / Swarm](multi-agent-swarm-plan.md) · [Danh mục 80 loài hoa](cac-loai-hoa-pho-bien-toan-cau.md)

---

## 1. Giải Phẫu "DNA Mỹ Thuật" Từ Video Tham Chiếu

Qua phân tích chi tiết từng khung hình của video gốc, vẻ đẹp cuốn hút và giàu tính nghệ thuật của video không nằm ở sự u tối, mà được tạo thành từ **5 lớp kỹ thuật hội họa Á Đông** rất đặc trưng:

| Thành phần thị giác | Đặc điểm trong video gốc | Giá trị giữ lại cho Game Tiệm Hoa |
| :--- | :--- | :--- |
| **1. Nét cọ bút lông (Calligraphic & Dry-Brush Line)** | Nét viền có độ nhấn nhá **thanh – đậm** linh hoạt như bút lông; xen lẫn các vệt **cọ khô xước nhẹ** (dry-brush) ở nếp vải, gỗ, đá (rõ nhất ở trang phục nhân vật giây `00:31–00:39`). | **Giữ 100% chất nét cọ sống động** để hoa lá, bình gốm và nhân vật mang hồn tranh vẽ tay, khác biệt hoàn toàn với nét vector cứng hoặc cartoon phổ thông. |
| **2. Chất liệu nền giấy & khoáng thạch (Paper & Mineral Grain)** | Bề mặt có độ nhám tự nhiên của **giấy xuyến chỉ / giấy dó / tường bích họa**, giúp mảng màu có chiều sâu vật lý, không bị "bóng nhựa" kỹ thuật số. | **Giữ 100% bề mặt vân giấy thủ công**, biến toàn bộ màn hình game thành một cuốn tranh thực vật sống. |
| **3. Tô màu Công Bút chuyển sắc (Layered Mineral Wash)** | Điển hình ở **bông sen đỏ (giây `00:06` và `00:34–00:40`)**: viền nét mảnh tinh tế, bên trong cánh hoa loang màu từ đỏ chu sa đậm ở gốc ra cam vàng ấm sáng ở đầu cánh. | **Áp dụng trực tiếp làm chuẩn vẽ 80 loài hoa**: mỗi cánh hoa đều có độ chuyển 2–3 sắc độ màu nước/màu khoáng trong trẻo. |
| **4. Điểm nhấn Nhũ Vàng & Hạt Sáng (Gold Leaf & Flecks)** | Các mảng nhũ kim và hạt sáng lơ lửng tạo cảm giác quý giá, có linh khí. | Chuyển hóa nhẹ nhàng thành **bụi nắng vàng, hạt phấn hoa, giọt sương lấp lánh** và nét nhũ kim viền thiệp/bình gốm quý. |
| **5. Chiều sâu không gian đa tầng (Multi-Layered Spatial Depth)** | Phân tách rõ tiền cảnh – trung cảnh – hậu cảnh có sương mù và hạt bay lơ lửng trong không trung. | Nâng cấp thành **không gian 3D thật 5 tầng chiều sâu chuẩn AAA** (khối 3D chi tiết cao, luồng nắng thể tích God Rays, bóng lá đung đưa, đồi núi 3D nhiều lớp mờ trong sương nắng). |

---

## 2. Chiến Lược Chuyển Đổi Sang Hướng "Tươi Sáng Làng Quê"

Video gốc mang bối cảnh thần thoại ban đêm nên dùng ánh sáng kịch tính (*Low-Key*, nhiều mảng đen mực tàu và khói xám). Để đưa ngôn ngữ hội họa này vào một **tiệm hoa làng quê chữa lành, trong trẻo và tràn ngập sức sống**, ta thực hiện **5 phép dịch chuyển thị giác**:

### Bảng Chuyển Đổi Trực Tiếp (Dark Mythic → Sunlit Countryside)

| Yếu tố | Trong Video Gốc (Kịch tính / Trầm) | Trong Game Tiệm Hoa (Tươi Sáng / Chữa Lành) |
| :--- | :--- | :--- |
| **1. Tỷ lệ Sáng – Tối (Value Key)** | **Low-Key:** 70% trung tính & tối – 30% điểm sáng gắt (lửa, vàng kim). | **High-Key Sunlit:** **75% sáng ấm & trong trẻo** – 25% bóng đổ dịu mát để tôn màu hoa rực rỡ. |
| **2. Màu Nền Chủ Đạo (Canvas Base)** | Xám tro, nâu đất sẫm, khói đen. | **Trắng kem giấy dó nắng sớm**, gỗ thông sáng, xanh lá non và bầu trời xanh ngọc trong vắt. |
| **3. Màu Nét Mực (Ink Color)** | Mực tàu đen đặc (`#111111`), nét vung mạnh, gai góc. | **Mực Nâu Trà / Gỗ Ấm (`#3D2E24`)** cho kiến trúc & nhân vật; **Mực Rêu / Nâu Hồng mảnh** cho cánh hoa (mềm mại, thân thiện). |
| **4. Màu Bóng Đổ (Shadow Tint)** | Bóng đen đặc và xám khói nặng. | **Tuyệt đối không dùng màu đen `#000` làm bóng.** Dùng bóng màu nước trong suốt: *Xanh lam chàm nhạt* (buổi sáng) hoặc *Cam mật ong* (hoàng hôn). |
| **5. Hiệu Ứng Hạt & Chuyển Động** | Đá vỡ, lửa cháy, vệt mực văng mạnh, rung màn hình. | **Nắng xuyên kẽ lá, cánh hoa bay theo gió nhẹ, giọt sương lấp lánh khi xịt nước, vệt màu nước loang êm** khi hoàn thành bó hoa. |

### Tham Chiếu Thẩm Mỹ Tương Đồng Khi Đẩy Sáng
Phong cách sau khi chuyển sáng sẽ nằm ở điểm giao thoa tuyệt đẹp giữa:
- **Tranh Công Bút Hoa Điểu & Thủy Mặc Màu Nước hiện đại** (nét bút lông tinh tế nhưng bảng màu pastel & khoáng thạch rực rỡ ánh nắng).
- **The Tale of the Princess Kaguya (Studio Ghibli):** Nét cọ than/mực mềm mại trên nền giấy trắng ngà ngập nắng đồng quê, cỏ cây và hoa nở sống động.
- **江南百景图 (Hundred Scenes of Jiangnan) & Dordogne:** Sự kết hợp giữa bố cục đời thường yên bình, vân giấy truyền thống và sắc màu tươi tắn ấm áp.

---

## 3. Bảng Màu Chuẩn Của Game (Master Color Palette)

Nguyên tắc phối màu cốt lõi: **"Nền Tĩnh Ấm (70%) – Hoa Tươi Trong (25%) – Điểm Nhấn Nhũ Nắng (5%)"**. Nền tiệm và vườn phải đủ dịu và sáng ấm để khi đặt bất kỳ loài hoa nào trong 80 loài lên bàn cắm, bông hoa cũng lập tức nổi bật như nhân vật chính.

### A. Nhóm Nền Giấy, Gỗ & Ánh Sáng (Base & Environment – 70%)
- **Giấy Dó Nắng Sớm (Warm Rice Paper):** `#FAF5E8` *(Màu nền sáng chủ đạo, UI, giấy gói sáng)*
- **Kem Vàng Mơ (Morning Sunbeam):** `#FFF1CC` *(Ánh nắng chiếu qua cửa sổ tiệm và hiên vườn)*
- **Gỗ Mộc Làng Quê (Honey Pine Wood):** `#C99E67` / `#A4774B` *(Bàn cắm hoa, kệ trưng bày, khung cửa)*
- **Xanh Ngọc Trời Quang (Clear Celadon Sky):** `#DDF0EC` / `#A8D5CE` *(Bầu trời vườn sau, men gốm nhạt)*
- **Bóng Đổ Trà Lam (Translucent Tea-Indigo Shadow):** `#5B7073` *(Dùng ở độ trong suốt 20–35% cho vùng râm mát dưới hiên)*

### B. Nhóm Nét Mực Bút Lông (Calligraphic Inks)
- **Mực Nâu Khói Gỗ (Warm Sepia Ink):** `#3A2B22` *(Nét viền chính cho nhân vật, đồ vật trong tiệm — ấm hơn đen tuyền)*
- **Mực Rêu Đậm (Deep Moss Ink):** `#2B4235` *(Nét viền cho thân cây, cành lá ngoài vườn)*
- **Mực Nâu Hồng Mảnh (Soft Terracotta Ink):** `#6E423D` *(Nét viền siêu mảnh cho các loài hoa cánh sáng như Hồng Trắng, Ly, Cát Tường, Mẫu Đơn)*

### C. Nhóm Màu Khoáng Thạch Cho Hoa & Lá (Botanical Mineral Pigments – 25% + 5%)
Giữ đúng chất màu khoáng (*Nham thái*) như bông sen trong video nhưng ở sắc độ tươi tắn, giàu ánh sáng:
- **Đỏ Chu Sa Tươi / Cam Hồng Liên (Luminous Vermilion):** `#E85A4F` → loang sang `#FF9A76` *(Hồng đỏ, Phong quỳ, Mẫu đơn, Loa kèn đỏ)*
- **Hồng Phấn Đào (Peach Blossom Wash):** `#F4A6A3` → loang sang `#FDE2E1` *(Mao lương, Tulip hồng, Cát tường, Đào)*
- **Vàng Hoàng Yến / Nắng Thu (Sunlit Ochre & Gamboge):** `#F2B735` → loang sang `#FFE787` *(Hướng dương, Cúc, Lan vũ nữ, Mai Mỹ)*
- **Lục Bảo Lá Non (Fresh Malachite & Bamboo Green):** `#5C9E6E` → loang sang `#A5D6A7` *(Lá non vườn sau, Chuông Ireland, Cẩm tú cầu xanh cốm)*
- **Xanh Lam Khuynh Diệp (Eucalyptus Silver-Sage):** `#7FA69B` *(Lá bạc Eucalyptus, Oliu, Kế xanh)*
- **Xanh Thanh Hoa & Tử Đằng (Mineral Cobalt & Wisteria):** `#5B84C4` / `#9A7BB8` *(Phi yến, Cẩm tú cầu xanh, Diên vĩ, Oải hương)*
- **Nhũ Vàng Phấn Hoa (Pollen Gold Foil – 5% Accent):** `#E6BE5A` *(Hạt nắng, nhụy hoa, con dấu/viền bình gốm đặc biệt)*

### D. Biến Đổi Ánh Sáng Theo Thời Gian Trong Ngày
1. **Sáng Tinh Mơ (Morning):** Ánh sáng vàng kem trong vắt, sương trắng mỏng nhẹ ở hậu cảnh vườn sau, hạt nắng lấp lánh trên lá.
2. **Trưa Nắng Ấm (Midday):** Màu sắc tươi rõ nhất, bóng đổ ngắn màu xanh ngọc mát mắt dưới giàn hoa.
3. **Chiều Hoàng Hôn (Golden Hour):** Nắng cam mật ong chiếu xiên dài qua khung cửa gỗ vào tận bàn cắm hoa (thời điểm chụp ảnh bó hoa đẹp nhất!).
4. **Tối Đóng Tiệm (Cozy Evening):** Ánh đèn lồng giấy / đèn dầu vàng ấm bên trong tiệm, ngoài vườn xanh chàm dịu với vài đom đóm lập lòe (dành cho lúc người chơi thong thả cắm hoa tự do cuối ngày).

---

## 4. Ứng Dụng Chi Tiết Vào Từng Màn Hình Gameplay

### 4.1. Sản Phẩm Cốt Lõi: 80 Loài Hoa Khối 3D Đa Tầng & Chuẩn Cành Hoa Thư Pháp (Hero Flower Stem Spec)
**Quy tắc bất di bất dịch: Tuyệt đối chỉ làm khối 3D thật (100% Pure 3D Geometry — không dùng sprite 2D hay tấm phẳng giả lập).** Dựa trực tiếp trên hình mẫu chuẩn [ref-flower-stem-style.png](assets/ref-flower-stem-style.png), mọi cành hoa trong 80 loài phải tuân thủ **4 dấu ấn tạo hình đặc trưng**:
1. **Thân Cành Mảnh Uốn Lượn Chữ S Như Nét Bút Thư Pháp (Sinuous Calligraphic 3D Stems):** Thân cây hoa không cứng đơ thẳng tắp mà là `TubeGeometry` thanh mảnh, uốn lượn chữ S mềm mại đầy chất thơ (kiểu *Ikebana / Thủy mặc*), có độ thon tự nhiên từ gốc lên đài hoa, một bên đi viền mực đậm và một bên bắt viền sáng nắng mảnh.
2. **Viền Mực Đậm Dứt Khoát + Viền Sáng Ánh Kim Chạy Mép Cánh (Bold Ink Contour + Luminous Gold Rim-Edge):** Đây là "linh hồn" nhận diện của bông hoa — mỗi cánh hoa 3D có mũi cánh sắc sảo, viền nét bút lông mực nâu đậm (`#3A2B22`) rõ ràng và **một dải viền sáng vàng kem/ánh kim sắc nét (`#FFE9A8`) ôm sát rìa ngoài từng lớp cánh hoa** giúp bông hoa vừa mang hồn tranh sơn mài/bích họa vừa nổi khối 3D rực rỡ.
3. **Màu Khoáng Thạch Rực Sáng & Xuyên Nắng (Vibrant Mineral Pigment + SSS):** Không dùng màu nhạt nhòa; cánh hoa mang sắc khoáng thạch đậm đà tươi sáng (đỏ chu sa rực, vàng hoàng yến, xanh thanh hoa, trắng ngọc phát sáng từ tâm), độ dày cánh 3D thật sắp xếp theo góc vàng sinh học Phyllotaxis ($137.5^\circ$), cho ánh nắng xuyên thấu qua cánh hoa.
4. **Hào Quang Phấn Hoa & Cánh Rụng Bay Nhẹ (Sunlit Pollen Aura):** Mỗi bông hoa vừa cắt tươi tỏa ra vài hạt bụi sáng ánh kim, vệt sáng nắng mảnh và cánh hoa nhỏ bay lơ lửng quanh tâm bông — giữ trọn vẻ "có linh khí" của bông sen mẫu nhưng tươi sáng, ấm áp và tràn ngập sức sống điền viên.

**Đồng bộ vật liệu phụ kiện trên bàn cắm:**
- **Bình cắm:** Bình gốm men rạn trắng ngà, bình gốm thanh hoa (vẽ lam cổ điển), lọ đất nung mộc, giỏ mây tre đan, ống tre xanh.
- **Giấy gói & Dây buộc:** Giấy dó vân sợi tự nhiên, giấy xuyến chỉ mỏng nửa trong suốt, giấy kraft nâu ấm, vải đũi/linen, dây cói, ruy băng lụa tơ tằm.
- **Khoảnh khắc "Signature" khi hoàn thành bó hoa:** Khi người chơi bấm *Hoàn tất*, một hiệu ứng loang màu nước sáng nhẹ bung ra sau bó hoa, vài hạt phấn vàng bay lên, và người chơi có thể **đóng một con dấu triện gỗ nhỏ xinh (Ấn chương tên tiệm)** lên góc tấm thiệp đính kèm hoặc góc ảnh lưu vào Sổ Tác Phẩm!

### 4.2. Không Gian 1: Cửa Tiệm Phía Trước (The Front Shop)
- **Kiến trúc:** Nhà gỗ truyền thống pha nét đồng quê mộc mạc (cột gỗ ấm, tường vôi trắng ngà có vân cọ nhẹ, khung cửa sổ lớn mở rộng đón nắng, rèm vải đũi trắng đung đưa).
- **Bố cục thị giác (Visual Hierarchy):**
  - *Hậu cảnh & Tường tiệm:* Vẽ nét mảnh hơn, độ tương phản thấp để không gây rối mắt.
  - *Quầy gỗ, Bàn cắm & Kệ trưng bày:* Nét bút lông rõ ràng, màu ấm áp, ánh nắng chiếu trực tiếp làm nổi bật những bình hoa người chơi tự cắm đặt trên kệ.
- **Sự sống nhỏ (Micro-life):** Bóng lá cây ngoài hiên in lên sàn gỗ khẽ đung đưa, khói trà trắng mỏng bay lên từ tách trà trên góc bàn, chú mèo tam thể vẽ nét mực mềm cuộn tròn ngủ trên bậu cửa.

### 4.3. Không Gian 2: Khu Vườn Hoa Sau Tiệm (The Backyard Flower Garden)
- **Tinh giản, thoáng đãng đúng chất vườn quê:** Không nhồi nhét công trình phụ phức tạp (như nhà kính hay xưởng chế biến); toàn bộ không gian chỉ thuần khiết là **một khu vườn trồng các khóm cây hoa** quây quanh **một chiếc giếng đá cổ mộc mạc** và góc hiên đặt bình tưới, bao phân bón.
- **Phối cảnh Thủy Mặc Nhiều Lớp (Layered Ink-Wash Depth):**
  - *Tiền cảnh (Foreground):* Cành lá hoặc ngọn cỏ framing nhẹ ở hai góc dưới màn hình.
  - *Trung cảnh (Gameplay Area):* Các bụi/khóm cây hoa rực rỡ đung đưa trong gió, lối mòn đá cuội dẫn ra **chiếc giếng đá rêu phong nhẹ** có gàu gỗ múc nước, cạnh hiên gỗ là bình tưới và bao phân bón vải bố. Khi tưới nước giếng và bón phân, khóm cây có hiệu ứng hạt nước lấp lánh và nụ hoa bung nở tái tạo mượt mà.
  - *Hậu cảnh xa (Far Background):* Hàng rào tre thấp, con suối nhỏ và sườn đồi làng quê **mờ dần trong làn sương nắng trắng ngà** (kỹ thuật *Lưu bạch* giúp khu vườn cực kỳ thoáng mắt và bình yên).

### 4.4. Nhân Vật & Dân Làng (Characters & NPCs)
- Kế thừa trực tiếp nét đẹp từ **nhân vật tiểu hòa thượng trong video gốc (giây `00:20`, `00:32`, `00:38`)**, nhưng chuyển sang đời sống làng quê tươi vui:
  - **Tỷ lệ & Khuôn mặt:** Thanh thoát, đường nét khuôn mặt tối giản, hiền hòa và giàu thiện cảm (đôi mắt ấm áp, nụ cười nhẹ, má ửng hồng màu nước nhẹ).
  - **Trang phục:** Áo vải đũi, tạp dề làm vườn màu xanh lam chàm / nâu quế / kem sáng, nón cói; các nếp gấp vải được vẽ bằng vài đường bút lông phóng khoáng nhưng cực kỳ có hồn.

---

## 5. Giải Pháp Kỹ Thuật Đạt Chất Hình Ảnh 3D Đa Lớp Chuẩn AAA Trên Three.js

Khi triển khai trên **Three.js** (chi tiết kiến trúc 7 lớp tại [threejs-web-architecture.md](threejs-web-architecture.md) và kế hoạch chia việc đa agent tại [multi-agent-swarm-plan.md](multi-agent-swarm-plan.md)), ta xây dựng một **Pipeline Kết Xuất 3D Đa Lớp Chuẩn AAA (7-Layer Stylized AAA 3D Pipeline)** để vừa đạt độ chân thực vật lý sâu sắc, vừa mang trọn hồn hội họa Á Đông tươi sáng:

```mermaid
flowchart LR
    A["1. 100% Pure 3D Meshes<br/>Hoa 3D đa tầng cánh (Phyllotaxis),<br/>Tiệm gỗ, Bình sứ & Giếng đá 3D"] --> B["2. Physical + Painterly Shaders<br/>SSS xuyên sáng cánh hoa +<br/>Clearcoat men gốm + Nước khúc xạ"]
    B --> C["3. AAA Multi-Layered Lighting<br/>HDR IBL + Bóng mềm 4K + Bóng lá Gobo<br/>+ Tia nắng thể tích God Rays"]
    C --> D["4. Multi-Pass Cinematic PostFX<br/>GTAO khe tối + Viền mực 3D + Bloom +<br/>Bokeh xóa phông + Vân Giấy Dó mịn"]
```

### 4 Quy Chuẩn Đồ Họa 3D AAA Bắt Buộc Trong Three.js
1. **100% Khối 3D Thật Kèm 3 Mức `THREE.LOD` (Cấm Tuyệt Đối Billboard 2D):**
   - Toàn bộ 80 loài hoa, lá, bình gốm, giếng đá, xà gỗ, đồi núi và nhân vật đều là mesh 3D thật. Hoa trên bàn cắm dùng `LOD0` chi tiết cao (nhìn sát từng cánh uốn 3D không gãy góc), trên kệ tiệm dùng `LOD1`, và ngoài vườn sau dùng `LOD2` kết hợp `InstancedMesh`/`BatchedMesh` + **GPU Dual-Frequency Wind** để cả vườn hoa 3D đung đưa ở 60 FPS.
2. **Vật Liệu Đa Lớp (`MeshPhysicalMaterial` + Custom Painterly Shaders):**
   - Kết hợp vật lý ánh sáng cao cấp của game AAA (`Subsurface Scattering` thấu quang qua cánh hoa 3D, `Clearcoat` lớp tráng men bóng trên bình gốm men rạn, `Transmission + IOR` khúc xạ nước thật trong lòng giếng đá, `Sheen` ánh tơ trên giấy dó & ruy băng lụa) với bảng màu khoáng thạch và bóng đổ trà lam trong trẻo.
3. **Ánh Sáng Thể Tích & Hậu Kỳ Điện Ảnh Nhiều Lớp (`EffectComposer`):**
   - Chồng đủ các lớp chiều sâu không gian: `HDR Sky IBL` → `PCFSoftShadowMap` độ phân giải cao + bóng tán lá cây đung đưa (`Canopy Gobo`) → luồng tia nắng thể tích xuyên cửa gỗ (`Volumetric God Rays`) + hạt phấn vàng 3D → `GTAOPass` tạo chiều sâu khe kẽ giữa các cánh hoa → `Calligraphic 3D Outline` mực nâu `#3A2B22` → `BokehPass` xóa phông điện ảnh trên bàn cắm → `ACES Filmic` + hạt vân Giấy Dó vi mô.
4. **Dàn Dựng Khung Hình 5 Tầng Không Gian (5-Layer Scene Composition):**
   - Mọi góc máy trong tiệm và ngoài vườn đều có đủ 5 tầng chiều sâu 3D: *Tiền cảnh 3D mờ nhẹ → Chủ thể chính → Trung cảnh kiến trúc/giếng đá → Hậu cảnh 3 tầng đồi cây 3D → Khí quyển sương nắng thể tích (`Height + Aerial Fog`)* tạo cảm giác thế giới rộng mở, sống động như một tựa game AAA thực thụ.

---

## 6. Ảnh Minh Họa Art Demo 3 Góc Nhìn Chính & Prompt Tham Chiếu

### Bộ Ảnh Art Demo Theo Đúng 3 Góc Camera Three.js

#### 1. `SHOP_VIEW` – Cửa Tiệm Phía Trước & Cửa Hậu Mở Ra Vườn
![Art Demo - SHOP_VIEW](assets/art-demo-shop-view.jpg)

#### 2. `GARDEN_VIEW` – Khu Vườn Cây Hoa, Giếng Đá & Góc Phân Bón Sau Tiệm
![Art Demo - GARDEN_VIEW](assets/art-demo-garden-view.jpg)

#### 3. `WORKBENCH_VIEW` – Cận Cảnh Bàn Xoay Cắm Hoa 3D Theo Chuẩn Cành Thư Pháp & Viền Ánh Kim
![Art Demo - WORKBENCH_VIEW Luminous Calligraphic Style](assets/art-demo-workbench-luminous.jpg)

#### 4. Bảng Mẫu 5 Cành Hoa 3D Rời (Hero Cut Flower Stems — Chuẩn Tạo Hình Cho 80 Loài Hoa)
![Art Demo - 5 Hero Cut Flower Stems](assets/art-demo-flower-stems-showcase.jpg)

---

### Prompt Tham Chiếu Để Mở Rộng Moodboard / Concept Art

Nếu bạn muốn tạo nhanh hình mẫu thử nghiệm (concept reference) cho đội ngũ hoặc test moodboard bằng công cụ sinh ảnh trước khi vẽ asset thật, có thể sử dụng bộ từ khóa định hướng phong cách sau:

- **Từ khóa khóa phong cách 3D AAA chung (Style Lock Suffix):**
  > `AAA stylized 3D game screenshot rendered in Unreal/Three.js, East Asian sunlit ink-wash and mineral pigment aesthetic, rich multi-layered 3D volumetric geometry, subsurface scattering sunlight glowing through 3D flower petals, volumetric god rays, dappled leaf shadows, soft GTAO ambient occlusion, delicate warm sepia calligraphic 3D edge outlines, subtle rice paper micro-grain, peaceful high-key countryside morning, cinematic depth of field`

- **Concept 1 – Khu vườn hoa & Giếng nước 3D sau tiệm:**
  > `Lush 3D countryside backyard flower garden behind a detailed wooden shop, full volumetric 3D blooming bushes of roses, sunflowers, hydrangeas, and daisies swaying in wind, a crafted 3D mossy stone water well with refractive crystal water and wooden bucket, copper watering can and burlap fertilizer sack on wooden porch, layered 3D bamboo fence, stream, and distant 3D misty green hills, [Style Lock Suffix]`

- **Concept 2 – Bên trong cửa tiệm 3D & Bàn xoay cắm hoa:**
  > `Richly detailed 3D interior of a sunlit countryside flower shop, wooden beams, handcrafted 3D florist turntable workbench with glazed crackle celadon ceramic vases, woven 3D rattan baskets, volumetric 3D cut flowers in water buckets, volumetric sunbeams and golden dust motes streaming through open wooden window overlooking the 3D garden outside, [Style Lock Suffix]`

- **Concept 3 – Cận cảnh mô hình hoa 3D đa tầng (3D Hero Botanical Asset):**
  > `Close-up 3D turntable render of single volumetric 3D cut flower stems: layered 3D red rose, white lily, blue hydrangea, yellow sunflower, eucalyptus branch; sculpted curved 3D petals with real thickness, subsurface sunlight translucency, mineral pigment color gradient, delicate sepia ink 3D contour lines, [Style Lock Suffix]`
