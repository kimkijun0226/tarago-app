/** @fileoverview 지도에 늘 보이는 내 장소(집·회사 등)를 이 기기에 저장한다. 서버에는 보내지 않는다. */
import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { PLACE_COLORS } from './place-icons';

const STORAGE_KEY = 'tarago-saved-places-v1';
export const MAX_PLACES = 20;

export type SavedPlace = { id: string; name: string; icon: string; color: string; latitude: number; longitude: number };

const isPlace = (value: unknown): value is SavedPlace => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return ['id', 'name', 'icon', 'color'].every((key) => typeof item[key] === 'string') &&
    typeof item.latitude === 'number' && Math.abs(item.latitude) <= 90 &&
    typeof item.longitude === 'number' && Math.abs(item.longitude) <= 180;
};

type PlacesState = {
  places: SavedPlace[];
  hydrated: boolean;
  initialize: () => Promise<void>;
  save: (place: Omit<SavedPlace, 'id'> & { id?: string }) => Promise<SavedPlace>;
  remove: (id: string) => Promise<void>;
};

async function write(places: SavedPlace[]) {
  await Storage.setItem(STORAGE_KEY, JSON.stringify(places));
}

export const useSavedPlaces = create<PlacesState>((set, get) => ({
  places: [],
  hydrated: false,
  initialize: async () => {
    if (get().hydrated) return;
    try {
      const parsed: unknown = JSON.parse((await Storage.getItem(STORAGE_KEY)) ?? '[]');
      set({ places: Array.isArray(parsed) ? parsed.filter(isPlace) : [], hydrated: true });
    } catch {
      set({ places: [], hydrated: true });
    }
  },
  save: async (input) => {
    const name = input.name.trim();
    if (!name) throw new Error('이름을 적어주세요.');
    const current = get().places;
    if (!input.id && current.length >= MAX_PLACES) throw new Error(`내 장소는 ${MAX_PLACES}곳까지 저장할 수 있어요.`);
    const place: SavedPlace = {
      ...input,
      name: name.slice(0, 20),
      color: PLACE_COLORS.includes(input.color) ? input.color : PLACE_COLORS[0],
      id: input.id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    };
    const places = input.id ? current.map((item) => (item.id === input.id ? place : item)) : [...current, place];
    await write(places);
    set({ places });
    return place;
  },
  remove: async (id) => {
    const places = get().places.filter((item) => item.id !== id);
    await write(places);
    set({ places });
  },
}));
