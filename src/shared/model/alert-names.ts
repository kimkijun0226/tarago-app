/** @fileoverview 사용자가 붙인 알림 이름을 이 기기에 저장한다. 서버 알림에는 이름 칸이 없어 기기에만 둔다. */
import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { API_STORAGE_SCOPE } from '@/shared/api/config';

const STORAGE_KEY = `tarago-alert-names-v1-${API_STORAGE_SCOPE}`;
export const ALERT_NAME_MAX = 20;
type Transport = 'bus' | 'subway';

type NamesState = {
  names: Record<string, string>;
  hydrated: boolean;
  initialize: () => Promise<void>;
  /** 빈 이름이면 기본 이름으로 돌아간다. */
  setName: (transport: Transport, id: string, name: string | undefined) => Promise<void>;
};

export const alertNameKey = (transport: Transport, id: string) => `${transport}:${id}`;

export const useAlertNames = create<NamesState>((set, get) => ({
  names: {},
  hydrated: false,
  initialize: async () => {
    if (get().hydrated) return;
    try {
      const parsed: unknown = JSON.parse((await Storage.getItem(STORAGE_KEY)) ?? '{}');
      const names = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
        : {};
      set({ names: { ...names, ...get().names }, hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },
  setName: async (transport, id, name) => {
    const key = alertNameKey(transport, id);
    const trimmed = name?.trim().slice(0, ALERT_NAME_MAX);
    const { [key]: _previous, ...rest } = get().names;
    const names = trimmed ? { ...rest, [key]: trimmed } : rest;
    set({ names });
    await Storage.setItem(STORAGE_KEY, JSON.stringify(names));
  },
}));

/** 저장된 이름. 없으면 undefined. */
export const useAlertName = (transport: Transport, id?: string) =>
  useAlertNames((state) => (id ? state.names[alertNameKey(transport, id)] : undefined));
