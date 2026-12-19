# Kiến Trúc Kỹ Thuật Web Game 3D AAA Với Three.js

> **Dự án:** Game 3D Tiệm Cắm Hoa Làng Quê (100% Pure 3D · Multi-Layered AAA Visuals)  
> **Nền tảng & Engine:** Web Browser (Desktop & Mobile Web / PWA) · **Three.js** (WebGL2 / WebGPU) + TypeScript + Vite  
> **Định luật kỹ thuật cốt lõi:** **CHỈ LÀM 3D THUẦN KHIẾT (100% Volumetric 3D)** — Tuyệt đối không dùng sprite 2D hay mặt phẳng 2.5D giả lập; kết xuất đa lớp (Multi-Pass & Multi-Layered Scene) đạt độ sâu thị giác tầm cỡ game AAA.  
> **Tài liệu liên kết:** [Kế hoạch Đa Agent / Swarm](multi-agent-swarm-plan.md) · [Art Direction 3D](game-art-direction.md) · [Game Concept](game-idea-tiem-cam-hoa-lang-que.md) · [Danh mục 80 loài hoa](cac-loai-hoa-pho-bien-toan-cau.md)

---

## 1. Triết Lý Đồ Họa: Pure 3D Đa Lớp Chuẩn AAA Trên Trình Duyệt

Dự án hướng tới chất lượng hình ảnh của một **tựa game 3D Stylized AAA** (tương tự độ dày không gian, ánh sáng và vật liệu của *Okami HD*, các phân cảnh bích họa/điền viên sáng trong của *Black Myth: Wukong*, hay *Ghost of Tsushima*), nơi **ngôn ngữ hội họa Thủy Mặc – Khoáng Thạch Tươi Sáng** được điêu khắc và chiếu sáng hoàn toàn bằng **khối 3D thật, vật liệu vật lý đa tầng và hậu kỳ điện ảnh**:

1. **100% Khối Hình Học 3D Thật (Zero 2D Billboards):** Từng cánh hoa, nhụy hoa, gân lá, thân cành, chiếc bình gốm men rạn, xà gỗ cửa tiệm, viên đá thành giếng cho tới ngọn đồi phía xa đều là mesh 3D có độ dày, pháp tuyến (`normal`), độ cong (`curvature`) và bóng đổ thật trong không gian 3 chiều.
2. **Chiều Sâu Cảnh Quan 5 Lớp Không Gian (5-Plane Spatial Depth):** Mọi góc máy luôn được dàn dựng dày dặn với: *(1) Tiền cảnh 3D framing mờ nhẹ DOF → (2) Trung cảnh gần (bàn cắm, bình hoa, giếng đá) → (3) Trung cảnh xa (cửa tiệm, vườn cây hoa) → (4) Hậu cảnh xa (hàng rào tre, suối, đồi cây 3D nhiều tầng) → (5) Tầng khí quyển thể tích (luồng nắng God Rays, sương sớm 3D, hạt phấn hoa & cánh hoa bay theo trường gió)*.
3. **Bước Qua Cửa Sau Ra Vườn Liền Mạch (Unified AAA World):** Cửa tiệm phía trước và khu vườn giếng đá phía sau nằm trong cùng một thế giới 3D liền mạch — nắng từ khu vườn hắt xuyên qua khung cửa hậu vào sàn gỗ cửa tiệm theo thời gian thực.

---

## 2. Stack Công Nghệ Web 3D Hiệu Năng Cao

| Tầng hệ thống | Công nghệ khuyến nghị | Vai trò trong kiến trúc 3D AAA |
| :--- | :--- | :--- |
| **Build & Ngôn ngữ** | **Vite + TypeScript (Strict Mode)** | Tổ chức kiến trúc module chặt chẽ để **nhiều Agent (Swarm)** lập trình song song không xung đột. |
| **Core 3D Engine** | **Three.js** (`WebGLRenderer` HDR Half-Float / hỗ trợ nâng cấp `WebGPURenderer` + TSL) | Quản lý đồ thị cảnh 3D phức tạp, PBR + Custom NPR Shaders, `InstancedMesh` / `BatchedMesh`, `THREE.LOD`. |
| **Hậu kỳ Điện ảnh** | **`EffectComposer` / `pmndrs/postprocessing`** | Chạy chuỗi hậu kỳ AAA đa lớp: GTAO/SSAO, Calligraphic 3D Outline, Selective Bloom, Bokeh DOF, ACES Filmic, SMAA. |
| **Mô hình & Nén 3D** | **glTF 2.0 (`.glb` nén Meshopt/Draco) + KTX2 Textures + Procedural 3D Builder** | Truyền tải tài nguyên 3D chi tiết cao (Normal, Roughness, Thickness, AO) với dung lượng tối ưu cho Web. |
| **Chuyển động & Vật lý nhẹ** | **GSAP + Custom 3D Spring Solver** | Chuyển động Camera điện ảnh, hoạt ảnh múc nước giếng, đàn hồi vật lý 3D giữa các cành/bông hoa khi cắm. |
| **Âm thanh Không gian** | **Three.js `PositionalAudio` / Web Audio API** | Âm thanh định vị 3D thật (tiếng nước giếng vọng từ vườn sau, tiếng chuông gió ngay tại khung cửa trước). |
| **Lưu trữ** | **IndexedDB** | Lưu trạng thái vườn hoa, phân bón, đơn hàng và cấu trúc tọa độ 3D của toàn bộ bình hoa trên kệ. |

---

## 3. Kiến Trúc 7 Lớp Kết Xuất Hình Ảnh Chuẩn AAA (The 7-Layer AAA Visual Stack)

Để cảnh game Three.js có chiều sâu và độ "no mắt" như game AAA thay vì cảnh 3D Web đơn điệu, pipeline đồ họa được thiết kế thành **7 lớp chồng lên nhau**:

```mermaid
flowchart TB
    L1["Lớp 1: High-Craft Pure 3D Geometry<br/>Cánh hoa 3D cong đa tầng (Phyllotaxis), bình gốm Lathe/Sculpt,<br/>tiệm gỗ vát cạnh, giếng đá khối 3D & 3 cấp độ LOD"]
    L2["Lớp 2: Multi-Layered Physical + Painterly Materials<br/>MeshPhysicalMaterial mở rộng: Subsurface Scattering (nắng xuyên cánh hoa),<br/>Clearcoat (men gốm), Transmission (nước giếng/thủy tinh), Sheen (lụa/vải đũi)"]
    L3["Lớp 3: Cinematic Lighting & Cascaded Soft Shadows<br/>HDR Sky IBL + Sun DirectionalLight (2048-4096 PCFSoft) +<br/>Bóng lá Gobo đung đưa + RectAreaLight cửa sổ + Đèn lồng ấm"]
    L4["Lớp 4: Volumetric Atmosphere & God Rays<br/>Luồng tia nắng thể tích xuyên cửa gỗ, sương mù phân tầng chiều cao<br/>(Height + Aerial Fog) tạo khoảng thở thủy mặc 3D"]
    L5["Lớp 5: GPU 3D Micro-Simulation<br/>Gió Vertex 2 tần số (thân uốn + cánh rung nhẹ), sóng nước giếng 3D,<br/>hàng nghìn hạt phấn vàng, bụi nắng & sương xịt nước 3D"]
    L6["Lớp 6: AAA Multi-Pass Post-Processing<br/>GTAO/SSAO khe tối tiếp xúc → Viền mực nâu 3D theo Độ cong/Pháp tuyến →<br/>Selective Sun Bloom → Bokeh Depth-of-Field cận cảnh"]
    L7["Lớp 7: Filmic Color Grading & Subtle Paper Micro-Grain<br/>ACES Filmic Tone Mapping + LUT nắng điền viên +<br/>Vân Giấy Dó siêu mịn gắn kết toàn khung hình + SMAA"]

    L1 --> L2 --> L3 --> L4 --> L5 --> L6 --> L7
```

### Chi Tiết Kỹ Thuật Trọng Tâm Ở Từng Lớp

#### 3.1. Hệ Thống Hoa 3D Đa Tầng (Pure 3D Volumetric Botanical Architecture)
Không dùng bất kỳ tấm card phẳng nào. Mỗi loài trong 80 loài hoa được xây dựng bằng **Hệ thống Hình học Thực vật 3D Tham số kết hợp Sculpted `.glb`**:
- **Cấu trúc Bông Hoa 3D (Multi-Whorl 3D Petals):**
  - Mỗi cánh hoa là một lưới 3D thật có độ dày viền, mặt khum cong hai chiều (bicubic surface), gân nổi nhẹ qua Normal Map và độ uốn chóp cánh tự nhiên.
  - Các tầng cánh sắp xếp trong không gian 3D theo thuật toán sinh học **Phyllotaxis (Góc vàng $\approx 137.508^\circ$)** cho các loài nhiều cánh (*Hồng, Mẫu Đơn, Mao Lương, Cúc, Hướng Dương, Thược Dược*), hoặc cấu trúc đối xứng vòm 3D (*Ly, Tulip, Lan Hồ Điệp, Rum, Chuông*).
  - Phần tâm bông có nhụy hoa 3D thật (sợi nhị + bao phấn bắt sáng nhũ vàng).
- **Thân & Lá 3D Thư Pháp (Sinuous Calligraphic Stems):** Thân cành sinh từ `TubeGeometry` dọc đường cong 3D `CatmullRomCurve3` có **độ uốn lượn chữ S thanh mảnh kiểu thư pháp / Ikebana** (tùy chỉnh tham số `stemCurvature` và `sinuousAmplitude` cho từng loài), tiết diện thuôn nhỏ từ gốc lên ngọn; lá cây là mesh 3D uốn cong theo sống lá có độ dày thật.
- **Viền Sáng Ánh Kim Mép Cánh (Gold-Rim Fresnel + Ink Contour Shader):** Trên mọi cánh hoa 3D, shader kết hợp **viền mực nâu bút lông sắc nét** với một dải **Fresnel Golden-Cream Rim Highlight (`#FFE9A8`)** ôm sát rìa cánh và thân cành — tái hiện chuẩn xác vẻ rực sáng của mẫu hoa tham chiếu (`docs/assets/ref-flower-stem-style.png`) từ mọi góc xoay 360°.
- **3 Cấp Độ Chi Tiết Tự Động (`THREE.LOD` + `BatchedMesh` / `InstancedMesh`):**
  - `LOD0` *(3.000 – 8.000 tris/cành)*: Dùng trên **Bàn Cắm Hoa Cận Cảnh (`WORKBENCH_VIEW`)** — nhìn sát từng cánh hoa vẫn mượt mà, không gãy cạnh.
  - `LOD1` *(800 – 2.000 tris/cành)*: Dùng cho các bình hoa đặt trên **Kệ Trưng Bày** trong cửa tiệm.
  - `LOD2` *(300 – 700 tris/bông, gom nhóm `InstancedMesh`/`BatchedMesh`)*: Dùng cho hàng trăm bông hoa đang nở ngoài **Khu Vườn Sau** để duy trì 60 FPS ổn định.

#### 3.2. Vật Liệu Vật Lý Kết Hợp Hội Họa Khoáng Thạch (Stylized AAA Materials)
Mở rộng `MeshPhysicalMaterial` (qua `onBeforeCompile` trên WebGL2 hoặc `MeshPhysicalNodeMaterial` / TSL trên WebGPU) để mỗi bề mặt 3D đều có phản ứng ánh sáng cao cấp:
- **Cánh hoa & Lá non (Subsurface Scattering + Mineral Gradient):** Kết hợp `thicknessMap` và mô hình tán xạ dưới bề mặt (SSS) giúp khi nắng chiếu ngược từ cửa sổ hay ngoài vườn, ánh sáng ấm **thấu quang xuyên qua cánh hoa 3D** rực rỡ như bông sen trong video tham chiếu; vùng tối chuyển êm sang sắc trà lam/hồng ấm thay vì xám đen.
- **Bình gốm & Sứ (Glazed Porcelain Clearcoat):** Dùng `clearcoat: 0.85`, `clearcoatRoughness: 0.12` kèm Normal Map vết *men rạn* tinh xảo.
- **Mặt nước trong Giếng Đá & Bình Thủy Tinh:** Dùng `transmission: 0.95`, `ior: 1.333` (nước) / `1.5` (thủy tinh), `thickness` thực tế kết hợp sóng pháp tuyến (animated water normal ripples) khi người chơi thả gàu múc nước.
- **Giấy gói Dó, Lụa & Vải Đũi:** Dùng thuộc tính `sheen` và `sheenRoughness` tạo lớp ánh tơ mềm mại ở rìa nếp gấp 3D.

#### 3.3. Ánh Sáng Điện Ảnh, Bóng Lá Gobo & Tia Nắng Thể Tích (Volumetric God Rays)
- **HDR Environment IBL:** Tạo bầu trời nắng sớm bằng `PMREMGenerator` để toàn bộ khe khuất trong tiệm nhận ánh sáng phản xạ gián tiếp tự nhiên.
- **Dappled Canopy Shadows (Bóng Lá Đung Đưa):** Đèn mặt trời chính (`DirectionalLight`, shadow map `2048×2048` / `4096×4096` `PCFSoftShadowMap`) kết hợp một lớp **Projected Tree-Canopy Cookie/Gobo** chuyển động chậm, tạo những vệt nắng và bóng lá cây lung linh trên sàn gỗ cửa tiệm, thành giếng đá và mặt bàn cắm hoa.
- **Volumetric Sunbeams (God Rays):** Các khối nón sáng thể tích mờ mịn (Fresnel + 3D Noise Attenuation Shader) chiếu xiên qua ô cửa sổ gỗ vào bàn cắm hoa, điểm xuyết hàng trăm hạt bụi nắng 3D trôi lơ lửng.

#### 3.4. Chuỗi Hậu Kỳ Đa Pass (`PostPipeline.ts`)
1. **`GTAOPass` / `SSAOPass`:** Tạo bóng tiếp xúc sâu và êm giữa các lớp cánh hoa 3D xếp chồng lên nhau, giữa đáy bình gốm với mặt bàn gỗ và giữa các viên đá thành giếng.
2. **`Calligraphic3DOutlinePass`:** Trích xuất biên từ **Depth Buffer + World Normal Buffer**, biến thiên độ mảnh theo khoảng cách camera và nhiễu cọ khô (`brushNoise`), lên màu mực nâu gỗ `#3A2B22` thanh thoát đúng chất hội họa Á Đông mà vẫn tôn trọn khối 3D.
3. **`Selective UnrealBloomPass`:** Ngưỡng sáng cao (`threshold: 0.85`), chỉ làm bừng nhẹ vùng nắng chiếu trực tiếp, giọt sương và hạt phấn nhũ vàng.
4. **`BokehPass` (Dynamic Depth of Field):** Tự động lấy nét êm vào bình hoa khi chuyển sang `WORKBENCH_VIEW`, làm mờ điện ảnh không gian tiệm và khu vườn phía xa.
5. **`ACESFilmic + RicePaperMicroGrainPass + SMAAPass`:** Cân bằng dải tương phản động chuẩn điện ảnh, phủ lớp hạt vân giấy dó vi mô (`6–10%`) chống cảm giác "nhựa kỹ thuật số", và khử răng cưa sắc nét.

---

## 4. Kiến Trúc Không Gian 3D Thống Nhất: Cửa Tiệm – Vườn Hoa – Giếng Đá

```mermaid
flowchart TB
    subgraph SCENE["THREE.Scene (Unified Pure 3D World)"]
        SKY["3D Sky Dome + Volumetric Cloud Layers + Sun God-Rays"]
        
        subgraph SHOP["Vùng Z > 0: Cửa Tiệm Gỗ 3D Phía Trước"]
            S1["Khung nhà gỗ 3D nhiều lớp, mái ngói, cửa sổ đón nắng"]
            S2["Quầy tiếp khách & Nhân vật NPC 3D (Skeletal Rigged)"]
            S3["Bàn xoay cắm hoa 3D (Turntable Workbench)"]
            S4["Hệ kệ gỗ 3D trưng bày trực tiếp các Bình Hoa 3D tự cắm"]
        end

        DOOR["Z = 0: Cửa Hậu Gỗ Mở Thông Ra Hiên Vườn"]

        subgraph GARDEN["Vùng Z < 0: Khu Vườn Cây Hoa & Giếng Đá 3D"]
            G1["Các bụi/khóm cây hoa 3D (Morph/Scale nở hoa ↔ dưỡng nụ)"]
            G2["Giếng đá cổ 3D (Gàu gỗ ròng rọc + Mặt nước khúc xạ 3D)"]
            G3["Hiên sau: Bình tưới 3D & Bao phân bón vải bố 3D"]
            G4["Hậu cảnh 3D đa lớp: Hàng rào tre, suối 3D, 3 tầng đồi núi mờ sương"]
        end
    end

    CAM["Cinematic PerspectiveCamera<br/>Chuyển cảnh quỹ đạo cong mượt (Catmull-Rom Camera Path)"] --> SHOP
    CAM --> DOOR
    CAM --> GARDEN
```

### 3 Chế Độ Camera Điện Ảnh
- **`SHOP_VIEW` (`FOV 40°`):** Đặt ngang tầm mắt ấm cúng trong tiệm, thấy rõ chiều sâu từ tiền cảnh quầy gỗ xuyên qua cửa hậu ra sắc hoa rực rỡ ngoài vườn.
- **`GARDEN_VIEW` (`FOV 35°`):** Camera bay mượt theo đường cong qua khung cửa hậu ra khoảng sân vườn ngập nắng. Người chơi xoay/di chuyển góc nhìn mượt quanh các bụi cây hoa 3D và chiếc giếng đá để **nhổ hoa, cắt cành**, sau đó **kéo gàu múc nước ở giếng & rải phân bón** nhìn khóm cây 3D đơm nụ bung nở trở lại đầy sức sống.
- **`WORKBENCH_VIEW` (`FOV 28°` + `Bokeh DOF`):** Hạ thấp ngang bàn xoay cắm hoa, cho phép xoay bình 360° kiểm tra khối hoa 3D từ mọi phía.

---

## 5. Cơ Chế Cắm Hoa 3D Vật Lý Mềm (Anchor-Cone + 3D Soft Collision)

1. **Neo Cổ Bình 3D (`Anchor-Cone Raycasting`):** `THREE.Raycaster` chiếu lên vòm bán cầu 3D trên miệng bình để tự động tính vector hướng cành $\mathbf{d}$ đi xuyên qua tâm cổ bình $\mathbf{P}_{\text{neck}}$, đồng thời uốn cong nhẹ mesh thân `TubeGeometry` theo trọng lực thực.
2. **Tương Tác Khối 3D Thật (3D Bloom Separation Solver):** Mỗi đầu bông hoa 3D có một hình cầu/elip giới hạn mềm (*Soft Bounding Ellipsoid*). Khi cắm nhiều bông cạnh nhau, bộ giải lực đàn hồi 3D tự động đẩy nhẹ góc nghiêng các cành lân cận để các tầng cánh hoa 3D **xếp gối lên nhau tự nhiên như cắm hoa thật ngoài đời**, không bị đâm xuyên đa giác.
3. **Đóng Gói 3D & Trưng Bày:** Giấy gói là lưới 3D uốn nếp thật ôm quanh bó hoa kèm nơ lụa 3D; bình hoa hoàn chỉnh là một `THREE.Group` 3D đặt thẳng lên kệ tiệm hoặc đưa vào chế độ **Studio Chụp Ảnh 3D Xóa Phông** kèm đóng dấu ấn chương.

---

## 6. Hệ Thống Phân Tầng Chất Lượng Đồ Họa (Adaptive AAA Quality Tiers)

Để đảm bảo trải nghiệm hình ảnh đỉnh cao trên PC cấu hình mạnh mà vẫn mượt mà 60 FPS trên laptop và thiết bị di động:

| Tính năng đồ họa 3D | `ULTRA_AAA` (Desktop GPU) | `HIGH` (Laptop / Tablet mạnh) | `BALANCED` (Mobile / Web phổ thông) |
| :--- | :--- | :--- | :--- |
| **Shadow Map & Bóng lá Gobo** | `4096×4096` PCFSoft + Gobo động | `2048×2048` PCFSoft + Gobo động | `1024×1024` PCF + Contact Shadow |
| **Ambient Occlusion** | Full-res `GTAOPass` | Half-res `GTAOPass` | Baked AO + Contact Shadow |
| **Volumetric God Rays & Bokeh DOF** | Bật đầy đủ (High Samples) | Bật (Medium Samples) | God Rays Mesh nhẹ, tắt Bokeh thời gian thực (chỉ bật khi chụp ảnh) |
| **Mật độ LOD Hoa Ngoài Vườn** | Khoảng cách `LOD0/LOD1` xa + đầy đủ hạt phấn 3D | Cân bằng `LOD1/LOD2` + hạt nắng vừa | Ưu tiên `LOD2` `BatchedMesh`, tắt hạt phụ |
| **Khử răng cưa & Pixel Ratio** | `SMAAPass` · DPR tối đa `2.0` | `SMAAPass` · DPR tối đa `1.75` | `FXAAPass` · DPR tối đa `1.5` |

---

## 7. Cấu Trúc Thư Mục Sẵn Sàng Cho Điều Phối Đa Agent (Swarm-Ready)

Cấu trúc dưới đây phân tách ranh giới tuyệt đối theo từng phân hệ 3D (xem quy trình chia việc cho 7 Agent tại [multi-agent-swarm-plan.md](multi-agent-swarm-plan.md)):

```text
vuonhoa/
├── docs/                                # GDD, Danh mục 80 loài hoa, Art Bible 3D, Kiến trúc & Swarm Plan
├── public/
│   ├── models/                          # Tài nguyên 3D .glb thuần khiết (nén Meshopt/Draco)
│   │   ├── shop/                        # Kiến trúc tiệm gỗ 3D, bình gốm, giỏ mây, NPC 3D
│   │   ├── garden/                      # Giếng đá 3D, bình tưới, bao phân bón, hàng rào, đồi 3D
│   │   └── flowers/                     # Các cụm cánh/nhụy/lá 3D mẫu chi tiết cao
│   ├── textures/                        # KTX2 / WebP PBR + Painterly maps (Albedo, Normal, Thickness, Paper)
│   ├── hdri/                            # Sunlit countryside HDR environment map nhẹ
│   └── audio/                           # Âm thanh không gian 3D & ASMR
├── src/
│   ├── main.ts                          # Điểm khởi chạy ứng dụng
│   ├── contracts/
│   │   └── types.ts                     # Hợp đồng TypeScript dùng chung cho toàn bộ Swarm Agents
│   ├── core/                            # [Owner: coordinator]
│   │   ├── GameEngine.ts                # Scene 3D, HDR Renderer, QualityTier Manager, Timer
│   │   ├── CameraRig.ts                 # Chuyển mượt 3 góc 3D: Shop ↔ Garden ↔ Workbench
│   │   ├── InputManager.ts              # PointerEvents & 3D Raycaster
│   │   └── SaveManager.ts               # IndexedDB persistence
│   ├── rendering/                       # [Owner: shader-lighting-agent]
│   │   ├── LightingSystem.ts            # HDR IBL, Sun Shadows, Canopy Gobo, Volumetric God Rays
│   │   ├── PostPipeline.ts              # GTAO + Calligraphic 3D Outline + Bloom + Bokeh + Paper Grain + SMAA
│   │   ├── materials/                   # SSS Petal Material, Clearcoat Ceramic, Refractive Well Water
│   │   └── AtmosphereParticles.ts       # GPU 3D Pollen, Dust Motes, Falling 3D Petals, Water Mist
│   ├── flowers/                         # [Owner: botanical-3d-agent]
│   │   ├── FlowerCatalog80.ts           # Thông số sinh hình học 3D & màu khoáng của 80 loài hoa
│   │   ├── ParametricFlowerBuilder.ts   # Sinh bông hoa khối 3D thật (Phyllotaxis petals, Tube stems, 3D leaves)
│   │   └── FlowerLODManager.ts          # Quản lý LOD0 / LOD1 / LOD2 & BatchedMesh
│   ├── world/
│   │   ├── shop/                        # [Owner: world-shop-agent]
│   │   │   ├── ShopArchitecture3D.ts    # Tiệm gỗ 3D nhiều lớp, cửa sổ nắng, cửa hậu
│   │   │   ├── VaseAndWrapFactory3D.ts  # Bình gốm men rạn, thủy tinh, giấy gói 3D uốn nếp
│   │   │   └── CustomerNPC3D.ts         # Nhân vật khách hàng & mèo 3D có xương hoạt ảnh
│   │   └── garden/                      # [Owner: world-garden-agent]
│   │       ├── GardenWorld3D.ts         # Địa hình vườn 3D, suối, hàng rào tre, 3 tầng đồi xa
│   │       ├── FlowerBushCluster3D.ts   # Bụi cây hoa 3D (Đang nở ↔ Đã cắt ↔ Bung nở tái tạo + Gió GPU)
│   │       └── StoneWellAndTools3D.ts   # Giếng đá 3D mặt nước khúc xạ, gàu múc nước, bình tưới & phân bón
│   ├── gameplay/                        # [Owner: gameplay-workbench-agent]
│   │   ├── WorkbenchArranger3D.ts       # Bàn xoay 3D, Anchor-Cone placement & 3D Soft Bloom Collision
│   │   ├── GardenRegenController.ts     # Logic cắt cành + múc nước giếng & bón phân tái tạo hoa
│   │   ├── OrderAndShelfSystem.ts       # Đơn hàng NPC, Soft Scoring & Kệ trưng bày 3D bán tự do
│   │   └── LookbookPhotoStudio3D.ts     # Chụp ảnh 3D Bokeh DOF & đóng dấu ấn chương
│   ├── ui/                              # [Owner: ui-audio-qa-agent]
│   └── audio/                           # [Owner: ui-audio-qa-agent]
├── index.html
├── package.json
└── tsconfig.json
```
