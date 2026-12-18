import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState, type ComponentProps, type ReactNode, type RefObject } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChoiceCard, ChoiceGrid, ChoiceTile } from '@/shared/ui/choice';
import { round, space, tone, type } from '@/shared/ui/design';
import { SetupHeader } from '@/shared/ui/setup-header';
import { sentenceText, TagSentence, type SentencePart } from '@/shared/ui/tag-sentence';
import { SetupPage, SetupPager } from '@/shared/ui/setup-pager';
import { BottomBar, Button, IconButton } from '@/shared/ui/tds';
import { describeDays } from '../model/alert-conditions';
import { WEEKDAYS, WEEKDAY_ORDER } from '../model/alert-form';
import { readStages, stagesFor } from '../model/alert-stages';
import type { VoiceProfile } from '../model/notification-voice';
import { AlertTimeGrid } from './alert-time-grid';
import { ALERT_NAME_MAX } from '@/shared/model/alert-names';
import { AlertVoiceChoices, voiceName } from './alert-voice-choices';

/** 버스·지하철 초안이 함께 갖는 값. */
export type AlertSettings = {
  id?: string;
  days: number[];
  startTime: string;
  endTime: string;
  notificationStages?: number[];
  advanceRepeatMinutes?: 5 | 10;
  radius?: number;
  repeatMinutes?: number;
  voiceEnabled?: boolean;
  voiceProfile?: VoiceProfile;
  showVehicleNumber?: boolean;
  /** 기기에만 저장하는 알림 이름. 비어 있으면 기본 이름을 쓴다. */
  name?: string;
};

/** 변수 하나. 새 알림에서는 질문 화면이 되고, 확인 화면에서는 카드가 된다. */
export type AlertQuestion = {
  key: string;
  label: string;
  value: string;
  icon: ComponentProps<typeof SymbolView>['name'];
  /** 지도에서 이미 고른 값처럼 순서에는 넣지 않고 카드로만 바꾼다. */
  cardOnly?: boolean;
  /** answer를 부르면 잠깐 선택한 색을 보여준 뒤 다음 화면으로 넘어간다. answered는 이미 답한 질문인지 여부다. */
  page: (props: { eyebrow: string; answered: boolean; answer: () => void }) => ReactNode;
};

export type AlertFlowProps = {
  busy: boolean;
  onClose: () => void;
  onDelete?: () => void;
  onSave: () => void;
  /** 뒤로가기를 이 흐름이 처리했으면 true를 돌려준다. */
  backRef: RefObject<(() => boolean) | null>;
  /** 첫 화면에서만 화면 전체를 닫는 제스처를 쓴다. */
  onFirstPage: (first: boolean) => void;
  /** 첫 질문에서 오른쪽으로 밀면 화면을 닫는다. */
  swipeToClose?: boolean;
};

const REVIEW = 'review';
const DAY_PRESETS = [
  { label: '평일', description: '월요일부터 금요일까지', days: [1, 2, 3, 4, 5] },
  { label: '주말', description: '토요일과 일요일', days: [0, 6] },
  { label: '매일', description: '일주일 내내', days: [0, 1, 2, 3, 4, 5, 6] },
];
const sameDays = (a: number[], b: number[]) => [...a].sort().join() === [...b].sort().join();

/** 알림 조건을 한 화면에 하나씩 묻고, 마지막에 변수마다 카드로 모아 보여준다. 저장은 컨트롤러 훅이 담당한다. */
export function AlertSetupFlow({
  transport,
  target,
  place,
  defaultName,
  settings,
  scheduled,
  proximity,
  threshold,
  onThresholdChange,
  onChange,
  extra = [],
  busy,
  onClose,
  onDelete,
  onSave,
  backRef,
  onFirstPage,
  swipeToClose = false,
}: AlertFlowProps & {
  transport: 'bus' | 'subway';
  /** 지금 설정하는 노선과 장소. */
  target: string;
  /** '유한대학교 정류장'처럼 부르는 이름. */
  place: string;
  /** 이름을 정하지 않았을 때 목록에 보이는 이름. */
  defaultName: string;
  settings: AlertSettings;
  scheduled: boolean;
  proximity: boolean;
  threshold: string;
  onThresholdChange: (value: string) => void;
  onChange: (patch: Partial<AlertSettings>) => void;
  extra?: AlertQuestion[];
}) {
  const saved = Boolean(settings.id);
  const [page, setPage] = useState<string | null>(saved ? REVIEW : null);
  const [answered, setAnswered] = useState<Record<string, boolean>>({});
  /** 확인 화면의 카드로 들어온 질문은 답하면 확인 화면으로 돌아간다. */
  const [fromCard, setFromCard] = useState(false);
  const [leaving, setLeaving] = useState<string | null>(null);

  const minutes = Number(threshold);
  const [stages, setStages] = useState(() =>
    saved ? readStages(minutes, settings.notificationStages, settings.advanceRepeatMinutes) : { interval: 0, urgent: false, custom: false });
  const updateStages = (nextMinutes: number, interval: number, urgent: boolean) => {
    setStages({ interval, urgent, custom: false });
    onChange({ advanceRepeatMinutes: undefined, notificationStages: stagesFor(nextMinutes, interval, urgent) });
  };
  const chooseMinutes = (next: number) => {
    onThresholdChange(String(next));
    updateStages(next, stages.interval < next ? stages.interval : 0, stages.urgent);
  };
  const vehicle = transport === 'bus' ? '버스가' : '열차가';
  const repeat = settings.repeatMinutes ?? 5;
  const voice = settings.voiceEnabled ? (settings.voiceProfile ?? 'clear-young') : null;
  const custom = `${(settings.notificationStages ?? []).filter(Boolean).join('·')}분 전`;

  const questions: AlertQuestion[] = [
    {
      key: 'name',
      label: '이름',
      value: settings.name || defaultName,
      icon: { ios: 'pencil', android: 'edit' },
      cardOnly: true,
      page: ({ eyebrow, answer }) => (
        <NamePage
          eyebrow={eyebrow}
          value={settings.name ?? ''}
          placeholder={defaultName}
          disabled={busy}
          onSelect={(name) => {
            // 빈 문자열은 저장할 때 기본 이름으로 되돌리라는 뜻이다.
            onChange({ name });
            answer();
          }}
        />
      ),
    },
    ...extra,
    {
      key: 'days',
      label: '요일',
      value: describeDays(settings.days),
      icon: { ios: 'calendar', android: 'calendar_today' },
      page: (props) => (
        <DaysPage {...props} days={settings.days} disabled={busy} onSelect={(days) => onChange({ days })} />
      ),
    },
    ...(scheduled ? [
      {
        key: 'start',
        label: '시작 시간',
        value: settings.startTime,
        icon: { ios: 'clock', android: 'schedule' },
        page: ({ eyebrow, answered: done, answer }) => (
          <AlertTimeGrid
            eyebrow={eyebrow}
            value={done ? settings.startTime : undefined}
            disabled={busy}
            onSelect={(startTime) => {
              // 종료 시간은 같은 날 안에서 시작보다 늦어야 한다.
              onChange({ startTime, endTime: settings.endTime > startTime ? settings.endTime : '23:59' });
              answer();
            }}
          />
        ),
      },
      {
        key: 'end',
        label: '종료 시간',
        value: settings.endTime,
        icon: { ios: 'clock.badge.checkmark', android: 'update' },
        page: ({ eyebrow, answered: done, answer }) => (
          <AlertTimeGrid
            eyebrow={eyebrow}
            value={done ? settings.endTime : undefined}
            after={settings.startTime}
            disabled={busy}
            onSelect={(endTime) => {
              onChange({ endTime });
              answer();
            }}
          />
        ),
      },
      {
        key: 'lead',
        label: '첫 알림',
        value: minutes === 60 ? '1시간 전' : `${threshold}분 전`,
        icon: { ios: 'bell', android: 'notifications_none' },
        page: ({ eyebrow, answered: done, answer }) => (
          <LeadPage
            eyebrow={eyebrow}
            title={`${vehicle} 오기 몇 분 전부터 알려드릴까요?`}
            minutes={done ? minutes : null}
            disabled={busy}
            onSelect={(next) => {
              chooseMinutes(next);
              answer();
            }}
          />
        ),
      },
      // 5분 이하로는 나눌 간격이 없어 묻지 않는다. 아직 모를 때는 전체 개수에 넣어 둔다.
      ...(minutes > 5 || !(saved || answered.lead) ? [{
        key: 'repeat',
        label: '반복',
        value: stages.custom ? custom : stages.interval ? `${stages.interval}분마다` : '한 번만',
        icon: { ios: 'repeat', android: 'repeat' },
        page: ({ eyebrow, answered: done, answer }) => (
          <SetupPage eyebrow={eyebrow} title={`${minutes}분 전부터 얼마나 자주 알려드릴까요?`}>
            {[0, 10, 5].filter((n) => n < minutes).map((n) => (
              <ChoiceCard
                key={n}
                label={n ? `${n}분마다` : '한 번만'}
                description={n ? `도착까지 ${stagesFor(minutes, n, false).length}번 알려드려요` : `${minutes}분 전에 한 번 알려드려요`}
                selected={done && !stages.custom && stages.interval === n}
                disabled={busy}
                onPress={() => {
                  updateStages(minutes, n, stages.urgent);
                  answer();
                }}
              />
            ))}
          </SetupPage>
        ),
      } satisfies AlertQuestion] : []),
      {
        key: 'urgent',
        label: '도착 직전',
        value: stages.urgent ? '1분마다' : '안 함',
        icon: { ios: 'bell.and.waves.left.and.right', android: 'notifications_active' },
        page: ({ eyebrow, answered: done, answer }) => (
          <SetupPage eyebrow={eyebrow} title="도착 직전에는 더 자주 알려드릴까요?">
            {[true, false].map((urgent) => (
              <ChoiceCard
                key={String(urgent)}
                label={urgent ? '1분마다 알려주세요' : '괜찮아요'}
                description={urgent ? `${Math.min(5, minutes)}분 전부터 곧 도착할 때까지` : '앞에서 고른 대로만 알려드려요'}
                selected={done && !stages.custom && stages.urgent === urgent}
                disabled={busy}
                onPress={() => {
                  updateStages(minutes, stages.interval, urgent);
                  answer();
                }}
              />
            ))}
          </SetupPage>
        ),
      },
    ] satisfies AlertQuestion[] : []),
    ...(proximity ? [
      {
        key: 'radius',
        label: '거리',
        value: `${settings.radius ?? 200}m 안`,
        icon: { ios: 'location.circle', android: 'my_location' },
        page: ({ eyebrow, answered: done, answer }) => (
          <SetupPage eyebrow={eyebrow} title="얼마나 가까워지면 알려드릴까요?">
            {([100, 200, 300, 500] as const).map((radius) => (
              <ChoiceCard
                key={radius}
                label={`${radius}m 안`}
                description={`걸어서 ${Math.ceil(radius / 67)}분쯤 걸려요`}
                selected={done && (settings.radius ?? 200) === radius}
                disabled={busy}
                onPress={() => {
                  onChange({ radius });
                  answer();
                }}
              />
            ))}
          </SetupPage>
        ),
      },
      {
        key: 'again',
        label: scheduled ? '근처에서 반복' : '반복',
        value: repeat ? `${repeat}분마다` : '한 번만',
        icon: { ios: 'repeat', android: 'repeat' },
        page: ({ eyebrow, answered: done, answer }) => (
          <SetupPage eyebrow={eyebrow} title="근처에 있는 동안 얼마나 자주 알려드릴까요?">
            {[0, 1, 3, 5, 10].map((n) => (
              <ChoiceCard
                key={n}
                label={n ? `${n}분마다` : '한 번만'}
                selected={done && repeat === n}
                disabled={busy}
                onPress={() => {
                  onChange({ repeatMinutes: n });
                  answer();
                }}
              />
            ))}
          </SetupPage>
        ),
      },
    ] satisfies AlertQuestion[] : []),
    {
      key: 'voice',
      label: '음성',
      value: voice ? voiceName(voice) : '안 함',
      icon: { ios: 'speaker.wave.2', android: 'volume_up' },
      page: ({ eyebrow, answered: done, answer }) => (
        <SetupPage eyebrow={eyebrow} title="목소리로도 읽어드릴까요?">
          <AlertVoiceChoices
            value={done ? voice : undefined}
            busNumber={transport === 'bus' ? target.split('번')[0] : undefined}
            disabled={busy}
            onSelect={(voiceProfile) => {
              onChange(voiceProfile ? { voiceEnabled: true, voiceProfile } : { voiceEnabled: false });
              answer();
            }}
          />
        </SetupPage>
      ),
    },
    ...(transport === 'bus' ? [{
      key: 'plate',
      label: '차량번호',
      value: settings.showVehicleNumber ? '함께 표시' : '안 함',
      icon: { ios: 'number', android: 'tag' },
      page: ({ eyebrow, answered: done, answer }) => (
        <SetupPage eyebrow={eyebrow} title="차량번호도 함께 보여드릴까요?">
          {[true, false].map((show) => (
            <ChoiceCard
              key={String(show)}
              label={show ? '보여주세요' : '괜찮아요'}
              description={show ? '번호판 뒤 4자리를 함께 알려드려요' : undefined}
              selected={done && Boolean(settings.showVehicleNumber) === show}
              disabled={busy}
              onPress={() => {
                onChange({ showVehicleNumber: show });
                answer();
              }}
            />
          ))}
        </SetupPage>
      ),
    } satisfies AlertQuestion] : []),
  ];

  const steps = questions.filter((question) => !question.cardOnly).map((question) => question.key);
  const order = steps.join();
  const current = page ?? steps[0];
  const step = steps.indexOf(current);
  const index = current === REVIEW ? questions.length : questions.findIndex((question) => question.key === current);
  const first = !fromCard && (step === 0 || (saved && current === REVIEW));

  useEffect(() => {
    if (!leaving) return;
    // 고른 색이 보인 다음 넘어가야 무엇을 골랐는지 알 수 있다.
    const timer = setTimeout(() => {
      const keys = order.split(',');
      setPage(fromCard ? REVIEW : (keys[keys.indexOf(leaving) + 1] ?? REVIEW));
      setFromCard(false);
      setLeaving(null);
    }, 180);
    return () => clearTimeout(timer);
  }, [leaving, fromCard, order]);

  const goBack = useCallback(() => {
    if (busy) return true;
    if (first) return false;
    const keys = order.split(',');
    setLeaving(null);
    setPage(fromCard ? REVIEW : current === REVIEW ? keys[keys.length - 1] : keys[keys.indexOf(current) - 1]);
    setFromCard(false);
    return true;
  }, [busy, current, first, fromCard, order]);
  useEffect(() => {
    backRef.current = goBack;
    return () => { backRef.current = null; };
  }, [backRef, goBack]);
  useEffect(() => { onFirstPage(first); }, [first, onFirstPage]);

  const lead = minutes === 60 ? '1시간' : `${threshold}분`;
  const day = describeDays(settings.days);
  const sentences: SentencePart[][] = [
    ...(scheduled ? [[
      { tag: day }, ' ', { tag: settings.startTime }, '부터 ', { tag: settings.endTime }, `까지, ${vehicle} 오기 `,
      ...(stages.custom
        ? [{ tag: custom }, '에']
        : stages.interval && minutes > 5
          ? [{ tag: `${lead} 전` }, '부터 ', { tag: `${stages.interval}분마다` }]
          : [{ tag: `${lead} 전` }, '에 ', { tag: '한 번' }]),
      ...(stages.urgent && !stages.custom ? [', 마지막 ', { tag: `${Math.min(5, minutes)}분` }, '은 ', { tag: '1분마다' }] : []),
      ' 알려드려요.',
    ] satisfies SentencePart[]] : []),
    ...(proximity ? [[
      { tag: day }, ` ${place} `, { tag: `${settings.radius ?? 200}m` }, ' 안에 있으면 ',
      ...(repeat ? [{ tag: `${repeat}분마다` }, ' 반복해서'] : [{ tag: '한 번' }]),
      ' 알려드려요.',
    ] satisfies SentencePart[]] : []),
  ];

  return (
    <View style={s.flow}>
      <SetupHeader
        title={target}
        onBack={() => { if (!goBack()) onClose(); }}
        disabled={busy}
        steps={saved ? undefined : {
          labels: ['교통수단', '종류', ...(transport === 'bus' ? ['정류소', '버스'] : ['역', '방면']), '조건', '확인'],
          current: current === REVIEW || fromCard ? 5 : 4,
          progress: current === REVIEW || fromCard ? 1 : (step + 1) / (steps.length + 1),
        }}
        right={onDelete ? (
          <IconButton name={{ ios: 'trash', android: 'delete_outline' }} label="알림 삭제" color={tone.danger} disabled={busy} onPress={onDelete} />
        ) : undefined}
      />
      <SetupPager pageKey={current} index={index} onBack={busy || (first && !swipeToClose) ? undefined : () => { if (!goBack()) onClose(); }}>
        {(key) => {
          const question = questions.find((item) => item.key === key);
          if (question) {
            const at = steps.indexOf(key);
            return question.page({
              eyebrow: at < 0 || fromCard || saved || current === REVIEW ? question.label : `${at + 1} / ${steps.length}  ${question.label}`,
              answered: saved || Boolean(answered[key]),
              answer: () => {
                setAnswered((value) => ({ ...value, [key]: true }));
                setLeaving(key);
              },
            });
          }
          if (key !== REVIEW) return null;
          return (
            <SetupPage
              title={saved ? '무엇을 바꿀까요?' : '이대로 알려드릴까요?'}
              description="카드를 누르면 바로 바꿀 수 있어요."
              footer={
                <BottomBar>
                  <Button title={saved ? '변경 사항 저장' : '알림 저장'} busy={busy} onPress={onSave} />
                </BottomBar>
              }
            >
              <View style={s.summary}>
                {sentences.map((parts) => <TagSentence key={sentenceText(parts)} parts={parts} tinted />)}
              </View>
              <ChoiceGrid columns={2}>
                {questions.map((item) => (
                  <Pressable
                    key={item.key}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.label} ${item.value}, 바꾸기`}
                    disabled={busy}
                    onPress={() => {
                      setFromCard(true);
                      setPage(item.key);
                    }}
                    style={({ pressed }) => [s.variable, pressed && s.pressed]}
                  >
                    <View style={s.label}>
                      <SymbolView name={item.icon} size={20} tintColor={tone.accent} />
                      <Text numberOfLines={1} style={[type.body, s.labelText]}>{item.label}</Text>
                    </View>
                    <Text numberOfLines={2} style={[type.title, s.value]}>{item.value}</Text>
                  </Pressable>
                ))}
              </ChoiceGrid>
            </SetupPage>
          );
        }}
      </SetupPager>
    </View>
  );
}

const NAME_SUGGESTIONS = ['출근길', '퇴근길', '등굣길', '집 가는 길'];

/** 목록에 보일 이름. 추천 이름은 누르면 바로 정해지고, 직접 적을 때만 버튼을 쓴다. */
function NamePage({ eyebrow, value, placeholder, disabled, onSelect }: {
  eyebrow: string;
  value: string;
  placeholder: string;
  disabled: boolean;
  onSelect: (name: string) => void;
}) {
  const [text, setText] = useState(value);
  const name = text.trim();
  return (
    <SetupPage
      eyebrow={eyebrow}
      title="어떤 이름으로 부를까요?"
      description="알림 목록에 이 이름으로 보여요. 비워 두면 기본 이름을 써요."
    >
      <TextInput
        accessibilityLabel="알림 이름"
        value={text}
        placeholder={placeholder}
        placeholderTextColor={tone.muted}
        editable={!disabled}
        maxLength={ALERT_NAME_MAX}
        returnKeyType="done"
        clearButtonMode="while-editing"
        onChangeText={setText}
        onSubmitEditing={() => onSelect(name)}
        style={s.nameInput}
      />
      {/* 적는 동안 키보드에 가리지 않도록 버튼을 입력칸 바로 아래에 둔다. */}
      <Button
        title={name ? `'${name}'(으)로 정하기` : '기본 이름 쓰기'}
        disabled={disabled}
        onPress={() => onSelect(name)}
        style={s.nameButton}
      />
      <Text style={type.body}>추천 이름</Text>
      <ChoiceGrid columns={2}>
        {NAME_SUGGESTIONS.map((label) => (
          <ChoiceTile key={label} label={label} selected={value === label} disabled={disabled} onPress={() => onSelect(label)} />
        ))}
      </ChoiceGrid>
    </SetupPage>
  );
}

/** 묶음을 누르면 바로 넘어가고, 요일을 하나씩 고를 때만 완료 버튼을 쓴다. */
function DaysPage({ eyebrow, answered, answer, days, disabled, onSelect }: Parameters<AlertQuestion['page']>[0] & {
  days: number[];
  disabled: boolean;
  onSelect: (days: number[]) => void;
}) {
  const preset = DAY_PRESETS.find((item) => answered && sameDays(item.days, days));
  const [picked, setPicked] = useState<number[]>(answered && !preset ? days : []);
  return (
    <SetupPage
      eyebrow={eyebrow}
      title="무슨 요일에 받을까요?"
      footer={picked.length ? (
        <BottomBar>
          <Button
            title={`${describeDays(picked)} 선택`}
            disabled={disabled}
            onPress={() => {
              onSelect(picked);
              answer();
            }}
          />
        </BottomBar>
      ) : null}
    >
      {DAY_PRESETS.map((item) => (
        <ChoiceCard
          key={item.label}
          label={item.label}
          description={item.description}
          selected={!picked.length && preset === item}
          disabled={disabled}
          onPress={() => {
            setPicked([]);
            onSelect(item.days);
            answer();
          }}
        />
      ))}
      <View style={s.section}>
        <Text style={type.body}>하나씩 고르기</Text>
        <ChoiceGrid columns={7}>
          {WEEKDAY_ORDER.map((day) => (
            <ChoiceTile
              small
              role="checkbox"
              key={day}
              label={WEEKDAYS[day]}
              accessibilityLabel={`${WEEKDAYS[day]}요일`}
              selected={picked.includes(day)}
              disabled={disabled}
              onPress={() => setPicked((value) => value.includes(day) ? value.filter((n) => n !== day) : [...value, day].sort())}
            />
          ))}
        </ChoiceGrid>
      </View>
    </SetupPage>
  );
}

const LEADS = [3, 5, 7, 10, 15, 20, 30, 45, 60];

function LeadPage({ eyebrow, title, minutes, disabled, onSelect }: {
  eyebrow: string;
  title: string;
  minutes: number | null;
  disabled: boolean;
  onSelect: (minutes: number) => void;
}) {
  const [text, setText] = useState(minutes && !LEADS.includes(minutes) ? String(minutes) : '');
  const number = Number(text);
  const valid = Number.isInteger(number) && number >= 1 && number <= 60;
  return (
    <SetupPage eyebrow={eyebrow} title={title}>
      <ChoiceGrid columns={3}>
        {LEADS.map((n) => (
          <ChoiceTile
            key={n}
            label={n === 60 ? '1시간' : `${n}분`}
            accessibilityLabel={`${n}분 전`}
            selected={minutes === n}
            disabled={disabled}
            onPress={() => onSelect(n)}
          />
        ))}
      </ChoiceGrid>
      <View style={[s.section, s.custom]}>
        <Text style={[type.body, s.labelText]}>다른 시간</Text>
        <TextInput
          accessibilityLabel="알림 시작, 1분에서 60분 전"
          value={text}
          placeholder="1~60"
          placeholderTextColor={tone.muted}
          editable={!disabled}
          keyboardType="number-pad"
          maxLength={2}
          onChangeText={(value) => setText(value.replace(/\D/g, ''))}
          style={s.input}
        />
        <Text style={type.strong}>분 전</Text>
        <Button variant="weak" title="선택" accessibilityLabel={`${text || '입력한'}분 전 선택`} disabled={disabled || !valid} onPress={() => onSelect(number)} />
      </View>
    </SetupPage>
  );
}

const s = StyleSheet.create({
  flow: { flex: 1, minHeight: 0 },
  summary: { padding: space.m, gap: space.s, borderRadius: round.card, backgroundColor: tone.accentWell },
  variable: { flexGrow: 1, minHeight: 96, padding: space.m, gap: space.s, borderRadius: round.card, backgroundColor: tone.card },
  pressed: { backgroundColor: tone.pressed },
  label: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  labelText: { flex: 1 },
  value: { fontVariant: ['tabular-nums'] },
  section: { marginTop: space.m, gap: space.s },
  custom: { flexDirection: 'row', alignItems: 'center' },
  input: { ...type.number, lineHeight: undefined, width: 80, height: 56, textAlign: 'center', borderRadius: round.control, backgroundColor: tone.card },
  nameButton: { marginBottom: space.l },
  nameInput: { ...type.title, lineHeight: undefined, height: 56, paddingHorizontal: space.m, borderRadius: round.control, backgroundColor: tone.card },
});
