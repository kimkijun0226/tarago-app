/** @fileoverview 내 장소에 붙이는 아이콘 50개. iOS는 SF Symbols, Android는 Material Symbols를 쓴다. */
import type { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';

type SymbolName = Extract<ComponentProps<typeof SymbolView>['name'], { ios?: unknown }>;
export type PlaceIcon = { key: string; label: string; name: SymbolName };

const icon = (key: string, label: string, ios: SymbolName['ios'], android: SymbolName['android']): PlaceIcon => ({ key, label, name: { ios, android } });

export const PLACE_ICONS: PlaceIcon[] = [
  icon('home', '집', 'house.fill', 'home'),
  icon('work', '회사', 'building.2.fill', 'apartment'),
  icon('school', '학교', 'graduationcap.fill', 'school'),
  icon('briefcase', '일터', 'briefcase.fill', 'work'),
  icon('heart', '소중한 곳', 'heart.fill', 'favorite'),
  icon('star', '자주 가는 곳', 'star.fill', 'star'),
  icon('family', '가족', 'figure.2.and.child.holdinghands', 'family_restroom'),
  icon('friend', '친구', 'person.2.fill', 'group'),
  icon('cafe', '카페', 'cup.and.saucer.fill', 'local_cafe'),
  icon('food', '식당', 'fork.knife', 'restaurant'),
  icon('bar', '술집', 'wineglass.fill', 'wine_bar'),
  icon('cake', '빵집', 'birthday.cake.fill', 'cake'),
  icon('cart', '마트', 'cart.fill', 'shopping_cart'),
  icon('bag', '쇼핑', 'bag.fill', 'shopping_bag'),
  icon('gift', '선물', 'gift.fill', 'redeem'),
  icon('hospital', '병원', 'cross.case.fill', 'local_hospital'),
  icon('pharmacy', '약국', 'pills.fill', 'medication'),
  icon('gym', '운동', 'dumbbell.fill', 'fitness_center'),
  icon('swim', '수영', 'figure.pool.swim', 'pool'),
  icon('soccer', '축구', 'soccerball', 'sports_soccer'),
  icon('basketball', '농구', 'basketball.fill', 'sports_basketball'),
  icon('tennis', '테니스', 'tennis.racket', 'sports_tennis'),
  icon('walk', '산책', 'figure.walk', 'directions_walk'),
  icon('bicycle', '자전거', 'bicycle', 'pedal_bike'),
  icon('park', '공원', 'tree.fill', 'park'),
  icon('mountain', '산', 'mountain.2.fill', 'landscape'),
  icon('beach', '바다', 'beach.umbrella.fill', 'beach_access'),
  icon('tent', '캠핑', 'tent.fill', 'camping'),
  icon('leaf', '꽃집', 'leaf.fill', 'local_florist'),
  icon('pet', '반려동물', 'pawprint.fill', 'pets'),
  icon('book', '도서관', 'book.fill', 'local_library'),
  icon('laptop', '작업실', 'laptopcomputer', 'laptop'),
  icon('music', '음악', 'music.note', 'music_note'),
  icon('movie', '영화', 'film.fill', 'movie'),
  icon('game', '게임', 'gamecontroller.fill', 'sports_esports'),
  icon('paint', '미술', 'paintpalette.fill', 'palette'),
  icon('camera', '사진', 'camera.fill', 'photo_camera'),
  icon('scissors', '미용실', 'scissors', 'content_cut'),
  icon('laundry', '세탁소', 'tshirt.fill', 'local_laundry_service'),
  icon('tools', '수리', 'wrench.and.screwdriver.fill', 'build'),
  icon('bank', '은행', 'building.columns.fill', 'account_balance'),
  icon('hotel', '숙소', 'bed.double.fill', 'hotel'),
  icon('airplane', '공항', 'airplane', 'flight'),
  icon('train', '역', 'tram.fill', 'train'),
  icon('bus', '정류장', 'bus.fill', 'directions_bus'),
  icon('car', '주차', 'car.fill', 'directions_car'),
  icon('fuel', '주유소', 'fuelpump.fill', 'local_gas_station'),
  icon('bolt', '충전', 'bolt.fill', 'ev_station'),
  icon('flag', '목표', 'flag.fill', 'flag'),
  icon('pin', '장소', 'mappin', 'place'),
];

/** 지도 핀과 목록에서 쓰는 색. 첫 번째가 기본값이다. */
export const PLACE_COLORS = ['#3182F6', '#F04452', '#FE9800', '#03B26C', '#8B5CF6', '#14B8A6', '#EC4899'];

export const placeIcon = (key: string) => PLACE_ICONS.find((item) => item.key === key) ?? PLACE_ICONS[PLACE_ICONS.length - 1];
