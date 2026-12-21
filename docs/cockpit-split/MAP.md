# Cockpit / Mobile coupling map (Plan A — Step 0)

Originally a read-only survey (Step 0). Updated through Step **2d** (2026-12-20). **Step 2 complete:** the cockpit is `apps/cockpit` (live on `asc-cockpit.netlify.app`, §10) and `apps/mobile` is the iOS/Android app only (§11).

- **1b** — dead dialogs removed; §2 / §6 / R7 / R10.
- **1c** — end-of-over aligned (ball saved first); cockpit no-ball + byes/LB; Electron always cockpit + `minWidth` 1024; Retry shares post-save prompts with first save. R1 / R2 resolved; R3 mitigated for Electron.
- **1c-2** — behaviour fixes from characterization: targeted undo + conflict re-ask; Retry rebuilds crease from fresh live state; next-batter conflict clears optimistic pick; undo first ball restores openers; one mobile prompt at a time; retired-hurt before ball 1 → incoming; catch no longer uses crossed/promoteSurvivor; mobile innings-end banner (`All out — runs/wkt (ov)` / Target reached / Innings complete). API undo: `deliveryId` must be last (else 409) / belong to innings (else 404); legacy omit-`deliveryId` still undoes last ball with version check + warn (`x-app-version` / `x-app-platform` via `@acc/api-client`). Mobile/cockpit app version **1.1.0** (`app.json` + ios `buildNumber` / android `versionCode`). **Remove the legacy no-`deliveryId` undo path once the legacy-undo warning count reaches 0 (all clients ≥ 1.1.0).**
- **1d** — data layer moved to `@acc/api-client` (`createApiClient` + fetch/session/live-socket/scoring helpers). Mobile boots via `configure-api-client.ts`. web-admin still uses its own fetch layer (identity headers only).
- **1e** — scoring brain extracted to `@acc/scoring` (`useLiveScoring` + pure prompts/writes/reducer, 36 unit tests). `score.tsx` 2,354 → **421 lines**: mode switch + adapters + shared dialog mounts. UI split into `MobileScoringScreen` / `CockpitScoringScreen`. No behaviour change: the 163 characterization tests pass with their files unchanged. Wicket flow constants (`WicketFlowType`, …) now live in `@acc/types`. **Step 1 complete.**
- **1f** — tidy-up, no behaviour change (the 163 characterization tests are unchanged). The five participants writes go through one `savePick` (R11). The dead batter suppress key is gone. Electron is checked once, in `lib/cockpit-environment.ts`. Sheet refs, open flags, the More hand-off and the end-innings auto-prompt moved to `useScoringSheets` (mobile). The package has no `SheetHandle` left. 18 `renderHook` tests for `useLiveScoring` in `test/scoring/use-live-scoring.test.tsx`. `WicketDismissalSheet` lint fixed.

- **2.0** — Step 2 map, no code change: everything the cockpit still reaches in `apps/mobile`, deployment today, a recommendation per item, and a refined Step 2 estimate. See **§8**.
- **2a-1** — no behaviour change.
  - **`@acc/ui`** (`packages/ui`, RN source package, react-native-web safe, no `apps/mobile` imports): `Text`, `Button`, `TextInput`, `fieldStyles`, `TeamAvatar`, `EmptyState`, `AppBottomSheet`, plus what they pull in (`AccentGradientFill`, `FormErrorText`, the keyboard-aware scroll context, the tab-bar height hook). Fonts / colours / radius / typography come from `@acc/theme` (typography tokens moved there). Mobile imports the package; old copies deleted. `EmptyState` illustrations stay in mobile (`components/ui/empty-state-illustrations.ts`).
  - **`@acc/scoring-ui`** (`packages/scoring-ui`): the wicket dialog is `useWicketDismissal` (state, validation, pickers, confirm) + `WicketDismissalContent` (steps, buttons, lists) + two shells: `WicketDismissalSheet` (gorhom, mobile) and `WicketDismissalModal` (centred, cockpit: 4-column grid, animated height). The `presentation` prop is gone; `score.tsx` picks the shell by mode. The modal only animates to a height measured for the current step (content version tag), from the current height.
  - App-only pieces are injected as **slots** (`PlayerRow`, `AddFielderDialog`, `AddBatterDialog`): they depend on media URLs, the ASC broadcast bridge and mobile cards. Mobile binds them in `components/scoring/WicketDismissalSheet.tsx`.
  - Packages ship source: peer deps on RN / reanimated / gorhom / expo modules (one runtime instance), mobile Tailwind `content` includes `packages/ui/src` + `packages/scoring-ui/src` (R15), Jest maps both packages to source.
  - Tests: 16 presentation-independent content tests (`test/scoring/wicket-dismissal-content.test.tsx`); characterization expectations unchanged (mock paths only; cockpit mode uses the same wicket probe).
- **2a-2** — the other shared dialogs moved to `@acc/scoring-ui`, each as a controller hook + `XContent` + `XSheet` (mobile, same look) + `XModal` (cockpit).
  - Dialogs: More Options, Bonus Runs, Penalty Runs (all on `ExtrasDialog`: `useExtrasDialog` / `ExtrasContent` / `ExtrasSheet` / `ExtrasModal`), Short Run, End Innings, Change Target, Change Target blocked, Change Overs, Scoring unavailable, Scorer revoked, Catch drop (slots `PlayerRow`, `AddFielderDialog`), Confirm (`ConfirmContent` / `ConfirmSheet` / `ConfirmModal`; `confirmVariant: 'destructive'` for deletes). Mobile-only Wide / No Ball / Byes / Leg Byes stay in mobile on the shared `ExtrasSheet`.
  - Mobile modules keep their old export names for the sheets and add `Cockpit<Name>` exports for the modals; `score.tsx` picks by mode. `ConfirmSheetProvider` renders `ConfirmModal` in the cockpit environment (Electron or desktop-width web).
  - Cockpit modal chrome (`dialog/modal.tsx`): `ModalShell` (centred, max-width 560, radius 15, navy scrim, Esc / backdrop close, react-native-web focus trap, Enter = primary action unless a button / link / textarea has focus — `enterSubmits`). Option grids use the compact 36px buttons (`COMPACT_OPTION_STYLE`, semibold 14 via `TYPE.secondary`). Short Run's compact buttons show `"1 short · credit 2"` on one line.
  - **One modal for all scoring dialogs:** `ScoringModalHost` (in `score.tsx`) shows the newest open `HostedModal`. In the cockpit `useScoringSheets(scoring, 0)` presents More's follow-up in the same update, so More swaps its content instead of stacking a second modal; mobile keeps the 50 ms sheet → sheet hand-off.
  - End Innings keeps its own layout (title, warning subtitle, one destructive button) rather than Confirm's Cancel + Confirm footer, so the mobile sheet is unchanged.
  - `Dialog` and `openAfterMenuClose` moved to `@acc/ui`.
  - Tests: 18 content tests (`test/scoring/scoring-dialogs-content.test.tsx`: each dialog, host content swap, `enterSubmits`). Characterization tests unchanged; the harness maps each `Cockpit<Name>` export to the same probe (`cockpitProbeModule`).
- **2a-3** — every cockpit dialog on the one modal host, R4, small fixes, test helpers.
  - **Host rules** (`dialog/modal.tsx`): initial focus is the first meaningful control (input, selected option, first option, else the primary/first button) and never the card or backdrop. It waits while the card has `aria-busy`, and `focusKey` re-focuses on step changes (wicket steps, Short Run step 2). Enter with no selection does nothing; on an option it selects, and a second Enter confirms. Esc is handled at the window in the capture phase, so it closes on the first press even from a text input. Opening a dialog closes the previous one (no stacking), and closing is instant with the content cleared.
  - On the host: wicket, End Over confirm, Next Bowler, Select Batsman, cockpit settings, OBS settings. The toss dialog and the app-level `ConfirmModal` render outside the host but use the same `ModalShell` rules.
  - **R4 closed:** one bowler flow. At an over boundary it's End Over confirm → Next Bowler (previous bowler disabled). Off a boundary or before ball 1 it goes straight to Next Bowler (current bowler disabled). The striker, non-striker and bowler fields (`CreaseField`) open the hosted pickers. The inline popovers are deleted, and no cockpit path pushes `/select-bowler` or `/select-batsman`. API: `resolveLiveParticipants` honours a mid-over bowler selection.
  - Small fixes: the Bat/Byes/LB toggle resets to Bat after every ball and undo; the extras line shows `bonus N` apart from `p N`; the hit-wicket summary names the batter; ball chips use one lowercase format (`nb+4`, `nb+1lb`, `nb+2b`, `wd+2`, `pen+5`, `bonus+2`).
  - D4: the scorecard components were already in `@acc/scoring-ui/scorecard` (2a-1/2a-2). The cockpit keeps its own panel.
  - Test helpers: the fake scoring server, the `@acc/api-client` mock and the live-socket mock moved to `packages/scoring/testing/` (import `@acc/scoring/testing/*`, outside `src`, never in `dist`). The harness, probes and expo-router/layout/storage mocks stay in `apps/mobile/test` because they render the mobile route.
  - Tests: real-focus web tests (`cockpit-dialogs-focus.web.test.tsx`, `modal-shell-keyboard.web.test.tsx`) cover initial focus per dialog, Next Bowler Enter with/without selection, Esc from the Change Overs input, no stacking from More, and the toggle reset. Browser pass on PRACTICE-1: every over end including over 1, keyboard Next Bowler, Change Overs Esc, More without stacking, and nb+byes then a normal ball all pass. The keypad is fully visible at 1366×768, 1440×900 and 1920×1080.
  - **2a leftovers:**
    - Mid-over replacement bowler: Next Bowler disables only the current bowler, so the bowler of the previous over can finish the over (Law 17.8 forbids it).
    - The byes no-ball row has no `5B nb`.
    - The LBW summary doesn't name the batter.
    - `ConfirmModal` (app provider) is outside the host and could stack over a hosted dialog.
    - `CockpitHeaderMenus` is a menu, not on the host.
    - `CancelledMatchBanner` / `MatchResultBanner` are still mobile.
    - `useScoringSheets` is still in mobile.
- **2b** — new `apps/cockpit` (Expo web, v1.1.0) next to the unchanged mobile cockpit; not in production yet. See **§9**.
  - Routes: `/login`, `/forgot-password` → `/enter-otp` → `/reset-password`, `/change-password` (forced), `/broadcast-home` (Electron only, D3), `/matches` (browser home: live + upcoming matches the scorer can score), `/matches/[matchId]/score`, `+not-found`. Same paths as before for everything Electron and OBS load.
  - Score route renders `CockpitScoringScreen` only, on `useLiveScoring` + the one modal host; cockpit wicket slots (`cockpit-slots.tsx`). Route pickers unused (`consumeRoutePick` → null). On completion the page stays (no scorecard route).
  - Auth: `@acc/api-client` session, `platform` header `web` / `electron`; "Remember me" and forgot password as on the old site (§9.2).
  - Tests: cockpit keyboard/focus suites moved from mobile; cockpit-mode characterization suite on the new route (`apps/cockpit/test/scoring`, edits listed in §9.4). Mobile's own dual-mode suites stay until the mobile cockpit code is removed.
  - Shared: `@acc/theme/tailwind-preset` (both apps); both Metro configs resolve `nativewind` / `react-native-css-interop` from the app (the packages' own peer variant left `@acc/ui` unstyled on iOS).
- **2c** — `asc-cockpit.netlify.app` switched to `apps/cockpit`. See **§10**.
- **2d** — cockpit, Electron and mobile-web code removed from `apps/mobile`. See **§11**.

§0 is the current layout. §1 describes the **pre-1e** `score.tsx` monolith (line numbers approximate after 1c-2) and is kept as the coupling record; §0.4 maps each tag to its new home.

---

## 0. Step 1f layout (current)

### 0.1 Files

| File | Lines | Role |
|---|---|---|
| `apps/mobile/app/matches/[matchId]/score.tsx` | 429 | Route. **Only place that decides `useCockpit`** (`isCockpitEnvironment`). Builds route adapters, calls `useCockpitScoring` + `useLiveScoring` + `useScoringSheets`, renders loading / blocked / scorecard-only, header, Mobile-or-Cockpit body, every shared sheet/dialog, cockpit dialogs |
| `apps/mobile/src/components/scoring/useScoringSheets.ts` | 194 | Screen-side sheets: 14 refs (`SheetHandle` / `WicketSheetHandle`), open flags, `closeMoreFlows`, `handleMoreSelect` (50 ms gorhom hand-off), end-innings auto-prompt + Cancel memory, the two wicket-sheet adapters |
| `apps/mobile/src/lib/cockpit-environment.ts` | 37 | `isCockpitEnvironment(isDesktop)`, `getCockpitCapabilities()` — the one Electron check |
| `apps/mobile/src/components/scoring/MobileScoringScreen.tsx` | 260 | Mobile body (no-innings setup, header card, crease cards, prompt banner, scorecard tab, save bar + keypad) + `ScoringViewToggle` |
| `apps/mobile/src/components/scoring/CockpitScoringScreen.tsx` | 375 | `useCockpitScoring` (End Over / Next Bowler / Select Batsman / settings state + cockpit adapters + OBS subscription + clip scheduling), `CockpitHeaderTrailing`, `CockpitScoringScreen` (→ `ScoringCockpit`), `CockpitScoringDialogs` |
| `packages/scoring/src/use-live-scoring.ts` | 1,247 | `useLiveScoring` — shared scoring state, effects and handlers (no sheets) |
| `packages/scoring/src/prompts.ts` | 174 | `needIncomingBatter`, `needOpeningBatters`, `needsBowlerSelection`, `isInningsAllOut`, `isInningsTransitionPending`, `completedResultLine`, `scoringPrompt` (priority order), `lastTimelineDeliveryId` |
| `packages/scoring/src/writes.ts` | 100 | `participantsBodyFromPick`, `deliverySaveMeta`, `withLiveCrease`, `undoConflictRetry`, `scoringWriteFailureMessage` |
| `packages/scoring/src/scoring-reducer.ts` | 193 | Former `useState` fields as one reducer (useState-style bail-out); `creaseOnLoad` |
| `packages/scoring/src/picker-navigation.ts` | 39 | Route-picker guards (moved from `lib/scoring-picker-navigation.ts`) |
| `packages/scoring/src/types.ts` | 30 | `ScoringSaveStatus`, `DeliveryBody`, `PromptOpts`, `WicketDismissalResult`, `WicketConfirmOutcome` (`MoreOptionsAction` now lives in `MoreOptionsModal`) |

`@acc/scoring` depends on `@acc/api-client`, `@acc/types` and peer `react`. It has no imports from react-native, Expo, Platform or Electron. It builds to `dist` (Metro + tsc). Jest maps it to `src`. Mobile `predev` / `eas-build-post-install` and root `dev:mobile` build it.

### 0.2 `useLiveScoring(matchId, session, adapters)`

**`session`** (route/auth wiring):

| Field | Mobile value |
|---|---|
| `userId`, `authenticated` | `useAuth()` |
| `useFocusEffect` | expo-router's (injected so the effect order matches the original) |
| `consumeRoutePick` / `restoreRoutePick` | `scoring-pick-session` |

**`adapters`** (the hook never checks the platform):

| Adapter | Route (mobile) | Cockpit override |
|---|---|---|
| `requestBatterPick(req)` | `beginRoutePicker('batsman')` + push `/select-batsman` | open `SelectBatsmanDialog` |
| `requestBowlerPick(req)` | `beginRoutePicker('bowler')` + push `/select-bowler` | — (inherits route: R4) |
| `requestNextOverBowler?(live)` | — | open Next Bowler dialog |
| `onOverBoundaryAfterSave?(finishedBowlerId)` | — | open End Over confirm. When set, the hook holds the bowler auto-prompt |
| `presentIncomingBatter()` | `useScoringSheets`: mark wicket sheet open + `presentIncoming()` | |
| `isWicketSheetOpen()` | `useScoringSheets` (sync ref) — batter pickers stay shut while it is open | |
| `dismissBatterPick?()` | close `SelectBatsmanDialog` (both modes, as before) | |
| `onMatchCompleted()` | `router.replace('/scorecard')` unless Electron | |
| `scheduleClipAfterDelivery?` | — | OBS boundary clip (only when `capabilities.clips`) |
| `onSaved?()` | light haptic | |

Handlers are plain per-render functions, as they were in `score.tsx`. An async action keeps the state and adapters of the render that started it, so the stale-closure behaviour is unchanged.

**Returns** (one flat object, `LiveScoring`):

- **State:** `matchId`, `match`, `card`, `inn`, `loading`, `working`, `sessionBlocked`, `error`, `displayError`, `saveStatus`, `strikerId` / `nonStrikerId` / `bowlerId`, `battingSlots`, scorer-revoked + scoring-blocked dialog state, `wicketPickerEpoch`.
- **Derived:** `nameOf`, `battingSquad`, `bowlingSquad`, `penaltyTeamOptions`, `totalOvers`, `canCompleteScoringSetup`, `canChangeTarget`, `needsIncomingBatter`, `needsOpeningBatters`, `needsBowlerForNewOver`, `openersReady`, `inningsTransitionPending`, `completedResultLine`, `scoringPrompt`, `rainPaused`, `keypadNotReady` (screen ORs in cockpit `endOverStep`), `keypadBusy`, `pendingBallLabel`, `pendingFailed`.
- **Actions:**
  - *Lifecycle:* `load`, `syncFromCard`, `getCard`, `completeScoringSetup`, `startOver`, `setYoutubeUrl`.
  - *Dialogs:* `showScoringBlocked` / `dismissScoringBlocked`, `dismissScorerRevoked` (route navigates home).
  - *Pickers:* `openIncomingBatterFromWicketSheet`, `openBatsmanPicker(FromBatIcon)`, `openBowlerPicker`, `beginRoutePicker`, `suppressBowlerPrompt`, `selectBatterInline`, `applyBatsmanPick`, `selectBowlerInline`, `setNextOverBowler` (cockpit dialogs pass `PickDialogUi { setConfirming, close }`). Every participants write — these plus the route-pick focus effect and `confirmIncomingFromWicketSheet` — goes through the internal `savePick`.
  - *Writes:* `recordRuns` / `Wide` / `NoBall` / `Bye` / `LegBye` / `CatchDrop` / `Bonus` / `Penalty` / `ShortRun`, `recordWicket`, `confirmIncomingFromWicketSheet`, `undo`, `retryFailedWrite`, `discardFailedWrite`, `setShotPlacement`.
  - *Admin:* `confirmEndInnings(closeDialog?)`, `changeTarget(target, closeDialog?)`, `changeOvers(overs, closeDialog?)` — `closeDialog` runs after the guards, where the hook used to close the sheets itself.

**`useScoringSheets(scoring)`** (mobile, called right after `useLiveScoring` so its effects run after the hook's): `refs`, `open`, `anyOpen`, `setSheetOpen`, `closeMoreFlows`, `setWicketOpen`, `openWicketSheet`, `handleMoreSelect`, `cancelEndInnings`, `closeEndInnings`, `adapters` (`presentIncomingBatter`, `isWicketSheetOpen`). Passed to both screen bodies as `sheets`.

### 0.3 Cockpit capabilities

`lib/cockpit-environment.ts`: `isCockpitEnvironment(isDesktop)` = web **and** (Electron **or** ≥1024px). `getCockpitCapabilities()` → `{ obs, overlays, clips, nativeWindow }`. Both read Electron through one `hasAscObsBridge()` helper. `nativeWindow` = `window.ascBroadcast` when the bridge is present. `obs` = its OBS bridge. `overlays` = bridge present (header menus). `clips` = `canCaptureBoundaryClips()`. `score.tsx` uses `nativeWindow` for `goToRoleHome` / `onMatchCompleted` / the `(inn || nativeWindow)` cockpit mount.

### 0.4 Where each §1 tag went

| Pre-1e tag | Now |
|---|---|
| SHARED | `useLiveScoring` (+ pure `prompts` / `writes` / reducer) |
| MOBILE | `MobileScoringScreen`; route adapters + `scoringViewTab` in `score.tsx`; route guards in the hook (`beginRoutePicker`, focus effect) |
| COCKPIT | `CockpitScoringScreen` / `useCockpitScoring` (state still created in `score.tsx`'s render so it survives a resize) |
| ELECTRON | `lib/cockpit-environment.ts` (`isCockpitEnvironment` + `getCockpitCapabilities`) |
| SPLIT | gone — every former `useCockpit` branch is an adapter |

### 0.5 Leftovers

Done in 1f:

- ~~**R11:** five `setInningsParticipants` write paths~~ → one internal `savePick` (options keep each caller's conflict/retry behaviour). Public wrappers stay.
- ~~Write-only batter suppress key + `suppressIncomingBatterPrompt`~~ → deleted (the bowler suppress and `pendingBatsmanPickerRef` stay).
- ~~`useCockpit` and `cockpitCapabilities()` each call `hasAscObsBridge()`~~ → one check in `lib/cockpit-environment.ts`.
- ~~Hook owns sheet refs / open flags~~ → `useScoringSheets` (mobile). The hook reaches sheets through the two adapters and `closeDialog` arguments.
- ~~`WicketDismissalSheet.tsx` lint (`_battingSquad`, 11px font)~~ → fixed (`TYPE.caption`, 12px).

Remaining:

- ~~**R4:** cockpit `openBowlerPicker` off an over boundary still pushes the mobile `/select-bowler` route~~ → closed in 2a-3 (Next Bowler dialog).
- ~~**R6:** the shared sheets/dialogs (§2) are still mobile gorhom components~~ → resolved in 2a-2/2a-3 (`@acc/scoring-ui`, one modal host).
- Other `hasAscObsBridge()` callers outside the scoring route (login, `_layout`, `Select`, `ScoringCockpit`'s OBS panel, `configure-api-client`, broadcast-home) are unchanged.
- `incomingBatterAutoPromptKey` in `@acc/api-client` is now unused by the app (still exported).
- OBS settings subscription now registers before the load effect (`useCockpitScoring` runs first). The two are independent.
- web-admin not migrated to `@acc/api-client` / `@acc/scoring` (Step 2).

**Scope:** `apps/mobile` serves two front ends from one codebase:

- **Mobile:** the iOS/Android app, plus narrow browser web (below 1024px).
- **Cockpit:** Expo web when `hasAscObsBridge()` (Electron) **or** viewport ≥1024px; embedded in ASC Broadcast and hosted on `asc-cockpit.netlify.app`.

Both converge on one route: `apps/mobile/app/matches/[matchId]/score.tsx` (was **~2,517 lines** at Step 0; **421** after 1e, see §0).

**Tags used below:**

| Tag | Meaning |
|---|---|
| SHARED | Used by both modes |
| MOBILE | Only reachable in mobile mode |
| COCKPIT | Only reachable in cockpit mode (`useCockpit === true`) |
| ELECTRON | Keyed on `hasAscObsBridge()` (Electron preload present), **not** on `useCockpit` |
| SPLIT | One function with a `useCockpit` branch inside |

---

## 1. `score.tsx` breakdown (pre-1e monolith)

### 1.1 The mode switch

```344:345:apps/mobile/app/matches/[matchId]/score.tsx
  const { isDesktop } = useDesktopLayout();
  // Electron always uses cockpit (R3); browser/mobile still use the 1024px breakpoint.
  const useCockpit = Platform.OS === 'web' && (hasAscObsBridge() || isDesktop);
```

- **Browser / Expo web:** `isDesktop` is `width >= 1024` (`src/lib/desktop-layout.ts`), live from the DOM. Resizing below 1024 switches to mobile UI.
- **Electron (ASC Broadcast):** `hasAscObsBridge()` forces cockpit regardless of width. `apps/broadcast-desktop/src/main.js` sets `BrowserWindow.minWidth: 1024` so the window cannot shrink under the breakpoint. Layout switches therefore do not discard in-progress cockpit dialog state inside Electron.

### 1.2 Every `useCockpit` branch

| Lines | Where | Cockpit does | Mobile does |
|---|---|---|---|
| 344–345 | definition | bridge **or** desktop width | — |
| 654–666 | `openBatsmanPicker` | sets `batsmanDialog` state (modal) | `router.push('/matches/[matchId]/select-batsman')` |
| 705–710 | `promptBowlerIfNeeded` | `openDesktopNextBowlerDialog` | `openBowlerPicker` (route) |
| 753–756 | `openBowlerPicker` | at an over boundary: desktop dialog; **otherwise falls through to the mobile route** | route `/select-bowler` |
| 1440–1457 / 1504–1545 | `afterSuccessfulDeliverySave` / `record` | after 6th legal ball is **saved**, opens End Over confirm (bowler write separate) | ball saved; `syncFromCard` auto-prompts bowler route |
| 1484–1496 | `retryFailedWrite` | same `deliverySaveMeta` + `afterSuccessfulDeliverySave` as `record` | same |
| 1844–1858 | `cockpitHeaderTrailing` | header menus / settings / logout | — (uses `scoringViewToggle`) |
| 1878–1952 | render | `<ScoringCockpit …/>` | 1953–2201: mobile scoring UI |
| 2401–2453 | render | `EndOverConfirmDialog`, `ConfirmNextBowlerDialog`, `SelectBatsmanDialog` | — |

### 1.3 Electron-keyed branches (separate switch, not `useCockpit`)

| Lines | What |
|---|---|
| 345 | `useCockpit` includes `hasAscObsBridge()` (forces cockpit) |
| 416 | `obsBridge = hasAscObsBridge() ? window.ascBroadcast?.obs : undefined` |
| 533–542 | `goToRoleHome`: Electron → `returnToBroadcastHome()`, else `homeRouteForUser` |
| 568–571 | subscribes to the OBS "open settings" menu event |
| 1287–1291 | `confirmEndInnings`: on match completion, Electron stays on the page; browser → `/scorecard` |
| 1878 | cockpit render also requires `(inn \|\| hasAscObsBridge())` |
| 1847, 1856 | `CockpitHeaderMenus` / `CockpitLogoutHeaderButton` only when the bridge is present |
| ~2315+ | `ObsConnectionSettingsModal` |

### 1.4 Module-level helpers (lines 162–336)

Pure SHARED helpers moved to `@acc/api-client` (`scoring-helpers.ts`) in Step **1d**. `score.tsx` imports them; UI-only `ScoringViewTab` / `SCORING_VIEW_TAB_OPTIONS` stay local.

| Lines | Item | Tag | Notes |
|---|---|---|---|
| — | `ScoringViewTab`, `SCORING_VIEW_TAB_OPTIONS` | MOBILE | Live/Scorecard toggle (stays in `score.tsx`) |
| — | `PendingScoringWrite` | SHARED | in `@acc/api-client` |
| — | `incomingBatterAutoPromptKey` | SHARED | in `@acc/api-client` |
| — | `deliveryCountsAsLegalBall` | SHARED | in `@acc/api-client` |
| — | `buildNoBallDelivery` | SHARED | in `@acc/api-client` |
| — | `buildRunOutDelivery` | SHARED | in `@acc/api-client` |
| — | `scoringWriteErrorMessage`, `isScoringNotAllowed*`, `isMatchScoringAllowed`, `SCORING_NOT_ALLOWED_MESSAGE` | SHARED | in `@acc/api-client` |
| — | `syncBattingSlots` | SHARED write / MOBILE read | in `@acc/api-client` |
| — | `applyBattingSlotPick` | SHARED write / MOBILE read | in `@acc/api-client` |

### 1.5 Component state and refs (lines 338–447)

| Lines | State / ref | Tag |
|---|---|---|
| 338–342 | `matchId`, `router`, `insets`, `useAuth` | SHARED (`insets` is MOBILE) |
| 344–345 | `isDesktop`, `useCockpit` | SHARED (mode switch) |
| 346–349, 355–357 | `match`, `card`, `loading`, `working`, `sessionBlocked`, `error`, `saveStatus` | SHARED |
| 350–353 | scorer-revoked open/reason | SHARED |
| 354 | `scoringViewTab` | MOBILE |
| 359–365 | `strikerId`, `nonStrikerId`, `bowlerId` | SHARED |
| 361–364 | `battingSlots` | SHARED write / MOBILE read |
| 367–386 | wicket sheet ref/open/epoch + `openWicketSheet` / `closeWicketSheetState` | SHARED |
| 387–412 | 12 sheet refs + `show*` flags | refs SHARED; `show*` read by cockpit `dialogOpen` → keyboard shortcuts |
| 413–414 | `showCockpitSettings`, `showObsSettings` | COCKPIT / ELECTRON |
| 416–417 | scoring-blocked dialog | SHARED |
| 421–425 | `endOverStep`, `endOverFinishedBowlerId`, `endOverConfirming` | COCKPIT (no held-ball pending payload) |
| 428–434 | `batsmanDialog`, `batsmanDialogConfirming` | COCKPIT |
| 435 | `endInningsPromptDismissedRef` | SHARED |
| 436–437 | `pendingBatsmanPickerRef`, `pendingBowlerRef` | MOBILE (route-navigation guards) |
| 439 | `incomingBatterSaveInFlightRef` | SHARED |
| 441, 443 | `batsmanAutoPromptSuppressedKeyRef`, `bowlerAutoPromptSuppressedForBallsRef` | SHARED |
| 444 | `skipNextFocusLoadRef` | MOBILE |
| 445–447 | `cardRef`, `pendingWriteRef` | SHARED |

### 1.6 Effects

| Lines | Effect | Tag |
|---|---|---|
| 512–519 | load once auth is `authenticated` | SHARED |
| 568–571 | OBS settings subscription | ELECTRON |
| 573 | `useMatchScorerRevokeListener` (socket) | SHARED |
| ~914–1010 | `useFocusEffect`: consume picker result, dismiss guards, reload on focus | MOSTLY MOBILE |
| ~1134–1139 | auto bowler prompt at an over boundary | SHARED trigger, SPLIT dispatch |
| 1217–1221 | reset end-innings dismissal | SHARED |
| 1223–1232 | auto-present `EndInningsConfirmDialog` | SHARED (also after Retry of an innings-ending ball) |

### 1.7 Handlers

| Lines | Handler | Tag | Notes |
|---|---|---|---|
| 449–472 | `dismissScoringBlocked`, `showScoringBlocked`, `reportWriteError` | SHARED | |
| 474–510 | `load` | SHARED | |
| 521–530 | `handleScorerRevoked`, `dismissScorerRevoked` | SHARED | |
| 533–542 | `goToRoleHome` | SHARED + ELECTRON | |
| 544–566 | `handleStartOver` | COCKPIT | |
| 577–604 | `canCompleteScoringSetup`, `completeScoringSetup` | MOBILE | |
| 605–622 | `needIncomingBatter`, `isInningsAllOut` | SHARED | |
| 622–683 | `openBatsmanPicker` | SPLIT | |
| 683–691 | `openBatsmanPickerFromBatIcon` | MOBILE | |
| 692–702 | `needsBowlerSelection` | SHARED | |
| 702–712 | `promptBowlerIfNeeded` | SPLIT | |
| 713–745 | `openDesktopNextBowlerDialog`, `clearEndOverFlow`, `openEndOverConfirmAfterSavedBall` | COCKPIT | End Over after ball already saved |
| 747–770 | `openBowlerPicker` | SPLIT | cockpit can fall through to mobile route (R4) |
| 772–793 | `syncFromCard` | SHARED | central state sync + auto-prompts |
| 795–809 | `participantsBodyFromPick` | SHARED | |
| 811–876 | `selectBatterInline`, `applyBatsmanPick` | COCKPIT | duplicated vs focus-effect path |
| 878–912 | `selectBowlerInline` | COCKPIT | |
| 1143–1161 | `applyAdminMutation` | SHARED | |
| 1163–1207 | `closeMoreFlows`, `handleMoreSelect` | SHARED | 50 ms gorhom hand-off |
| 1209–1212 | `inningsTransitionPending` | SHARED | |
| 1234–1259 | `completedResultLine` | SHARED | |
| 1270–1325 | `confirmEndInnings`, `cancelEndInningsConfirm` | SHARED + ELECTRON | |
| 1327–1347 | `applyMutation` | SHARED | |
| 1349–1352 | `markSaved` | SHARED | |
| 1354–1384 | `scheduleClipAfterDelivery` | SHARED call site, effectively ELECTRON | |
| ~1450–1520 | `applyScoringWrite` | SHARED | write + 409 recovery; undo 409 retargets `deliveryId` and asks again |
| ~1520–1570 | `afterSuccessfulDeliverySave`, `deliverySaveMeta` | SHARED (+ COCKPIT End Over branch) | **shared by `record` and Retry** |
| ~1570–1600 | `retryFailedWrite`, `discardFailedWrite` | SHARED | delivery Retry rebuilds crease from refreshed live; undo Retry never blind-undos |
| ~1600–1640 | `record` | SHARED + COCKPIT End Over via after-save | 6th ball saved immediately in both modes |
| ~1640–1670 | `commitEndOverWithBowler` | COCKPIT | **bowler only** (participants); ball already on the card |
| ~1670–1750 | `recordWicket` | SHARED | no catch `promoteSurvivor` / crossed branch |
| ~1750–1800 | `confirmIncomingFromWicketSheet` | SHARED | on conflict: empty crease + incoming prompt (no optimistic batter) |

### 1.8 Render

| Lines | Block | Tag |
|---|---|---|
| 1713–1736 | loading / session blocked | SHARED |
| 1738–1768 | scorecard-only match | SHARED |
| ~1883–1910 | `scoringPrompt` (one at a time) | SHARED | opening (pre-play only) → incoming → innings-end banner → next bowler |
| ~1770–1842 | card lookups, keypad flags, `cockpitPrompt`, `dialogOpen` | SHARED / COCKPIT prompt |
| 1844–1858 | `cockpitHeaderTrailing` | COCKPIT + ELECTRON |
| 1860–1868 | `scoringViewToggle` | MOBILE |
| 1870–1877 | `SafeAreaView` + `ScreenHeader` | SHARED |
| 1878–1952 | `ScoringCockpit` | COCKPIT |
| 1953–2201 | mobile scoring UI | MOBILE |
| 2204–2399 | shared dialogs (always mounted; see §2) | SHARED mount |
| 2401–2453 | end-over + select-batsman dialogs | COCKPIT |

**Rough proportions (for Step 1e):**

| Portion | Approx. lines |
|---|---|
| Helpers + shared logic (scoring brain) | ~1,200 |
| Mobile-only render + plumbing | ~320 |
| Cockpit-only logic + render | ~280 |
| Dialog mounts | ~200 |
| **File total** | **~2,517** |

---

## 2. Scoring dialogs: which mode renders them

All shared dialogs are **mounted** in both modes (2204–2399). The table shows which mode can actually **open** each one.

| Dialog | File | Opens in | Opened from |
|---|---|---|---|
| `WicketDismissalSheet` | `scoring/WicketDismissalSheet.tsx` | **Both** | cockpit / mobile keypad |
| `CatchDropFielderPicker` | `scoring/CatchDropFielderPicker.tsx` | **Both** | both |
| `BonusRunsDialog` | `scoring/BonusRunsDialog.tsx` | **Both** | both |
| `MoreOptionsModal` | `scoring/MoreOptionsModal.tsx` | **Both** | both |
| `PenaltyRunsDialog` | `scoring/PenaltyRunsDialog.tsx` | **Both** | cockpit direct `onPenalty`; mobile via More |
| `ShortRunDialog` | `scoring/ShortRunDialog.tsx` | **Both** | via More |
| `ChangeTargetDialog` / `ChangeOversDialog` / `ChangeTargetBlockedDialog` | `scoring/ScoringAdminDialogs.tsx` | **Both** | via More |
| `EndInningsConfirmDialog` | `scoring/ScoringAdminDialogs.tsx` | **Both** | More + auto-prompt (incl. after Retry) |
| `ScoringNotAllowedDialog` | `scoring/ScoringAdminDialogs.tsx` | **Both** | match-state blocked writes |
| `ScorerRevokedDialog` | `scoring/ScorerRevokedDialog.tsx` | **Both** | socket revoke |
| `WideBallDialog` | `scoring/WideBallDialog.tsx` | **Mobile only** | cockpit records wides inline |
| `NoBallDialog` | `scoring/NoBallDialog.tsx` | **Mobile only** | cockpit uses inline Bat/Byes/LB toggle → same `buildNoBallDelivery` |
| `ByesDialog` / `LegByesDialog` | `scoring/ByesDialog.tsx` / `LegByesDialog.tsx` | **Mobile only** | cockpit inline |
| `CockpitSettingsModal` | `cockpit/CockpitSettingsModal.tsx` | **Cockpit** | cockpit header |
| `ObsConnectionSettingsModal` | `cockpit/ObsConnectionSettingsModal.tsx` | **Electron** | also `broadcast-home` |
| `EndOverConfirmDialog` / `ConfirmNextBowlerDialog` | `cockpit/EndOverFlowDialogs.tsx` | **Cockpit** | after 6th ball **already saved** |
| `SelectBatsmanDialog` | `cockpit/SelectBatsmanDialog.tsx` | **Cockpit** | mobile uses `/select-batsman` |

**Dead code removed (Step 1b, ~1,360 lines):** `StumpedDetailsDialog`, `MankadDetailsDialog`, `RetirementDetailsDialog`, `CaughtFielderPicker`, `RunOutDetailsDialog`, and `cockpit/EditBallDialog`.

**UI technology:** shared dialogs on `@gorhom/bottom-sheet` + `react-native-reanimated` via `AppBottomSheet` / `ExtrasSheet`.

---

## 3. Cockpit folder dependencies

These are the imports from outside `src/components/scoring/cockpit/` (34 files, ~9,300 lines), not counting `@acc/types` and `react` / `react-native`.

### UI primitives

| Import | Used by |
|---|---|
| `ui/Text` | 24 files |
| `ui/fieldStyles` | 10 files |
| `ui/Button` | CockpitRecordTossDialog, CockpitSettingsModal, EndOverFlowDialogs, ObsConnectionSettingsModal, ScoreSummaryPanel, SelectBatsmanDialog |
| `ui/TextInput` | CockpitSettingsModal, ObsConnectionSettingsModal |
| `ui/TeamAvatar` | CockpitRecordTossDialog |
| `ui/KeyboardAwareFormScrollView` | ObsConnectionSettingsModal |
| `theme/colors` | BatterInlineSelect, BowlerInlineSelect, OverBallControl, OverlayControlPanel, ScoreSummaryPanel, ScorecardDockPanel |
| `theme/typography` | BallByBallPanel, OverlayControlPanel, ScoreSummaryPanel, ScorecardDockPanel |
| `theme/radius` | BallByBallPanel, CockpitRecordTossDialog, OverlayControlPanel |
| `@expo/vector-icons` | 6 files |

### Data / API

| Import | Used by |
|---|---|
| `lib/api` | BatterInlineSelect, BowlerInlineSelect, CockpitRecordTossDialog, CockpitSettingsModal, EndOverFlowDialogs, OverlayControlPanel, ScorecardDockPanel, SelectBatsmanDialog, boundary-clip-capture, useGraphicsCommandRelay |
| `lib/live-socket` | ScoringCockpit (`useLiveScore`, `freshestScorecard`), useGraphicsCommandRelay |
| `socket.io-client` | useGraphicsCommandRelay (opens its own socket) |
| `lib/overlay-url` (`EXPO_PUBLIC_OVERLAY_URL`) | ObsOverlayLinkButton, OverlayIFrame.web |

### Auth

| Import | Used by |
|---|---|
| `lib/auth-context` | CockpitLogoutHeaderButton |
| `lib/confirm-action-alert` | CockpitLogoutHeaderButton |
| `expo-router` | CockpitLogoutHeaderButton |

### Scoring helpers (from the mobile scoring folder)

| Import | Used by |
|---|---|
| `scoring/canCorrectNonStriker` | ScoreSummaryPanel |
| `scoring/liveScoringKeypadTokens` | ScoreSummaryPanel, ScorecardDockPanel |
| `scoring/ScoringSaveStatusBar` | ScoringCockpit |
| `scoring/NoBallDialog` types | ScoringInputPanel, ScoringCockpit (`NoBallSelection`) |
| `hooks/useScoringKeyboardShortcuts` (+ `lib/scoring-keyboard-map`) | ScoringCockpit |
| `lib/scoring-pick-session` | SelectBatsmanDialog |
| `lib/desktop-layout` | ScoringCockpit (`COCKPIT_MAX_WIDTH_PX`) |

### Platform / Electron

| Import | Used by |
|---|---|
| `lib/asc-broadcast-bridge` | BroadcastObsPanel (re-exports `hasAscObsBridge`) |
| `types/asc-broadcast` | BallByBallPanel, BroadcastObsPanel, ObsConnectionSettingsModal, boundary-clip-capture |
| `lib/copy-text` (web clipboard) | ObsOverlayLinkButton |
| `expo-haptics` | CockpitRecordTossDialog |
| `.web.tsx` platform variants | OverlayIFrame, YouTubeLiveEmbed |

### Indirect dependencies through `score.tsx`

The cockpit doesn't import these files directly, but it needs them at runtime because `score.tsx` / `CockpitScoringScreen` mount and drive them:

- the shared dialogs in §2
- `ScreenHeader`
- `confirm-destructive-delete`
- `home-route`, `scoring-pick-session`
- `@acc/scoring` (`useLiveScoring`; replaced `match-completion` transition check, `scoring-picker-navigation` and the 1d `scoring-save` helpers)

### Reverse coupling

Mobile code that imports the cockpit or Electron:

- `app/broadcast-home.tsx` imports `cockpit/ObsConnectionSettingsModal`.
- `ui/Select.tsx` has an Electron branch.

---

## 4. Platform-specific code in the data and auth layer

**Step 1d done:** portable data layer lives in `packages/api-client` (`@acc/api-client`). Mobile wires adapters once via `src/lib/configure-api-client.ts` (imported first from `app/_layout.tsx`).

| File | Platform-specific parts | Portable parts (now in `@acc/api-client`) |
|---|---|---|
| `lib/secure-storage.ts` | **The only storage switch.** `Platform.OS === 'web'` → `localStorage`; otherwise `expo-secure-store` | injected as `tokenStorage` into `createApiClient` |
| `lib/configure-api-client.ts` | Expo `app.json` version, `Platform.OS`, Electron bridge, `resolveApiBaseUrl()`, `__DEV__` | calls `createApiClient` |
| `lib/api-base-url.ts` | `process.env.EXPO_PUBLIC_API_URL` (Expo env), `__DEV__` | — |
| `lib/remember-me.ts` | none directly; goes through `secure-storage` | |
| ~~`lib/api.ts` / `session.ts` / `live-socket.ts` / `server-clock.ts` / `scoring-save.ts` / `app-identity.ts`~~ | deleted from mobile | fetch / refresh-and-retry / scoring APIs, session, Socket.IO hooks, pure scoring helpers |
| `lib/auth-context.tsx` | lazy-loads `push-registration` on native only (`Platform.OS !== 'web'`) | imports api/session from `@acc/api-client` |
| `lib/push-registration.ts` | native push; best-effort try/catch | |

The web session lives in `localStorage` (origin-scoped). A cockpit on a new domain starts logged out and needs CORS. Keeping `asc-cockpit.netlify.app` avoids both.

---

## 5. Desktop-only code inside `apps/mobile`

| File | Lines | What it does |
|---|---|---|
| `app/_layout.tsx` | 83–90, 113 | After login: Electron → broadcast home; registers `broadcast-home` |
| `app/login.tsx` | 102, 181, … | Electron: centred card; hides Remember Me / guest / signup |
| `app/forced-password-change.tsx` | 66–72 | Electron returns to broadcast home |
| `app/broadcast-home.tsx` | whole file (~263) | Electron tournament → match picker |
| `src/lib/desktop-layout.ts` | whole file (88) | 1024/768 breakpoints; `COCKPIT_MAX_WIDTH_PX` |
| `src/lib/asc-broadcast-bridge.ts` | whole file (16) | `hasAscObsBridge()` |
| `src/types/asc-broadcast.ts` | whole file (118) | Hand-copied from Electron preload |
| `src/components/ui/Select.tsx` | Electron dropdown branch | |
| `src/lib/copy-text.ts` | web clipboard | |
| `apps/broadcast-desktop/src/main.js` | `minWidth: 1024` | Keeps Electron at cockpit breakpoint |

---

## 6. Existing tests that cover scoring

| Area | Tests | Covers |
|---|---|---|
| `apps/mobile` | `test/scoring/*` (Step 1a–1c-2): jest-expo characterization of the `score.tsx` route in both modes. 163 characterization tests, unchanged through 1f. Plus `use-live-scoring.test.tsx` (1f): 18 `renderHook` tests of `useLiveScoring` + `useScoringSheets`. Whole mobile jest run: **9 suites / 181 tests**. `pnpm test:mobile` | Deliveries (incl. first-ball undo + nb+byes/LB), wickets (catch strike, retired-hurt pre-ball), end-of-over, innings-end banners, conflict + targeted undo Retry + fresh-crease Retry. Hook: save → prompt order, wicket → incoming → bowler, next-over bowler, conflict Retry/Discard, targeted undo, innings end, live-card merge, sheet flags / More hand-off / end-innings auto-prompt |
| `packages/scoring` | `src/*.test.ts` (node:test via tsx, **9 suites / 35 tests**). `pnpm --filter @acc/scoring test` | Reducer (load / crease / save status / bail-out), prompt priority + predicates, write helpers (save meta, live crease, undo conflict, participants body) |
| `apps/api` | engine + scoring service specs (~3,200 lines) | Server rules |
| `apps/web-admin` | scorecard / match-setup / overlay helpers | admin display |
| End-to-end | none | — |

**Still thin / not unit-tested in isolation:** `@acc/api-client` delivery builders (`buildNoBallDelivery`, `buildRunOutDelivery`, `syncBattingSlots`, …).

---

## 7. Refined Plan A estimate

The earlier verbal estimate was **1.5–3 weeks**. This map raises it.

### Step 1: separate the scoring brain, still inside `apps/mobile`

| Task | Estimate |
|---|---|
| Add a test runner to `apps/mobile`. Move pure helpers into one module with unit tests | 2 days |
| ~~Extract `useLiveScoring`: state, write pipeline, 409 recovery, wicket/incoming, admin, end innings, auto-prompts. Mode differences as adapters~~ (**1e done:** `@acc/scoring`) | — |
| ~~Delete dead dialogs~~ (1b). ~~Align end-over / nb extras / Electron width / Retry path~~ (1c). ~~1c-2 characterization bugs~~. ~~Collapse duplicated pick-write paths (R11)~~ (1f) | — |
| ~~Split into thin `MobileScoringView` and `CockpitScoringView`~~ (**1e done:** `MobileScoringScreen` / `CockpitScoringScreen`) | — |
| ~~Make the API client portable → `packages/api-client`~~ (**1d done:** fetch/session/live-socket/scoring helpers + `createApiClient` singleton; web-admin identity-only) | — |
| Manual regression of both modes | 2–3 days |
| **Step 1 total** | **~2.5–3.5 weeks** |

### Step 2: new `apps/cockpit` (Expo web)

| Task | Estimate |
|---|---|
| Scaffold Expo web app | 1–2 days |
| Move cockpit folder, bridge, desktop-layout, broadcast-home, Electron login variants | 2–3 days |
| UI kit as `packages/ui` or a copy | 3–5 days |
| Shared scoring dialogs as a package (or rebuild as desktop modals) | 2–3 days |
| Strip desktop/Electron code out of mobile | 1 day |
| Regression in Electron, deploy, CORS | 2–3 days |
| **Step 2 total** | **~2–3 weeks** |

**Plan A total: about 4.5–6.5 weeks for one developer.** Step 1 delivers value on its own even if Step 2 never happens.

### Risks

| # | Risk | Status |
|---|---|---|
| R1 | ~~Different end-of-over rules (hold-back vs save-first)~~ | **Resolved (1c):** both modes save the 6th ball first; cockpit keeps End Over / Next Bowler UI; `commitEndOverWithBowler` is bowler-only |
| R2 | ~~Cockpit couldn’t record nb + byes / leg-byes~~ | **Resolved (1c):** Bat/Byes/LB toggle → `buildNoBallDelivery` (same payloads as mobile) |
| R3 | Mode by window width; Electron `minWidth` was 960 → could drop to mobile mid-match and lose dialog state | **Mitigated (1c):** `useCockpit = hasAscObsBridge() \|\| isDesktop`; Electron `minWidth: 1024`. **Remaining:** browser Expo web can still resize below 1024 and switch modes |
| R4 | Cockpit still depends on mobile routes (`/select-bowler` fallthrough, scorecard-only, role home) | Open — cockpit inherits route `requestBowlerPick`; scorecard-only + `goToRoleHome` in `score.tsx` |
| R5 | Two independent switches (`useCockpit` vs `hasAscObsBridge`) | **Resolved for the scoring route (1f):** `isCockpitEnvironment` + `getCockpitCapabilities` share one Electron check (`lib/cockpit-environment.ts`) |
| R6 | Shared dialogs are mobile bottom sheets (gorhom + 50 ms hand-off) | **Resolved (2a-2):** every shared dialog is in `@acc/scoring-ui` with a sheet and a modal presentation; the cockpit uses the modals through one `ScoringModalHost` (immediate hand-off). `useScoringSheets` (refs/flags) is still in mobile |
| R7 | ~~No client-side tests~~ | **Mitigated (1a–1f):** 163 characterization + 18 hook tests (mobile jest) + 35 `@acc/scoring` unit tests; still no E2E |
| R8 | Electron bridge contract duplicated by hand | Open |
| R9 | Auth drags native push; new cockpit domain logs everyone out | Open |
| R10 | ~~Dead dialog code~~ | **Resolved (1b)** |
| R11 | ~~Duplicated pick-write paths and prompt copy inside `score.tsx`~~ | **Resolved (1e + 1f):** prompt copy is one `scoringPrompt`; clip scheduling is one adapter; the five participants writes go through one `savePick` |
| R12 | ~~Stale undo / Retry / catch crossed~~ | **Resolved (1c-2):** undo sends `deliveryId` (409 if not last); Retry asks about new last ball; delivery Retry uses live crease; catch always new batter on strike |
| R13 | Legacy undo without `deliveryId` | **Compat kept:** warn with `x-app-version` / `x-app-platform`. **Remove when warning count is 0 (all clients ≥ 1.1.0).** |

New Step 2 risks (R14–R20) are in §8.5.

---

## 8. Step 2 map (Step 2.0)

Survey only. Nothing moved yet. "Reaches" means imported (transitively) or navigated to from a cockpit surface. Excludes `src/components/scoring/cockpit/` (34 files, ~9,100 lines) and `packages/*`.

**How this was built:** a transitive import walk from the cockpit entry routes (`_layout`, `index`, `+not-found`, `login`, `forced-password-change`, `broadcast-home`, `matches/[matchId]/score`), resolving `.web.tsx` first, the `@/` alias and bare side-effect imports. Result: **158 files** in `apps/mobile` (including the cockpit folder). Navigation was traced by hand from every `router.*`, `<Link>`, `<Redirect>`, `returnToBroadcastHome` and `openMatch` call on those surfaces.

**Recommendation tags:**

| Tag | Meaning |
|---|---|
| **PKG** | MOVE TO PACKAGE — both apps use it |
| **COCKPIT** | MOVE TO COCKPIT — cockpit-only |
| **MOBILE** | STAY IN MOBILE — mobile-only |
| **DROP** | DROP FROM COCKPIT — cockpit users don't need it |

**Who uses the cockpit:** whoever scores a match on desktop. That is the per-match Scorer (a Player), Captain / Vice Captain (they can score), Club Manager and Admin. In ASC Broadcast (Electron) they only ever see login → broadcast home → score. In a plain browser on `asc-cockpit.netlify.app` they can reach the **whole mobile app**, because the site is the full Expo web export (see §8.2).

### 8.1 What the cockpit reaches

#### 8.1.1 Screens and routes

| Route / file | How the cockpit gets there | Electron | Browser | Rec. |
|---|---|---|---|---|
| `app/_layout.tsx` (root stack, auth redirect, providers) | Always | ✓ | ✓ | **COCKPIT** (own, small root layout). Keep only fonts, gesture/safe-area, `AuthProvider`, toast host. Drop the 50+ `Stack.Screen` entries, `GlobalAttendanceMonitor`, geofence task, push notifications, `GuestProvinceProvider`, `BottomSheetModalProvider` once R6 is done |
| `app/index.tsx` | Auth redirect target; `broadcast-home` sends non-Electron users to `/` | — | ✓ | **COCKPIT** (redirect: signed in → `/broadcast-home`, else `/login`). Mobile keeps its own |
| `app/login.tsx` (291) | Electron `showLoginGate()` loads `/login`; logout → `/login` | ✓ | ✓ | **COCKPIT** (copy the Electron branch: centred card, no Remember Me / guest / signup / forgot-password). Mobile keeps the full screen, minus the Electron branch |
| `app/forced-password-change.tsx` (160) | `_layout` redirect when `mustChangePassword` | ✓ | ✓ | **COCKPIT** (copy; on success → `/broadcast-home`). The form logic could be **PKG** later; not worth it for 160 lines |
| `app/broadcast-home.tsx` (263) | Electron `loadPanelRoute('/broadcast-home')`, `returnToBroadcastHome` | ✓ | redirects to `/` | **COCKPIT**, Electron-only (D3) |
| `app/matches/[matchId]/score.tsx` (429) | Electron `openMatch` → `/matches/:id/score`; browser deep link | ✓ | ✓ | Split: cockpit route **COCKPIT** (mode switch gone, always cockpit); mobile route **MOBILE** (no `useCockpit` branch) |
| `app/matches/[matchId]/select-batsman.tsx` (27) | Not in cockpit — cockpit overrides `requestBatterPick` with `SelectBatsmanDialog` | — | — | **MOBILE** |
| `app/matches/[matchId]/select-bowler.tsx` (19 → `SelectBowlerScreen`) | **R4.** `openBowlerPicker` when the bowler is missing but `needsBowlerSelection` is false (e.g. `record()` with no bowler mid-over). Cockpit doesn't override `requestBowlerPick` | ✓ | ✓ | **MOBILE**. Cockpit: replace with its own Next Bowler dialog (`ConfirmNextBowlerDialog`) via a cockpit `requestBowlerPick` adapter |
| `app/matches/[matchId]/scorecard.tsx` (359) | `onMatchCompleted` in a browser; "View scorecard" on a scorecard-only match (both) | scorecard-only only | ✓ | Page **MOBILE**; its body **PKG** (see §8.1.5). Cockpit shows the scorecard in its own dock and on completion stays on the cockpit (Electron already does) |
| `app/matches/[matchId]/scorecard-only-entry.tsx` (1,291) | "Open scorecard entry" on a scorecard-only match | ✓ | ✓ | **DROP**. Admin-only data entry for matches that are never live-scored. The cockpit shows "This match is scorecard-only" with no buttons (or a link to the mobile app / web admin) |
| `app/matches/[matchId]` (match detail) | From the scorecard page header | — | ✓ | **DROP** |
| Role dashboards (`/admin`, `/club-manager`, `/captain`, `/center-sevak`, `/home`, `/guest`) and everything under them | `goToRoleHome` (back arrow, "Go Back", **Matches ▾ → New Match**) and the post-login redirect, **browser only** — Electron calls `returnToBroadcastHome` instead | — | ✓ | **DROP**. No cockpit user needs them on desktop: match setup, toss, Playing XI, scorer assignment and registrations happen in the mobile app (toss also has `CockpitRecordTossDialog`). In the cockpit, every "home" exit goes to `/broadcast-home` |
| `/signup`, `/forgot-password`, `/guest` | `login.tsx` links, browser only (hidden in Electron) | — | ✓ | **DROP**. Password reset uses OTP to a phone; the operator does it on mobile |
| `app/+not-found.tsx` | Any bad URL | ✓ | ✓ | **COCKPIT** (tiny copy) |

#### 8.1.2 Shared scoring dialogs (R6)

The 12 dialogs that open in **both** modes (§2), all mounted by `score.tsx`. ~3,850 lines including their private dependencies.

**Status (2a-2):** all of them are in `@acc/scoring-ui` (Sheet + Modal); the table below is the pre-move survey.

| Dialog | File (lines) | Depends on | Rec. |
|---|---|---|---|
| `WicketDismissalSheet` | `scoring/WicketDismissalSheet.tsx` (1,555) | `AppBottomSheet`, gorhom `BottomSheetFlatList`, reanimated, `PlayerSelectRow`, `AddExternalBatsmanDialog`, `AddExternalBowlerDialog`, `Button`, `Text`, `fieldStyles`, theme | **PKG** |
| `CatchDropFielderPicker` | `scoring/CatchDropFielderPicker.tsx` (367) | `AppBottomSheet`, gorhom list, `PlayerSelectRow`, `AddExternalBowlerDialog`, `Button`, `Text` | **PKG** |
| `BonusRunsDialog` | (41) | `ExtrasSheet` | **PKG** |
| `MoreOptionsModal` | (53) | `ExtrasSheet` | **PKG** |
| `PenaltyRunsDialog` | (47) | `ExtrasSheet` | **PKG** |
| `ShortRunDialog` | (382) | `AppBottomSheet`, `Button`, `Text` | **PKG** |
| `ChangeTargetDialog`, `ChangeOversDialog`, `ChangeTargetBlockedDialog`, `EndInningsConfirmDialog`, `ScoringNotAllowedDialog` | `scoring/ScoringAdminDialogs.tsx` (500) | `AppBottomSheet`, `Dialog`, `Button`, `Text` | **PKG** |
| `ScorerRevokedDialog` | (71) | `Dialog`, `Button`, `Text` | **PKG** |
| — shared deps | `ExtrasSheet` (454), `AddExternalBatsmanDialog` (130), `AddExternalBowlerDialog` (128), `PlayerSelectRow` (115 → `PlayerAvatar`, `Card`, `EditEmojiButton`), `ui/AppBottomSheet` (251), `ui/Dialog` (56) | gorhom + reanimated + haptics | **PKG** |
| Orchestration | `scoring/useScoringSheets.ts` (194): 14 refs, open flags, 50 ms More hand-off, end-innings auto-prompt | | **PKG** (with the dialogs) |
| Mobile-only extras dialogs | `WideBallDialog`, `NoBallDialog` (132), `ByesDialog`, `LegByesDialog` | | **MOBILE** (cockpit records these inline). `NoBallSelection` type → `@acc/scoring` or `@acc/types` |

**How to package them (decision D1):** today they are gorhom bottom sheets. The cockpit wants centred modals. A `presentation="modal"` stopgap was prototyped on the wicket picker after 1f and not kept. Either:

- **(a)** one package, every dialog takes `presentation: 'sheet' | 'modal'` (same body, two shells). Lowest risk, keeps one copy of the wicket rules. **Recommended.**
- **(b)** cockpit rebuilds them as desktop modals. Two copies of ~3,850 lines to keep in step.

#### 8.1.3 UI primitives and assets

| Item | Lines | Cockpit users | Rec. |
|---|---|---|---|
| `ui/Text` | 33 | 24 cockpit files + all dialogs | **PKG** |
| `ui/Button` | 368 | 6 cockpit files + dialogs | **PKG** |
| `ui/TextInput` | 110 | `CockpitSettingsModal`, `ObsConnectionSettingsModal`, add-external dialogs, broadcast-home | **PKG** |
| `ui/fieldStyles` | 124 | 10 cockpit files + dialogs | **PKG** |
| `ui/Dialog` | 56 | `ScoringAdminDialogs`, `ScorerRevokedDialog` | **PKG** |
| `ui/Card` | 69 | broadcast-home, `PlayerSelectRow` | **PKG** |
| `ui/Select` | 324 | broadcast-home, add-external dialogs. Has an **Electron branch** (`hasAscObsBridge`) | **PKG**, with the Electron branch replaced by a `variant` prop the cockpit sets |
| `ui/KeyboardAwareFormScrollView` | 293 | `ObsConnectionSettingsModal`, broadcast-home, add-external dialogs | **PKG** |
| `ui/TeamAvatar` | 93 | `CockpitRecordTossDialog` | **PKG** |
| `tournament/PlayerAvatar`, `ui/EditEmojiButton` | 80, 56 | `PlayerSelectRow` | **PKG** |
| `ui/AppBottomSheet` | 251 | shared dialogs | **PKG** (only needed by the sheet shell) |
| `ui/ScreenHeader` | 200 | `score.tsx` (`compact`, `showProfileMenu={false}`) | **COCKPIT** (small cockpit header: back → broadcast home + trailing slot). Mobile keeps `ScreenHeader` |
| `ui/ProfileMenu`, `BirthdayHeaderButton`, `BroadcastMessageHeaderButton`, `BottomTabBar`, `PillTabBar`, `SegmentedTabs`, `MarqueeText`, `BallTypeIcon`, `EmptyState`, `ConfirmSheet*` | — | Pulled in only through `ScreenHeader` / `_layout` / scorecard page | **DROP** |
| `src/theme/colors`, `radius`, `typography`, `surfaces` | 31 / 1 / 63 / 48 | cockpit panels + dialogs | **PKG**: merge into `@acc/theme` (it already owns `colors`, `radius`, `fonts`, `glows`, `gradients`). `src/theme/*` are thin re-exports today |
| `tailwind.config.js` palette + `global.css` | — | every `className` | **PKG**: a shared NativeWind/Tailwind preset in `@acc/theme`. Each app's `content` must list the UI package's source, or package classes are purged (R15) |
| Fonts (Montserrat 400/500/600/700 via `@expo-google-fonts/montserrat`) | — | everywhere | Both apps load them (one `useFonts` call each). Font family names live in `@acc/theme/fonts` |
| `@expo/vector-icons` (Ionicons) | — | 6 cockpit files + dialogs | Dependency of both apps |
| Images: `assets/acc_favicon.png` (web favicon); `illustrations/*`, `icons/*`, `acc_logo_*` | — | Only the favicon is used by the cockpit. Illustrations and tab icons arrive via `EmptyState` / `BottomTabBar` (dropped) | Favicon + logo **COCKPIT** (copy). The rest **MOBILE** |
| `scoring/ScoringSaveStatusBar` | 97 | `ScoringCockpit` + mobile | **PKG** |
| `scoring/liveScoringKeypadTokens`, `scoring/canCorrectNonStriker` | 87, 18 | `ScoreSummaryPanel`, `ScorecardDockPanel` + mobile | **PKG** |

#### 8.1.4 Electron / OBS call sites

Every `hasAscObsBridge` / `asc-broadcast-bridge` / `types/asc-broadcast` / `window.ascBroadcast` use:

| File | Use | Rec. |
|---|---|---|
| `src/lib/asc-broadcast-bridge.ts` (16) | `hasAscObsBridge()` | **COCKPIT** |
| `src/types/asc-broadcast.ts` (118) | Hand copy of the preload API (`AscObsBridge`, `AscBroadcastApi`: OBS status/connect/stream/replay/clips/highlights/config, `returnToBroadcastHome`, `openMatch`) | **COCKPIT** (only consumer). R8 stays open: the contract is duplicated by hand against `broadcast-desktop/src/panel-preload.js` |
| `src/lib/cockpit-environment.ts` (37) | `isCockpitEnvironment`, `getCockpitCapabilities` | **COCKPIT**. `isCockpitEnvironment` disappears (the cockpit app is always cockpit); capabilities stay |
| `app/matches/[matchId]/score.tsx` | mode switch + `nativeWindow` for `goToRoleHome` / `onMatchCompleted` / cockpit mount | **COCKPIT** (mobile copy loses all of it) |
| `app/_layout.tsx:86–91` | after login → `returnToBroadcastHome` | **COCKPIT** |
| `app/login.tsx:102` | Electron layout branch | **COCKPIT** (mobile drops the branch) |
| `app/forced-password-change.tsx:66–72` | → `returnToBroadcastHome` | **COCKPIT** |
| `app/broadcast-home.tsx:41–42, 143` | Electron-only page, `obs` bridge, `openMatch` | **COCKPIT** |
| `src/components/ui/Select.tsx:94` | Electron dropdown branch | **PKG** with a prop (see §8.1.3); mobile has no Electron check left |
| `src/lib/configure-api-client.ts:19` | `x-app-platform: electron` | Split: cockpit sends `electron` / `web`; mobile sends `ios` / `android` / `web` |
| `cockpit/ScoringCockpit.tsx:290`, `BroadcastObsPanel.tsx`, `BallByBallPanel.tsx`, `ObsConnectionSettingsModal.tsx`, `boundary-clip-capture.ts` | OBS panel, clip play/save, settings | **COCKPIT** (already in the cockpit folder) |
| `apps/broadcast-desktop/src/{preload,panel-preload,shell}.js` | expose `window.ascBroadcast` | unchanged |

#### 8.1.5 Other

| Item | Lines | Notes | Rec. |
|---|---|---|---|
| `lib/desktop-layout.ts` | 88 | `DESKTOP_BREAKPOINT_PX` (1024), `COCKPIT_MAX_WIDTH_PX`, `useDesktopLayout`. Outside the cockpit folder only `score.tsx` uses it (the mode switch) | **COCKPIT** (only `COCKPIT_MAX_WIDTH_PX` is still needed); mobile drops it |
| `lib/copy-text.ts` | 16 | clipboard helper: `ObsOverlayLinkButton`, plus 5 mobile screens (match details, admin user security / temp password / contact, team player card) | **PKG** |
| `lib/overlay-url.ts` | 47 | `EXPO_PUBLIC_OVERLAY_URL` → `acc-overlay.netlify.app` | **COCKPIT** (mobile doesn't use it outside the cockpit folder) |
| `lib/scoring-pick-session.ts` | 29 | route-picker hand-off (`consumeRoutePick` / `restoreRoutePick`), `IncomingCreaseSlot` type used by `SelectBatsmanDialog` | **MOBILE**. Cockpit passes no-op route session; `IncomingCreaseSlot` → `@acc/scoring` |
| `hooks/useScoringKeyboardShortcuts.ts` + `lib/scoring-keyboard-map.ts` | 107 + 42 | web keydown bindings (W wide, P wicket, digits, ⌫ undo, ⏎ end ball); `Platform.OS !== 'web'` no-op | **COCKPIT** |
| Clips: `cockpit/boundary-clip-capture.ts`, `clip-storage-paths.ts`, `first-innings-highlight.ts` | 172 + 102 + 73 | already in the cockpit folder; Electron side is `broadcast-desktop/src/{clip-storage,innings-highlight}.js` | **COCKPIT** (no change) |
| Scorecard (cockpit's own) | `cockpit/ScorecardDockPanel.tsx` (1,162) | cockpit dock, separate implementation from mobile | **COCKPIT** today |
| Scorecard (mobile) | `TabbedInningsScorecard` (113), `InningsScorecardView` (721), `LiveScorecard` (264), `InningsTabs` (261), `LiveScoringScorecardTab` (490), `DetailedBattingScrollTable` (251), `BowlerFiguresScrollTable` (278), `DroppedCatchCardSection` (59), `BallByBallCollapsibleSection` (104), `lib/scorecardInningsTabs` (155) | used by mobile scoring tab, `/scorecard`, `/live`, profiles | **PKG**; the cockpit keeps its own dock for now (D4) |
| Auth: `lib/auth-context.tsx` (410), `secure-storage.ts` (95), `remember-me.ts` (61), `configure-api-client.ts` (41), `api-base-url.ts`, `home-route.ts` (41), `login-messages.ts` | | `auth-context` lazily loads native push (skipped on web). Session in `localStorage` on web | `AuthProvider` core **PKG** (inject storage + push hooks); `home-route` **MOBILE**; cockpit gets its own `configure-api-client` |
| `lib/confirm-action-alert.ts`, `confirm-destructive-delete.ts` | 32, 25 | logout confirm, Start Over | **PKG** |
| `lib/app-toast.tsx`, `use-safe-navigate.ts` | | toast host, nav guard | **PKG** (toast) / **DROP** (safe-navigate) |
| `GlobalAttendanceMonitor`, `geofence/*`, `push-notifications`, `push-registration`, `guest-province-*`, `birthday-route`, `team-lead-access`, `center-sevak-access`, `tournament-detail-*`, `role-tab-navigation`, `media-url`, `detect-guest-province` | | reached only through `_layout` / `ScreenHeader` / `ProfileMenu`. Native-only or role-dashboard concerns | **DROP** |

### 8.2 Deployment today

**`asc-cockpit.netlify.app`** (`apps/mobile/netlify.toml`):

| Setting | Value |
|---|---|
| Base directory | repo root (empty) |
| Build command | `pnpm --filter '@acc/mobile^...' run build && pnpm --filter @acc/mobile run export:web` (fixed in 2.0, R14; was `pnpm --filter @acc/types build && …`) |
| `export:web` | `expo export --platform web --output-dir dist && node scripts/flatten-web-assets.js` (moves `__node_modules` assets so Netlify serves them) |
| Publish directory | `apps/mobile/dist` |
| Env (build time, inlined) | `EXPO_PUBLIC_API_URL=https://acc-api-production.up.railway.app`, `EXPO_PUBLIC_OVERLAY_URL=https://acc-overlay.netlify.app`, `SECRETS_SCAN_OMIT_PATHS=apps/mobile/**` |
| Redirects | `/` → `/download/index.html` (forced: the ASC Broadcast download page from `apps/mobile/public/download`, links to GitHub release `.dmg` / `.exe`); `/*` → `/index.html` (SPA) |
| Headers | `frame-ancestors 'none'`, `nosniff`, `strict-origin-when-cross-origin` |

**R14 (fixed in 2.0, separate commit):** the old command built only `@acc/types`. `@acc/theme`, `@acc/api-client` and `@acc/scoring` resolve to `dist/`, which is git-ignored, so a Netlify build of the current tree would fail to resolve them (the local `predev` script builds all four; Netlify doesn't run it). `@acc/mobile^...` selects exactly those four workspace dependencies and builds them in dependency order.

**What else this export serves:** the whole Expo Router tree (every role dashboard, guest browsing, signup) is in the same bundle at the same origin, so `asc-cockpit.netlify.app/<any route>` is effectively the **mobile web app** too. Nothing in the repo links to it for that purpose: no API / email / push URL points at `asc-cockpit` (searched). Only `broadcast-desktop` and the `/download` page use it. Browsers narrower than 1024 px get the mobile scoring UI there (R3).

**URLs the desktop app and OBS load:**

| Loader | URL |
|---|---|
| ASC Broadcast BrowserView (packaged) | `https://asc-cockpit.netlify.app` + `/login`, `/broadcast-home`, `/matches/:id/score` (`app-config.js` `PRODUCTION_COCKPIT_URL`) |
| ASC Broadcast (dev, `electron .`) | `http://localhost:8081` (Expo web), override `ASC_COCKPIT_URL` |
| ASC Broadcast navigation lock | `lockToOrigin`: same-origin navigations stay in the view; other `https:` links open in the system browser |
| OBS "ASC Overlay" browser source | `obs-config.js` `overlayUrlBase` (default `https://acc-overlay.netlify.app`) + match id, set by `ensureAscOverlayForMatch` |
| Cockpit iframe / links | `OverlayIFrame.web` + `ObsOverlayLinkButton` → `EXPO_PUBLIC_OVERLAY_URL`; YouTube embed (`YouTubeLiveEmbed.web`) |
| Overlay → API | `acc-overlay` calls `https://acc-api-production.up.railway.app` (`/live` socket) |

**API CORS:** `resolveCorsOrigins` allows any origin outside production; in production only the comma-separated `CORS_ORIGINS` on Railway. `apps/api/.env.production.example` and `.env.example` now list all four real origins (API, `acc-admin`, `asc-cockpit`, `acc-overlay`); before 2.0 they omitted `asc-cockpit` and `acc-overlay`. The live value is on Railway and isn't in the repo — confirm it matches (R20).

**Other sites in the monorepo:** `acc-admin.netlify.app` (`apps/web-admin`, Vite, own fetch layer), `acc-overlay.netlify.app` (`apps/scoring-overlay`, Vite). Neither uses the mobile web export.

### 8.3 Decisions (confirmed 2026-12-18)

| # | Decision |
|---|---|
| D1 | Shared dialogs → **one package**, each dialog with a `sheet` (mobile) and `modal` (cockpit) presentation |
| D2 | Role dashboards **dropped** from the cockpit; every cockpit "home" exit goes to `/broadcast-home` |
| D3 | Broadcast home stays **Electron-only**; browser users open `/matches/:id/score` directly |
| D4 | Mobile scorecard components → **package**; the cockpit keeps `ScorecardDockPanel` for now |
| D5 | **Retire** mobile-web hosting: after Step 2 `asc-cockpit.netlify.app` serves the cockpit only |
| D6 | Scorecard-only entry **dropped** from the cockpit (show a message; enter it on mobile / web admin) |
| R14 | Netlify build command fixed now, separate from Step 2 |

Open: verify Railway `CORS_ORIGINS` includes `https://asc-cockpit.netlify.app` and `https://acc-overlay.netlify.app` (R20).

### 8.4 Step 2 shape (from the recommendations)

- **New `apps/cockpit`** (Expo web, Expo Router): routes `index`, `login`, `forced-password-change`, `broadcast-home`, `matches/[matchId]/score`, `+not-found`. Owns the cockpit folder, Electron bridge + types, `cockpit-environment` capabilities, keyboard shortcuts, overlay URL, copy-text, its own header and root layout.
- **New `packages/ui`**: primitives (§8.1.3), the Tailwind preset (with `@acc/theme`), and the 12 shared dialogs + `useScoringSheets` with a sheet/modal presentation (D1).
- **New `packages/scorecard`** (or inside `packages/ui`): the mobile scorecard components (D4).
- **`@acc/scoring`** gains `NoBallSelection` and `IncomingCreaseSlot`; cockpit supplies `requestBowlerPick` → Next Bowler dialog (R4 closed).
- **`apps/mobile`** loses: the cockpit folder, `broadcast-home`, `CockpitScoringScreen`, `cockpit-environment`, `asc-broadcast-*`, the Electron branches in `_layout` / `login` / `forced-password-change` / `Select` / `configure-api-client`, and the `useCockpit` switch in `score.tsx`. Mobile web (<1024) keeps working from `apps/mobile` but is no longer deployed anywhere (D5).

### 8.5 Refined Step 2 estimate and new risks

The §7 figure was **~2–3 weeks**. With the scorecard package, auth, test migration and the build fix it is:

| Task | Estimate |
|---|---|
| Scaffold `apps/cockpit` (Expo web, router, NativeWind, monorepo Metro config, `flatten-web-assets`, Jest) | 2 days |
| Move cockpit routes: root layout, index, login, forced-password-change, broadcast-home, score, not-found; cockpit header | 2–3 days |
| `packages/ui`: primitives + `@acc/theme` tokens + Tailwind preset; repoint both apps | 4–5 days |
| Shared dialogs + `useScoringSheets` as a package with sheet/modal presentation (D1 a) | 3–4 days (b: 6–8) |
| Scorecard package (mobile components) + repoint mobile (D4) | 3–4 days |
| Auth core to a package (storage / push injected), cockpit `configure-api-client` | 2 days |
| R4: cockpit `requestBowlerPick` → Next Bowler dialog | 0.5 day |
| Characterization tests: cockpit-mode harness in `apps/cockpit`, mobile harness drops the viewport switch | 2–3 days |
| Strip cockpit/Electron code out of `apps/mobile` | 1–2 days |
| Deploy: point the `asc-cockpit` Netlify site at `apps/cockpit` (same site, same origin), dependency-building build command, `/download` page, CORS check | 1–2 days |
| Regression: Electron + browser cockpit, mobile iOS/Android/web | 3 days |
| **Step 2 total** | **~23–31 days ≈ 4.5–6 weeks** (one developer) |

Doing only the dialogs + R4 first (about 4 days) removes the most painful coupling (per-mode switches inside shared sheets) without the rest.

| # | Risk | Mitigation |
|---|---|---|
| R14 | ~~`asc-cockpit` Netlify build doesn't build `@acc/theme` / `@acc/api-client` / `@acc/scoring` (dist is git-ignored) → next deploy fails~~ | **Fixed (2.0):** `pnpm --filter '@acc/mobile^...' run build` before `export:web`. `apps/cockpit` needs the same pattern |
| R15 | NativeWind classes inside `packages/ui` are purged unless each app's Tailwind `content` includes the package source | Shared preset + `content` entry in both apps; a visual check in both. **2a-1:** mobile `content` lists both packages; visual check still pending |
| R16 | Characterization tests drive cockpit mode by mocking viewport width on the mobile route; splitting the route breaks that harness | Port the harness to `apps/cockpit` before deleting the mobile cockpit branch; keep the 163 expectations unchanged |
| R17 | Changing the cockpit's origin would log every operator out (session in `localStorage`) and need a new CORS entry (R9) | Keep `asc-cockpit.netlify.app`; only the site's build/publish settings change |
| R18 | The `asc-cockpit` site doubles as an unadvertised mobile web app; Step 2 removes it | Accepted: mobile-web hosting retired (D5) |
| R19 | Shared dialogs with two presentations can drift in layout (one shell gets fixes, the other doesn't) | One body component per dialog, shells only differ in container; test both presentations |
| R20 | Real Railway `CORS_ORIGINS` value unknown (examples updated in 2.0 to all four origins) | Verify Railway matches `.env.production.example` |

---

## 9. Step 2b: `apps/cockpit`, and readiness for 2c

### 9.1 Local dev and deploy

- `pnpm dev:cockpit` (port 8086) uses `apps/cockpit/.env` (git-ignored); `pnpm dev:cockpit:local` writes a marked `.env.local` pointing at the practice API and removes it on exit. ASC Broadcast dev defaults to `http://localhost:8086` (`ASC_COCKPIT_URL` overrides).
- `apps/cockpit/netlify.toml`: builds `@acc/cockpit^...` then `export:web`, publishes `apps/cockpit/dist`, production API + overlay URLs, `/` → `/download/index.html` (forced), `/*` → SPA, same security headers as mobile.
- Preview site **`asc-cockpit-preview`** (manual deploys only, no repo link): `https://asc-cockpit-preview.netlify.app`. Needs that origin in Railway `CORS_ORIGINS` while it exists.

### 9.2 Decisions (2b)

| # | Decision |
|---|---|
| E1 | Download page kept at `/` exactly as before (copied to `apps/cockpit/public/download`); its footer link reads "Sign in to the scoring cockpit" → `/login`. Signed-in home stays `/broadcast-home` (Electron) / `/matches` (browser) |
| E2 | Login keys unchanged (`acc.accessToken`, `acc.refreshToken`, `acc.authUser`; one definition in `@acc/api-client` `session.ts`), so sessions survive the switch. No migration needed |
| E3 | "Remember me on this computer" (browser only; hidden in Electron as before): same keys `acc.rememberMe` / `acc.rememberedMobile`, prefills the number, sends `rememberMe` to the API (longer refresh idle window, as before). New: unchecked keeps tokens in `sessionStorage`, checked in `localStorage`; reads check both, so old-site sessions keep working. Electron always uses `localStorage` |
| E4 | Forgot password → OTP → reset password: same API flow as mobile, browser only (link hidden in Electron as before) |
| E5 | Old mobile-web paths (`admin`, `captain`, `center-sevak`, `club-manager`, `home`, `tournaments`, `registrations`, `signup`, `guest`, `matches/<id>` except `/score`, plus `participation-polls`, `stats`, `edit-profile`, `forced-password-change`, `geofence-poc`) go to `/broadcast-home` (Electron) / `/matches` (browser), or `/login` when signed out — done in the app's not-found screen (`lib/legacy-paths.ts`); Netlify's SPA fallback already serves them. Other unknown paths show "Page not found" |
| E6 | No service worker on the old site and HTML is `max-age=0, must-revalidate`, so nothing to unregister |

### 9.3 Rollback facts for 2c (read 2026-12-20, before switching)

| `asc-cockpit` setting | Value today |
|---|---|
| Published deploy | `6b287d1e605dd576fe0ce22b` (commit `b8e7d13`, 2026-12-21 01:15 UTC; re-read just before the 2c switch, the earlier `6b28602ac88fc172d25e2f11` is superseded) |
| Repo / branch | `github.com/Vivek9494/ACC`, `main`, auto-builds on push |
| Base directory | empty (repo root) |
| Package directory | `apps/mobile` (so Netlify reads `apps/mobile/netlify.toml`) |
| Build command | from `apps/mobile/netlify.toml` (UI field: `pnpm --filter @acc/types build && pnpm --filter @acc/mobile run export:web`) |
| Publish directory | `dist` under the package directory (`apps/mobile/dist`) |
| Env | in `apps/mobile/netlify.toml` (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_OVERLAY_URL`, `SECRETS_SCAN_OMIT_PATHS`); no UI env vars |

**Rollback:** Netlify → asc-cockpit → Deploys → `6b287d1e605dd576fe0ce22b` → "Publish deploy" (instant). Then set Package directory back to `apps/mobile` so the next push builds the mobile export again.

### 9.4 Tests moved / edited (2b)

- Moved unchanged: `cockpit-dialogs-focus.web`, `modal-shell-keyboard.web`, `modal-keyboard`, `cockpit-stats`, `ball-by-ball-cells`.
- Copied cockpit-mode cases of `score-conflict`, `score-deliveries`, `score-overs-innings`, `score-wickets` onto a cockpit-only harness (same driver API, same probe names). Edits: mobile-only blocks and the mobile sheet `presentCount` checks removed; ternaries reduced to the cockpit branch; `WicketFlowType` from `@acc/scoring-ui`; **"target reached" now expects no `router.replace`** (the cockpit stays on the score page, §9 route decision).
- New: `remember-me.web` (storage switch, old keys), `legacy-paths`.

### 9.5 Ready for 2c

- Ready: download page, remember-me, forgot password, old-path redirects, rollback facts above, `apps/cockpit/netlify.toml`.
- 2c switch = on `asc-cockpit`: Package directory `apps/mobile` → `apps/cockpit` (base stays empty; the toml supplies command, publish dir and env). Same domain, so Electron, OBS and CORS are unchanged.
- Before 2c: local full pass and the preview check against production (§9.6).
- Leftovers: the mobile cockpit code and its dual-mode tests stay in `apps/mobile` until 2c is confirmed; `text-[12px]` type-scale warnings copied into the cockpit; Expo patch versions behind the recommended ones (both apps, kept equal on purpose).

### 9.6 2b checks

| Check | Status |
|---|---|
| Tests / typecheck / lint | pass (cockpit 140 tests; lint 226 errors, unchanged) |
| Preview against production (admin login + home) | pass (2026-12-20): team-login protection turned off, preview origin added to Railway `CORS_ORIGINS` and applied; admin login and home page load against production (read-only, no scoring) |
| Local full pass (practice match) | pass: forced password change, remember-me, forgot password page, old-path redirects, home, every extra and wicket type, More options, catch drop, undo, Next Bowler, chase to result, keyboard (focus, Enter, Esc), no console errors, Montserrat loads |
| Sizes 1366×768 / 1440×900 / 1920×1080 | pass after the 2b fixes (below). Keypad (28px keys) ends at 702 / 756 / 677px, status bar at 744 / 876 / 1056 |
| Ball by Ball at 1366 / 1440 / 1920 | pass: no sideways scroll (403/403, 422/422, 566/566), all 7 columns, 12px text |

- **2b fixes (after the local pass; the frame was the same as the old mobile cockpit):**
  - Frame: the panel area was `overflow: hidden`, so a too-tall left column was cut off silently and the bottom band was unreachable at 768px. It is now a vertical `ScrollView` (fills the window when it fits, scrolls when it doesn't). Compact mode at ≤ 800px tall: 4px gaps, tighter panel/keypad padding; keys stay 28px (user decision: 40px keys can't fit at 768).
  - Ball by Ball: fixed columns # 34 / R 28 / Extras 60 / Wkt 38 / Video 48, 4px cell padding, headers truncate instead of widening the table; Video is an icon-only 32px control labelled "Watch clip of ball 3.4" / "No clip for ball 3.4"; short runs show "sr"; drop rows read "<batter> dropped by <fielder>".
  - THIS OVER: 12px chips from timeline entries ("1 sr", drop tooltip names the fielder); fade + ‹ › when the row overflows.
  - Undo disabled once scoring isn't allowed (match completed); short-run dialog says "Runs completed" / "Runs credited"; Target reached dialog says "<team> reached the target of N — finish the innings to complete the match."; logout confirms use the destructive variant (focus on Cancel, Enter doesn't log out); Remember-me checkbox has `role=checkbox` + `aria-checked`.
  - `/tournaments` flash: not reproducible (signed in or out, "Page not found" never renders); a render test now pins it.
  - `apps/cockpit` `dev` builds its workspace dependencies first (`@acc/scoring` loads from `dist`; a stale build had hidden the Target reached text).
- **2b leftovers:** a new over that has only extras so far shows "—" in THIS OVER until its first legal ball (same as production); Undo isn't greyed at 0.0 before the first ball (pressing it does nothing); the Target reached dialog's default focus is "Finish innings" (a safe primary action, by the modal rules).

## 10. Step 2c: production switch (2026-12-20)

**Done.** `asc-cockpit.netlify.app` now builds `apps/cockpit` (package directory `apps/mobile` → `apps/cockpit`; same domain, so Electron, OBS and CORS are unchanged).

| Item | Value |
|---|---|
| Rollback deploy (old mobile-web build) | `6b287d1e605dd576fe0ce22b` (commit `b8e7d13`). Netlify → asc-cockpit → Deploys → that deploy → "Publish deploy", then set Package directory back to `apps/mobile` |
| First cockpit deploy attempt | `6b2884800d53b887f4c9492f`, failed (never published) |
| Live cockpit deploy | `6b28876561d412cd4fd4bb91` (commit `ff654fd`) |

- **Why the first build failed:** Netlify's secrets scan reads the whole repo and flagged the public Google Maps key in `apps/mobile/app.json`. `apps/cockpit/netlify.toml` now sets `SECRETS_SCAN_OMIT_PATHS = "apps/mobile/**"` (smart detection stays on). Remove it only when that key leaves the repo.
- **Verified on production:** all routes return the shell; bundle hash equals the clean local build; CORS allows the production origin; browser login and old-path redirects (user); Electron (`ASC_COCKPIT_URL=https://asc-cockpit.netlify.app pnpm dev:broadcast`) signs in as Club Manager and opens the scoring screen (user screenshot). No scoring writes were made by the agent.
- **Gotcha:** unpackaged `pnpm dev:broadcast` loads `http://localhost:8086`, not production; set `ASC_COCKPIT_URL` to test production.
- **Not verified:** OBS connection and overlays on production; API log check for platform=web/electron, version 1.1.0.
- **Cleanup:** preview origin removed from Railway `CORS_ORIGINS` (verified not allowed); `asc-cockpit-preview` Netlify site deleted.
- **Rollback after 2d:** `apps/mobile/netlify.toml` is gone, so only "Publish deploy" on `6b287d1e605dd576fe0ce22b` still works (instant, static files). Do **not** switch the package directory back to `apps/mobile`: that build would have no config. The mobile cockpit code removed in 2d also means a rebuilt old site is no longer possible from `main`.

## 11. Step 2d: mobile without the cockpit (2026-12-20)

**Step 2 complete.** `apps/mobile` is the iOS/Android app only; `apps/cockpit` is untouched (its web export hash is unchanged: `index-e303a979…`, same as production).

- **Scoring route:** `score.tsx` renders `MobileScoringScreen` only (route adapters, sheets, no mode switch). `useScoringSheets` always uses the 50 ms gorhom hand-off. The dialog wrapper modules export only the sheet presentations; `ConfirmSheetProvider` always renders `ConfirmSheet` (it is still the app-wide `ScoringModalHost`).
- **Deleted:** `components/scoring/cockpit/` (34 files), `CockpitScoringScreen`, `app/broadcast-home`, `lib/cockpit-environment`, `lib/desktop-layout`, `lib/asc-broadcast-bridge`, `types/asc-broadcast`, `lib/overlay-url`, keyboard shortcuts (`useScoringKeyboardShortcuts`, `scoring-keyboard-map`), the Electron branches in `_layout` / `login` / `forced-password-change` / `Select` / `configure-api-client` (platform header is now `ios` / `android` / `web`).
- **Mobile web (D5):** removed `apps/mobile/netlify.toml`, `export:web`, `scripts/flatten-web-assets.js`, `public/download` (served by `apps/cockpit`), the web favicon, the `app.json` `web` block, `TournamentLocationMap.web.tsx` and the `web` Jest project. Nothing needed the Expo web target, so it is gone (`expo start --web` no longer works for mobile). `pnpm dev:mobile:local` (practice API for the simulators) is unchanged.
- **Dependencies:** removed `react-native-web`, `react-dom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`. Mobile never had OBS/overlay/clip/keyboard libraries of its own. Removing any mobile dependency makes pnpm re-resolve an optional `supports-color` peer and duplicate `react-native` (tests fail, bundle grows); `pnpm dedupe` after the change fixes it. The re-link can also break Electron ("Electron failed to install correctly", or dyld "Electron Framework" not found): under Node 24 Electron's `install.js` stops partway through unzipping and exits 0. Fix: in `node_modules/.pnpm/electron@35.7.5/node_modules/electron`, `rm -rf dist && mkdir dist && ditto -x -k ~/Library/Caches/electron/<hash>/electron-v35.7.5-darwin-arm64.zip dist`, then write `Electron.app/Contents/MacOS/Electron` to `path.txt`.
- **iOS export** (`expo export --platform ios`): 3,042 → 3,007 modules; Hermes bundle 8.61 MB → 8.39 MB; export 19 MB → 18 MB.
- **Tests:** mobile 243 → 161. The characterization suites (`score-*.test.tsx`, smoke) run mobile only; the cockpit copies were already in `apps/cockpit/test/scoring`. Kept in mobile: `use-live-scoring.test.tsx` (the shared hook's End Over adapter path, tested nowhere else) and `scoring-dialogs-content.test.tsx` (shared dialog content, rendered through the modal shell because it needs no gorhom).
- **Stays on purpose:** the admin "Broadcast" message feature (`app/admin/broadcast`, `BroadcastBanner`, …) is an in-app announcement, unrelated to ASC Broadcast. Match details still show the match ID "for the OBS overlay" (admins copy it into ASC Broadcast).

**Remaining leftovers (after Step 2):**

- **Remove the legacy no-`deliveryId` undo path once the legacy-undo warning count reaches 0** (all clients ≥ 1.1.0; see 1c-2).
- `Platform.OS === 'web'` branches in mobile (11 files, e.g. `secure-storage`, `auth-context`) are now dead code.
- `SECRETS_SCAN_OMIT_PATHS = "apps/mobile/**"` in `apps/cockpit/netlify.toml` stays while the Maps key is in `apps/mobile/app.json`.
- Your local `apps/mobile/.env` may still set `EXPO_PUBLIC_OVERLAY_URL`; mobile ignores it.
- web-admin still uses its own fetch layer (not `@acc/api-client` scoring helpers).
- 2a leftovers still open: mid-over replacement bowler (Law 17.8), no `5B nb` row, LBW summary without the batter's name, `ConfirmModal` outside the host, `CockpitHeaderMenus` not on the host.
- 2b leftovers: THIS OVER shows "—" for an extras-only new over; Undo isn't greyed at 0.0; Expo patch versions behind recommended (both apps, kept equal).
- Not verified on production (2c): OBS connection and overlays; API log check for platform / version 1.1.0.
- R8: the Electron preload contract (`apps/cockpit` types vs `broadcast-desktop/src/panel-preload.js`) is still kept in step by hand.
