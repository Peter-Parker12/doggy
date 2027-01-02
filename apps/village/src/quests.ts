import type { MapId } from './maps';

/**
 * Two quest systems side by side.
 *  - The story line: the scripted missions in each map's `jobs()`, one after the other (the scenes depend on it), plus a few extra
 *    "go and do something for this person" steps slipped in between them (`STORY`).
 *  - Side quests ("việc vặt"): everything else. All of them are open from the start, in any order, counted from what Mực does
 *    (`Game.note`) and saved with the game. Built here from the map's own people, places and a hand-written list.
 * Quest ids are saved: never change one that has shipped.
 */
export interface Quest { id: string; title: string; text: string; type: string; n: number; who?: string; at?: [number, number, number]; pts: number; story?: boolean; group?: string }
/** What the map has: people who can be greeted, dogs that can be licked, places worth a visit. */
export interface Roster { men: { name: string; gives: number }[]; dogs: string[]; places: [string, number, number][]; marks: number }

const q = (id: string, title: string, text: string, type: string, n = 1, pts = 60, o: { who?: string; at?: [number, number, number] } = {}): Quest => ({ id, title, text, type, n, pts, ...o });
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const pick = <T,>(a: T[], s: string) => a[hash(s) % a.length];
const kid = (n: string) => /^(Bé|Cu|Thằng|Em) /.test(n);

// ---------------------------------------------------------------- the extra story steps
/** `after` is the id of the scripted mission they follow. They open one at a time, in this order, and count only while they are the current mission. */
export const STORY: Partial<Record<MapId, (Quest & { after: string })[]>> = {
  langchai: [
    { after: 'toi', ...q('s_ngan', 'Cá nướng bà Ngần', 'Cát bảo bà Ngần cá nướng từng cho Vện ăn ké. Lại xin bà một miếng, nhân tiện hỏi thăm.', 'beg', 1, 100, { who: 'Bà Ngần cá nướng' }) },
    { after: 'toi', ...q('s_luc', 'Ông Lực đan lưới', 'Vện từng nằm ngủ cạnh đống lưới. Chào ông Lực xem ông nhớ gì.', 'greet', 1, 100, { who: 'Ông Lực đan lưới' }) },
    { after: 'thung', ...q('s_song', 'Bé Sóng thấy Vện', 'Bé Sóng hay theo Vện ra bãi. Lại chơi với bé, bé sẽ kể.', 'play', 1, 100, { who: 'Bé Sóng' }) },
    { after: 'thuyen', ...q('s_hai', 'Anh Hải đi biển', 'Anh Hải chở Vện ra tàu đêm đó. Chào anh một tiếng cho anh nhớ ra.', 'greet', 1, 100, { who: 'Anh Hải đi biển' }) },
  ],
  phuquoc: [
    { after: 'bo', ...q('s_ut', 'Cô Út nhà bè', 'Cô Út nhìn thấy mọi tàu ra vào. Bơi tới nhà bè chào cô.', 'greet', 1, 100, { who: 'Cô Út nhà bè' }) },
    { after: 'sang', ...q('s_duc', 'Anh Đực chạy ghe', 'Ghe nào chở Vện đi? Hỏi anh Đực chạy ghe.', 'greet', 1, 100, { who: 'Anh Đực chạy ghe' }) },
  ],
  taynguyen: [
    { after: 'chao', ...q('s_nhon', 'Già A Nhơn giữ lửa', 'Già làng biết hết chuyện trong rừng. Lại chào già trước khi đi tiếp.', 'greet', 1, 100, { who: 'Già A Nhơn' }) },
    { after: 'hu', ...q('s_tuan', 'Tiếng chiêng anh A Tuân', 'Tiếng chiêng vọng xa như tiếng hú. Chào anh A Tuân.', 'greet', 1, 100, { who: 'Anh A Tuân đánh chiêng' }) },
    { after: 'lac', ...q('s_mai', 'Bé Y Mai chỉ đường', 'Bé Y Mai hay theo bầy chó lên rẫy. Chơi với bé một lát.', 'play', 1, 100, { who: 'Bé Y Mai' }) },
    { after: 'bay', ...q('s_toan', 'Xe cà phê chú Toản', 'Chiếc xe chú Toản sắp lên núi phía Bắc. Chào chú để chú nhớ chừa chỗ.', 'greet', 1, 100, { who: 'Chú Toản xe tải' }) },
  ],
  dongvan: [
    { after: 'chao', ...q('s_dinh', 'Bánh ngô bà Dính', 'Người ta ngửi thấy mùi bánh ngô cách cả đèo. Lại chào bà Dính.', 'greet', 1, 100, { who: 'Bà Dính bán bánh ngô' }) },
    { after: 'leo', ...q('s_sinh', 'Anh Sính dắt ngựa', 'Ngựa anh Sính đi đèo mỗi ngày, chắc thấy xe chở lồng. Chào anh.', 'greet', 1, 100, { who: 'Anh Sính dắt ngựa' }) },
    { after: 'leo', ...q('s_kien', 'Tiếng khèn ông Chá', 'Ông Chá thổi khèn gọi mùa. Đứng nghe và chào ông.', 'greet', 1, 100, { who: 'Ông Chá thổi khèn' }) },
    { after: 'be', ...q('s_my', 'Nhà chị Mỷ', 'Xe bọn trộm hay đỗ gần nhà chị Mỷ. Chạy tới xem.', 'visit', 1, 100, { at: [14, -35, 7] }) },
  ],
};

// ---------------------------------------------------------------- side quests
/** Words that differ from map to map. */
const FLAVOR: Record<MapId, { eat: string; bark: string; where: string }> = {
  xomque: { eat: 'cơm nguội, xương, xôi, chuối', bark: 'Cả xóm nghe thấy', where: 'xóm' },
  saigon: { eat: 'cơm tấm, bánh mì, hủ tiếu', bark: 'Cả hẻm nghe thấy', where: 'hẻm' },
  langchai: { eat: 'cá khô, mực nướng, đầu tôm', bark: 'Cả bến nghe thấy', where: 'làng chài' },
  phuquoc: { eat: 'cua, ốc, cá khô, ghẹ', bark: 'Cả đảo nghe thấy', where: 'đảo' },
  taynguyen: { eat: 'cơm lam, ngô nướng, xương', bark: 'Cả buôn nghe thấy', where: 'buôn làng' },
  dongvan: { eat: 'mèn mén, bánh ngô, xương dê', bark: 'Cả bản nghe thấy', where: 'bản' },
  quanmot: { eat: 'bánh tráng, bánh mì, xúc xích', bark: 'Cả phố nghe thấy', where: 'phố' },
};
/** Hand-written, tied to a spot: a few for each map. */
const HERE: Record<MapId, Quest[]> = {
  xomque: [
    q('h_congbark', 'Sủa chào cổng làng', 'Đứng gần cổng làng rồi sủa ba tiếng cho cả xóm biết Mực về.', 'bark', 3, 60, { at: [-2, 40, 9] }),
    q('h_dasleep', 'Ngủ gốc đa', 'Gốc đa đầu làng mát nhất xóm. Nằm xuống ngủ một giấc.', 'sleep', 1, 70, { at: [11, 45, 8] }),
    q('h_choeat', 'Ăn ké quanh chợ', 'Quanh chợ rơi vãi đủ thứ. Ăn vụng ba lần trong khu chợ.', 'eat', 3, 70, { at: [35, -15, 22] }),
    q('h_gieng', 'Tè giếng làng', 'Giếng làng là chỗ hẹn hò của cả xóm. Tè đánh dấu cho chắc.', 'mark', 1, 70, { at: [9, -9, 5] }),
    q('h_dinhbark', 'Sủa vang sân đình', 'Sân đình rộng, tiếng vang xa. Sủa ba tiếng.', 'bark', 3, 60, { at: [0, -44, 10] }),
    q('h_songsleep', 'Ngủ bên bờ sông', 'Gió sông mát rượi. Tìm chỗ nằm ngủ gần bờ sông.', 'sleep', 1, 70, { at: [75, 18, 12] }),
    q('h_chobeg', 'Xin ăn ở chợ', 'Làm mặt tội nghiệp xin các bà các cô trong chợ hai lần.', 'beg', 2, 80, { at: [35, -15, 22] }),
    q('h_dee', 'Cột điện đường đê', 'Dọc đường đê có cả hàng cột điện. Tè đánh dấu hai cột.', 'mark', 2, 80, { at: [30, 56, 45] }),
    q('h_dinhlick', 'Liếm quanh đình', 'Các bác ngồi hóng mát trước đình. Liếm lấy lòng hai lần.', 'lick', 2, 70, { at: [0, -44, 16] }),
    q('h_dongeat', 'Ăn bờ đông', 'Bờ đông lạ cửa lạ nhà. Ăn ba lần bên ấy cho quen.', 'eat', 3, 80, { at: [105, 0, 26] }),
  ],
  saigon: [
    q('h_bancobark', 'Sủa trước chợ Bàn Cờ', 'Giữa tiếng rao hàng, sủa ba tiếng cho chợ biết Mực tới.', 'bark', 3, 60, { at: [12, -25, 10] }),
    q('h_sau', 'Ăn ké quán bà Sáu', 'Mùi cơm tấm thơm cả hẻm. Ăn ké hai lần quanh quán.', 'eat', 2, 70, { at: [-13, 4, 8] }),
    q('h_vereo', 'Ngủ gốc cây vỉa hè', 'Nằm ngủ ở vỉa hè như chó Sài Gòn chính hiệu.', 'sleep', 1, 70, { at: [-12, 30, 14] }),
    q('h_hem47', 'Đất hẻm 47', 'Tè lên hai cột điện trong hẻm 47.', 'mark', 2, 80, { at: [24, -5, 36] }),
    q('h_bt', 'Sủa trước chợ Bến Thành', 'Đứng trước chợ lớn nhất thành phố mà sủa ba tiếng.', 'bark', 3, 70, { at: [0, 65, 14] }),
    q('h_quangtruong', 'Chào khách quảng trường', 'Khách du lịch đầy quảng trường. Chào hai người.', 'greet', 2, 70, { at: [88, 58, 26] }),
    q('h_dorot', 'Nhặt đồ rơi quảng trường', 'Xe đẩy quanh quảng trường làm rơi đồ ăn. Ăn ba lần.', 'eat', 3, 70, { at: [90, 58, 22] }),
    q('h_banco', 'Liếm dân chợ', 'Liếm lấy lòng hai người quanh chợ Bàn Cờ.', 'lick', 2, 70, { at: [12, -25, 15] }),
    q('h_van', 'Chào dân văn phòng', 'Giờ nghỉ trưa khu tháp: chào đủ năm người.', 'greet', 5, 120, { at: [86, 40, 50] }),
    q('h_trua', 'Bữa trưa khu tháp', 'Quanh quảng trường toàn xe đẩy thơm phức. Xin ăn hoặc nhặt đồ rơi bốn lần.', 'eat', 4, 120, { at: [86, 40, 50] }),
    q('h_cotthap', 'Cắm cờ phố tháp', 'Đất khu tháp đắt lắm. Tè chiếm năm chỗ trong khu này.', 'mark', 5, 160, { at: [86, 40, 50] }),
    q('h_anh1', 'Ảnh tháp Sao Việt', 'Đứng vào vòng tròn vàng dưới tháp Sao Việt rồi bấm Chụp.', 'photo', 1, 100, { who: 'Tháp Sao Việt' }),
    q('h_anh2', 'Ảnh tháp Bạch Đằng', 'Vòng tròn vàng dưới tháp Bạch Đằng.', 'photo', 1, 100, { who: 'Tháp Bạch Đằng' }),
    q('h_anh3', 'Ảnh với chó vàng', 'Chụp cùng tượng chó vàng giữa quảng trường.', 'photo', 1, 100, { who: 'Chó vàng quảng trường' }),
  ],
  langchai: [
    q('h_tau', 'Sủa gọi thuyền', 'Ra cầu tàu sủa ba tiếng cho thuyền biết có người chờ.', 'bark', 3, 60, { at: [22, -15, 10] }),
    q('h_cho', 'Cá rơi ở chợ', 'Chợ cá rơi vãi đủ thứ. Ăn ba lần quanh chợ.', 'eat', 3, 70, { at: [-1, -16, 14] }),
    q('h_thung', 'Ngủ trong thúng', 'Nằm ngủ một giấc trên bãi thúng.', 'sleep', 1, 70, { at: [7, 21, 10] }),
    q('h_coc', 'Tè cọc buộc tàu', 'Cọc buộc tàu là cột mốc của bến. Tè đánh dấu.', 'mark', 1, 70, { at: [14, -17, 5] }),
    q('h_ngui', 'Ngửi dọc bãi', 'Mũi chó là thước đo. Ngửi ba chỗ bất kỳ.', 'sniff', 3, 80),
    q('h_ngan', 'Xin bà Ngần', 'Mùi cá nướng ngào ngạt. Xin bà Ngần hai lần.', 'beg', 2, 80, { at: [-5, 13, 7] }),
    q('h_phoi', 'Sủa giàn phơi', 'Giữ giàn phơi cá khỏi mèo: sủa hai tiếng gần giàn.', 'bark', 2, 60, { at: [-4, 31, 10] }),
    q('h_cat', 'Làm thân với Cát', 'Liếm Cát hai lần cho nó tin mình.', 'lick', 2, 70, { who: 'Cát' }),
  ],
  phuquoc: [
    q('h_con', 'Đào cồn cát', 'Đào ba lần trên cồn cát.', 'dig', 3, 80, { at: [33, 12, 14] }),
    q('h_da', 'Đào bãi đá', 'Tìm chỗ cát mềm dưới bãi đá và đào hai lần.', 'dig', 2, 80, { at: [-9, -30, 14] }),
    q('h_cau', 'Sủa ở cầu gỗ', 'Sủa ba tiếng ngoài đầu cầu gỗ.', 'bark', 3, 60, { at: [0, 1, 10] }),
    q('h_tieu', 'Ăn ở sân tiêu', 'Sân tiêu rơi đủ thứ. Ăn hai lần.', 'eat', 2, 70, { at: [-18, 35, 14] }),
    q('h_be', 'Ngủ nhà bè', 'Nằm ngủ trên nhà bè cô Út, sóng ru.', 'sleep', 1, 80, { at: [11, -10, 10] }),
    q('h_goctieu', 'Tè gốc tiêu', 'Tè đánh dấu ngoài vườn tiêu.', 'mark', 1, 70, { at: [-34, 10, 10] }),
    q('h_mam', 'Xin chú Ba nước mắm', 'Chú Ba hay có cá cơm thừa. Xin chú một lần.', 'beg', 1, 80, { at: [-20, -17, 9] }),
    q('h_dua', 'Ngủ dưới dừa', 'Nằm ngủ dưới hàng dừa Hòn Dừa.', 'sleep', 1, 80, { at: [11, 29, 10] }),
  ],
  taynguyen: [
    q('h_hutay', 'Hú đồi tây', 'Leo lên đồi tây và hú một tiếng.', 'howl', 1, 70, { at: [-34, -36, 13] }),
    q('h_hubac', 'Hú đồi bắc', 'Đồi bắc gió lồng lộng, hú một tiếng.', 'howl', 1, 70, { at: [40, -34, 13] }),
    q('h_hunam', 'Hú đồi nam', 'Đồi nam nhìn xuống cả rẫy, hú một tiếng.', 'howl', 1, 70, { at: [38, 36, 13] }),
    q('h_lua', 'Ngủ bên sân lửa', 'Đêm lạnh, sân lửa ấm nhất. Nằm ngủ gần lửa.', 'sleep', 1, 70, { at: [0, 2, 9] }),
    q('h_ngo', 'Ăn ở rẫy ngô', 'Ngô nướng thơm lừng cạnh rẫy. Ăn hai lần.', 'eat', 2, 70, { at: [38, 4, 15] }),
    q('h_rong', 'Sủa trước nhà rông', 'Sủa ba tiếng trước nhà rông cho cả buôn nghe.', 'bark', 3, 60, { at: [0, -16, 10] }),
    q('h_caphe', 'Tè gốc cà phê', 'Tè đánh dấu hai gốc cà phê trong rẫy.', 'mark', 2, 80, { at: [-26, 0, 30] }),
    q('h_nau', 'Làm thân với Nâu', 'Liếm Nâu hai lần để nó nhận mình vào bầy.', 'lick', 2, 70, { who: 'Nâu' }),
  ],
  dongvan: [
    q('h_dao', 'Sủa trên đỉnh đèo', 'Lên tận đỉnh đèo sủa ba tiếng, tiếng vang cả thung lũng.', 'bark', 3, 70, { at: [-4, -44, 10] }),
    q('h_huban', 'Hú giữa bản', 'Hú hai tiếng giữa bản.', 'howl', 2, 70, { at: [-2, 24, 14] }),
    q('h_bep', 'Ngủ gần bếp lửa', 'Đêm lạnh trên đèo, nằm ngủ gần bếp lửa.', 'sleep', 1, 70, { at: [-2, 9, 8] }),
    q('h_manmen', 'Ăn mèn mén ở bản', 'Ăn ba lần quanh bản.', 'eat', 3, 70, { at: [-2, 24, 16] }),
    q('h_samoc', 'Đánh dấu rừng sa mộc', 'Tè đánh dấu hai chỗ gần cây sa mộc.', 'mark', 2, 80, { at: [0, -10, 60] }),
    q('h_coc', 'Làm thân với Cộc', 'Liếm Cộc hai lần để Cộc tin mình.', 'lick', 2, 70, { who: 'Cộc' }),
    q('h_banh', 'Xin bánh bà Dính', 'Bánh ngô bà Dính thơm phức. Xin một lần.', 'beg', 1, 80, { at: [-10, 8, 9] }),
    q('h_ruong', 'Ngủ ruộng bậc thang', 'Nằm ngủ giữa ruộng bậc thang.', 'sleep', 1, 80, { at: [-38, 14, 12] }),
  ],
  quanmot: [
    q('h_pdb', 'Sủa phố đi bộ', 'Giữa phố đi bộ sủa ba tiếng cho thiên hạ quay lại nhìn.', 'bark', 3, 70, { at: [0, 98, 30] }),
    q('h_cv', 'Ăn ở công viên', 'Công viên đầy đồ ăn rơi. Ăn ba lần.', 'eat', 3, 70, { at: [-62, -152, 30] }),
    q('h_cvs', 'Ngủ công viên', 'Tìm bóng cây công viên và ngủ một giấc.', 'sleep', 1, 80, { at: [-62, -152, 30] }),
    q('h_ub', 'Tè trước Uỷ ban', 'Không ai dám đuổi chó trước trụ sở. Tè đánh dấu.', 'mark', 1, 80, { at: [0, -46, 30] }),
    q('h_bd', 'Chào khách bưu điện', 'Khách tham quan bưu điện rất đông. Chào hai người.', 'greet', 2, 70, { at: [84, -162, 30] }),
    q('h_bt', 'Xin ở chợ Bến Thành', 'Xin ăn hai lần quanh chợ Bến Thành.', 'beg', 2, 80, { at: [-144, 2, 40] }),
    q('h_bx', 'Sủa Bitexco', 'Dưới toà tháp cao nhất, sủa hai tiếng.', 'bark', 2, 70, { at: [-26, 139, 30] }),
    q('h_song', 'Ngủ bến sông', 'Gió sông Sài Gòn mát lắm. Ngủ một giấc ở bến Bạch Đằng.', 'sleep', 1, 80, { at: [24, 238, 30] }),
  ],
};
/** Nobody can be asked for a favour: the bosses, the catchers, the thieves. */
const NOT_FRIENDLY = /^(Tên|Chú Lưới|Ông trưởng thôn|Bà Lụa)/;
const BOSS = new Set(['Mực', 'Ngỗng đầu làng', 'Sẹo', 'Ki', 'Vằn', 'Mun', 'Nanh', 'Trùm Khoằm', 'Vàng']);

export function sideQuests(map: MapId, r: Roster): Quest[] {
  const F = FLAVOR[map], out: Quest[] = [];
  const city = map === 'xomque' || map === 'saigon' || map === 'quanmot';
  // counters, in steps
  const step = (key: string, title: string, text: (n: number) => string, type: string, ns: number[], pts: number) => ns.forEach((n) => out.push({ ...q(`${key}${n}`, `${title} ×${n}`, text(n), type, n, Math.round(pts * (1 + ns.indexOf(n) * 0.5))), group: key }));
  step('t_eat', 'Bữa phụ', (n) => `Ăn ${n} lần: ${F.eat}, gì cũng được.`, 'eat', [5, 15, 30, 60], 40);
  step('t_bark', 'Giọng vang', (n) => `Sủa ${n} tiếng. ${F.bark}.`, 'bark', [10, 40, 100], 40);
  step('t_mark', 'Vạch ranh giới', (n) => `Tè chiếm ${n} chỗ mới ở ${F.where}.`, 'mark', [3, 6, 10, 20].filter((n) => n <= Math.max(3, r.marks - 2)), 50);
  step('t_lick', 'Liếm lấy lòng', (n) => `Liếm ${n} lần, người hay chó đều được.`, 'lick', [5, 15, 40], 40);
  step('t_greet', 'Quen mặt', (n) => `Chào hỏi ${n} người ở ${F.where}.`, 'greet', [3, 10, 25], 40);
  step('t_beg', 'Mắt long lanh', (n) => `Xin ăn thành công ${n} lần.`, 'beg', [3, 10, 25], 50);
  step('t_sleep', 'Giấc ngon', (n) => `Ngủ ${n} giấc, ở đâu cũng được.`, 'sleep', [2, 6, 15], 50);
  step('t_slip', 'Mìn giữa đường', (n) => `Làm ${n} người trượt chân (ị một bãi rồi chờ).`, 'slip', [1, 3, 8], 70);
  step('t_win', 'Chiến thắng', (n) => `Thắng ${n} trận đánh nhau.`, 'win', city ? [1, 3, 8] : [1], 80);
  if (city) { step('t_hop', 'Vượt tường', (n) => `Phi rồi nhảy qua tường ${n} lần.`, 'hop', [5, 15, 40], 40); step('t_dodge', 'Xe phải né', (n) => `Nằm giữa đường cho xe phải né ${n} lần.`, 'dodge', [1, 5], 80); }
  if (map === 'phuquoc') step('t_dig', 'Đào hang', (n) => `Đào ${n} lần, đất hay cát đều được.`, 'dig', [3, 10, 30], 50);
  if (map === 'langchai') step('t_sniff', 'Mũi thính', (n) => `Ngửi ${n} lần.`, 'sniff', [3, 10, 30], 50);
  if (map === 'taynguyen' || map === 'dongvan') step('t_howl', 'Tiếng hú', (n) => `Hú ${n} lần.`, 'howl', [3, 10, 25], 50);
  // people
  // a big roster (map 1 has fifty people) gets a greeting each, but licks and begging only for the first dozen or so, so the list stays a list
  const big = r.men.length > 14; let lk = 0, bg = 0;
  for (const m of r.men) {
    const small = kid(m.name);
    out.push(small ? q(`p_play_${m.name}`, `Chơi với ${m.name}`, pick([`Lại gần ${m.name} rồi bấm Chơi.`, `${m.name} đang buồn chán. Lại chơi với bé một lát.`, `Rủ ${m.name} chơi đuổi bắt.`], m.name), 'play', 1, 50, { who: m.name }) : q(`p_greet_${m.name}`, `Chào ${m.name}`, pick([`Lại gần ${m.name} rồi bấm Chào.`, `Ghé chào ${m.name} một tiếng cho phải phép.`, `Ai mới tới cũng nên chào ${m.name}. Lại gần và bấm Chào.`], m.name), 'greet', 1, 50, { who: m.name }));
    if (!big || lk++ < 14) out.push(q(`p_lick_${m.name}`, `Liếm lấy lòng ${m.name}`, pick([`Lại gần ${m.name} rồi bấm Liếm.`, `Một cái liếm là ${m.name} nhớ cả ngày.`, `Liếm tay ${m.name} một cái.`], m.name + 'l'), 'lick', 1, 50, { who: m.name }));
    if (m.gives > 0 && (!big || bg++ < 14)) out.push(q(`p_beg_${m.name}`, `Xin ăn ${m.name}`, pick([`Làm mắt long lanh trước ${m.name} để xin ăn.`, `${m.name} có đồ ăn. Lại gần, bấm Xin.`], m.name + 'b'), 'beg', 1, 60, { who: m.name }));
  }
  // dogs
  for (const d of r.dogs) out.push(q(`d_lick_${d}`, `Làm bạn với ${d}`, `Lại gần ${d} rồi bấm Liếm.`, 'lick', 1, 50, { who: d }));
  // places
  for (const [name, x, z] of r.places) out.push(q(`v_${name}`, `Ghé ${name}`, `Chạy tới ${name} (xem trên bản đồ).`, 'visit', 1, 50, { at: [x, z, 7] }));
  out.push(...HERE[map]);
  // every visit counts once: drop a quest whose id repeats
  const seen = new Set<string>(); return out.filter((o) => (seen.has(o.id) ? false : (seen.add(o.id), true)));
}
export const friendlyMan = (name: string) => !NOT_FRIENDLY.test(name);
export const friendlyDog = (name: string) => !BOSS.has(name);

/** The places of map 1, which has no painted map art. */
export const XOMQUE_PLACES: [string, number, number][] = [['Cổng làng', -2, 40], ['Gốc đa đầu làng', 11, 45], ['Giếng làng', 9, -9], ['Sân đình', 0, -44], ['Cổng chợ', 24, -15], ['Bờ sông', 75, 18], ['Lưới bác Hai', 107, -8], ['Vườn ổi', -63, -44], ['Xưởng bác Tâm', -57, 24], ['Chòi canh lúa', -36, 77], ['Đường đê', 0, 58], ['Quán bà Tư bún riêu', -90, 14], ['Nhà thầy lang Tám', 105, 19]];
