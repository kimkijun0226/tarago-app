import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '@/shared/ui/app-header';
import { ChoiceGrid } from '@/shared/ui/choice';
import { round, space, tone, type } from '@/shared/ui/design';
import { BottomBar, Button, IconButton } from '@/shared/ui/tds';
import { PLACE_ICONS, placeIcon } from '@/features/places/model/place-icons';
import { useWidgetSelection } from '../model/widget-selection';

/** 이름을 누르면 어울리는 아이콘도 함께 정한다. */
const QUICK = [
  { name: '집앞', icon: 'home' },
  { name: '회사', icon: 'work' },
  { name: '학교', icon: 'school' },
  { name: '역', icon: 'train' },
];

/** 즐겨찾기 폴더(예: 집앞, 온수역, 회사)의 이름과 아이콘을 정한다. id가 있으면 고치고 없으면 새로 만든다. */
export function FavoriteGroupScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const group = useWidgetSelection((state) => state.groups.find((item) => item.id === id));
  const busy = useWidgetSelection((state) => state.busy);
  const [name, setName] = useState(group?.title ?? '');
  const [icon, setIcon] = useState(group?.icon ?? 'pin');

  const save = async () => {
    const state = useWidgetSelection.getState();
    if (group) {
      if (await state.updateGroup(group.id, name, icon)) router.back();
      return;
    }
    const created = await state.createGroup(name, icon);
    if (created) {
      state.activateGroup(created);
      router.back();
    }
  };
  const remove = () => {
    if (!group) return;
    Alert.alert(`'${group.title}' 폴더를 지울까요?`, '안에 담은 즐겨찾기도 함께 지워져요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          void useWidgetSelection.getState().removeGroup(group.id).then((done) => { if (done) router.back(); });
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={s.page} edges={['top', 'bottom']}>
      <View style={s.header}>
        <AppHeader
          title={group ? '폴더 고치기' : '폴더 만들기'}
          onBack={() => router.back()}
          disabled={busy}
          right={group ? <IconButton name={{ ios: 'trash', android: 'delete_outline' }} label="폴더 지우기" color={tone.danger} disabled={busy} onPress={remove} /> : undefined}
        />
      </View>
      <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={type.body}>이름</Text>
          <TextInput
            accessibilityLabel="폴더 이름"
            value={name}
            placeholder="예: 집앞, 온수역, 회사"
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

          <Text style={[type.body, s.gap]}>아이콘</Text>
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
                  style={({ pressed }) => [s.icon, on && s.iconOn, pressed && !on && s.pressed]}
                >
                  <SymbolView name={item.name} size={24} tintColor={on ? tone.onAccent : tone.accentText} />
                </Pressable>
              );
            })}
          </ChoiceGrid>
        </ScrollView>
        <BottomBar>
          <Button title={group ? '변경 사항 저장' : '폴더 만들기'} busy={busy} disabled={!name.trim()} onPress={() => void save()} />
        </BottomBar>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: tone.page },
  header: { paddingHorizontal: space.m },
  content: { padding: space.m, paddingBottom: space.l, gap: space.s },
  gap: { marginTop: space.m },
  input: { ...type.title, lineHeight: undefined, height: 56, paddingHorizontal: space.m, borderRadius: round.control, backgroundColor: tone.card },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, borderRadius: round.control, backgroundColor: tone.card },
  chipOn: { backgroundColor: tone.accent },
  chipTextOn: { color: tone.onAccent },
  icon: { height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: round.control, backgroundColor: tone.card },
  iconOn: { backgroundColor: tone.accent },
  pressed: { backgroundColor: tone.pressed },
});
