import {
  APL_TOURNAMENT_TYPE_CODE,
  APP_SHORT_NAME,
  BallType,
  CitySelection,
  DEFAULT_VENUE_TIMEZONE,
  TOURNAMENT_FIELD_LIMITS,
  TournamentType,
  buildCreateTournamentRequest,
  buildKnockoutTeamCountOptions,
  buildKnockoutTeamCountOptionsForCreate,
  buildUpdateTournamentRequest,
  mapApiFieldsToTournamentForm,
  resolveTournamentFormDates,
  supportsKnockoutStageOnCreate,
  splitIsoToLocalDateAndTime,
  tournamentFeeToInputString,
  utcMidnightIsoToDateOnly,
  validateCreateTournamentForm,
  validateUpdateTournamentForm,
  type CreateTournamentFormInput,
  type CreateTournamentRequest,
  type TournamentEditFormData,
  type TournamentFormFieldErrors,
  type TournamentTypeDefinitionCatalogEntry,
  type UpdateTournamentRequest,
} from '@acc/types';

export type TournamentFormMode = 'create' | 'edit';

/** Everything the Add / Edit Tournament form holds (strings as typed; mirrors the mobile form state). */
export interface TournamentFormValues {
  name: string;
  year: string | null;
  ballType: BallType | null;
  /** Tennis: individual match days (YYYY-MM-DD). */
  tournamentDates: string[];
  /** Leather: inclusive span. */
  leatherFromDate: string;
  leatherEndDate: string;
  provinceId: string | null;
  citySelection: CitySelection | null;
  /** Tennis APL scope — the catalog type whose centers participate. */
  tournamentTypeDefinitionId: string | null;
  centerIds: string[];
  locationAddress: string;
  latitude: number | null;
  longitude: number | null;
  numberOfTeams: string | null;
  playersPerTeam: string;
  knockoutTeamCount: string | null;
  hasRegistrationWindow: boolean;
  registrationOpenDate: string;
  registrationOpenTime: string;
  registrationCloseDate: string;
  registrationCloseTime: string;
  feeFullTime: string;
  feePartTime: string;
  hasAuctionDate: boolean;
  auctionDate: string;
  auctionTime: string;
  impactPlayerEnabled: boolean;
  videoRequired: boolean;
  videoUploadStartDate: string;
  videoUploadStartTime: string;
  videoUploadEndDate: string;
  videoUploadEndTime: string;
}

/** Server facts the Edit form needs to lock fields and enforce scheduling constraints. */
export interface TournamentEditContext {
  tournamentType: TournamentType;
  minTeamCount: number;
  datesWithMatches: string[];
  groupCount: number;
  hasKnockoutBracket: boolean;
  venueTimezone: string;
  /** Setup changes on such a tournament ask for confirmation first (mobile parity). */
  hasTeamsOrMatches: boolean;
  initialLeatherFromDate: string;
  initialLeatherEndDate: string;
}

export function emptyTournamentForm(year: number = new Date().getFullYear()): TournamentFormValues {
  return {
    name: '',
    year: String(year),
    ballType: null,
    tournamentDates: [],
    leatherFromDate: '',
    leatherEndDate: '',
    provinceId: null,
    citySelection: null,
    tournamentTypeDefinitionId: null,
    centerIds: [],
    locationAddress: '',
    latitude: null,
    longitude: null,
    numberOfTeams: null,
    playersPerTeam: '',
    knockoutTeamCount: null,
    hasRegistrationWindow: false,
    registrationOpenDate: '',
    registrationOpenTime: '',
    registrationCloseDate: '',
    registrationCloseTime: '',
    feeFullTime: '',
    feePartTime: '',
    hasAuctionDate: false,
    auctionDate: '',
    auctionTime: '',
    impactPlayerEnabled: false,
    videoRequired: false,
    videoUploadStartDate: '',
    videoUploadStartTime: '',
    videoUploadEndDate: '',
    videoUploadEndTime: '',
  };
}

/** Last year through two years ahead — same range as mobile. */
export function yearOptions(now: Date = new Date(), keep?: string | null): string[] {
  const current = now.getFullYear();
  const years = [current - 1, current, current + 1, current + 2].map(String);
  // Edit: an older saved year stays selectable.
  return keep && !years.includes(keep) ? [keep, ...years] : years;
}

/** Edit can't drop below the teams already added. */
export function numberOfTeamsOptions(minTeamCount = 0): string[] {
  const { min, max } = TOURNAMENT_FIELD_LIMITS.numberOfTeams;
  const options: string[] = [];
  for (let count = Math.max(min, minTeamCount); count <= max; count += 1)
    options.push(String(count));
  return options;
}

export function knockoutTeamCountOptions(
  mode: TournamentFormMode,
  numberOfTeams: string | null,
  groupCount: number,
): string[] {
  const total = numberOfTeams ? Number(numberOfTeams) : 0;
  const options =
    mode === 'edit'
      ? buildKnockoutTeamCountOptions(groupCount, total)
      : buildKnockoutTeamCountOptionsForCreate(total);
  return options.map((option) => option.value);
}

/** Switching ball type clears everything that only applies to the other one (mobile onBallTypeChange). */
export function withBallType(
  values: TournamentFormValues,
  ballType: BallType,
): TournamentFormValues {
  const next: TournamentFormValues = {
    ...values,
    ballType,
    tournamentDates: [],
    leatherFromDate: '',
    leatherEndDate: '',
  };
  if (ballType === BallType.Leather) {
    return {
      ...next,
      citySelection: null,
      tournamentTypeDefinitionId: null,
      centerIds: [],
      knockoutTeamCount: null,
      hasAuctionDate: false,
      auctionDate: '',
      auctionTime: '',
      impactPlayerEnabled: false,
      videoRequired: false,
      videoUploadStartDate: '',
      videoUploadStartTime: '',
      videoUploadEndDate: '',
      videoUploadEndTime: '',
      locationAddress: '',
      latitude: null,
      longitude: null,
    };
  }
  return { ...next, feePartTime: '' };
}

/** A new province invalidates the scope and centers picked for the old one. */
export function withProvince(
  values: TournamentFormValues,
  provinceId: string,
): TournamentFormValues {
  return {
    ...values,
    provinceId,
    citySelection: null,
    tournamentTypeDefinitionId: null,
    centerIds: [],
    knockoutTeamCount: null,
  };
}

/** Scope select value: a catalog type id (APL scope) or {@link CitySelection.Multi}. */
export function scopeSelectValue(values: TournamentFormValues): string | null {
  return values.citySelection === CitySelection.Multi
    ? CitySelection.Multi
    : values.tournamentTypeDefinitionId;
}

export function withScope(
  values: TournamentFormValues,
  scope: string,
  catalog: readonly TournamentTypeDefinitionCatalogEntry[],
): TournamentFormValues {
  if (scope === CitySelection.Multi) {
    return {
      ...values,
      citySelection: CitySelection.Multi,
      tournamentTypeDefinitionId: null,
      centerIds: [],
      knockoutTeamCount: null,
    };
  }
  const type = catalog.find((entry) => entry.id === scope);
  return {
    ...values,
    citySelection: CitySelection.Apl,
    tournamentTypeDefinitionId: scope,
    centerIds: type ? [...type.centerIds] : [],
  };
}

/** Ball type + Tournament Type scope; setup goes in the update body only when this changed. */
export interface TournamentSetupSnapshot {
  ballType: BallType | null;
  citySelection: CitySelection | null;
  tournamentTypeDefinitionId: string | null;
  centerIds: string[];
}

export function setupSnapshot(values: TournamentFormValues): TournamentSetupSnapshot {
  return {
    ballType: values.ballType,
    citySelection: values.citySelection,
    tournamentTypeDefinitionId: values.tournamentTypeDefinitionId,
    centerIds: [...values.centerIds],
  };
}

/** Same comparison as mobile `setupFieldsChanged` (center order ignored). */
export function tournamentSetupChanged(
  initial: TournamentSetupSnapshot,
  values: TournamentFormValues,
): boolean {
  const sameCenters =
    initial.centerIds.length === values.centerIds.length &&
    initial.centerIds.every((id) => values.centerIds.includes(id));
  return (
    initial.ballType !== values.ballType ||
    initial.citySelection !== values.citySelection ||
    initial.tournamentTypeDefinitionId !== values.tournamentTypeDefinitionId ||
    !sameCenters
  );
}

/** Type the server will resolve for the edited setup (mobile `resolvedTournamentType`). */
export function resolveEditTournamentType(
  values: TournamentFormValues,
  saved: TournamentType,
): TournamentType {
  if (values.ballType === BallType.Leather) return TournamentType.ACC;
  if (values.ballType === BallType.Tennis) {
    if (values.citySelection === CitySelection.Apl) return TournamentType.APL;
    if (
      values.citySelection === CitySelection.Multi ||
      values.citySelection === CitySelection.Single
    ) {
      return TournamentType.Center;
    }
  }
  return saved;
}

/**
 * Legacy rows only (created before the type id was saved): pick the APL catalog entry with
 * the same centers, else the province's APL entry (mobile edit prefill).
 */
export function matchSavedAplType(
  values: TournamentFormValues,
  catalog: readonly TournamentTypeDefinitionCatalogEntry[],
): string | null {
  if (values.citySelection !== CitySelection.Apl || values.tournamentTypeDefinitionId) return null;
  const byCenters = catalog.find(
    (entry) =>
      values.centerIds.length > 0 &&
      entry.centerIds.length === values.centerIds.length &&
      entry.centerIds.every((id) => values.centerIds.includes(id)),
  );
  const byAplCode = catalog.find(
    (entry) =>
      entry.code === APL_TOURNAMENT_TYPE_CODE ||
      entry.name.trim().toUpperCase() === APL_TOURNAMENT_TYPE_CODE,
  );
  return (byCenters ?? byAplCode)?.id ?? null;
}

/** Mobile scope label for the locked Tournament Type row on Edit. */
export function scopeLabelFor(
  data: Pick<TournamentEditFormData, 'ballType' | 'type' | 'scopeDisplay'>,
): string {
  if (data.ballType === BallType.Leather || data.type === TournamentType.ACC)
    return `Leather Ball (${APP_SHORT_NAME})`;
  switch (data.scopeDisplay.citySelection) {
    case CitySelection.Apl:
      return 'Championship League';
    case CitySelection.Multi:
      return 'Inter-Center';
    case CitySelection.Single:
      return 'Single center';
    default:
      return data.type;
  }
}

/** GET /tournaments/:id/edit-form → form values + locked context (mobile hydrateTournamentFormFromEditData). */
export function hydrateTournamentForm(data: TournamentEditFormData): {
  values: TournamentFormValues;
  context: TournamentEditContext;
} {
  const leather = data.ballType === BallType.Leather;
  const leatherFromDate = leather ? (data.dates[0] ?? utcMidnightIsoToDateOnly(data.startAt)) : '';
  const leatherEndDate = leather
    ? (data.dates[data.dates.length - 1] ?? utcMidnightIsoToDateOnly(data.endAt))
    : '';
  const registrationOpen = splitIsoToLocalDateAndTime(data.registrationOpenAt);
  const registrationClose = splitIsoToLocalDateAndTime(data.registrationCloseAt);
  const auction = splitIsoToLocalDateAndTime(data.auctionAt);
  const videoStart = splitIsoToLocalDateAndTime(data.videoUploadStartAt);
  const videoEnd = splitIsoToLocalDateAndTime(data.videoUploadEndDate);

  return {
    values: {
      ...emptyTournamentForm(data.year),
      name: data.name,
      ballType: data.ballType,
      tournamentDates: leather
        ? []
        : resolveTournamentFormDates({
            ballType: BallType.Tennis,
            tournamentDates: data.dates,
            leatherFromDate: '',
            leatherEndDate: '',
          }),
      leatherFromDate,
      leatherEndDate,
      provinceId: data.provinceId,
      citySelection: data.scopeDisplay.citySelection,
      tournamentTypeDefinitionId: data.tournamentTypeDefinitionId,
      centerIds: [...data.scopeDisplay.centerIds],
      locationAddress: data.locationAddress ?? '',
      latitude: data.latitude,
      longitude: data.longitude,
      numberOfTeams: String(data.numberOfTeams),
      playersPerTeam: data.playersPerTeam != null ? String(data.playersPerTeam) : '',
      knockoutTeamCount: data.knockoutTeamCount != null ? String(data.knockoutTeamCount) : null,
      hasRegistrationWindow: data.hasRegistrationWindow,
      registrationOpenDate: registrationOpen.date,
      registrationOpenTime: registrationOpen.time,
      registrationCloseDate: registrationClose.date,
      registrationCloseTime: registrationClose.time,
      feeFullTime: tournamentFeeToInputString(data.feeFullTime),
      feePartTime: tournamentFeeToInputString(data.feePartTime),
      hasAuctionDate: data.auctionAt != null,
      auctionDate: auction.date,
      auctionTime: auction.time,
      impactPlayerEnabled: data.impactPlayerEnabled,
      videoRequired: data.videoRequired,
      videoUploadStartDate: videoStart.date,
      videoUploadStartTime: videoStart.time,
      videoUploadEndDate: videoEnd.date,
      videoUploadEndTime: videoEnd.time,
    },
    context: {
      tournamentType: data.type,
      minTeamCount: data.teamCount,
      datesWithMatches: [...data.datesWithMatches],
      groupCount: data.groupCount,
      hasKnockoutBracket: data.hasKnockoutBracket,
      venueTimezone: data.timezone ?? DEFAULT_VENUE_TIMEZONE,
      hasTeamsOrMatches:
        data.teamCount > 0 ||
        data.datesWithMatches.length > 0 ||
        data.teams.some((team) => team.hasMatches),
      initialLeatherFromDate: leatherFromDate,
      initialLeatherEndDate: leatherEndDate,
    },
  };
}

function toFormInput(
  values: TournamentFormValues,
  hasPoster: boolean,
  venueTimezone: string,
): CreateTournamentFormInput {
  const tennis = values.ballType === BallType.Tennis;
  return {
    hasPoster,
    name: values.name,
    year: values.year,
    tournamentDates: values.tournamentDates,
    leatherFromDate: values.leatherFromDate,
    leatherEndDate: values.leatherEndDate,
    ballType: values.ballType,
    citySelection: values.citySelection,
    tournamentProvinceId: values.provinceId,
    selectedCenterIds: values.centerIds,
    numberOfTeams: values.numberOfTeams,
    playersPerTeam: values.playersPerTeam,
    hasRegistrationWindow: values.hasRegistrationWindow,
    registrationOpenDate: values.registrationOpenDate,
    registrationOpenTime: values.registrationOpenTime,
    registrationCloseDate: values.registrationCloseDate,
    registrationCloseTime: values.registrationCloseTime,
    hasAuctionDate: tennis && values.hasAuctionDate,
    auctionDate: tennis ? values.auctionDate : '',
    auctionTime: tennis ? values.auctionTime : '',
    videoRequired: tennis && values.videoRequired,
    videoUploadStartDate: tennis ? values.videoUploadStartDate : '',
    videoUploadStartTime: tennis ? values.videoUploadStartTime : '',
    videoUploadEndDate: tennis ? values.videoUploadEndDate : '',
    videoUploadEndTime: tennis ? values.videoUploadEndTime : '',
    venueTimezone,
    locationAddress: values.locationAddress,
    latitude: values.latitude,
    longitude: values.longitude,
  };
}

/** Same shared validators the mobile form and the API run. */
export function validateTournamentForm(
  values: TournamentFormValues,
  hasPoster: boolean,
  context: TournamentEditContext | null,
  options?: { requireTournamentProvinceId?: boolean; initialSetup?: TournamentSetupSnapshot },
): TournamentFormFieldErrors {
  const requireTournamentProvinceId = options?.requireTournamentProvinceId === true;
  const initialSetup = options?.initialSetup;
  if (!context) {
    return validateCreateTournamentForm({
      ...toFormInput(values, hasPoster, DEFAULT_VENUE_TIMEZONE),
      requireTournamentProvinceId,
      knockoutTeamCount: supportsKnockoutStageOnCreate(values.ballType)
        ? values.knockoutTeamCount
        : null,
    });
  }
  return validateUpdateTournamentForm({
    ...toFormInput(values, hasPoster, context.venueTimezone),
    requireTournamentProvinceId,
    initialLeatherFromDate: context.initialLeatherFromDate,
    initialLeatherEndDate: context.initialLeatherEndDate,
    minTeamCount: context.minTeamCount,
    datesWithMatches: context.datesWithMatches,
    tournamentType: resolveEditTournamentType(values, context.tournamentType),
    groupCount: context.groupCount,
    knockoutTeamCount: values.knockoutTeamCount,
    hasKnockoutBracket: context.hasKnockoutBracket,
    setupChanged: initialSetup ? tournamentSetupChanged(initialSetup, values) : true,
  });
}

/** API `fields` (e.g. `provinceId`, `videoUploadEndDate`) → form field keys. */
export function serverFieldErrors(
  fields: Readonly<Record<string, string>>,
): TournamentFormFieldErrors {
  return mapApiFieldsToTournamentForm({ ...fields });
}

/** Call only after {@link validateTournamentForm} passes (ball type, year, province are set). */
export function toCreateTournamentRequest(
  values: TournamentFormValues,
  posterStorageKey: string,
  options?: { includeProvinceId?: boolean },
): CreateTournamentRequest {
  return buildCreateTournamentRequest(values, posterStorageKey, options);
}

/** Shared update payload — delegates to {@link buildUpdateTournamentRequest}. */
export function toUpdateTournamentRequest(
  values: TournamentFormValues,
  context: TournamentEditContext,
  newPosterStorageKey: string | null,
  options?: { includeProvinceId?: boolean; initialSetup?: TournamentSetupSnapshot },
): UpdateTournamentRequest {
  return buildUpdateTournamentRequest(
    values,
    {
      tournamentType: resolveEditTournamentType(values, context.tournamentType),
      hasKnockoutBracket: context.hasKnockoutBracket,
      setupChanged:
        options?.initialSetup !== undefined && tournamentSetupChanged(options.initialSetup, values),
      includeProvinceId: options?.includeProvinceId,
    },
    newPosterStorageKey,
  );
}
