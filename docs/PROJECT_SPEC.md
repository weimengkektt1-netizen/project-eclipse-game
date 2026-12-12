# PROJECT ECLIPSE - Project Specification

## 1. Vision

PROJECT ECLIPSE is an original 3D dark fantasy isometric action RPG, designed for Android landscape play. Diablo Immortal is the broad reference for mobile ARPG pacing, camera readability, and touch-control ergonomics only. The game must use its own setting, story, characters, enemies, dungeons, itemization, UI, names, animation, and visual effects.

**Product direction: Single-player First, Multiplayer Ready.** Build and validate a complete offline single-player experience before considering online play. No server, accounts, matchmaking, networking, or multiplayer synchronization is part of the current development scope. Keep gameplay state and rules modular and independent of browser UI, Three.js presentation, and persistence so a future approved multiplayer project can add authoritative server counterparts without replacing the whole game. Do not build speculative network abstractions or claim multiplayer readiness beyond these boundaries.

Develop the current prototype as a modular TypeScript/Three.js application with Vite. Keep it locally playable without paid services, a backend, or runtime network access. Any future online service requires a separate scope, security, hosting, and cost approval.

### Platform and release direction

- **Primary platform:** Android phones in landscape orientation. Use 16:9 as a reference aspect ratio while supporting narrower and wider landscape screens.
- **Responsive presentation:** adapt camera framing and UI layout to the available viewport. Respect display cutouts and system safe areas with CSS safe-area insets; keep important controls and text away from screen edges.
- **Initial runtime:** browser-based Three.js/Vite. Android browser/PWA installation and any native wrapper or store release are not selected yet. Vite localhost remains the development launch method.
- **Primary input:** multitouch. Keep keyboard controls for desktop development and testing.
- **Budget:** zero paid tools, APIs, backend services, and assets. Prefer procedural placeholders and free assets with suitable licenses.
- **Performance target:** at least 30 FPS on agreed low-end and mid-range Android reference devices. This is a target, not a verified result. Android performance remains untested. Use 1280x720 as a reference test resolution where applicable.

### Current project status

- **Stage 1:** rendering and keyboard-input foundation completed.
- **Stage 2:** procedural arena, world bounds/collision, aspect-aware camera, and safe-area layout are implemented. Alternate-ratio visual evidence review remains open; physical Android cutout behavior is unverified.
- **Mobile Controls Foundation:** virtual joystick, basic-attack/four skill/Dodge buttons, keyboard and mouse coexistence, pointer-ID tracking, action-press pulses, and cooldown presentation are implemented and browser-checked. Native Android multitouch and device-specific ergonomics remain unverified.
- **Stage 3:** the typed single-player simulation foundation and Barbarian state remain in place. Player transform, health, Rage resource, entity ID, and game mode are independent of Three.js; simulation movement synchronizes the visual proxy.
- **Stage 4:** the modular combat layer implements the Barbarian's three-stage basic combo, range/facing hit checks, health/damage/death, direction Dodge/cooldown/invulnerability, and one Ashen Reaver with a basic approach/telegraph/attack/recovery loop. Four skill buttons remain input-only; audio cues are typed interfaces only and do not play sound.
- **Stage 5:** integrated prototype systems add the Ashen Reaver Idle/Detect/Chase/Attack/Return/Dead loop, a stat-distinct Elite using the same AI, a gated five-area dungeon flow, and the Ashen Warden Boss with Heavy Strike, Ground Slam, and a 40%-health Enraged phase. Dungeon and actor state remain independent of Three.js presentation. The build, browser-rendered HUD/telegraphs, and simulation-driven progression checks pass; manual full-playthrough and encounter-active frame-pacing verification remain open.
- **Stage 5 desktop observations (not Android benchmarks):** the visible VS Code Chromium preview at 1280x720, DPR 1, and 1088x612 backing resolution showed 39 draw calls / 8,082 triangles at the entrance and 45 / 8,094 with a Boss telegraph active. Its live telemetry showed approximately 48-49 FPS at the entrance; this was not a controlled 10-second benchmark. A separate 10.027-second automation sample was hidden/throttled and is invalid. No Android performance claim is made.
- **Controlled desktop-browser benchmark (not an Android benchmark):** Windows 10, VS Code embedded Chromium 150, Intel HD Graphics 4000, WebGL 2, 1280x720 viewport, DPR 1, and 1088x612 internal render resolution. With the page visible and focused, direct requestAnimationFrame counts over 10.014 seconds measured:
  - Spawn: **48.43 FPS average**, 28 draw calls, 7,018 triangles; one-second buckets ranged from 39 to 50 FPS.
  - Near shrine: **49.73 FPS average**, 29 draw calls, 7,054 triangles; one-second buckets ranged from 49 to 50 FPS.
- The previous 24.9 / 22.5 FPS readings were not reproducible under these controlled conditions. The Android target remains at least 30 FPS on agreed supported hardware; **actual Android performance is not yet verified**.
- **Stage 3 desktop check (not an Android benchmark):** at 1280x720, DPR 1, and 1088x612 internal resolution, a visible Vite browser sample measured **49.73 FPS average over 10.0135 seconds** after a one-second settling period, with 28 draw calls and 7,018 triangles. Intel HD Graphics 4000 / WebGL 2 was detected. This is +1.30 FPS versus the accepted Stage 1 spawn sample, with unchanged draw calls and triangle count; it does not verify Android performance.
- **Stage 4 render telemetry:** browser captures of the combat scene reported 37-44 draw calls and 7,326-7,702 triangles, depending on enemy telegraph and active damage-number effects. A 10.24-second frame sample counted 108 frames (~10.55 FPS), but the browser reported `document.visibilityState === "hidden"`; discard this as a throttled, invalid FPS benchmark. The accepted Stage 1/3 desktop samples remain the only controlled FPS benchmarks. No Android performance claim is made.

### Design pillars

1. **Readable action:** clear enemy intentions, responsive movement, deliberate attacks, and visible hit feedback.
2. **Distinct heroes:** Barbarian, Wizard, and Demon Hunter share a modest set of core systems but retain different ranges, resource loops, and combat decisions.
3. **Compact, authored encounters:** small spaces with purposeful enemy placement and a memorable boss rather than large empty maps.
4. **Original dark fantasy:** restrained, high-contrast silhouettes and atmospheric lighting without imitating another game's identifiable art or content.
5. **Single-player first:** validate the full local game loop and mobile controls before spending effort on online architecture or infrastructure.

## 2. Playable slice and single-player milestone

Separate the first **playable vertical slice** from the later **complete single-player milestone** so the scope can grow in tested steps.

The first playable vertical slice is deliberately bounded to a short, complete local loop:

1. Load into one compact dark-fantasy environment.
2. Move and fight as one playable hero.
3. Defeat a small group of one basic enemy type.
4. Enter and complete one boss encounter with only **2-3 distinct attacks**, each with readable telegraphs.
5. Use basic movement, dodge, and one active combat ability, supported by a basic health/resource HUD.
6. Receive a basic reward.
7. Save and restore the minimum useful local progress.

The first vertical slice contains **one compact dungeon/arena, one playable class, one basic enemy type, one boss, a small number of actions, one reward, and basic local save/load**. It is a testable milestone, not the definition of the full single-player game.

The first complete offline single-player milestone should include all three planned classes, four usable skill slots per class, HP/damage/death, enemy AI, a playable dungeon-and-boss loop, XP/levels, equipment and randomized drops, and versioned local persistence. Start content validation with one dungeon and a bounded encounter set; add further dungeons and bosses as separate content increments. This avoids requiring the full class/content roster before the combat foundation is proven.

**Proposed original setting for the prototype:** a ruined frontier sanctuary under an unnatural eclipse. Names, story, silhouettes, symbols, and visual motifs remain subject to review during preproduction.

Implement the **Barbarian** first to validate movement, close-range combat, hit detection, enemy responses, and boss telegraphs with the smallest initial targeting burden. Add the Wizard and Demon Hunter after shared combat, skill, and progression contracts are exercised by the first class.

## 3. Player experience and camera

- Use a three-quarter, elevated camera that keeps the player and nearby threats legible on a small landscape screen.
- Follow the player with smooth damping and a narrow, intentional zoom range. Avoid camera motion that obscures attack timing or disorients the player.
- Keep the player near the central portion of the view; allow only modest look-ahead toward movement or the current encounter.
- Use perspective with restrained distortion, or an orthographic camera if testing shows it reads better. Select one during the rendering-foundation stage.
- Prevent terrain and large props from hiding the player. Add obstruction fading only if the graybox proves it necessary.
- Adjust camera framing responsively across 16:9 and wider/narrower landscape aspect ratios without shrinking the playable area into unreadability.
- Use **1280x720** as a reference test resolution where applicable, but prioritize real Android landscape viewport testing and avoid assuming a high-end GPU.

## 4. Controls

Touchscreen controls are the primary design. Keep all control regions inside the display safe area and large enough for reliable finger input. The intended layout is:

| Screen region | Control | Action |
|---|---|---|
| Left side | Floating or fixed virtual joystick | Move |
| Right side | Basic attack button | Basic attack |
| Right side | Four skill buttons | Use the corresponding available/equipped skill slot |
| Right side | Independent Dodge button | Directional dash with cooldown and a short invulnerability window |

The joystick and six right-side action buttons accept independent pointer IDs, capture pointers to their owning controls, and clear safely on cancellation/focus loss. Joystick movement is isolated from right-side actions; active movement and attack can be processed together. The attack and Dodge buttons now invoke their Stage 4 combat systems. Four skill buttons remain intent-only and have no skill effects or fabricated cooldowns. Dodge has its own button and does not consume one of the four skill slots. Prevent page scrolling/gestures over active game controls without disabling normal browser navigation outside the game.

The four skill buttons represent four distinct active-skill slots but remain unimplemented in Stage 4. Dodge has a separately approved right-side mobile button and does not consume one of the four skill slots.

Keep keyboard and mouse controls available for desktop development and testing:

| Input | Action |
|---|---|
| W / A / S / D | Move |
| Mouse | Aim or set the facing direction where the class/action needs it |
| Left mouse button | Basic attack |
| Space | Dodge / evade |
| 1-4 | Use skill slots 1-4 |
| E | Interact or collect nearby reward |
| Escape | Pause or close the current overlay |

Controls should be configurable in a later usability pass. Touch and desktop adapters should map to the same small set of gameplay commands rather than implement movement/combat separately. Input handling must recover cleanly from pointer cancellation, lost key-up events, window focus changes, and mouse-button release. Avoid input heuristics that cause held controls to be dropped during normal play.

## 5. Classes

The initial class roster is Barbarian, Wizard, and Demon Hunter. They may share small, proven character, ability, damage, resource, and progression contracts. Do not build a generalized class framework solely for hypothetical future classes; add shared structure when a second class demonstrates the need.

### Barbarian - melee warrior

- **Role:** close-range damage and forceful interruption.
- **Proposed resource:** Rage, gained through dealing and receiving combat damage and spent on powerful abilities.
- **Combat identity:** heavy strikes, short-range cleave, and deliberate commitment with a dodge to escape danger.
- **First implementation:** basic melee attack, one primary ability, dodge, and a simple Rage display.

### Wizard - elemental magic

- **Role:** ranged area damage and control.
- **Proposed resource:** Mana, spent on elemental abilities and recovered gradually or through class-specific play.
- **Combat identity:** projectiles and targeted areas with a choice between damage and space control.
- **Expansion requirement:** projectiles and area warnings must be visible, performant, and avoidable.

### Demon Hunter - ranged combat and agility

- **Role:** accurate ranged pressure and repositioning.
- **Proposed resource:** Focus or Energy, used for precision attacks and agile abilities.
- **Combat identity:** maintain distance, line up shots, and reposition rather than trade blows.
- **Expansion requirement:** aiming must remain reliable with the elevated camera; do not make precision depend on tiny targets.

Resource names and exact rules are proposals to validate in playtests. Start with one tested skill per class and add the other three slots after combat readability and mobile reachability are validated, before the complete offline milestone. Whether skills are initially available or unlocked through progression remains a gameplay decision. Do not clone skills, names, icons, or ability behavior from the reference game.

## 6. Core gameplay systems

### Movement and interaction

- Move on the ground plane with normalized diagonal speed.
- Face the aim point while attacking; use movement direction when no valid aim direction is available.
- Use simple, deterministic collision against arena boundaries and blocking props.
- Dodge should provide a short, responsive reposition and appropriate temporary protection. It must not move through blocking terrain.
- Interactions and reward pickup should have clear range and feedback.

### Combat

- Stage 4 implements a three-stage Barbarian melee combo. Each attack has its own wind-up, active, and recovery phases; prototype damages are 18, 22, and 34, with one successful hit resolution per attack. Melee targeting checks facing and reach (2.45 world units for stages one/two and 2.65 for stage three, before target radius), and the 0.78-second combo window returns to stage one when it expires. These are tuning defaults, not final balance.
- Stage 4 Dodge uses current joystick direction, then the last valid joystick direction, keyboard direction, and finally facing as fallback. Its prototype duration is 0.42 seconds, travel distance 2.4 world units, cooldown 1.2 seconds, and initial invulnerability window 0.30 seconds. Dodge suppresses normal movement and interrupts an attack; input during the dash may queue a basic attack after it ends. Values remain subject to playtesting.
- The Stage 5 Ashen Reaver prototype has 64 HP and a 12-damage melee attack after a 0.62-second directional telegraph. Its simulation state moves through Idle, Detect, Chase, Attack, Return, and Dead; attacks lock direction, resolve through the shared damage/health path, and use cooldown/recovery. The three-enemy normal wave limits ordinary melee attackers to one at a time.
- The Ashen Reaver Elite shares the same AI/combat implementation with 132 HP, 18 damage, a 1.05 movement speed, a 1.85 attack range, and a distinct procedural presentation. These are prototype balance values.
- The original Ashen Warden prototype has 520 HP and alternates between a facing-checked Heavy Strike (2.45 range, 30 damage, 0.86-second wind-up) and a Ground Slam (3.35 range, 24 damage, 1.05-second wind-up). Its warnings are rendered before hit resolution and its ranges include the Barbarian collider margin. It enters Enraged at or below 40% HP; damage, Dodge invulnerability, and death use the shared combat path. All listed values are tuning defaults, not final balance.
- Gloam Sanctum progresses from the entrance through a three-enemy Ashen Court, Elite encounter, Boss arena, and exit. Encounter clears open the corresponding collision gates. Dungeon completion and exit status are separate from Three.js objects. No loot, XP, inventory, or skill effect was added in Stage 5.
- No active skills, resource costs, skill effects, or playback audio are implemented in Stage 4. Combat events expose typed audio cues for a future audio adapter.
- Future combat abilities should follow the same action path; do not add them before the core loop is reviewed.
- Communicate attack wind-up, active hit window, and recovery through animation or procedural pose, sound, and effects.
- Use simple and testable hit regions. For melee, evaluate range and facing; for later projectiles, use explicit projectile or target collision.
- Give enemies a short, readable response to player hits: hit flash, stagger or knockback where appropriate, and a clear death state.
- Keep hit pause local to the attacker and victim rather than freezing the entire encounter.
- Buffer a small set of player inputs during short attack recovery only if playtesting shows it improves responsiveness.
- Use a small enemy count and avoid simultaneous overlapping melee attacks in the first slice.
- Resolve attacks through one gameplay combat path: action intent -> eligibility/cost/cooldown checks -> target/hit query -> damage application -> health/status/death transition. Presentation reacts to resulting state/events; UI buttons must not apply damage directly.
- Keep damage and combat rules independent of meshes and DOM. Begin with straightforward functions and state transitions; do not add a generic event bus or combat framework without a demonstrated need.

### Enemies and boss

- Keep the Ashen Reaver's explicit AI state machine, shared collision/damage resolution, and bounded leash as the first enemy pattern. The Elite is data-driven through the same implementation; later enemy variants should share systems only where their behavior genuinely matches.
- Keep the Ashen Warden's Heavy Strike and Ground Slam telegraphs, locked attack timing, recovery, and Enraged threshold in simulation/combat state. Expand its moves only after live playtests verify readable, avoidable attacks.
- Enemy and Boss decisions/timers remain simulation state; Three.js visuals and HUD read that state. Current browser checks exercise the state transitions, but manual live combat, obstacle-corner behavior, and encounter-active frame pacing remain open validation items.

### Progression and reward

- The vertical slice begins with one clear completion state and a reward; expand to XP, levels, equipment, and randomized item drops after combat is stable.
- Store item and equipment definitions/data separately from icons, meshes, and inventory UI. Calculate derived character stats from base class/progression stats plus equipped items through one shared rule.
- Use a local seeded/random-source boundary where it helps reproduce drop outcomes in tests. Do not turn random loot into a server or online requirement.
- Do not add monetization, accounts, leaderboards, or network-dependent progression to the single-player milestone.

## 7. User interface and accessibility

Design the HUD and touch layout for Android landscape first, then adapt it for desktop. Support 16:9 and wider/narrower landscape viewports. Configure the mobile viewport (including `viewport-fit=cover` where appropriate), apply `env(safe-area-inset-*)` padding where supported, and keep primary controls away from notches, rounded corners, and system gesture areas. Use comfortably readable text and aim for touch targets of at least 48 CSS pixels with clear spacing; verify on actual devices rather than relying only on desktop emulation.

The first-slice HUD should include:

- Player health and class resource.
- Four skill slots with clear available, unavailable, cooldown, and resource states as those gameplay systems are implemented.
- A boss health bar and encounter name during the boss fight.
- Contextual interaction/reward prompt.
- A minimal pause overlay and a clear victory/defeat state.

Draw bars and cooldown masks with code/CSS/SVG rather than using generated images as functional UI. Use readable contrast and sizes, restrained animation, and distinct shapes as well as color for important combat cues. Provide independent master/music/effects volume controls when audio is introduced. Defer remapping and broader accessibility settings to the polish stage, but do not prevent them architecturally.

## 8. Local save system

- Use IndexedDB for structured, versioned game data when persistence is implemented.
- For the first playable slice, save only its checkpoint/completion, reward, and relevant settings; class selection and full inventory can wait until progression is validated. The complete offline milestone persists selected character/class state, XP/level, inventory/equipment, dungeon/checkpoint progress, and settings locally.
- Use a small repository/service boundary so gameplay code does not call IndexedDB directly. Keep that boundary replaceable if a separately approved online version later adds server-backed saves or synchronization.
- Include a schema version and explicit migration path. Validate loaded data and handle unavailable, corrupt, or older data visibly rather than silently treating it as a successful save.
- Save at safe checkpoints and after meaningful completion/reward changes; avoid writing every frame.
- Provide a new-game/reset option with confirmation. Do not send save data anywhere.
- The initial launch method is Vite on localhost. Test IndexedDB save, reload, and reset behavior in desktop Chrome or Edge from that localhost origin, then test the supported mobile browser on a physical Android device before relying on mobile persistence.
- Single-HTML packaging is optional later work. It must not remove, weaken, or make save/load less reliable; verify packaged-origin behavior before treating it as a supported delivery format.

## 9. Technical architecture

### Runtime and tooling

- TypeScript, Three.js, and Vite using the dependencies already present in the project.
- Use Vite localhost as the initial launch method. Keep development modular; treat single-HTML packaging as optional later work, not the primary Android delivery plan or a reason to collapse source code into one file.
- Use a responsive browser viewport and orientation-aware layout. Do not add a native wrapper, install prompt, or platform-specific package until the Android delivery approach is confirmed.
- Avoid new runtime dependencies for the single-player milestone. Any later dependency proposal must account for licensing, offline delivery, Windows 10, 8 GB RAM, and the zero-budget constraint.
- Keep assets local; do not require external fonts, CDNs, APIs, or runtime downloads.

### Current implementation

```text
src/
  main.ts
  game/
    createGame.ts
    createPlayer.ts
    createEnvironment.ts
    world.ts
    collision.ts
    input.ts
    touchControls.ts
    combat/
      attackSystem.ts
      combatSystem.ts
      createEnemyPresentation.ts
      damageNumberPool.ts
      damageSystem.ts
      dodgeSystem.ts
      enemySystem.ts
      healthSystem.ts
      types.ts
    simulation/
      ashenReaver.ts
      types.ts
      gameState.ts
      barbarian.ts
      playerMovement.ts
  game.css
```

`createGame.ts` remains the incremental orchestrator for the loop, camera, input adapters, presentation, and debug UI. `GameState` owns numeric entity IDs and typed player/hostile state; `DungeonState` owns route progression and gate state. `combat/` owns attack/dodge/HP/damage/defeat rules and the enemy/Boss state machines without importing Three.js or DOM. `dungeon/` owns room definitions, flow, collision-gate changes, and presentation adapters. Player, enemy, Boss, and dungeon visuals synchronize from simulation state. Keyboard and touch adapters deliver shared action intent and press pulses; the four skill slots still have no gameplay effects.

### Recommended incremental game model

- **Avoid a heavyweight/general-purpose ECS for this project's current scale.** Use stable entity IDs and explicit typed state records. Add small components (transform, collider, health, resource, team, ability state, inventory) only when multiple actors or systems need them. Keep composition and update order visible and statically typed; avoid dynamic component registries, reflection, and a framework dependency.
- **Simulation state is authoritative within the local game.** Player/enemy positions, health, resources, action state, AI timers, drops, and game mode belong in TypeScript data, not in Three.js objects or DOM nodes. For the first conversion, introduce a `GameState`/world state and a few typed actor records; migrate incrementally from the current `Group.position` without rewriting Stage 1/2.
- **Current Stage 3-5 boundary:** `GameState` uses numeric entity IDs and typed player/enemy/Boss records with Transform, Collider, Health, Resource, attack, Dodge, and AI data. A separate `DungeonState` owns encounter progression and gates. Combat and dungeon-flow code use the existing arena collision data; Three.js objects are synchronized from state. Balance values are prototype defaults. This does not add a generic ECS or a server.
- **Presentation is an adapter.** Map entity IDs to Three.js meshes/animation and render state from simulation. The HUD reads state and emits player intent; it must not change HP, inventory, drops, cooldown completion, or enemy state directly. Keep DOM/UI references confined to input and presentation modules.
- **Simulation flow:** input adapters produce commands/intents -> movement and collision -> enemy decisions -> skill/combat validation and resolution -> health/status/death -> progression/reward state -> Three.js/UI/audio presentation. Use direct calls and a small explicit event/result list only where presentation needs effects; avoid a global event bus until real coupling justifies it.

### System boundaries

- **Entity / Component:** Use entities as identity plus typed gameplay state. A player and enemy may share transform, collider, health, team, and status data while retaining class/AI-specific state. Do not force every UI, camera, or decorative prop into the gameplay entity model.
- **Character:** Keep class definitions, base stats, resource rules, level/experience, equipment-derived stats, and character state in plain TypeScript data. Keep visual rig/model references outside the domain state.
- **Combat:** `combatSystem.ts` coordinates player attack/Dodge, shared damage/health, enemy AI, and the Boss system. Damage results and death state are independent of rendering; the event callback is a narrow presentation/audio-cue seam, not a global event bus.
- **Skill:** Four slots exist only as input contracts in Stage 4. Store future skill identity and tunable data separately from execution logic; add behavior only after the core combat review, and do not build a visual scripting system.
- **Enemy AI:** Ashen Reavers use explicit Idle/Detect/Chase/Attack/Return/Dead state with bounded detection/leash data, cooldowns, and attack wind-up. The Elite shares this implementation. The Boss has its own Idle/Detect/Chase/Attack/Recovery/Enraged/Dead behavior and uses shared health/damage. Direct movement is resolved by existing obstacle collision; pathfinding is not implemented and must be added only if level layouts require it.
- **Inventory / Equipment:** Use item definition IDs plus per-instance rolled properties/unique IDs; keep inventory slots and equipment slots in character/game state. Generate drops through a small, testable loot-table function. Do not couple loot rules to icons, DOM, or Three.js pickups.
- **Game State:** Represent high-level mode explicitly (loading, playing, paused, victory, defeat, dungeon transition). Keep state transitions and pause behavior in the game layer, not inferred from which UI element happens to be visible.
- **Input:** Keyboard/mouse and `TouchControls` remain device adapters. Both route basic attack/Dodge into the same simulation combat path; independent press pulses prevent quick taps from being lost between frames. Four skill slots remain input-only. UI controls do not own combat rules.
- **Persistence:** Keep IndexedDB behind a local repository boundary. Persist validated character, inventory/equipment, progression, dungeon/checkpoint, and settings data at meaningful transitions; do not write each frame.

Introduce only the modules needed by the next stage (for example `simulation`, `combat`, `skills`, `actors`, `progression`, and `persistence`) under the existing `src/game` boundary. Do not create empty target folders or relocate all current code in advance.

### Multiplayer-ready boundaries (not multiplayer implementation)

- Preserve a serializable player-intent/command boundary and a simulation state that does not depend on the DOM or Three.js, so an approved server can later validate the same kinds of gameplay actions.
- Keep random loot input, time progression, entity identity, state changes, and persistence calls explicit enough to audit. This does not require deterministic lockstep, rollback, client prediction, or network serialization now.
- In a future online scope, the server—not the client—must become authoritative for combat, health/resources, cooldowns, drops, inventory, and progression. The current browser client is not trusted and cannot provide anti-cheat enforcement.
- Add account/authentication, transport, synchronization, server/database code, remote repositories, prediction/interpolation, and production security only after a separately approved multiplayer design, threat model, budget, and hosting plan.
- Keep local single-player fully functional when offline. “Multiplayer ready” describes clean boundaries and low coupling, not tested online capability or a guarantee that no future work will be needed.

### Performance and reliability

- The development environment remains Windows 10 with 8 GB RAM, but Android low-end and mid-range devices are the performance targets.
- Target at least 30 FPS on agreed physical Android reference devices. Test at 1280x720 where applicable and at each device's landscape viewport. This is a target, not a guarantee; record actual device, OS/browser, viewport, render scale, scene state, and measurement duration.
- The controlled desktop-browser benchmark is recorded under Current milestone status. Do not treat it as an Android result; actual Android performance remains unverified until tested on agreed physical devices.
- Begin with a single renderer and scene, lightweight procedural geometry, a limited number of active enemies, few lights, limited real-time shadows, and no unnecessary post-processing.
- Reuse geometry/materials and instance repeated scenery where it reduces draw calls. Keep texture dimensions, transparent overdraw, particle counts, and dynamic lights modest.
- Cap render pixel ratio and expose a lower-quality path if profiling justifies it; verify that reduced resolution improves real-device frame pacing before accepting the visual trade-off.
- Monitor draw calls, triangles, renderer resource counts, frame-time stability, and device memory where available. Test for memory growth and thermal slowdown during sustained play; do not rely on desktop emulation as an Android performance result.
- Use a fixed-step simulation with a bounded catch-up count when combat timing needs it; until then keep the current capped delta and do not allow a stalled tab to produce a huge simulation step.
- Dispose of scene resources when levels or previews are replaced.
- Add practical debug visibility for touch/keyboard action state, player/enemy state, and performance before combat debugging becomes difficult.

### Validation

- Type-check and production-build using the existing project scripts.
- Load the game in a real browser and inspect the console; a successful build alone does not establish that rendering, controls, combat, or persistence work.
- Use browser-visible review and screenshot evidence at 1280x720 for the rendering foundation, graybox, player, touch controls, basic combat, boss encounter, save/load UI, and final presentation. Review 16:9 and wider/narrower landscape layouts.
- Test touch controls on physical Android devices, including joystick movement while pressing attack/dodge/skill buttons simultaneously, pointer cancellation, safe areas, orientation changes, and browser/system gesture conflicts. Keep keyboard tests for desktop development.
- Exercise movement, release/focus recovery, attacks, dodge, enemy telegraphs, boss completion, reward pickup, item equip/unequip, XP/level progression, save, reload, and reset manually as those systems arrive.
- Test low-end and mid-range Android devices for stable 30 FPS, readability, memory growth, and thermal behavior. Record measured results; Android claims require actual device tests.
- Test IndexedDB on Vite localhost in Chrome or Edge. If optional single-HTML packaging is attempted, separately verify that it does not compromise persistence.
- Use automated tests only where supported by existing tooling or where an approved dependency change is justified. Never report visual or audio behavior as verified without actually viewing or hearing it.

## 10. Originality and licensing

Diablo Immortal is a broad mobile ARPG experience reference only. Do not reproduce its characters, names, maps, story, icons, UI layouts, distinctive monsters, skill identities, music, sound effects, or extracted assets. Create original placeholders and replace them only with original work or assets whose license explicitly allows the intended use. Keep attribution and license records for every third-party asset.

