import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { mapUi } from '@/shared/ui/map-design-tokens';
import { placeIcon } from '../model/place-icons';
import type { SavedPlace } from '../model/saved-places';

/** 검색 화면의 '내 장소' 줄. 누르면 그 장소로 지도를 옮기고, 길게 누르면 고친다. 추가는 검색 결과에서 한다. */
export function SavedPlaceChips({ places, onOpen }: { places: SavedPlace[]; onOpen: (place: SavedPlace) => void }) {
  if (!places.length) return null;
  return (
    <View style={s.section}>
      <Text style={s.title}>내 장소</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        {places.map((place) => (
          <Pressable
            key={place.id}
            accessibilityRole="button"
            accessibilityLabel={`${place.name}(으)로 지도 이동`}
            accessibilityHint="길게 누르면 고칠 수 있어요"
            onPress={() => onOpen(place)}
            onLongPress={() => router.push({ pathname: '/place-edit', params: { id: place.id } })}
            style={({ pressed }) => [s.chip, pressed && s.pressed]}
          >
            <View style={[s.dot, { backgroundColor: place.color }]}>
              <SymbolView name={placeIcon(place.icon).name} size={13} tintColor="#FFFFFF" />
            </View>
            <Text numberOfLines={1} style={s.text}>{place.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  section: { paddingTop: 8, paddingBottom: 8, gap: 8 },
  title: { paddingHorizontal: 16, color: mapUi.text, fontSize: 16, fontWeight: '600' },
  content: { paddingHorizontal: 16, gap: 8 },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: 16, backgroundColor: mapUi.separator },
  pressed: { backgroundColor: mapUi.blueSurface },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 16, fontWeight: '600', color: mapUi.text, maxWidth: 120 },
});
