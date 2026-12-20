import { PREVIOUS_OVER_BOWLER_HINT, type BowlerPickerPlayerRow } from '@acc/types';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { BowlerPickerRow } from '../../src/components/scoring/BowlerPickerRow';

const row = (overrides: Partial<BowlerPickerPlayerRow>): BowlerPickerPlayerRow => ({
  userId: 'a1',
  firstName: 'Aditya',
  lastName: 'Reddy',
  profilePhotoUrl: null,
  bowlingType: null,
  bowlingTypeLabel: 'Right-arm fast',
  figuresOmRw: null,
  isExternal: false,
  selectable: true,
  selected: false,
  ineligibility: null,
  ineligibilityHint: null,
  ...overrides,
});

describe('mobile Select Bowler row (server Law 17.8 eligibility)', () => {
  it('shows the previous-over hint and ignores presses on an ineligible bowler', () => {
    const onPress = jest.fn();
    render(
      <BowlerPickerRow
        row={row({ selectable: false, ineligibilityHint: PREVIOUS_OVER_BOWLER_HINT })}
        onPress={onPress}
      />,
    );
    expect(screen.getByText(PREVIOUS_OVER_BOWLER_HINT)).toBeTruthy();
    fireEvent.press(screen.getByText('Aditya Reddy'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('an eligible bowler can be picked', () => {
    const onPress = jest.fn();
    render(<BowlerPickerRow row={row({})} onPress={onPress} />);
    fireEvent.press(screen.getByText('Aditya Reddy'));
    expect(onPress).toHaveBeenCalledWith('a1');
  });
});
