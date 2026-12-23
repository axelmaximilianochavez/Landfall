import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useT } from '@/lib/i18n';
import {
  PHOTO_PROBLEM,
  pickPhoto,
  takePhoto,
  type CapturedPhoto,
  type PhotoProblem,
} from '@/lib/photo-capture';
import { useColors } from '@/lib/theme';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** A small button with an icon, for anything about a photo. */
export function PhotoButton({
  icon,
  label,
  destructive,
  ...props
}: { icon: IconName; label: string; destructive?: boolean } & Omit<
  React.ComponentProps<typeof Button>,
  'variant' | 'size' | 'children'
>) {
  const colors = useColors();
  return (
    <Button variant={destructive ? 'destructive' : 'outline'} size="chip" {...props}>
      <View className="flex-row items-center gap-[6px]">
        <MaterialCommunityIcons name={icon} size={16} color={destructive ? colors.owedStrong : colors.foreground} />
        <Text className="text-[13px]">{label}</Text>
      </View>
    </Button>
  );
}

/** Why a photo did not work, with a way to Settings when a permission is missing. */
export function PhotoProblemNote({ problem }: { problem: PhotoProblem | null }) {
  const t = useT();
  const message = problem && PHOTO_PROBLEM[problem];
  if (!message) return null;
  return (
    <View className="gap-1">
      <Text variant="caption" className="text-owed-strong">
        {t(message)}
      </Text>
      {problem.endsWith('-denied') ? (
        <Pressable onPress={() => Linking.openSettings()} accessibilityRole="link">
          <Text variant="caption" className="text-foreground underline">
            {t('Open Settings')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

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
  const [busy, setBusy] = useState<'camera' | 'gallery' | null>(null);
  const [problem, setProblem] = useState<PhotoProblem | null>(null);

  const add = async (from: 'camera' | 'gallery') => {
    setBusy(from);
    setProblem(null);
    try {
      const result = from === 'camera' ? await takePhoto({ locate }) : await pickPhoto();
      if (result.ok) await onAdd(result.photo);
      else setProblem(result.reason);
    } catch {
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
