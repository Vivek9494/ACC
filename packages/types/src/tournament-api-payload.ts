import {
  supportsKnockoutStage,
  supportsKnockoutStageOnCreate,
} from './knockout-team-count';
import { BallType, CitySelection, type TournamentType } from './rbac';
import {
  DEFAULT_TOURNAMENT_FORMAT,
  deferredMaxOversPerBowler,
} from './tournament-create-defaults';
import { resolveTournamentFormDates } from './tournament-dates';
import { parseOptionalTournamentFee } from './tournament-fees';
import { DEFAULT_SUBSTITUTES_ALLOWED } from './tournament-field-limits';
import { combineLocalDateAndTimeToIso } from './tournament-form-validation';
import type {
  CreateTournamentRequest,
  UpdateTournamentRequest,
} from './tournament';

/** Form-shaped values both mobile and web-admin map into create/update API bodies. */
export interface TournamentApiFormValues {
  name: string;
  year: string | null;
  ballType: BallType | null;
  tournamentDates: string[];
  leatherFromDate: string;
  leatherEndDate: string;
  provinceId: string | null;
  citySelection: CitySelection | null;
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

export interface TournamentUpdatePayloadContext {
  tournamentType: TournamentType;
  hasKnockoutBracket: boolean;
  /** When true, include ballType / citySelection / centers so the server can re-resolve type. */
  setupChanged: boolean;
  /** Admin only (server 403s a province change from anyone else). Default false: the server keeps the existing province. */
  includeProvinceId?: boolean;
}

function optionalDateTime(enabled: boolean, date: string, time: string): string | null {
  return enabled ? combineLocalDateAndTimeToIso(date, time) : null;
}

function sharedTournamentPayload(
  values: TournamentApiFormValues,
): Pick<
  CreateTournamentRequest,
  | 'name'
  | 'numberOfTeams'
  | 'playersPerTeam'
  | 'substitutesAllowed'
  | 'dates'
  | 'format'
  | 'impactPlayerEnabled'
  | 'videoRequired'
  | 'videoUploadStartAt'
  | 'videoUploadEndDate'
  | 'registrationOpenAt'
  | 'registrationCloseAt'
  | 'auctionAt'
  | 'feeFullTime'
  | 'feePartTime'
> {
  const tennis = values.ballType === BallType.Tennis;
  const leather = values.ballType === BallType.Leather;
  return {
    name: values.name.trim(),
    numberOfTeams: Number(values.numberOfTeams),
    playersPerTeam: values.playersPerTeam.trim()
      ? Number(values.playersPerTeam)
      : undefined,
    substitutesAllowed: DEFAULT_SUBSTITUTES_ALLOWED,
    dates: resolveTournamentFormDates(values),
    format: DEFAULT_TOURNAMENT_FORMAT,
    impactPlayerEnabled: tennis && values.impactPlayerEnabled,
    videoRequired: tennis && values.videoRequired,
    videoUploadStartAt: optionalDateTime(
      tennis && values.videoRequired,
      values.videoUploadStartDate,
      values.videoUploadStartTime,
    ),
    videoUploadEndDate: optionalDateTime(
      tennis && values.videoRequired,
      values.videoUploadEndDate,
      values.videoUploadEndTime,
    ),
    registrationOpenAt: optionalDateTime(
      values.hasRegistrationWindow,
      values.registrationOpenDate,
      values.registrationOpenTime,
    ),
    registrationCloseAt: optionalDateTime(
      values.hasRegistrationWindow,
      values.registrationCloseDate,
      values.registrationCloseTime,
    ),
    auctionAt: optionalDateTime(
      tennis && values.hasAuctionDate,
      values.auctionDate,
      values.auctionTime,
    ),
    feeFullTime: parseOptionalTournamentFee(values.feeFullTime),
    feePartTime: leather ? parseOptionalTournamentFee(values.feePartTime) : null,
  };
}

function tennisScopeFields(
  values: TournamentApiFormValues,
): Pick<
  CreateTournamentRequest,
  'citySelection' | 'centerIds' | 'tournamentTypeDefinitionId'
> {
  if (values.ballType !== BallType.Tennis || !values.citySelection) {
    return {};
  }
  return {
    citySelection: values.citySelection,
    ...(values.citySelection === CitySelection.Multi
      ? { centerIds: [...values.centerIds] }
      : values.tournamentTypeDefinitionId
        ? { tournamentTypeDefinitionId: values.tournamentTypeDefinitionId }
        : {}),
  };
}

/** Call only after client validation passes (ball type + year set). */
export function buildCreateTournamentRequest(
  values: TournamentApiFormValues,
  posterStorageKey: string,
  options?: { includeProvinceId?: boolean },
): CreateTournamentRequest {
  const ballType = values.ballType ?? BallType.Tennis;
  const tennis = ballType === BallType.Tennis;
  const includeProvinceId = options?.includeProvinceId !== false;
  return {
    ...sharedTournamentPayload(values),
    year: Number(values.year),
    posterUrl: posterStorageKey,
    maxOversPerBowler: deferredMaxOversPerBowler(ballType),
    ballType,
    ...(includeProvinceId && values.provinceId ? { provinceId: values.provinceId } : {}),
    locationAddress: tennis ? values.locationAddress.trim() || null : null,
    latitude: tennis ? values.latitude : null,
    longitude: tennis ? values.longitude : null,
    ...tennisScopeFields({ ...values, ballType }),
    ...(supportsKnockoutStageOnCreate(ballType)
      ? {
          knockoutTeamCount: values.knockoutTeamCount
            ? Number(values.knockoutTeamCount)
            : null,
        }
      : {}),
  };
}

/**
 * Explicit update body — only DTO-allowed fields, correctly typed.
 * Setup fields (ballType / scope / centers) are included only when {@link TournamentUpdatePayloadContext.setupChanged}.
 */
export function buildUpdateTournamentRequest(
  values: TournamentApiFormValues,
  context: TournamentUpdatePayloadContext,
  newPosterStorageKey?: string | null,
): UpdateTournamentRequest {
  const ballType = values.ballType;
  const tennis = ballType === BallType.Tennis;
  const includeProvinceId = context.includeProvinceId === true;

  const payload: UpdateTournamentRequest = {
    ...sharedTournamentPayload(values),
    year: Number(values.year),
    ...(newPosterStorageKey ? { posterUrl: newPosterStorageKey } : {}),
    ...(tennis
      ? {
          locationAddress: values.locationAddress.trim() || null,
          latitude: values.latitude,
          longitude: values.longitude,
        }
      : {
          locationAddress: null,
          latitude: null,
          longitude: null,
        }),
    ...(includeProvinceId && values.provinceId ? { provinceId: values.provinceId } : {}),
    ...(supportsKnockoutStage(context.tournamentType) && !context.hasKnockoutBracket
      ? {
          knockoutTeamCount: values.knockoutTeamCount
            ? Number(values.knockoutTeamCount)
            : null,
        }
      : {}),
  };

  if (context.setupChanged && ballType) {
    payload.ballType = ballType;
    if (tennis) {
      Object.assign(payload, tennisScopeFields(values));
    }
  }

  return payload;
}
