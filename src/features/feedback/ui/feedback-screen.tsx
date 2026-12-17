import { AppHeader } from '@/shared/ui/app-header';
import { useState } from 'react';
import {
  Alert,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-screens/experimental';
import { SymbolView } from 'expo-symbols';
import type { ImagePickerAsset } from 'expo-image-picker';
import { requireOptionalNativeModule } from 'expo';
import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { round, space, tone, type } from '@/shared/ui/design';
import { BottomBar, Button, Card, palette } from '@/shared/ui/tds';
import { sendFeedback } from '../api/send-feedback';

/** 제목만으로도 보낼 수 있는 의견 작성 화면. 실패하면 작성 내용과 사진을 유지한다. */
export function FeedbackScreen() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [image, setImage] = useState<ImagePickerAsset | null>(null);
  const mutation = useMutation({
    mutationFn: sendFeedback,
    retry: false,
    onSuccess: () => {
      setTitle('');
      setContent('');
      setImage(null);
      Alert.alert('의견을 보냈어요');
    },
    onError: (error) => {
      const message = isAxiosError(error) ? error.response?.data?.message : undefined;
      Alert.alert(
        '전송 실패',
        typeof message === 'string' ? message : '잠시 후 다시 시도해주세요.',
      );
    },
  });
  async function pickImage() {
    if (!requireOptionalNativeModule('ExponentImagePicker')) {
      Alert.alert(
        '앱 업데이트가 필요해요',
        '사진 첨부는 새로 빌드한 앱에서 사용할 수 있습니다. 제목과 내용은 지금도 보낼 수 있어요.',
      );
      return;
    }
    try {
      const ImagePicker = await import('expo-image-picker');
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        base64: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024)
        return Alert.alert('5MB 이하의 이미지를 선택해주세요.');
      if (asset.mimeType && !['image/jpeg', 'image/png', 'image/webp'].includes(asset.mimeType))
        return Alert.alert('JPG, PNG, WebP 이미지를 선택해주세요.');
      setImage(asset);
    } catch {
      Alert.alert('사진을 열지 못했어요', '다시 시도해주세요.');
    }
  }
  return (
    <SafeAreaView style={s.screen} edges={{ top: true, bottom: true, left: true, right: true }}>
      <ScrollView
        style={{ flex: 1 }}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={s.body}
      >
        <View>
          <AppHeader title="의견 보내기" large />
          <Text style={type.body}>불편한 점이나 바라는 기능을 알려주세요.</Text>
        </View>
        <Card>
        <View style={s.field}>
          <Text style={type.strong}>제목</Text>
          <TextInput
            accessibilityLabel="제목, 필수"
            value={title}
            onChangeText={setTitle}
            editable={!mutation.isPending}
            maxLength={100}
            placeholder="어떤 이야기인가요?"
            placeholderTextColor={palette.grey500}
            style={s.input}
          />
        </View>
        <View style={s.field}>
          <Text style={type.strong}>내용</Text>
          <TextInput
            accessibilityLabel="내용, 선택"
            value={content}
            onChangeText={setContent}
            editable={!mutation.isPending}
            maxLength={5000}
            multiline
            textAlignVertical="top"
            placeholder={'언제, 어디서, 어떤 상황이었는지 적어주시면 큰 도움이 돼요. (선택)'}
            placeholderTextColor={palette.grey500}
            style={[s.input, s.content]}
          />
        </View>
        <View style={s.field}>
          <Text style={type.strong}>사진</Text>
          {image ? (
            <View style={s.preview}>
              <Image source={{ uri: image.uri }} style={s.image} />
              <Pressable
                disabled={mutation.isPending}
                accessibilityRole="button"
                accessibilityLabel="첨부 이미지 삭제"
                hitSlop={space.s}
                onPress={() => setImage(null)}
                style={s.remove}
              >
                <SymbolView
                  name={{ ios: 'xmark', android: 'close' }}
                  size={16}
                  weight="bold"
                  tintColor={tone.onAccent}
                />
              </Pressable>
            </View>
          ) : (
            <Button
              variant="neutral"
              icon={{ ios: 'photo', android: 'add_photo_alternate' }}
              title="사진 첨부"
              accessibilityLabel="이미지 첨부"
              disabled={mutation.isPending}
              onPress={() => void pickImage()}
            />
          )}
        </View>
        </Card>
      </ScrollView>
      <BottomBar>
        <Button
          title="보내기"
          accessibilityLabel="의견 보내기"
          busy={mutation.isPending}
          disabled={!title.trim()}
          onPress={() => {
            Keyboard.dismiss();
            mutation.mutate({ title, content, image });
          }}
        />
      </BottomBar>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: tone.page },
  body: { paddingHorizontal: space.m, paddingBottom: space.l, gap: space.l },
  field: { gap: space.s },
  input: {
    minHeight: 56,
    padding: space.m,
    borderRadius: round.control,
    backgroundColor: tone.well,
    color: palette.grey900,
    fontSize: 16,
  },
  content: { minHeight: 160, lineHeight: 24 },
  preview: { width: 128, height: 128 },
  image: { width: 128, height: 128, borderRadius: round.control },
  remove: {
    position: 'absolute',
    top: space.s,
    right: space.s,
    width: 32,
    height: 32,
    borderRadius: round.inner,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(25, 31, 40, 0.64)',
  },
});
