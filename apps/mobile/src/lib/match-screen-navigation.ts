import { useNavigation, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';

import { useAuth } from './auth-context';
import { homeRouteForUser } from './home-route';
import { tournamentDetailHref } from './tournament-detail-route';
import { TOURNAMENT_DETAIL_TAB } from './tournament-detail-tabs';

export type MatchScreen = 'details' | 'live' | 'scorecard';

const MATCH_SCREEN_ROUTE_NAME: Record<MatchScreen, string> = {
  details: 'matches/[matchId]/index',
  live: 'matches/[matchId]/live',
  scorecard: 'matches/[matchId]/scorecard',
};

function matchScreenHref(matchId: string, screen: MatchScreen): Href {
  if (screen === 'live') {
    return `/matches/${matchId}/live`;
  }
  if (screen === 'scorecard') {
    return `/matches/${matchId}/scorecard`;
  }
  return `/matches/${matchId}`;
}

/**
 * Details ↔ Live/Scorecard for one match without growing the stack:
 * back when the target is the previous screen, pop to it when it's deeper, push only when absent.
 */
export function useMatchScreenNavigation(): {
  goToMatchScreen: (matchId: string, screen: MatchScreen) => void;
  backFromMatchScreen: (tournamentId: string | null | undefined) => void;
} {
  const router = useRouter();
  const navigation = useNavigation();
  const { user } = useAuth();

  const goToMatchScreen = useCallback(
    (matchId: string, screen: MatchScreen) => {
      const state = navigation.getState();
      const below = state ? state.routes.slice(0, state.index) : [];
      const targetIndex = below.findLastIndex((route) => {
        const params = route.params;
        return (
          route.name === MATCH_SCREEN_ROUTE_NAME[screen] &&
          params != null &&
          'matchId' in params &&
          params.matchId === matchId
        );
      });
      if (targetIndex >= 0 && targetIndex === below.length - 1) {
        router.back();
      } else if (targetIndex >= 0) {
        router.dismissTo(matchScreenHref(matchId, screen));
      } else {
        router.push(matchScreenHref(matchId, screen));
      }
    },
    [navigation, router],
  );

  const backFromMatchScreen = useCallback(
    (tournamentId: string | null | undefined) => {
      if (router.canGoBack()) {
        router.back();
        return;
      }
      router.replace(
        tournamentId
          ? tournamentDetailHref(user, tournamentId, TOURNAMENT_DETAIL_TAB.TournamentMatches)
          : homeRouteForUser(user),
      );
    },
    [router, user],
  );

  return { goToMatchScreen, backFromMatchScreen };
}
