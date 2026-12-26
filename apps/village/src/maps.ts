/** Every map: six in story order, then the wide one made for playing together. `id` is also the name of its save (doggy.<id>.v1): never rename one. */
export const MAPS = [
  { id: 'xomque', name: 'Xóm quê', tag: 'Một ngày làm chó ở xóm quê', go: 'Vào xóm', guide: 'Vện' },
  { id: 'saigon', name: 'Hẻm Sài Gòn', tag: 'Mực lên phố tìm Vện', go: 'Vào hẻm', guide: 'Mì Gói' },
  { id: 'langchai', name: 'Làng chài', tag: 'Theo mùi Vện ra biển', go: 'Xuống biển', guide: 'Cát' },
  { id: 'phuquoc', name: 'Phú Quốc', tag: 'Bơi ra đảo cứu bạn', go: 'Ra đảo', guide: 'Xoáy' },
  { id: 'taynguyen', name: 'Tây Nguyên', tag: 'Dẫn bầy qua rẫy cà phê', go: 'Lên làng', guide: 'Nâu' },
  { id: 'dongvan', name: 'Núi đá', tag: 'Lên đỉnh đèo cứu Vện', go: 'Lên núi', guide: 'Cộc' },
  { id: 'quanmot', name: 'Quận 1 rộng', tag: 'Cả bầy chó quậy trung tâm Sài Gòn', go: 'Vào phố', guide: 'Mì Gói' },
] as const;
/** Most dogs in one place, your own included (the server says the same, see VillageRoom). */
export const ROOM = (map: MapId) => (map === 'quanmot' ? 16 : 8);
export type MapId = (typeof MAPS)[number]['id'];
