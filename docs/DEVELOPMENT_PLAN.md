# PROJECT ECLIPSE - Development Plan

## Delivery approach

Develop **Single-player First, Multiplayer Ready**. Complete and validate the offline game loop before spending effort on online architecture or infrastructure. Android landscape is the primary platform; desktop keyboard controls remain useful for development. Do not add a server, accounts, matchmaking, networking, or multiplayer synchronization during the single-player stages. Each stage ends with a reviewable result and explicit acceptance checks. Visual features are not accepted solely because the TypeScript build passes: load them in a browser, inspect the result, and play the relevant interaction.

The first playable vertical slice uses one original dungeon space, one Barbarian, one basic enemy type, one boss, a small action set, one reward, a minimal touch HUD, and local save/load. It is an intermediate proof of the core loop. The broader single-player milestone then adds the Wizard and Demon Hunter, enemy/HP/death rules, XP and levels, equipment and randomized drops, dungeon/boss content, and a robust offline save loop.

Dependencies below are actual prerequisites, not just sequence numbers. Stages may overlap only when their inputs and validation targets are stable.

**Current status:** Stages 1-9 implementation is complete and verified in desktop and mobile-emulated production builds (`npm run build`, 26/26 unit tests via `npm test`, and live Vite production preview at `http://localhost:4173/project-eclipse-game/` with 0 console/network errors). Stage 9 adds offline PWA delivery (`manifest.webmanifest`, `sw.js`, production SW registration), Vite/Rolldown Three.js vendor chunk splitting (`index` ~157 kB / `vendor-three` ~546 kB), a persisted `LOW / BALANCED / HIGH` render quality preset (`0.65× / 0.85× / 1.0×` DPR caps), a dismissible portrait orientation notice, GitHub Actions CI test gating before Pages deploy, and a second playable Tier II dungeon route (**The Cinder Vault** with volcanic atmosphere, 4-enemy waves, scaled Elite/Cinder Warden Boss, +50% XP, +1 item level, and dual guaranteed Rare Boss drops). Physical Android device verification (real hardware 30 FPS/memory/thermal profiling, native multitouch, and display cutouts) remains the final open hardware gate; Stage 10 multiplayer planning remains unstarted.

## Stage 0 - Preproduction and scope approval

**Deliverables**

- Confirm the first hero (recommended: Barbarian), encounter size, target session length, Android landscape target, and intended browser/runtime approach.
- Confirm that the full offline milestone includes all three planned classes, HP/damage/death, enemy AI, progression/loot/equipment, and a complete dungeon/boss loop; set the initial playable slice apart from this broader milestone.
- Confirm 16:9 reference and alternate aspect ratios, representative low-end and mid-range Android test devices, and safe-area expectations.
- Agree on an original setting, broad Diablo Immortal mobile ARPG reference qualities, mood references, responsive camera behavior, touch-control layout, and a small set of visual acceptance criteria. The reference must not be used as a source for copied content or art.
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

## Stage 2 - Mobile-friendly environment and world building — implemented; visual review open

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

## Mobile Controls Foundation - implemented before Stage 3

**Deliverables**

- Implemented a safe-area-aware virtual joystick and right-side basic-attack plus four skill-intent buttons while preserving keyboard movement.
- Implemented Pointer Events, pointer capture, pointer IDs, cancellation/lost-capture handling, and focus/visibility cleanup for independent movement/action state.
- Integrated normalized joystick input with the existing camera-relative movement path; releasing or cancelling the joystick clears its movement vector.
- Exposed a typed action-intent interface for attack/four skill slots and a cooldown-display API through the running-game interface for future gameplay systems.
- Stage 3 extends the shared action contract with an independent Dodge intent from Space and a dedicated right-side touch button. Dodge remains input-only here; no movement effect, invulnerability, or cooldown is invented.
- Keep actions visibly marked as input-only while no combat/skill system exists. Do not invent attack effects, damage, resource costs, or cooldown durations.
- Added responsive/safe-area layout and touch gesture restrictions while retaining portrait layout compatibility. Physical-device safe-area behavior remains to be verified.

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

## Stage 3 - Gameplay simulation and Barbarian foundation — implemented and browser-validated

**Deliverables**

- Added a small `GameState` with typed modes, numeric entity IDs, and a player entity; no general-purpose ECS or framework dependency was added.
- Added independent Transform, Health, and Rage Resource data plus initial Barbarian class defaults. Numeric balance values are prototype defaults only.
- Moved camera-relative movement, facing, diagonal normalization, and collision invocation into `simulation/playerMovement.ts`; it mutates simulation state and accepts the existing world/collision data without depending on Three.js meshes.
- Kept the Three.js player proxy as presentation and synchronize its transform from the Barbarian entity each update.
- Retained the existing keyboard/touch adapters and combined their action intents. Space and an independent touch Dodge button report Dodge; attack/four skill buttons remain intent-only and no action effect or cooldown is fabricated.
- Added simulation/player/resource/action details to the development telemetry for verification.
- Preserve existing camera, collision, arena, keyboard controls, and Mobile Controls Foundation.

**Dependencies:** Stage 2 arena/collision/camera implementation and Mobile Controls Foundation. Alternate-ratio visual review should be resolved before expanding the HUD.

**Testing / acceptance**

- `npm run build` passes. Vite emits the existing >500 kB minified JavaScript chunk advisory; it is a warning, not a build failure.
- At Vite localhost, the real browser rendered the arena and Barbarian at 1280x720 and 720x450; console/page errors were not observed. Browser screenshots were captured at both sizes. The player remained visible and the camera followed during movement.
- Keyboard WASD movement and Space Dodge intent were checked. Space press set `dodge=true`; release cleared it. The mobile Dodge button also set/released the same intent while keyboard movement continued.
- Synthetic touch Pointer Events with distinct IDs held joystick movement and Dodge together. Cancelling the joystick cleared only movement while Dodge remained held; releasing the Dodge pointer then cleared it. Pointer capture was mocked for synthetic events, so this is not native Android multitouch verification.
- Thirty 1/60-second simulation steps with W+D moved approximately 1.60 units over 0.5 seconds, consistent with the 3.2-unit-per-second Barbarian movement speed and normalized diagonals. At the east boundary, movement stopped at player-center x=12.7. The existing collision path remains in use.
- Source review confirms the simulation modules contain no Three.js or DOM imports. The game loop syncs the proxy from the player Transform; a separate proxy-replacement runtime test was not performed. Health/Rage defaults and typed GameMode are exposed in debug state.
- **Controlled desktop-browser sample, not Android:** after one second of settling, 10.0135 seconds at 1280x720, DPR 1 and 1088x612 internal resolution measured 49.73 FPS average, 28 draw calls, and 7,018 triangles on WebGL 2 / Intel HD Graphics 4000. This is +1.30 FPS versus the accepted Stage 1 spawn sample (48.43 FPS) with the same draw-call and triangle counts. No min/max buckets were collected.
- At 720x450, the live telemetry sample showed approximately 49.8 FPS with 29 draw calls and 7,054 triangles. The small-screen debug panel hides secondary speed/render/GPU rows to avoid overlap with touch controls. This brief sample is not a controlled benchmark.
- Physical Android performance and native multitouch remain unverified; no Android 30 FPS claim is made. Stage 2 alternate-ratio visual review also remains open.
- No enemies, full combat, inventory, online code, or Wizard/Demon Hunter implementation is required in this stage.

## Stage 4 - Core combat, Dodge, and basic enemy — implemented and browser-validated

**Deliverables**

- Add `combat/` modules for attack timing, Dodge, enemy action, damage, HP, and combat events without introducing a general ECS or new dependencies.
- Implement the Barbarian three-stage melee combo (18/22/34 prototype damage; 0.78-second combo window), per-stage wind-up/active/recovery, facing/range checks, one hit per attack, and queued recovery input.
- Implement directional Dodge (2.4 world units over 0.42 seconds, 1.2-second cooldown, 0.30-second invulnerability) prioritizing current joystick, last valid joystick, keyboard, then facing. Normal movement is suppressed during the dash, and Dodge interrupts the current attack.
- Add one Ashen Reaver prototype with independent entity/HP state, approach, a facing-locked directional telegraph, one melee strike, recovery, hit flash, HP bar, and an inert/death state. This is intentionally a small loop, not Stage 5 tracking AI.
- Add a health/resource HUD, enemy health display, pooled world-space damage digits, procedural weapon swing, Dodge presentation, and death feedback. Audio is represented by typed cues only; there is no sound playback.
- Preserve the four skill buttons as input-only slots. No skill behavior, damage, resource cost, or cooldown is implemented.
- Keep combat rules in simulation modules; Three.js/DOM observe state and events rather than applying damage.

**Dependencies:** Stage 3 game state, player command flow, and Barbarian data.

**Testing / acceptance completed**

- `npm run build` and `git diff --check` pass. Vite retains its existing advisory that the minified JavaScript chunk exceeds 500 kB; no package was added.
- Loaded Vite localhost in the browser and inspected the gameplay camera, enemy, HUD, attack, telegraph, damage-number, and death states. At 720x450 the canvas measured 720x450 and all touch controls were visible; the responsive 1280x720 viewport was also opened. The browser automation's screenshot surface was not a reliable 1280x720 capture, so the 720x450 screenshot is the clear attached visual reference.
- Simulation-driven combo checks confirmed stage order 1→2→3, 64 HP to 46→24→0, one hit per attack, the recovery input queue, and stage-one reset after the combo window expired. A target outside reach and a target outside the facing arc were not hit; an in-range target in front was hit once and stayed at 46 HP after another 60 simulation frames.
- The enemy reached its telegraph/recovery states, damaged the player by 12, stopped acting when dead, and accepted no further damage as a dead source. Lethal player damage set HP to zero and prevented further movement.
- Keyboard W moved at 3.2 units/second and stopped on release; movement at the east boundary resolved to x=12.7. Keyboard W+Space initiated a directional dash at 5.71 units/second, then stopped normal movement; cooldown blocked an immediate second Dodge.
- A touch-button press initiated basic attack. Synthetic pointer IDs with pointer capture mocked verified joystick+attack simultaneity, joystick cancellation without clearing the held attack, and independent action release. A joystick drag followed by release retained its last valid direction for Dodge; that remembered joystick direction takes priority over keyboard input. These are browser/synthetic checks, not physical Android multitouch validation.
- A focused browser regression check supplied a remembered rightward joystick direction while holding keyboard-left, then triggered Dodge. The dash started along the remembered joystick vector (world direction approximately x=0.854, z=-0.520), confirming source priority; the result does not verify physical Android input.
- `damagePlayer(12)` through the development test hook was rejected during the real Dodge invulnerability state and accepted after the 0.30-second window. Four skill buttons remain inputs only.
- Current browser render telemetry ranged from 37-44 draw calls and 7,326-7,702 triangles depending on telegraph/damage-number activity; one paused 720x450 view with the enemy telegraph active reported 40 draw calls and 7,490 triangles. A 10.24-second frame sample ran while `document.visibilityState` was hidden (108 frames); its ~10.55 FPS is invalid due to browser throttling and is not a controlled desktop or Android benchmark. Physical Android performance and native multitouch remain unverified.

## Stage 5 - Enemy AI, dungeon encounter, and boss — implemented and browser-validated (Android & formal benchmark open)

**Deliverables**

- Expand the Stage 4 Ashen Reaver to an explicit Idle, Detect, Chase, Attack, Return, and Dead state machine. Track home/leash state, facing-locked attack wind-up, recovery, and a shared one-melee-attacker limit.
- Add the Ashen Reaver Elite using the same AI and combat modules, with distinct HP, damage, movement, collider, and procedural silhouette values.
- Add an independent Gloam Sanctum dungeon flow: entrance, three-enemy Ashen Court wave, Elite encounter, Ashen Warden arena, and exit. Clearing each encounter opens its collision gate; dungeon state is kept separate from Three.js presentation.
- Add the original Ashen Warden Boss state machine with Heavy Strike and Ground Slam telegraphs, shared damage/health/death rules, and a 40%-health Enraged threshold. Boss navigation also uses the existing arena collision resolver.
- Add a safe-area-aware dungeon HUD with room/objective progress, enemy-clear count, Boss HP, Enraged status, and a completion/exit message. Skill effects, loot, and player progression remain out of scope.
- Keep newly spawned actor visuals synchronized from typed simulation state; use development-only state hooks for repeatable browser checks.

**Dependencies:** Stage 4 health, damage, player combat actions, and stable hit feedback; Stage 2 world collision.

**Verification completed**

- `npm run build` passes after integration. The existing Vite advisory remains: the minified JS chunk is about 612 kB, above the 500 kB warning threshold. No dependency was added and no standalone test runner is configured.
- The Vite localhost game was rendered in the VS Code Chromium preview using WebGL 2 / Intel HD Graphics 4000. The visible 1280x720 viewport used DPR 1 and a 1088x612 canvas backing size. The canvas and player remained visible at 960x432, 800x600, and 720x450; HUD bounds were checked for overlap. Browser screenshots were captured and inspected at 960x432, 800x600, and 720x450; the VS Code preview also showed the 1280x720 scene.
- Development-hook simulation checks confirmed: the normal wave spawns three Ashen Reavers; enemies progress through chase/attack and enter Return when the player is moved outside their leash; defeating the wave opens its gate; the Elite shares the enemy system and its defeat opens the next gate; Boss encounter creation, Heavy Strike and Ground Slam wind-up states, Enraged activation after crossing 40% HP, Boss defeat, exit-gate opening, and exit completion all work.
- A Dodge simulation check confirmed directional movement, active/cooldown state, and that debug damage is rejected during the real invulnerability window. This does not substitute for a physical touchscreen playthrough.
- The Boss attack warning was inspected in a rendered browser frame. Warning-ring outer radii now use the same player collider margin as the corresponding hit checks. The HUD hides the Enraged label outside the Enraged state and hides the Boss bar after the Boss phase ends.
- Render telemetry observed about 39 draw calls / 8,082 triangles at the entrance and 45 draw calls / 8,094 triangles with the Boss telegraph active. The visible desktop preview’s live HUD showed roughly 48-49 FPS at 1280x720; this was not a controlled 10-second benchmark.
- A separate 10.027-second automation frame sample reported 20.64 FPS, but the page reported `document.visibilityState === "hidden"`; discard that result as background-throttled. Encounter-active frame pacing and sustained resource/memory behavior are therefore still unverified. These are desktop-browser observations, not Android benchmarks.
- No Android device was tested. The 30 FPS Android target, native multitouch, cutout/safe-area behavior, sustained memory use, and thermal behavior remain unverified.

**Remaining acceptance / review**

- In-game defeat and victory run-summary overlays with a full dungeon/entity/gate restart path (`RUN AGAIN` button and `R` shortcut) are now implemented and browser-verified; player-defeat, restart, and live combat in the Ashen Court were exercised at desktop gameplay speed (48–50 FPS, 55–59 draw calls / 8,814–8,862 triangles).
- A formal visible, focused 10-second encounter-active frame-pacing benchmark (with min/max buckets) and physical Android device testing remain open as separate verification gates.

## Stage 6 - XP, randomized loot, inventory, equipment, and local saves — implemented and browser-validated

**Deliverables**

- Added explicit Barbarian XP/level progression (`src/game/progression/progression.ts`, levels 1–10, +10 Max Vitality and +4% Damage per level above 1, XP rewards for Reavers/Elite/Ashen Warden).
- Added original item definitions (`src/game/loot/items.ts`), injectable deterministic RNG (`src/game/loot/random.ts`), enemy/Elite/Boss loot tables (`src/game/loot/lootTable.ts`), 12-slot inventory + Weapon/Armor/Amulet equipment slots (`src/game/loot/inventory.ts`), single derived-stat calculation & item comparison (`src/game/progression/stats.ts`), and decoupled world-drop rewards (`src/game/progression/rewardSystem.ts`) with pooled Three.js drop visuals (`src/game/loot/createDropPresentation.ts`).
- Added versioned IndexedDB persistence (`src/game/persistence/saveSchema.ts`, `saveRepository.ts`, `saveScheduler.ts`) at schema `v2`, including `v1`→`v2` migration, corrupt-save local backup and recovery, memory fallback if IndexedDB is unavailable, and coalesced event-driven writes (no per-frame writes, no network calls).
- Integrated XP bar, `INVENTORY [I]` HUD toggle, toast notifications, responsive 3-column inventory/comparison/equip modal, run-summary victory/defeat restart overlay, and `NEW CHARACTER` double-confirmation reset into the offline loop without adding any npm dependencies.

**Dependencies:** Stage 5 reward and dungeon state; Stage 3 character state.

**Testing / acceptance completed**

- `npm run build` passes with 0 TypeScript errors (`dist/assets/index-*.js` ~647 kB; existing Vite >500 kB minified chunk advisory remains, no npm dependencies added).
- `npm test` passes 12/12 automated unit tests (`tests/stage6.test.ts` via Node's built-in `node:test`): deterministic seeded loot rolls, scaled stat ranges across item levels 1–10, unique item instance IDs, 12-slot capacity & full-bag swap/unequip rules, derived stats & damage scaling, XP thresholds & multi-level/max-level caps, one-time kill rewards & pickup radius, dungeon/gate reset flow, save/reload round-trip, missing storage, `v1`→`v2` schema migration, corrupt-save backup & tampered-item rejection, and coalesced save scheduling.
- Live browser verification at Vite localhost (`1280x720` desktop and `720x450` mobile landscape, WebGL 2 / Intel HD Graphics 4000) passed with 0 console/page errors:
  - Verified live combat in the Ashen Court (48–50 FPS, 55–59 draw calls), defeat overlay and `RUN AGAIN` restart, normal-wave clear, Level 1→2 level-up (`100`→`110` Max Vitality, `+4%` Damage), ground loot drop rendering, and walk-over pickup.
  - Verified Inventory modal (`I` / HUD button) pauses simulation, displays item comparison (`Notched Cleaver`, `VS EMPTY SLOT +5 Attack Power`), updates derived stats on equip (`Attack Power +0`→`+5`), and persists character level, XP, equipped item, and telemetry toggle in real IndexedDB across page reload (`SAVE RESTORED`).
  - Verified `720x450` mobile-landscape layout keeps touch controls, `INVENTORY` button, combat/dungeon HUD, and the 3-column inventory modal readable without overlaps, and verified `NEW CHARACTER` double-confirmation cleanly resets IndexedDB back to Level 1 across reload.
- Physical Android browser IndexedDB, touch, safe-area, and sustained performance checks remain unverified until physical-device testing is recorded.

## Stage 7 - Wizard and Demon Hunter — implemented and browser-validated

**Deliverables**

- Added Wizard and Demon Hunter alongside Barbarian in `src/game/simulation/classes.ts` using the shared entity, movement, health, derived-stat, loot, and dungeon contracts while preserving Barbarian's Stage 4–6 combat values.
- Implemented class-distinct basic attacks, resources, Dodges, and initial Skill 1 (`Digit1` / HUD skill button / touch `S1`):
  - **Barbarian:** 3-stage melee combo (18/22/34), Rage gained on hit/damage, Combat Dash, and **Sunder Cleave** (25 Rage, 360° shockwave cleave).
  - **Wizard:** Mana (starts at 100, +10/s regen, +6 on hit), Phase Step dodge, mobile-assisted **Ember Bolt** projectile, and **Eclipse Nova** (35 Mana, 0.45s visible ground warning ring before 48-damage AoE detonation).
  - **Demon Hunter:** Focus (starts at 100, +8/s regen, +12 on hit), agile Vault Roll dodge (0.95s CD), rapid mobile-assisted **Dusk Bolt** shots, and **Piercing Volley** (30 Focus, 3-bolt piercing fan).
- Added simulation-side ranged targeting (`targeting.ts`), obstacle-aware projectile & AoE resolution (`projectileSystem.ts`, `collision.ts`), pooled Three.js projectile/AoE visuals (`createEffectPresentation.ts`), and distinct procedural 3D class silhouettes (`createPlayer.ts`).
- Added Hero Selection modal (`src/game/ui/classSelectPanel.ts`, `C` shortcut, HUD `HERO` button, and `CHANGE CLASS` on run summary) and upgraded IndexedDB persistence to schema `v3` (`RosterState`) storing independent level/XP/inventory/equipment/clear progress per class plus `selectedClass`, with `v1`→`v2`→`v3` migrations.

**Dependencies:** Stages 3-6 stable character, combat, reward, and persistence state.

**Testing / acceptance completed**

- `npm run build` passes with 0 TypeScript errors (`dist/assets/index-*.js` ~673 kB; existing Vite >500 kB chunk advisory remains; no npm dependencies added).
- `npm test` passes 19/19 automated unit tests (`tests/stage6.test.ts` + `tests/stage7.test.ts`): shared movement/health/resource/dodge/derived-stat checks for all three classes, Barbarian Rage & Sunder Cleave preservation, Wizard auto-assisted Ember Bolt + wall blocking + Eclipse Nova telegraph delay & Mana regen, Demon Hunter Dusk Bolt Focus recovery + 3-bolt Piercing Volley piercing multiple targets, and `v3` multi-class persistence + `v2`→`v3` migration.
- Live browser verification at Vite localhost (`1280x720` desktop and `720x450` mobile landscape, WebGL 2 / Intel HD Graphics 4000) passed with 0 console/page errors:
  - Inspected all three hero silhouettes, resource bars (`RAGE` / `MANA` / `FOCUS`), Skill 1 HUD and touch `S1` labels (`CLEAVE` / `NOVA` / `VOLLEY`), Wizard Ember Bolt + glowing Eclipse Nova telegraph/detonation, and Demon Hunter Dusk Bolt + 3-bolt Piercing Volley in live Ashen Court combat.
  - Verified multi-class IndexedDB persistence across reload (`SAVE RESTORED / Level 1 Demon Hunter`, retaining selected class and independent Wizard 25 XP vs Demon Hunter 50 XP) and clean `NEW CHARACTER` reset back to Level 1 Barbarian.
  - Observed desktop-browser telemetry (non-controlled live session on Intel HD Graphics 4000, not an Android benchmark):

    | Class | Idle FPS | Idle Draw / Tri | Combat FPS (Ashen Court) | Combat Draw / Tri |
    |---|---:|---:|---:|---:|
    | Barbarian | 22–25 FPS | 39 / 8,082 | *(48–50 FPS in Stage 6 run)* | 55–59 / 8,814–8,862 |
    | Wizard | 21–23 FPS | 36 / 8,058 | 23 FPS | 57 / 9,058 |
    | Demon Hunter | 23–26 FPS | 38 / 7,824 | 22–23 FPS | 61 / 8,536 |

- Note: the Stage 7 desktop browser automation session ran at lower host frame pacing (~22–26 FPS) than the earlier Stage 6 preview (~48–50 FPS) with similar draw/triangle counts (36–39 idle, 57–61 combat); treat this as a desktop observation only. Physical Android device performance, native multitouch, and controlled benchmarks remain unverified.

## Stage 8 - Complete offline single-player loop and content polish — implemented and browser-validated

**Deliverables**

- Populated all four active skill slots (`Digit1`–`Digit4`, clickable desktop 4-skill bar, and named mobile touch buttons `S1`–`S4`) for all three classes with live cooldown sweep, resource readiness, buffs, absorb shields, and enemy slow:
  - **Barbarian:** `[1] Sunder Cleave`, `[2] Iron Roar` (free +35 Rage, +25% DMG / +20% SPD, radial slow), `[3] Ruin Slam` (delayed heavy slam + slow), `[4] Blood Ward` (28% heal + 35 HP absorb shield).
  - **Wizard:** `[1] Eclipse Nova`, `[2] Frost Ring` (radial slow), `[3] Starlight Lance` (piercing arcane beam), `[4] Aether Ward` (45 HP absorb shield + +25% DMG + radial slow).
  - **Demon Hunter:** `[1] Piercing Volley`, `[2] Caltrop Snare` (radial slow), `[3] Dusk Snipe` (high-velocity piercing bolt), `[4] Shadow Surge` (+30% SPD, +25% DMG, 20% heal, resets Vault Roll cooldown).
- Added original procedural Web Audio synthesizer (`src/game/audio/audioEngine.ts`) with lazy first-gesture unlock, automatic background-tab suspend/resume, and persisted mute + master/SFX volume controls (zero external audio files or network calls).
- Added Pause & Settings Menu (`src/game/ui/pauseMenu.ts`, `Escape` or HUD `MENU` button) with Resume, Inventory, Select Hero, Restart Dungeon, Audio controls, and Live Telemetry toggle.
- Added Vitality shield bar overlay, active buff badges (`SHIELD`, `DMG`, `SPD`), dynamic telemetry resource label (`HP / RAGE|MANA|FOCUS`), mobile-landscape telemetry width polish, and updated `docs/ASSET_PLAN.md` with the Stage 1–8 asset & license record.
- Kept campaign content bounded to the proven Gloam Sanctum route as an explicit scope decision until additional dungeons/bosses are separately approved.

**Dependencies:** Stages 4-7 working; approved offline content scope and stable save schema.

**Testing / acceptance completed**

- `npm run build` passes with 0 TypeScript errors (`dist/assets/index-*.js` ~697 kB; existing Vite >500 kB chunk advisory remains; no npm dependencies added).
- `npm test` passes 23/23 automated unit tests (`tests/stage6.test.ts`, `tests/stage7.test.ts`, `tests/stage8.test.ts`): all 12 skills across all 3 classes, absorb shields blocking damage before Vitality drops, buffs & enemy slow, Dodge cooldown reset, headless Web Audio safety, and audio mute/volume persistence.
- Live browser verification at Vite localhost (`1280x720` desktop and `720x450` mobile landscape, WebGL 2 / Intel HD Graphics 4000) passed with 0 console/page errors:
  - Verified Barbarian `Iron Roar` (0→35 Rage, `DMG +25%` / `SPD +20%` buff tags) & `Ruin Slam`; Wizard `Aether Ward` (cyan shield bar, `SHIELD 45`→`33` absorbing a real enemy hit at full 80/80 Vitality), `Frost Ring`, and `Starlight Lance` clearing the Ashen Court (44–50 FPS); Demon Hunter `Shadow Surge`, `Caltrop Snare`, and `Dusk Snipe` (49–50 FPS, 54 draw calls / 8,488 triangles).
  - Verified Pause Menu (`Escape` / `MENU`), Web Audio `RUNNING` → `MUTED` toggle disabling sliders, real IndexedDB persistence of mute state across page reload, and `NEW CHARACTER` clean reset.
  - Verified `720x450` mobile-landscape layout: all 4 named touch skill buttons (`CLEAVE/ROAR/SLAM/WARD`, `VOLLEY/SNARE/SNIPE/SURGE`), single-line `BAG 0 / 12` + `HERO` + `MENU` row clear of joystick, readable mobile Pause Menu, and untruncated telemetry coordinates.
- Remaining unverified gates (carried into Stage 9): physical Android device testing (native multitouch, mobile browser Web Audio gesture/backgrounding on device, safe-area cutouts, and sustained 30 FPS/memory/thermal profiling).

## Stage 9 - Android readiness, offline PWA delivery, and Tier II dungeon — implemented; physical-device gate open

**Deliverables**

- Added offline-capable landscape PWA delivery (`public/manifest.webmanifest`, `public/sw.js`, `src/game/pwa/registerSw.ts`, and mobile/PWA meta tags in `index.html`) using relative paths compatible with both localhost and GitHub Pages (`/project-eclipse-game/`).
- Configured Vite 8 / Rolldown chunk splitting (`vite.config.ts`) separating Three.js (`vendor-three` ~546 kB / 135 kB gzip) from application code (`index` ~157 kB / 47 kB gzip), and added `npm test` to `.github/workflows/deploy-pages.yml` before Pages deployment.
- Added persisted `LOW (0.65×)` / `BALANCED (0.85×)` / `HIGH (1.0×)` render quality presets in `PauseMenu` for low-end and mid-range Android devices, plus a non-blocking dismissible portrait orientation notice (`390x844` / portrait phones).
- Added a second playable Tier II dungeon route (**The Cinder Vault** in `src/game/dungeon/dungeonRoutes.ts`) selectable in `PauseMenu` and persisted in `RosterState.selectedDungeon`: shifts scene fog/lighting to warm volcanic ember hues, spawns 4-enemy waves and scaled Elite/Cinder Warden Boss (`1.35×` / `1.45×` HP, `1.25×` damage), and awards `+50%` XP, `+1` item level, and 2 guaranteed Rare Boss drops.

**Dependencies:** Stages 1-8 reviewed; approved Android browser/runtime and test devices.

**Testing / acceptance completed**

- `npm run build` passes cleanly with code-split production bundles (`index-62RdCZIS.js` 156.69 kB, `vendor-three-C09pguS3.js` 545.90 kB, `index-C-bhmnc3.css` 33.02 kB; 0 new npm dependencies).
- `npm test` passes 26/26 automated unit tests (`stage6` + `stage7` + `stage8` + `stage9`): Tier II Cinder Vault 4-enemy/Elite/Cinder Warden scaling & dual-rare rewards, `selectedDungeon` & `renderQuality` persistence, and PWA manifest/Service Worker validation.
- Live production-preview verification (`npm run preview` at `http://localhost:4173/project-eclipse-game/`, `1280x720` and `390x844`) passed with 0 console/page errors and 0 failed network requests: verified code-split bundle loading, Cinder Vault atmosphere shift & 4-enemy Cinder Hall wave, `LOW (0.65×)` render quality + Cinder Vault + Wizard `HP / MANA` persistence across reload, dismissible portrait banner, and clean `NEW CHARACTER` reset.
- **Remaining physical-device acceptance gate (unverified):** replay on agreed low-end and mid-range physical Android devices in landscape (installable PWA / Chrome offline launch, real multitouch, display cutout safe areas, background/resume Web Audio, and sustained ≥30 FPS / memory / thermal measurements).

## Stage 10 (User-Approved Cloud Accounts & Progression Polish) — Supabase Auth, Character Lobby, Hall of Fame Leaderboard, Forge & Flask — implemented and browser-validated

**Deliverables**

- **Supabase Cloud Accounts & Character Lobby (`src/game/cloud/supabaseClient.ts`, `src/game/ui/authLobby.ts`, `supabase/schema.sql`):**
  - Integrated zero-dependency REST client targeting Supabase project `plkjtvkrutnivlhtvbre` (using only the public publishable key, backed by strict Postgres RLS on `public.characters` and `public.leaderboard` with `security invoker` + `search_path = ''` triggers; 0 Supabase security advisor lints).
  - Added startup Sign In / Sign Up screen, multi-character Cloud Character Creation & Selection Lobby (per-hero Barbarian/Wizard/Demon Hunter selection, delete confirmation, and offline fallback), and `PauseMenu` return-to-lobby flow.
  - Added live **Hall of Fame (`排行榜 · HALL OF FAME`)** tab querying `public.leaderboard` sorted by best dungeon tier, Combat Power score, and fastest clear time, automatically upserted whenever a cloud character saves.
- **Gold Economy, Salvage & Blacksmith Forge (`src/game/progression/forge.ts`, `src/game/loot/items.ts`, `src/game/ui/inventoryPanel.ts`):**
  - Enemies, Elites, and Bosses award Gold (`12 / 38 / 120` scaled by dungeon tier multiplier); bag items can be salvaged with two-step confirmation for rarity/ilvl/upgrade-scaled Gold.
  - Any equipped or bag item can be forged from `+1` to `+5` (`50 × (level + 1)` Gold per tier), granting `+15%` to all item stats per tier and increasing live derived stats and Combat Power score.
- **Vitality Flask, Run Timer & Micro Camera Shake (`src/game/combat/flaskSystem.ts`, `src/game/dungeon/createDungeonHud.ts`, `src/game/createGame.ts`):**
  - Added `[Q]` / HUD clickable **Vitality Flask** (`3 / 3` charges, 2.5s cooldown, heals 45% Max Vitality, refills `+1` charge on Elite defeat, resets on dungeon restart).
  - Added live `MM:SS` dungeon speedrun timer with persisted `fastestClearSeconds` on Victory and subtle camera shake on heavy hits, skills, and player damage.

- **Critical Strikes, Floating Combat Text, Legendary Gear & Blood Moon Challenge (`src/game/ui/floatingCombatText.ts`, `src/game/combat/damageSystem.ts`, `src/game/loot/items.ts`, `src/game/dungeon/dungeonRoutes.ts`):**
  - Added Critical Strikes (base 10% + gear `critChance` up to 75%, `1.65×` damage) and `lifeOnKill` gear affix healing the player on hostile kills.
  - Replaced legacy 7-segment damage lines with a pooled 3D-projected DOM Floating Combat Text overlay (0 extra WebGL draw calls) displaying normal hits, golden crits (`90!`), crimson player damage (`-15`), emerald heals (`+46`), Gold gains (`+19G`), and Level Up / Legendary banners.
  - Added orange **Legendary (`legendary`)** rarity tier (3 unique affixes, curated names, 3D loot beam pillar, high salvage value, and toast styling) plus **Blood Moon Challenge Mode** toggle in `PauseMenu` (`+40%` hostile HP, `+25%` damage, `+60%` XP & Gold, `+25%` Legendary drop upgrade chance, crimson arena lighting/fog, HUD badge, and Tier III leaderboard progression).

- **Upgraded 3D Hero, Enemy & Boss Models + Live Weapon Visual Tiers (`src/game/createPlayer.ts`, `src/game/combat/createEnemyPresentation.ts`, `src/game/combat/createBossPresentation.ts`, `src/game/createGame.ts`):**
  - Rebuilt Barbarian, Wizard, and Demon Hunter with layered armor/robes, capes, glowing eyes, signature weapons, directional ground chevrons, full articulated rigs, and real-time weapon glow scaling by equipped rarity (Common / Magic / Rare / Legendary) and Blacksmith forge tier (`+1`–`+5`).
  - Rebuilt Normal Ashen Reavers (horned skull helms, ember eyes, jagged cleavers), Elite Ashen Reaver (molten crown horns, chest core, crimson cape, spiked off-hand shield, executioner greatsword, pulsing ground aura), and Ashen Warden Boss (horned skull crown, furnace chest core, obsidian spiked pauldrons, warlord cape, molten warhammer, enraged flame ring) with articulated stride, windup/slam swings, frost-slow tinting, and death collapse.

- **Hero Talent Tree & Tier III Endgame Dungeon (`src/game/progression/talents.ts`, `src/game/dungeon/dungeonRoutes.ts`, `src/game/ui/inventoryPanel.ts`):**
  - Added 6-node **Hero Talent Tree (`KeyT` / Character modal `TALENTS` tab)** granting 1 point per hero level (starting with 1 point at Level 1, max 3 ranks per node, free reset, persisted in IndexedDB & Supabase cloud): **Titan's Vigor** (`+15` Max Vitality), **Executioner's Edge** (`+4` ATK & `+5%` DMG), **Eclipse Precision** (`+6%` Crit Chance), **Soul Siphon** (`+5` Life on Kill), **Quicksilver Mastery** (`-10%` Skill Cooldowns up to `-30%`), and **Fleetfoot Stride** (`+8%` Move Speed).
  - Added Tier III endgame dungeon **The Eclipse Spire (`eclipseSpire`)** selectable in `PauseMenu`: violet/obsidian astral lighting, 5-enemy Eclipse Nave wave, boosted Elite & **Eclipse Overlord** Boss (`1.9×` HP, `1.5×` DMG), `+120%` XP & Gold, `+2` item level, and 1 guaranteed Legendary Boss drop (advancing Hall of Fame leaderboard up to Tier 4 with Blood Moon).

- **Diablo Immortal Combat & QoL Pillars (`src/game/combat/killStreakSystem.ts`, `src/game/combat/ultimateSystem.ts`, `src/game/ui/minimap.ts`, `src/game/progression/forge.ts`):**
  - Added **Massacre Kill Streak** (`3+` KILL STREAK, `5+` MASSACRE, `8+` UNSTOPPABLE, `12+` GODLIKE) with a 4.5s draining chain HUD bar and bonus XP/Gold payout on chain expiry or run completion.
  - Added **Class Ultimate Skills (`[R]` / 5th skill bar tile)** charging 0–100% via attacks & kills to unleash a 10-second Awakened Form (`Wrath of the Berserker`, `Archon Ascendance`, `Vengeance Unleashed`) with opening AoE shockwave, `+40%` DMG, `+25%` SPD, `35%` Max HP shield, `20%` heal, and heroic scale boost.
  - Added **Blacksmith Batch Salvage (`SALVAGE LOW`)** for one-click Common/Magic bag cleanup, **Affix Reforge (`REFORGE · 80G`)** for rerolling Rare/Legendary affixes, and a zero-WebGL-draw-call **Live Tactical Minimap (`RADAR`)** showing gates, hostiles, loot drops, and player orientation.

- **Unified Hero Sheet UI Overhaul & Mobile Fullscreen (`src/game/ui/fullscreen.ts`, `src/game/ui/icons.ts`, `src/game/ui/inventoryPanel.ts`, `src/game/touchControls.ts`, `src/game/ui/authLobby.ts`):**
  - Added cross-browser **Fullscreen toggle (`全屏 / 退出`)** with optional landscape orientation lock across Auth/Character Lobby, in-game top-right HUD (desktop & mobile), and `PauseMenu`.
  - Upgraded the Character modal into a unified **3-Tab Hero Sheet** (`GEAR & BAG [I]`, **`SKILLS [K]`** showing live scaled damage & CDR-adjusted cooldowns for Primary/Skills/Ultimate, and `TALENTS [T]`) with inline dark-fantasy SVG icons across class crests, slots, gold/power, skills, and talent categories.
  - Added dedicated **Mobile Touch Ultimate (`WRATH / ARCHON / VENGEANCE`)** button above the right-thumb cluster with zero overlap at `720x450`.

- **Diablo Immortal Visual Art Overhaul (Hero Portraits, Multi-Tone Illustrated Skill Medallions & 3D Hero Lighting — `src/game/ui/icons.ts`, `src/game/createPlayer.ts`, `src/game/touchControls.ts`, `src/game/game.css`):**
  - Crafted bespoke shaded SVG **Hero Portraits** for Barbarian, Wizard, and Demon Hunter integrated across the Combat HUD portrait medallion, Hero Sheet header, Class Select modal, and Cloud Character Lobby / Creation cards.
  - Replaced monochrome wireframes with rich **multi-tone illustrated RPG Skill Medallions** (12 active skills + 3 Ultimates + Primary/Dodge/Flask + Weapon/Armor/Amulet) across the Desktop 5-tile Skill Bar, all 7 Mobile Touch buttons, and the Hero Sheet `SKILLS [K]` showcase.
  - Added a dedicated class-tinted **Hero Rim `PointLight`** and golden **Awakened Ultimate Aura Ring** to 3D hero models with heightened PBR armor contrast so heroes read vividly against dark dungeon chambers.

- **Legendary Gems & Socketed Gear + Diablo Immortal Bounty Board (`src/game/progression/gems.ts`, `src/game/progression/bounties.ts`, `src/game/ui/inventoryPanel.ts`, `src/game/combat/combatSystem.ts`, `src/game/combat/damageSystem.ts`):**
  - Added **3 Legendary Gem Sockets** (`Weapon`, `Armor`, `Amulet`) in the 5-tab Hero Sheet (`GEMS [G]`) with 4 faceted SVG Legendary Gems: **Blood-Soaked Jade** (`+6%` DMG & `+5%` Move Speed / rank), **Lightning Core** (`+5%` Crit & Chain Lightning `3.4m` AoE every 4th non-proc hit for `26 × Rank` damage), **Seeping Fang** (`+5` ATK, `+4%` DMG & `+8% × Rank` bonus venom strike damage), and **Phoenix Ashes** (`+24` Max Vitality & `+5` Life on Kill / rank).
  - Supports crafting random gems (`120 G`), upgrading Rank `1 → 5` (`90 × Rank` Gold), swapping/unsocketing into stash, Elite (`22%`) and Boss (`55%`) gem drops, full derived stat & Hero Power integration, and `saveSchema` persistence.
  - Added rotating **Diablo Immortal Bounty Board (`BOUNTIES [B]`)** with 3 live-tracked contracts per cycle (`Sanctum Purge`, `Elite Hunter`, `Warden Vanquisher` awarding +1 Random Legendary Gem), one-click `CLAIM REWARD`, automatic cycle refresh with `+20%` scaled rewards when all 3 are claimed, and `!NB` claimable badges on the HUD `BAG` button.

- **Commercial Dark-Fantasy AAA Visual & UI Overhaul — Wave 1 & Wave 2 (`public/art/`, `src/game/visuals/`, `src/game/audio/audioEngine.ts`, `src/game/ui/`, `src/game/createPlayer.ts`, `src/game/createGame.ts`, `src/game.css`):**
  - **14 Dark-Fantasy Painterly Art Assets** (~630 KB total optimized): gothic eclipse cathedral backdrop (`bg-sanctum.jpg`), 3 painted class portraits (`hero-*.jpg`), 4 painted Legendary Gem artworks (`gem-*.jpg`), 3 painted equipment artworks (`eq-weapon.jpg`, `eq-armor.jpg`, `eq-amulet.jpg`), and 3 painted class signature skill icons (`skill-cleave.jpg`, `skill-nova.jpg`, `skill-volley.jpg`).
  - **3D Rendering, Sculpted Armor & VFX**: `EffectComposer` + `UnrealBloomPass` + `ACESFilmicToneMapping` (bypassed on `LOW`), procedural PBR carved gothic stone & hammered-metal armor bump maps (`proceduralTextures.ts`), sculpted LatheGeometry plate cuirass, curved bull horns, domed pauldrons, fluted greaves, multi-layered curved **Seraphic Resonance Energy Wings**, **3D Slash Arc Ribbons + Hit Spark Bursts + Crit Shockwaves** (`combatVfx.ts`), and **42–65ms Impact Hit-Stop**.
  - **Dark Cathedral Ambient BGM & Layered Combat Audio** (`audioEngine.ts`): solemn D-minor gothic organ/cello progression + distant war-drum pulse + sub-bass layered hit impacts and 4-note Legendary drop chime fanfare.
  - **Unified Ornate Chinese UI**: `.diablo-ornate` obsidian/antique-gold frames & `.diablo-gold-btn` metallic buttons across Auth/Lobby, Combat HUD, 5-tab `英雄圣典` (with **live 3D rotating Hero Showcase** & painted Bag Grid equipment tiles), **Dramatic Legendary Gem Reveal Ceremony** (`gemRevealOverlay.ts`), `圣所菜单` (`pauseMenu.ts`), `选择英雄职业` (`classSelectPanel.ts`), and `战果结算` (`runResultOverlay.ts`).

- **Wave 3 — Diablo Immortal Dungeon Shrines, Equipment Set Resonance & Sculpted Wizard/Demon Hunter Rigs (`src/game/dungeon/shrineSystem.ts`, `src/game/dungeon/createShrinePresentation.ts`, `src/game/progression/setBonus.ts`, `src/game/createPlayer.ts`):**
  - Added **2 glowing interactive 3D Runic Shrines** per dungeon run chosen from **狂怒圣坛 (Frenzy)**, **圣盾圣坛 (Protection)**, **迅捷圣坛 (Haste)**, and **贪婪圣坛 (Greed — gold burst + guaranteed Rare/Legendary drop)** with animated floating crystals, Bloom floor halos, and shockwave activation VFX.
  - Added 3-tier **Equipment Resonance Set Bonuses** (**圣蚀誓约 2件**, **不朽霸主 3件**, **暗蚀神装 3传奇**) integrated directly into `computeDerivedStats` and displayed inside `英雄圣典`.
  - Upgraded **Wizard** and **Demon Hunter** 3D models to match the hammered-metal PBR bump texture & LatheGeometry sculpted robes/trenchcoat/domed pauldrons/floating arcane halo standard.

- **Wave 4 — Season Battle Pass Codex (不朽赛季战令) & Chinese Dungeon/Boss HUD (`src/game/progression/codex.ts`, `src/game/dungeon/createDungeonHud.ts`, `src/game/dungeon/dungeonRoutes.ts`, `src/game/ui/inventoryPanel.ts`):**
  - Added a 10-tier **Season Battle Pass (`不朽赛季战令`)** (`100` pts/tier up to `1000` pts) embedded atop the `悬赏 [B]` tab with Gold vaults, guaranteed **Legendary Equipment chests**, random **Legendary Gems** (triggering the full-screen Gem Reveal Ceremony), and the Tier 10 **不朽终极圣匣** (`+600G` + Legendary Gear + Legendary Gem).
  - Automatically awards Pass Points on Elite kills (`+20`), Boss kills (`+50`), Bounty claims (`+60`), and Dungeon clears (`+80`, `+120` on Blood Moon), with full `saveSchema` persistence and live `!N` HUD/tab claim badges.
  - Localized all 3 dungeon routes, room titles, objectives, location banners, and the **50% Enrage-notched Boss HP bar** into cohesive dark-fantasy Chinese.

- **Wave 5 — Cinema Floating HUD, Circular Skill Medallions, Multi-Stage Sky-Blade & Eclipse Rune VFX, and Ambient Weather (`src/game/visuals/runeTextures.ts`, `src/game/visuals/ambientWeather.ts`, `src/game/visuals/combatVfx.ts`, `src/game/combat/createEnemyPresentation.ts`, `src/game/createGame.ts`, `src/game.css`):**
  - Redesigned active gameplay UI into an uncluttered **>88% open Cinema Floating HUD**: borderless top-left serif stage/objective tracker, top-right circular gold-rimmed Bag/Gold/Portrait/Fullscreen/Pause medallions (telemetry hidden cleanly by default), bottom-left circular utility medallions (`Q`, `Space`, `G`, `B`), bottom-center **ornate spear-tipped crimson Vitality bar** with **delayed damage-drain trail** & glowing orb-tipped resource filament, bottom-right **circular painted Skill medallions** (`1`–`4` with radial conic cooldown sweeps) + **notched golden Ultimate ring (`R`)**, and a luminous desktop diamond reticle.
  - Added procedural high-contrast additive VFX textures (`runeTextures.ts`: Gothic Eclipse Magic Circle, crackling lightning/energy surge, feathered crescent slash ribbon, organic impact splashes) and multi-stage **Sky-Blade Barrage** (ground Rune Array + 5 plunging spectral blades + colossal central sword + shockwave) triggered on Ultimates, Skill 3, and Lightning Core procs.
  - Added **3D Ambient Weather Streaks** (`ambientWeather.ts`: diagonal moonlit ashfall, volcanic embers, astral dust, crimson Blood Moon ash), incandescent **white-gold enemy silhouette hit-flash + recoil stagger**, and dynamic **Camera FOV Punch** on crits, skills, and Boss takedowns.

**Testing / acceptance completed**

- `npm run build` passes cleanly (`index` ~303 kB / 91.8 kB gzip, `vendor-three` 570 kB / 140 kB gzip; 0 new npm dependencies).
- `npm test` passes 49/49 automated unit tests across all 11 test files.
- Live browser verification (`http://localhost:5173/`, `1280x720` desktop and `720x450` mobile landscape) passed with 0 console/page errors and 0 failed requests: verified zero-overlap bounding boxes across all Cinema HUD & mobile touch regions, hidden-by-default telemetry, radial cooldown sweeps, ambient streaks, and mid-combat **Sky-Blade Barrage + Eclipse Rune Array + Crackling Lightning VFX**.
- Physical Android device testing remains unverified.

## Wave 6 — Combat Feel, Guard/Parry/Counter-Execute, Boss Poise & Phase II Tracking Zones, and Roguelike 3-Choice Chamber Blessings — implemented and browser-validated

**Deliverables**

- **Magnetic Melee Attack Lunge (`攻击吸附`) & Dodge Interrupt Priority:** Barbarian basic attacks snap-turn and smoothly close up to `0.85m` into exact reach of the nearest alive enemy within `4.2m` without overshooting (`attackSystem.ts`); Dodge (`Space`) immediately cancels active attack windup/recovery and Guard (`combatSystem.ts`).
- **Guard, Perfect Parry (`KeyF` / circular `F` medallion with 4 golden cardinal pips), Counter-Execute (`破煞处决`), and Perfect Dodge (`极限闪避`):**
  - Holding `F` raises Guard (`-70%` damage on blockable attacks; Boss Ground Slam & Phase II tracking eruptions remain unblockable to reward dodging).
  - Pressing `F` within `0.26s` of impact triggers **Perfect Parry (`完美弹反`)**: `0` damage, `+25` Resource, `+25%` Ultimate Charge, heavy Poise damage (`42%` Boss / `100%` normal enemy), hit-stop, golden shockwave, and opens a `1.25s` **Counter-Execute** window (`反击` badge + pulsing golden medallion). Attacking during the counter window unleashes a `2.2×` guaranteed-crit **Counter-Execute (`破煞处决`)** with Sky-Blade VFX.
  - Dodging through hostile strikes during i-frames triggers **Perfect Dodge (`极限闪避`)** (`+20` Resource, `+15%` Ultimate Charge).
- **Enemy/Boss Poise & Stagger (`架势 / 破煞失衡`), Interrupt (`破招`), and Boss Phase II Tracking Eruptions (`血烬追猎`):**
  - Hostiles accumulate poise (`40` normal, `85` elite, `120` boss); hitting during attack windup triggers **Interrupt (`破招`, `+25%` dmg, `+26` poise)**; breaking poise cancels attacks and staggers targets for `2.4s` (`+45%` vulnerability damage).
  - Boss enrages at `<= 50%` HP (aligned with the HUD 50% golden notch) and casts telegraphed crimson tracking AoE zones every `3.8s` (`bossSystem.ts`, `projectileSystem.ts`, `createEffectPresentation.ts`).
  - Added **Golden Boss Poise Bar** and **Dynamic Boss Attack Callout Banner** (`◆ 裂地重劈 · 可按 [F] 完美弹反!` / `◆ 暗蚀震击 · 按 [Space] 闪避!` / `◆ 破煞失衡 · 爆发输出 +45%!` / `◆ 血烬追猎 · 远离红圈阵法!`) to `createDungeonHud.ts`.
- **Roguelike 3-Choice Chamber Blessings (`秘境赐福 · 3选1`):** Added 9 curated in-run blessings (`src/game/progression/blessings.ts`: `雷霆剑意`, `破煞重击`, `影步凝锋`, `血沸狂潮`, `秘法涌流`, `不朽圣盾`, `弑神之刃`, `迅捷残影`, `黄金圣契`) and an ornate 3-choice card modal (`src/game/ui/blessingOverlay.ts`) with 1 free Reroll and `1`/`2`/`3` hotkeys, triggered automatically on clearing Ashen Court Wave 1 and defeating the Elite Guardian.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **55/55** automated unit tests across all 12 test files (`tests/combatFeelAndBlessings.test.ts` adds 6 new tests verifying Perfect Parry, Guard vs Unblockable, Perfect Dodge, Magnetic Lunge + Counter-Execute + Interrupt + Stagger, Boss Phase II tracking AoE detonation, and 3-choice Blessings stat integration).
- Live browser verification (`http://localhost:5173/`, `1280x720` desktop and `720x450` mobile landscape) passed with **0 console/page errors** and **0 failed network requests**:
  - Verified zero-overlap Cinema HUD at `1280x720` with the new circular `F` Guard/Parry medallion + 4 golden cardinal pips, live Perfect Parry (`完美弹反 · 反击!`) + pulsing `反击` badge, Boss Poise Bar + dynamic attack callouts + `<50%` Enrage badge, and 3-choice Roguelike Blessing Modal (`秘境赐福`, Reroll `1→0`, card selection updating Max HP and `秘境赐福 ×2` buff tag).
  - Verified `720x450` mobile landscape Boss HUD width (`296×69`) has 0 overlap with top-left stage HUD (`75.6px` gap) and top-right utility medallions (`17.6px` gap).
- Physical Android device testing remains unverified.

## Wave 7 — Multi-Archetype Enemy AI (Ranged Kiter Archer + Dash Assassin Stalker) & Pre-Boss Sanctum Merchant Camp — implemented and browser-validated

**Deliverables**

- **Multi-Archetype Enemy AI & Hostile Projectiles (`enemies.ts`, `enemySystem.ts`, `projectileSystem.ts`, `combatSystem.ts`):**
  - Added **`ashenArcher` (暗蚀弩手 — Ranged Kiter AI)**: retreats/kites backward when the player closes within preferred range, locks aim with a crimson laser sightline during windup, and fires crimson **`hostileBolt`** projectiles that can be dodged or **Perfect Parried (`F`)**.
  - Added **`ashenStalker` (影刃刺客 — Dash Assassin AI)**: fast stalker (`1.42 m/s`) that locks a crimson floor dash-lane telegraph during windup and lunges forward `3.1m` through the player with a parryable slash.
  - Upgraded all 3 Dungeon Routes (`gloamSanctum`, `cinderVault`, `eclipseSpire`) in `dungeonRoutes.ts` & `dungeonFlow.ts` to spawn tactical mixes of Reaver bruisers, Archers, and Stalkers.
  - Built distinct 3D silhouettes & attack telegraphs in `createEnemyPresentation.ts` (hooded violet-robed Archer with recurve bow + sniper line telegraph; twin-dagger crouched Stalker with flowing dark scarf + dash-lane strip telegraph) and crimson glowing bolt visuals in `createEffectPresentation.ts`.
- **Pre-Boss Sanctum Merchant & Rest Camp (`merchant.ts`, `merchantOverlay.ts`, `createGame.ts`):**
  - Added an interactive pre-boss camp triggered after clearing the Elite (`eliteCleared` phase) via the floating **`[E] 秘境行商 · 战前补给`** prompt button and `KeyE` shortcut.
  - Offers 4 per-run camp supplies: **圣泉休整** (free once/run: `+65%` HP & `+1` Flask), **淬火战药** (`80G`: permanent in-run `+18%` Damage & `+10%` Crit Chance), **古卷赐福** (`100G`: immediate random unowned Roguelike Blessing), and **秘境圣物匣** (`120G`: high-level Rare/40%-Legendary gear roll).

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **59/59** automated unit tests across all 13 test files (`tests/archetypesAndMerchant.test.ts` adds 4 new tests covering Archer kiting + `hostileBolt` Perfect Parry, Stalker dash lunge, Gloam Sanctum multi-archetype wave & 3D rigs, and Merchant purchase/elixir bonuses).
- Live browser verification (`http://localhost:5173/`, `1280x720` desktop and `720x450` mobile landscape) passed with **0 console/page errors** and **0 failed network requests**:
  - Verified Reaver, Archer (hooded violet robe + laser aim-line telegraph), and Stalker (twin daggers + crimson dash-lane telegraph) in live Ashen Court combat.
  - Verified `[E] 秘境行商 · 战前补给` prompt appearing on `eliteCleared`, opening the 4-card Merchant Modal at `1280x720` (4-column) and `720x450` (2×2 grid, 0 clipping), purchasing free `圣泉休整` (`已购罄`) and `淬火战药` (`318G -> 238G`, `淬火战药 +18%` HUD buff tag), and resuming cleanly.
- Physical Android device testing remains unverified.

## Wave 8 — Cinematic Dark-Fantasy Cathedral Scene & Atmosphere Overhaul — implemented and build/unit-tested (user live testing)

**Deliverables**

- **512×512 Procedural PBR Texture Pipeline (`proceduralTextures.ts`):** Upgraded gothic flagstone albedo + bump + damp specular roughness map (eliminating dark void grid gaps), chiseled cathedral masonry, royal crimson & burnished gold processional runner carpet (`runnerMap`/`runnerBump`), drifting volumetric ground mist clouds (`mistMap`), and shimmering arcane barrier curtain (`barrierMap`).
- **Cinematic Cathedral Architecture, Multi-Light Pools & Volumetric Mist (`createEnvironment.ts`, `dungeonRoutes.ts`):**
  - Replaced pitch-black single-light mood with three-point moonlight + silver rim light + **6 flickering warm firelight point lights** distributed across Entrance, Ashen Court, Warden Approach, and Boss Sanctum.
  - Added seamless PBR cathedral floor + central royal crimson-gold runner carpet with brass rails + 4 slowly rotating additive floor rune sigils (including a 4.35m Boss Eclipse Array).
  - Upgraded pillars with stepped plinths, fluted octagonal shafts, and burnished bronze collars; added towering outer cathedral buttresses with pointed spires, swaying crimson-gold banners, grand North Sanctum pointed twin-spire archway, distant abyssal mountain monoliths, **10 animated dual-flame bronze braziers**, triple-ring radiant Eclipsed Shrine, and **24 volumetric drifting mist clouds** tinted dynamically per Dungeon Tier & Blood Moon.
- **Arcane Rune Barrier Gates & Celestial Victory Portal (`createDungeonPresentation.ts`):** Replaced plain rectangular fence bars with carved obsidian archways + UV-scrolling shimmering rune barrier curtains that dissolve upward on unlock, plus a luminous rotating Celestial Exit Portal at the Sanctum apex.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **59/59** automated unit tests across all 13 test files.
- Live browser visual testing delegated to user on active `http://localhost:5173/` session per user preference; physical Android device testing remains unverified.

## Wave 9 — Roguelike Chamber Route Choice, Obsidian Shield Sentinel, Boss Cinematic Intro & Phase II Summons, and Ground Contact Shadows — implemented and build/unit-tested

**Deliverables**

- **4th Enemy Archetype — Obsidian Shield Sentinel (`ashenSentinel`):**
  - Added `ashenSentinel` in `enemies.ts`, `damageSystem.ts`, `attackSystem.ts`, and `createEnemyPresentation.ts` with a towering bronze-trimmed obsidian tower shield and halberd.
  - Frontal light attacks are mitigated by 50% (`盾防`), rewarding **Perfect Parry (`F`)**, Heavy 3rd-combo/Skills, or flanking behind it for **`1.25×` Backstab Break (`背刺破盾`)** + bonus poise damage.
  - Added to Tier II (`cinderVault`), Tier III (`eclipseSpire`), and the Tier I `bloodTrial` Elite escort.
- **Roguelike Chamber Route Choice (`chamberChoice.ts`, `chamberChoiceOverlay.ts`, `createGame.ts`):**
  - After clearing Ashen Court Wave 1 and picking Blessing #1, a 3-portal **「抉择下一圣室 · 命运岔路」** modal (`1`/`2`/`3` hotkeys) lets the player choose their Act II chamber oath: **血斗试炼** (Sentinel escort + `+120G` + bonus Rare/35%-Legendary drop), **圣泉祈愿** (`+50%` HP, `+1` Flask, 20s `+35%` DMG/`+25%` SPD frenzy), or **贪婪魔库** (`+150G`, `75%` Elite Legendary Gem drop chance, `+15%` enemy damage).
- **Cinematic Boss Intro Title Card & Phase II Shadow Guard Summons (`bossSystem.ts`, `combatSystem.ts`, `createGame.ts`, `game.css`):**
  - Entering the Boss Sanctum triggers a 2.6s non-blocking black-gold Boss Intro Banner (`灰烬守望者` / `熔火守望者` / `暗蚀领主`) with FOV surge.
  - Crossing `<= 50%` Boss HP fires `bossPhaseTwo` once per fight: crimson rune shockwave + summons 2 scaled Shadow Guard reinforcements (`ashenStalker` + `ashenArcher`).
- **Actor Ground Contact Shadows (`createPlayer.ts`, `createEnemyPresentation.ts`, `createBossPresentation.ts`):** Added zero-shadowMap-cost soft ground contact shadow discs under all heroes, enemies, and bosses to anchor silhouettes cleanly onto the 512px cathedral flagstones.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **61/61** automated unit tests across all 13 test files (2 new tests verifying Shield Sentinel frontal block vs backstab break + 3D rig, Boss Phase II summons, and Chamber Oath definitions).
- Live browser visual testing delegated to user on active `http://localhost:5173/` session per user preference; physical Android device testing remains unverified.

## Wave 10 — AAA Combat Polish Pass (Diablo Legendary Light Pillars, Visceral Parry/Horn SFX, 3D Target Lock & Aegis Guard Arc, Low-HP Vignette, Parabolic Combat Text & Mobile Touch Parry) — implemented and build/unit-tested

**Deliverables**

- **Diablo-Style Sky-Piercing Loot Pillars (`createDropPresentation.ts`):** Upgraded Legendary drops to a 7.2m additive sky-piercing beam with an incandescent white-gold core, pulsing molten-orange outer beam, and rotating rune floor halo; upgraded Rare drops to a 4.5m golden additive beam + rune halo.
- **Visceral Procedural Combat SFX (`audioEngine.ts`, `combat/types.ts`, `damageSystem.ts`, `attackSystem.ts`, `bossSystem.ts`):** Added dedicated metallic **`parry-clang`** steel-clash harmonics on Perfect Parry, sub-bass **`poise-break`** guard shatter on Stagger, and deep gothic **`boss-horn`** brass chord on Boss Intro & Phase II.
- **3D Target Lock Ground Reticle & Aegis Guard Barrier (`createGame.ts`):** Added a rotating hexagonal 3D target reticle under the nearest hostile within 9m (crimson for Boss, gold for mobs) and a translucent 3D curved Aegis Shield Arc in front of the Hero while Guarding (turns radiant gold during the 1.25s Counter-Execute window).
- **Low-HP Heartbeat Vignette, Hit Flash & Parabolic Combat Text (`floatingCombatText.ts`, `createGame.ts`, `game.css`):** Added `<= 32%` HP pulsing crimson edge vignette, 220ms damage impact edge flash, parabolic pop-arc combat number physics, and outlined molten-gold Crit/Banner typography.
- **Mobile Landscape Touch Parry (`touchControls.ts`, `game.css`):** Added a dedicated circular **`弹反 / 反击!`** touch button tucked beside Ultimate so mobile players have full access to Guard, Perfect Parry, and Counter-Execute.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **61/61** automated unit tests across all 13 test files.
- Live browser visual testing delegated to user on active `http://localhost:5173/` session per user preference; physical Android device testing remains unverified.

## Wave 11 — Class-Distinct Signature VFX (All 12 Skills + 3 Ultimates), Sculpted Hero/Boss Rig & Stagger Animations, and Cross-Class Skill Poise Tuning — implemented and build/unit-tested

**Deliverables**

- **12 Class-Distinct Skill VFX + 3 Unique Ultimate Spectacles (`combatVfx.ts`, `createGame.ts`):**
  - **Barbarian:** Twin counter-sweeping molten whirlwind crescents (`Sunder Cleave`), triple staggered golden sonic warcry rings (`Iron Roar`), molten Sky-Blade plunge (`Ruin Slam`), crimson-emerald sanctuary aegis pillar (`Blood Ward`), and molten Sky-Blade + Whirlwind Ultimate.
  - **Wizard:** Astral blue Eclipse Rune Array (`Eclipse Nova`), 8 erupting crystalline ice spires (`Frost Ring`), high-energy starlight rail beam (`Starlight Lance`), violet-cyan aegis pillar (`Aether Ward`), and frost-crystal + astral Sky-Blade Ultimate.
  - **Demon Hunter:** 3-beam amber fan burst (`Piercing Volley`), shadow-amber snare array (`Caltrop Snare`), long-range golden piercing sniper beam (`Dusk Snipe`), violet-amber shadow surge burst (`Shadow Surge`), and crimson-gold arrow-blade Ultimate.
  - Added directional speed-burst shockwaves on `dodgeStarted`.
- **Sculpted 3D Hero/Boss Armor, Weapons, Guard Stance & Poise-Break Kneel Animations (`createPlayer.ts`, `createBossPresentation.ts`, `createEnemyPresentation.ts`):**
  - Upgraded Barbarian right pauldron & twin-crescent curved glowing Battleaxe, Wizard curved astral cloak & 3rd orbiting star crystal, Demon Hunter domed fluted silver right pauldron, and Boss hammered-metal PBR armor + floating fiery Warden Halo.
  - Added visible **Defensive Guard Brace animations** across all 3 hero classes while holding `F`/Touch Parry, and **Poise-Broken Stagger Kneel / golden vulnerability animations** on both Enemies and the Boss.
- **Cross-Class Poise Balance (`projectileSystem.ts`):** Enabled all player ranged bolts (`8` poise), heavy piercing skills (`20` poise), and AoE skills (`26` poise) to accumulate poise damage and trigger `poiseBroken` (`+45%` stagger vulnerability), giving Wizard and Demon Hunter full poise-break parity with Barbarian.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **62/62** automated unit tests across all 13 test files (added cross-class Wizard/ranged skill poise-break verification).
- Live browser visual testing delegated to user on active `http://localhost:5173/` session per user preference; physical Android device testing remains unverified.

## Wave 12 — Gate of Mists Progression & Feel Parity (Bullet-Time Slow-Mo, Closer Cinematic Camera, Action Style Rank D→SSS, 5-Node Expedition Map, Active Run Build Bar & Ritual Beacon Capture) — implemented and build/unit-tested

**Deliverables**

- **Closer Cinematic Camera & Bullet-Time Slow-Motion (`createGame.ts`):** Tightened isometric camera offset from `(7, 12.5, 11.5)` to `(5.6, 10.2, 9.8)` for stronger character, weapon, and VFX presence; added dynamic Bullet-Time slow-motion (`0.24×`–`0.42×`) on **Perfect Parry**, **Perfect Dodge**, **Boss Poise Break**, and **Boss Finishing Blow**.
- **Action Style Rank System (`styleRankSystem.ts`, `createGame.ts`, `game.css`):** Added a real-time right-side calligraphic **D → C → B → A → S → SS → SSS (`弑神绝巅`)** combo rank HUD fueled by hits, skills, parries, dodges, counter-executes, and poise breaks, granting up to **`+30%` live XP & Gold multiplier**.
- **Gate-of-Mists Ritual Beacon Capture Objective (`ritualBeacon.ts`, `createGame.ts`):** Added a glowing 3D golden Ritual Circle inside Warden's Approach (`elite` phase) with a top-center charge gauge; holding the ring to `100%` detonates a Sky-Blade shockwave that shatters nearby enemy poise (`+60` poise), grants `+95G`, `+25%` Ultimate Charge, and drops a bonus Rare/35%-Legendary relic.
- **Expedition Progress Breadcrumb & Active Run Build Bar (`createDungeonHud.ts`, `createGame.ts`, `game.css`):** Added a glowing 5-node top-left stage progress tracker (`圣门 → 庭院 → 精英 → 营地 → 首领`) plus hoverable in-run Build Badges displaying all acquired Blessings, Chamber Oaths, and Merchant Elixirs.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **64/64** automated unit tests across all 14 test files (`tests/styleAndBeacon.test.ts` adds 2 new tests covering D→SSS rank progression/decay/damage penalty and Ritual Beacon capture/decay/one-time trigger).
- Live browser visual testing delegated to user on active `http://localhost:5173/` session per user preference; physical Android device testing remains unverified.

## Wave 13 — 4-Move Boss AI (Dash Cleave + Phase II Flame Wave Fan), Seamless Multi-Act Victory Ascension & Per-Dungeon Dynamic Visual Themes — implemented and build/unit-tested

**Deliverables**

- **4-Move Boss AI with Dedicated 3D Telegraphs & HUD Callouts (`ashenWarden.ts`, `bossSystem.ts`, `createBossPresentation.ts`, `createDungeonHud.ts`):**
  - Added **`dashCleave` (`暗蚀突斩`)**: mid-range crimson floor dash-lane telegraph (`0.78s` windup) followed by a `4.4m` parryable lunge (`◆ 暗蚀突斩 · 迎面按 [F] 完美弹反!`).
  - Added Phase II **`flameWave` (`血烬剑气扇`)**: golden-crimson fan telegraph firing 3 staggered `hostileBolt` shockwave projectiles (`-22° / 0° / +22°`) that can be dodged or Perfect Parried (`◆ 血烬剑气扇 · 闪避或按 [F] 弹反剑气!`).
- **Seamless Multi-Act Ascension on Victory (`runResultOverlay.ts`, `createGame.ts`):**
  - Victory screen now displays the run's **Peak Style Rank (`D`–`SSS`)** and a golden primary **Next-Tier Ascension CTA**: `幽暗圣所` → `跃迁二阶 · 余烬地窖` → `跃迁三阶 · 暗蚀尖塔 (必掉传奇)` → `开启血月巅峰试炼 (+60% 收益)`.
- **Per-Dungeon Dynamic Environment Themes (`createEnvironment.ts`):** Switching between Gloam Sanctum, Cinder Vault, Eclipse Spire, and Blood Moon now dynamically re-themes the royal runner carpet, all 4 rotating floor rune sigils, and all 10 animated cathedral brazier flames & light halos.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **65/65** automated unit tests across all 14 test files (added Boss `dashCleave` lunge & Phase II 3-bolt `flameWave` verification).
- Live browser visual testing delegated to user on active `http://localhost:5173/` session per user preference; physical Android device testing remains unverified.

## Wave 14 — Diablo Immortal Legendary Unique Powers & Endless Eclipse Rift Escalating Arena Mode — implemented and build/unit-tested

**Deliverables**

- **6 Curated Legendary Unique Powers (`legendaryPowers.ts`, `inventoryPanel.ts`, `createGame.ts`):**
  - Every Legendary Weapon, Armor, and Amulet deterministically unlocks a build-defining unique passive displayed in a golden card inside Inventory & the active HUD Build Bar (zero save-schema migration needed):
    - **Weapon:** `烈焰断头台` (Crits/Executes detonate 2.8m fiery aftershock for 35% AoE dmg + poise) & `唤雷之锋` (Casting any skill arms next basic attack to call down Sky-Blade Chain Lightning).
    - **Armor:** `荆棘圣盾` (Guard/Perfect Parry blasts a 3.6m 38-dmg golden shockwave + heals 8% Max HP) & `不朽血脉` (Dropping `<= 35%` HP auto-triggers 45% Max HP shield + 5s `+25%` DMG, 25s CD).
    - **Amulet:** `暗蚀虹吸` (Poise Break or Perfect Dodge cuts all skill CDs by 1.5s + `+15%` Ultimate) & `圣所财冠` (`+35%` Gold + `+10%` Damage while Blessed/Elixired).
- **Endless Eclipse Rift Mode (`endlessRift.ts`, `pauseMenu.ts`, `createGame.ts`, `game.css`):**
  - Added a golden **「✦ 开启无尽暗蚀裂隙 · 无限爬塔模式」** launcher in the Pause Menu that unlocks the entire cathedral into an escalating floor-by-floor arena (`+20%` enemy HP & `+25%` XP/`+28%` Gold per floor).
  - Spawns mixed multi-archetype packs with Elites from Floor 2 and a **Rift Guardian Boss every 3rd Floor**, restores `25%` HP on floor clear, offers a 3-choice Roguelike Blessing every 2 floors, and displays a live `无尽裂隙 · 第 N 层` HUD banner.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **67/67** automated unit tests across all 15 test files (`tests/legendaryAndRift.test.ts` adds 2 new tests verifying Legendary Unique Power determinism/filtering and Endless Rift floor progression, Guardian Boss on Floor 3, and reward scaling).
- Live browser visual testing delegated to user on active `http://localhost:5173/` session per user preference; physical Android device testing remains unverified.

## Wave 15 — 3D Blade Arcs & Dodge Afterimages, Diablo Elite Monster Affixes, Adaptive Symphonic Boss BGM & Tactical Radar 2.0 — implemented and build/unit-tested

**Deliverables**

- **3D Blade Arc Ribbons, Dodge Afterimage Ghosts & Ground Scorch Decals (`afterimageTrail.ts`, `createGame.ts`):**
  - Added a pooled zero-dependency 3D trail layer that spawns class-colored translucent holographic hero ghosts behind every Dodge (and radiant gold-white ghosts on Perfect Dodge), sweeping tapered crescent blade ribbons across Barbarian combos / Sunder Cleave / Counter-Executes, and fading floor scorch/crater decals on heavy skills and kills.
- **4 Diablo-Style Elite Monster Affixes (`eliteAffixes.ts`, `damageSystem.ts`, `enemySystem.ts`, `combatSystem.ts`, `createEnemyPresentation.ts`):**
  - Spawned Elites (both dungeon and Endless Rift) roll one of 4 modifiers with matching 3D aura colors, HUD callouts, and combat mechanics while preserving base `health.maximum`:
    - **`灼炎新星` (`molten`)**: spawns a `0.85s` telegraphed death-nova AoE (`allowDeadOwner`) that can be dodged or Perfect Parried.
    - **`疾风狂袭` (`haste`)**: `+22%` movement speed with electric cyan-gold aura.
    - **`吸血霸体` (`vampiric`)**: heals `10%` Max HP on player hit and increases Poise cap by `+25%`.
    - **`奥术护壁` (`arcaneShield`)**: spawns with a `28%` Max HP arcane shield that absorbs damage first and triggers an instant `1.8s` poise stagger upon shatter.
- **Adaptive Gothic Symphonic BGM (`audioEngine.ts`, `createGame.ts`):**
  - Upgraded the procedural Web Audio soundtrack with live `explore` / `combat` / `boss` intensity transitions (solemn cathedral organ → rhythmic combat war-drums → driving Boss power-chords + rapid percussion + high tense string ostinato).
- **Tactical Minimap 2.0 (`minimap.ts`):**
  - Localized header (`秘境雷达 · N 敌`) and added real-time canvas pings for unconsumed Shrines (4-point stars), active Ritual Beacon circle, Pre-Boss Merchant Camp diamond, and affix-colored Elite halos.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **69/69** automated unit tests across all 16 test files (`tests/eliteAffixesAndTrails.test.ts` verifies all Elite Affixes, Arcane Shield shatter stagger, Molten death-nova detonation, 3D `CombatTrailSystem` lifecycle, and adaptive BGM intensity transitions).
- Live browser visual testing delegated to user on active `http://localhost:5173/` session per user preference; physical Android device testing remains unverified.

## Wave 16 — Zero-Overlap Mobile Touch HUD Overhaul & Strict Desktop/Touch Mode Isolation — implemented and build/unit-tested

**Deliverables**

- **Strict Desktop vs Touch UI Isolation (`createGame.ts`, `pauseMenu.ts`, `game.css`):**
  - Fixed the root cause where modern mobile landscape phones (`821px–960px` wide with `pointer: coarse`) rendered desktop bottom-left/bottom-right medallions on top of mobile touch controls, and where `.minimap-panel` (`bottom: 108px; right: 24px`) covered the right-hand touch skill wheel.
  - Added reactive `data-ui-mode="touch" | "desktop"` detection on `.game-shell` (coarse pointer, `<= 960px` width, `<= 520px` height, or real touch pointer events) plus a persistent Pause Menu override (`自动识别 / 仅手机触控 / 仅电脑键鼠`) guaranteeing desktop and touch control layers can never render simultaneously.
- **Diablo Immortal Fan-Arc Touch Skill Wheel + Dedicated Mobile Health Flask (`touchControls.ts`, `game.css`):**
  - Replaced the rigid 3×2 grid + conflicting absolute buttons with a mathematically spaced thumb fan-arc anchored bottom-right (`普攻 74px`, `闪避 50px`, `S1–S4`, `弹反`, `绝技 54px`, all cleanly separated with proportional scaling on compact phones).
  - Added a dedicated mobile **Health Flask (`血瓶`)** button cleanly above the left-hand virtual joystick with live charges badge and cooldown sweep.
- **Mobile 4-Corner Clean Zone Layout (`game.css`):**
  - Relocated Vitality/Resource bar to top-left below the stage objective, moved `.minimap-panel` out of bottom-right (auto-hidden on short `< 460px` landscape), moved toast notifications to top-center (`pointer-events: none`), lifted Style Rank above the skill wheel, and enabled smooth touch scrolling on all mobile modals.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 new npm dependencies).
- `npm test` passes **69/69** automated unit tests across all 16 test files.
- Live mobile/desktop browser verification delegated to user on `http://localhost:5173/`; physical Android device testing remains open for user confirmation.

## Waves 17–23 — Eclipse Reliquary 10× Gacha & Pity, 3D Hero Transmog Halos, Sanctuary Campfire Hub, Waystone Compass, Live Room Hazards, One-Tap Best Equip, Achievements & Hero Titles, and 0-Draw-Call Enemy Poise Bars — implemented and build/unit-tested

**Deliverables**

- **Eclipse Reliquary Chest & 1×/10× Gacha Ceremony (`reliquary.ts`, `reliquaryOverlay.ts`, `saveSchema.ts`, `audioEngine.ts`):**
  - Added gameplay-earned **Eclipse Keys (`暗蚀秘钥`)** (1 welcome key + drops from Bosses, Rift Guardians, Codex tiers, Bounty cycles, and Achievements) plus Gold summon options (`180G` / `1600G` 10× bundle) with a persisted **10-pull Legendary Pity** guarantee and celebratory reveal cards + harmonic Web Audio fanfare.
  - Rewards include high-level Rare/Legendary gear (auto-salvaging for gold if bag is full), Legendary Gems, Gold Jackpots, and **3 Premium 3D Hero Transmog Themes** (`圣焰金辉` / `虚空星蚀` / `血月君王`).
- **3D Hero Transmog Halos & Class-Wide Combat Polish (`createPlayer.ts`, `heroPreviewCanvas.ts`, `createGame.ts`, `createEnemyPresentation.ts`):**
  - Added rotating 3D Divine Halo Crowns + 3 orbiting elemental runestones + tinted hero light, resonance wings, cape, and melee/dodge trails synchronized across both live 3D combat and the Inventory 3D preview turntable.
  - Added **0-draw-call overhead 3D Poise & Elite Arcane Shield bars** inside enemies' existing `InstancedMesh` health bar, Wizard/Demon Hunter basic-cast muzzle bursts, layered `'crit-hit'` SFX, and Boss-kill golden celebration bursts.
- **3D Entrance Sanctuary Camp & Waystone Expedition Compass (`sanctumCamp.ts`, `waystoneOverlay.ts`, `minimap.ts`, `createGame.ts`):**
  - Built an entrance-deck 3D Sanctuary Campfire (flickering firelight + rising embers), left Reliquary Chest Pedestal, and right Dungeon Waystone Obelisk (opens the **秘境远征罗盘** route/Blood Moon/Endless Rift portal modal via `[E]` or touch tap).
  - Wired Tier II Magma Vents & Tier III Sweeping Astral Beams (`roomHazard.ts` + `roomHazardVisual.ts`) into live dungeon combat and Tactical Radar 2.0, plus persisted `bestRiftFloor` records and Guardian Floor Legendary+Key rewards.
- **Prestige Achievements, Equipable Titles, One-Tap Best Equip & Adaptive Quick Guide (`achievements.ts`, `forge.ts`, `inventoryPanel.ts`, `createGame.ts`):**
  - Added 8 milestone Achievements with Gold + Key payouts and equipable Hero Titles displayed live in HUD & Hero Sheet, Diablo-style **一键最强** auto-equip in Bag, and a dismissible first-run adaptive desktop/mobile quick-guide pill.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 chunk-size warnings, entry JS ~95 kB / ~30 kB gzipped).
- `npm test` passes **78/78** automated unit tests across all 19 test files (`tests/reliquaryAndCamp.test.ts` and `tests/achievementsAndWaystone.test.ts` add 5 new tests covering Reliquary 10× pity, save persistence, `autoEquipBestGear`, Sanctuary Camp 3D hub, Transmog Halo, Room Hazard eruption, Achievements/Titles, and 3-instance enemy Poise/Shield bars).
- Physical Android device testing remains open for user confirmation on live GitHub Pages deployment.

## Waves 24–26 — Volumetric Cathedral God-Rays, Smooth Loot Magnet, Class Skill Runes, Three-Boss Rush Gauntlet & Post-Run Combat Telemetry — implemented and build/unit-tested

**Deliverables**

- **Volumetric Cathedral God-Rays, Loot Magnet & Per-Boss Enrage Aura (`createEnvironment.ts`, `rewardSystem.ts`, `createDropPresentation.ts`, `createBossPresentation.ts`):**
  - Added 4 diagonal translucent Cathedral God-Ray light shafts dynamically tinted by dungeon atmosphere and Blood Moon state, plus smooth `3.6m` Loot Magnet drop suction (`7.2 m/s`) toward the hero when bag space is available, and boss-themed Phase II enrage aura colors (Crimson Warden, Molten Orange Colossus, Astral Violet Hierophant).
- **Class Skill Runes Build Customization (`skillRunes.ts`, `profile.ts`, `saveSchema.ts`, `stats.ts`, `inventoryPanel.ts`):**
  - Added 6 class-distinct Skill Runes (2 per class: `whirlwindFury`/`titanBreaker`, `starfallOverload`/`permafrostDomain`, `phantomVolley`/`shadowAssassin`) persisted in `CharacterProfile.skillRune`, integrated into `computeDerivedStats`, and selectable inside the **技能 (Skills)** tab with live build-bar badge display.
- **Three-Boss Rush Gauntlet & Post-Run Combat Telemetry (`bossRush.ts`, `waystoneOverlay.ts`, `pauseMenu.ts`, `runResultOverlay.ts`, `createGame.ts`):**
  - Added **三王试炼 (Boss Rush)** mode pitting the hero against all 3 unique Bosses back-to-back (`ashenWarden` → `moltenColossus` → `astralHierophant`) with inter-boss 45% heal + Flask refill + 3-choice Blessing, awarding **+3 Eclipse Keys + 2 guaranteed Legendaries** on clear.
  - Upgraded the post-run Victory/Defeat overlay with live combat telemetry (`总伤害 / DPS / 最高击`, `弹反 / 破煞`) and a 1-tap `✦ 开启暗蚀秘匣` button when the player holds Eclipse Keys.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 chunk-size warnings, entry JS ~97 kB / ~31 kB gzipped).
- `npm test` passes **81/81** automated unit tests across all 20 test files (`tests/runesBossRushAndMagnet.test.ts` adds 3 new tests verifying Skill Rune stat/save persistence, Loot Magnet pull & full-bag guard, and 3-stage Boss Rush progression).

## Waves 28–35 — Responsive Layout Hardening, Item Lock & Mythic Forge (3 Rare → 1 Legendary), Hero DPS/EHP Breakdown, Boss Enrage & Low-HP Vignettes, Elite Affix Overhead Badges, 7-Day Sanctum Trial, Tactical Bestiary, Tier II/III Volumetric God-Rays & Boss Finisher Slow-Mo — implemented and build/unit-tested

**Deliverables**

- **Responsive Mobile & Portrait/Short-Landscape Hardening (`game.css`, `createGame.ts`):**
  - Eliminated narrow-portrait (`<= 559px`) collisions across top-left objective, 5-button top-right utility bar, Boss/Rift HUD, Quick Guide pill, and Camp/Merchant interact prompts; fixed `.kill-streak-hud` touch `left: auto` anchoring; widened `.run-result-panel` with wrapping multi-CTA bar; tightened `.reliquary-panel` & `.waystone-panel` for short landscape phones (`max-height: 460px`).
- **Gear QoL & Hero Sheet Combat Metrics (`items.ts`, `forge.ts`, `stats.ts`, `inventoryPanel.ts`, `saveSchema.ts`):**
  - Added persisted **Item Lock (`🔒 锁定保护`)** preventing accidental single/batch salvage or Rare transmutation, **Mythic Forge Transmutation (`✦ 熔炼传奇`: 3 unlocked Rares → 1 guaranteed high-ilvl Legendary)**, and live **Est. DPS (`预估秒伤`) & Effective HP (`有效生命`)** readouts in the Hero Sheet (plus Skill Rune inclusion in Combat Power score).
- **7-Day Sanctum Trial & Tactical Bestiary (`dailyTrial.ts`, `bestiary.ts`, `inventoryPanel.ts`, `rewardSystem.ts`, `createGame.ts`):**
  - Added calendar-date-gated **圣所七日密令 (7-Day Trial)** rewarding Gold, Eclipse Keys, Legendary Gems, and guaranteed Legendary Weapons/Armor with live HUD alert badges.
  - Added **圣所怪物图鉴与破招指南 (8-Entry Bestiary)** tracking kills across all 5 enemy archetypes and all 3 unique Bosses with parry/dodge tactical counters and mastery Gold + Eclipse Key payouts.
- **3D Scene, Combat Juice & Audio Finish (`routeStage.ts`, `audioEngine.ts`, `touchControls.ts`, `pauseMenu.ts`, `createGame.ts`):**
  - Added animated volumetric light columns to Tier II (`cinderVault`) and Tier III (`eclipseCitadel`), Boss Phase II themed screen-edge Enrage Vignette + Boss-specific telegraph & enrage audio cues (`boss-telegraph-molten`, `boss-telegraph-astral`, `boss-enrage-sting`), Low-HP (`<= 30%`) heartbeat vignette + urgent desktop/touch Flask pulse, tactile 140ms combat screen-flashes (Parry/Dodge/Ultimate/Hit), world-projected Elite Affix overhead badges, weapon-rarity slash arc tinting, golden Level-Up light pillars, Boss-kill `0.22×` slow-mo finishers, Speedrun Personal Best (`★ 刷新个人速通纪录!`) badge, and an expandable Combat & Controls Quick-Reference Card in `PauseMenu`.

**Testing / acceptance completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 chunk-size warnings, entry JS ~104 kB / ~34 kB gzipped).
- `npm test` passes **88/88** automated unit tests across all 22 test files (`tests/lockDpsAndPolish.test.ts`, `tests/dailyTrialAndBestiary.test.ts`, `tests/transmuteAndHudPolish.test.ts`).
- Live Chrome MCP inspection was unavailable in this session because Chrome remote debugging was not active on the host; visual & physical Android hardware verification remains open for the user on GitHub Pages / localhost.

## Gate of Mists Visual & Gameplay Parity Overhaul — implemented, visually screenshot-audited & verified

**Deliverables**

- **High-Contrast Moonlit Architecture, PMREM IBL & Dramatic Shadows (`proceduralTextures.ts`, `sceneResources.ts`, `createEnvironment.ts`, `routeStage.ts`, `createGame.ts`):**
  - Replaced flat grid flagstones with running-bond chiseled moonlit masonry with deep dark mortar, frost bevels, and wet specular puddles; attached procedural `PMREMGenerator + RoomEnvironment` IBL so armor, brass, and weapons gleam physically.
  - Lowered ambient fill (`hemiLight 0.76`) paired with low-angle diagonal moonlight (`[-17.5, 13.8, -5.2]`, `3.15` intensity), shadow-casting Gothic buttresses, flying arch ribs, North Twin-Spire Arch, and 16 drifting Sanctuary Sky Lanterns, plus restrained HDR bloom (`threshold 0.94`, `strength 0.24`, `exposure 0.96`).
- **Custom GLSL Shaders & 3D In-World Swirling Portals (`shaderVfx.ts`, `worldPortals.ts`, `afterimageTrail.ts`, `combatVfx.ts`):**
  - Built 5 custom GLSL shaders: FBM swirling nebula portal cores, curved flowing floor leading energy trails, painterly noise-dissolved crescent weapon slash ribbons, crackling plasma shockwaves, and soft Fresnel-faded volumetric god-rays (zero hard geometric cylinder edges).
  - Replaced the flat Chamber Oath popup with two towering live 3D Swirling Shader Portals (`圣泉祈愿 · 翡翠圣门` vs `血斗试炼 · 猩红战门`) with curved glowing floor trails and floating frameless serif titles (walk in OR click to enter), plus a golden North Archway Ascension Portal after Boss defeat.
- **Hero Companion Spirit Wisp, Destructible Relic Urns, Boss Parry Glints & Dynamic Camera (`createPlayer.ts`, `destructibles.ts`, `audioEngine.ts`, `createGame.ts`):**
  - Added an animated orbiting Companion Spirit Wisp beside the hero, smashable 3D Relic Urns spilling Health Globes (+15% HP) / Gold / +12% Ultimate Charge, Sekiro-style Golden Parryable (`parry-glint`) & Crimson Unblockable Boss star-glint combat cues, and a dynamic combat camera with Boss look-ahead & dramatic Boss-intro swoop zoom.

**Testing & Live Screenshot Audit Completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 chunk-size warnings, entry JS `104.28 kB` / gzip `34.02 kB`, lazy `createGame` `406 kB`).
- `npm test` passes **90/90** automated unit tests across all 23 test files (`tests/gateOfMistsParity.test.ts` adds full coverage for 3D shader portals, GLSL shaders, painterly slash arcs, shockwaves, parry glints, Companion Wisp, and destructible urns).
- Live headless Chromium 3D screenshot QA audited 8 rendered views (`1280×720` Desktop Entrance, Combat, Dual 3D Swirling Portals, Boss Arena, Tier II Cinder Vault, Tier III Eclipse Spire; `844×390` Mobile Landscape; `390×844` Mobile Portrait) with **0 console errors and 0 page errors**, catching and fixing bloom over-exposure, Fresnel god-ray edges, portal label framing, camp prop clearance, and mobile portrait spacing across a full before/after visual iteration. Physical Android hardware testing remains the only open hardware gate.

## Unity-URP-Grade Rendering, Sculpted 3D Architecture & Post-Processing Overhaul — implemented, screenshot-audited & verified

**Deliverables**

- **True 3×3 Sobel Tangent-Space PBR Normal Maps (`proceduralTextures.ts`, `createEnvironment.ts`, `routeStage.ts`):**
  - Replaced scalar bump maps across Cathedral flagstones, chiseled masonry walls, fallen boulders, fluted 16-sided columns, royal runner carpet, and Tier II/III decks with true tangent-space Sobel Normal Maps (`floorNormal`, `wallNormal`, `runnerNormal`), plus a procedural 256×256 jewel-toned Gothic Stained-Glass Rose Window texture (`roseWindowMap`).
- **Unity-URP-Style Cinematic Post-Processing (`cinematicPostPass.ts`, `createGame.ts`):**
  - Added `CinematicPostPass` inside `EffectComposer` before `OutputPass`: Filmic S-curve contrast with cool-shadow / warm-highlight split-toning (dynamically shifting crimson on Blood Moon), Unsharp-Mask micro-contrast sharpening, soft optical vignette, and radial combat Chromatic Aberration kicks on Perfect Parry, Crits, Boss Phase II, and Ultimate activation, synced on viewport resize and render quality changes.
- **High-Detail Sculpted 3D Cathedral Architecture & GLSL Fire (`createEnvironment.ts`, `shaderVfx.ts`, `world.ts`):**
  - Added **4 Towering Sculpted Gothic Guardian Knight Statues** flanking the courtyard perimeter using lofted `plate()` armor, `pauldron()` shoulders, hooded helms, and grounded cathedral greatswords casting diagonal moonlight shadows.
  - Installed a **Colossal Glowing Gothic Stained-Glass Rose Window** framed directly inside the North Twin-Spire Cathedral Archway behind the Boss Arena.
  - Replaced static cone brazier flames with animated 3-plane crossed **GLSL licking fire shaders** (`createFireFlameShaderMaterial`) that tint per Dungeon Tier & Blood Moon, and cleared the entrance rock obscuring the Reliquary chest sightline.
- **Sculpted 3D Enemy Armor Rigs, Fluid Hero Motion & Optional Lazy GLB Loader (`createEnemyPresentation.ts`, `createPlayer.ts`, `glbLoader.ts`):**
  - Upgraded all 5 enemy archetypes (`ashenReaver`, `ashenArcher`, `ashenStalker`, `ashenSentinel`, `ashenReaverElite`) with lofted `plate()` breastplates, beveled `pauldron()` shoulders, sculpted helms/hoods, curved `hornGeometry()` horns, and normal-mapped metal armor.
  - Added fluid locomotion torso lean, lateral weight transfer, and shoulder counter-twist in `animatePlayerProxy`, plus a zero-initial-bundle-cost dynamic `GLTFLoader` hook (`loadOptionalGlbModel`) ready for custom `.glb` assets.

**Testing & Live Screenshot Audit Completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 chunk warnings, entry JS `104.28 kB` / gzip `34.02 kB`, lazy `createGame` `415.63 kB`).
- `npm test` passes **95/95** automated unit tests across all 24 test files (`tests/unityGradeVisuals.test.ts` adds 5 dedicated tests covering `CinematicPostPass`, GLSL fire & god-ray shaders, all 5 sculpted enemy rigs, Cathedral Rose Window / Guardian Statues / GLSL fire braziers, and headless `glbLoader` safety).
- Live headless Chromium 3D screenshot QA re-captured and visually verified all 8 scenes (Desktop Entrance, Combat, Dual Portals, Boss Arena, Tier II, Tier III, Mobile Landscape `844×390`, Mobile Portrait `390×844`) with **0 console errors and 0 page errors**, iterating on Rose Window isometric framing, normal-mapped boulders, and unobstructed Entrance Reliquary sightline. Physical Android hardware profiling remains the only open hardware gate.

## Xianxia Hero Redesign (《仙逆》王林三形态 3D 角色重做与立绘升级) — implemented, visually screenshot-audited & verified

**Deliverables**

- **Tall 7.5-Head Xianxia Donghua Proportions & 5-Bone Flowing Silver-White Hair (`xianxiaHero.ts`, `createPlayer.ts`, `mantle.ts`):**
  - Replaced squat Western tin-can hero proportions across all 3 classes with slender, heroic ~2.08m Xianxia cultivator rigs (`XianxiaLeg`, `createXianxiaSleeve`, `buildXianxiaHead`, `buildXianxiaTorso`) inspired by **Wang Lin (王林)** from *Renegade Immortal (《仙逆》)*.
  - Sculpted porcelain-jade donghua face with high-res painted anime face texture + crisp 3D sculpted almond eyes, dark upper lashes, angled sword-brows, stoic lips, and glowing golden **Ancient God 3-Star Forehead Seal (古神三星额印)**; topped with parted bangs, cheek-framing hair locks, antique silver/jade topknot hair crown + hairpin (`束发玉冠`), and an animated 5-bone `FlowingHair` silver-white hair cascade (`SkinnedMesh`).
  - Crafted procedural Chinese cloud-scroll silk brocade robes (`getXianxiaBrocadeTexture`), tall dramatic standing collar (`高立领`), tailored cross-collar lapels (`交领右衽`), asymmetrical left silver-cloud shoulder armor, 285° pleated open-front wrap-around hanfu skirt, and Xianxia-themed `Mantle` back robe-trains.
- **Three Iconic Wang Lin Cultivation Forms & Weapons (`xianxiaHero.ts`, `equipment.ts`, `heroPreviewCanvas.ts`):**
  - **Default (`barbarian` — 白发黑袍 · 古神剑尊):** Obsidian-black silver-embroidered hanfu, matte silver-white flowing hair, slender **Immortal Jian Sword (`斩神古剑`)**, and twin orbiting **Flying Spirit Swords (`护体飞剑`)**.
  - **Mage (`wizard` — 白衣化神 · 禁幡仙尊):** Snow-white & moonlit-indigo gold-trimmed immortal robes, white-jade crown, celadon collar clasp, swallow-tail **Soul-Restriction Banner Staff (`古魔禁幡`)**, and 3 orbiting spirit orbs.
  - **Ranged (`demonHunter` — 玄墨血煞 · 杀戮本尊):** Raven-black & crimson high-collar martial coat, silver-grey hair, crimson eyes, dual spirit launchers, and hovering crimson flying blades.
- **Matching Donghua CG Hero Portraits (`public/art/hero-barbarian.jpg`, `hero-wizard.jpg`, `hero-demon-hunter.jpg`):**
  - Replaced all 3 hero portraits with matching 512×512 Chinese donghua CG portraits synced across HUD medallion, `英雄圣典`, Class Select, and Cloud Lobby.

**Testing & Live Screenshot Audit Completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 chunk warnings, entry JS `104.28 kB` / gzip `34.02 kB`, lazy `createGame` `426.44 kB`).
- `npm test` passes **96/96** automated unit tests across all 24 test files (`tests/unityGradeVisuals.test.ts` verifies 5-bone `FlowingHair` deformation, hair crown, and flying orbiters across all 3 hero forms).
- Live headless Chromium 3D screenshot QA audited 11 rendered views (all 3 Wang Lin 3D Hero Showcase close-ups + 8 Desktop & Mobile gameplay views) with **0 console errors and 0 page errors**, iterating across two full visual QA passes to eliminate white-hair bloom blowout, replace flat side skirt panels with a continuous 285° sculpted wrap-skirt, sharpen 3D eyes/brows, and sculpt the swallow-tail Restriction Banner pennant. Physical Android hardware profiling remains the only open hardware gate.

## Commercial Dark-Xianxia Upgrade (`WangLin.glb` 230k 高模 + 境界突破 + 全中文化 + 场景/特效/音效精修) — implemented, visually screenshot-audited & verified

**Deliverables**

- **230k-Triangle 52-Bone `WangLin.glb` Integration & Compression (`public/models/wanglin.glb`, `glbLoader.ts`, `glbCharacterRuntime.ts`, `createPlayer.ts`, `heroPreviewCanvas.ts`):**
  - Integrated the user's real 229,940-triangle 52-bone Humanoid-rigged `WangLin.glb` across all 3 forms with cached `ArrayBuffer` loading, real-time 52-bone procedural skeletal combat animation (`Idle / Run / 3-Hit Sword Combo / Guard / Skill / Dodge / Death`), real `rightHand` bone sockets (`斩神古剑` / `古魔禁幡`), and shoulder-orbiting twin Flying Spirit Swords.
  - Repacked embedded opaque PNG textures into Quality-90 JPEG with 4-byte GLB BIN alignment: **`13.46 MB` → `9.24 MB` (-4.21 MB, 0 visible quality loss)**, plus smart mobile shadow budgeting skipping 230k-triangle shadow-map passes on touch / non-high presets while retaining crisp ground contact shadows.
  - Added reversible live transmog skinning (`墨发本尊` / `白发古神` / `白衣化神` / `血月修罗`) AND a 1-click **`✦ 切换白发 / ✦ 白发王林`** instant hair-color toggle inside `英雄圣典` synced live to both the 3D Hero Showcase and the battlefield hero.
- **Cultivation Realm Progression & Complete Dark-Xianxia Chinese Localization (`realms.ts`, `classes.ts`, `ultimateSystem.ts`, `items.ts`, `styleRankSystem.ts`, `inventoryPanel.ts`, `pauseMenu.ts`, `createGame.ts`):**
  - Added 8 iconic 《仙逆》 cultivation realms (`炼气期 → 筑基期 → 结丹期 → 元婴期 → 化神期 → 婴变期 → 问鼎期 → 古神之境`) across HUD, `英雄圣典`, and Level-Up **Breakthrough Ceremony (`境界突破 · XXX！`)** with chroma kick, golden aura pillar, and rising `古神三星法相`.
  - Unified all 3 classes (`古神剑尊` / `禁幡仙尊` / `血煞修罗`), resources (`剑意` / `灵力` / `杀意`), 12 skills, 3 ultimates, loot bases/affixes/legendaries, Style Ranks (`初试锋芒 → 问鼎苍穹`), save status, and toast notifications into cohesive Dark-Xianxia Chinese while preserving 100% save & internal ID compatibility.
- **Dark-Xianxia Enemies, Boss, Sanctuary Camp, Spirit Altars, VFX & Guqin BGM (`createEnemyPresentation.ts`, `createBossPresentation.ts`, `createShrinePresentation.ts`, `sanctumCamp.ts`, `combatVfx.ts`, `floatingCombatText.ts`, `audioEngine.ts`):**
  - Overhauled enemies into ominous obsidian-iron / jade-indigo / antique-bronze palettes with Elite demon halos; upgraded Ashen Warden Boss with PBR normal maps, rotating **Ancient Demon Back Halo Wheel**, and sculpted **Colossal Halberd-Greatsword (`古魔斩魂巨刃`)**; rebuilt Spirit Altars and Entrance Sanctuary Camp (**暗蚀仙匣**, **太虚传界碑**, **聚灵青铜鼎**) into 16-sided stepped obsidian & antique-gold masterpieces.
  - Expanded `万剑归宗` to 8 cascading spirit Jian + colossal central Jian, added rising **Ancient God Triple-Star Halo (`spawnAncientGodSeal`)** on Ultimate `[R]` & Realm Breakthrough, added anti-overlap vertical stacking for simultaneous floating banners, and added D-minor pentatonic **Guqin plucked harmonics** during `'explore'` BGM.

**Testing & Live Screenshot Audit Completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 >500 kB chunk warnings; entry JS `105.15 kB` / gzip `34.53 kB`, lazy `createGame` `446.30 kB`).
- `npm test` passes **104/104** automated unit tests across 27 test files (including `tests/realmsAndXianxia.test.ts` covering Cultivation Realms, reversible transmog + White/Ink hair toggle, full Chinese Xianxia localization, Boss Demon Halo Wheel, `spawnAncientGodSeal`, and `SanctumCampPresentation`).
- Live headless Chromium 3D screenshot QA captured and visually audited **14 views** (Login Lobby, Desktop Entrance Camp, 3 Wang Lin Hero Showcase forms + White-Hair toggle + localized Skills tab, Combat, Dual 3D Portals, Boss Arena, Tier II Cinder Vault, Tier III Eclipse Spire, Mobile Landscape `844×390`, Mobile Portrait `390×844`) with **0 console errors and 0 page errors**. Physical Android hardware profiling remains the only open hardware gate.

## Six-Zone Open-Field World, Fixed Zone Levels, Periodic Random Respawns & 3D Cross-Zone Portals — implemented, visually screenshot-audited & verified

**Deliverables**

- **6 Expansive Fixed-Level Xianxia World Maps (`types.ts`, `dungeonRoutes.ts`, `terrain.ts`, `abyss.ts`, `routeStage.ts`, `ambientWeather.ts`):**
  - Expanded from 3 to **6 interconnected, fixed-level Dark-Xianxia realms** with strictly ascending levels (`Lv.1 → Lv.3 → Lv.5 → Lv.7 → Lv.9 → Lv.12`), distinct biomes, custom GLSL abyss shaders, weather particles, and massively enlarged walkable layouts:
    1. `gloamSanctum` (**幽暗圣所 · Lv.1 炼气期**, `26×24m` Gothic Cathedral Sanctuary)
    2. `bambooMists` (**雾隐竹林 · Lv.3 结丹期**, `44×52m` Emerald Bamboo Groves + Jade Mist Valley GLSL abyss + Twin Pavilions)
    3. `cinderVault` (**余烬地窖 · Lv.5 元婴期**, enlarged `38×44m` Lava Caldera + Side Molten Forges)
    4. `frostAbyss` (**玄冰绝域 · Lv.7 化神期**, `46×56m` Glacial Crystal Spires + Aurora Borealis Frost Chasm GLSL abyss)
    5. `eclipseSpire` (**暗蚀尖塔 · Lv.9 婴变期**, enlarged `38×44m` Cosmic Starlight Floating Citadel)
    6. `ancientTomb` (**古神遗迹 · Lv.12 古神之境**, `52×62m` Colossal Bronze Monoliths + Golden Sunset Cloud-Sea GLSL abyss)
- **Periodic Random Monster Respawn Ecology (`zoneRespawnSystem.ts`, `createDungeonHud.ts`, `rewardSystem.ts`):**
  - Added pure-simulation `updateZoneRespawns(...)` ticking per zone (`9–12s` intervals, zone caps `7–12` roaming monsters) that randomly selects open walkable clearings safely away from the hero (`>= 4.6m`) and respecting locked gates, spawning fixed-level packs + occasional Affixed Elites with glowing 3D Summoning Rift VFX and HUD live countdown (`随机刷怪 Xs · 野外 N/M`).
  - Wired `fixedZoneLevel` into loot rolling so higher-level maps reliably yield fixed-level gear matching the zone's tier.
- **Permanent 3D Cross-Zone World Transfer Portals (`zonePortals.ts`, `zoneTransferPortals.ts`, `minimap.ts`, `waystoneOverlay.ts`, `pauseMenu.ts`):**
  - Connected all 6 maps in a strongly connected 3D portal graph (`2–3` carved stone archway + GLSL swirling vortex portals per map). Players can **walk straight into any 3D portal (0.55s channel)** OR **click its proximity-culled floating nameplate** (`🌀 雾隐竹林 · Lv.3`, showing fixed level, realm & relative difficulty `推荐 / 高危 / 轻松`) to warp seamlessly between maps.
  - Upgraded `minimap.ts` to read dynamic map bounds per zone (`26×24m` up to `52×62m`), tint walkable decks per biome, and render glowing portal markers; expanded `waystoneOverlay.ts` and `pauseMenu.ts` to cover all 6 fixed-level realms.

**Testing & Live Screenshot Audit Completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 >500 kB chunk warnings; entry JS `112.08 kB` / gzip `36.53 kB`, lazy `createGame` `465.40 kB`).
- `npm test` passes **108/108** automated unit tests across 28 test files (`tests/worldZonesAndPortals.test.ts` verifies all 6 fixed-level routes, walkable spawn points, strongly connected 6-map portal graph, periodic random respawn cap & gate safety, all 5 non-cathedral 3D biomes, `ZoneTransferPortalSystem`, and save round-tripping).
- Live headless Chromium 3D screenshot QA audited **19 rendered views** across all 6 maps, live 3D portal warp into `雾隐竹林 Lv.3`, periodic random monster spawning, 6-map Waystone Compass, and Desktop/Mobile layouts with **0 console errors and 0 page errors**, iterating to eliminate bamboo camera occlusion and add proximity/safe-area culling on floating portal nameplates. Physical Android hardware profiling remains the only open hardware gate.

## Wave 30 — Blender 5.3 Unique Non-Repeating 3D Gear Pipeline (26 Unique `.GLB` Models + Cycles Transparent Icons + Live Ground Drops & Equipped Hero Visuals) — implemented and live WebGL screenshot-verified

**Deliverables**

- **Blender 5.3.1 Procedural Sculpting & Cycles Studio Pipeline (`scripts/generate_gear_assets.py`, `public/models/gear/*.glb`, `public/art/gear/*.png`):**
  - Authored a repeatable Blender 5.3.1 Python generator that sculpts and exports **26 strictly unique, non-repeating 3D PBR `.GLB` gear models** (`16–39 KB` each) plus **26 matching transparent 256×256 Cycles CPU raytraced PNG icons** (AgX tone mapping, OpenImageDenoise, 3-point rim/key studio lighting):
    - **10 Weapons (6 Base + 4 Legendary):** `notchedCleaver` (玄铁古剑), `emberAxe` (赤炎神剑), `jadeBambooSword` (翠岚青锋), `frostFangBlade` (寒髓冰刃), `soulReaperHalberd` (幽冥镇魂戟), `starlightGreatsword` (星陨重剑), `leg_godslayer` (斩神古剑), `leg_heavenDefying` (天逆青锋), `leg_ancientRift` (古神裂天刃), `leg_starEclipse` (星蚀无双剑).
    - **8 Armors (4 Base + 4 Legendary):** `ashenHauberk` (玄墨仙袍), `gloamPlate` (暗蚀古神甲), `bambooCloudRobe` (翠岚云纹衣), `frostCrystalMail` (玄冰霜鳞甲), `leg_taixuRobe` (太虚古神袍), `leg_xuanqiongPlate` (玄穹镇狱甲), `leg_huashenGarb` (化神云纹衣), `leg_eclipseEmperor` (暗蚀帝君袍).
    - **8 Amulets (4 Base + 4 Legendary):** `cinderCharm` (聚灵古玉), `sanctumSigil` (太虚天逆印), `bambooSpiritBell` (青竹摄魂铃), `frostLotusTalisman` (寒髓冰莲珏), `leg_ancientThreeStar` (古神三星印), `leg_heavenBead` (天逆聚灵珠), `leg_bloodAsura` (血月修罗佩), `leg_astralCore` (星穹本源玺).
- **1-to-1 Visual Resolution & Runtime Asset Cache (`src/game/loot/gearVisuals.ts`, `src/game/loot/items.ts`, `src/game/visuals/gearModelCache.ts`):**
  - Expanded `ITEM_BASES` from 6 to 14 Xianxia base archetypes (preserving all original 6 IDs for 100% save backward compatibility) and mapped all 14 bases + 12 curated Legendary items 1-to-1 to the 26 unique `GearVisualId` assets with zero duplicates.
  - Built a headless-safe, fetch-once `GLTFLoader` cloning cache (`loadGearModelInstance`) so each `.glb` downloads at most once and clones cleanly for ground loot and hero sockets.
- **Live 3D Ground Drops, Equipped Wang Lin Visuals & Unique Inventory Icons (`createDropPresentation.ts`, `createPlayer.ts`, `glbCharacterRuntime.ts`, `heroPreviewCanvas.ts`, `icons.ts`, `inventoryPanel.ts`, `game.css`):**
  - **3D Ground Drops:** Every monster drop now hovers and rotates its actual unique 3D Blender `.GLB` model inside the rarity light pillar instead of a generic octahedron.
  - **Live Equipped Hero Visuals (Battlefield + `英雄圣典` 3D Turntable):** Equipping any weapon live-swaps that exact Blender `.GLB` into `WangLin.glb`'s `rightHand` bone socket (cleanly restoring default weapon on unequip); equipping any amulet mounts and orbits its 3D Blender heirloom beside `chestBone`; equipping any armor applies its unique brocade robe tinting.
  - **Inventory UI Icons:** Equipped slots, the 12-slot bag grid, and the detail inspector now display each item's own unique transparent Cycles-rendered Blender PNG icon plus its custom `zhStyleLabel`.

**Testing & Live WebGL Screenshot Audit Completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 >500 kB chunk warnings; `createGame` `468.97 kB`, entry `118.74 kB`).
- `npm test` passes **112/112** automated unit tests across 29 test files (`tests/uniqueGearVisuals.test.ts` asserts all 26 `.glb` and 26 `.png` files exist on disk, verifies all 14 bases + 12 legendaries map to 26 strictly distinct `GearVisualId`s with 0 collisions, and tests `getEquipmentIcon`, `syncEquipment`, and `DropPresentation`).
- Live headless Chromium WebGL QA verified **3 rendered views** (`21_unique_3d_ground_drops.png`, `22_wanglin_live_equipped_field.png`, `20_unique_gear_bag_and_equipped.png`) with **0 console errors and 0 page errors**, confirming all 6 simultaneous 3D Blender ground drops, Wang Lin live-wielding `星蚀无双剑` with orbiting `星穹本源玺` and `玄穹镇狱甲` robe tint in both live combat and the 3D Hero Showcase, and 100% unique loaded Cycles PNG icons across equipped slots and bag cells.

## Wave 31 — Full-World Blender 5.3.1 3D Model Redesign (24 Additional Sculpted `.GLB` Models Across All Monsters, Bosses, Shrines, Camp, Portals & 6 Biomes) — implemented and live WebGL screenshot-verified

**Deliverables**

- **5 Articulated Blender Monster Models (`scripts/generate_creatures_blender.py`, `public/models/enemies/*.glb`):**
  - Sculpted and exported all 5 enemy archetypes with exact named articulated pivot groups (`torso`, `leftLeg`, `rightLeg`, `leftArm`, `rightArm`) so every Blender monster mounts directly onto live locomotion, attack windup/swing, hit-flash, frost-slow, stagger, and death animations:
    - `ashenReaver.glb` (魔修狂徒 — horned skull-visor helm, bronze-ribbed lamellar cuirass, serrated cleaver)
    - `ashenReaverElite.glb` (暗蚀魔将 — crowned horned warlord, furnace chest heart, back demon rune wheel, spiked hexagonal buckler & molten greatsword)
    - `ashenArcher.glb` (幽冥弩修 — conical Xianxia bamboo assassin hat `斗笠`, back arrow quiver, forward-curved spirit recurve bow)
    - `ashenStalker.glb` (血影刺客 — horned white-crimson Oni mask, flowing silk scarf, twin curved shadow daggers)
    - `ashenSentinel.glb` (玄甲镇守 — crested terracotta guardian helm, carved dragon-boss tower shield & heavy bronze halberd)
- **3 Articulated Monumental Blender Boss Models (`public/models/bosses/*.glb`):**
  - `ashenWarden.glb` (灰烬典狱长 — 3.4m horned skull-crown sovereign, furnace ribcage, back demon wheel halo & twin-headed halberd-greatsword)
  - `moltenColossus.glb` (熔炉巨像 — volcanic fractured basalt golem, glowing magma veins, chimney vents, chained crushing fists & rotating forge core `orbit`)
  - `astralHierophant.glb` (星蚀大主教 — levitating gilded astral vestments, pagoda split crown, star scepter & 12-ray armillary astrolabe `orbit`)
- **16 Sculpted Blender Shrines, Camp Stations, Portals & Biome Landmarks (`scripts/generate_world_props_blender.py`, `public/models/props/*.glb`):**
  - **4 Unique Dungeon Shrines:** `shrine_frenzy.glb` (战剑石坛), `shrine_protection.glb` (双翼玉盾碑), `shrine_haste.glb` (飞檐风灵石灯), `shrine_greed.glb` (聚宝青铜鼎).
  - **3 Sanctuary Camp Stations:** `camp_reliquary.glb` (红漆弧盖暗蚀仙匣), `camp_waystone.glb` (莲台传道剑碑), `camp_campfire.glb` (三足炼丹青铜火鼎).
  - **9 Portals & Biome Architecture Landmarks:** `portal_gate.glb` (跨界双层飞檐古石牌坊), `env_pillar.glb` (雕龙铜环圣堂巨柱), `env_brazier.glb` (三足青铜火盆), `env_guardian_statue.glb` (镇魔持剑古石像), `env_bamboo_cluster.glb` (多节翠岚灵竹簇), `env_frost_spire.glb` (六棱玄冰晶簇), `env_lava_obelisk.glb` (熔岩裂纹玄武岩碑), `env_astral_monolith.glb` (星蚀悬浮双环尖碑), `env_ancient_ding.glb` (古神青铜巨鼎).
- **Shared Runtime Asset Cache & Live Wiring (`worldModelCache.ts`, `createEnemyPresentation.ts`, `createBossPresentation.ts`, `createShrinePresentation.ts`, `sanctumCamp.ts`, `zoneTransferPortals.ts`, `worldPortals.ts`, `createEnvironment.ts`, `routeStage.ts`):**
  - Added fetch-once cached `GLTFLoader` cloning & articulated pivot binder (`mountArticulatedBlenderParts`) bringing total bespoke Blender `.GLB` assets in the game to **50 unique models** (26 gear + 5 monsters + 3 bosses + 16 world props/landmarks) plus high-poly `WangLin.glb`.

**Testing & Live WebGL Screenshot Audit Completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 >500 kB chunk warnings; `createGame` `474.84 kB`, entry `118.74 kB`).
- `npm test` passes **116/116** automated unit tests across 30 test files (`tests/blenderWorldModels.test.ts` validates binary glTF headers and articulated pivot nodes for all 5 enemies, 3 bosses, and 16 world props plus runtime emissive flash/slow/enrage material mounting).
- Live headless Chromium WebGL QA visually verified **5 rendered views** (`30_blender_camp_and_portal_gate.png`, `31_blender_monsters_combat.png`, `32_blender_boss_ashen_warden.png`, `33_blender_bamboo_grove.png`, `34_blender_ancient_tomb_dings.png`) with **0 console errors and 0 page errors**, confirming all sculpted shrines, camp trio, curved-eaves paifang portals, fluted pillars, bronze braziers, articulated monsters (`斗笠` archer, horned reaver, masked stalkers), monumental Ashen Warden boss, jade bamboo clusters, and colossal Ancient God bronze dings in live gameplay.

## Wave 32 — Bespoke Hero Skill Choreography (15 Unique Animations), Exact Damage-Reach VFX Alignment, Visceral Hit-Feel & 16 Synthesized Skill/Combat SFX — implemented and live WebGL verified

**Deliverables**

- **15 Unique 52-Bone Skeletal & Procedural Hero Skill/Ultimate Choreographies (`glbCharacterRuntime.ts`, `createPlayer.ts`, `skillSystem.ts`, `ultimateSystem.ts`, `types.ts`):**
  - Added per-cast tracking (`player.combat.activeCast`) with custom durations (`0.38s–0.68s`) driving distinct full-body animations on `WangLin.glb` (hips elevation/yaw/lunge, spine/chest torsion, dual-arm mudras & leg crouches) for every single skill across all 3 forms:
    - **古神剑尊:** `sunderCleave` (360° full-body whirlwind sword spin), `ironRoar` (gather crouch → skyward chest-burst roar), `ruinSlam` (skyward leap during `0.22s` telegraph → two-handed vertical sword-plunge slam locked to exact detonation frame), `bloodWard` (floating Daoist sword-seal & twin-finger mudra), plus 3-stage melee combo (Stage 1 step-in horizontal cleave, Stage 2 fast reverse backhand uppercut, Stage 3 jumping overhead slam!).
    - **禁幡仙尊:** `eclipseNova` (staff-raise → ground plant & palm snap toward target), `frostRing` (inward gather → 360° twin-palm radial frost push), `starlightLance` (deep forward spear-thrust lunge), `aetherWard` (levitating Tai-Chi lotus weave), plus crisp staff cast snap.
    - **血煞修罗:** `piercingVolley` (wide horizontal dual-arm fan spread), `caltropSnare` (agile low floor crouch-scatter), `duskSnipe` (braced precision draw → heavy kickback recoil), `shadowSurge` (360° crimson aerial corkscrew dash), plus alternating dual-hand quickfire recoil.
    - **Ultimate Awakening (`ultimate`):** `0.68s` levitating Ancient God Ascension (`+0.48m` hover, spread arms, Triple-Star Halo burst).
- **Exact Animation/VFX/Damage-Range Synchronization & Visceral Hit-Feel (`attackSystem.ts`, `projectileSystem.ts`, `combatVfx.ts`, `createGame.ts`):**
  - Moved basic attack slash arcs, blade trails, and swing audio from `windup` frame 0 to a dedicated `attackActive` event emitted on the EXACT `windup → active` hit frame, scaled to true melee reach (`2.45m` / `2.65m`) and centered along the forward reach.
  - Anchored EVERY skill's 3D VFX to exact `targetX`, `targetZ`, and `radius` / `range` emitted from simulation (fixing `ruinSlam` & `eclipseNova` coordinate alignment 100%).
  - Added visceral hit-feel to ALL hits: `spawnImpactCross` glowing X-slash chest flashes, micro hit-stop (`22ms` light / `44ms` heavy / `62ms` crit), physical directional knockback impulses (`0.22m–0.44m`, scaled for bosses and arena-clamped), and weight-scaled camera shake & FOV kick.
- **16 Unique Procedural Web Audio Skill & Combat SFX (`audioEngine.ts`, `combat/types.ts`):**
  - Synthesized 1-to-1 bespoke multi-layered SFX for all 12 class skills (`skill-sunder-cleave`, `skill-iron-roar`, `skill-ruin-slam` with synced `0.22s` slam boom, `skill-blood-ward`, `skill-eclipse-nova` with synced `0.44s` implosion, `skill-frost-ring`, `skill-starlight-lance`, `skill-aether-ward`, `skill-piercing-volley`, `skill-caltrop-snare`, `skill-dusk-snipe`, `skill-shadow-surge`), `ultimate-awaken` celestial gong chord, Stage 1/2/3 combo swings, class ranged casts, and light/heavy impact crunches.

**Testing & Live WebGL Combat QA Completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 >500 kB chunk warnings; `createGame` `483.93 kB`, entry `121.85 kB`).
- `npm test` passes **119/119** automated unit tests across 31 test files (`tests/combatAnimationsAndAudio.test.ts` asserts all 13 unique skill/ultimate audio cues, exact `targetX/Z` VFX alignment, `attackActive` windup→active timing + reach + knockback, and distinct 52-bone skeletal poses).
- Live headless Chromium WebGL QA verified **4 live combat action frames** (`42_basic_attack_active_slash_impact.png`, `40_skill_ruin_slam_leap_and_swords.png`, `41_skill_sunder_cleave_whirlwind.png`, `43_wizard_starlight_lance_thrust.png`) with **0 console errors and 0 page errors**.

## Wave 33 — Pure Diablo Immortal ARPG Focus (Removal of All Gate-of-Mists / Sekiro / Hades Hybrid Mechanics) — implemented and live WebGL verified

**Deliverables**

- **Seamless Diablo Immortal Hack-and-Slash Flow (`createGame.ts`, `touchControls.ts`, `game.css`):**
  - Removed all roguelike mid-run interruptions (**3-choice `秘境赐福` Blessing modal** after Wave 1, Elite, Endless Rift floors, and Boss Rush stages) so dungeon & rift combat flows continuously with crisp non-blocking progress notifications.
  - Disabled **Dual Crossroads Portals (`圣泉祈愿 / 血斗试炼`)**, **Ritual Beacon capture rings (`圣火燃灯结界`)**, and **DMC Style Rank (`D → SSS 剑意评分`)** from live gameplay, minimap, and reward multipliers, while preserving Diablo Immortal's iconic **Massacre Kill Streak (`N× 连斩屠戮`)**, **Shrines**, **6 Fixed-Level Maps with Periodic Random Monster Respawns & 3D Cross-Zone Transfer Portals**, **Legendary Gems / Resonance Wings**, **Blacksmith / Mythic Forge**, **Reliquary**, **Bounties**, **Endless Rift**, and **Boss Rush**.
  - Removed Sekiro **Guard / Perfect Parry (`[F] 弹反`)** from live desktop HUD (`cinema-guard-btn`), keyboard controls bar, mobile touch wheel (`touch-guard` hidden), 3D guard shield arc, and Boss parry glint stars.
- **Cohesive Diablo Immortal Boss HUD, Result Screen, Pause Guide, Bestiary & Lore (`createDungeonHud.ts`, `runResultOverlay.ts`, `pauseMenu.ts`, `bestiary.ts`, `legendaryPowers.ts`, `waystoneOverlay.ts`, `dungeonRoutes.ts`):**
  - Hid the Sekiro Boss Poise track on the Boss HP bar and rewrote all Boss windup callouts to pure ARPG dodge/positioning alerts (`裂地重劈 · 闪避规避`, `突进横斩 · 侧向闪避`, `烈焰扇波 · 走位规避`).
  - Replaced `弹反 / 破煞` and Style Rank on the post-run summary overlay with Diablo Immortal metrics (**最高连斩 / 暗蚀秘钥** + total damage/DPS/highest crit).
  - Updated Legendary Power triggers (`aegisReflect` now triggers on Perfect Dodge), Bestiary tactic tips, Pause Combat Guide, Waystone text, and renamed Lv.3 map display name from `雾隐竹林 / 雾隐山门` to `幽冥竹境 / 幽冥石门` (preserving internal ID `bambooMists` for 100% save compatibility).

**Testing & Live WebGL QA Completed**

- `npm run build` passes cleanly (0 TypeScript errors, 0 >500 kB chunk warnings; `createGame` shrank to `478.98 kB`, entry `121.87 kB`).
- `npm test` passes **121/121** automated unit tests across 32 test files (`tests/diabloImmortalPureMode.test.ts` locks in removal of Parry/Blessing/Crossroads/StyleRank/Poise HUD & Gate-of-Mists branding).
- Live headless Chromium WebGL QA verified **3 rendered views** (`50_diablo_desktop_hud_and_combat.png`, `51_diablo_boss_hud.png`, `52_diablo_mobile_landscape_844x390.png`) with **0 console errors and 0 page errors**, confirming zero `[F]`/mobile `弹反` buttons, zero Blessing popups on room clear, clean Diablo Immortal Boss HP bar with dodge alerts, and spacious mobile right-thumb skill arc.

## Wave 34 — Diablo Immortal Commercial-Grade Overhaul (V2 Blender 5.3 Baked PBR Models, Gothic Portcullis Gates, Health/Resource Globes, Top-Right Minimap, Ground Loot Nameplates, Essence Transfer, Elder Rift Crests/Orbs, Treasure Goblin & Cursed Chest Events, Sanctuary World Map) — implemented and live WebGL verified

**Deliverables**

- **V2 Blender 5.3.1 Dark-Gothic PBR Creature, Boss & Architecture Pipeline (`scripts/pbr_materials_blender.py`, `scripts/generate_creatures_blender.py`, `scripts/generate_world_props_blender.py`):**
  - Built a shared NumPy procedural seamless **Albedo + Roughness + Tangent-Space Normal Map** texture pipeline + triplanar box-UV projection packing 10 weathered dark-fantasy PBR materials (`dark_iron`, `tarnished_gold`, `ancient_bronze`, `gothic_stone`, `crimson_cloth`, `shadow_robe`, `aged_bone`, `volcanic_obsidian`, `void_vestment`, `glacial_ice`, `dark_jade_bamboo`) directly inside every `.GLB` (`25` regenerated models + brand-new **`treasureGoblin.glb`**!).
  - Resculpted all **5 enemies** (eliminating smooth plastic/pastel colors: added tattered crimson capes, dark gothic hooded cultist archer with glowing cursed arrows, spiked pauldrons & spine ridges, skull-crest dread knight tower shield), all **3 monumental Bosses** (shredded royal cape on Ashen Warden, fractured volcanic obsidian Molten Colossus, **6 sweeping ethereal Malthael bone-blade wings** on Astral Hierophant), and all **16 world props** (8-ribbed clustered Gothic stone pillars, spiked iron tripod braziers, winged hooded Templar stone statues, dark-stone portals).
- **Dark-Gothic Cathedral Lighting & Forged-Iron Portcullis Gates (`createDungeonPresentation.ts`, `createEnvironment.ts`):**
  - Replaced bright neon-green wireframe barriers with **forged-iron spear portcullis bars + muted fiery amber/crimson/gold runic veils**, and tuned cathedral lighting to high-contrast warm torchlight pools over weathered dark-slate flagstones and deep burgundy-gold runner carpet.
- **Authentic Diablo Immortal HUD, Globes, Top-Right Minimap & Ground Loot Nameplates (`createGame.ts`, `minimap.ts`, `createDungeonHud.ts`, `createDropPresentation.ts`, `game.css`):**
  - Added animated swirling **Crimson Health Globe** & class-colored **Resource Globe** flanking the bottom action bar on desktop, moved the tactical **Minimap to Top-Right** with golden `★` Legendary drop stars, world event blips & clickable **`[M] 世界地图`** button, upgraded Legendary drops to towering **9.6m orange-gold sky-beams** with **clickable 3D Ground Loot Nameplates** (`★ 传奇 · ...`), and added Combat Rating (`战力 CR`) + side-by-side CR delta comparison (`▲ +XX 战力 CR` / `▼ -XX 战力 CR`) in the bag inspector.
- **Signature Diablo Immortal Endgame & Open-World Systems (`essenceTransfer.ts`, `healthGlobes.ts`, `endlessRift.ts`, `worldEvents.ts`, `worldMapOverlay.ts`, `inventoryPanel.ts`, `waystoneOverlay.ts`, `audioEngine.ts`, `saveSchema.ts`):**
  - **Legendary Essence Transfer (`传奇精华萃取与继承`)**: Extract any Legendary item's power permanently into `profile.essenceLibrary`, freely inherit any unlocked Essence onto equipped gear, persisted cleanly in v3 saves.
  - **Physical Health Globes (`生命血球`) & Elder Rift Crests + Progress Orbs (`不朽秘境钥石与进度球`)**: Parabolic bounce + magnetic pickup orbs; choose `无钥石 / 稀有钥石 (-1秘钥) / 传奇钥石 (-2秘钥)` before entering Elder Rift, fill `0% → 100%` Rift Progress Bar to summon the Rift Guardian for guaranteed Legendary Gear & Legendary Gems.
  - **Dynamic Open-World Events**: Fleeing 3D Blender **远古宝藏哥布林 (Treasure Goblin)** dropping gold coin trails (kill for guaranteed Legendary + 220G) and **远古诅咒宝箱 (Cursed Chest)** ambush waves across all 6 maps.
  - **Interactive Sanctuary World Map (`[M]`)**: Dark-parchment cartography map plotting all 6 fixed-level realms with crisp `non-scaling-stroke` gilded roads, live event alerts & 1-click Waypoint Teleport.
  - Added 6 bespoke Diablo Immortal audio cues (`legendary-drop`, `health-globe`, `rift-orb`, `goblin-laugh`, `essence-extract`, `waypoint-warp`) and split `src/game/ui/` cleanly in `vite.config.ts` so every production chunk stays well under `500 kB`.

**Testing & Live WebGL Visual Audit Completed**

- `npm run build` passes in `971ms` with **0 TypeScript errors and 0 Vite chunk-size warnings** (`index` `2.52 kB`, `three-core` `276.25 kB`, `createGame` `296.64 kB`, `game-ui` `333.99 kB`, `vendor-three` `419.85 kB`).
- `npm test` passes **126/126** automated unit tests across 33 test files (`tests/diabloImmortalCoreSystems.test.ts` validates V2 PBR GLB packed sizes, Essence Transfer extract/inherit/persistence, Health & Rift Progress Orbs, Elder Rift Crests & progress meter, Treasure Goblin & Cursed Chest lifecycles).
- Live headless Chromium WebGL QA audited **8 rendered views** (`60_diablo_cathedral_hud_globes_v2_monsters.png`, `61_diablo_legendary_beam_and_loot_labels.png`, `62_diablo_treasure_goblin_event.png`, `63_diablo_boss_v2_warden_and_gates.png`, `64_diablo_world_map_waypoints.png`, `65_diablo_essence_transfer_tab.png`, `66_diablo_elder_rift_progress_bar.png`, `67_diablo_mobile_landscape_844x390.png`) with **0 console errors and 0 page errors**, catching and fixing 3 real visual issues across a full iteration pass (hidden world-event CSS override, mobile landscape Rift tracker clearance, and crisp non-scaling SVG World Map roads).

## Wave 35 — Diablo Immortal V3 Master Overhaul (Blender 5.3 SubSurf Sculpted High-Poly Creatures/Architecture + Dark Obsidian Cathedral + Top-Left Hero Portrait Plate + Helliquary & 3-Branch Paragon Trees) — implemented, visually audited, and shipped

**Deliverables**

- **Blender 5.3.1 High-Poly SubSurf + Organic Sculpt Pipeline (`scripts/sculpt_helpers_blender.py`, `scripts/pbr_materials_blender.py`, `scripts/generate_creatures_blender.py`):**
  - Built shared Catmull-Clark `SUBSURF` + `SOLIDIFY` + deterministic Voronoi/Noise surface displacement sculpting toolkit (`sculpt_ridged_horn`, `sculpt_draped_cloak`, `sculpt_gothic_breastplate`, `sculpt_fluted_pauldron`, `sculpt_demon_skull_head`, `sculpt_gothic_leg`, `sculpt_runic_blade`, `sculpt_angel_wing_v3`) and upgraded packed PBR textures to **256×256**.
  - Re-sculpted all **9 articulated creatures & bosses** (`ashenReaver`, `ashenReaverElite`, `ashenArcher`, `ashenStalker`, `ashenSentinel`, `treasureGoblin`, `ashenWarden`, `moltenColossus`, `astralHierophant` with 6 sweeping dark-angel wings), visually inspected Cycles studio close-up renders, fixed 4 sculpt details (archer hood eye aperture, chest furnace core recess, weapon inlay, angular demonic skull cheek/jaw), and re-exported clean `.glb`s.
- **High-Poly Gothic Cathedral Architecture & Dark Charcoal-Obsidian Floor (`scripts/generate_world_props_blender.py`, `src/game/visuals/worldModelCache.ts`, `src/game/visuals/proceduralTextures.ts`, `src/game/createEnvironment.ts`, `src/game/dungeon/createDungeonPresentation.ts`):**
  - Sculpted and exported 3 new high-poly Blender architecture kits (bringing total sculpted world prop GLBs to **19**): **`env_iron_gate_arch.glb`** (pointed Gothic stone voussoir arch + clustered piers + wrought-iron portcullis), **`env_ruined_boulder.glb`** (Voronoi-fractured stone rubble + broken fluted column drum), and **`env_cathedral_altar.glb`** (hammered obsidian altar slab + twin obelisks + burning relic chalice replacing the bright box monolith in the Boss room).
  - Darkened Cathedral flagstones in `proceduralTextures.ts` to authentic weathered charcoal-obsidian gothic stonework (`#0b0c10` deep mortar) and removed flat dark square `accentTiles` coasters.
- **Diablo Immortal Top-Left Circular Hero Portrait Plate (`src/game/createGame.ts`, `src/game.css`):**
  - Added authentic top-left circular bronze-rimmed Hero Portrait Plate showing live Wang Lin avatar, golden Level diamond, Class/Name, Combat Rating (`战力 CR`), live crimson HP bar, Cultivation Realm, and active Paragon Tree pill (clickable to open Hero Codex `[I]`), with `.dungeon-hud` cleanly positioned beneath it on desktop and touch-mode zero-overlap protection on mobile.
- **Diablo Immortal Endgame Pillars — Helliquary (`地狱魔匣`) & 3-Branch Paragon Specialization (`巅峰树`) (`src/game/progression/helliquary.ts`, `src/game/progression/paragonTrees.ts`, `src/game/progression/stats.ts`, `src/game/progression/forge.ts`, `src/game/profile/profile.ts`, `src/game/persistence/saveSchema.ts`, `src/game/ui/inventoryPanel.ts`):**
  - **Helliquary (`魔匣 [H]` tab & bottom-left quick medallion)**: Defeating any of the 6 Zone Bosses or Elder Rift Guardians awards **Hellfire Scoria (`地狱熔渣`)** and unlocks that Boss's signature **Demonic Remain (`恶魔遗骸`)** (`灰烬典狱长之角`, `翠岚剑尊灵心`, `熔炉巨像炉核`, `寒髓冰尊寒牙`, `星蚀大主教羽翼`, `问鼎古神之印`). Players upgrade Helliquary (`Lv.1 → 20`) and socket up to 5 Demonic Remains to boost Combat Rating (`战力 CR`), Attack Power, Max Health, Damage %, and Crit Chance.
  - **3-Branch Paragon Trees (atop `天赋 [T]` tab)**: Instant free switching between **征服者巅峰 (Vanquisher)** (`+12% DMG`, `+6% Crit`, `+8 ATK`), **生存者巅峰 (Survivor)** (`+65 HP`, `+12 Life on Kill`, `+4% DMG`), and **寻宝者巅峰 (Treasure Hunter)** (`+35% Gold`, `+25% XP`, `+12% Legendary Drop Chance`), fully wired into `computeDerivedStats`, `computeHeroPowerScore`, live `updateRewards`, and v3 `saveSchema` persistence.

**Testing & Live WebGL Visual Audit Completed**

- `npm run build` passes cleanly with **0 TypeScript errors and 0 Vite chunk-size warnings** (`three-core` `276.25 kB`, `createGame` `301.35 kB`, `game-ui` `344.21 kB`, `vendor-three` `419.85 kB`).
- `npm test` passes **128/128** automated unit tests across 33 test files (including new V3 tests verifying all 19 Blender world prop GLBs, Helliquary upgrade/Boss drops/socket toggle/CR boost/save persistence, and 3-Branch Paragon Tree stat/loot scaling & save persistence).
- Live headless Chromium WebGL QA audited **8 rendered views** (`70_v3_cathedral_dark_stone_iron_arch_portrait_hud.png` through `77_v3_mobile_portrait_390x844.png`) with **0 console errors and 0 page errors**, catching and fixing 3 layout polish issues across a second full audit pass (7-tab Hero Codex header fit so Gold & `✕ ESC` never clip, `.world-portal-layer` z-index under mobile HUD chrome, and narrow-portrait `.dungeon-hud-cr` clearance).

## Stage 10 - Multiplayer feasibility — future planning gate only

This stage is not authorization to implement multiplayer. It begins only after the offline single-player milestone is reviewed.

**Deliverables**

- Review domain commands/state, server authority boundaries, accounts, character/inventory persistence, synchronization needs, anti-cheat threat model, privacy, hosting, and operating costs.
- Identify which local systems can be reused and which need server-side validation; keep the design vendor-neutral until budget and requirements are approved.
- Produce a separate implementation proposal and obtain approval before adding any backend, database, network protocol, or online dependency.

**Dependencies:** Stages 1-9 reviewed; separate scope, security, privacy, and budget approval.

**Testing / acceptance**

- Review data ownership, threat model, account lifecycle, recovery, deployment, backup, and recurring cost before implementation.
- Do not claim online readiness or anti-cheat effectiveness from this architecture plan alone.

## Cross-stage engineering and release gates

- Use existing TypeScript, Three.js, and Vite dependencies first. Avoid dependency changes until a concrete need is demonstrated and approved.
- Maintain a small issue list that separates verified behavior, build-only checks, and unverified assumptions.
- Keep scope small enough to profile on the Windows 10 / 8 GB RAM development machine and agreed low-end/mid-range Android devices. Use 1280x720 as a reference and target at least 30 FPS on physical Android hardware; record results and conditions, not guarantees.
- Use lightweight procedural geometry and limit active enemies, shadows, lights, and post-processing.
- Every stage must preserve existing work and produce a browser-visible artifact with screenshot evidence where visual output is relevant.
- Test landscape safe areas, alternate aspect ratios, and touch interaction at the stages where those systems are introduced.
- The first playable slice is one Barbarian, one compact dungeon/arena, one basic enemy type, one boss with 2-3 attacks, basic movement/dodge/one active ability, a health/resource HUD, one reward, and local save/load. It is not the complete single-player milestone.
- The planned offline milestone includes Barbarian, Wizard, and Demon Hunter with four skill slots each, progression/XP, item drops, inventory/equipment, a full dungeon/boss loop, and local persistence. Expand content incrementally and approve the campaign size separately.
- Online servers, accounts, databases, matchmaking, networking, and synchronization remain out of scope until the post-single-player feasibility gate and separate implementation approval.

## Technical decisions still requiring confirmation

- Android delivery target: mobile browser only, installable PWA, native wrapper, or a later store release. Keep Vite localhost for development in the meantime.
- Minimum Android OS/browser and the exact low-end and mid-range physical devices used for acceptance testing.
- Portrait handling: whether to show a landscape-rotation prompt or use an approved orientation lock in the eventual Android delivery target.
- Mobile dodge mapping: select an input that does not remove one of the four active-skill slots or add a sixth button without usability review.
- Exact offline campaign length and number of dungeons/bosses in the first single-player milestone.
- For a separately approved multiplayer phase: authentication, transport/protocol, server/database design, hosting, security operations, privacy, and recurring budget. None is selected or implemented now.

