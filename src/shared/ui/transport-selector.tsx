import { SegmentedControl } from './tds';
import { TransportIcon } from './transport-icon';

/** 목록과 위젯 설정에서 같은 교통수단 선택 상태를 표시한다. */
export function TransportSelector({ value, onChange, disabled = false }: {
  value: 'bus' | 'subway';
  onChange: (value: 'bus' | 'subway') => void;
  disabled?: boolean;
}) {
  return (
    <SegmentedControl
      inverted
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={(['bus', 'subway'] as const).map((transport) => ({
        value: transport,
        label: transport === 'bus' ? '버스' : '지하철',
        icon: (color: string) => <TransportIcon transport={transport} size={20} tintColor={color} />,
      }))}
    />
  );
}
