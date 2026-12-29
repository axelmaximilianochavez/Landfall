import { useState, type ComponentProps } from 'react';
import { Linking, View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { TextButton } from '@/components/atoms/text-button';
import { logError } from '@/lib/error';
import { useT } from '@/lib/i18n';
import {
  PHOTO_PROBLEM,
  pickPhoto,
  takePhoto,
  type CapturedPhoto,
  type PhotoProblem,
} from '@/lib/photo-capture';

/** A small button with an icon, for anything about a photo. */
export function PhotoButton({
  label,
  destructive,
  ...props
}: Omit<ComponentProps<typeof Button>, 'variant' | 'size' | 'children'> & { label: string; destructive?: boolean }) {
  return (
    <Button variant={destructive ? 'destructive' : 'outline'} size="chip" {...props}>
      <Text>{label}</Text>
    </Button>
  );
}

/** Why a photo did not work, with a way to Settings when a permission is missing. */
export function PhotoProblemNote({ problem }: { problem: PhotoProblem | null }) {
  const t = useT();
  const message = problem && PHOTO_PROBLEM[problem];
  if (!message) return null;
  return (
    <View className="items-start gap-1">
      <Text variant="error">{t(message)}</Text>
      {problem.endsWith('-denied') ? (
        <TextButton variant="caption" className="text-foreground underline" onPress={() => Linking.openSettings()}>
          {t('Open Settings')}
        </TextButton>
      ) : null}
    </View>
  );
}

type Source = 'camera' | 'gallery';

/**
 * "Take photo" and "From gallery", the same everywhere. Show it only while
 * there is room for a photo, so a new one never replaces an old one.
 * A gallery photo is a temporary file: call keepPhoto() before saving it.
 */
export function AddPhoto({
  onAdd,
  locate = true,
}: {
  onAdd: (photo: CapturedPhoto) => void | Promise<void>;
  /** Save where it was taken. Not needed for a receipt. */
  locate?: boolean;
}) {
  const t = useT();
  const [busy, setBusy] = useState<Source | null>(null);
  const [problem, setProblem] = useState<PhotoProblem | null>(null);

  const add = async (from: Source) => {
    setBusy(from);
    setProblem(null);
    try {
      const result = from === 'camera' ? await takePhoto({ locate }) : await pickPhoto();
      if (result.ok) await onAdd(result.photo);
      else setProblem(result.reason);
    } catch (error) {
      logError(error, 'photo');
      setProblem('failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap gap-2">
        <PhotoButton
          icon="camera-outline"
          label={busy === 'camera' ? t('Opening…') : t('Take photo')}
          onPress={() => add('camera')}
          disabled={!!busy}
        />
        <PhotoButton
          icon="image-outline"
          label={busy === 'gallery' ? t('Opening…') : t('From gallery')}
          onPress={() => add('gallery')}
          disabled={!!busy}
        />
      </View>
      <PhotoProblemNote problem={problem} />
    </View>
  );
}
