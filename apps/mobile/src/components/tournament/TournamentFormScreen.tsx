import {
  APL_TOURNAMENT_TYPE_CODE,
  BallType,
  CitySelection,
  KNOCKOUT_TEAM_COUNT_MESSAGES,
  TOURNAMENT_FIELD_LIMITS,
  TOURNAMENT_TYPE_LABELS,
  TournamentType,
  buildCreateTournamentRequest,
  buildKnockoutTeamCountOptions,
  buildKnockoutTeamCountOptionsForCreate,
  buildUpdateTournamentRequest,
  canConfigureKnockoutTeamCount,
  canConfigureKnockoutTeamCountOnCreate,
  isMediaStorageKey,
  resolveTournamentFormDates,
  supportsKnockoutStage,
  supportsKnockoutStageOnCreate,
  sanitizeTournamentFeeInput,
  startOfTodayForDatePicker,
  type TournamentDetail,
  type TournamentTypeDefinitionCatalogEntry,
  UserRole,
  isProvinceExempt,
} from '@acc/types';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BallTypeIcon } from '../ui/BallTypeIcon';
import { Button } from '../ui/Button';
import { KeyboardAwareFormScrollView } from '../ui/KeyboardAwareFormScrollView';
import { Checkbox } from '../ui/Checkbox';
import { DateField } from '../ui/DateField';
import { FIELD_ORANGE, labelClassName } from '../ui/fieldStyles';
import { FormErrorText } from '../ui/FormErrorText';
import { MultiSelect, MultiSelectChips } from '../ui/MultiSelect';
import { ScreenHeader } from '../ui/ScreenHeader';
import { RadioGroup } from '../ui/RadioGroup';
import { Select, type SelectOption } from '../ui/Select';
import { SuccessDialog } from '../ui/SuccessDialog';
import { Text } from '../ui/Text';
import { TextInput } from '../ui/TextInput';
import { TimeField } from '../ui/TimeField';
import { TournamentDatesField } from '../ui/TournamentDatesField';
import { TournamentLeatherDateRangeField } from '../ui/TournamentLeatherDateRangeField';
import { TournamentLocationField } from '../ui/TournamentLocationField';
import { TournamentPosterField } from '../ui/TournamentPosterField';
import {
  ApiRequestError,
  createTournament,
  getProfile,
  getTournamentEditForm,
  listTournamentTypeCatalog,
  updateTournament,
} from '@acc/api-client';
import { uploadTournamentPoster } from '../../lib/imageUpload';
import { isLocalImageUri, type PickedImageFile } from '../../lib/imagePicker';
import { useAuth } from '../../lib/auth-context';
import { tournamentDetailHref } from '../../lib/tournament-detail-route';
import { resolveVenueDisplayTimezone } from '../../lib/venue-time';
import {
  canCreateTournamentRole,
  NO_PROVINCE_CREATE_MESSAGE,
} from '../../lib/can-create-tournament';
import { useSignupGeography } from '../../lib/signup-geography';
import {
  hydrateTournamentFormFromEditData,
} from '../../lib/tournament-form-hydration';
import {
  TOURNAMENT_FORM_MESSAGES,
  TOURNAMENT_WIZARD_STEP_LABELS,
  firstTournamentFormFieldError,
  mapApiErrorsToTournamentFields,
  pickTournamentFormErrorsForStep,
  registerTournamentFieldLayout,
  tournamentWizardStepForField,
  validateTournamentForm,
  validateUpdateTournamentFormValues,
  type TournamentFormFieldErrors,
  type TournamentFormFieldKey,
  type TournamentWizardStep,
} from '../../lib/tournament-form-validation';
import { TournamentFormWizardStepper } from './TournamentFormWizardStepper';
import {
  ensureUploadablePosterUri,
  posterFromPickedFile,
  posterSelectionDebug,
  type TournamentPosterSelection,
} from '../../lib/tournament-poster';

const CURRENT_YEAR = new Date().getFullYear();

function buildYearOptions(): SelectOption[] {
  const years: number[] = [];
  for (let y = CURRENT_YEAR - 1; y <= CURRENT_YEAR + 2; y += 1) {
    years.push(y);
  }
  return years.map((y) => ({ value: String(y), label: String(y) }));
}

export interface TournamentFormScreenProps {
  mode: 'create' | 'edit';
  tournamentId?: string;
}

export function TournamentFormScreen({
  mode,
  tournamentId,
}: TournamentFormScreenProps): React.ReactElement {
  const isEditMode = mode === 'edit';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, status } = useAuth();
  const isAdmin = isProvinceExempt(user);

  const [profileLoading, setProfileLoading] = useState(!isEditMode);
  const [editLoading, setEditLoading] = useState(isEditMode);
  const [defaultProvinceId, setDefaultProvinceId] = useState<string | null>(null);
  const [tournamentProvinceId, setTournamentProvinceId] = useState<string | null>(null);
  const [selectedCenterIds, setSelectedCenterIds] = useState<string[]>([]);
  const [accessDenied, setAccessDenied] = useState(false);
  const [accessDeniedNoProvince, setAccessDeniedNoProvince] = useState(false);
  const [minTeamCount, setMinTeamCount] = useState(0);
  const [datesWithMatches, setDatesWithMatches] = useState<string[]>([]);

  const [poster, setPoster] = useState<TournamentPosterSelection | null>(null);
  const [posterUploading, setPosterUploading] = useState(false);
  const [posterError, setPosterError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [year, setYear] = useState<string | null>(String(CURRENT_YEAR));
  const [tournamentDates, setTournamentDates] = useState<string[]>([]);
  const [leatherFromDate, setLeatherFromDate] = useState('');
  const [leatherEndDate, setLeatherEndDate] = useState('');
  const [tournamentTimezone, setTournamentTimezone] = useState<string | null>(null);
  const [locationAddress, setLocationAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [ballType, setBallType] = useState<BallType | null>(null);
  const [citySelection, setCitySelection] = useState<CitySelection | null>(null);
  const [tournamentTypeDefinitionId, setTournamentTypeDefinitionId] = useState<string | null>(
    null,
  );
  const [tournamentTypeCatalog, setTournamentTypeCatalog] = useState<
    TournamentTypeDefinitionCatalogEntry[]
  >([]);
  const [tournamentTypesLoading, setTournamentTypesLoading] = useState(false);
  const [numberOfTeams, setNumberOfTeams] = useState<string | null>(null);
  const [knockoutTeamCount, setKnockoutTeamCount] = useState<string | null>(null);
  const [editTournamentType, setEditTournamentType] = useState<TournamentType | null>(null);
  const [editGroupCount, setEditGroupCount] = useState(0);
  const [hasKnockoutBracket, setHasKnockoutBracket] = useState(false);
  const [hasTeamsOrMatches, setHasTeamsOrMatches] = useState(false);
  const [playersPerTeam, setPlayersPerTeam] = useState('');

  const [hasRegistrationWindow, setHasRegistrationWindow] = useState(false);
  const [registrationOpenDate, setRegistrationOpenDate] = useState('');
  const [registrationOpenTime, setRegistrationOpenTime] = useState('');
  const [registrationCloseDate, setRegistrationCloseDate] = useState('');
  const [registrationCloseTime, setRegistrationCloseTime] = useState('');

  const [hasAuctionDate, setHasAuctionDate] = useState(false);
  const [auctionDate, setAuctionDate] = useState('');
  const [auctionTime, setAuctionTime] = useState('');

  const [impactPlayerEnabled, setImpactPlayerEnabled] = useState(false);
  const [videoRequired, setVideoRequired] = useState(false);
  const [videoUploadStartDate, setVideoUploadStartDate] = useState('');
  const [videoUploadStartTime, setVideoUploadStartTime] = useState('');
  const [videoUploadEndDate, setVideoUploadEndDate] = useState('');
  const [videoUploadEndTime, setVideoUploadEndTime] = useState('');

  const [feeFullTime, setFeeFullTime] = useState('');
  const [feePartTime, setFeePartTime] = useState('');

  const [fieldErrors, setFieldErrors] = useState<TournamentFormFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [wizardStep, setWizardStep] = useState<TournamentWizardStep>(1);
  const [submitting, setSubmitting] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [savedTournamentId, setSavedTournamentId] = useState<string | null>(null);
  const savedTournamentIdRef = useRef<string | null>(null);
  const successNavigatedRef = useRef(false);
  /** Prevents edit load from overwriting in-progress form edits when load re-runs. */
  const editFormHydratedForTournamentIdRef = useRef<string | null>(null);
  const initialLeatherFromDateRef = useRef('');
  const initialLeatherEndDateRef = useRef('');
  /** Snapshot at hydrate — setup fields are only sent on update when these change. */
  const initialSetupRef = useRef<{
    ballType: BallType | null;
    citySelection: CitySelection | null;
    tournamentTypeDefinitionId: string | null;
    selectedCenterIds: string[];
    year: string | null;
  }>({
    ballType: null,
    citySelection: null,
    tournamentTypeDefinitionId: null,
    selectedCenterIds: [],
    year: null,
  });
  const knockoutHydrateLoggedRef = useRef(false);

  const scrollRef = useRef<ScrollView>(null);
  const fieldOffsets = useRef<Partial<Record<TournamentFormFieldKey, number>>>({});
  const pendingScrollFieldRef = useRef<TournamentFormFieldKey | null>(null);

  const layoutField = useCallback(
    (key: TournamentFormFieldKey) => (event: LayoutChangeEvent) => {
      registerTournamentFieldLayout(fieldOffsets, key, event);
    },
    [],
  );

  const scrollToField = useCallback((key: TournamentFormFieldKey) => {
    const scrollKey =
      key === 'leatherFromDate' || key === 'leatherEndDate' ? 'tournamentDates' : key;
    const y = fieldOffsets.current[scrollKey];
    if (y !== undefined) {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
    }
  }, []);

  useEffect(() => {
    const key = pendingScrollFieldRef.current;
    if (key) {
      pendingScrollFieldRef.current = null;
      const id = setTimeout(() => scrollToField(key), 50);
      return () => clearTimeout(id);
    }
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [wizardStep, scrollToField]);

  const yearOptions = useMemo(() => {
    const base = buildYearOptions();
    if (year && !base.some((option) => option.value === year)) {
      return [...base, { value: year, label: year }].sort(
        (a, b) => Number(a.value) - Number(b.value),
      );
    }
    return base;
  }, [year]);

  const numberOfTeamsOptions = useMemo((): SelectOption[] => {
    const options: SelectOption[] = [];
    const minTeams = isEditMode
      ? Math.max(TOURNAMENT_FIELD_LIMITS.numberOfTeams.min, minTeamCount)
      : TOURNAMENT_FIELD_LIMITS.numberOfTeams.min;
    for (
      let count = minTeams;
      count <= TOURNAMENT_FIELD_LIMITS.numberOfTeams.max;
      count += 1
    ) {
      options.push({ value: String(count), label: String(count) });
    }
    return options;
  }, [isEditMode, minTeamCount]);

  const ballTypeOptions = useMemo(
    () => [
      {
        value: BallType.Tennis,
        label: 'Tennis Ball',
        icon: <BallTypeIcon ballType={BallType.Tennis} size={20} />,
      },
      {
        value: BallType.Leather,
        label: 'Leather Ball',
        icon: <BallTypeIcon ballType={BallType.Leather} size={20} />,
      },
    ],
    [],
  );

  const scopeOptions = useMemo((): SelectOption[] => {
    const typeOptions = tournamentTypeCatalog.map((type) => {
      const isApl =
        type.code === APL_TOURNAMENT_TYPE_CODE ||
        type.name.trim().toUpperCase() === APL_TOURNAMENT_TYPE_CODE;
      return {
        value: type.id,
        label: isApl ? TOURNAMENT_TYPE_LABELS.APL : type.name,
      };
    });
    return [...typeOptions, { value: CitySelection.Multi, label: 'Inter-Center' }];
  }, [tournamentTypeCatalog]);

  const scopeSelectValue =
    citySelection === CitySelection.Multi
      ? CitySelection.Multi
      : tournamentTypeDefinitionId;

  const isTennisBall = ballType === BallType.Tennis;
  const isLeatherBall = ballType === BallType.Leather;
  const venueTimezone = resolveVenueDisplayTimezone(tournamentTimezone).timezone;
  /** Edit may set a historical span; create still floors the picker at venue-local today. */
  const leatherDateMinimum = useMemo(
    () => (isEditMode ? new Date(1900, 0, 1) : startOfTodayForDatePicker(venueTimezone)),
    [isEditMode, venueTimezone],
  );

  function datesForSubmit(): string[] {
    return resolveTournamentFormDates({
      ballType,
      tournamentDates,
      leatherFromDate,
      leatherEndDate,
    });
  }
  const isMultiCenters = isTennisBall && citySelection === CitySelection.Multi;
  const resolvedTournamentType = useMemo((): TournamentType | null => {
    if (ballType === BallType.Leather) {
      return TournamentType.ACC;
    }
    if (ballType === BallType.Tennis) {
      if (citySelection === CitySelection.Apl) {
        return TournamentType.APL;
      }
      if (
        citySelection === CitySelection.Multi ||
        citySelection === CitySelection.Single
      ) {
        return TournamentType.Center;
      }
    }
    return isEditMode ? editTournamentType : null;
  }, [ballType, citySelection, editTournamentType, isEditMode]);
  const showKnockoutTeamCountField = isEditMode
    ? resolvedTournamentType != null && supportsKnockoutStage(resolvedTournamentType)
    : supportsKnockoutStageOnCreate(ballType);
  const configuredTotalTeams = numberOfTeams ? Number(numberOfTeams) : 0;
  const knockoutPrerequisitesMet = isEditMode
    ? editGroupCount > 0
      ? canConfigureKnockoutTeamCount(editGroupCount, configuredTotalTeams)
      : canConfigureKnockoutTeamCountOnCreate(configuredTotalTeams)
    : canConfigureKnockoutTeamCountOnCreate(configuredTotalTeams);
  const knockoutTeamCountOptions = useMemo(() => {
    const base =
      isEditMode && editGroupCount > 0
        ? buildKnockoutTeamCountOptions(editGroupCount, configuredTotalTeams)
        : buildKnockoutTeamCountOptionsForCreate(configuredTotalTeams);
    if (
      knockoutTeamCount &&
      !base.some((option) => option.value === knockoutTeamCount)
    ) {
      return [{ value: knockoutTeamCount, label: knockoutTeamCount }, ...base];
    }
    return base;
  }, [configuredTotalTeams, editGroupCount, isEditMode, knockoutTeamCount]);
  const knockoutFieldLocked = isEditMode && hasKnockoutBracket;
  const knockoutFieldDisabled = !knockoutPrerequisitesMet || knockoutFieldLocked;
  const knockoutDisabledHint = !knockoutPrerequisitesMet
    ? isEditMode && editGroupCount > 0
      ? KNOCKOUT_TEAM_COUNT_MESSAGES.prerequisites
      : KNOCKOUT_TEAM_COUNT_MESSAGES.prerequisitesCreate
    : null;

  /** Admin picks province; everyone else uses auth user's center province (never from profile form state). */
  const actorProvinceId = isAdmin ? tournamentProvinceId : (user?.provinceId ?? null);
  const { provinces, centers, provinceField, centerField } = useSignupGeography(actorProvinceId);

  const provinceOptions = useMemo(
    () => (provinces ?? []).map((p) => ({ value: p.id, label: p.name })),
    [provinces],
  );

  const centerOptions = useMemo(
    () => (centers ?? []).map((c) => ({ value: c.id, label: c.name })),
    [centers],
  );

  const provinceSelectError =
    fieldErrors.province ??
    (provinceField.errorType === 'network' || provinceField.errorType === 'empty'
      ? provinceField.errorMessage
      : null);

  const centersSelectError =
    fieldErrors.centers ??
    (actorProvinceId &&
    (centerField.errorType === 'network' || centerField.errorType === 'empty')
      ? centerField.errorMessage
      : null);

  const loadProfile = useCallback(async () => {
    // Non-admins: province comes from useAuth() only — do not pre-fill from getProfile.
    if (!isAdmin) {
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    try {
      const profile = await getProfile();
      setDefaultProvinceId(profile.provinceId);
      setTournamentProvinceId((current) => current ?? profile.provinceId);
    } catch {
      if (user?.provinceId) {
        setDefaultProvinceId(user.provinceId);
        setTournamentProvinceId((current) => current ?? user.provinceId);
      } else {
        setFormError('Could not load your profile. Pull to retry from dashboard.');
      }
    } finally {
      setProfileLoading(false);
    }
  }, [isAdmin, user?.provinceId]);

  useEffect(() => {
    if (!isMultiCenters || centers.length === 0) {
      return;
    }
    setSelectedCenterIds((prev) => prev.filter((id) => centers.some((center) => center.id === id)));
  }, [centers, isMultiCenters]);

  useEffect(() => {
    if (!isTennisBall || !actorProvinceId) {
      setTournamentTypeCatalog([]);
      setTournamentTypesLoading(false);
      return;
    }
    let cancelled = false;
    setTournamentTypesLoading(true);
    listTournamentTypeCatalog(actorProvinceId, BallType.Tennis)
      .then((rows) => {
        if (!cancelled) {
          setTournamentTypeCatalog(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTournamentTypeCatalog([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setTournamentTypesLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [actorProvinceId, isTennisBall]);

  // Prefill APL catalog id after edit hydrate + catalog load.
  useEffect(() => {
    if (!isEditMode || !isTennisBall || citySelection !== CitySelection.Apl) {
      return;
    }
    if (tournamentTypeDefinitionId || tournamentTypeCatalog.length === 0) {
      return;
    }
    const byCenters = tournamentTypeCatalog.find((type) => {
      if (selectedCenterIds.length === 0 || type.centerIds.length !== selectedCenterIds.length) {
        return false;
      }
      const wanted = new Set(selectedCenterIds);
      return type.centerIds.every((id) => wanted.has(id));
    });
    const byAplCode =
      tournamentTypeCatalog.find(
        (type) =>
          type.code === APL_TOURNAMENT_TYPE_CODE ||
          type.name.trim().toUpperCase() === APL_TOURNAMENT_TYPE_CODE,
      ) ?? null;
    const match = byCenters ?? byAplCode;
    if (match) {
      setTournamentTypeDefinitionId(match.id);
      initialSetupRef.current = {
        ...initialSetupRef.current,
        tournamentTypeDefinitionId: match.id,
      };
    }
  }, [
    citySelection,
    isEditMode,
    isTennisBall,
    selectedCenterIds,
    tournamentTypeCatalog,
    tournamentTypeDefinitionId,
  ]);

  useEffect(() => {
    if (tournamentTypesLoading || tournamentTypeCatalog.length === 0) {
      return;
    }
    if (
      tournamentTypeDefinitionId &&
      !tournamentTypeCatalog.some((type) => type.id === tournamentTypeDefinitionId)
    ) {
      setTournamentTypeDefinitionId(null);
      if (!isEditMode && citySelection === CitySelection.Apl) {
        setCitySelection(null);
        setSelectedCenterIds([]);
      }
    }
  }, [
    citySelection,
    isEditMode,
    tournamentTypeCatalog,
    tournamentTypeDefinitionId,
    tournamentTypesLoading,
  ]);

  // Invalid saved knockout → unselected + inline error (not silent clear).
  useEffect(() => {
    if (!isEditMode || !showKnockoutTeamCountField || knockoutFieldLocked) {
      return;
    }
    if (!knockoutTeamCount || !knockoutPrerequisitesMet) {
      return;
    }
    const validOptions =
      editGroupCount > 0
        ? buildKnockoutTeamCountOptions(editGroupCount, configuredTotalTeams)
        : buildKnockoutTeamCountOptionsForCreate(configuredTotalTeams);
    if (validOptions.length === 0) {
      return;
    }
    if (!validOptions.some((option) => option.value === knockoutTeamCount)) {
      setKnockoutTeamCount(null);
      setFieldErrors((prev) => ({
        ...prev,
        knockoutTeamCount: KNOCKOUT_TEAM_COUNT_MESSAGES.required,
      }));
    }
  }, [
    configuredTotalTeams,
    editGroupCount,
    isEditMode,
    knockoutFieldLocked,
    knockoutPrerequisitesMet,
    knockoutTeamCount,
    showKnockoutTeamCountField,
  ]);

  useEffect(() => {
    if (!__DEV__ || !isEditMode || knockoutHydrateLoggedRef.current) {
      return;
    }
    if (editLoading || knockoutTeamCount == null) {
      return;
    }
    knockoutHydrateLoggedRef.current = true;
    console.log('[EditTournament] knockout after hydrate/options', {
      knockoutTeamCount,
      options: knockoutTeamCountOptions.map((o) => o.value),
      editGroupCount,
      configuredTotalTeams,
    });
  }, [
    configuredTotalTeams,
    editGroupCount,
    editLoading,
    isEditMode,
    knockoutTeamCount,
    knockoutTeamCountOptions,
  ]);

  const loadEditForm = useCallback(async (options?: { silent?: boolean }) => {
    if (!tournamentId) {
      setAccessDenied(true);
      setEditLoading(false);
      return;
    }

    if (!options?.silent) {
      setEditLoading(true);
    }
    try {
      const data = await getTournamentEditForm(tournamentId);
      if (__DEV__) {
        console.log('[EditTournament] knockout from GET', {
          knockoutTeamCount: data.knockoutTeamCount,
        });
      }
      const hydrated = hydrateTournamentFormFromEditData(data);
      if (__DEV__) {
        console.log('[EditTournament] knockout after map', {
          knockoutTeamCount: hydrated.knockoutTeamCount,
        });
      }
      // Server-driven constraints — refresh even when skipping full re-hydration.
      setMinTeamCount(hydrated.minTeamCount);
      setDatesWithMatches(hydrated.datesWithMatches);
      setHasTeamsOrMatches(hydrated.hasTeamsOrMatches);
      if (editFormHydratedForTournamentIdRef.current !== tournamentId) {
        editFormHydratedForTournamentIdRef.current = tournamentId;
        knockoutHydrateLoggedRef.current = false;
        setPoster(hydrated.poster);
        setName(hydrated.name);
        setYear(hydrated.year);
        setTournamentDates(hydrated.tournamentDates);
        setLeatherFromDate(hydrated.leatherFromDate);
        setLeatherEndDate(hydrated.leatherEndDate);
        initialLeatherFromDateRef.current = hydrated.leatherFromDate;
        initialLeatherEndDateRef.current = hydrated.leatherEndDate;
        setLocationAddress(hydrated.locationAddress);
        setLatitude(hydrated.latitude);
        setLongitude(hydrated.longitude);
        setBallType(hydrated.ballType);
        setCitySelection(hydrated.citySelection);
        setSelectedCenterIds(hydrated.centerIds);
        setNumberOfTeams(hydrated.numberOfTeams);
        setPlayersPerTeam(hydrated.playersPerTeam);
        setHasRegistrationWindow(hydrated.hasRegistrationWindow);
        setRegistrationOpenDate(hydrated.registrationOpenDate);
        setRegistrationOpenTime(hydrated.registrationOpenTime);
        setRegistrationCloseDate(hydrated.registrationCloseDate);
        setRegistrationCloseTime(hydrated.registrationCloseTime);
        setHasAuctionDate(hydrated.hasAuctionDate);
        setAuctionDate(hydrated.auctionDate);
        setAuctionTime(hydrated.auctionTime);
        setImpactPlayerEnabled(hydrated.impactPlayerEnabled);
        setVideoRequired(hydrated.videoRequired);
        setVideoUploadStartDate(hydrated.videoUploadStartDate);
        setVideoUploadStartTime(hydrated.videoUploadStartTime);
        setVideoUploadEndDate(hydrated.videoUploadEndDate);
        setVideoUploadEndTime(hydrated.videoUploadEndTime);
        setFeeFullTime(hydrated.feeFullTime);
        setFeePartTime(hydrated.feePartTime);
        setTournamentProvinceId(hydrated.provinceId);
        setEditTournamentType(hydrated.tournamentType);
        setEditGroupCount(hydrated.groupCount);
        setKnockoutTeamCount(hydrated.knockoutTeamCount);
        setHasKnockoutBracket(hydrated.hasKnockoutBracket);
        initialSetupRef.current = {
          ballType: hydrated.ballType,
          citySelection: hydrated.citySelection,
          tournamentTypeDefinitionId: null,
          selectedCenterIds: hydrated.centerIds,
          year: hydrated.year,
        };
      }
      setTournamentTimezone(data.timezone);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 403) {
        setAccessDenied(true);
      } else {
        setFormError(
          err instanceof ApiRequestError
            ? err.message
            : 'Could not load the tournament for editing.',
        );
      }
    } finally {
      if (!options?.silent) {
        setEditLoading(false);
      }
    }
  }, [tournamentId]);

  useFocusEffect(
    useCallback(() => {
      if (!isEditMode || status === 'loading') {
        return;
      }
      void loadEditForm({ silent: true });
    }, [isEditMode, loadEditForm, status]),
  );

  useEffect(() => {
    editFormHydratedForTournamentIdRef.current = null;
    initialLeatherFromDateRef.current = '';
    initialLeatherEndDateRef.current = '';
  }, [tournamentId]);

  useEffect(() => {
    if (status === 'loading') {
      return;
    }
    if (isEditMode) {
      void loadEditForm();
      return;
    }
    // Role gate only — never auto-alert for missing province on mount (tap + handles that).
    if (!canCreateTournamentRole(user)) {
      setAccessDenied(true);
      setAccessDeniedNoProvince(false);
      setProfileLoading(false);
      return;
    }
    setAccessDenied(false);
    setAccessDeniedNoProvince(false);
    void loadProfile();
  }, [isEditMode, loadEditForm, loadProfile, status, user]);

  function clearFieldError(key: keyof TournamentFormFieldErrors): void {
    setFieldErrors((prev) => {
      if (!prev[key]) {
        return prev;
      }
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function onRegistrationToggle(checked: boolean): void {
    setHasRegistrationWindow(checked);
    if (!checked) {
      setRegistrationOpenDate('');
      setRegistrationOpenTime('');
      setRegistrationCloseDate('');
      setRegistrationCloseTime('');
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.registrationOpenDate;
        delete next.registrationOpenTime;
        delete next.registrationCloseDate;
        delete next.registrationCloseTime;
        return next;
      });
    }
  }

  function onAuctionToggle(checked: boolean): void {
    setHasAuctionDate(checked);
    if (!checked) {
      setAuctionDate('');
      setAuctionTime('');
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.auctionDate;
        delete next.auctionTime;
        return next;
      });
    }
  }

  function clearAuctionFieldErrors(): void {
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.auctionDate;
      delete next.auctionTime;
      return next;
    });
  }

  function onVideoToggle(checked: boolean): void {
    setVideoRequired(checked);
    if (!checked) {
      setVideoUploadStartDate('');
      setVideoUploadStartTime('');
      setVideoUploadEndDate('');
      setVideoUploadEndTime('');
      clearVideoUploadFieldErrors();
    }
  }

  function clearVideoUploadFieldErrors(): void {
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.videoUploadStartDate;
      delete next.videoUploadStartTime;
      delete next.videoUploadEndDate;
      delete next.videoUploadEndTime;
      return next;
    });
  }

  function clearCenterPicker(): void {
    setSelectedCenterIds([]);
    clearFieldError('centers');
  }

  function onScopeChange(value: string): void {
    clearFieldError('citySelection');
    setKnockoutTeamCount(null);
    clearFieldError('knockoutTeamCount');
    if (value === CitySelection.Multi) {
      setCitySelection(CitySelection.Multi);
      setTournamentTypeDefinitionId(null);
      clearCenterPicker();
      return;
    }
    setCitySelection(CitySelection.Apl);
    setTournamentTypeDefinitionId(value);
    const selectedType = tournamentTypeCatalog.find((type) => type.id === value);
    setSelectedCenterIds(selectedType?.centerIds ?? []);
    clearFieldError('centers');
  }

  function onTournamentProvinceChange(next: string): void {
    setTournamentProvinceId(next);
    setSelectedCenterIds([]);
    setCitySelection(null);
    setTournamentTypeDefinitionId(null);
    clearFieldError('province');
    clearFieldError('centers');
    clearFieldError('citySelection');
  }

  function onBallTypeChange(value: BallType): void {
    setBallType(value);
    clearFieldError('ballType');
    setKnockoutTeamCount(null);
    clearFieldError('knockoutTeamCount');
    setTournamentDates([]);
    setLeatherFromDate('');
    setLeatherEndDate('');
    clearFieldError('tournamentDates');
    if (value === BallType.Leather) {
      setCitySelection(null);
      setTournamentTypeDefinitionId(null);
      setTournamentTypeCatalog([]);
      clearFieldError('citySelection');
      clearCenterPicker();
      setHasAuctionDate(false);
      setAuctionDate('');
      setAuctionTime('');
      setImpactPlayerEnabled(false);
      setVideoRequired(false);
      setVideoUploadStartDate('');
      setVideoUploadStartTime('');
      setVideoUploadEndDate('');
      setVideoUploadEndTime('');
      setLocationAddress('');
      setLatitude(null);
      setLongitude(null);
      clearFieldError('tournamentLocation');
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.auctionDate;
        delete next.auctionTime;
        delete next.videoUploadStartDate;
        delete next.videoUploadStartTime;
        delete next.videoUploadEndDate;
        delete next.videoUploadEndTime;
        return next;
      });
    }
    if (value === BallType.Tennis) {
      setFeePartTime('');
    }
  }

  function formValuesForApiPayload() {
    return {
      name,
      year,
      ballType,
      tournamentDates,
      leatherFromDate,
      leatherEndDate,
      provinceId: isAdmin ? tournamentProvinceId : (user?.provinceId ?? null),
      citySelection,
      tournamentTypeDefinitionId,
      centerIds: selectedCenterIds,
      locationAddress,
      latitude,
      longitude,
      numberOfTeams,
      playersPerTeam,
      knockoutTeamCount,
      hasRegistrationWindow,
      registrationOpenDate,
      registrationOpenTime,
      registrationCloseDate,
      registrationCloseTime,
      feeFullTime,
      feePartTime,
      hasAuctionDate,
      auctionDate,
      auctionTime,
      impactPlayerEnabled,
      videoRequired,
      videoUploadStartDate,
      videoUploadStartTime,
      videoUploadEndDate,
      videoUploadEndTime,
    };
  }

  function firstApiValidationMessage(err: ApiRequestError): string | null {
    const fields = err.error.fields;
    if (fields) {
      for (const message of Object.values(fields)) {
        if (message?.trim()) {
          return message;
        }
      }
    }
    const raw = err.message?.trim();
    if (raw && raw !== 'Validation failed') {
      return raw;
    }
    return null;
  }

  function clearRegistrationFieldErrors(): void {
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.registrationOpenDate;
      delete next.registrationOpenTime;
      delete next.registrationCloseDate;
      delete next.registrationCloseTime;
      return next;
    });
  }

  function applyPosterUploadError(err: unknown): void {
    if (err instanceof ApiRequestError) {
      const fieldMessage = err.error.fields?.poster;
      const message =
        fieldMessage ??
        (Array.isArray(err.error.message) ? err.error.message.join(', ') : err.error.message);
      setPosterError(message);
      setFieldErrors((prev) => ({ ...prev, poster: message }));
      return;
    }
    const message = 'Could not upload the poster. Please try again.';
    setPosterError(message);
    setFieldErrors((prev) => ({ ...prev, poster: message }));
  }

  async function uploadPosterSelection(
    selection: TournamentPosterSelection,
  ): Promise<string | null> {
    const uploadUri = await ensureUploadablePosterUri(selection.uri);
    const uploaded = await uploadTournamentPoster(uploadUri, selection.sizeBytes ?? 0);
    setPoster({
      ...selection,
      remoteUrl: uploaded.storageKey,
      uri: uploaded.posterUrl || selection.uri,
    });
    setPosterError(null);
    clearFieldError('poster');
    return uploaded.storageKey;
  }

  async function onPosterPicked(file: PickedImageFile): Promise<void> {
    const selection = posterFromPickedFile(file);
    setPoster(selection);
    setPosterError(null);
    clearFieldError('poster');
    setPosterUploading(true);

    try {
      await uploadPosterSelection(selection);
    } catch (err) {
      applyPosterUploadError(err);
    } finally {
      setPosterUploading(false);
    }
  }

  function collectErrors(): TournamentFormFieldErrors {
    const posterAttached = Boolean(poster?.uri || poster?.remoteUrl);
    const shared = {
      hasPoster: posterAttached,
      posterUri: poster?.uri ?? poster?.remoteUrl ?? null,
      posterPickError: posterAttached ? null : posterError,
      defaultProvinceId,
      name,
      year,
      tournamentDates,
      leatherFromDate,
      leatherEndDate,
      ballType,
      citySelection,
      // Non-admins: omit province from client validation — server assigns from center.
      tournamentProvinceId: isAdmin ? tournamentProvinceId : null,
      actorRole: user?.role ?? null,
      selectedCenterIds,
      numberOfTeams,
      playersPerTeam,
      hasRegistrationWindow,
      registrationOpenDate,
      registrationOpenTime,
      registrationCloseDate,
      registrationCloseTime,
      hasAuctionDate: isTennisBall && hasAuctionDate,
      auctionDate: isTennisBall ? auctionDate : '',
      auctionTime: isTennisBall ? auctionTime : '',
      videoRequired: isTennisBall && videoRequired,
      videoUploadStartDate: isTennisBall ? videoUploadStartDate : '',
      videoUploadStartTime: isTennisBall ? videoUploadStartTime : '',
      videoUploadEndDate: isTennisBall ? videoUploadEndDate : '',
      videoUploadEndTime: isTennisBall ? videoUploadEndTime : '',
      venueTimezone,
      locationAddress,
      latitude,
      longitude,
    } as const;

    return isEditMode
      ? validateUpdateTournamentFormValues({
          ...shared,
          initialLeatherFromDate: initialLeatherFromDateRef.current,
          initialLeatherEndDate: initialLeatherEndDateRef.current,
          minTeamCount,
          datesWithMatches,
          tournamentType: resolvedTournamentType ?? editTournamentType ?? TournamentType.ACC,
          groupCount: editGroupCount > 0 ? editGroupCount : 1,
          knockoutTeamCount,
          hasKnockoutBracket,
        })
      : validateTournamentForm({
          ...shared,
          knockoutTeamCount: supportsKnockoutStageOnCreate(ballType)
            ? knockoutTeamCount
            : null,
          centerSevakCenterIds:
            user?.role === UserRole.CenterSevak ? (user.centerSevakCenterIds ?? []) : undefined,
        });
  }

  function revealStepError(
    errors: TournamentFormFieldErrors,
    step: TournamentWizardStep,
    options?: { announceJump?: boolean },
  ): void {
    const stepErrors = pickTournamentFormErrorsForStep(errors, step);
    const firstError = firstTournamentFormFieldError(stepErrors);
    setFieldErrors(stepErrors);
    setFormError(null);
    if (!firstError) {
      if (__DEV__) {
        console.warn('[TournamentForm] revealStepError with no visible field on step', {
          step,
          errors,
        });
      }
      return;
    }
    if (wizardStep === step) {
      scrollToField(firstError);
      return;
    }
    if (options?.announceJump !== false) {
      Alert.alert(
        'Please fix the highlighted field',
        `Please fix the highlighted field in Step ${step}.`,
      );
    }
    pendingScrollFieldRef.current = firstError;
    setWizardStep(step);
  }

  function onContinue(): void {
    if (posterUploading && wizardStep === 1) {
      setFieldErrors((prev) => ({
        ...prev,
        poster: 'Poster upload in progress. Please wait.',
      }));
      scrollToField('poster');
      return;
    }
    const errors = collectErrors();
    if (firstTournamentFormFieldError(pickTournamentFormErrorsForStep(errors, wizardStep))) {
      revealStepError(errors, wizardStep);
      return;
    }
    setFieldErrors({});
    setWizardStep((current) => (current < 3 ? ((current + 1) as TournamentWizardStep) : current));
  }

  function onSelectStep(next: TournamentWizardStep): void {
    if (next === wizardStep) {
      return;
    }
    if (next < wizardStep) {
      setFieldErrors({});
      setWizardStep(next);
      return;
    }
    const errors = collectErrors();
    for (let candidate = wizardStep; candidate < next; candidate += 1) {
      const step = candidate as TournamentWizardStep;
      if (firstTournamentFormFieldError(pickTournamentFormErrorsForStep(errors, step))) {
        revealStepError(errors, step);
        return;
      }
    }
    setFieldErrors({});
    setWizardStep(next);
  }

  function jumpToPosterError(message: string): void {
    setFieldErrors({ poster: message });
    if (wizardStep !== 1) {
      Alert.alert('Please fix the highlighted field', 'Please fix the highlighted field in Step 1.');
      pendingScrollFieldRef.current = 'poster';
      setWizardStep(1);
      return;
    }
    scrollToField('poster');
  }

  function sameCenterIds(a: string[], b: string[]): boolean {
    if (a.length !== b.length) {
      return false;
    }
    const wanted = new Set(a);
    return b.every((id) => wanted.has(id));
  }

  function setupFieldsChanged(): boolean {
    const initial = initialSetupRef.current;
    if (ballType !== initial.ballType) {
      return true;
    }
    if (citySelection !== initial.citySelection) {
      return true;
    }
    if (tournamentTypeDefinitionId !== initial.tournamentTypeDefinitionId) {
      return true;
    }
    if (!sameCenterIds(selectedCenterIds, initial.selectedCenterIds)) {
      return true;
    }
    return false;
  }

  async function onSubmit(options?: { confirmedSetupChange?: boolean }): Promise<void> {
    if (submitting) {
      return;
    }

    if (posterUploading) {
      jumpToPosterError('Poster upload in progress. Please wait.');
      return;
    }

    const posterAttached = Boolean(poster?.uri || poster?.remoteUrl);

    const errors = collectErrors();
    const firstError = firstTournamentFormFieldError(errors);
    if (firstError) {
      revealStepError(errors, tournamentWizardStepForField(firstError));
      return;
    }

    if (!ballType || !year || !numberOfTeams || !posterAttached || !poster) {
      setFormError('Please complete all required fields.');
      return;
    }
    if (isAdmin && !tournamentProvinceId) {
      revealStepError(
        { province: TOURNAMENT_FORM_MESSAGES.province.required },
        1,
      );
      return;
    }
    if (ballType === BallType.Tennis && !citySelection) {
      revealStepError(
        { citySelection: TOURNAMENT_FORM_MESSAGES.citySelection.required },
        1,
      );
      return;
    }

    if (
      isEditMode &&
      hasTeamsOrMatches &&
      setupFieldsChanged() &&
      !options?.confirmedSetupChange
    ) {
      Alert.alert(
        'Change tournament setup?',
        'This tournament already has teams or matches. Changing the ball type or tournament type may affect existing teams, schedules and points. Continue?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Change anyway',
            style: 'destructive',
            onPress: () => {
              void onSubmit({ confirmedSetupChange: true });
            },
          },
        ],
      );
      return;
    }

    const attachedPoster = poster;

    setFormError(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      let posterStorageKey: string | undefined =
        attachedPoster.remoteUrl && isMediaStorageKey(attachedPoster.remoteUrl)
          ? attachedPoster.remoteUrl
          : undefined;

      const needsPosterUpload = !posterStorageKey && isLocalImageUri(attachedPoster.uri);
      if (needsPosterUpload) {
        setPosterUploading(true);
        try {
          const uploadedKey = await uploadPosterSelection(attachedPoster);
          if (!uploadedKey) {
            applyPosterUploadError(new Error('Poster upload returned no URL'));
            jumpToPosterError('Could not upload the poster. Please try again.');
            return;
          }
          posterStorageKey = uploadedKey;
        } catch (err) {
          applyPosterUploadError(err);
          jumpToPosterError(
            err instanceof ApiRequestError
              ? err.message
              : 'Could not upload the poster. Please try again.',
          );
          return;
        } finally {
          setPosterUploading(false);
        }
      }

      if (!isEditMode && !posterStorageKey) {
        applyPosterUploadError(new Error('Poster upload returned no URL'));
        jumpToPosterError('Could not upload the poster. Please try again.');
        return;
      }

      if (!isEditMode && posterStorageKey && !isMediaStorageKey(posterStorageKey)) {
        applyPosterUploadError(new Error('Poster upload returned an invalid storage key'));
        jumpToPosterError('Could not upload the poster. Please try again.');
        return;
      }

      const formValues = formValuesForApiPayload();

      if (isEditMode) {
        if (!tournamentId) {
          setFormError('Missing tournament id.');
          return;
        }

        const updatePayload = buildUpdateTournamentRequest(
          formValues,
          {
            tournamentType:
              resolvedTournamentType ?? editTournamentType ?? TournamentType.ACC,
            hasKnockoutBracket,
            setupChanged: setupFieldsChanged(),
            includeProvinceId: isAdmin,
          },
          posterStorageKey ?? null,
        );

        const updated = await updateTournament(tournamentId, updatePayload);
        initialLeatherFromDateRef.current = leatherFromDate;
        initialLeatherEndDateRef.current = leatherEndDate;
        initialSetupRef.current = {
          ballType,
          citySelection,
          tournamentTypeDefinitionId,
          selectedCenterIds: [...selectedCenterIds],
          year,
        };
        savedTournamentIdRef.current = updated.id;
        setSavedTournamentId(updated.id);
        successNavigatedRef.current = false;
        setShowSuccessDialog(true);
        return;
      }

      const payload = buildCreateTournamentRequest(formValues, posterStorageKey!, {
        includeProvinceId: true,
      });

      const created: TournamentDetail = await createTournament(payload);
      if (!created.id) {
        setFormError('Tournament was created but the server did not return an id.');
        return;
      }

      savedTournamentIdRef.current = created.id;
      setSavedTournamentId(created.id);
      successNavigatedRef.current = false;
      setShowSuccessDialog(true);
    } catch (err) {
      // Keep wizard on the final step; never reset form data on API failure.
      const mapped =
        err instanceof ApiRequestError ? mapApiErrorsToTournamentFields(err) : {};
      if (Object.keys(mapped).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...mapped }));
        const apiFirst = firstTournamentFormFieldError(mapped);
        if (apiFirst) {
          revealStepError(mapped, tournamentWizardStepForField(apiFirst));
        }
      }
      const message =
        err instanceof ApiRequestError
          ? (firstApiValidationMessage(err) ??
            (isEditMode
              ? 'Could not update the tournament.'
              : 'Could not create the tournament.'))
          : isEditMode
            ? 'Could not update the tournament.'
            : 'Could not create the tournament.';
      setFormError(message);
      Alert.alert(isEditMode ? 'Could not save tournament' : 'Could not create tournament', message);
    } finally {
      setSubmitting(false);
    }
  }

  const onSuccessDismiss = useCallback((): void => {
    if (successNavigatedRef.current) {
      return;
    }

    const tournamentIdToOpen = savedTournamentIdRef.current ?? savedTournamentId;
    if (!tournamentIdToOpen) {
      if (__DEV__) {
        console.error('[AddTournament] success dismiss without tournament id');
      }
      setShowSuccessDialog(false);
      return;
    }

    successNavigatedRef.current = true;
    setShowSuccessDialog(false);

    if (__DEV__) {
      console.log('[TournamentForm] navigating to tournament details', {
        tournamentId: tournamentIdToOpen,
      });
    }

    router.replace(tournamentDetailHref(user, tournamentIdToOpen));
  }, [router, savedTournamentId, user]);

  if (status === 'loading' || profileLoading || editLoading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={FIELD_ORANGE} />
      </SafeAreaView>
    );
  }

  if (accessDenied) {
    return (
      <SafeAreaView className="flex-1 bg-background px-6">
        <View className="flex-1 items-center justify-center gap-4">
          <Text className="text-center font-sans text-base text-on-surface-variant">
            {isEditMode
              ? 'You do not have permission to edit this tournament.'
              : accessDeniedNoProvince
                ? NO_PROVINCE_CREATE_MESSAGE
                : 'You do not have permission to create tournaments.'}
          </Text>
          <Button onPress={() => router.back()} label="Go back" className="px-8" />
        </View>
      </SafeAreaView>
    );
  }

  const footerPaddingBottom = insets.bottom + 12;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-1">
        <ScreenHeader
          title={isEditMode ? 'Edit Tournament' : 'Add Tournament'}
          subtitle={`Step ${wizardStep} of 3 · ${TOURNAMENT_WIZARD_STEP_LABELS[wizardStep]}`}
          onBack={() => router.back()}
        />

        <KeyboardAwareFormScrollView
          ref={scrollRef}
          contentContainerClassName="px-5 pt-2"
          extraBottomPadding={32}
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-5">
            <TournamentFormWizardStepper step={wizardStep} onSelectStep={onSelectStep} />
            {wizardStep === 1 ? (
            <>
            <View onLayout={layoutField('poster')}>
              <TournamentPosterField
                uri={poster?.uri ?? null}
                uploading={posterUploading}
                onFilePicked={(file) => onPosterPicked(file)}
                onPickError={(message) => {
                  setPoster(null);
                  setPosterError(message);
                  setFieldErrors((prev) => ({ ...prev, poster: message }));
                }}
                error={fieldErrors.poster}
              />
            </View>

            <View onLayout={layoutField('name')}>
            <TextInput
              label="Tournament Name"
              value={name}
              onChangeText={(text) => {
                setName(text);
                clearFieldError('name');
              }}
              placeholder=""
              error={fieldErrors.name}
            />
            </View>

            <View onLayout={layoutField('year')}>
              <Select
                label="Tournament Year"
                value={year}
                options={yearOptions}
                onChange={(value) => {
                  setYear(value);
                  clearFieldError('year');
                }}
                error={fieldErrors.year}
              />
            </View>

            <View onLayout={layoutField('ballType')}>
              <RadioGroup
                label="Ball Type"
                options={ballTypeOptions}
                value={ballType}
                onChange={onBallTypeChange}
                error={fieldErrors.ballType}
                indicatorOnly
                horizontal
              />
            </View>

            {isAdmin ? (
              <View onLayout={layoutField('province')}>
                <Select
                  label="Province"
                  placeholder="Select province"
                  value={tournamentProvinceId}
                  options={provinceOptions}
                  onChange={onTournamentProvinceChange}
                  loading={provinceField.loading}
                  error={provinceSelectError}
                  emptyMessage="No provinces available."
                  onRetry={provinceField.retry}
                />
              </View>
            ) : null}

            {isTennisBall ? (
              isMultiCenters ? (
                <View className="gap-2">
                  <View className="flex-row gap-3">
                    <View className="min-w-0 flex-1" onLayout={layoutField('citySelection')}>
                      <Select
                        label="Tournament Type"
                        placeholder="Select scope"
                        value={scopeSelectValue}
                        options={scopeOptions}
                        loading={tournamentTypesLoading}
                        onChange={(value) => onScopeChange(value)}
                        error={fieldErrors.citySelection}
                      />
                    </View>
                    <View className="min-w-0 flex-1" onLayout={layoutField('centers')}>
                      <MultiSelect
                        label="Centers"
                        placeholder="Select centers"
                        values={selectedCenterIds}
                        options={centerOptions}
                        onChange={(next) => {
                          setSelectedCenterIds(next);
                          clearFieldError('centers');
                        }}
                        disabled={!actorProvinceId}
                        loading={Boolean(actorProvinceId) && centerField.loading}
                        error={centersSelectError}
                        emptyMessage="No centers available in this province."
                        onRetry={centerField.retry}
                        showChips={false}
                      />
                    </View>
                  </View>
                  <MultiSelectChips
                    values={selectedCenterIds}
                    options={centerOptions}
                    onChange={(next) => {
                      setSelectedCenterIds(next);
                      clearFieldError('centers');
                    }}
                  />
                </View>
              ) : (
                <View onLayout={layoutField('citySelection')}>
                  <Select
                    label="Tournament Type"
                    placeholder="Select scope"
                    value={scopeSelectValue}
                    options={scopeOptions}
                    loading={tournamentTypesLoading}
                    onChange={(value) => onScopeChange(value)}
                    error={fieldErrors.citySelection}
                  />
                </View>
              )
            ) : null}

            <View className="flex-row gap-3">
              <View className="min-w-0 flex-1" onLayout={layoutField('numberOfTeams')}>
                <Select
                  label="Number of Teams"
                  placeholder="Select number of teams"
                  value={numberOfTeams}
                  options={numberOfTeamsOptions}
                  onChange={(value) => {
                    setNumberOfTeams(value);
                    clearFieldError('numberOfTeams');
                  }}
                  error={fieldErrors.numberOfTeams}
                />
              </View>
              <View className="min-w-0 flex-1" onLayout={layoutField('playersPerTeam')}>
                <TextInput
                  label="Players per Team"
                  value={playersPerTeam}
                  onChangeText={(text) => {
                    setPlayersPerTeam(text.replace(/\D/g, ''));
                    clearFieldError('playersPerTeam');
                  }}
                  keyboardType="number-pad"
                  placeholder="e.g. 28"
                  error={fieldErrors.playersPerTeam}
                />
              </View>
            </View>

            {showKnockoutTeamCountField ? (
              <View onLayout={layoutField('knockoutTeamCount')}>
                {knockoutFieldLocked ? (
                  <View className="gap-1">
                    <Text className={labelClassName('brand')}>Knockout Teams</Text>
                    <View className="rounded-control border border-outline-variant bg-surface-container-low px-4 py-3">
                      <Text className="font-sans text-base text-on-surface-variant">
                        {knockoutTeamCount ?? 'Not set'}
                      </Text>
                    </View>
                    <Text className="font-sans text-sm text-on-surface-variant">
                      {KNOCKOUT_TEAM_COUNT_MESSAGES.locked}
                    </Text>
                  </View>
                ) : (
                  <View className="gap-1">
                    <Select
                      label="Knockout Teams"
                      placeholder="Select knockout team count"
                      value={knockoutTeamCount}
                      options={knockoutTeamCountOptions}
                      onChange={(value) => {
                        setKnockoutTeamCount(value);
                        clearFieldError('knockoutTeamCount');
                      }}
                      disabled={knockoutFieldDisabled}
                      error={fieldErrors.knockoutTeamCount}
                    />
                    {knockoutFieldDisabled && knockoutDisabledHint ? (
                      <Text className="font-sans text-sm text-on-surface-variant">
                        {knockoutDisabledHint}
                      </Text>
                    ) : null}
                  </View>
                )}
              </View>
            ) : null}
            </>
            ) : null}

            {wizardStep === 2 ? (
            <>
            {ballType ? (
            <View onLayout={layoutField('tournamentDates')}>
            {isLeatherBall ? (
              <TournamentLeatherDateRangeField
                fromDate={leatherFromDate}
                endDate={leatherEndDate}
                minimumFromDate={leatherDateMinimum}
                onFromDateChange={(value) => {
                  setLeatherFromDate(value);
                  clearFieldError('leatherFromDate');
                  clearFieldError('leatherEndDate');
                  clearFieldError('tournamentDates');
                }}
                onEndDateChange={(value) => {
                  setLeatherEndDate(value);
                  clearFieldError('leatherFromDate');
                  clearFieldError('leatherEndDate');
                  clearFieldError('tournamentDates');
                }}
                fromError={fieldErrors.leatherFromDate}
                endError={fieldErrors.leatherEndDate}
                spanError={fieldErrors.tournamentDates}
              />
            ) : (
              <TournamentDatesField
                values={tournamentDates}
                onChange={(next) => {
                  setTournamentDates(next);
                  clearFieldError('tournamentDates');
                }}
                error={fieldErrors.tournamentDates}
              />
            )}
            </View>
            ) : null}

            {isTennisBall ? (
              <View onLayout={layoutField('tournamentLocation')}>
                <TournamentLocationField
                  address={locationAddress}
                  latitude={latitude}
                  longitude={longitude}
                  onAddressChange={(value) => {
                    setLocationAddress(value);
                    clearFieldError('tournamentLocation');
                  }}
                  onCoordinatesChange={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                    clearFieldError('tournamentLocation');
                  }}
                  error={fieldErrors.tournamentLocation}
                />
              </View>
            ) : null}

            <Checkbox checked={hasRegistrationWindow} onChange={onRegistrationToggle}>
              <Text className="font-sans text-base text-on-surface">
                Have Registration Open and Close Date?
              </Text>
            </Checkbox>

            {hasRegistrationWindow ? (
              <View className="gap-4 pl-1">
                <View className="gap-1">
                  <View className="flex-row gap-3">
                    <View
                      className="min-w-0 flex-[3]"
                      onLayout={layoutField('registrationOpenDate')}
                    >
                      <DateField
                        label="Registration Open Date"
                        value={registrationOpenDate}
                        onChange={(value) => {
                          setRegistrationOpenDate(value);
                          clearRegistrationFieldErrors();
                        }}
                        enforceSignupAgeMax={false}
                        error={fieldErrors.registrationOpenDate}
                        showErrorMessage={false}
                      />
                    </View>
                    <View
                      className="min-w-0 flex-[2]"
                      onLayout={layoutField('registrationOpenTime')}
                    >
                      <TimeField
                        label="Open Time"
                        value={registrationOpenTime}
                        onChange={(value) => {
                          setRegistrationOpenTime(value);
                          clearRegistrationFieldErrors();
                        }}
                        error={fieldErrors.registrationOpenTime}
                        showErrorMessage={false}
                      />
                    </View>
                  </View>
                  <FormErrorText inline>
                    {fieldErrors.registrationOpenDate ?? fieldErrors.registrationOpenTime}
                  </FormErrorText>
                </View>
                <View className="gap-1">
                  <View className="flex-row gap-3">
                    <View
                      className="min-w-0 flex-[3]"
                      onLayout={layoutField('registrationCloseDate')}
                    >
                      <DateField
                        label="Registration Close Date"
                        value={registrationCloseDate}
                        onChange={(value) => {
                          setRegistrationCloseDate(value);
                          clearRegistrationFieldErrors();
                        }}
                        enforceSignupAgeMax={false}
                        error={fieldErrors.registrationCloseDate}
                        showErrorMessage={false}
                      />
                    </View>
                    <View
                      className="min-w-0 flex-[2]"
                      onLayout={layoutField('registrationCloseTime')}
                    >
                      <TimeField
                        label="Close Time"
                        value={registrationCloseTime}
                        onChange={(value) => {
                          setRegistrationCloseTime(value);
                          clearRegistrationFieldErrors();
                        }}
                        error={fieldErrors.registrationCloseTime}
                        showErrorMessage={false}
                      />
                    </View>
                  </View>
                  <FormErrorText inline>
                    {fieldErrors.registrationCloseDate ?? fieldErrors.registrationCloseTime}
                  </FormErrorText>
                </View>
              </View>
            ) : null}

            {isTennisBall ? (
              <>
                <Checkbox checked={hasAuctionDate} onChange={onAuctionToggle}>
                  <Text className="font-sans text-base text-on-surface">Have Auction Date?</Text>
                </Checkbox>

                {hasAuctionDate ? (
                  <View className="gap-1 pl-1">
                    <View className="flex-row gap-3">
                      <View
                        className="min-w-0 flex-[3]"
                        onLayout={layoutField('auctionDate')}
                      >
                        <DateField
                          label="Auction Date"
                          value={auctionDate}
                          onChange={(value) => {
                            setAuctionDate(value);
                            clearAuctionFieldErrors();
                          }}
                          enforceSignupAgeMax={false}
                          error={fieldErrors.auctionDate}
                          showErrorMessage={false}
                        />
                      </View>
                      <View
                        className="min-w-0 flex-[2]"
                        onLayout={layoutField('auctionTime')}
                      >
                        <TimeField
                          label="Auction Time"
                          value={auctionTime}
                          onChange={(value) => {
                            setAuctionTime(value);
                            clearAuctionFieldErrors();
                          }}
                          error={fieldErrors.auctionTime}
                          showErrorMessage={false}
                        />
                      </View>
                    </View>
                    <FormErrorText inline>
                      {fieldErrors.auctionDate ?? fieldErrors.auctionTime}
                    </FormErrorText>
                  </View>
                ) : null}

                <Checkbox checked={impactPlayerEnabled} onChange={setImpactPlayerEnabled}>
                  <Text className="font-sans text-base text-on-surface">
                    Impact Player — Enable strategic player substitution during the match
                  </Text>
                </Checkbox>

                <Checkbox checked={videoRequired} onChange={onVideoToggle}>
                  <Text className="font-sans text-base text-on-surface">
                    Video Required? — Request players to upload their batting/bowling short video
                  </Text>
                </Checkbox>

                {videoRequired ? (
                  <View className="gap-4 pl-1">
                    <View className="gap-1">
                      <View className="flex-row gap-3">
                        <View
                          className="min-w-0 flex-[3]"
                          onLayout={layoutField('videoUploadStartDate')}
                        >
                          <DateField
                            label="Upload Start Date"
                            value={videoUploadStartDate}
                            onChange={(value) => {
                              setVideoUploadStartDate(value);
                              clearVideoUploadFieldErrors();
                            }}
                            enforceSignupAgeMax={false}
                            error={fieldErrors.videoUploadStartDate}
                            showErrorMessage={false}
                          />
                        </View>
                        <View
                          className="min-w-0 flex-[2]"
                          onLayout={layoutField('videoUploadStartTime')}
                        >
                          <TimeField
                            label="Upload Start Time"
                            value={videoUploadStartTime}
                            onChange={(value) => {
                              setVideoUploadStartTime(value);
                              clearVideoUploadFieldErrors();
                            }}
                            error={fieldErrors.videoUploadStartTime}
                            showErrorMessage={false}
                          />
                        </View>
                      </View>
                      <FormErrorText inline>
                        {fieldErrors.videoUploadStartDate ?? fieldErrors.videoUploadStartTime}
                      </FormErrorText>
                    </View>
                    <View className="gap-1">
                      <View className="flex-row gap-3">
                        <View
                          className="min-w-0 flex-[3]"
                          onLayout={layoutField('videoUploadEndDate')}
                        >
                          <DateField
                            label="Upload End Date"
                            value={videoUploadEndDate}
                            onChange={(value) => {
                              setVideoUploadEndDate(value);
                              clearVideoUploadFieldErrors();
                            }}
                            enforceSignupAgeMax={false}
                            error={fieldErrors.videoUploadEndDate}
                            showErrorMessage={false}
                          />
                        </View>
                        <View
                          className="min-w-0 flex-[2]"
                          onLayout={layoutField('videoUploadEndTime')}
                        >
                          <TimeField
                            label="Upload End Time"
                            value={videoUploadEndTime}
                            onChange={(value) => {
                              setVideoUploadEndTime(value);
                              clearVideoUploadFieldErrors();
                            }}
                            error={fieldErrors.videoUploadEndTime}
                            showErrorMessage={false}
                          />
                        </View>
                      </View>
                      <FormErrorText inline>
                        {fieldErrors.videoUploadEndDate ?? fieldErrors.videoUploadEndTime}
                      </FormErrorText>
                    </View>
                  </View>
                ) : null}
              </>
            ) : null}
            </>
            ) : null}

            {wizardStep === 3 ? (
            <>
            {isLeatherBall ? (
              <View className="flex-row gap-3">
                <View className="min-w-0 flex-1">
                  <TextInput
                    label="Full-time Player Fees"
                    value={feeFullTime}
                    onChangeText={(text) => setFeeFullTime(sanitizeTournamentFeeInput(text))}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    leadingIcon={
                      <Text className="font-sans-semibold text-base text-on-surface">$</Text>
                    }
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <TextInput
                    label="Part-time Player Fees"
                    value={feePartTime}
                    onChangeText={(text) => setFeePartTime(sanitizeTournamentFeeInput(text))}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    leadingIcon={
                      <Text className="font-sans-semibold text-base text-on-surface">$</Text>
                    }
                  />
                </View>
              </View>
            ) : isTennisBall ? (
              <TextInput
                label="Tournament Fees"
                value={feeFullTime}
                onChangeText={(text) => setFeeFullTime(sanitizeTournamentFeeInput(text))}
                keyboardType="decimal-pad"
                placeholder="0.00"
                leadingIcon={
                  <Text className="font-sans-semibold text-base text-on-surface">$</Text>
                }
              />
            ) : null}
            </>
            ) : null}

          </View>
        </KeyboardAwareFormScrollView>

        <View
          className="border-t border-outline-variant/20 bg-background"
          style={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: footerPaddingBottom,
          }}
        >
          <FormErrorText className="mb-2">{formError}</FormErrorText>
          <Button
            variant="primary"
            fullWidth
            onPress={() => (wizardStep === 3 ? void onSubmit() : onContinue())}
            loading={wizardStep === 3 && submitting}
            label={
              wizardStep === 3
                ? isEditMode
                  ? 'Save Changes'
                  : 'Add Tournament'
                : 'Continue'
            }
          />
        </View>
      </View>

      <SuccessDialog
        visible={showSuccessDialog}
        title={isEditMode ? 'Tournament Updated' : 'Tournament Created'}
        message={
          isEditMode
            ? 'Your tournament has been updated successfully.'
            : 'Your tournament has been created successfully.'
        }
        onDismiss={onSuccessDismiss}
      />
    </SafeAreaView>
  );
}
