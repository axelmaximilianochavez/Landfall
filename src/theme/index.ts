import { colorScheme, useColorScheme } from 'nativewind';
import { Appearance, Platform } from 'react-native';

import { savedChoice } from '@/lib/saved-choice';

import { dark, light } from './palette';

/**
 * Light or dark. Classes like `bg-card` follow the theme on their own; icons
 * and drawings take their colours from `useColors()`.
 */
export type Theme = 'light' | 'dark' | 'auto';
export type ColorName = keyof typeof light;
export type Colors = Record<ColorName, string>;

function apply(theme: Theme) {
  // On web NativeWind cannot follow the system by itself.
  const system = Platform.OS === 'web' ? (Appearance.getColorScheme() === 'dark' ? 'dark' : 'light') : 'system';
  colorScheme.set(theme === 'auto' ? system : theme);
}

const choice = savedChoice<Theme>('landfall.theme.v1', ['light', 'dark', 'auto'], 'auto', apply);

if (Platform.OS === 'web') {
  Appearance.addChangeListener(() => {
    if (choice.get() === 'auto') apply('auto');
  });
}

export const useTheme = choice.useChoice;
export const setTheme = choice.pick;
export const useSavedTheme = choice.useSaved;

export function useIsDark(): boolean {
  return useColorScheme().colorScheme === 'dark';
}

/** The colours of the theme on screen, for what cannot take a class. */
export function useColors(): Colors {
  return useIsDark() ? dark : light;
}
