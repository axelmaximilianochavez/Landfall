import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';

/** The main button of a form. While something is missing it is grey, and a line above it says what. */
export function SubmitButton({
  label,
  missing,
  busy = false,
  onPress,
}: {
  label: string;
  /** What to fill in first. null: nothing. */
  missing: string | null;
  /** Already sending or saving. */
  busy?: boolean;
  onPress: () => void;
}) {
  return (
    <>
      {missing && !busy ? (
        <Text variant="caption" className="text-center" accessibilityLiveRegion="polite">
          {missing}
        </Text>
      ) : null}
      <Button size="block" onPress={onPress} disabled={!!missing || busy}>
        <Text numberOfLines={1} className="shrink">
          {label}
        </Text>
      </Button>
    </>
  );
}
