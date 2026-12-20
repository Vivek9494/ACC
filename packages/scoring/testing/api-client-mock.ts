/**
 * Mock for `@acc/api-client` request surface. Opt in per test file:
 *   jest.mock('@acc/api-client', () => require('@acc/scoring/testing/api-client-mock'));
 * Error classes and pure helpers are the real ones; every request function is a
 * jest.fn that throws until a test (or the fake scoring server) installs an implementation.
 * Live-socket hooks are stubbed so tests never open sockets.
 */
type RealApi = typeof import('@acc/api-client');

const actual = jest.requireActual<RealApi>('@acc/api-client');

export const getApiBaseUrl = actual.getApiBaseUrl;
export const ApiRequestError = actual.ApiRequestError;
export const SessionExpiredError = actual.SessionExpiredError;
export const isRequestTimeoutError = actual.isRequestTimeoutError;
export const isSessionExpiredError = actual.isSessionExpiredError;
export const describeApiError = actual.describeApiError;

// Pure helpers / types used by score.tsx — keep real implementations.
export const deliverySaveLabel = actual.deliverySaveLabel;
export const SCORING_WRITE_TIMEOUT_MESSAGE = actual.SCORING_WRITE_TIMEOUT_MESSAGE;
export const incomingBatterAutoPromptKey = actual.incomingBatterAutoPromptKey;
export const deliveryCountsAsLegalBall = actual.deliveryCountsAsLegalBall;
export const buildNoBallDelivery = actual.buildNoBallDelivery;
export const buildRunOutDelivery = actual.buildRunOutDelivery;
export const scoringWriteErrorMessage = actual.scoringWriteErrorMessage;
export const isScoringNotAllowedError = actual.isScoringNotAllowedError;
export const isScoringNotAllowedMessage = actual.isScoringNotAllowedMessage;
export const SCORING_NOT_ALLOWED_MESSAGE = actual.SCORING_NOT_ALLOWED_MESSAGE;
export const isMatchScoringAllowed = actual.isMatchScoringAllowed;
export const syncBattingSlots = actual.syncBattingSlots;
export const applyBattingSlotPick = actual.applyBattingSlotPick;
export const freshestScorecard = actual.freshestScorecard;

function unmocked<A extends unknown[], R>(name: string, _real: (...args: A) => R): jest.Mock<R, A> {
  return jest.fn<R, A>(() => {
    throw new Error(`api.${name}() is not mocked in this test`);
  });
}

export const enterScoringSession = unmocked('enterScoringSession', actual.enterScoringSession);
export const getMatch = unmocked('getMatch', actual.getMatch);
export const getScorecard = unmocked('getScorecard', actual.getScorecard);
export const recordDelivery = unmocked('recordDelivery', actual.recordDelivery);
export const undoLastDelivery = unmocked('undoLastDelivery', actual.undoLastDelivery);
export const setInningsParticipants = unmocked(
  'setInningsParticipants',
  actual.setInningsParticipants,
);
export const endInnings = unmocked('endInnings', actual.endInnings);
export const startScoring = unmocked('startScoring', actual.startScoring);
export const setDlsTarget = unmocked('setDlsTarget', actual.setDlsTarget);
export const setOversAllotted = unmocked('setOversAllotted', actual.setOversAllotted);
export const setDeliveryShotPlacement = unmocked(
  'setDeliveryShotPlacement',
  actual.setDeliveryShotPlacement,
);
export const resetMatchScoring = unmocked('resetMatchScoring', actual.resetMatchScoring);
export const attachDeliveryVideo = unmocked('attachDeliveryVideo', actual.attachDeliveryVideo);
export const getBowlerPicker = unmocked('getBowlerPicker', actual.getBowlerPicker);
export const getBatsmanPicker = unmocked('getBatsmanPicker', actual.getBatsmanPicker);

export const useLiveScore = jest.fn<
  ReturnType<RealApi['useLiveScore']>,
  Parameters<RealApi['useLiveScore']>
>((_matchId, seed = null) => ({ state: seed, status: 'live' }));

export const useMatchScorerRevokeListener = jest.fn<
  void,
  Parameters<RealApi['useMatchScorerRevokeListener']>
>();

const requestMocks = [
  enterScoringSession,
  getMatch,
  getScorecard,
  recordDelivery,
  undoLastDelivery,
  setInningsParticipants,
  endInnings,
  startScoring,
  setDlsTarget,
  setOversAllotted,
  setDeliveryShotPlacement,
  resetMatchScoring,
  attachDeliveryVideo,
  getBowlerPicker,
  getBatsmanPicker,
];

/** Clear recorded calls and installed implementations (back to "throws"). */
export function resetApiMock(): void {
  for (const mock of requestMocks) {
    mock.mockReset();
    mock.mockImplementation(() => {
      throw new Error('api request is not mocked in this test');
    });
  }
  useLiveScore.mockReset();
  useLiveScore.mockImplementation((_matchId, seed = null) => ({ state: seed, status: 'live' }));
  useMatchScorerRevokeListener.mockReset();
}
