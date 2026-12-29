import { Switch } from 'react-native';

import { useColors } from '@/theme';

/** An on/off switch. */
export function Toggle({
  on,
  disabled,
  label,
  onChange,
}: {
  on: boolean;
  disabled?: boolean;
  /** For screen readers, when the row does not say it. */
  label?: string;
  onChange: (on: boolean) => void;
}) {
  const colors = useColors();
  return (
    <Switch
      value={on}
      disabled={disabled}
      accessibilityLabel={label}
      onValueChange={onChange}
      trackColor={{ true: colors.transit, false: colors.input }}
      thumbColor={colors.white}
      style={disabled ? { opacity: 0.45 } : undefined}
    />
  );
}
