# Doggy: sáu map chơi một mình (bản chơi thử)

Game web 3D, chơi một mình, thiết kế cho điện thoại trước. Không cần server: build ra đúng một file `dist/index.html`.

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
| `src/maps.ts` | Danh sách sáu map và màn hình chọn map |
| `src/tour.ts`, `src/kit.ts` | Khung luật chơi và đồ dựng cảnh dùng chung cho map 3 tới 6 |
| `src/langchai.ts`, `src/phuquoc.ts`, `src/taynguyen.ts`, `src/dongvan.ts` | Map 3 tới 6: cảnh, người, nhiệm vụ, trùm |
| `src/lines.ts` | Lời thoại map 1 và 2 (map 3 tới 6 nằm trong file của từng map) |
| `src/ads.json` | Bốn vị trí biển quảng cáo mỗi map: đổi chữ và màu ở đây |
| `src/minimap.ts` | Bản đồ nhỏ và bản đồ cả xóm |
| `src/input.ts`, `src/ui.ts`, `src/style.css` | Cảm ứng, bàn phím, giao diện |

**Giới hạn mỗi khung hình:** dưới 150.000 tam giác và 100 lệnh vẽ. Góc nặng nhất đo được khoảng 145.000 và 86 (map 2, ban đêm).
Xem số thật trong console: `__doggy.draw()`.

**Hai góc nhìn** (nút con mắt hoặc phím V): `CHASE` trong `src/game.ts` là vị trí camera khoá cứng sau lưng; `stepEye` là góc nhìn thứ nhất. Vật chắn giữa camera và chó được khoét ra bằng shader (`cutaway` trong `src/world.ts`).

**Chưa nối với phần online.** `apps/server`, `apps/client` và `packages/shared` giữ nguyên, để dành cho giai đoạn 3.
