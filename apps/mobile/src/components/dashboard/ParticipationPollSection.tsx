import {
  PollVoteChoice,
  type ParticipationPollCardView,
  type PollVoteChoice as PollVoteChoiceType,
} from '@acc/types';
import { useEffect, useRef, useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';

import { submitParticipationPollVote } from '@acc/api-client';
import { showAppToast } from '../../lib/app-toast';
import { formatPollCloseLine } from '../../lib/venue-time';
import { radius } from '../../theme/radius';
import { TOURNAMENT_DETAILS_ACTIVE_SURFACE } from '../tournament/TournamentDetailTabBar';
import { Button } from '../ui/Button';
import { INPUT_SHADOW_STYLE } from '../ui/fieldStyles';
import { Text } from '../ui/Text';

const CORAL_ACCENT = TOURNAMENT_DETAILS_ACTIVE_SURFACE.accent;
const META_ON_CORAL = 'rgba(255, 255, 255, 0.85)';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental != null
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function animateConfirmReveal(): void {
  LayoutAnimation.configureNext({
    duration: 200,
    create: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
    update: { type: LayoutAnimation.Types.easeInEaseOut },
    delete: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
  });
}

const CHOICE_LABEL: Record<PollVoteChoiceType, string> = {
  [PollVoteChoice.In]: "Yes, I'm IN",
  [PollVoteChoice.Out]: "No, I'm OUT",
};

const CHOICE_PREFIX: Record<PollVoteChoiceType, string> = {
  [PollVoteChoice.In]: '✅',
  [PollVoteChoice.Out]: '❌',
};

function ChoiceOption({
  choice,
  selected,
  disabled,
  onPress,
}: {
  choice: PollVoteChoiceType;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}): React.ReactElement {
  const label = selected
    ? `${CHOICE_PREFIX[choice]} ${CHOICE_LABEL[choice]}`
    : CHOICE_LABEL[choice];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={[
        styles.choice,
        selected ? styles.choiceSelected : styles.choiceDefault,
        disabled && styles.choiceDisabled,
      ]}
    >
      <Text
        style={[
          styles.choiceLabel,
          selected ? styles.choiceLabelSelected : styles.choiceLabelDefault,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export interface ParticipationPollSectionProps {
  poll: ParticipationPollCardView;
  onPollUpdated: () => void;
}

/** Inline poll voting UI — embedded in the Home participation / upcoming match cards. */
export function ParticipationPollSection({
  poll: initialPoll,
  onPollUpdated,
}: ParticipationPollSectionProps): React.ReactElement {
  const [poll, setPoll] = useState(initialPoll);
  /** Pending tap selection; null means show the saved vote highlight only. */
  const [pending, setPending] = useState<PollVoteChoiceType | null>(null);
  const [working, setWorking] = useState(false);
  const confirmVisibleRef = useRef(false);

  useEffect(() => {
    setPoll(initialPoll);
    setPending(null);
  }, [initialPoll]);

  const savedVote = poll.userVote;
  const highlighted = pending ?? savedVote;
  const showConfirm =
    poll.isOpen && pending != null && pending !== savedVote;
  const optionsDisabled = !poll.isOpen || working;

  useEffect(() => {
    if (confirmVisibleRef.current === showConfirm) {
      return;
    }
    confirmVisibleRef.current = showConfirm;
    animateConfirmReveal();
  }, [showConfirm]);

  function handleChoicePress(choice: PollVoteChoiceType): void {
    if (!poll.isOpen || working) {
      return;
    }
    if (choice === savedVote) {
      setPending(null);
      return;
    }
    setPending(choice);
  }

  async function handleConfirm(): Promise<void> {
    if (!pending || !poll.isOpen || pending === savedVote) {
      return;
    }
    const choice = pending;
    setWorking(true);
    try {
      const updated = await submitParticipationPollVote(poll.pollId, {
        choice,
      });
      setPoll(updated);
      setPending(null);
      onPollUpdated();
    } catch {
      showAppToast("Couldn't save your response. Try again.");
    } finally {
      setWorking(false);
    }
  }

  const confirmLabel =
    pending === PollVoteChoice.Out ? 'Confirm OUT' : 'Confirm IN';

  return (
    <View style={styles.root}>
      <Text style={styles.title} numberOfLines={1}>
        Are you playing?
      </Text>

      <View style={styles.choicesRow}>
        <ChoiceOption
          choice={PollVoteChoice.In}
          selected={highlighted === PollVoteChoice.In}
          disabled={optionsDisabled}
          onPress={() => handleChoicePress(PollVoteChoice.In)}
        />
        <ChoiceOption
          choice={PollVoteChoice.Out}
          selected={highlighted === PollVoteChoice.Out}
          disabled={optionsDisabled}
          onPress={() => handleChoicePress(PollVoteChoice.Out)}
        />
      </View>

      {showConfirm ? (
        <View style={styles.confirmWrap}>
          <Button
            variant="secondary"
            label={confirmLabel}
            loading={working}
            disabled={working}
            onPress={() => void handleConfirm()}
            fullWidth
          />
        </View>
      ) : null}

      {!poll.isOpen ? (
        <Text style={styles.closedLine}>Poll closed</Text>
      ) : poll.closesAt ? (
        <Text style={styles.closesLine}>
          Closes {formatPollCloseLine(poll.closesAt, poll.timezone, poll.timezoneFallback)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 0,
    overflow: 'visible',
  },
  title: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  choicesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  choice: {
    flex: 1,
    borderRadius: radius,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  choiceDefault: {
    borderWidth: 0,
    backgroundColor: '#FFFFFF',
    ...INPUT_SHADOW_STYLE,
  },
  /** Shared selected chrome for IN and OUT (teal). */
  choiceSelected: {
    borderWidth: 1.5,
    borderColor: '#01B4BA',
    backgroundColor: '#DFF6F6',
  },
  choiceDisabled: {
    opacity: 0.7,
  },
  choiceLabel: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  choiceLabelDefault: {
    color: CORAL_ACCENT,
  },
  choiceLabelSelected: {
    color: '#00858A',
  },
  closesLine: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 14,
    lineHeight: 20,
    color: META_ON_CORAL,
    marginTop: 12,
  },
  closedLine: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: META_ON_CORAL,
    marginTop: 12,
  },
  /** 12px below IN/OUT; overflow visible for teal glow. */
  confirmWrap: {
    marginTop: 12,
    overflow: 'visible',
  },
});
