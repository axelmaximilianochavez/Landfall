import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import type { Label } from './i18n';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Condition = { label: Label; icon: IconName; nightIcon?: IconName };

/**
 * WMO weather codes, as Open-Meteo documents them, folded into the icons
 * MaterialCommunityIcons has. Unknown codes fall back to cloudy.
 */
export function describeWeather(code: number): Condition {
  if (code === 0) return { label: 'Clear', icon: 'weather-sunny', nightIcon: 'weather-night' };
  if (code === 1) return { label: 'Mainly clear', icon: 'weather-sunny', nightIcon: 'weather-night' };
  if (code === 2)
    return { label: 'Partly cloudy', icon: 'weather-partly-cloudy', nightIcon: 'weather-night-partly-cloudy' };
  if (code === 3) return { label: 'Overcast', icon: 'weather-cloudy' };
  if (code === 45 || code === 48) return { label: 'Fog', icon: 'weather-fog' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', icon: 'weather-rainy' };
  if (code === 61 || code === 80) return { label: 'Light rain', icon: 'weather-rainy' };
  if (code === 63 || code === 81) return { label: 'Rain', icon: 'weather-pouring' };
  if (code === 65 || code === 82) return { label: 'Heavy rain', icon: 'weather-pouring' };
  if (code === 66 || code === 67) return { label: 'Freezing rain', icon: 'weather-snowy-rainy' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snow', icon: 'weather-snowy' };
  if (code === 95) return { label: 'Thunderstorm', icon: 'weather-lightning' };
  if (code === 96 || code === 99) return { label: 'Thunderstorm, hail', icon: 'weather-lightning-rainy' };
  return { label: 'Cloudy', icon: 'weather-cloudy' };
}
