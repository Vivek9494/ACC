import { Ionicons } from '@expo/vector-icons';
import {
  TOURNAMENT_WIZARD_STEP_LABELS,
  type TournamentWizardStep,
} from '@acc/types';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';
import { colors } from '@/theme/colors';

import { Text } from '../ui/Text';

const STEPS: readonly TournamentWizardStep[] = [1, 2, 3];

export function TournamentFormWizardStepper({
  step,
  onSelectStep,
}: {
  step: TournamentWizardStep;
  onSelectStep: (next: TournamentWizardStep) => void;
}): React.ReactElement {
  return (
    <View className="flex-row items-center px-1" accessibilityRole="tablist">
      {STEPS.map((item, index) => {
        const done = item < step;
        const current = item === step;
        return (
          <Fragment key={item}>
            {index > 0 ? (
              <View
                className={`mb-5 h-0.5 w-8 flex-shrink ${
                  step >= item ? 'bg-teal' : 'bg-outline-variant'
                }`}
              />
            ) : null}
            <Pressable
              onPress={() => onSelectStep(item)}
              accessibilityRole="tab"
              accessibilityState={{ selected: current }}
              accessibilityLabel={`${TOURNAMENT_WIZARD_STEP_LABELS[item]}, step ${item} of 3${
                done ? ', completed' : current ? ', current' : ''
              }`}
              className="min-w-0 flex-1 items-center gap-1"
            >
              <View
                className={`h-7 w-7 items-center justify-center rounded-full ${
                  done
                    ? 'bg-teal'
                    : current
                      ? 'bg-primary'
                      : 'border border-outline-variant bg-surface'
                }`}
              >
                {done ? (
                  <Ionicons name="checkmark" size={16} color={colors.text} />
                ) : (
                  <Text
                    className={`font-sans-semibold text-sm ${
                      current ? 'text-text' : 'text-on-surface-variant'
                    }`}
                  >
                    {item}
                  </Text>
                )}
              </View>
              <Text
                numberOfLines={1}
                className={`font-sans text-caption ${
                  current ? 'font-sans-semibold text-text' : 'text-on-surface-variant'
                }`}
              >
                {TOURNAMENT_WIZARD_STEP_LABELS[item]}
              </Text>
            </Pressable>
          </Fragment>
        );
      })}
    </View>
  );
}
