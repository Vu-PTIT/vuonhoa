# FlowerLy

Game Three.js về một tiệm hoa nhỏ nhìn ra vườn. Trên đồng cỏ liền mạch có 80 loài tương ứng với danh mục hoa, cành, quả và lá trong docs. Hoa dại trắng và cỏ xen kẽ là lớp cảnh quan. Các loài thu hoạch được sẽ hiện tên khi đưa tâm ngắm tới gần. Tên Việt, Anh, tên khoa học và số thứ tự lấy từ chính bảng Markdown. Bình trên quầy thể hiện tác phẩm đang cắm của người chơi.

## Mở game

Nhấp đúp vào `dist/FlowerLy.html` sau khi dựng dự án. Tệp này đã chứa cả Three.js và dữ liệu ánh sáng, có thể chép riêng sang máy khác. Dùng Chrome hoặc Edge có WebGL 2. Mỗi hồ sơ trình duyệt có bản lưu IndexedDB riêng trên từng tên miền. Người mới bắt đầu với bình trống. Quay lại bằng cùng trình duyệt và địa chỉ để chơi tiếp. Game chưa đồng bộ giữa các thiết bị. Mở từ localhost và mở tệp trực tiếp có vùng lưu khác nhau.

Để phát triển với Node.js 22.12 trở lên, chạy các lệnh sau trong thư mục dự án.

```sh
npm ci
npm run dev
```

Mở địa chỉ do Vite in ra. Khi mở game, bạn đứng giữa đồng hoa. Thêm `#shop` hoặc `#work` sau đường dẫn để vào thẳng tiệm hay bàn cắm. Nhấn **H** để ẩn hoặc hiện giao diện khi ngắm cảnh.

## Đi bộ ở góc nhìn thứ nhất

- Dùng **W A S D** để di chuyển, giữ **Shift** để chạy. Kéo chuột hoặc dùng phím mũi tên để nhìn. Nhấn **F** để bật chế độ nhìn theo chuột khi trình duyệt hỗ trợ, **Esc** để thả chuột.
- Đưa tâm ngắm vào vật thể và nhấn **E**, hoặc nhấp trực tiếp vào khóm hoa, giếng, kệ hay bàn cắm. Trên điện thoại dùng cần bên trái, vuốt để nhìn và chạm vào lời nhắc để tương tác.
- Đi theo đường đá từ vườn qua cửa chính vào thẳng quầy. Bàn cắm nằm ngoài vườn bên trái khi nhìn vào tiệm. Chạm bàn hoặc chọn **Bản đồ → Bàn cắm**. Dùng **× Thoát** hoặc **Esc** để quay lại đúng vị trí cũ và giữ bình đang cắm.
- **Bản đồ** đánh số 1–80 theo đúng tài liệu. Chọn một số để đến khóm hoa. **Sổ tay** tìm được cả tên không dấu, tên tiếng Anh và tên khoa học. Bốn khu lần lượt là Vườn hương (1–20), Vườn nắng (21–40), Vườn gió (41–60), Vườn nhiệt đới (61–80).
- Tất cả các khóm hoa có thể thu hoạch ngay. 68 loài mới bắt đầu với giỏ rỗng. Tiến trình cũ được bổ sung các khóm hoa còn thiếu khi mở lại với cùng địa chỉ và cùng hồ sơ trình duyệt.

## Nhiệm vụ ngoài vườn và các con vật

Chị Mận, Ông Lâm và Em Bông lần lượt đi dạo quanh vườn và dừng khi bạn đến gần. Đưa tâm ngắm vào người đang vẫy tay rồi nhấn **E**, hoặc chạm vào nhân vật hay bảng tên. Chọn **Nhận nhiệm vụ**. Có sáu việc luân phiên, gồm cắt đúng loài, tưới, bón phân và chào một con vật. Chỉ những hành động thành công sau khi nhận việc mới tính vào tiến độ. Bạn giữ lại các cành đã cắt.

Mở **Nhiệm vụ** (biểu tượng lá cờ) để xem tiến độ. Chọn **Gặp…** nếu đang ở xa để đến chỗ người giao việc khi cần nhận việc hoặc nhận xu. Người kế tiếp xuất hiện ở cổng phía bắc khi người trước đi về. Nhiệm vụ được lưu riêng với đơn hoa trong tiệm.

Ngoài vườn có 5 mèo, 5 chó, 8 thỏ và 10 chim. Mỗi con tự đi lại và nghỉ ngơi. Mèo rửa mặt, chó đánh hơi, thỏ gặm cỏ và chim sà xuống kiếm ăn. Đến gần rồi chạm hoặc ngắm và nhấn **E** để chào. Nếu chim đang bay, hãy đợi chúng đậu xuống.

## Một ngày trong tiệm

1. Khách đi từ **Bản đồ → Cổng vườn** đến quầy qua cửa chính. Chạm tên khách hoặc mở **Đơn hoa** để xem thư và nhận đơn. Có 32 đơn luân phiên. Hướng dẫn tự hiện trong đơn đầu tiên. Dùng dấu × để bỏ qua hoặc vào **Cài đặt → Hướng dẫn làm đơn hoa** để mở lại.
2. Ở **Đồng hoa**, bấm trực tiếp lên khóm hoa để cắt một cành. **Sổ tay** giúp tìm đúng loài. Kéo nền để đổi góc nhìn, lăn chuột để thu phóng.
3. Chạm vào giếng để múc ba lượt nước. Chọn **Tưới** và bấm khóm vừa cắt. Hoa sẽ tự nở sau 22–44 giây hoặc khi sang sáng hôm sau. Chọn **Bón** khi khóm đã được tưới để nhận sáu cành ngay. Mua thêm phân ở biểu tượng bao phân phía trên.
4. Khi vào **Bàn cắm**, phần hướng dẫn tự ẩn. Nếu đã nhận đơn, **Theo đơn** chỉ hiện những loại khách cần. Chọn **Trong giỏ** để lật trang. Số ở góc mỗi ô là số cành còn trong giỏ. Nhấn hoặc kéo cành để cắm. Kéo bông để di chuyển, kéo nền để xoay bàn. Trên máy tính, giỏ hoa nằm bên trái. Bảng bên phải cho phép đổi bình, giấy gói và chỉnh cành đang chọn. Trên điện thoại, bấm **Chỉnh** để mở bảng này và bấm mũi tên bên giỏ để thu gọn. Bấm **Lưu ảnh** để tải ảnh PNG đóng dấu FlowerLy.
5. Xem số cành đã cắm và số cần có ở giỏ hoa. Đơn Cô Mai cần đúng 3 cành hồng và 2 cành baby. Bình ban đầu trống. Hái thêm một cành hồng rồi cắm đủ 5 cành theo đơn. Chạm bảng đếm để xem phần thừa, thiếu hoặc tìm khóm cần hái. Chỉ khi đúng từng loại và số cành mới có thể chọn **Giao hoa** và xác nhận. Bạn vẫn có thể **Trưng kệ** bình tự do. Kệ có hai chỗ. Từ **Kệ hoa** có thể bán hoặc đổi tác phẩm trên kệ với bình đang cắm.
6. Chạm biểu tượng ngày để chuyển sáng, chiều và tối. Nút tùy chỉnh cung cấp ba mức chất lượng. Nếu máy yếu, hãy thử **Gọn nhẹ**.

## Kiểm tra và đóng gói

- `npm run build` kiểm tra TypeScript, tạo bản web trong dist và tệp HTML độc lập.
- `npm test` chạy Playwright Core trên Chrome cài sẵn. Cần chạy máy chủ phát triển trước hoặc đặt biến môi trường GAME_URL trỏ đến bản đã dựng. Bài thử dùng hồ sơ trình duyệt riêng.
- `npm run test:garden` kiểm tra mô hình, lối đi, va chạm, dữ liệu lưu và thu hoạch cả 80 loài trên máy chủ phát triển.
- `npm run test:life` kiểm tra nhận việc, lưu tiến độ, đổi người giao việc, phần thưởng và mô phỏng hoạt động của 28 con vật trên máy chủ phát triển.
- `npm run bake` tính lại dữ liệu ánh sáng public/rose.bin sau khi thay đổi lưới tác phẩm Hồng Nhung trong src/flowers/heritage.mjs. Sau đó dựng lại dự án.
- Các mô hình hoa trong vườn và bàn cắm được tạo từ src/flowers/plant.ts và src/flowers/forms.ts. Thông số và màu từng loài nằm trong src/flowers/profiles.ts. Shader hậu kỳ nằm trong src/rendering/engine.ts. Luật chơi và dữ liệu lưu nằm trong src/gameplay/state.ts.

## Cảnh quan
Ánh sáng trực tiếp, màu trời và bóng cây dùng cùng một hướng nắng. Ở mức **Cao** và **Tối đa**, game lấy mẫu bản đồ bóng giữa máy quay và cảnh vật để tạo tia nắng trong sương. **Gọn nhẹ** bỏ bước này và vẫn giữ bóng đổ trên mặt đất. Rừng thông nằm ngoài vùng đi bộ. Đường đất và các phiến đá dẫn từ tiệm tới giếng chỉ thay đổi phần hiển thị.

Cây, cỏ và hoa dùng chung chuyển động gió trong `src/rendering/breeze.ts`. Mật độ tán được tính khi dựng cảnh trong `src/world/canopyLight.ts`. Các hàng ngói trong `src/world/slate.ts` dùng chung một lưới. Nước giếng mô phỏng phản xạ trời, mái che và gàu bằng công thức gần đúng.

Cỏ, hoa dại, đá và cánh hoa trong gió được dựng bằng hình học 3D trong `src/world/meadow.ts`. Mây, sương và bốn lớp núi do `src/world/horizon.ts` tạo. Cỏ và hoa được chia thành vùng để GPU chỉ vẽ các vùng trong tầm nhìn và giảm mật độ ở xa. Địa hình trong `src/world/plan.ts` quyết định cả độ cao máy quay và gốc cây. Đèn, dây leo và men bình nằm trong `src/world/craft.ts`.

### Chất lượng khi nhìn gần

Chọn **Cài đặt → Tối đa** để tăng độ phân giải kết xuất lên đến 2 lần mỗi chiều trong giới hạn 8,29 triệu điểm ảnh. Nếu di chuyển không mượt, chọn **Cao**. Khi đi bộ, game không làm mờ hình theo khoảng cách. Sương núi và độ sâu trường ảnh nhẹ ở bàn cắm là hiệu ứng có chủ đích.

Tán đa, lá phượng và chùm hoa phượng dùng các cành, cuống, phiến lá và cánh cong trong `src/world/canopy.ts`. Đá và thân cây nằm trong `src/world/trees.ts` và `src/world/meadow.ts`. Lớp bóng tiếp xúc của tán cây và đá lấy từ `src/rendering/occlusion.ts`. Mô hình gần của hoa dại có nhị và cánh gấp. Cả hoa và lá của 80 loài đổi mức chi tiết theo khoảng cách.

## Giới hạn bản chơi thử

Game chuyển buổi theo yêu cầu và dùng các hiệu ứng âm thanh tổng hợp. Vị trí của các con vật được khởi tạo lại khi mở game. Chưa có bốn mùa hoặc album ảnh trong game. Các loài được cách điệu bằng nhóm hình học tham số dùng chung, với đặc điểm và màu riêng. Hậu kỳ dùng bóng tiếp xúc trong không gian màn hình, ánh sáng viền, tán xạ gần đúng, làm mờ theo chiều sâu và hạt màu. Mức chi tiết hoa phụ thuộc khoảng cách, thiết lập đồ họa và vị trí sử dụng. Tốc độ phụ thuộc GPU và độ phân giải. Một số cánh có thể giao nhau khi nhiều cành được xếp sát hoặc chỉnh độ dài thủ công.
