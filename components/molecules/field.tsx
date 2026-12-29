import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';

import { Input } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';
import { cn } from '@/lib/utils';

type FieldProps = {
  label: string;
  /** A line of help under it. */
  hint?: string;
  /** Shares the line with the field next to it. */
  half?: boolean;
};

/** A label above something you fill in. */
export function Field({ label, hint, half, children }: FieldProps & { children: ReactNode }) {
  return (
    <View className={cn('gap-1.75', half && 'flex-1')}>
      <Text variant="label">{label}</Text>
      {children}
      {hint ? <Text variant="caption">{hint}</Text> : null}
    </View>
  );
}

/** A label and a text box. Takes everything a TextInput takes. */
export function TextField({ label, hint, half, ...input }: FieldProps & ComponentProps<typeof Input>) {
  return (
    <Field label={label} hint={hint} half={half}>
      <Input {...input} />
    </Field>
  );
}

/** Two fields side by side. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <View className="flex-row gap-3">{children}</View>;
}
