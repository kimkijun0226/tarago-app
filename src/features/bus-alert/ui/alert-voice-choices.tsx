import { round, tone, type } from '@/shared/ui/design';
import { ChoiceCard } from '@/shared/ui/choice';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Platform,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { getBusVoicePreview, getVoiceCatalog, voiceUrl } from '../api/notification-voice';
import {
  playVoicePreview,
  playSystemVoicePreview,
  systemVoiceAvailability,
  type SystemVoiceProfile,
  stopVoicePreview,
  supportsNotificationVoice,
  supportsAnnouncerPreview,
  supportsSystemNotificationVoice,
  type VoiceProfile,
} from '../model/notification-voice';

const profiles = [
  { id: 'system-female', name: '기본 여성', description: '기기 기본 여성 음성 · 무료' },
  { id: 'warm-man', name: '기본 남성', description: '낮고 선명한 남성 목소리' },
  { id: 'clear-young', name: '맑은 여성', description: '밝고 또렷한 목소리' },
  { id: 'calm-woman', name: '발랄한 여성', description: '높고 경쾌한 목소리' },
  { id: 'announcer-woman', name: '아나운서 여성', description: '안정감 있고 또렷한 안내 목소리' },
] as const;

export const voiceName = (id: VoiceProfile) => profiles.find((item) => item.id === id)?.name ?? '음성';

/** 목소리를 고르면 바로 답이 된다. 재생 버튼은 고르지 않고 들어보기만 한다. */
export function AlertVoiceChoices({
  value,
  disabled,
  busNumber,
  onSelect,
}: {
  /** 아직 답하지 않았으면 undefined, 음성을 쓰지 않으면 null. */
  value: VoiceProfile | null | undefined;
  disabled?: boolean;
  busNumber?: string;
  onSelect: (profile: VoiceProfile | null) => void;
}) {
  const system = useQuery({
    queryKey: ['system-voice-availability'],
    queryFn: systemVoiceAvailability,
  });
  const refetchSystem = system.refetch;
  function description(id: VoiceProfile, fallback: string) {
    if (!id.startsWith('system-')) return fallback;
    if (!supportsSystemNotificationVoice) return '새 앱 빌드에서 사용할 수 있어요';
    if (Platform.OS === 'android') return 'Android 기본 성별 음성은 아직 지원하지 않아요';
    if (system.isPending) return '기기 음성 확인 중';
    if (system.isError) return '기기 음성을 확인하지 못했어요';
    if (!system.data?.[id as SystemVoiceProfile])
      return '사용할 수 있는 해당 성별의 한국어 음성이 없어요';
    return fallback;
  }
  const catalog = useQuery({
    queryKey: ['notification-voices'],
    queryFn: ({ signal }) => getVoiceCatalog(signal),
    staleTime: 60_000,
  });
  const busPreview = useMutation({
    mutationFn: ({
      id,
      number,
      signal,
    }: {
      id: VoiceProfile;
      number: string;
      signal: AbortSignal;
    }) => getBusVoicePreview(id, number, signal),
  });
  const [preparing, setPreparing] = useState<VoiceProfile | null>(null);
  const previewAbort = useRef<AbortController | null>(null);
  const [playing, setPlaying] = useState<VoiceProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const previewRequest = useRef(0);
  const invalidatePreview = useCallback(() => {
    previewAbort.current?.abort();
    return ++previewRequest.current;
  }, []);
  const stop = useCallback(async () => {
    previewAbort.current?.abort();
    const request = ++previewRequest.current;
    setPreparing(null);
    try {
      await stopVoicePreview();
      if (request === previewRequest.current) setPlaying(null);
    } catch {
      if (request === previewRequest.current) setError('미리 듣기를 중지하지 못했어요.');
    }
  }, []);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void stop();
      else void refetchSystem();
    });
    return () => {
      invalidatePreview();
      subscription.remove();
      void stopVoicePreview().catch(() => {});
    };
  }, [stop, invalidatePreview, refetchSystem]);
  useEffect(() => {
    if (disabled) {
      const request = invalidatePreview();
      void stopVoicePreview()
        .then(() => {
          if (request === previewRequest.current) {
            setPlaying(null);
            setPreparing(null);
          }
        })
        .catch(() => {
          if (request === previewRequest.current) setError('미리 듣기를 중지하지 못했어요.');
        });
    }
  }, [disabled, invalidatePreview]);
  async function preview(id: VoiceProfile) {
    setError(null);
    if (playing === id || preparing === id) {
      await stop();
      return;
    }
    if (id === 'announcer-woman' && !supportsAnnouncerPreview) {
      setError(
        '현재 설치된 앱은 아나운서 재생을 지원하지 않아요. Xcode에서 새로 빌드해 설치해주세요.',
      );
      return;
    }
    const isSystem = id.startsWith('system-');
    const request = invalidatePreview();
    const controller = new AbortController();
    previewAbort.current = controller;
    setPlaying(null);
    setPreparing(id);
    try {
      await stopVoicePreview();
      if (isSystem) {
        setPreparing(null);
        setPlaying(id);
        await playSystemVoicePreview(id as SystemVoiceProfile, busNumber);
        return;
      }
      // 준비된 샘플 재생과 새 문장 합성의 지원 여부는 별개다.
      const reference =
        catalog.data?.profiles.find((item) => item.id === id)?.previewUrl ??
        voiceUrl(`/alerts/voices/${id}/preview`);
      const url =
        busNumber && catalog.data?.available
          ? await busPreview.mutateAsync({ id, number: busNumber, signal: controller.signal })
          : reference;
      if (request !== previewRequest.current) return;
      setPreparing(null);
      setPlaying(id);
      await playVoicePreview(url);
    } catch {
      if (request === previewRequest.current)
        setError(
          id === 'announcer-woman'
            ? '아나운서 음성을 재생하지 못했어요. 연결과 앱 버전을 확인해주세요.'
            : '미리 듣기를 재생하지 못했어요.',
        );
    } finally {
      if (request === previewRequest.current) {
        setPlaying(null);
        setPreparing(null);
      }
    }
  }
  const available = (id: VoiceProfile) =>
    supportsNotificationVoice &&
    (!id.startsWith('system-') || Boolean(system.data?.[id as SystemVoiceProfile]));
  return (
    <>
      <ChoiceCard
        label="음성 없이"
        description="기본 알림음으로만 알려드려요"
        selected={value === null}
        disabled={disabled}
        onPress={() => onSelect(null)}
      />
      {profiles.map((item) => {
        const selected = value === item.id;
        return (
          <ChoiceCard
            key={item.id}
            label={item.name}
            description={description(item.id, item.description)}
            selected={selected}
            disabled={disabled || !available(item.id)}
            onPress={() => onSelect(item.id)}
            right={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.name} ${playing === item.id ? '재생 중지' : '미리 듣기'}`}
                disabled={disabled || !available(item.id)}
                onPress={() => void preview(item.id)}
                hitSlop={8}
                style={({ pressed }) => [styles.preview, pressed && styles.pressed]}
              >
                {preparing === item.id ? (
                  <ActivityIndicator size="small" color={tone.accent} />
                ) : (
                  <SymbolView
                    name={
                      playing === item.id
                        ? { ios: 'stop.fill', android: 'stop' }
                        : { ios: 'play.fill', android: 'play_arrow' }
                    }
                    size={20}
                    tintColor={tone.accent}
                  />
                )}
              </Pressable>
            }
          />
        );
      })}
      {!supportsNotificationVoice ? (
        <Text style={type.body}>음성 알림은 새 앱 빌드에서 사용할 수 있어요.</Text>
      ) : catalog.isError || catalog.data?.available === false ? (
        <Text style={type.body}>지금은 기본 여성 음성만 바로 쓸 수 있어요. 다른 목소리는 준비될 때까지 기본 알림음으로 알려드려요.</Text>
      ) : null}
      {error && <Text style={type.body}>{error}</Text>}
    </>
  );
}
const styles = StyleSheet.create({
  preview: { width: 48, height: 48, borderRadius: round.control, alignItems: 'center', justifyContent: 'center', backgroundColor: tone.page },
  pressed: { backgroundColor: tone.pressed },
});
