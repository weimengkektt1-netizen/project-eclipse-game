# PROJECT ECLIPSE - Asset Plan

## 1. Visual direction

Create an original dark fantasy look based on atmosphere, silhouette, material contrast, and restrained color. Diablo Immortal is a broad reference for mobile ARPG readability, pace, and touch ergonomics only; do not copy its recognizable visual designs, UI, items, monsters, effects, names, or layouts. Compose for Android landscape first and keep heroes, enemies, telegraphs, and loot readable across 16:9 and wider/narrower aspect ratios.

**Proposed visual vocabulary:** a remote sanctuary damaged by a celestial eclipse; weathered stone, dark iron, ash, sparse cold light, and small warm accents around threats or rewards. The world should feel ominous but keep the player, enemy wind-ups, hazards, and loot easy to read.

During preproduction, agree on a small reference board for camera, lighting, material roughness, silhouette scale, mobile HUD, touch-control placement, safe areas, and interface tone. References are for broad qualities only. Do not reproduce recognizable characters, maps, costumes, icons, symbols, monster designs, UI arrangements, effects, names, music, or sound from existing games.

Stage 0 must produce and obtain approval for this visual mood/reference board before implementation. Review it as a visual artifact and retain a screenshot or image of the approved board with the project notes.

## 2. Asset principles and licensing

- **First pass:** build original procedural placeholders with Three.js geometry, simple materials, CSS/SVG/canvas UI, and minimal Web Audio where necessary. These placeholders are sufficient to complete the first playable slice.
- **Production pass:** replace a placeholder only when it blocks readability or the agreed visual target. Prefer original work or free assets with a license that permits the intended distribution and modification.
- Record asset filename, creator/source, license name and version, attribution requirements, retrieval date, and any modifications. Keep the license/attribution with project documentation or asset metadata.
- Do not assume that "free to download" means free to redistribute. Exclude assets with unclear terms, incompatible restrictions, or a required paid service.
- Keep game logic independent of a particular model, texture, animation, or sound file so placeholders can be replaced without changing gameplay rules.
- Optimize for low-end and mid-range Android GPUs and memory limits as well as the Windows 10 / 8 GB RAM development machine. Prefer low-poly geometry, reusable materials, modest texture dimensions, limited transparency, and instancing where it reduces measured cost.
- Do not make paid assets, paid services, paid APIs, paid AI tools, or production-quality art a requirement. Keep the project viable with a zero-paid-tool and zero-paid-asset budget.
- Treat Android as the actual performance target. A desktop screenshot or emulated viewport does not verify mobile performance; record real-device frame pacing, memory behavior, and thermal effects before accepting asset budgets.

### Controlled desktop performance reference

These are controlled desktop-browser results, not Android benchmarks. Test environment: Windows 10, VS Code embedded Chromium 150, Intel HD Graphics 4000, WebGL 2, 1280x720 viewport, DPR 1, and 1088x612 internal render resolution. Each visible, focused sample lasted 10.014 seconds:

| Location | Average FPS | Draw calls | Triangles |
|---|---:|---:|---:|
| Spawn | 48.43 | 28 | 7,018 |
| Near shrine | 49.73 | 29 | 7,054 |

The previous 24.9 / 22.5 FPS readings were not reproducible under controlled conditions. The Android minimum target remains 30 FPS on agreed supported hardware; actual Android performance is **not yet verified**.

### Stage 5 desktop observations (not Android benchmarks)

- The visible VS Code Chromium preview at 1280x720, DPR 1, and 1088x612 render resolution reported 39 draw calls / 8,082 triangles at the dungeon entrance and 45 / 8,094 with a Boss telegraph active. Its live telemetry showed approximately 48-49 FPS at the entrance; this was not a controlled 10-second benchmark.
- A separate 10.027-second automation frame sample reported 20.64 FPS while the page was hidden. Discard it as background-throttled. Encounter-active frame pacing and sustained resource/memory behavior remain unverified. These observations do not verify Android performance.

## 3. Environment

### Procedural placeholders - first playable slice

- A bounded ground plane and simple arena path.
- Low-poly stone walls, broken pillars, rubble, a central encounter landmark, and a few blocking props built from reused primitives.
- Dark base palette with a small set of controlled lights; optional fog only if it preserves visibility and performance.
- Simple collision shapes for walls and props, separate from their render meshes.
- Decorative set dressing kept sparse around combat areas.
- Keep the first playable environment to one small arena/dungeon space.
- Preserve clear sightlines and uncluttered floor space where left-side joystick and right-side action controls overlay the landscape screen.
- Reuse and instance repeated props; avoid large texture sets, expensive transparency, excessive dynamic lights, and real-time shadow requirements.

### Future production assets

- A cohesive modular kit for ground, masonry, ruins, gates, and distinctive landmarks.
- Reusable room/corridor/encounter modules that support original dungeon layouts without requiring a large open world.
- Readable material variation for stone, metal, cloth, and ash using licensed or original textures.
- Optional ground detail, vegetation, particles, and weather after profiling.
- Environment variations should extend the original setting rather than recreate known maps or landmarks.

## 4. Characters and animation

### Player classes

**First-slice procedural placeholders:** one Barbarian silhouette, a simple weapon, original palette accents, and readable idle/move/attack/dodge/hit/defeat poses. Stage 4 currently uses a low-poly proxy, a simple blade, three procedural swing poses, a brief Dodge lean, and a compressed defeat pose. These are readability prototypes, not production animation.

**Offline milestone placeholders:** add original Wizard and Demon Hunter silhouettes after the shared combat/character rules are validated. Make weapon, armor, palette, and animation silhouettes distinct at mobile camera distance; class identity must not rely on small texture details.

**Future production assets:** one original model and consistent rig convention per class, with replaceable weapons/armor. Character collision radius, attack reach, and gameplay properties belong in data, not model dimensions or animation files.

Plan animation by gameplay needs and add only when a class enters implementation:

- Shared: idle, move/run, basic attack, dodge, hit reaction, defeat, and interaction/pickup.
- Barbarian: melee anticipation, active frame, follow-through, recovery, and ability poses.
- Wizard: cast, projectile release, area-skill telegraph, and recovery.
- Demon Hunter: ranged aim, shot/reload cadence, agile reposition, and recovery.
- Attacks need a clear anticipation, active window, follow-through, and recovery; hit timing lives in gameplay data, not in an animation event that directly applies damage.
- Verify orientation, root motion, scale, foot placement, and touch-screen silhouette at actual gameplay camera distance.
- Preserve a clean boundary between character state/rig-independent rules and the Three.js model/animation presentation.

## 5. Enemies and boss

### Procedural placeholders - first playable slice

- One basic enemy with an immediately distinguishable silhouette, simple weapon, approach/attack/recovery poses, hit flash, and defeat effect. The Stage 5 Ashen Reaver uses reused primitive geometry, an instanced low-poly silhouette, a simple HP bar, a directional orange attack telegraph arc, and a short collapse at defeat.
- One Elite Ashen Reaver using the same AI and combat system with larger geometry, a crest, warm material/emissive accents, and higher HP/damage.
- One original Ashen Warden with a low-cost enlarged silhouette, hammer, visible HP bar, Heavy Strike sector warning, Ground Slam radial warning, and a distinct Enraged glow. The attack cues are procedural and simulation-driven; they are not final animation.
- Use a small number of shared materials and geometry components to keep iteration fast.

### Future production assets

- Original enemy models with stronger silhouette and material identity.
- Boss-specific model details and animation that reinforce its original fiction and telegraph each move.
- Add original enemy archetypes and dungeon-specific bosses incrementally after the first enemy and boss have been playtested for readability and performance.
- Do not borrow recognizable monster shapes, names, armor, attack signatures, or visual motifs from another game.

Enemy visual state (telegraph, hit, stagger, defeat) must reflect the AI/combat state; animation and meshes must not own enemy health or decisions.

## 6. Visual effects

### Procedural placeholders - first playable slice

- Directional attack arc or short-range impact flash.
- Small contact sparks/impact cue and brief hit flash.
- Dodge trail or ground cue.
- Clear boss attack warning shapes with a visible duration/progress cue.
- Simple death and reward pickup cues.

Use lightweight geometry, particles, and restrained material effects. Keep warning shapes visually distinct from harmless decoration and avoid large opaque flashes that conceal the player or boss. Limit particle count, transparent overdraw, and full-screen effects for mobile GPUs. Start without a post-processing stack; evaluate bloom, fog, and other effects only after the baseline scene is visible and performant on Android.

Stages 4-5 currently provide procedural weapon-swing poses, a short Dodge body/position cue, facing-locked enemy attack arcs, hit flashes, defeat collapse, and pooled world-space seven-segment damage digits. The Ashen Warden uses separate Heavy Strike and Ground Slam warning shapes plus an Enraged emissive change; the Elite shares the Reaver presentation with a larger frame, crest, and warm accents. There is no particle trail, hit-stop, full-screen effect, or audible cue playback yet; do not describe the Dodge cue as a finished VFX.

Review attack, hit, dodge, enemy, and boss effects in browser screenshots at 1280x720 and representative landscape aspect ratios. A screenshot is evidence for composition, but actual gameplay and physical Android testing are required to verify timing, readability, and performance.

### Future production assets

- More authored, class-specific trails, projectiles, elemental effects, and environmental effects.
- Higher-quality effect meshes or shaders only where they materially improve readability or impact.
- Profile draw calls, overdraw, and fill rate before increasing particle count or effect resolution.
- Add equipment/item rarity and drop cues as concise world-space feedback; keep the loot result and rolled properties in game state, not in the effect.

## 7. UI

### Procedural placeholders - first playable slice

- Code-drawn health and class-resource bars.
- A left-side virtual joystick and right-side basic-attack, four distinct skill-slot buttons, and a separate Dodge button. Dodge has its own gameplay action and cooldown display; the four skill buttons remain input-only and must not consume or fabricate skill state.
- Keyboard labels and mouse hints only for the desktop development/test path; do not make mobile controls depend on keyboard glyphs.
- Boss health/name display, interaction prompt, pause menu, victory/defeat screen, and reward notification.
- XP/level-up feedback, inventory/equipment screens, and item comparison once progression systems enter development.
- Text and simple SVG/CSS symbols in a consistent original visual style.
- Safe-area-aware responsive layouts for 16:9 and wider/narrower landscape screens. Keep controls away from cutouts and system gesture edges; use readable text and comfortably sized, well-spaced touch targets.

### Future production assets

- Original icons for the Barbarian, Wizard, and Demon Hunter abilities, equipment, and items. Keep icon/asset IDs separate from skill/item rules.
- Refined borders, typography, menus, and subtle transitions.
- Item rarity can use restrained frame/material variation, while name/stats/rarity must remain readable without relying on color alone.
- UI art must remain legible on small Android landscape screens and desktop, adapt to aspect ratio and safe areas, and must not make health/cooldown state dependent on color alone.
- Use simple, low-cost control visuals with distinct shapes and states for attack, Dodge, and skill inputs. Stage 4 adds Dodge cooldown shading and Stage 5 adds dungeon room/objective progress, enemy-clear count, Boss HP, Enraged status, and completion text. Skill cooldowns have no gameplay source yet. Test simultaneous joystick and button touches on a physical Android device; desktop pointer emulation is not sufficient.
- Do not use generated images as health bars, progress meters, or other controls whose state needs precise updates.

## 8. Audio

### Procedural placeholders - first slice

- Optional low-volume procedural Web Audio ambience or tones for feedback while mechanics are being tested.
- Distinct, short cues for attack, hit, enemy warning, reward, and UI interaction.
- Audio must be optional and must not block gameplay when muted or unavailable.
- A small set of procedural or locally authored placeholder sounds is enough for the slice; paid audio generation is not required.
- Keep audio assets local and compact. On mobile browsers, start playback only after user interaction and provide a clear muted/unavailable fallback.

### Future production assets

- Original or clearly licensed ambient layers, class-specific attacks, enemy and boss sounds, and a small music set if needed.
- Prefer short, varied combat sounds and consistent mixing; warning and successful defensive cues must remain audible.
- Store audio locally for offline play and keep music, effects, and master controls separate.
- Record source and license for every sound and music file. Do not use extracted or imitation recordings from commercial games.

### Stage 4-5 placeholder status

- Combat events carry typed attack, hit, enemy-warning, Boss-warning, enemy/Boss/player-defeat, player-hit, and Dodge audio cues for a future local audio adapter.
- No audio files, synthesized playback, music, or downloaded assets were added. The cue interface is not audible feedback and should not be presented as implemented sound.

## 9. Asset delivery and review

- Organize future assets by type and use stable descriptive names; maintain a manifest for external files and licenses.
- Start with low-cost placeholders, then review screenshots and actual gameplay before commissioning or sourcing replacements.
- Review each new character or environment asset in-browser at game camera distance and close-up.
- Review animations while moving and attacking, not only in a still pose.
- Review effects against the actual background and lighting; confirm attack warnings remain readable.
- Capture visual evidence for the mood board, graybox, player, touch controls, combat, boss encounter, save/load UI, and final presentation. Review 1280x720 as a reference and additional landscape aspect ratios.
- Record actual performance on low-end and mid-range physical Android devices, including device/browser, frame rate, memory, and sustained-play observations. Target at least 30 FPS without presenting it as guaranteed; Android performance is unverified until measured on-device.
- Keep an explicit list of placeholder assets so a prototype is not mistaken for final production art.

## 10. Scope for the playable slice and offline milestone

| Area | First playable slice | Offline single-player milestone |
|---|---|---|
| Environment | One compact procedural dungeon/arena and basic collisions | Reusable original room/encounter modules and approved additional dungeon content |
| Player | One Barbarian placeholder and the core action set | Original playable Barbarian, Wizard, and Demon Hunter with class-distinct silhouettes, animation, equipment, and four usable skill slots each |
| Basic enemy | One low-cost procedural enemy type with readable intent | Incrementally expanded original enemy roster with distinct AI/visual cues |
| Boss | One low-cost placeholder with 2-3 telegraphed attacks | Original dungeon boss encounters with authored, readable attacks |
| Combat VFX | Lightweight attack, hit, dodge, warning, death, and reward cues | More detailed class-specific projectiles/trails and encounter effects within the mobile budget |
| UI | Code-drawn health/resource HUD, basic skill state, boss bar, prompts | Four skill slots, class resource/health, XP/level, inventory/equipment, loot, menus, and refined original icons |
| Touch controls | Existing procedural joystick, working basic attack/Dodge, and four reserved skill-intent controls with safe-area-aware layout | Tuned responsive controls for each class and tested physical Android devices |
| Progression/items | One reward pickup; no full itemization required | XP/levels, randomized item drops, inventory, equipment, and readable item comparison |
| Audio | Minimal optional local cues or temporary synthesis | Original/licensed ambience, class/enemy/boss effects, and music |
| Persistence | Minimal versioned local save/reload | Local save of class/character progression, inventory/equipment, dungeon state, and settings |



## 11. Stage 1–8 Asset and License Record (Offline Single-Player Build)

All 3D models, environment props, combat effects, UI elements, and sound effects shipped in Stages 1–8 are **100% original procedural code** authored inside this repository. No third-party textures, 3D meshes, fonts, icon packs, audio files, or runtime network/CDN assets are used.

| Asset Category | Source / Implementation | Status | License / Cost |
|---|---|---|---|
| Gloam Sanctum arena & dungeon gates | Procedural Three.js geometry (`createEnvironment.ts`, `createDungeonPresentation.ts`) | Placeholder / Prototype | Original project code ($0) |
| Barbarian, Wizard, Demon Hunter hero silhouettes | Procedural Three.js groups (`createPlayer.ts`) | Placeholder / Prototype | Original project code ($0) |
| Ashen Reaver, Elite Reaver, Ashen Warden Boss | Procedural Three.js meshes (`createEnemyPresentation.ts`, `createBossPresentation.ts`) | Placeholder / Prototype | Original project code ($0) |
| Projectiles, AoE telegraphs, loot drops, damage digits | Pooled procedural Three.js meshes/lines (`createEffectPresentation.ts`, `createDropPresentation.ts`, `damageNumberPool.ts`) | Prototype | Original project code ($0) |
| HUD, touch controls, modals, icons/typography | Code-drawn HTML/CSS (`game.css`, `touchControls.ts`, `ui/*.ts`, system fonts) | Prototype | Original project code ($0) |
| Combat, skill, reward, and UI sound effects | Procedural Web Audio synthesizer (`src/game/audio/audioEngine.ts`, lazy gesture unlock, visibility suspend/resume, mute + master/SFX sliders) | Prototype (no background music yet) | Original project code ($0) |
