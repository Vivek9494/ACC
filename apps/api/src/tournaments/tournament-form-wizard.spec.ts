import {
  TOURNAMENT_FIELD_ORDER,
  TOURNAMENT_WIZARD_STEP_BY_FIELD,
  firstTournamentFieldError,
  pickTournamentFormErrorsForStep,
  tournamentWizardStepForErrors,
  tournamentWizardStepForField,
} from '@acc/types';

describe('tournament form wizard steps', () => {
  it('maps every validated field to a step', () => {
    expect(TOURNAMENT_FIELD_ORDER.every((key) => TOURNAMENT_WIZARD_STEP_BY_FIELD[key] != null)).toBe(
      true,
    );
  });

  it('keeps identity fields on Basics and dates on Schedule', () => {
    expect(tournamentWizardStepForField('name')).toBe(1);
    expect(tournamentWizardStepForField('tournamentDates')).toBe(2);
    expect(tournamentWizardStepForField('auctionDate')).toBe(2);
  });

  it('filters errors to the current step and jumps to the first failing step', () => {
    const errors = {
      name: 'Enter a name',
      tournamentDates: 'Pick match dates',
    };
    expect(pickTournamentFormErrorsForStep(errors, 1)).toEqual({ name: 'Enter a name' });
    expect(pickTournamentFormErrorsForStep(errors, 2)).toEqual({
      tournamentDates: 'Pick match dates',
    });
    expect(pickTournamentFormErrorsForStep(errors, 3)).toEqual({});
    expect(firstTournamentFieldError(errors)).toBe('name');
    expect(tournamentWizardStepForErrors(errors)).toBe(1);
    expect(tournamentWizardStepForErrors({ tournamentDates: 'Pick match dates' })).toBe(2);
    expect(tournamentWizardStepForErrors({})).toBeNull();
  });
});
