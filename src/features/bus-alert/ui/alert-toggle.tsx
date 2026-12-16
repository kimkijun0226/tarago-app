import { Switch } from '@/shared/ui/tds';

/** 목록의 알림 켜기·끄기. TDS Switch를 사용한다. */
export function AlertToggle(props: {
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  label: string;
  color: string;
  compact?: boolean;
  onLongPress?: () => void;
}) {
  return <Switch {...props} />;
}
