import { StyleSheet, Text, View } from 'react-native';
import { round, space, tone, type } from './design';

/** 문장 조각. 문자열은 그대로 읽고 { tag }는 바꿀 수 있는 값이라 작은 태그로 감싼다. */
export type SentencePart = string | { tag: string };

export function sentenceText(parts: SentencePart[]) {
  return parts.map((part) => (typeof part === 'string' ? part : part.tag)).join('');
}

/**
 * 설명 문장 안의 값(요일·시간·반경 등)을 글자 옆 태그로 보여준다.
 * 띄어쓰기 단위로 묶어 줄을 바꾸므로 '07:00부터'처럼 태그와 조사가 떨어지지 않는다.
 * tinted는 옅은 파란 면 위에 올릴 때 쓴다.
 */
export function TagSentence({ parts, tinted = false }: { parts: SentencePart[]; tinted?: boolean }) {
  const words: SentencePart[][] = [[]];
  for (const part of parts) {
    if (typeof part !== 'string') {
      words[words.length - 1].push(part);
      continue;
    }
    part.split(/(\s+)/).forEach((piece) => {
      if (!piece) return;
      if (/^\s+$/.test(piece)) words.push([]);
      else words[words.length - 1].push(piece);
    });
  }
  const textStyle = [type.strong, tinted && { color: tone.accentText }];
  return (
    <View style={s.sentence} accessible accessibilityLabel={sentenceText(parts)}>
      {words.filter((word) => word.length).map((word, index, list) => (
        <View key={index} style={s.word}>
          {word.map((part, at) => typeof part === 'string'
            ? <Text key={at} style={textStyle}>{part}</Text>
            : (
              <View key={at} style={[s.tag, tinted && s.tagOnTint]}>
                <Text style={[type.strong, s.tagText]}>{part.tag}</Text>
              </View>
            ))}
          {index < list.length - 1 ? <Text style={textStyle}> </Text> : null}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: space.s },
  word: { flexDirection: 'row', alignItems: 'center' },
  tag: { minHeight: 32, justifyContent: 'center', paddingHorizontal: space.s, borderRadius: round.inner, backgroundColor: tone.accentWell },
  tagOnTint: { backgroundColor: tone.surface },
  tagText: { color: tone.accentText },
});
