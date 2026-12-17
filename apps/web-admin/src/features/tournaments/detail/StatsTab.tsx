import { RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';

import { EmptyState } from '@/components/EmptyState';
import { QueryErrorCard } from '@/components/QueryErrorCard';
import { TeamLogo } from '@/components/TeamLogo';
import { UserAvatar } from '@/components/UserAvatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  useTournamentLeaderboard,
  useTournamentStatsView,
} from '@/features/statistics/tournament-stats/tournament-stats-api';
import { cn } from '@/lib/utils';

import {
  buildLeaderCards,
  competitionRanks,
  parseLeaderValue,
  type LeaderCard,
  type LeaderCardId,
  type LeaderCardRow,
} from './tournament-detail';

const ALL_TEAMS = 'all';
const LEADER_GRID =
  'grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 min-[1200px]:grid-cols-3';

const CARD_THEME: Record<LeaderCardId, { emoji: string; gradient: string; glow: string }> = {
  batting: {
    emoji: '🏏',
    gradient: 'var(--grad-primary)',
    glow: 'var(--glow-primary)',
  },
  bowling: {
    emoji: '🎯',
    gradient: 'var(--grad-secondary)',
    glow: 'var(--glow-secondary)',
  },
  strikeRate: {
    emoji: '⚡',
    gradient: 'var(--grad-navy)',
    glow: 'var(--glow-navy)',
  },
  sixes: {
    emoji: '💥',
    gradient: 'var(--grad-primary)',
    glow: 'var(--glow-primary)',
  },
  fours: {
    emoji: '🔥',
    gradient: 'var(--grad-secondary)',
    glow: 'var(--glow-secondary)',
  },
  economy: {
    emoji: '📉',
    gradient: 'var(--grad-navy)',
    glow: 'var(--glow-navy)',
  },
};

function rankBadge(rank: number): React.ReactNode {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return (
    <span className="w-5 text-center text-sm font-semibold tabular-nums text-navy-secondary">{rank}</span>
  );
}

function RankRow({ row, rank }: { row: LeaderCardRow; rank: number }): React.ReactElement {
  const name = `${row.firstName} ${row.lastName}`;
  return (
    <li className="border-b border-[#DCEBEE] px-4 py-2.5 last:border-b-0 hover:bg-ice">
      <div className="flex items-center gap-3">
        <span className="flex w-6 shrink-0 items-center justify-center text-base leading-none">
          {rankBadge(rank)}
        </span>
        <UserAvatar
          person={row}
          className="size-8 rounded-[10px] bg-navy-tint text-xs text-navy"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-navy" title={name}>
            {name}
          </p>
          <p className="truncate text-xs text-navy-secondary">{row.teamName}</p>
        </div>
        <span className="shrink-0 text-[15px] font-bold tabular-nums text-navy">{row.value}</span>
      </div>
    </li>
  );
}

function LeaderCardView({
  card,
  isLoading,
  isFetching,
  teamLabel,
}: {
  card: LeaderCard;
  isLoading: boolean;
  isFetching: boolean;
  teamLabel: string | null;
}): React.ReactElement {
  const [expanded, setExpanded] = useState(false);
  const theme = CARD_THEME[card.id];
  const ranks = competitionRanks(card.rows.map((row) => parseLeaderValue(row.value)));
  const preview = card.rows.slice(0, 5);
  const extra = card.rows.slice(5, 10);
  const showToggle = card.rows.length > 5;
  const qualifierBase = card.note ?? 'Top 10';
  const qualifier = teamLabel ? `${qualifierBase} · ${teamLabel}` : qualifierBase;
  const emptyTitle = teamLabel ? 'No stats for this team yet' : card.emptyText;

  return (
    <Card
      className={cn(
        'h-full gap-0 overflow-hidden py-0 transition-opacity',
        isFetching && !isLoading && 'opacity-60',
      )}
      style={{ boxShadow: `var(--shadow-card), ${theme.glow}` }}
    >
      <div
        className="flex items-center justify-between gap-2 px-5 py-4 text-white"
        style={{ backgroundImage: theme.gradient }}
      >
        <p className="text-base font-semibold">
          {theme.emoji} {card.title}
        </p>
        <p className="shrink-0 text-xs text-white/80">{qualifier}</p>
      </div>

      {isLoading ? (
        <ul className="space-y-1 px-4 py-3">
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="flex items-center gap-3 py-2">
              <span className="size-8 animate-pulse rounded-[10px] bg-muted" />
              <span className="h-3.5 flex-1 animate-pulse rounded bg-muted" />
            </li>
          ))}
        </ul>
      ) : card.rows.length === 0 ? (
        <EmptyState title={emptyTitle} size="compact" illustration="leaderboard" className="py-8" />
      ) : (
        <div className="flex flex-1 flex-col">
          <p className="px-4 pt-3 pb-1 text-right text-[11px] font-semibold tracking-wide text-navy-secondary uppercase">
            {card.unit}
          </p>
          <ol>
            {preview.map((row, index) => (
              <RankRow key={row.userId} row={row} rank={ranks[index] ?? index + 1} />
            ))}
          </ol>
          {extra.length > 0 ? (
            <div
              className={cn(
                'grid transition-[grid-template-rows] duration-200 ease-in-out',
                expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <ol>
                  {extra.map((row, index) => {
                    const absoluteIndex = index + 5;
                    return (
                      <RankRow
                        key={row.userId}
                        row={row}
                        rank={ranks[absoluteIndex] ?? absoluteIndex + 1}
                      />
                    );
                  })}
                </ol>
              </div>
            </div>
          ) : null}
          {showToggle ? (
            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              className="w-full px-4 py-3 text-left text-sm font-semibold text-orange-text outline-none hover:underline focus-visible:shadow-[var(--glow-focus)]"
            >
              {expanded ? 'Show less ▴' : 'Show all 10 ▾'}
            </button>
          ) : null}
        </div>
      )}
    </Card>
  );
}

export function StatsTab(): React.ReactElement {
  const { tournamentId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const teamId = params.get('team');
  const leaderboard = useTournamentLeaderboard(tournamentId, teamId);
  const stats = useTournamentStatsView(tournamentId, teamId);
  const cards = buildLeaderCards(leaderboard.data, stats.data);
  const fetching = leaderboard.isFetching || stats.isFetching;
  const error = leaderboard.error ?? stats.error;
  const teams = useMemo(() => {
    const list = leaderboard.data?.teams ?? stats.data?.teams ?? [];
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [leaderboard.data?.teams, stats.data?.teams]);
  const selectedTeam = teamId ? (teams.find((team) => team.id === teamId) ?? null) : null;
  const teamLabel = selectedTeam?.name ?? null;

  const setTeam = (value: string) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === ALL_TEAMS) next.delete('team');
        else next.set('team', value);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
        <p className="inline-flex items-center gap-2 rounded-[15px] bg-teal-tint px-3.5 py-2 text-[13px] text-teal-text">
          <span aria-hidden>ℹ️</span>
          Completed matches only — live matches count once they finish.
        </p>
        <div className="flex w-full items-center gap-3 md:w-auto">
          <Select value={teamId ?? ALL_TEAMS} onValueChange={setTeam}>
            <SelectTrigger className="h-11 w-full border-[#DCEBEE] md:w-[220px]" aria-label="Team">
              <SelectValue placeholder="All teams" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_TEAMS}>All teams</SelectItem>
              {teams.map((team) => (
                <SelectItem key={team.id} value={team.id}>
                  <span className="flex items-center gap-2">
                    <TeamLogo name={team.name} logoUrl={team.logoUrl} className="size-5 text-[10px]" />
                    <span className="truncate">{team.name}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            className="shrink-0"
            onClick={() => {
              void leaderboard.refetch();
              void stats.refetch();
            }}
            disabled={fetching}
          >
            <RefreshCw className={fetching ? 'animate-spin' : undefined} />
            Refresh
          </Button>
        </div>
      </div>
      {error ? (
        <QueryErrorCard
          title="Couldn't load tournament stats"
          error={error}
          onRetry={() => {
            void leaderboard.refetch();
            void stats.refetch();
          }}
        />
      ) : (
        <div className={LEADER_GRID}>
          {cards.map((card) => {
            const pending =
              card.id === 'sixes' || card.id === 'fours' ? stats.isPending : leaderboard.isPending;
            return (
              <LeaderCardView
                key={card.id}
                card={card}
                isLoading={pending}
                isFetching={fetching}
                teamLabel={teamLabel}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
