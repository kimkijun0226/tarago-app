import { MotionCheck } from '@/shared/ui/motion';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { subwayDestinationKey, type subwayAlertOptions } from '../model/subway-direction';
import { appColors as c } from '@/shared/ui/theme';
import { round, space, tone, type } from '@/shared/ui/design';

type Value = {
  direction: string;
  expressOnly?: boolean;
  destination?: string;
  destinations?: string[];
  nextStationName?: string;
  destinationNames?: string[];
};
/** 방면 선택 후 해당 방면의 행선지만 복수 선택한다. */
export function SubwayDestinationPicker({
  options,
  value,
  onChange,
  disabled = false,
  directionOnly = false,
  supportsExpress,
}: {
  options: ReturnType<typeof subwayAlertOptions>;
  value: Value;
  onChange: (next: Value) => void;
  disabled?: boolean;
  directionOnly?: boolean;
  supportsExpress?: (target: Value) => boolean;
}) {
  const directions = options.filter((option) => option.direction !== 'all' && !option.destination);
  const direction = directions.find((option) => option.direction === value.direction);
  const selected = value.destinations ?? (value.destination ? [value.destination] : undefined);
  const trains = options.filter(
    (option) =>
      option.direction === value.direction &&
      option.destination &&
      (!value.expressOnly ||
        supportsExpress?.(option) ||
        selected?.some(
          (name) => subwayDestinationKey(name) === subwayDestinationKey(option.destination!),
        )),
  );
  const all = selected === undefined;
  const chooseDirection = (option: (typeof directions)[number], expressOnly?: boolean) =>
    onChange({
      direction: option.direction,
      expressOnly,
      nextStationName: option.nextStationName,
      destinationNames: option.destinationNames,
    });
  // 지도 시트에서는 기존 모양을 유지한다.
  const s = directionOnly ? mapStyles : styles;
  return (
    <View style={s.container}>
      <Text style={s.heading}>방면</Text>
      <View style={s.directions}>
        {directions.map((option) => {
          const label = option.title.replace(' · 전체', '');
          const isDirection = option.direction === value.direction;
          const showExpress =
            !directionOnly && (supportsExpress?.(option) || (isDirection && value.expressOnly));
          const variants = showExpress ? [false, true] : [false];
          return (
            <View key={option.key} style={s.directionColumn}>
              {variants.map((expressOnly) => {
                const checked = isDirection && Boolean(value.expressOnly) === expressOnly;
                return (
                  <Pressable
                    key={String(expressOnly)}
                    disabled={disabled}
                    accessibilityRole="radio"
                    accessibilityState={{ checked, disabled }}
                    onPress={() => chooseDirection(option, expressOnly || undefined)}
                    style={[s.direction, checked && s.active]}
                  >
                    <Text style={[s.directionTitle, checked && s.activeText]}>
                      {expressOnly ? `${label} · 급행` : label}
                    </Text>
                    <Text style={s.subtitle}>{option.direction}</Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </View>
      {direction && !directionOnly ? (
        <>
          <Text style={s.heading}>행선지</Text>
          <Pressable
            disabled={disabled}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: all, disabled }}
            onPress={() =>
              onChange({
                ...value,
                destination: undefined,
                destinations: all ? [] : undefined,
              })
            }
            style={[s.row, all && s.selectedRow]}
          >
            <Text style={[s.label, all && s.activeText]}>상관없음 · 전체</Text>
            <MotionCheck checked={all} color={c.accent} />
          </Pressable>
          {trains.map((option) => {
            const checked =
              all ||
              selected.some(
                (name) => subwayDestinationKey(name) === subwayDestinationKey(option.destination!),
              );
            return (
              <Pressable
                key={option.key}
                disabled={disabled}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled }}
                style={[s.row, checked && s.selectedRow]}
                onPress={() => {
                  const current = selected ?? trains.map((train) => train.destination!);
                  const next = checked
                    ? current.filter(
                        (name) =>
                          subwayDestinationKey(name) !== subwayDestinationKey(option.destination!),
                      )
                    : [...current, option.destination!];
                  onChange({
                    ...value,
                    destination: undefined,
                    destinations: next.length === trains.length ? undefined : next,
                  });
                }}
              >
                <Text style={[s.label, checked && s.activeText]}>{option.title}</Text>
                <MotionCheck checked={checked} color={c.accent} />
              </Pressable>
            );
          })}
        </>
      ) : null}
    </View>
  );
}
const mapStyles = StyleSheet.create({
  container: { gap: 8 },
  heading: { fontSize: 17, fontWeight: '700', color: c.text, marginTop: 14 },
  directions: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  directionColumn: { flex: 1, gap: 8 },
  direction: {
    borderWidth: 2,
    borderColor: c.secondarySurface,
    backgroundColor: c.secondarySurface,
    borderRadius: 18,
    padding: 16,
    gap: 4,
    minHeight: 80,
    justifyContent: 'center',
  },
  directionTitle: { fontSize: 15, fontWeight: '700', color: c.text },
  subtitle: { fontSize: 11, color: c.secondaryText },
  active: { backgroundColor: c.accentSurface, borderColor: c.accent },
  activeText: { color: c.accent },
  row: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  selectedRow: { backgroundColor: c.accentSurface },
  label: { flex: 1, fontSize: 16, fontWeight: '600', color: c.text },
});
const styles = StyleSheet.create({
  container: { gap: space.s },
  heading: { ...type.title, paddingVertical: space.s },
  directions: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s },
  directionColumn: { flex: 1, gap: space.s },
  direction: { minHeight: 88, padding: space.m, justifyContent: 'center', borderRadius: round.control, backgroundColor: tone.well },
  directionTitle: type.strong,
  subtitle: type.body,
  active: { backgroundColor: tone.accentWell },
  activeText: { color: tone.accentText },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.m, borderRadius: round.control, backgroundColor: tone.well },
  selectedRow: { backgroundColor: tone.accentWell },
  label: { ...type.strong, flex: 1 },
});
