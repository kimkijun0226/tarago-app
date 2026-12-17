import { StyleSheet, Text, View } from 'react-native';
import { space, tone, type } from '@/shared/ui/design';
import { Card, IconBadge } from '@/shared/ui/tds';
import { TransportIcon } from '@/shared/ui/transport-icon';

/** 지금 설정하는 대상이 무엇인지 맨 위에서 확인한다. */
export function AlertTargetSummary({
  transport,
  title,
  subtitle,
}: {
  transport: 'bus' | 'subway';
  title: string;
  subtitle: string;
}) {
  return (
    <Card style={s.card}>
      <IconBadge>
        <TransportIcon transport={transport} size={24} tintColor={tone.accent} />
      </IconBadge>
      <View style={s.text}>
        <Text style={type.title}>{title}</Text>
        <Text style={type.body}>{subtitle}</Text>
      </View>
    </Card>
  );
}
const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', padding: space.m },
  text: { flex: 1, minWidth: 0 },
});
