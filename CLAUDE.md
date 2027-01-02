# Doggy

Game web 3D hài, người chơi nhập vai một chú chó Việt đi từ xóm quê lên phố, ra đảo, lên núi. Chủ dự án: Paul. Quân viết phần online ban đầu (`apps/client`, `apps/server`, `packages/shared`). Nói chuyện với Paul bằng tiếng Việt, xưng em, gọi anh, ngắn gọn, ít thuật ngữ.

Kế hoạch đầy đủ đã duyệt ngày 24/12/2026: https://claude.ai/artifact/GBQhQNtGpvq2ECj1z577DB (riêng tư, cần tài khoản của Paul).
Bản chơi thử đang chạy: https://claude.ai/artifact/KV8XbXBvwCaov3cJyxg1Bp
Bản thử chơi chung (riêng tư, có quyền `room`): https://claude.ai/artifact/S5LUkAUUDv7FKHhqAjJrTu

## Đang ở đâu

Giai đoạn 2 đã làm xong phần code (ngày 25/12/2026), **chờ Paul cho người lạ chơi thử hết map trên điện thoại thật**. Cùng ngày Paul bảo làm luôn map Sài Gòn: đã có map 2 chơi một mình trong `apps/village` (nhánh `claude/project-thread-9b3qzu`), phần chơi chung làm ngày 26/12 (nhánh `claude/project-thread-ca8ky8`, xem `net.ts` và `pals.ts`), mẫu tham khảo của Paul là https://birdculturegame.com/ (một map rộng, tối đa 24 người, không chat). Ngày 26/12/2026 theo lời Paul, bốn map còn lại cũng đã làm xong phần code (nhánh `claude/project-thread-lnavym`): cả sáu map chơi một mình được từ đầu tới cảnh cứu Vện. Cùng ngày thêm map 7 "Quận 1 rộng" để chơi chung (nhánh `claude/project-thread-ca8ky8`), vì Paul muốn map rộng như birdculture; sáu map cũ giữ nguyên. **Chưa map nào có người chơi thử trên điện thoại thật.** Nên nhờ người địa phương đọc lời thoại map 5 và 6.

| Giai đoạn | Nội dung | Cổng duyệt |
|---|---|---|
| 1. Bản chơi thử | Map Xóm quê thu nhỏ, chó Mực, điều khiển cảm ứng | Paul chơi 5 phút trên điện thoại và thấy buồn cười |
| 2. Map 1 hoàn chỉnh | Cắn nhau, trông nhà ban đêm, tán gái, trùm ngỗng đầu làng | Người lạ tự chơi hết map không cần hướng dẫn |
| 3. Sài Gòn và online | Rút gọn map của Quân thành một khu hẻm, bật lại multiplayer | Hai điện thoại chơi chung ổn định |
| 4. Bốn map còn lại | Làng chài miền Trung, Phú Quốc, Tây Nguyên, núi đá phía Bắc | Từng map qua cổng như giai đoạn 2 |
| 5. Phát hành | Đo lường, bán quảng cáo tiệm thú cưng, pháp lý | Có ý kiến luật sư |

Chưa qua cổng thì chưa làm giai đoạn sau.

**Còn treo:** độ mượt và âm thanh trên máy thật chưa ai kiểm tra. Bên phải đã có bảy nút, hết chỗ: nút Cắn là nút vàng tự đổi khi đứng gần đối thủ hoặc khách ban đêm, Paul chưa duyệt cách này.

## Lệnh

```bash
pnpm install
pnpm --filter @dog/village dev        # http://localhost:5173, điện thoại cùng Wi-Fi mở địa chỉ Network
pnpm --filter @dog/village typecheck
pnpm --filter @dog/village build      # ra đúng một file apps/village/dist/index.html
pnpm --filter @dog/village playtest   # build trước; tự chơi bằng Chrome, chụp ảnh vào playtest/shots (ONLY=phase2, saigon, langchai, phuquoc, taynguyen, dongvan hoặc quanmot để chạy riêng một phần; thêm LOOK=1 với map 3 tới 6 thì chỉ chụp cảnh)
```

Sau mỗi thay đổi: typecheck, build, playtest, rồi **mở ảnh ra xem**. Lỗi ở game này chủ yếu nhìn mới thấy. Đồng hồ trong playtest chạy bằng tay qua `__doggy.run(giây)`, nên đừng dùng `setTimeout` cho luật chơi.

`pnpm test` có một bài (`keeps every collider inside the map`) hay quá 5 giây trên máy chậm. Bài đó có từ trước, không liên quan `apps/village`.

## Bản đồ code (`apps/village/src`)

- `game.ts`: luật chơi, nhiệm vụ (`missions`, mỗi cái có `id`), người, xe, cốt truyện, camera. Mốc quan trọng: `context()` quyết định nút vàng, `stepAct()` chạy từng hành động, `stepMan()` là hành vi người, `stepFoe()` là đánh nhau (Vàng, ngỗng), `cheer()` và `love` là tán Bông, `stepGuard()` và `react()` là trông nhà ban đêm, `enter()` dựng cảnh cho nhiệm vụ. Hẹn giờ trong luật chơi dùng `later()`.
- `world.ts`: dựng xóm, va chạm (`boxes`, `rounds`, có chiều cao để nhảy qua hoặc đứng lên), chỗ tè được (`marks`), khoét vật chắn (`cutaway`).
- `build.ts`: gộp khối tĩnh thành vài lệnh vẽ. `rig.ts`, `anim.ts`: chó và người, mỗi nhân vật một lệnh vẽ, dáng tạo bằng công thức.
- `lines.ts`: toàn bộ lời thoại. `ads.json`: bốn biển quảng cáo mỗi map.
- `hem.ts`, `hemworld.ts`: map 2 Hẻm Sài Gòn. `class Hem extends Game`, chỉ ghi đè chỗ khác map 1 (`place`, `cast`, `traffic`, `jobs`, `stepBike`...). Hàm dựng của `Game` gọi các hàm này, nên trường của `Hem` phải `declare` và gán trong `cast()`. `hides` là xe chui gầm được, `Box.low` cho phép chui. Lưu game nhớ người (`men`) và chỗ tè (`marks`) theo số thứ tự: thêm mới thì thêm vào cuối.
- `landmarks.ts`: biểu tượng Sài Gòn quanh quảng trường bên kia đường. Vòng vàng chụp hình là `SPOTS` (`hemworld.ts`); `card` trong `hem.ts` là lúc camera rời chó (bưu thiếp, ảnh cưới, cảnh bay mở đầu).
- `maps.ts`: danh sách bảy map (tên, nút, chó dẫn đường), màn hình chọn map lấy từ đây.
- `tour.ts`: `abstract class Tour extends Game`, khung chung của map 3 tới 6 (chào chó dẫn đường, ngửi, hú, đi theo Mực, bạn bè xông vào trùm, cảnh kết). Trường của lớp con cũng phải `declare` và gán trong `cast()`. `kit.ts`: đồ dựng cảnh dùng chung (địa hình, biển, nhà, thuyền, biển hiệu).
- `langchai.ts` (ngửi mùi, sóng, mèo), `phuquoc.ts` (bơi, đào, lặn), `taynguyen.ts` (hú, dẫn bầy, trùm heo rừng), `dongvan.ts` (leo đá, chịu rét, vách đứng chặn đường, trùm trộm chó, cứu Vện). Bài chơi thử của bốn map này ở `playtest/maps.mjs`.
- Mỗi lần tải trang chỉ dựng một map (`savedMap`, `goTo`, khoá `doggy.map`).
- `quanmotworld.ts`, `quanmot.ts`: map 7 Quận 1 rộng (310 × 470 m), làm để chơi chung, một phòng 16 người (`ROOM` trong `maps.ts` và `VillageRoom.ts` phải khớp nhau), không có cảnh kết. Phố là bảng `DOWN`, `ACROSS`; mặt nhà vẽ trên một tấm ảnh duy nhất (`sheet`). Vì quá rộng nên: thành phố chia ô 64 m và ẩn ô xa (`FAR`), chỉ vẽ vài người gần nhất (`thin`), bóng nắng và vòm trời đi theo Mực, khách bộ hành và xe hết đường thì xuất hiện lại gần Mực (`stroll`, `ride`).
- `net.ts`, `pals.ts`: chơi chung. Chỉ gửi trạng thái chó của mình (`myState`) và vài việc nó vừa làm (`tell`: sủa, liếm, cắn, chiếm cột); mọi thứ nhận về là dữ liệu lạ, phải kẹp số và cắt chữ trong `Pal.hear`. Chó người khác nằm trong `dogs`, nhận ra bằng `id` khác rỗng. `pals.ts` import `game.ts`, nên `game.ts` chỉ được `import type` từ nó. Server: `apps/server/src/VillageRoom.ts`. Thử bằng `playtest:together`.
- `quests.ts`: hai hệ nhiệm vụ. **Cốt truyện** = các `Mission` trong `jobs()` của từng map, làm lần lượt, cộng vài bước thêm trong `STORY` (chen vào sau một mission có sẵn, đếm bằng `Game.event`). **Việc vặt** = `sideQuests()`, mở hết từ đầu, làm thứ tự nào cũng được, sinh từ người, chó, địa điểm của map cộng danh sách viết tay trong `HERE`. `Game.event(loại, x, z, tên)` là nơi duy nhất báo "Mực vừa làm gì" (chào, liếm, xin, sủa, ăn, tè, ngủ, ...). Lưu trong `sq` của file save; `id` đã phát hành thì đừng đổi. Màn hình điện thoại xem ở nút "Nhiệm vụ" trong màn nghỉ; màn lớn có bảng `#quests` dưới thẻ việc.
- `story.ts`: chặng truyện giữa các map (thẻ "Chặng N" khi tới map mới từ map trước). `scores.ts`: bảng điểm trên máy, từng map và tổng. `runner.ts`: cảnh người bắt chó rượt là một màn chơi riêng (chạy ngang, nhảy và cúi), `catchers.ts` gọi `runChase`. `towers.ts`: khu tháp phía đông map 2.
- `ui.ts`, `input.ts`, `minimap.ts`, `audio.ts` (âm thanh tổng hợp, không có file), `style.css`.

## Quy tắc đã chốt với Paul

- **Điện thoại trước.** Dưới 150.000 tam giác và 100 lệnh vẽ mỗi khung hình. Không tải thêm file ngoài. Nút phải bấm được ở màn hình rộng 360 px, cả dọc lẫn ngang.
- **Hai góc nhìn:** nhìn từ sau thì camera **khoá cứng**, không tự xoay, không zoom, không rung (`CHASE`); FPS nhìn từ mắt chó (`stepEye`). Hai góc lái giống nhau.
- **Đừng làm mất tiến trình đã lưu.** Khoá `doggy.xomque.v1` (map 1), `doggy.saigon.v1` (map 2) và `doggy.<id map>.v1` (map 3 tới 6) lưu theo `id` nhiệm vụ, danh sách việc đã xong nằm trong `did`. Thêm nhiệm vụ thì đặt `id` mới, đừng đổi `id` cũ.
- **Hài nhưng không tục:** tán gái chỉ ám chỉ (bụi rơm rung, tim bay, bà chủ xách chổi), không vẽ cảnh thật. Không máu me, không có cảnh chó bị hại, kể cả bọn trộm chó.
- **Nhân vật riêng.** Không dùng tên, hình, lời thoại của series "8 Lạng Nửa Cân"; chỉ lấy tinh thần chó quê lên phố.
- **Mỗi vùng một kiểu chó:** tập tính, tuyệt chiêu và nhiệm vụ viết riêng, không sinh từ khuôn mẫu. Map dựng theo địa điểm thật (map 1: làng cổ Đường Lâm). Không đùa trên giọng nói hay phong tục.
- **Quảng cáo nằm trong cảnh** (biển hiệu, tiệm, nhiệm vụ tài trợ), không banner che màn hình. Thương hiệu hiện tại là hư cấu, đổi trong `ads.json`.
- **Không đụng code online của Quân** cho tới giai đoạn 3, và không gộp vào `main` khi Quân chưa xem.
- Bản online nhiều khả năng thuộc loại G1 theo Nghị định 147/2024: cần luật sư trước khi phát hành công khai.

## GitHub

Nhánh `xom-que-giai-doan-1` chưa đẩy lên `Peter-Parker12/doggy`. Paul nói việc này tính sau: hỏi trước khi push. Tài khoản GitHub của Paul (`nguyenhoangphu192`) cần được Quân thêm quyền ghi.
