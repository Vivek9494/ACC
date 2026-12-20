/**
 * In-memory stand-in for the scoring API used by score.tsx tests.
 *
 * Scorecards are folded by the real API engine (apps/api/src/scoring/engine), so
 * runs / overs / strike / closures match production. The write rules mirror
 * apps/api/src/scoring/scoring.service.ts: optimistic version check, delivery
 * validation (`assertCanAppendDelivery`), distinct-crease + non-striker-change
 * guards, participant clearing after each ball, incoming-batter stamping, undo,
 * end innings. Not modelled: audit, live publish.
 */
import {
  BallType,
  DEFAULT_OVERLAY_THEME,
  DeliveryType,
  InningsType,
  MatchSide,
  MatchSquadRole,
  MatchState,
  MatchType,
  ScoringMode,
  TossDecision,
  type EndInningsRequest,
  type InningsScorecard,
  type MatchDetail,
  type RecordDeliveryRequest,
  type ScorecardResponse,
  type SetInningsParticipantsRequest,
  type SquadPlayerView,
  type UndoDeliveryRequest,
} from '@acc/types';

import {
  currentEventPosition,
  deliveryVacatedCrease,
  deriveInnings,
  deriveMatchResult,
  inningsAcceptsDelivery,
  isConsecutiveOverViolation,
  isDismissalAllowedOnFreeHit,
  isLegalBall,
  isSafeCreaseBatterSwap,
  nextBallPosition,
  occupiesBallSlot,
  type ScoringEvent,
} from '../../../apps/api/src/scoring/engine';
import { ApiRequestError } from '@acc/api-client';

export const MATCH_ID = 'match-1';
export const HOME = 'team-home';
export const AWAY = 'team-away';

/** h1…h11 bat first; a1…a11 bowl first. a2 keeps wicket. */
export const homeXi = Array.from({ length: 11 }, (_, i) => `h${i + 1}`);
export const awayXi = Array.from({ length: 11 }, (_, i) => `a${i + 1}`);
export const WICKET_KEEPER = 'a2';

interface FakeInnings {
  id: string;
  sequence: number;
  inningsType: InningsType;
  battingTeamId: string;
  bowlingTeamId: string;
  oversAllotted: number;
  events: ScoringEvent[];
  selectedStrikerId: string | null;
  selectedNonStrikerId: string | null;
  selectedBowlerId: string | null;
}

export type FakeApiFunction =
  | 'getScorecard'
  | 'recordDelivery'
  | 'undoLastDelivery'
  | 'setInningsParticipants'
  | 'endInnings';

function squadPlayers(ids: string[], keeper: string | null): SquadPlayerView[] {
  return ids.map((id, i) => ({
    userId: id,
    firstName: id.toUpperCase(),
    lastName: 'Player',
    role: MatchSquadRole.PlayingXi,
    isActiveImpact: false,
    battingOrder: i + 1,
    playerRole: null,
    isCaptain: i === 0,
    isWicketKeeper: id === keeper,
  }));
}

function buildMatch(oversPerInnings: number): MatchDetail {
  const squad = (teamId: string, teamName: string, ids: string[], keeper: string | null) => ({
    teamId,
    teamName,
    lockedByUserId: 'captain',
    lockedAt: '2026-12-01T14:00:00.000Z',
    isFinalized: true,
    finalizedByUserId: 'captain',
    finalizedAt: '2026-12-01T14:00:00.000Z',
    players: squadPlayers(ids, keeper),
    penaltyServing: [],
  });
  return {
    id: MATCH_ID,
    tournamentId: 'tournament-1',
    tournamentName: 'ACC League',
    tournamentCreatedByUserId: 'club-manager',
    ballType: BallType.Leather,
    matchCode: null,
    matchType: MatchType.LeagueMatch,
    state: MatchState.Live,
    homeTeamId: HOME,
    homeTeamName: 'ACC 3',
    awayTeamId: AWAY,
    awayTeamName: 'ACC 6',
    externalOpponentName: null,
    homeAway: null,
    matchDate: '2026-12-01',
    startTime: '2026-12-01T14:30:00.000Z',
    delayMinutes: 0,
    scoringMode: ScoringMode.Live,
    groupId: null,
    groupName: null,
    statusUpdatedAt: null,
    statusUpdatedByName: null,
    statusChangeReason: null,
    reportingTime: null,
    groundLocation: null,
    geofenceLat: null,
    geofenceLng: null,
    tournamentTimezone: 'America/Toronto',
    tournamentOversPerInnings: oversPerInnings,
    oversPerInnings,
    maxOversPerBowler: null,
    powerplayOvers: null,
    battingPowerplayOvers: null,
    youtubeUrl: null,
    overlayTheme: DEFAULT_OVERLAY_THEME,
    tossWinner: MatchSide.TeamA,
    tossDecision: TossDecision.Bat,
    battingFirstTeamId: HOME,
    bowlingFirstTeamId: AWAY,
    openingStrikerUserId: 'h1',
    openingNonStrikerUserId: 'h2',
    openingBowlerUserId: 'a1',
    impactPlayerEnabled: false,
    squads: [squad(HOME, 'ACC 3', homeXi, null), squad(AWAY, 'ACC 6', awayXi, WICKET_KEEPER)],
    activeScorers: [],
    externalPlayers: [],
    completedAt: null,
    confirmedAt: null,
    confirmedByUserId: null,
    autoConfirmed: false,
    manOfTheMatchUserId: null,
    manOfTheMatchSelectedAt: null,
    manOfTheMatchSelectedByUserId: null,
    resultNote: null,
    winningTeamId: null,
    isNoResult: false,
    tennisScorer: null,
    homeTeamLogoUrl: null,
    awayTeamLogoUrl: null,
  };
}

function badRequest(code: string, message: string): InstanceType<typeof ApiRequestError> {
  return new ApiRequestError(400, { code, message });
}

export class FakeScoringServer {
  version = 1;
  match: MatchDetail;
  innings: FakeInnings[] = [];
  originalTarget: number | null = null;
  private clock = 0;
  private deliveryCounter = 0;
  private queuedFailures: { fn: FakeApiFunction; error: Error }[] = [];

  constructor(opts: { oversPerInnings?: number } = {}) {
    const overs = opts.oversPerInnings ?? 5;
    this.match = buildMatch(overs);
    this.innings.push({
      id: 'inn-1',
      sequence: 1,
      inningsType: InningsType.Normal,
      battingTeamId: HOME,
      bowlingTeamId: AWAY,
      oversAllotted: overs,
      events: [],
      selectedStrikerId: 'h1',
      selectedNonStrikerId: 'h2',
      selectedBowlerId: 'a1',
    });
  }

  /** The next call to `fn` rejects with `error` instead of running. */
  failNext(fn: FakeApiFunction, error: Error): void {
    this.queuedFailures.push({ fn, error });
  }

  private takeFailure(fn: FakeApiFunction): void {
    const index = this.queuedFailures.findIndex((f) => f.fn === fn);
    if (index >= 0) {
      const [failure] = this.queuedFailures.splice(index, 1);
      throw failure!.error;
    }
  }

  private assertVersion(expected: number): void {
    if (expected !== this.version) {
      throw new ApiRequestError(409, {
        code: 'VERSION_CONFLICT',
        message: 'The scorecard changed on another device. Showing the latest score.',
      });
    }
  }

  private requireInnings(inningsId: string): FakeInnings {
    const inn = this.innings.find((row) => row.id === inningsId);
    if (!inn) throw badRequest('INNINGS_NOT_FOUND', 'Innings not found');
    return inn;
  }

  get liveInnings(): FakeInnings {
    return this.innings.at(-1)!;
  }

  // --- Reads ------------------------------------------------------------------

  getMatch(): MatchDetail {
    return structuredClone(this.match);
  }

  private eventsForFold(inn: FakeInnings): ScoringEvent[] {
    const cross = this.innings
      .filter((other) => other.id !== inn.id)
      .flatMap((other) =>
        other.events.filter(
          (e) =>
            e.type === DeliveryType.PenaltyRuns &&
            (e.penaltyBeneficiaryTeamId ?? other.battingTeamId) === inn.battingTeamId,
        ),
      );
    return [...inn.events, ...cross].sort(
      (a, b) => a.eventSortMs - b.eventSortMs || a.sequence - b.sequence,
    );
  }

  private foldInnings(inn: FakeInnings): InningsScorecard {
    let target: number | null = null;
    if (inn.sequence > 1) {
      const first = this.innings[0]!;
      const firstRuns = deriveInnings(this.eventsForFold(first), {
        battingTeamId: first.battingTeamId,
      }).runs;
      target = this.originalTarget ?? firstRuns + 1;
    }
    return deriveInnings(this.eventsForFold(inn), {
      inningsId: inn.id,
      sequence: inn.sequence,
      inningsType: inn.inningsType,
      battingTeamId: inn.battingTeamId,
      bowlingTeamId: inn.bowlingTeamId,
      oversAllotted: inn.oversAllotted,
      target,
      selectedStrikerId: inn.selectedStrikerId,
      selectedNonStrikerId: inn.selectedNonStrikerId,
      selectedBowlerId: inn.selectedBowlerId,
    });
  }

  getScorecard(): ScorecardResponse {
    this.takeFailure('getScorecard');
    const cards = this.innings.map((inn) => this.foldInnings(inn));
    const players: Record<string, string> = {};
    for (const squad of this.match.squads) {
      for (const p of squad.players) players[p.userId] = `${p.firstName} ${p.lastName}`;
    }
    const teamName = (id: string) => this.match.squads.find((s) => s.teamId === id)?.teamName ?? id;
    return {
      matchId: MATCH_ID,
      version: this.version,
      scoringMode: ScoringMode.Live,
      originalTarget: this.originalTarget,
      dlsTarget: null,
      effectiveTarget: this.originalTarget,
      innings: cards,
      result: deriveMatchResult(cards, { superOverOnTie: false }),
      display: {
        players,
        innings: this.innings.map((inn) => ({
          inningsId: inn.id,
          battingTeamId: inn.battingTeamId,
          battingTeamName: teamName(inn.battingTeamId),
          battingTeamLogoUrl: null,
          bowlingTeamId: inn.bowlingTeamId,
          bowlingTeamName: teamName(inn.bowlingTeamId),
        })),
      },
      boundaryHighlights: [],
    };
  }

  // --- Writes -----------------------------------------------------------------

  recordDelivery(inningsId: string, req: RecordDeliveryRequest): ScorecardResponse {
    this.takeFailure('recordDelivery');
    this.assertVersion(req.expectedVersion);
    this.appendDelivery(this.requireInnings(inningsId), req);
    this.version += 1;
    return this.getScorecard();
  }

  /**
   * Mirrors ScoringService.assertCanAppendDelivery — uses the same engine helpers
   * (`inningsAcceptsDelivery`, `isConsecutiveOverViolation`, `isDismissalAllowedOnFreeHit`).
   */
  private assertCanAppendDelivery(
    events: ScoringEvent[],
    req: Omit<RecordDeliveryRequest, 'expectedVersion'>,
  ): void {
    if (!inningsAcceptsDelivery(events)) {
      throw badRequest(
        'INNINGS_CLOSED',
        'The innings is closed; no further deliveries may be recorded',
      );
    }

    const isPenalty = req.type === DeliveryType.PenaltyRuns;
    const isCatchDrop = req.type === DeliveryType.CatchDrop;

    if (isCatchDrop) {
      const fielderId = req.fielderId ?? req.dismissal?.fielderId ?? null;
      if (!fielderId) {
        throw badRequest('FIELDER_REQUIRED', 'Select the fielder who dropped the catch');
      }
    }

    if (isPenalty) {
      if ((req.extraRuns ?? 0) === 0) {
        throw badRequest('INVALID_BONUS_RUNS', 'Bonus runs adjustment cannot be zero');
      }
    } else if (!isCatchDrop) {
      if ((req.extraRuns ?? 0) < 0) {
        throw badRequest(
          'INVALID_EXTRA_RUNS',
          'Extra runs cannot be negative for this delivery type',
        );
      }
      if (req.type === DeliveryType.Wide && (req.extraRuns ?? 0) < 1) {
        throw badRequest('INVALID_WIDE_RUNS', 'A wide must include at least the 1-run penalty');
      }
      if (req.type === DeliveryType.NoBall) {
        const penalty = req.extraRuns ?? 0;
        if (penalty < 1) {
          throw badRequest(
            'INVALID_NO_BALL_RUNS',
            'A no-ball must include at least the 1-run penalty',
          );
        }
        const bat = req.runsBat ?? 0;
        const bye = req.noBallByeRuns ?? 0;
        const leg = req.noBallLegByeRuns ?? 0;
        const scoredKinds = [bat > 0, bye > 0, leg > 0].filter(Boolean).length;
        if (scoredKinds > 1) {
          throw badRequest(
            'INVALID_NO_BALL_EXTRAS',
            'A no-ball may credit off-bat runs, byes, or leg-byes — not more than one',
          );
        }
      }
      const runsShort = req.runsShort ?? 0;
      if (runsShort < 0) {
        throw badRequest('INVALID_SHORT_RUNS', 'Short runs cannot be negative');
      }
      if (runsShort > 0 && (req.isBoundary ?? false)) {
        throw badRequest('INVALID_SHORT_RUNS', 'A boundary cannot also be scored as a short run');
      }
      if (runsShort > 0) {
        const canHaveCrossings =
          req.type === DeliveryType.Legal ||
          req.type === DeliveryType.Bye ||
          req.type === DeliveryType.LegBye ||
          req.type === DeliveryType.Wide ||
          req.type === DeliveryType.NoBall;
        if (!canHaveCrossings) {
          throw badRequest(
            'INVALID_SHORT_RUNS',
            'Short runs only apply to deliveries with completed running',
          );
        }
      }
      if (!req.strikerId || !req.nonStrikerId || !req.bowlerId) {
        throw badRequest(
          'PARTICIPANTS_REQUIRED',
          'Striker, non-striker, and bowler must be set before scoring',
        );
      }
      if (isConsecutiveOverViolation(events, req.bowlerId)) {
        throw badRequest('CONSECUTIVE_OVER', 'A bowler cannot bowl two consecutive overs');
      }
    }

    const freeHitNext = deriveInnings(events).freeHitNext;
    const dismissal = req.dismissal?.type ?? null;
    if (freeHitNext && dismissal && !isDismissalAllowedOnFreeHit(dismissal)) {
      throw badRequest(
        'FREE_HIT_WICKET_NOT_ALLOWED',
        'On a free hit, the batter can only be dismissed run out',
      );
    }
  }

  /** Mirrors ScoringService.assertDistinctCreaseSlots. */
  private assertDistinctCreaseSlots(inn: FakeInnings, req: SetInningsParticipantsRequest): void {
    const striker = req.strikerId !== undefined ? req.strikerId : inn.selectedStrikerId;
    const nonStriker = req.nonStrikerId !== undefined ? req.nonStrikerId : inn.selectedNonStrikerId;
    if (striker && nonStriker && striker === nonStriker) {
      throw badRequest(
        'DUPLICATE_CREASE_PLAYERS',
        'Striker and non-striker must be different players',
      );
    }
  }

  /**
   * Mirrors ScoringService.assertNonStrikerChangeAllowed — uses engine
   * `isSafeCreaseBatterSwap` for the face-stats check.
   */
  private assertNonStrikerChangeAllowed(inn: FakeInnings, nextNonStrikerId: string | null): void {
    if (!nextNonStrikerId) return;
    const derived = deriveInnings(inn.events, {
      selectedStrikerId: inn.selectedStrikerId,
      selectedNonStrikerId: inn.selectedNonStrikerId,
      selectedBowlerId: inn.selectedBowlerId,
    });
    const currentId = derived.currentNonStrikerId;
    if (!currentId || currentId === nextNonStrikerId) return;
    const card = derived.batters.find((b) => b.playerId === currentId);
    if (
      !isSafeCreaseBatterSwap(
        card ? { runs: card.runs, balls: card.balls, isOut: card.isOut } : null,
      )
    ) {
      throw badRequest(
        'NON_STRIKER_ALREADY_BATTED',
        'Cannot change the non-striker after they have batted',
      );
    }
  }

  private appendEndInningsMarker(inn: FakeInnings): void {
    const events = inn.events;
    if (!inningsAcceptsDelivery(events)) {
      throw badRequest(
        'INNINGS_CLOSED',
        'The innings is closed; no further deliveries may be recorded',
      );
    }
    const position = currentEventPosition(events);
    this.deliveryCounter += 1;
    this.clock += 1;
    inn.events = [
      ...events,
      {
        deliveryId: `d${this.deliveryCounter}`,
        sequence: events.length + 1,
        overNumber: position.overNumber,
        ballNumber: position.ballNumber,
        type: DeliveryType.EndInnings,
        strikerId: null,
        nonStrikerId: null,
        bowlerId: null,
        runsBat: 0,
        extraRuns: 0,
        noBallByeRuns: 0,
        noBallLegByeRuns: 0,
        penaltyBeneficiaryTeamId: null,
        eventSortMs: this.clock,
        isBoundary: false,
        runsShort: 0,
        isFreeHit: false,
        dismissalType: null,
        dismissedId: null,
        fielderId: null,
        fielder2Id: null,
        batsmenCrossed: false,
        incomingBatterId: null,
      },
    ];
    inn.selectedStrikerId = null;
    inn.selectedNonStrikerId = null;
    inn.selectedBowlerId = null;
  }

  private appendDelivery(
    inn: FakeInnings,
    req: Omit<RecordDeliveryRequest, 'expectedVersion'>,
  ): void {
    const events = inn.events;
    this.assertCanAppendDelivery(events, req);
    const slot = occupiesBallSlot(req.type);
    const position = slot ? nextBallPosition(events) : currentEventPosition(events);
    const freeHitNext = deriveInnings(events).freeHitNext;
    this.deliveryCounter += 1;
    this.clock += 1;
    const event: ScoringEvent = {
      deliveryId: `d${this.deliveryCounter}`,
      sequence: events.length + 1,
      overNumber: position.overNumber,
      ballNumber: position.ballNumber,
      type: req.type,
      strikerId: req.strikerId ?? null,
      nonStrikerId: req.nonStrikerId ?? null,
      bowlerId: req.bowlerId ?? null,
      runsBat: req.runsBat ?? 0,
      extraRuns: req.extraRuns ?? 0,
      noBallByeRuns: req.noBallByeRuns ?? 0,
      noBallLegByeRuns: req.noBallLegByeRuns ?? 0,
      penaltyBeneficiaryTeamId: req.penaltyBeneficiaryTeamId ?? null,
      eventSortMs: this.clock,
      isBoundary: req.isBoundary ?? false,
      runsShort: req.runsShort ?? 0,
      isFreeHit: slot && req.type === DeliveryType.Legal ? freeHitNext : false,
      dismissalType: req.type === DeliveryType.RetiredHurt ? null : (req.dismissal?.type ?? null),
      dismissedId: req.dismissal?.dismissedId ?? null,
      fielderId: req.fielderId ?? req.dismissal?.fielderId ?? null,
      fielder2Id: req.dismissal?.fielder2Id ?? null,
      batsmenCrossed: req.dismissal?.batsmenCrossed ?? false,
      incomingBatterId: null,
    };
    const prior = deriveInnings(events);
    inn.events = [...events, event];
    const after = deriveInnings(inn.events);
    inn.selectedStrikerId = null;
    inn.selectedNonStrikerId = null;
    const overJustCompleted =
      isLegalBall(req.type) &&
      after.legalBalls > prior.legalBalls &&
      after.legalBalls > 0 &&
      after.legalBalls % 6 === 0;
    if (overJustCompleted) {
      inn.selectedBowlerId = null;
    }
  }

  setInningsParticipants(inningsId: string, req: SetInningsParticipantsRequest): ScorecardResponse {
    this.takeFailure('setInningsParticipants');
    this.assertVersion(req.expectedVersion);
    const inn = this.requireInnings(inningsId);
    if (req.nonStrikerId !== undefined) {
      this.assertNonStrikerChangeAllowed(inn, req.nonStrikerId);
    }
    if (req.bowlerId && isConsecutiveOverViolation(inn.events, req.bowlerId)) {
      throw badRequest('CONSECUTIVE_OVER', 'A bowler cannot bowl two consecutive overs');
    }
    this.assertDistinctCreaseSlots(inn, req);
    if (req.strikerId !== undefined) inn.selectedStrikerId = req.strikerId;
    if (req.nonStrikerId !== undefined) inn.selectedNonStrikerId = req.nonStrikerId;
    if (req.bowlerId !== undefined) inn.selectedBowlerId = req.bowlerId;
    const last = inn.events.at(-1);
    if (last && deliveryVacatedCrease(last)) {
      const incoming = req.strikerId ?? req.nonStrikerId ?? null;
      if (incoming) {
        inn.events = [...inn.events.slice(0, -1), { ...last, incomingBatterId: incoming }];
      }
    }
    this.version += 1;
    return this.getScorecard();
  }

  undoLastDelivery(inningsId: string, req: UndoDeliveryRequest): ScorecardResponse {
    this.takeFailure('undoLastDelivery');
    this.assertVersion(req.expectedVersion);
    const inn = this.requireInnings(inningsId);
    const last = inn.events.at(-1);
    if (inn.selectedStrikerId != null || inn.selectedNonStrikerId != null) {
      if (last && deliveryVacatedCrease(last)) {
        this.assertUndoTargetsLast(req.deliveryId, last.deliveryId);
        inn.selectedStrikerId = last.strikerId;
        inn.selectedNonStrikerId = last.nonStrikerId;
        inn.events = inn.events.slice(0, -1);
      } else {
        inn.selectedStrikerId = null;
        inn.selectedNonStrikerId = null;
      }
    } else {
      if (!last) throw badRequest('NOTHING_TO_UNDO', 'There is no delivery to undo');
      this.assertUndoTargetsLast(req.deliveryId, last.deliveryId);
      const wasOnlyBall = inn.events.length === 1;
      inn.events = inn.events.slice(0, -1);
      // Wicket / retired-hurt, or undoing the innings' first ball: restore the crease.
      if (deliveryVacatedCrease(last) || wasOnlyBall) {
        inn.selectedStrikerId = last.strikerId;
        inn.selectedNonStrikerId = last.nonStrikerId;
      }
      if (wasOnlyBall && last.bowlerId) {
        inn.selectedBowlerId = last.bowlerId;
      }
    }
    this.version += 1;
    return this.getScorecard();
  }

  private assertUndoTargetsLast(requestedId: string | undefined, lastId: string | undefined): void {
    if (requestedId != null && requestedId !== lastId) {
      throw new ApiRequestError(409, {
        code: 'VERSION_CONFLICT',
        message: 'The scorecard changed on another device. Showing the latest score.',
      });
    }
  }

  endInnings(inningsId: string, req: EndInningsRequest): ScorecardResponse {
    this.takeFailure('endInnings');
    this.assertVersion(req.expectedVersion);
    const inn = this.requireInnings(inningsId);
    const isFirstInnings = inn.sequence === 1 && this.innings.length === 1;
    if (!isFirstInnings) {
      this.match = { ...this.match, state: MatchState.Completed };
      this.version += 1;
      return this.getScorecard();
    }
    // Real ScoringService.endInnings writes END_INNINGS directly (no participant
    // check) — do not route through assertCanAppendDelivery.
    if (!deriveInnings(inn.events).closed) {
      this.appendEndInningsMarker(inn);
    }
    this.originalTarget = this.foldInnings(inn).runs + 1;
    this.innings.push({
      id: `inn-${inn.sequence + 1}`,
      sequence: inn.sequence + 1,
      inningsType: InningsType.Normal,
      battingTeamId: inn.bowlingTeamId,
      bowlingTeamId: inn.battingTeamId,
      oversAllotted: inn.oversAllotted,
      events: [],
      selectedStrikerId: null,
      selectedNonStrikerId: null,
      selectedBowlerId: null,
    });
    this.version += 1;
    return this.getScorecard();
  }

  // --- Test seeding (no version check, as if another device scored) ------------

  /** Record a delivery as another scorer would — bumps the version. */
  externalDelivery(req: Omit<RecordDeliveryRequest, 'expectedVersion'>): void {
    const inn = this.liveInnings;
    this.appendDelivery(inn, req);
    this.version += 1;
  }

  /** Set crease / bowler selections directly — bumps the version. */
  externalParticipants(req: Omit<SetInningsParticipantsRequest, 'expectedVersion'>): void {
    this.setInningsParticipants(this.liveInnings.id, { ...req, expectedVersion: this.version });
  }

  /** End the live innings directly — bumps the version. */
  externalEndInnings(): void {
    this.endInnings(this.liveInnings.id, { expectedVersion: this.version });
  }
}
