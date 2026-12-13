import type { TeamSummary } from '@acc/types';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, palette } from '@/theme/colors';
import { radius } from '@/theme/radius';

import { FIELD_ORANGE } from '../ui/fieldStyles';
import { MarqueeText } from '../ui/MarqueeText';
import { OverflowMenu, type OverflowMenuAction } from '../ui/OverflowMenu';
import { Text } from '../ui/Text';

const LOGO_SIZE = 52;
const CARD_BG = '#F5FEFE';
const CARD_BG_PRESSED = '#EDF9FA';
const FALLBACK_BG = '#E2EBF2';
const BORDER = colors.border;

/**
 * Soft navy-tinted card shadow (RN 0.76+ `boxShadow`).
 * Outer wrapper only — never pair with overflow:hidden.
 */
const TEAM_CARD_SHADOW = {
  boxShadow:
    '0px 8px 24px -12px rgba(1, 64, 109, 0.14), 0px 2px 6px rgba(1, 64, 109, 0.05)',
} as const;

function formatMemberCount(count: number): string {
  return `${count} Member${count === 1 ? '' : 's'}`;
}

function teamInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function TeamCardLogo({
  name,
  logoUrl,
}: {
  name: string;
  logoUrl: string | null;
}): React.ReactElement {
  const resolved = logoUrl?.trim() ? logoUrl.trim() : null;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  const showImage = Boolean(resolved && !failed);

  return (
    <View style={styles.logoRing}>
      {showImage && resolved ? (
        <Image
          source={{ uri: resolved }}
          style={styles.logoImage}
          contentFit="cover"
          cachePolicy="memory-disk"
          onError={() => setFailed(true)}
          accessibilityLabel={`${name} logo`}
        />
      ) : (
        <View style={styles.logoFallback} accessibilityLabel={name}>
          <Text className="font-sans-semibold text-[18px] text-on-surface">
            {teamInitials(name)}
          </Text>
        </View>
      )}
    </View>
  );
}

export interface TeamListItemProps {
  team: TeamSummary;
  onPress: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

/** Team card — logo, name, member count; overflow Edit / Delete when permitted. */
export function TeamListItem({
  team,
  onPress,
  onEdit,
  onDelete,
}: TeamListItemProps): React.ReactElement {
  const [pressed, setPressed] = useState(false);

  const menuActions = useMemo((): OverflowMenuAction[] => {
    const actions: OverflowMenuAction[] = [];
    if (onEdit) {
      actions.push({
        key: 'edit',
        label: 'Edit',
        icon: 'pencil',
        secondary: true,
        onPress: onEdit,
      });
    }
    if (onDelete) {
      actions.push({
        key: 'delete',
        label: 'Delete',
        icon: 'trash-outline',
        destructive: true,
        onPress: onDelete,
      });
    }
    return actions;
  }, [onDelete, onEdit]);

  const showActions = menuActions.length > 0;

  return (
    <View
      style={[
        styles.shadowWrap,
        TEAM_CARD_SHADOW,
        pressed ? styles.shadowWrapPressed : null,
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={`${team.name}, ${formatMemberCount(team.memberCount)}`}
        style={[styles.card, pressed ? styles.cardPressed : null]}
      >
        <TeamCardLogo name={team.name} logoUrl={team.logoUrl} />
        <View style={styles.textCol}>
          <MarqueeText
            text={team.name}
            style={styles.teamName}
            containerStyle={styles.teamNameShell}
            align="left"
          />
          <Text
            className="mt-0.5 font-sans text-[13px]"
            style={{ color: palette.navySecondary }}
          >
            {formatMemberCount(team.memberCount)}
          </Text>
        </View>
        {showActions ? (
          <OverflowMenu
            actions={menuActions}
            accessibilityLabel={`More options for ${team.name}`}
            iconColor={FIELD_ORANGE}
            triggerVariant="plain"
          />
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  shadowWrap: {
    borderRadius: radius,
    backgroundColor: CARD_BG,
  },
  shadowWrapPressed: {
    transform: [{ scale: 0.98 }],
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD_BG,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 14,
  },
  cardPressed: {
    backgroundColor: CARD_BG_PRESSED,
  },
  logoRing: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: radius,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    backgroundColor: FALLBACK_BG,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  logoFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FALLBACK_BG,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  teamName: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  teamNameShell: {
    flex: 1,
    minWidth: 0,
  },
});
