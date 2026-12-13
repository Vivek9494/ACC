import { Button } from '../ui/Button';

/** Shared label for Teams empty state and list-header CTAs. */
export const ADD_TEAM_BUTTON_LABEL = 'Add Team';

export interface AddNewTeamButtonProps {
  onPress: () => void;
  className?: string;
}

/**
 * Shared Add Team CTA — secondary teal gradient + glow.
 * Used by the Teams empty state and the populated list header.
 */
export function AddNewTeamButton({
  onPress,
  className,
}: AddNewTeamButtonProps): React.ReactElement {
  return (
    <Button
      label={ADD_TEAM_BUTTON_LABEL}
      variant="secondary"
      onPress={onPress}
      className={['w-full max-w-xs', className].filter(Boolean).join(' ')}
    />
  );
}
