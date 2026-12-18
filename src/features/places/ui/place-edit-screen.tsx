import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '@/shared/ui/app-header';
import { ChoiceGrid } from '@/shared/ui/choice';
import { round, space, tone, type } from '@/shared/ui/design';
import { BottomBar, Button, IconButton } from '@/shared/ui/tds';
import { PLACE_COLORS, PLACE_ICONS, placeIcon } from '../model/place-icons';
import { useSavedPlaces } from '../model/saved-places';

/** 이름을 누르면 어울리는 아이콘도 함께 정한다. */
const QUICK = [
  { name: '집', icon: 'home' },
  { name: '회사', icon: 'work' },
  { name: '학교', icon: 'school' },
];

/** 지도에서 고른 위치(새 장소) 또는 저장한 장소(id)의 이름·아이콘·색을 정한다. */
export function PlaceEditScreen() {
  const params = useLocalSearchParams<{ id?: string; latitude?: string; longitude?: string; name?: string }>();
  const saved = useSavedPlaces((state) => state.places.find((place) => place.id === params.id));
  const [name, setName] = useState(saved?.name ?? (params.name ?? '').slice(0, 20));
  const [icon, setIcon] = useState(saved?.icon ?? 'home');
  const [color, setColor] = useState(saved?.color ?? PLACE_COLORS[0]);
  const [busy, setBusy] = useState(false);
  const latitude = saved?.latitude ?? Number(params.latitude);
  const longitude = saved?.longitude ?? Number(params.longitude);
  const valid = Number.isFinite(latitude) && Number.isFinite(longitude);
  const current = placeIcon(icon);

  const save = async () => {
    if (busy || !valid) return;
    setBusy(true);
    try {
      await useSavedPlaces.getState().save({ id: saved?.id, name, icon, color, latitude, longitude });
      router.back();
    } catch (error) {
      Alert.alert('장소를 저장하지 못했어요', error instanceof Error ? error.message : '다시 시도해주세요.');
    } finally {
      setBusy(false);
    }
  };
  const remove = () => {
    if (!saved) return;
    Alert.alert(`'${saved.name}'을(를) 지울까요?`, '지도에서도 사라져요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          void useSavedPlaces.getState().remove(saved.id).then(() => router.back(), () =>
            Alert.alert('장소를 지우지 못했어요', '다시 시도해주세요.'));
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={s.page} edges={['top', 'bottom']}>
      <View style={s.header}>
        <AppHeader
          title={saved ? '내 장소 고치기' : '내 장소 추가'}
          onBack={() => router.back()}
          disabled={busy}
          right={saved ? <IconButton name={{ ios: 'trash', android: 'delete_outline' }} label="장소 지우기" color={tone.danger} disabled={busy} onPress={remove} /> : undefined}
        />
      </View>
      <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.preview} accessible accessibilityLabel={`미리보기, ${name || '이름 없음'}, ${current.label} 아이콘`}>
            <View style={[s.pin, { backgroundColor: color }]}>
              <SymbolView name={current.name} size={24} tintColor={tone.onAccent} />
            </View>
            <Text numberOfLines={1} style={[type.title, !name && s.placeholder]}>{name || '이름을 적어주세요'}</Text>
          </View>

          <Text style={[type.body, s.label]}>이름</Text>
          <TextInput
            accessibilityLabel="장소 이름"
            value={name}
            placeholder="예: 집, 회사, 헬스장"
            placeholderTextColor={tone.muted}
            maxLength={20}
            editable={!busy}
            returnKeyType="done"
            clearButtonMode="while-editing"
            onChangeText={setName}
            style={s.input}
          />
          <View style={s.quick}>
            {QUICK.map((item) => (
              <Pressable
                key={item.name}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}(으)로 정하기`}
                disabled={busy}
                onPress={() => { setName(item.name); setIcon(item.icon); }}
                style={({ pressed }) => [s.chip, name === item.name && s.chipOn, pressed && s.pressed]}
              >
                <SymbolView name={placeIcon(item.icon).name} size={16} tintColor={name === item.name ? tone.onAccent : tone.accent} />
                <Text style={[type.strong, name === item.name && s.chipTextOn]}>{item.name}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={[type.body, s.label]}>색</Text>
          <View style={s.colors}>
            {PLACE_COLORS.map((value, index) => (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityLabel={`색 ${index + 1}`}
                accessibilityState={{ selected: color === value }}
                disabled={busy}
                onPress={() => setColor(value)}
                style={s.colorHit}
              >
                {/* 고른 색은 바깥 고리 색만 바꿔 크기와 위치를 그대로 둔다. */}
                <View style={[s.ring, color === value && { borderColor: value }]}>
                  <View style={[s.swatch, { backgroundColor: value }]} />
                </View>
              </Pressable>
            ))}
          </View>

          <Text style={[type.body, s.label]}>아이콘</Text>
          <ChoiceGrid columns={5}>
            {PLACE_ICONS.map((item) => {
              const on = item.key === icon;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="radio"
                  accessibilityLabel={`${item.label} 아이콘`}
                  accessibilityState={{ selected: on }}
                  disabled={busy}
                  onPress={() => setIcon(item.key)}
                  style={({ pressed }) => [s.icon, on && { backgroundColor: color }, pressed && !on && s.pressed]}
                >
                  <SymbolView name={item.name} size={24} tintColor={on ? tone.onAccent : tone.accentText} />
                </Pressable>
              );
            })}
          </ChoiceGrid>
        </ScrollView>
        <BottomBar>
          <Button
            title={saved ? '변경 사항 저장' : '장소 저장'}
            busy={busy}
            disabled={!name.trim() || !valid}
            onPress={() => void save()}
          />
        </BottomBar>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: tone.page },
  header: { paddingHorizontal: space.m },
  content: { padding: space.m, paddingBottom: space.l, gap: space.s },
  preview: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m, marginBottom: space.s, borderRadius: round.card, backgroundColor: tone.card },
  pin: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  placeholder: { color: tone.muted },
  label: { marginTop: space.m },
  input: { ...type.title, lineHeight: undefined, height: 56, paddingHorizontal: space.m, borderRadius: round.control, backgroundColor: tone.card },
  quick: { flexDirection: 'row', gap: space.s },
  chip: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, borderRadius: round.control, backgroundColor: tone.card },
  chipOn: { backgroundColor: tone.accent },
  chipTextOn: { color: tone.onAccent },
  colors: { flexDirection: 'row', justifyContent: 'space-between' },
  colorHit: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 32, height: 32, borderRadius: 16 },
  icon: { height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: round.control, backgroundColor: tone.card },
  pressed: { backgroundColor: tone.pressed },
});
