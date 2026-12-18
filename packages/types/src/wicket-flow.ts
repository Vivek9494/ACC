/** UI dismissal choices (Mankad maps to RUN_OUT in the engine; spec §30.3 keeps no Mankad enum). */
export const WicketFlowType = {
  Bowled: 'BOWLED',
  Caught: 'CAUGHT',
  Stumped: 'STUMPED',
  Lbw: 'LBW',
  RunOut: 'RUN_OUT',
  HitWicket: 'HIT_WICKET',
  Retired: 'RETIRED',
  Mankad: 'MANKAD',
} as const;
export type WicketFlowType = (typeof WicketFlowType)[keyof typeof WicketFlowType];

/** Bowler-credited dismissals of the on-strike batter. */
export const BOWLER_CREDITED_STRIKER_OUT_FLOWS: readonly WicketFlowType[] = [
  WicketFlowType.Bowled,
  WicketFlowType.Lbw,
  WicketFlowType.HitWicket,
] as const;

export function isBowlerCreditedStrikerOutFlow(flow: WicketFlowType): boolean {
  return BOWLER_CREDITED_STRIKER_OUT_FLOWS.includes(flow);
}
