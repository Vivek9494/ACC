import {
  InningsType,
  extrasBreakdownParts,
  formatBatterStatus,
  formatBatterStrikeRateDisplay,
  formatBowlerEconomyDisplay,
  formatInningsTotalScore,
  originalFirstInningsRunsForChaseTotal,
  type DismissalNameResolver,
  type InningsScorecard,
  type MatchListItem,
  type ScorecardResponse,
} from '@acc/types';
import { ArrowLeft, ClipboardList, RefreshCw } from 'lucide-react';
import { Link, useParams } from 'react-router';

import { EmptyState } from '@/components/EmptyState';
import { QueryErrorCard } from '@/components/QueryErrorCard';
import { TeamLogo } from '@/components/TeamLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

import { ballChipStyle, buildBallByBallOverRows } from './scorecard-ball-chips';
import {
  formatMatchWhen,
  inningsTeams,
  scorecardInningsSlots,
  scorecardNameResolver,
  type ScorecardInningsSlot,
} from './tournament-detail';
import { useMatchScorecard, useTournamentMatches } from './tournament-detail-api';

const TABLE_SHELL = 'overflow-visible rounded-none border-0 shadow-none';
const NUM_HEAD = 'w-11 text-right';
const NUM_CELL = 'w-11 text-right tabular-nums';
const SR_HEAD = 'w-16 text-right';
const SR_CELL = 'w-16 text-right tabular-nums';
const MUTED_13 = 'text-[13px] leading-snug text-navy-secondary';
const SECTION_BAND =
  'px-4 py-2.5 text-[13px] font-semibold tracking-[0.5px] uppercase';
const GRID_PAIR =
  'flex flex-col gap-6 min-[1200px]:grid min-[1200px]:grid-cols-2 min-[1200px]:gap-6';

function chunkPairs<T>(items: readonly T[]): T[][] {
  const pairs: T[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    pairs.push(items.slice(i, i + 2));
  }
  return pairs;
}

function InningsHeaderBar({
  teamName,
  logoUrl,
  label,
  target,
  score,
  oversText,
}: {
  teamName: string;
  logoUrl: string | null;
  label: string;
  target?: number | null;
  score?: string | null;
  oversText?: string | null;
}): React.ReactElement {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-white"
      style={{ backgroundImage: 'var(--grad-secondary)' }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <TeamLogo name={teamName} logoUrl={logoUrl} className="size-9 bg-white text-sm" />
        <div className="min-w-0">
          <p className="font-bold break-words">{teamName}</p>
          <p className="text-xs opacity-80">
            {label}
            {target != null ? ` · Target ${target}` : ''}
          </p>
        </div>
      </div>
      {score ? (
        <p className="text-right">
          <span className="text-2xl font-bold tabular-nums">{score}</span>
          {oversText ? <span className="ml-2 text-sm opacity-80">({oversText} ov)</span> : null}
        </p>
      ) : null}
    </div>
  );
}

function BattingBowlingCard({
  card,
  innings,
  match,
  nameOf,
  className,
}: {
  card: ScorecardResponse;
  innings: InningsScorecard;
  match: MatchListItem | null;
  nameOf: DismissalNameResolver;
  className?: string;
}): React.ReactElement {
  const teams = inningsTeams(card, innings, match);
  const extrasParts = extrasBreakdownParts(innings.extras);
  const total = formatInningsTotalScore(
    innings.runs,
    innings.wickets,
    originalFirstInningsRunsForChaseTotal(card, innings),
  );
  const label = innings.inningsType === InningsType.SuperOver ? 'Super over' : `Innings ${innings.sequence}`;

  return (
    <Card className={cn('gap-0 overflow-hidden py-0', className)}>
      <InningsHeaderBar
        teamName={teams.batting}
        logoUrl={teams.battingLogoUrl}
        label={label}
        target={innings.target}
        score={total}
        oversText={innings.oversText}
      />

      <div className={cn(SECTION_BAND, 'bg-teal-tint text-teal-text')}>
        Batting · {teams.batting}
      </div>
      <div className="px-6 pt-2">
        <Table containerClassName={TABLE_SHELL} className="table-fixed">
          <TableHeader className="bg-transparent">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-auto pl-0 text-primary">Batter</TableHead>
              <TableHead className={cn(NUM_HEAD, 'text-primary')}>R</TableHead>
              <TableHead className={cn(NUM_HEAD, 'text-primary')}>B</TableHead>
              <TableHead className={cn(NUM_HEAD, 'text-primary')}>4s</TableHead>
              <TableHead className={cn(NUM_HEAD, 'text-primary')}>6s</TableHead>
              <TableHead className={cn(SR_HEAD, 'pr-0 text-primary')}>SR</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {innings.batters.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="py-6 text-center text-navy-secondary">
                  No batters recorded.
                </TableCell>
              </TableRow>
            ) : (
              innings.batters.map((batter) => {
                const status = formatBatterStatus(batter, nameOf);
                const notOut = !batter.isOut;
                return (
                  <TableRow key={batter.playerId}>
                    <TableCell className="align-top whitespace-normal pl-0">
                      <p
                        className={cn(
                          'font-semibold break-words',
                          notOut ? 'text-orange-text' : 'text-navy',
                        )}
                      >
                        {nameOf(batter.playerId)}
                      </p>
                      <p className={cn('mt-0.5', MUTED_13)}>{status}</p>
                    </TableCell>
                    <TableCell className={cn(NUM_CELL, 'font-semibold text-teal-text')}>
                      {batter.runs}
                    </TableCell>
                    <TableCell className={NUM_CELL}>{batter.balls}</TableCell>
                    <TableCell className={NUM_CELL}>{batter.fours}</TableCell>
                    <TableCell className={NUM_CELL}>{batter.sixes}</TableCell>
                    <TableCell className={cn(SR_CELL, 'pr-0')}>
                      {formatBatterStrikeRateDisplay(batter)}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
            <TableRow className="bg-navy-tint/40 hover:bg-navy-tint/40">
              <TableCell className={cn(MUTED_13, 'pl-0')}>
                Extras{extrasParts.length > 0 ? ` (${extrasParts.join(', ')})` : ''}
              </TableCell>
              <TableCell className={cn(NUM_CELL, 'font-semibold')}>{innings.extras.total}</TableCell>
              <TableCell colSpan={4} />
            </TableRow>
            <TableRow className="bg-navy-tint/40 hover:bg-navy-tint/40">
              <TableCell className="pl-0 font-bold">Total</TableCell>
              <TableCell colSpan={5} className="pr-0 text-right font-bold tabular-nums">
                {total}{' '}
                <span className="font-normal text-navy-secondary">({innings.oversText} ov)</span>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
        {/* shortcut: ScorecardResponse has no batting XI, so DNB names can't be listed yet */}
      </div>

      <div className={cn(SECTION_BAND, 'mt-4 bg-orange-tint text-orange-text')}>
        Bowling · {teams.bowling}
      </div>
      <div className="px-6 pt-2 pb-5">
        <Table containerClassName={TABLE_SHELL} className="table-fixed">
          <TableHeader className="bg-transparent">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-auto pl-0 text-primary">Bowler</TableHead>
              <TableHead className={cn(NUM_HEAD, 'text-primary')}>O</TableHead>
              <TableHead className={cn(NUM_HEAD, 'text-primary')}>M</TableHead>
              <TableHead className={cn(NUM_HEAD, 'text-primary')}>R</TableHead>
              <TableHead className={cn(NUM_HEAD, 'text-primary')}>W</TableHead>
              <TableHead className={cn(SR_HEAD, 'pr-0 text-primary')}>Econ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {innings.bowlers.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="py-6 text-center text-navy-secondary">
                  No bowlers recorded.
                </TableCell>
              </TableRow>
            ) : (
              innings.bowlers.map((bowler) => (
                <TableRow key={bowler.playerId}>
                  <TableCell className="pl-0 font-semibold whitespace-normal break-words">
                    {nameOf(bowler.playerId)}
                  </TableCell>
                  <TableCell className={NUM_CELL}>{bowler.oversText}</TableCell>
                  <TableCell className={NUM_CELL}>{bowler.maidens}</TableCell>
                  <TableCell className={NUM_CELL}>{bowler.runsConceded}</TableCell>
                  <TableCell className={cn(NUM_CELL, 'font-semibold text-teal-text')}>
                    {bowler.wickets}
                  </TableCell>
                  <TableCell className={cn(SR_CELL, 'pr-0')}>
                    {formatBowlerEconomyDisplay(bowler)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

function FallOfWicketsBody({
  innings,
  nameOf,
}: {
  innings: InningsScorecard;
  nameOf: DismissalNameResolver;
}): React.ReactElement {
  const fallOfWickets = [...innings.fallOfWickets].sort(
    (left, right) => left.wicketNumber - right.wicketNumber,
  );
  if (fallOfWickets.length === 0) {
    return <p className={MUTED_13}>No wickets</p>;
  }
  return (
    <Table containerClassName={TABLE_SHELL} className="table-fixed">
      <TableHeader className="bg-transparent">
        <TableRow className="hover:bg-transparent">
          <TableHead className={cn(NUM_HEAD, 'pl-0 text-primary')}>Wkt</TableHead>
          <TableHead className="w-auto text-primary">Batter</TableHead>
          <TableHead className={cn(NUM_HEAD, 'text-primary')}>Score</TableHead>
          <TableHead className={cn(SR_HEAD, 'pr-0 text-primary')}>Over</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {fallOfWickets.map((fow) => (
          <TableRow key={fow.wicketNumber}>
            <TableCell className={cn(NUM_CELL, 'pl-0 font-semibold text-teal-text')}>
              {fow.wicketNumber}
            </TableCell>
            <TableCell className="font-semibold whitespace-normal break-words text-navy">
              {nameOf(fow.playerId)}
            </TableCell>
            <TableCell className={NUM_CELL}>{fow.teamRuns}</TableCell>
            <TableCell className={cn(SR_CELL, 'pr-0')}>{fow.oversText}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const BBB_GRID =
  'grid grid-cols-[40px_130px_minmax(0,1fr)_48px_56px] items-start gap-x-3';

function BallByBallBody({
  innings,
  nameOf,
}: {
  innings: InningsScorecard;
  nameOf: DismissalNameResolver;
}): React.ReactElement {
  const overs = buildBallByBallOverRows(innings.timeline);
  if (overs.length === 0) {
    return (
      <p className={MUTED_13}>
        {innings.timeline.length === 0
          ? 'No ball-by-ball data for this innings.'
          : 'No overs recorded.'}
      </p>
    );
  }

  return (
    <div>
      <div
        className={cn(
          BBB_GRID,
          'border-b border-border px-0 py-3 text-xs font-bold tracking-wide text-primary uppercase',
        )}
      >
        <span>Over</span>
        <span>Bowler</span>
        <span>Balls</span>
        <span className="text-right">Runs</span>
        <span className="text-right">Score</span>
      </div>
      {overs.map((over) => {
        const bowlerName = over.bowlerId ? nameOf(over.bowlerId) : '—';
        return (
          <div key={over.overNumber} className={cn(BBB_GRID, 'border-b border-border py-3')}>
            <span className="font-semibold tabular-nums text-navy">{over.overNumber}</span>
            <span className="truncate text-sm font-medium text-navy" title={bowlerName}>
              {bowlerName}
            </span>
            <div className="flex min-w-0 flex-wrap gap-1">
              {over.entries.map((entry) => {
                const chip = ballChipStyle(entry.code, entry.isWicket);
                const batter = entry.strikerId ? nameOf(entry.strikerId) : null;
                const tip = batter ? `${batter} — ${entry.description}` : entry.description;
                return (
                  <span
                    key={entry.sequence}
                    title={tip}
                    className={cn(
                      'inline-flex h-6 min-w-6 items-center justify-center rounded-xl px-1.5 text-xs font-semibold leading-none',
                      chip.className,
                    )}
                  >
                    {chip.label}
                  </span>
                );
              })}
            </div>
            <span className="text-right font-semibold tabular-nums text-navy">{over.runs}</span>
            <span className="text-right tabular-nums text-navy-secondary">{over.endScore}</span>
          </div>
        );
      })}
    </div>
  );
}

function PendingInningsColumn({
  teamName,
  logoUrl,
  sequence,
  col,
}: {
  teamName: string;
  logoUrl: string | null;
  sequence: number;
  col: 1 | 2;
}): React.ReactElement {
  const colClass = col === 1 ? 'min-[1200px]:col-start-1' : 'min-[1200px]:col-start-2';
  return (
    <div className="flex flex-col gap-6 min-[1200px]:contents">
      <Card className={cn('gap-0 overflow-hidden py-0 min-[1200px]:row-start-1 min-[1200px]:self-stretch', colClass)}>
        <InningsHeaderBar teamName={teamName} logoUrl={logoUrl} label={`Innings ${sequence}`} />
        <EmptyState title="Yet to bat" size="compact" illustration="playersSmall" className="flex-1 py-12" />
      </Card>
      <CollapsibleCard
        title="Fall of Wickets"
        summary="0 wickets"
        className={cn('min-[1200px]:row-start-2 min-[1200px]:w-full min-[1200px]:self-start', colClass)}
      >
        <p className={MUTED_13}>No wickets</p>
      </CollapsibleCard>
      <CollapsibleCard
        title="Ball by Ball"
        summary="0 overs"
        className={cn('min-[1200px]:row-start-3 min-[1200px]:w-full min-[1200px]:self-start', colClass)}
      >
        <p className={MUTED_13}>No ball-by-ball data for this innings.</p>
      </CollapsibleCard>
    </div>
  );
}

function StartedInningsColumn({
  card,
  innings,
  match,
  nameOf,
  col,
}: {
  card: ScorecardResponse;
  innings: InningsScorecard;
  match: MatchListItem | null;
  nameOf: DismissalNameResolver;
  col: 1 | 2;
}): React.ReactElement {
  const colClass = col === 1 ? 'min-[1200px]:col-start-1' : 'min-[1200px]:col-start-2';
  const wicketCount = innings.fallOfWickets.length;
  const fowSummary = `${wicketCount} ${wicketCount === 1 ? 'wicket' : 'wickets'}`;
  const bbbSummary = `${innings.oversText} overs`;

  return (
    <div className="flex flex-col gap-6 min-[1200px]:contents">
      <BattingBowlingCard
        card={card}
        innings={innings}
        match={match}
        nameOf={nameOf}
        className={cn('min-[1200px]:row-start-1 min-[1200px]:self-stretch', colClass)}
      />
      <CollapsibleCard
        title="Fall of Wickets"
        summary={fowSummary}
        className={cn('min-[1200px]:row-start-2 min-[1200px]:w-full min-[1200px]:self-start', colClass)}
      >
        <FallOfWicketsBody innings={innings} nameOf={nameOf} />
      </CollapsibleCard>
      <CollapsibleCard
        title="Ball by Ball"
        summary={bbbSummary}
        className={cn('min-[1200px]:row-start-3 min-[1200px]:w-full min-[1200px]:self-start', colClass)}
      >
        <BallByBallBody innings={innings} nameOf={nameOf} />
      </CollapsibleCard>
    </div>
  );
}

function InningsPairGrid({
  pair,
  card,
  match,
  nameOf,
}: {
  pair: ScorecardInningsSlot[];
  card: ScorecardResponse;
  match: MatchListItem | null;
  nameOf: DismissalNameResolver;
}): React.ReactElement {
  return (
    <div className={GRID_PAIR}>
      {pair.map((slot, index) => {
        const col: 1 | 2 = index === 0 ? 1 : 2;
        if (slot.kind === 'pending') {
          return (
            <PendingInningsColumn
              key={`pending-${slot.sequence}`}
              teamName={slot.battingTeamName}
              logoUrl={slot.battingLogoUrl}
              sequence={slot.sequence}
              col={col}
            />
          );
        }
        return (
          <StartedInningsColumn
            key={slot.innings.inningsId ?? slot.innings.sequence}
            card={card}
            innings={slot.innings}
            match={match}
            nameOf={nameOf}
            col={col}
          />
        );
      })}
    </div>
  );
}

/** /tournaments/:tournamentId/matches/:matchId — full scorecard (batting, bowling, extras, totals). */
export function MatchScorecardPage(): React.ReactElement {
  const { tournamentId = '', matchId = '' } = useParams();
  const scorecard = useMatchScorecard(matchId);
  const matches = useTournamentMatches(tournamentId);
  const match = matches.data?.find((row) => row.id === matchId) ?? null;
  const card = scorecard.data;
  const nameOf = card ? scorecardNameResolver(card) : () => '';
  const slots = card ? scorecardInningsSlots(card, match) : [];
  const result = match?.resultSummary ?? card?.result.note ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to=".."
            relative="path"
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            All matches
          </Link>
          {match ? (
            <>
              <h2 className="text-lg font-bold text-navy">
                {match.teamA.name} <span className="font-medium text-muted-foreground">vs</span> {match.teamB.name}
              </h2>
              <p className="text-sm text-muted-foreground">
                {[match.matchCode, formatMatchWhen(match), match.groundLocation].filter(Boolean).join(' · ')}
              </p>
            </>
          ) : (
            <h2 className="text-lg font-bold text-navy">Scorecard</h2>
          )}
        </div>
        <Button variant="outline" onClick={() => void scorecard.refetch()} disabled={scorecard.isFetching}>
          <RefreshCw className={scorecard.isFetching ? 'animate-spin' : undefined} />
          Refresh
        </Button>
      </div>

      {result ? (
        <div className="rounded-[15px] border border-primary/30 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-accent-foreground">
          {result}
        </div>
      ) : null}

      {scorecard.isError ? (
        <QueryErrorCard
          title="Couldn't load the scorecard"
          error={scorecard.error}
          onRetry={() => void scorecard.refetch()}
        />
      ) : scorecard.isPending ? (
        <div className={GRID_PAIR}>
          {Array.from({ length: 2 }, (_, i) => (
            <div key={i} className="h-80 animate-pulse rounded-[15px] border border-border bg-card" />
          ))}
        </div>
      ) : slots.length === 0 ? (
        <Card className="py-0">
          <CardContent className="flex flex-col items-center gap-2 py-16 text-center text-muted-foreground">
            <ClipboardList className="size-8 text-primary" />
            Scoring hasn't started for this match yet.
          </CardContent>
        </Card>
      ) : card ? (
        <div className="flex flex-col gap-6">
          {chunkPairs(slots).map((pair, index) => (
            <InningsPairGrid
              key={index}
              pair={pair}
              card={card}
              match={match}
              nameOf={nameOf}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
