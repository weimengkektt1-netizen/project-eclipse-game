# PROJECT ECLIPSE - Project Specification

## 1. Vision

PROJECT ECLIPSE is an original 3D dark fantasy action RPG. Its long-term direction is an online multiplayer action RPG, with Android landscape devices as the primary platform. It aims for a readable elevated camera and responsive action-combat feel while using original characters, setting, enemies, maps, names, UI, and effects.

The initial playable slice remains a locally playable, single-player milestone; it does not add accounts, networking, or multiplayer limitations to the long-term vision. Develop the current prototype as a modular TypeScript/Three.js application with Vite and validate it in mobile browsers as well as desktop browsers. Keep the initial slice usable without paid services or a backend. Any future online service must have a separately approved cost and hosting plan.

### Platform and release direction

- **Primary platform:** Android phones in landscape orientation. Use 16:9 as a reference aspect ratio while supporting narrower and wider landscape screens.
- **Responsive presentation:** adapt camera framing and UI layout to the available viewport. Respect display cutouts and system safe areas with CSS safe-area insets; keep important controls and text away from screen edges.
- **Initial runtime:** browser-based Three.js/Vite. Android browser/PWA installation and any native wrapper or store release are not selected yet. Vite localhost remains the development launch method.
- **Primary input:** multitouch. Keep keyboard controls for desktop development and testing.
- **Budget:** zero paid tools, APIs, backend services, and assets. Prefer procedural placeholders and free assets with suitable licenses.
- **Performance target:** at least 30 FPS on agreed low-end and mid-range Android reference devices. This is a target, not a verified result. Android performance remains untested. Use 1280x720 as a reference test resolution where applicable.

### Current milestone status

- **Stage 1:** rendering and keyboard-input foundation completed.
- **Stage 2:** environment and world building is the current approved stage.
- Stage 2 now includes aspect-aware camera framing and safe-area-aware overlay layout. Browser viewport emulation was checked at 16:9, 16:10, and 20:9; physical Android display-cutout behavior remains unverified.
- **Controlled desktop-browser benchmark (not an Android benchmark):** Windows 10, VS Code embedded Chromium 150, Intel HD Graphics 4000, WebGL 2, 1280x720 viewport, DPR 1, and 1088x612 internal render resolution. With the page visible and focused, direct requestAnimationFrame counts over 10.014 seconds measured:
  - Spawn: **48.43 FPS average**, 28 draw calls, 7,018 triangles; one-second buckets ranged from 39 to 50 FPS.
  - Near shrine: **49.73 FPS average**, 29 draw calls, 7,054 triangles; one-second buckets ranged from 49 to 50 FPS.
- The previous 24.9 / 22.5 FPS readings were not reproducible under these controlled conditions. The Android target remains at least 30 FPS on agreed supported hardware; **actual Android performance is not yet verified**.

### Design pillars

1. **Readable action:** clear enemy intentions, responsive movement, deliberate attacks, and visible hit feedback.
2. **Distinct heroes:** Berserker, Sorcerer, and Shadow Ranger share core systems but have different ranges, resource loops, and combat decisions.
3. **Compact, authored encounters:** small spaces with purposeful enemy placement and a memorable boss rather than large empty maps.
4. **Original dark fantasy:** restrained, high-contrast silhouettes and atmospheric lighting without imitating another game's identifiable art or content.
5. **Practical scope:** build and test a small complete local slice before expanding systems, content, or online infrastructure.

## 2. First playable slice

The first slice is deliberately bounded to a short, complete play loop of approximately **5-10 minutes**:

1. Load into one compact dark-fantasy environment.
2. Move and fight as one playable hero.
3. Defeat a small group of one basic enemy type.
4. Enter and complete one boss encounter with only **2-3 distinct attacks**, each with readable telegraphs.
5. Use basic movement, dodge, and one active combat ability, supported by a basic health/resource HUD.
6. Receive one reward.
7. Save progress locally and restore it after reloading.

The first slice contains **one small arena, one playable hero, one basic enemy type, one boss, one active combat ability, one reward, and basic local save/load**. It does not include class selection, a full inventory, multiple arenas, additional enemy types, or all class abilities.

**Proposed low-risk first hero:** Berserker. A melee hero exercises movement, facing, attack timing, hit detection, enemy responses, dodge, and boss telegraphs without requiring projectile, targeting, or complex spell systems first. This is a planning recommendation, not a locked decision.

**Proposed original setting for the prototype:** a ruined frontier sanctuary under an unnatural eclipse. Names, story, silhouettes, symbols, and visual motifs remain subject to review during preproduction.

The Berserker, Sorcerer, and Shadow Ranger remain the long-term class vision. Only one class is implemented for the first playable slice; the other two are future expansion work.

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
| Right side | Dodge / dash button | Dodge |
| Right side | Active skill button(s) | Use equipped active skill(s) |

The joystick and action buttons must accept simultaneous multitouch. Track each active pointer independently, capture it to its owning control, and handle pointer cancellation/focus loss without leaving an action stuck. Keep joystick movement isolated from right-side actions. Prevent page scrolling/gestures only while the gameplay surface is actively receiving game input.

Keep keyboard and mouse controls available for desktop development and testing:

| Input | Action |
|---|---|
| W / A / S / D | Move |
| Mouse | Aim or set the facing direction |
| Left mouse button | Basic attack |
| Right mouse button | The single active class ability in the first slice |
| Space | Dodge / evade |
| E | Interact or collect nearby reward |
| Escape | Pause or close the current overlay |

Q (secondary ability) and 1 (consumable) are reserved for later expansion and are not first-slice requirements. Controls should be configurable in a later usability pass. Both touch and desktop input should map to shared gameplay actions rather than implement movement/combat separately. Input handling must recover cleanly from pointer cancellation, lost key-up events, window focus changes, and mouse-button release. Avoid input heuristics that cause held controls to be dropped during normal play.

## 5. Classes

All three long-term classes should be able to share common character, ability, damage, resource, and progression interfaces. Keep the first slice focused on one class; do not build a generalized framework solely to support unimplemented classes. Add class-specific behavior as the classes are actually developed.

### Berserker - melee warrior

- **Role:** close-range damage and forceful interruption.
- **Proposed resource:** Rage, gained through dealing and receiving combat damage and spent on powerful abilities.
- **Combat identity:** heavy strikes, short-range cleave, and deliberate commitment with a dodge to escape danger.
- **Slice candidate:** basic melee attack, one primary ability, dodge, and a simple Rage display.

### Sorcerer - elemental magic

- **Role:** ranged area damage and control.
- **Proposed resource:** Mana, spent on elemental abilities and recovered gradually or through class-specific play.
- **Combat identity:** projectiles and targeted areas with a choice between damage and space control.
- **Expansion requirement:** projectiles and area warnings must be visible, performant, and avoidable.

### Shadow Ranger - ranged combat and agility

- **Role:** accurate ranged pressure and repositioning.
- **Proposed resource:** Focus or Energy, used for precision attacks and agile abilities.
- **Combat identity:** maintain distance, line up shots, and reposition rather than trade blows.
- **Expansion requirement:** aiming must remain reliable with the elevated camera; do not make precision depend on tiny targets.

Resource names and exact rules are proposals to validate in playtests. Avoid implementing all class abilities before the first slice is enjoyable.

## 6. Core gameplay systems

### Movement and interaction

- Move on the ground plane with normalized diagonal speed.
- Face the aim point while attacking; use movement direction when no valid aim direction is available.
- Use simple, deterministic collision against arena boundaries and blocking props.
- Dodge should provide a short, responsive reposition and appropriate temporary protection. It must not move through blocking terrain.
- Interactions and reward pickup should have clear range and feedback.

### Combat

- Start with one basic attack and one class ability for the slice hero.
- Communicate attack wind-up, active hit window, and recovery through animation or procedural pose, sound, and effects.
- Use simple and testable hit regions. For melee, evaluate range and facing; for later projectiles, use explicit projectile or target collision.
- Give enemies a short, readable response to player hits: hit flash, stagger or knockback where appropriate, and a clear death state.
- Keep hit pause local to the attacker and victim rather than freezing the entire encounter.
- Buffer a small set of player inputs during short attack recovery only if playtesting shows it improves responsiveness.
- Use a small enemy count and avoid simultaneous overlapping melee attacks in the first slice.

### Enemies and boss

- The first basic enemy should have a simple approach, telegraph, attack, recovery, and defeat loop.
- The boss should be a distinct original silhouette with a small, learnable move set. Each damaging move needs a readable warning and a fair response window.
- Keep encounter logic separate from rendering and represent enemy states explicitly (for example: idle, approach, telegraph, attack, recover, stagger, defeated).
- Avoid adding elaborate phases until the basic encounter works and is understandable.

### Progression and reward

- The first slice needs only a clear completion state and one meaningful reward, such as a small stat upgrade or healing item. It does not need an inventory system.
- Keep character level, experience, equipment, and inventory systems minimal until the combat loop is validated.
- Represent the single reward separately from its visual presentation so later reward types can be added without rewriting combat.
- Do not add monetization, accounts, leaderboards, or network-dependent progression to the first slice. These remain possible future online-game concerns and require separate scope approval.

## 7. User interface and accessibility

Design the HUD and touch layout for Android landscape first, then adapt it for desktop. Support 16:9 and wider/narrower landscape viewports. Configure the mobile viewport (including `viewport-fit=cover` where appropriate), apply `env(safe-area-inset-*)` padding where supported, and keep primary controls away from notches, rounded corners, and system gesture areas. Use comfortably readable text and aim for touch targets of at least 48 CSS pixels with clear spacing; verify on actual devices rather than relying only on desktop emulation.

The first-slice HUD should include:

- Player health and class resource.
- The single active ability indicator and its cooldown/resource availability.
- A boss health bar and encounter name during the boss fight.
- Contextual interaction/reward prompt.
- A minimal pause overlay and a clear victory/defeat state.

Draw bars and cooldown masks with code/CSS/SVG rather than using generated images as functional UI. Use readable contrast and sizes, restrained animation, and distinct shapes as well as color for important combat cues. Provide independent master/music/effects volume controls when audio is introduced. Defer remapping and broader accessibility settings to the polish stage, but do not prevent them architecturally.

## 8. Local save system

- Use IndexedDB for structured, versioned game data when persistence is implemented.
- Save only local single-player progress needed by the slice: checkpoint or completed-slice state, the single reward, and relevant settings. There is no class selection or inventory in the first slice.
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
- Avoid new runtime dependencies for the first slice. Any later dependency proposal must account for licensing, offline delivery, Windows 10, 8 GB RAM, and the zero-budget constraint.
- Keep assets local; do not require external fonts, CDNs, APIs, or runtime downloads.

### Suggested module boundaries

```text
src/
  app/          bootstrap, lifecycle, configuration
  core/         clock, game loop, shared types
  rendering/    renderer, scene setup, lighting, camera
  input/       keyboard, pointer/touch, action mapping
  world/        level, collision, interactables
  actors/       player, enemies, shared actor state
  combat/       damage, hit detection, status and feedback
  abilities/    class ability definitions and execution
  progression/  rewards, inventory and player progression
  persistence/  IndexedDB adapter, schema and migrations
  ui/           HUD, menus and encounter feedback
  audio/        audio lifecycle, buses and playback
  assets/       asset manifests and loading helpers
```

This is a target organization, not a requirement to create every folder at project start. Introduce modules as their responsibilities become real. Keep simulation/state transitions independent from Three.js meshes where practical; presentation objects should reflect game state rather than own it. Prefer direct calls and simple state updates for the first slice; add shared event infrastructure only if real coupling requires it.

### Long-term online architecture (future direction only)

The first playable slice must remain locally playable and must not require accounts, a server, or network access. Preserve small boundaries that could support an online implementation later, but do not build infrastructure now:

- Keep client input as player intent. In a future online game, a server must validate movement and be authoritative for combat results, health/resources, cooldowns, rewards, inventory, and persistent progression.
- Keep account/authentication behind a replaceable service boundary. No identity provider or account flow is selected.
- Separate client presentation from multiplayer state synchronization. A future client may predict local movement and interpolate remote players, but must reconcile authoritative server state.
- Keep persistence access behind a repository boundary so local IndexedDB can later be replaced or synchronized with server-backed character data.
- Plan for a server-side domain/service layer and a database for accounts, characters, progression, and inventory only after an approved multiplayer scope. Do not select a database, transport protocol, cloud provider, or hosting plan in this milestone.
- Treat all client state as untrusted. Future anti-cheat protections must validate actions and progression on the server; obfuscation or client-side checks are not security boundaries.
- Do not add multiplayer networking, paid backend services, or unnecessary infrastructure to the current slice. A zero-cost development setup does not imply zero-cost production hosting or operations.

### Performance and reliability

- The development environment remains Windows 10 with 8 GB RAM, but Android low-end and mid-range devices are the performance targets.
- Target at least 30 FPS on agreed physical Android reference devices. Test at 1280x720 where applicable and at each device's landscape viewport. This is a target, not a guarantee; record actual device, OS/browser, viewport, render scale, scene state, and measurement duration.
- The controlled desktop-browser benchmark is recorded under Current milestone status. Do not treat it as an Android result; actual Android performance remains unverified until tested on agreed physical devices.
- Begin with a single renderer and scene, lightweight procedural geometry, a limited number of active enemies, few lights, limited real-time shadows, and no unnecessary post-processing.
- Reuse geometry/materials and instance repeated scenery where it reduces draw calls. Keep texture dimensions, transparent overdraw, particle counts, and dynamic lights modest.
- Cap render pixel ratio and expose a lower-quality path if profiling justifies it; verify that reduced resolution improves real-device frame pacing before accepting the visual trade-off.
- Monitor draw calls, triangles, renderer resource counts, frame-time stability, and device memory where available. Test for memory growth and thermal slowdown during sustained play; do not rely on desktop emulation as an Android performance result.
- Use a capped frame delta or fixed-step simulation with a bounded catch-up count; do not allow a stalled tab to produce a huge simulation step.
- Dispose of scene resources when levels or previews are replaced.
- Add practical debug visibility for touch/keyboard action state, player/enemy state, and performance before combat debugging becomes difficult.

### Validation

- Type-check and production-build using the existing project scripts.
- Load the game in a real browser and inspect the console; a successful build alone does not establish that rendering, controls, combat, or persistence work.
- Use browser-visible review and screenshot evidence at 1280x720 for the rendering foundation, graybox, player, touch controls, basic combat, boss encounter, save/load UI, and final presentation. Review 16:9 and wider/narrower landscape layouts.
- Test touch controls on physical Android devices, including joystick movement while pressing attack/dodge/skill buttons simultaneously, pointer cancellation, safe areas, orientation changes, and browser/system gesture conflicts. Keep keyboard tests for desktop development.
- Exercise movement, release/focus recovery, attacks, dodge, enemy telegraphs, boss completion, reward pickup, save, reload, and reset manually.
- Test low-end and mid-range Android devices for stable 30 FPS, readability, memory growth, and thermal behavior. Record measured results; Android claims require actual device tests.
- Test IndexedDB on Vite localhost in Chrome or Edge. If optional single-HTML packaging is attempted, separately verify that it does not compromise persistence.
- Use automated tests only where supported by existing tooling or where an approved dependency change is justified. Never report visual or audio behavior as verified without actually viewing or hearing it.

## 10. Originality and licensing

Diablo IV is a broad genre and camera reference only. Do not reproduce its characters, names, maps, story, icons, UI layouts, distinctive monsters, music, sound effects, or extracted assets. Create original placeholders and replace them only with original work or assets whose license explicitly allows the intended use. Keep attribution and license records for every third-party asset.

