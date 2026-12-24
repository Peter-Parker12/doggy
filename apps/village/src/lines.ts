/** Everything people and dogs say. Keep it short: bubbles are read while running. */
export const L = {
  startle: ['Ối giời ơi!', 'Hú hồn!', 'Con chó này!', 'Giật cả mình!', 'Ôi mẹ ơi!', 'Tim tao!', 'Sủa gì mà ghê!'],
  chase: ['Đứng lại!', 'Mày chết với tao!', 'Chó nhà ai đây?', 'Dép đâu rồi!', 'Bắt nó!', 'Trả đây!'],
  giveUp: ['Thôi, bỏ đi...', 'Tha cho mày lần này.', 'Mệt quá, về.', 'Mai tao tính sổ.'],
  slip: ['Á á á!', 'Ôi cái lưng!', 'Đứa nào ị đây?!', 'Vừa mới giặt quần!'],
  caught: ['Cho mày chừa!', 'Ăn chổi này!', 'Bắt được rồi nhé!'],
  beg: ['Rồi rồi, đây con.', 'Nhìn mắt nó thương chưa.', 'Ăn đi, đừng nói ai nhé.', 'Ngoan, cho miếng này.'],
  begNo: ['Hết rồi, nhìn cũng thế thôi.', 'Vừa ăn xong còn gì!', 'Đi chỗ khác chơi.', 'Mày lại đến à?'],
  leg: ['Ơ... trời mưa à?', 'Quần tao!', 'Ấm ấm... Ối giời!'],
  chorus: ['Im hết đi!', 'Trưa không cho ai ngủ!', 'Cả xóm loạn rồi!', 'Lại con Mực!'],
  driver: ['Bin bin! Dậy đi!', 'Ngủ thế à?', 'Chó nhà ai nằm đây?', 'Tránh ra bố trẻ ơi!', 'Gâu gì mà gâu!'],
  driverPass: ['Chịu mày luôn.', 'Thôi anh né em.', 'Đường nhà mày chắc.', 'Đại ca nằm nghỉ ạ.'],
  rival: ['Đất này của tao.', 'Tè đè lên nhé!', 'Hôi quá, để tao sửa.'],
  rivalRun: ['Ẳng! Tao đi, tao đi!', 'Đại ca tha em!', 'Đùa tí thôi mà!'],
  lu: ['Khò...', 'Già rồi, để yên.', 'Sủa nhỏ thôi cháu.'],
  sleep: ['Khò khò...', 'Mơ thấy đùi gà...', 'Zzz...'],
  dirty: ['Eo! Nó vừa liếm mông xong!', 'Tởm quá, rửa mặt ngay!', 'Mồm gì mà hôi thế!'],
  wet: ['Thôi, ướt hết rồi!', 'Đủ rồi, đủ rồi!', 'Nước dãi không à!'],
  mercy: ['Thôi... nhìn thế ai nỡ đánh.', 'Rồi rồi, tha! Tha!', 'Ơ kìa, nhột! Bỏ qua đấy.'],
  noMercy: ['Đừng hòng chiêu đấy!', 'Lần này không ăn thua!'],
  groom: ['Đẹp trai rồi.', 'Vệ sinh cá nhân tí.', 'Sạch bong.', 'Ai nhìn gì?'],
  poop: ['Đừng nhìn tao.', 'Quay đi chỗ khác.', 'Riêng tư chút coi.'],
};
export const VEN: Record<string, string> = { an: 'Đói thì về bát cơm bà Nụ.', nhay: 'Phi lấy đà rồi hẵng nhảy, đồ lùn!', dat: 'Tè cột nào cũng được, xe SH thì sang hơn.', sua: 'Sủa phải có nhịp chứ!', liem: 'Bị rượt mà liếm kịp là được tha đấy.', gio: 'Nhà ông trưởng đang có cỗ kìa. Kẹt thì nhảy tường mà chạy.', min: 'Mìn đặt giữa ngõ là chuẩn.', duong: 'Nằm giữa đường oách lắm.', hen: 'Tối nay ra đình nhé!' };
export const RANKS: [number, string][] = [[0, 'Chó vô danh'], [18, 'Chó có tiếng'], [38, 'Chó đầu ngõ'], [60, 'Chó gộc'], [82, 'Đại ca xóm']];
export const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
