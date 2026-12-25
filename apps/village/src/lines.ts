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
  vangStart: ['Đất này tao tè từ bé!', 'Muốn gì? Ra đây!', 'Mày gầy như que củi mà đòi!'],
  gooseStart: ['Quác! Vé vào làng đâu?', 'Tao gác cổng này ba đời rồi!', 'Quạc! Chó con đi chỗ khác!'],
  goose: ['Quác. Đi đứng cẩn thận.', 'Nhìn gì? Quác!', 'Cổng này của tao.'],
  gooseLost: ['Quác... đại ca đi thong thả ạ.', 'Em trông cổng hộ đại ca.', 'Đại ca khoẻ không ạ?'],
  foeHit: ['Cho mày biết tay!', 'Đau chưa?', 'Dễ ợt!'],
  foeWin: ['Về bú mẹ đi!', 'Lần sau nhớ đi vòng nhé!', 'Tưởng thế nào!'],
  foeBored: ['Ơ, chạy à?', 'Nhát như cáy!'],
  bong: ['Hôm nay gió mát anh nhỉ.', 'Bà Lụa khó tính lắm đấy.', 'Lông em mới chải, đừng động vào.'],
  rude: ['Vô duyên!', 'Trước mặt con gái mà thế à?', 'Eo ôi!'],
  ga: ['Cục tác! Thóc ngon!', 'Cục cục... có mỗi con chó.', 'Ăn nhanh lên chị em!'],
  poop: ['Đừng nhìn tao.', 'Quay đi chỗ khác.', 'Riêng tư chút coi.'],
};
export const VEN: Record<string, string> = { an: 'Đói thì về bát cơm bà Nụ.', nhay: 'Phi lấy đà rồi hẵng nhảy, đồ lùn!', dat: 'Tè cột nào cũng được, xe SH thì sang hơn.', sua: 'Sủa phải có nhịp chứ!', liem: 'Bị rượt mà liếm kịp là được tha đấy.', can: 'Nó gừ là sắp lao đấy. Né cái đã rồi hẵng cắn!', ga: 'Gà sợ nhất là chó phi thẳng vào mặt.', tan: 'Bông nhà bà Lụa xinh nhỉ. Mày hôi thế, ai thèm?', ngong: 'Con ngỗng ấy đuổi tao ba vòng làng rồi. Nhử nó giẫm mìn xem!', trong: 'Đêm nay lạ lắm, tao nghe mùi xúc xích.', gio: 'Nhà ông trưởng đang có cỗ kìa. Kẹt thì nhảy tường mà chạy.', min: 'Mìn đặt giữa ngõ là chuẩn.', duong: 'Nằm giữa đường oách lắm.', hen: 'Tối nay ra đình nhé!' };
/** What Bông asks for, step by step, and what she says when she gets it. */
export const BONG = ['', 'Anh nhảy có cao không?', 'Anh hát em nghe đi, ba nhịp thôi.', 'Anh hơi hôi. Tắm đi đã.', 'Đến nhà con gái mà đi tay không à?', 'Ơ, anh Vàng cũng đến...', 'Ra sau đống rơm em bảo cái này.'];
export const BONG_YES = ['', 'Ối, cao thế!', 'Giọng khàn khàn, nghe cũng hay.', 'Giờ thì thơm rồi đấy.'];
/** Night visitors. ship = delivery (one bark), khach = family (lick, or let in), trom = thief (bite, or three barks). */
export const NIGHT: { who: number; kind: 'ship' | 'khach' | 'trom'; say: string[] }[] = [
  { who: 0, kind: 'ship', say: ['Bà Nụ ơi, có đơn!', 'Ship bánh đa đây ạ!'] },
  { who: 1, kind: 'trom', say: ['Suỵt... cún ngoan nào...', 'Nhà này ngủ hết rồi, ngon.'] },
  { who: 2, kind: 'khach', say: ['Ông thông gia đây, sang chơi muộn tí.', 'Có hộp bánh biếu bà đây.'] },
  { who: 3, kind: 'trom', say: ['Giao... giao hàng... cho ai cũng được.', 'Đơn này khỏi cần ký... suỵt.'] },
  { who: 0, kind: 'ship', say: ['Lại em đây, lúc nãy giao thiếu mắm tôm!', 'Bà ơi, còn một gói nữa!'] },
  { who: 1, kind: 'trom', say: ['Xúc xích này, theo anh lên phố không?', 'Ngoan, chui vào bao nào...'] },
];
export const RANKS: [number, string][] = [[0, 'Chó vô danh'], [18, 'Chó có tiếng'], [38, 'Chó đầu ngõ'], [60, 'Chó gộc'], [82, 'Đại ca xóm']];
export const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
