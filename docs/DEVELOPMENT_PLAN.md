# PROJECT ECLIPSE - Development Plan

## Delivery approach

Build a compact, locally playable vertical slice before broadening the game. Android landscape is the primary target; desktop keyboard controls remain useful for development. The long-term direction is online multiplayer, but the current slice does not include networking or accounts. Each stage ends with a reviewable result and explicit acceptance checks. Visual features are not accepted solely because the TypeScript build passes: load them in a browser, inspect the result, and play the relevant interaction.

The proposed slice uses one original environment, one Berserker, one basic enemy, one boss, one reward, a minimal touch-friendly HUD, and a local save. It remains a single-player milestone within the larger multiplayer vision. Berserker is the recommended first class because it validates movement and melee combat with fewer systems than ranged or elemental play. Confirm or change that choice during Stage 0.

Dependencies below are actual prerequisites, not just sequence numbers. Stages may overlap only when their inputs and validation targets are stable.

**Current status:** Stage 1 and the Stage 2 arena implementation are complete. Alternate-ratio screenshot review remains open. The current approved task is the Mobile Controls Foundation below, before Stage 3. The user reports Android Chrome loads in portrait and landscape at approximately 90-120 FPS; this report is not an independently recorded benchmark, and the device model is not yet documented.

## Stage 0 - Preproduction and scope approval

**Deliverables**

- Confirm the first hero, encounter size, target session length, Android landscape target, and intended browser/runtime approach.
- Confirm 16:9 reference and alternate aspect ratios, representative low-end and mid-range Android test devices, and safe-area expectations.
- Agree on an original setting, mood references, responsive camera behavior, touch-control layout, and a small set of visual acceptance criteria.
- Create a visual mood/reference board for camera, lighting, palette, materials, silhouettes, mobile HUD, and touch controls; review and approve it before implementation.
- Inventory available free asset tools and permitted asset sources; set a zero-cost rule and license-recording process.
- Confirm Vite localhost as the development launch method. Defer the choice between mobile browser, installable PWA, native wrapper, and store release until requirements are known. Single-HTML packaging remains optional and is not the assumed Android delivery route.
- Record risks, open decisions, and what will explicitly not be built in the first slice.

**Dependencies:** None.

**Testing / acceptance**

- Review and approve this scope before gameplay implementation.
- Review and approve the actual mood/reference board; check that it communicates camera, contrast, atmosphere, and combat pacing without using copied game assets or designs.
- Verify that the proposed scope fits Windows 10 / 8 GB RAM for development, Android device constraints for testing, and the no-paid-service constraint.
- Capture the approved board or its final reviewed layout as Stage 0 visual evidence.

## Stage 1 - Rendering and keyboard-input foundation — completed

**Deliverables**

- Replace the starter screen with a minimal Three.js scene, responsive canvas, and simple controllable proxy character. **Completed.**
- Establish renderer quality limits, a basic dark-fantasy lighting/color test, and the proposed elevated follow camera.
- Add the initial keyboard/mouse action mapping, proxy movement, safe focus/release behavior, resize handling, and a lightweight debug readout. **Completed.**
- Keep the scene intentionally simple; do not add full combat systems yet.

**Dependencies:** Stage 0 approved mood/reference board and camera, viewport, and quality decisions.

**Testing / acceptance**

- Run the existing TypeScript/build command and load the page through Vite localhost in a browser.
- At 1280x720, inspect the real rendered scene and confirm the proxy remains visible and controllable.
- Test movement input press/release, focus loss and return, resize, and clean startup with no relevant console errors.
- Capture and review a Stage 1 screenshot before environment detail is added.
- Record measured frame rate and test conditions on the actual development computer; target at least 30 FPS without claiming a guarantee.
- Stage 1 completion preserves keyboard controls as a desktop development path; it does not count as Android or touch-input verification.

## Stage 2 - Mobile-friendly environment and world building — current approved stage

**Deliverables**

- Build and refine one compact, bounded dark-fantasy arena from lightweight procedural geometry. Preserve Stage 1 movement, keyboard input, and follow-camera behavior.
- Keep a clear playable area, explicit world bounds, collision-bearing walls/obstacles, and restrained atmospheric lighting. Keep visual detail readable at mobile landscape camera distance.
- Adapt camera framing and playable-space composition for 16:9 and wider/narrower landscape ratios without changing the existing desktop keyboard path.
- Establish and profile a mobile performance budget: repeated geometry/material reuse, modest texture sizes, limited draw calls, few dynamic lights, no expensive real-time shadows, and restrained particles/post-processing.
- Prepare the visual layout for later touch controls: keep the combat area readable behind left-side movement and right-side action overlays; do not put required navigation or encounter objects under control zones.

**Current implementation and performance evidence**

- The procedural arena, world bounds, obstacle collision, and following camera are implemented.
- A rotated broken-wall cap placement was corrected to align with its wall segment. The shrine collision footprint now matches its 3.9x2.72 stone plinth. Environment geometry remains procedural and instanced; no physics package or external assets were added.
- Aspect-aware camera framing, `viewport-fit=cover`, and safe-area-aware overlay spacing are implemented. Live Vite browser checks at 1280x720, 960x432 (20:9), 800x600 (4:3), and 720x450 (16:10) kept the player projected within 0.009 NDC units of vertical center and centered horizontally. Canvas backing sizes matched the 0.85 scale: 1088x612, 816x367, 680x510, and 612x382 respectively; nonzero draw/triangle counts confirmed the renderer remained active. Physical Android aspect-ratio and cutout behavior remain unverified.
- Live movement and collision checks: keyboard W moved the proxy and a simulated window blur cleared input and returned movement speed to zero. Four diagonal runs stopped at the four expected corners (player-center limits x=±12.7, z=±11.7). Minimum measured clearances were 1.18 from the tested pillar (pillar radius 0.78 + player radius 0.4), 0.40 from the tested wall box, and 0.40 from the shrine plinth. These tests did not detect tunnelling or boundary escape.
- Current screenshot attempts could not produce valid evidence: the Playwright file capture was all-black even while viewport/canvas and live renderer checks passed; the screenshot tool returned a collapsed 377x2 strip. Invalid captures were removed. The existing valid 1280x720 [arena overview](./stage-2-arena-overview.png) and [arena detail](./stage-2-arena-detail.png) remain available, but no current capture for any of the four requested ratios was retained. Visual cutoff/readability review at the alternate ratios therefore remains open.
- **Controlled desktop-browser results (not Android benchmarks):** Windows 10; VS Code embedded Chromium 150; Intel HD Graphics 4000; WebGL 2; 1280x720 viewport; DPR 1; internal render resolution 1088x612. The page remained visible and focused, with no focus or visibility changes during either sample. After a one-second settling period, direct requestAnimationFrame counts ran for 10.014 seconds at each location:

  | Location | Average FPS | One-second min–max | Draw calls | Triangles |
  |---|---:|---:|---:|---:|
  | Spawn | 48.43 | 39–50 | 28 | 7,018 |
  | Near shrine | 49.73 | 49–50 | 29 | 7,054 |

- The previous 24.9 / 22.5 FPS readings were not reproducible under these controlled conditions. These results meet the 30 FPS desktop reference in this test, but do not verify Android performance. The Android target remains at least 30 FPS on agreed supported hardware; keep that acceptance gate open until physical-device tests are recorded.

**Additional Stage 2 desktop sample (not an Android benchmark)**

- Measured after the environment alignment fix at 1280x720, DPR 1, 1088x612 internal resolution, on Windows 10 / VS Code Chromium 150 / Intel HD Graphics 4000 / WebGL 2. The page was visible and focused; each sample followed a one-second settling period and used direct `requestAnimationFrame` counts for approximately 10.034 seconds. The later shrine footprint correction affects collision data only, not rendered geometry.

  | Location | Average FPS | One-second min–max | Draw calls | Triangles |
  |---|---:|---:|---:|---:|
  | Spawn | 48.94 | 42–50 | 28 | 7,018 |
  | Near shrine | 45.55 | 28–50 | 29 | 7,054 |

- Versus the accepted Stage 1 desktop reference, spawn was 0.51 FPS higher and near-shrine average was 4.18 FPS lower. One near-shrine one-second bucket reached 28 FPS; the average remained above 30 FPS. A later attempted repeat was excluded because the embedded page had become hidden and reverted to 377x2. Treat this as a desktop sample with frame-time variability, not an Android result or a performance guarantee.

**Dependencies:** Stage 1 renderer, camera, input foundation, and controllable proxy.

**Testing / acceptance**

- Review static screenshots at 16:9 and at least one wider or narrower landscape aspect ratio for composition, camera framing, and mobile readability.
- At 1280x720, navigate the complete graybox with the proxy; verify boundaries and obstacles do not trap or obscure it.
- Test landscape resize and safe-area layout behavior in a browser; confirm key scene content remains visible and the playable space leaves room for future touch controls.
- Preserve the controlled desktop benchmark conditions when repeating browser tests; record visibility/focus, viewport, render resolution, duration, frame rate, draw calls, and triangles.
- Test on at least one agreed low-end and one mid-range physical Android device when available. Record device model, Android/browser version, viewport, render scale, sustained FPS, memory behavior, and visual issues. Until then, explicitly report Android performance as unverified.
- Confirm the scene is original and does not recreate a recognizable map or landmark.
- Capture and review Stage 2 screenshots from the intended gameplay camera at the reference and alternate landscape ratios.

## Mobile Controls Foundation - current approved task, before Stage 3

**Deliverables**

- Add a safe-area-aware virtual joystick and right-side basic-attack plus four skill-intent buttons. Preserve keyboard movement and desktop development.
- Use Pointer Events, pointer capture, pointer IDs, cancellation/lost-capture handling, and focus/visibility cleanup so joystick, attack, and skill inputs remain independent during multitouch.
- Share normalized movement input with the existing camera-relative movement path. Releasing or cancelling the joystick must immediately clear its movement vector.
- Expose a typed action-intent interface for attack and four skill slots, plus a cooldown-display API through the running-game interface for future gameplay systems to drive.
- Keep actions visibly marked as input-only while no combat/skill system exists. Do not invent attack effects, damage, resource costs, or cooldown durations; cooldown visuals remain unset until provided by gameplay.
- Keep controls out of the central play area, respect safe-area insets, prevent touch scrolling/zoom gestures over the game, and preserve portrait layout compatibility.

**Dependencies:** Stage 1 keyboard/input and movement foundation; Stage 2 camera, arena, and safe-area layout.

**Testing / acceptance**

- Build with the existing project command and load the actual Vite page in a browser.
- Test joystick drag in all directions, diagonal normalization, release, pointer cancellation, lost focus, and dragging outside the joystick area.
- Test keyboard movement alongside touch action input. Verify two independent pointer IDs can hold movement and an action simultaneously without clearing or overwriting each other.
- Confirm each action button has press/release feedback and that the cooldown API only displays supplied progress; no gameplay action is simulated.
- Inspect portrait and landscape layouts at narrow and wide aspect ratios; verify safe-area spacing and that controls do not cover the center play area or trigger page scroll/zoom.
- Capture and review browser screenshots for desktop, narrow landscape, and portrait layouts. Record physical Android device/version and actual touch results only when tested on device.
- Do not begin Stage 3 player/combat implementation as part of this task.

**Implementation validation**

- `npm run build` succeeds. Vite reports the existing production JavaScript bundle exceeds 500 kB; this is a build warning, not a failure.
- In the live Vite browser, the canvas matched 1280x720, 960x432, and 390x844 viewport checks. Touch controls were visible at 720x450 and in portrait; at 960x432 the desktop browser reported a fine pointer, so that check did not exercise the coarse-pointer mobile rule. Physical Android landscape layout remains unverified.
- At 720x450, keyboard W and joystick input were held together; movement continued, and releasing both immediately returned movement speed and joystick input to zero. Pressing attack while holding keyboard movement set only the attack intent; releasing it cleared the intent. All four skill buttons also passed press/release state checks.
- Pointer-event simulation with independent IDs held joystick movement and attack together; cancelling the joystick cleared only movement, and releasing attack cleared only attack. A joystick drag beyond its control area was clamped to unit magnitude, and a simulated window blur cleared movement and all action inputs.
- The pointer-ID checks used synthetic Pointer Events with pointer capture mocked, so they verify input-state independence but do not prove native Android multitouch delivery. Keyboard and mouse-driven pointer interactions were exercised in the integrated browser; physical Android touch, safe-area/cutout behavior, page-gesture suppression, and Android performance remain unverified.
- Attack and four skill buttons expose input intent only. No combat/skill gameplay, damage, cooldown duration, resource cost, or effect was added; the cooldown display has no active gameplay source yet.

## Stage 3 - Playable hero and combat foundation

**Deliverables**

- Implement player state and ground-plane movement independently of the visible mesh where practical.
- Add one playable Berserker placeholder, facing/aim behavior, basic movement, dodge, health/resource, and exactly one active combat ability.
- Add the hero's basic attack action and its timing/facing feedback; use a test harness rather than a live enemy until Stage 4.
- Do not add Sorcerer or Shadow Ranger gameplay, class selection, or additional active abilities to the first slice.
- Consume the Mobile Controls Foundation's movement and action-intent interfaces when implementing actual gameplay actions.
- Implement only the first playable hero's movement, dodge, health/resource, and one active combat ability. Keep the four touch skill slots compatible; leave unimplemented slots visibly unavailable rather than fabricating effects.
- Make the follow camera and HUD layout responsive across the agreed landscape aspect ratios; preserve the desktop keyboard path.
- Use procedural poses or simple animation placeholders with clear anticipation, active frames, and recovery.
- Add basic player debug state and a focused character showcase/test mode if useful.

**Dependencies:** Stage 2 playable ground, collision, and camera; Mobile Controls Foundation's input contract.

**Testing / acceptance**

- Test movement speed and diagonal normalization, turning, attack range/facing, ability resource cost, dodge direction, and recovery.
- Verify keyboard release/focus behavior and touch pointer cancellation; test joystick movement while pressing each right-side action control and test simultaneous independent touches.
- Check that controls remain separated, reachable, and within safe areas on 16:9 and alternate landscape sizes; verify targets are comfortably sized and text is readable.
- At 1280x720, inspect character proportions and capture screenshots of idle, movement, attack, and dodge states. Also capture actual Android screenshots when devices are available; do not use desktop emulation as proof of device behavior.
- Confirm that disabling/replacing presentation meshes does not corrupt core player state.
- Record actual frame rate on desktop and on physical Android test devices; do not claim Android performance before device testing.

## Stage 4 - Basic enemy and combat loop

**Deliverables**

- Add one original basic enemy with approach, telegraph, attack, recovery, hit/stagger, and defeat states.
- Implement health/damage, simple collision/separation, readable hit feedback, and a small encounter group.
- Add basic health/resource HUD sufficient to play the encounter.
- Wire the right-side basic attack, dodge, and active skill touch buttons to the shared gameplay actions. Preserve keyboard/mouse mappings.
- Keep the encounter to one basic enemy type and a small, bounded group; tune enemy count and attack cadence for readability.

**Dependencies:** Stage 3 player attack, dodge, and health; Stage 2 arena collision.

**Testing / acceptance**

- Play the encounter repeatedly using movement, attacks, ability, and dodge; verify damage and resource values match visible feedback.
- Confirm enemy warnings precede damaging attacks and the player can respond.
- Check that hits originate at plausible contact/range and that enemies do not attack simultaneously in an unreadable pile-up.
- Test edge cases: defeat at the arena boundary, enemy defeat during an attack, and player defeat/reset.
- Capture and review screenshots of enemy approach, attack telegraph, hit feedback, and defeat at 1280x720. Record measured performance with the encounter active.
- Review touch HUD placement and combat readability at 16:9 and alternate landscape ratios; test simultaneous movement and combat input on a physical Android device when available.

## Stage 5 - Boss encounter and reward

**Deliverables**

- Add one visually distinct, original boss with only 2-3 attacks and explicit telegraph/attack/recovery states.
- Build an encounter start, victory/defeat flow, boss health display, and one basic reward.
- Keep boss logic separate from visual effects and presentation.

**Dependencies:** Stage 4 damage, enemy state conventions, HUD, and stable arena.

**Testing / acceptance**

- Play the full encounter from start to victory and from start to defeat.
- Verify each boss attack has a legible warning, a fair response window, and correct hit regions.
- Confirm boss/player damage, health bars, encounter transitions, reward granting, and arena boundaries remain consistent.
- Capture and review screenshots of each boss telegraph, attack, hit response, victory, and reward at 1280x720; play at normal speed and tune effects that hide telegraphs or the player.
- Capture boss and reward views at 16:9 and an alternate landscape ratio; test the complete encounter on physical Android hardware when available.
- Record actual performance during the encounter on each available target. Keep lights, shadows, post-processing, and active enemies limited to meet the 30 FPS target where possible, and report misses honestly.

## Stage 6 - Persistence and complete slice loop

**Deliverables**

- Add versioned IndexedDB save/load behind a persistence service.
- Persist only slice-appropriate state: completion/checkpoint, the single hero's reward/progression, and agreed settings.
- Add safe save points, load/reset behavior, and clear save failure or invalid-data feedback.
- Complete the entry, encounter, reward, save, reload, and return-to-play loop.
- Keep the initial save local and independent of accounts or network access. Preserve the persistence boundary for possible future server synchronization, but do not add cloud saves in this slice.

**Dependencies:** Stage 5 completion/reward state and stable progression fields.

**Testing / acceptance**

- Complete the slice, reload the browser, and verify expected state is restored.
- Test a new save, existing save, reset confirmation, missing IndexedDB/unavailable storage, and malformed or older-version data.
- Verify saves are not written every frame and no network request is required.
- Test IndexedDB save, reload, and reset through Vite localhost in Chrome or Edge; record which browser/version was used.
- Test the mobile browser save flow on physical Android hardware as well as desktop; record browser/version and any storage restrictions.
- Capture screenshots of the initial state, saved/completed state, restored state, reset confirmation, and any visible save error state.
- Report persistence as browser-tested only for the browsers actually checked.

## Stage 7 - UI, audio, and first-slice polish

**Deliverables**

- Replace temporary bars and prompts with the agreed HUD/menu presentation; show health, resource, abilities, boss state, and reward feedback.
- Finalize safe-area-aware Android landscape HUD placement, readable text, comfortably sized touch targets, and responsive layouts for 16:9 and alternate aspect ratios.
- Add a restrained original audio set: basic ambience, attacks, impacts, enemy warnings, and reward cue.
- Tune readability, pacing, color contrast, feedback, and low-quality rendering options.
- Produce a short test checklist and list unresolved issues.

**Dependencies:** Stages 4-6 stable gameplay states, saved settings model if audio settings are persisted.

**Testing / acceptance**

- Play the complete loop with sound on and muted; verify master/music/effects behavior as implemented.
- Check that audio does not drown out combat warnings and that repeated sounds do not become fatiguing.
- On mobile browsers, test audio start after user interaction, mute/unavailable behavior, and return from backgrounding.
- Test HUD legibility at 1280x720 and on physical Android landscape screens; check notches/safe areas, touch targets, alternate aspect ratios, and that visual effects do not obscure combat.
- Re-test the full slice after tuning; record visual/audio observations separately from build/type-check results.
- Capture final desktop and Android presentation screenshots and review the complete game in-browser. Record measured performance on each tested device.

## Stage 8 - Mobile readiness and distribution

**Deliverables**

- Produce a normal Vite production build and document how to run it; Vite localhost remains the development launch method.
- Validate the agreed Android browser/PWA/native-wrapper approach only after that delivery choice is approved. Do not assume a store release or add paid services.
- Treat single-HTML distribution as optional later work, not the primary mobile delivery route. If pursued, adapt and validate packaging for the TypeScript/Vite entry and local assets without compromising IndexedDB save/load.
- Keep the development source modular; generated distribution output must not become the source of truth.

**Dependencies:** Stages 1-7; final asset inventory and delivery target.

**Testing / acceptance**

- Test the production build in desktop and Android browsers, including all local assets and save behavior.
- Capture landscape screenshots on actual Android devices at 16:9 and a different aspect ratio; replay the complete slice, including save/load.
- Verify stable 30 FPS on the agreed low-end and mid-range devices over a sustained session; record device/browser, resolution/render scale, frame rate, memory, and thermal observations. If the target is missed, report it and keep performance acceptance open.
- For an optional single-file build, verify it opens as intended, has no external runtime dependencies or network requests, and completes a full encounter after opening.
- Compare packaged behavior with the Vite localhost build, especially animations, audio, and IndexedDB origin behavior. If save reliability is worse or ambiguous, do not treat single-file packaging as supported.
- Do not add packaging dependencies or use a paid service without separate approval; check all asset licenses and final output size.

## Stage 9 - Online architecture feasibility — future, separately approved

This is a planning gate after the local slice and mobile validation, not authorization to start networking.

**Deliverables**

- Define account/authentication boundaries, server-authoritative gameplay and progression, player synchronization, persistence/database needs, and anti-cheat validation.
- Compare a minimal self-hosted development setup with operational requirements and realistic recurring costs. Keep the design vendor-neutral until budget and deployment needs are approved.
- Document which local systems can be retained and which require authoritative server counterparts. Do not build accounts, networking, databases, or server deployment as part of this stage without a separate implementation approval.

**Dependencies:** Stages 1-8 reviewed; a separate scope, security, and hosting-budget decision from the project owner.

**Testing / acceptance**

- Review architecture, data ownership, threat model, privacy, deployment, backup, and operating-cost decisions before any multiplayer implementation.
- Do not claim online readiness or anti-cheat effectiveness from a design document alone.

## Cross-stage engineering and release gates

- Use existing TypeScript, Three.js, and Vite dependencies first. Avoid dependency changes until a concrete need is demonstrated and approved.
- Maintain a small issue list that separates verified behavior, build-only checks, and unverified assumptions.
- Keep scope small enough to profile on the Windows 10 / 8 GB RAM development machine and agreed low-end/mid-range Android devices. Use 1280x720 as a reference and target at least 30 FPS on physical Android hardware; record results and conditions, not guarantees.
- Use lightweight procedural geometry and limit active enemies, shadows, lights, and post-processing.
- Every stage must preserve existing work and produce a browser-visible artifact with screenshot evidence where visual output is relevant.
- Test landscape safe areas, alternate aspect ratios, and touch interaction at the stages where those systems are introduced.
- No stage authorizes work on all three classes, a large world, online networking, paid backend services, or production-quality asset creation unless that scope is separately approved.
- The first slice is one playable hero, one small arena, one basic enemy type, one boss with 2-3 attacks, basic movement/dodge/one active ability, basic health/resource HUD, one reward, local save/load, and approximately 5-10 minutes of gameplay. Procedural placeholders are sufficient to complete it.

## Technical decisions still requiring confirmation

- Android delivery target: mobile browser only, installable PWA, native wrapper, or a later store release. Keep Vite localhost for development in the meantime.
- Minimum Android OS/browser and the exact low-end and mid-range physical devices used for acceptance testing.
- Portrait handling: whether to show a landscape-rotation prompt or use an approved orientation lock in the eventual Android delivery target.
- Whether future accounts and cross-device progression require online save synchronization; the current slice remains local-only.
- For a separately approved multiplayer phase: transport/protocol, authentication provider, server/database design, hosting, security operations, and recurring budget. None is selected or implemented now.

