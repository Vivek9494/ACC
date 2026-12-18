# Cockpit / Mobile coupling map (Plan A — Step 0)

Originally a read-only survey (Step 0). Updated through Step **1f** (2026-12-18):

- **1b** — dead dialogs removed; §2 / §6 / R7 / R10.
- **1c** — end-of-over aligned (ball saved first); cockpit no-ball + byes/LB; Electron always cockpit + `minWidth` 1024; Retry shares post-save prompts with first save. R1 / R2 resolved; R3 mitigated for Electron.
- **1c-2** — behaviour fixes from characterization: targeted undo + conflict re-ask; Retry rebuilds crease from fresh live state; next-batter conflict clears optimistic pick; undo first ball restores openers; one mobile prompt at a time; retired-hurt before ball 1 → incoming; catch no longer uses crossed/promoteSurvivor; mobile innings-end banner (`All out — runs/wkt (ov)` / Target reached / Innings complete). API undo: `deliveryId` must be last (else 409) / belong to innings (else 404); legacy omit-`deliveryId` still undoes last ball with version check + warn (`x-app-version` / `x-app-platform` via `@acc/api-client`). Mobile/cockpit app version **1.1.0** (`app.json` + ios `buildNumber` / android `versionCode`). **Remove the legacy no-`deliveryId` undo path once the legacy-undo warning count reaches 0 (all clients ≥ 1.1.0).**
- **1d** — data layer moved to `@acc/api-client` (`createApiClient` + fetch/session/live-socket/scoring helpers). Mobile boots via `configure-api-client.ts`. web-admin still uses its own fetch layer (identity headers only).
- **1e** — scoring brain extracted to `@acc/scoring` (`useLiveScoring` + pure prompts/writes/reducer, 36 unit tests). `score.tsx` 2,354 → **421 lines**: mode switch + adapters + shared dialog mounts. UI split into `MobileScoringScreen` / `CockpitScoringScreen`. No behaviour change: the 163 characterization tests pass with their files unchanged. Wicket flow constants (`WicketFlowType`, …) now live in `@acc/types`. **Step 1 complete.**
- **1f** — tidy-up, no behaviour change (the 163 characterization tests are unchanged). The five participants writes go through one `savePick` (R11). The dead batter suppress key is gone. Electron is checked once, in `lib/cockpit-environment.ts`. Sheet refs, open flags, the More hand-off and the end-innings auto-prompt moved to `useScoringSheets` (mobile). The package has no `SheetHandle` left. 18 `renderHook` tests for `useLiveScoring` in `test/scoring/use-live-scoring.test.tsx`. `WicketDismissalSheet` lint fixed.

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

- **R4:** cockpit `openBowlerPicker` off an over boundary still pushes the mobile `/select-bowler` route (inherits `requestBowlerPick`).
- **R6:** the shared sheets/dialogs (§2) are still mobile gorhom components mounted by `score.tsx` with the 50 ms hand-off, now owned by `useScoringSheets`. Step 2 needs them as a package or desktop modals.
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
| R6 | Shared dialogs are mobile bottom sheets (gorhom + 50 ms hand-off) | Open — refs/flags now in `useScoringSheets` (mobile), not the package; dialogs still in `apps/mobile` |
| R7 | ~~No client-side tests~~ | **Mitigated (1a–1f):** 163 characterization + 18 hook tests (mobile jest) + 35 `@acc/scoring` unit tests; still no E2E |
| R8 | Electron bridge contract duplicated by hand | Open |
| R9 | Auth drags native push; new cockpit domain logs everyone out | Open |
| R10 | ~~Dead dialog code~~ | **Resolved (1b)** |
| R11 | ~~Duplicated pick-write paths and prompt copy inside `score.tsx`~~ | **Resolved (1e + 1f):** prompt copy is one `scoringPrompt`; clip scheduling is one adapter; the five participants writes go through one `savePick` |
| R12 | ~~Stale undo / Retry / catch crossed~~ | **Resolved (1c-2):** undo sends `deliveryId` (409 if not last); Retry asks about new last ball; delivery Retry uses live crease; catch always new batter on strike |
| R13 | Legacy undo without `deliveryId` | **Compat kept:** warn with `x-app-version` / `x-app-platform`. **Remove when warning count is 0 (all clients ≥ 1.1.0).** |
