# Kế Hoạch Điều Phối Đa Agent (Multi-Agent / Swarm Workflow) Khi Code Game 3D

> **Dự án:** Game 3D Tiệm Cắm Hoa Làng Quê (Pure 3D · AAA Multi-Layered Visuals · Three.js)  
> **Nguyên tắc bắt buộc:** **100% Pure 3D** (tuyệt đối không dùng 2D/2.5D sprite phẳng hay billboard cho hoa/vật thể) · **Chất lượng thị giác đa lớp chuẩn AAA**  
> **Tài liệu liên kết:** [Kiến trúc 3D AAA Three.js](threejs-web-architecture.md) · [Art Direction 3D](game-art-direction.md) · [Game Concept](game-idea-tiem-cam-hoa-lang-que.md)

---

## 1. Mục Tiêu Của Chiến Lược Chia Việc Đa Agent (Swarm / Subagents)

Để xây dựng một tựa **game 3D hoàn chỉnh trên Three.js có chiều sâu hình ảnh nhiều lớp như game AAA** (từ hệ thống ánh sáng thể tích, vật liệu cánh hoa xuyên sáng SSS, kiến trúc gỗ/gốm chi tiết, khu vườn giếng đá có mặt nước khúc xạ cho tới 80 loài hoa khối 3D thật), khối lượng code đồ họa và gameplay rất lớn.

Vì vậy, khi bắt đầu giai đoạn lập trình, dự án được thiết kế theo kiến trúc **Module Độc Lập Tách Biệt (Zero-Overlap Module Boundaries)** để có thể huy động **nhiều Agent làm việc song song** (thông qua chế độ `/swarm`, `run_workflow`, hoặc dàn `invoke_subagent` song song trên các nhánh `workspace: "share"` / `"branch"`).

---

## 2. Cơ Chế Khóa Hợp Đồng Giao Tiếp Trước Khi Phân Việc (Contract-First)

Trước khi tách nhiều Agent chạy song song, **Coordinator Agent** sẽ khởi tạo khung dự án Vite + TypeScript và khóa cứng file hợp đồng kiểu dữ liệu `src/contracts/types.ts`. Không worker nào phải đoán API của worker khác:

```typescript
// src/contracts/types.ts — Hợp đồng giao tiếp bắt buộc giữa các Agent
import * as THREE from "three";

export type CameraViewMode = "SHOP_VIEW" | "GARDEN_VIEW" | "WORKBENCH_VIEW";
export type QualityTier = "ULTRA_AAA" | "HIGH" | "BALANCED";

export interface FlowerSpecies3DSpec {
  id: string;
  nameVi: string;
  nameEn: string;
  role: "focal" | "mass" | "line" | "filler" | "foliage";
  petalLayers: number;          // Số tầng cánh hoa 3D thật (Phyllotaxis)
  primaryColorHex: string;
  secondaryGradientHex: string;
  subsurfaceStrength: number;   // Độ xuyên sáng dưới nắng (0.0 - 1.0)
  stemCurvature: number;
  regrowSecondsWithWater: number;
}

export interface PlacedStem3D {
  instanceUid: string;
  speciesId: string;
  direction: [number, number, number]; // Vector hướng từ cổ bình 3D
  length: number;
  twistRad: number;
}

export interface Bouquet3DData {
  id: string;
  mode: "order" | "freeform";
  containerId: string;
  wrapId: string | null;
  stems: PlacedStem3D[];
}
```

---

## 3. Đội Hình 7 Agent Chuyên Biệt (Swarm Roster & Ranh Giới Thư Mục)

Mỗi Agent sở hữu trọn vẹn một phân hệ thư mục riêng biệt để **không bao giờ ghi đè (conflict) code của nhau**:

```mermaid
flowchart TB
    COORD["1. Coordinator / Lead Architect<br/>Sở hữu: src/core/, src/contracts/, main.ts<br/>Nhiệm vụ: Khóa Interface, ghép Scene 3D, kiểm duyệt chuẩn AAA"]

    COORD --> A1["2. shader-lighting-agent<br/>Sở hữu: src/rendering/<br/>AAA Multi-Pass PostFX, God Rays,<br/>GTAO, SSS Petal Shader, Ink Outline"]
    COORD --> A2["3. botanical-3d-agent<br/>Sở hữu: src/flowers/<br/>3D Procedural & Mesh Hoa 100% khối 3D<br/>(Cánh uốn Bezier, nhụy, gân lá, LOD)"]
    COORD --> A3["4. world-shop-agent<br/>Sở hữu: src/world/shop/<br/>Kiến trúc Tiệm Gỗ 3D nhiều lớp,<br/>Bình gốm Clearcoat, Kệ trưng bày, NPC 3D"]
    COORD --> A4["5. world-garden-agent<br/>Sở hữu: src/world/garden/<br/>Vườn cây hoa 3D, Giếng đá + Nước khúc xạ,<br/>Bình tưới, Phân bón, Đồi núi 3D & Gió GPU"]
    COORD --> A5["6. gameplay-workbench-agent<br/>Sở hữu: src/gameplay/<br/>Bàn xoay cắm hoa 3D, Raycast Neo Cổ Bình,<br/>Thu hoạch/Tái tạo hoa, Đơn hàng & Lookbook"]
    COORD --> A6["7. ui-audio-qa-agent<br/>Sở hữu: src/ui/, src/audio/<br/>UI Sổ giấy dó, Âm thanh 3D ASMR,<br/>Browser Subagent kiểm thử hình ảnh & FPS"]
```

### Chi Tiết Nhiệm Vụ & Tiêu Chuẩn Đầu Ra ("Done Looks Like") Của Từng Agent

| Roster Name | Phân hệ sở hữu | Yêu cầu kỹ thuật bắt buộc (Chuẩn Pure 3D AAA) |
| :--- | :--- | :--- |
| **`coordinator`** | `src/core/`, `src/contracts/`, `src/main.ts` | Dựng `GameEngine`, `CameraRig` 3 góc mượt, hệ thống `QualityTier` (`ULTRA_AAA` / `HIGH` / `BALANCED`), tích hợp nhánh của các worker và duyệt chất lượng thị giác cuối cùng. |
| **`shader-lighting-agent`** | `src/rendering/` | Xây dựng **7 lớp ánh sáng & hậu kỳ AAA**: HDR Sky IBL (`PMREMGenerator`), nắng `DirectionalLight` bóng mềm `2048–4096` + bóng lá Gobo đung đưa, **Volumetric God Rays** xuyên cửa sổ, `GTAOPass`/`SSAOPass` tạo chiều sâu khe kẽ, Shader cánh hoa xuyên sáng **Subsurface Scattering (SSS)** + loang màu khoáng thạch, viền bút lông 3D theo Depth/Normal/Curvature, `BokehPass` xóa phông bàn cắm, ACES ToneMapping + vân Giấy Dó vi mô + `SMAAPass`. |
| **`botanical-3d-agent`** | `src/flowers/` | **Tuyệt đối cấm dùng plane/billboard 2D.** Xây dựng bộ sinh hình học 3D đa tầng (*Parametric 3D Botanical Builder* + `.glb` loader): cánh hoa có độ dày, độ uốn cong vòm và xoắn viền 3D sắp xếp theo góc vàng Phyllotaxis ($137.5^\circ$), nhụy hoa 3D, lá 3D có sống gân, thân `TubeGeometry` đa đoạn uốn trọng lực, kèm 3 mức `THREE.LOD` (`LOD0` cho bàn cắm cận cảnh, `LOD1` cho kệ tiệm, `LOD2` `InstancedMesh`/`BatchedMesh` cho vườn). |
| **`world-shop-agent`** | `src/world/shop/` | Dựng tiệm hoa làng quê 3D giàu chi tiết nhiều lớp: khung xà gỗ mộc có vát cạnh (bevel) & vân normal, mái ngói, cửa sổ đón nắng, cửa hậu mở thông ra vườn, quầy gỗ, bàn xoay cắm hoa, kệ trưng bày gắn bình hoa 3D thật, bộ bình gốm men rạn/thanh hoa (`MeshPhysicalMaterial` với `clearcoat`), thủy tinh khúc xạ (`transmission`), giỏ mây đan 3D và NPC/mèo 3D có hoạt ảnh thở/chuyển động. |
| **`world-garden-agent`** | `src/world/garden/` | Dựng khu vườn hoa 3D đa tầng chiều sâu: địa hình đất/cỏ/lối đá cuội 3D, các bụi cây hoa 3D chuyển mượt giữa trạng thái *Đang nở rộ* ↔ *Đã cắt chờ tái tạo* ↔ *Bung nở khi tưới nước & bón phân*; **chiếc giếng đá cổ 3D** có gàu gỗ, dây thừng và mặt nước 3D khúc xạ/gợn sóng thật; góc hiên để bình tưới đồng & bao phân bón 3D; hàng rào tre, suối nhỏ và dãy đồi núi 3D nhiều lớp xa dần trong sương nắng thể tích. |
| **`gameplay-workbench-agent`** | `src/gameplay/` | Code vòng lặp tương tác 3D: ra vườn bấm cắt/nhổ hoa 3D vào giỏ → ra giếng múc nước & lấy phân bón tưới tái tạo khóm hoa → vào bàn xoay cắm hoa 3D theo cơ chế **Anchor-Cone + Va chạm đàn hồi 3D giữa các đầu bông** → giao đơn hàng NPC (Soft Scoring) hoặc đặt bình hoa 3D lên kệ bán tự do & chụp ảnh xóa phông đóng dấu triện, lưu `IndexedDB`. |
| **`ui-audio-qa-agent`** | `src/ui/`, `src/audio/` | Thiết kế UI giấy dó/thẻ tre tinh tế không che khuất khung hình 3D; trộn âm thanh không gian (`PositionalAudio` tiếng nước giếng, chuông gió cửa tiệm, tiếng kéo cắt cành); chạy kiểm thử trực tiếp trên trình duyệt thực để đo FPS, kiểm tra lỗi Shader/WebGL và chụp ảnh nghiệm thu từng góc camera. |

---

## 4. Lộ Trình Thực Thi 4 Đợt (4-Wave Parallel Execution)

Khi triển khai code, các Agent phối hợp theo 4 đợt (Waves) rõ ràng:

1. **Wave 0 – Nền Móng & Hợp Đồng (Coordinator thực hiện – 1 Agent):**
   - Khởi tạo project Vite + TypeScript + Three.js, khóa `src/contracts/types.ts`, dựng `GameEngine.ts` và khung `Scene` trống chạy được trên trình duyệt.
2. **Wave 1 – Xây Dựng Song Song Lõi Đồ Họa 3D AAA (4 Agent chạy đồng thời trên workspace riêng):**
   - `shader-lighting-agent` + `botanical-3d-agent` + `world-shop-agent` + `world-garden-agent` cùng chạy song song. Mỗi agent có thể export một hàm `mount...(scene)` độc lập để tự test visual ngay trên cảnh mẫu.
3. **Wave 2 – Lắp Ráp Gameplay 3D, Giao Diện & Âm Thanh (2 Agent chạy song song):**
   - `gameplay-workbench-agent` kết nối vòng lặp *Vườn & Giếng/Phân bón ↔ Bàn cắm hoa 3D ↔ Đơn hàng & Kệ trưng bày*.
   - `ui-audio-qa-agent` hoàn thiện giao diện Sổ tay hoa, phiếu đơn hàng, Lookbook và âm thanh ASMR.
4. **Wave 3 – Hội Tụ, Đánh Bóng Thị Giác AAA & Nghiệm Thu Trình Duyệt (Toàn đội / Browser QA):**
   - Coordinator hợp nhất toàn bộ các nhánh, cân chỉnh ánh sáng Sáng – Trưa – Hoàng hôn – Tối, tinh chỉnh Post-Processing, kiểm tra hiệu năng 60 FPS và dùng **Browser Agent** mở game thật chụp ảnh nghiệm thu cả 3 góc nhìn (`SHOP_VIEW`, `GARDEN_VIEW`, `WORKBENCH_VIEW`).

---

## 5. Bộ Tiêu Chí Nghiệm Thu Chất Lượng Hình Ảnh 3D AAA (Visual Quality Gates)

Không một nhánh code nào được coi là hoàn thành nếu vi phạm bất kỳ quy tắc nào sau đây:
- [ ] **100% Pure 3D Geometry:** Không có bất kỳ bông hoa, chiếc lá, bình gốm, giếng nước hay rặng đồi nào là tấm ảnh 2D phẳng (flat sprite/billboard). Xoay camera 360° quanh bình hoa trên bàn cắm phải thấy rõ độ dày, độ khum 3 chiều của từng tầng cánh hoa.
- [ ] **Chiều sâu đa lớp (Multi-Layered Scene Depth):** Mọi góc camera đều phải có đủ **5 tầng không gian 3D thật**: *Tiền cảnh mờ nhẹ (Foreground framing) → Vùng tương tác chính chi tiết cao → Trung cảnh kiến trúc/vườn → Hậu cảnh đồi cây 3D → Tầng khí quyển (sương nắng thể tích, mây 3D, hạt bụi nắng & cánh hoa bay)*.
- [ ] **Ánh sáng & Vật liệu sống động:** Phải có bóng đổ mềm thời gian thực (`PCFSoftShadowMap`), bóng lá đung đưa (Gobo), luồng nắng thể tích xuyên cửa sổ (God Rays), khe tối tiếp xúc (`GTAO`/`SSAO`), ánh sáng xuyên cánh hoa (SSS), độ bóng men sứ (`clearcoat`) trên bình gốm và mặt nước khúc xạ ở giếng đá.
- [ ] **Giữ trọn hồn hội họa tươi sáng:** Vùng tối trong trẻo màu trà lam/nâu ấm (không đen kịt), viền nét bút lông mực nâu tinh tế theo độ cong khối 3D và hạt vân giấy dó siêu mịn ở tầng hậu kỳ cuối.

> **Gợi ý lệnh khi bạn muốn bắt đầu code:**  
> Bạn có thể gõ `/swarm` (hoặc yêu cầu trực tiếp *"Hãy bắt đầu code dự án theo kế hoạch đa agent trong `docs/multi-agent-swarm-plan.md`"*), hệ thống sẽ tự động chia đội ngũ Agent theo đúng bản thiết kế này để triển khai!
