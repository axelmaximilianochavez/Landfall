import AntDesign from '@expo/vector-icons/AntDesign';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import { useColors, type ColorName } from '@/theme';
import { ICON } from '@/theme/tokens';

type AntName = ComponentProps<typeof AntDesign>['name'];

/** A Material Community icon, or an Ant Design one with `ant:` in front. */
export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'] | `ant:${AntName}`;

type Props = {
  name: IconName;
  size?: keyof typeof ICON;
  /** A colour of the theme, or any other colour as it is. */
  color?: ColorName | (string & {});
};

/** Every icon of the app. The sizes are in theme/tokens.js. */
export function Icon({ name, size = 'xl', color = 'foreground' }: Props) {
  const colors = useColors();
  const look = { size: ICON[size], color: colors[color as ColorName] ?? color };
  return name.startsWith('ant:') ? (
    <AntDesign name={name.slice(4) as AntName} {...look} />
  ) : (
    <MaterialCommunityIcons name={name as ComponentProps<typeof MaterialCommunityIcons>['name']} {...look} />
  );
}
