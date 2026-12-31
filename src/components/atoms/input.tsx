import type { RefAttributes } from 'react';
import { Platform, TextInput, type TextInputInstance, type TextInputProps } from 'react-native';

import { cn } from '@/lib/utils';

/** Field from the Landfall design canvas (artboard 1b, "Inputs"). With `multiline` it is a taller box. */
export function Input({ className, ...props }: TextInputProps & RefAttributes<TextInputInstance>) {
  return (
    <TextInput
      textAlignVertical={props.multiline ? 'top' : undefined}
      placeholderClassName="text-subtle"
      className={cn(
        'border-input bg-card text-foreground font-body rounded-md border px-4 py-3.75 text-base placeholder:text-subtle',
        props.multiline && 'min-h-19 py-3',
        props.editable === false && 'opacity-50',
        Platform.select({ web: 'outline-none focus-visible:border-foreground' }),
        className
      )}
      {...props}
    />
  );
}
