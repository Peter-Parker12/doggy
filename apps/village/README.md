# Doggy: bảy map, chơi một mình hoặc chơi chung (bản chơi thử)

Game web 3D, thiết kế cho điện thoại trước. Build ra đúng một file `dist/index.html`; chơi một mình thì không cần server.

```bash
pnpm install
pnpm --filter @dog/village dev      # mở bằng điện thoại cùng Wi-Fi qua địa chỉ Network
pnpm --filter @dog/village build    # ra apps/village/dist/index.html
pnpm --filter @dog/village playtest # tự chơi thử bằng Chrome, ảnh ở playtest/shots
```

| File | Việc |
|---|---|
| `src/world.ts` | Dựng xóm (mẫu Đường Lâm), va chạm, các chỗ tè được (`marks`) |
| `src/build.ts` | Gộp mọi khối tĩnh thành vài lệnh vẽ, ảnh đá ong / ngói / gạch vẽ bằng code |
| `src/rig.ts`, `src/anim.ts` | Chó và người: mỗi nhân vật là một lưới có xương, một lệnh vẽ |
| `src/game.ts` | Luật chơi chung và map 1: nhiệm vụ, người, xe, cốt truyện, camera |
| `src/hemworld.ts`, `src/hem.ts` | Map 2: dựng khu hẻm Bàn Cờ; người, chó, nhiệm vụ, chui gầm xe, xe cộ, chú Lưới, trùm Sẹo |
| `src/landmarks.ts` | Chợ Bến Thành, Nhà thờ Đức Bà, Bưu điện, Bitexco, Landmark 81 (thu nhỏ, gom quanh một quảng trường) |
| `src/maps.ts` | Danh sách bảy map và màn hình chọn map |
| `src/tour.ts`, `src/kit.ts` | Khung luật chơi và đồ dựng cảnh dùng chung cho map 3 tới 6 |
| `src/langchai.ts`, `src/phuquoc.ts`, `src/taynguyen.ts`, `src/dongvan.ts` | Map 3 tới 6: cảnh, người, nhiệm vụ, trùm |
| `src/lines.ts` | Lời thoại map 1 và 2 (map 3 tới 6 nằm trong file của từng map) |
| `src/quanmot.ts`, `src/quanmotworld.ts` | Map 7: Quận 1 rộng, làm để chơi chung, tối đa 16 người một phòng |
| `src/net.ts`, `src/pals.ts` | Chơi chung: đường truyền, và chó của người khác |
| `src/ads.json` | Bốn vị trí biển quảng cáo mỗi map: đổi chữ và màu ở đây |
| `src/minimap.ts` | Bản đồ nhỏ và bản đồ cả xóm |
| `src/input.ts`, `src/ui.ts`, `src/style.css` | Cảm ứng, bàn phím, giao diện |

**Giới hạn mỗi khung hình:** dưới 150.000 tam giác và 100 lệnh vẽ. Góc nặng nhất đo được khoảng 145.000 và 86 (map 2, ban đêm).
Xem số thật trong console: `__doggy.draw()`.

**Hai góc nhìn** (nút con mắt hoặc phím V): `CHASE` trong `src/game.ts` là vị trí camera khoá cứng sau lưng; `stepEye` là góc nhìn thứ nhất. Vật chắn giữa camera và chó được khoét ra bằng shader (`cutaway` trong `src/world.ts`).

**Chơi chung.** Mỗi máy gửi 10 lần một giây trạng thái con chó của mình (`Game.myState`), các máy khác vẽ lại từ đó. Người, xe, gà và nhiệm vụ là của riêng từng máy, không đồng bộ. Trang đăng trên claude.ai dùng `room` của trang (phải khai báo quyền `room`, người xem phải đăng nhập và được chia sẻ); mở từ server của game thì dùng `apps/server/src/VillageRoom.ts` (tối đa 8 chó mỗi phòng, mỗi map một phòng).

```bash
pnpm --filter @dog/server dev               # chạy cùng lúc với village dev để thử hai điện thoại chung Wi-Fi
pnpm --filter @dog/village playtest:together # build trước; ba người chơi thử qua server thật
```
