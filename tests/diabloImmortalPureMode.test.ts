import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { DUNGEON_ROUTES } from '../src/game/dungeon/dungeonRoutes.ts'
import { LEGENDARY_POWERS } from '../src/game/loot/legendaryPowers.ts'
import { BESTIARY_ENTRIES } from '../src/game/progression/bestiary.ts'

test('pure Diablo Immortal mode removes Gate-of-Mists Parry/Blessing/Crossroads/StyleRank hooks from live gameplay', () => {
  const createGameSrc = readFileSync(resolve('src/game/createGame.ts'), 'utf8')
  const touchSrc = readFileSync(resolve('src/game/touchControls.ts'), 'utf8')
  const bossHudSrc = readFileSync(resolve('src/game/dungeon/createDungeonHud.ts'), 'utf8')
  const pauseSrc = readFileSync(resolve('src/game/ui/pauseMenu.ts'), 'utf8')
  const resultSrc = readFileSync(resolve('src/game/ui/runResultOverlay.ts'), 'utf8')

  assert.equal(createGameSrc.includes('cinema-guard-btn'), false, 'Desktop HUD must not render [F] Guard/Parry button')
  assert.equal(createGameSrc.includes('blessingOverlay.open('), false, 'Normal/Rift/BossRush must not interrupt flow with 3-choice blessing modal')
  assert.equal(createGameSrc.includes('guardHeld: false'), true, 'Live gameplay must disable Sekiro Guard/Parry input')
  assert.equal(createGameSrc.includes('styleRankHud.hidden = true'), true, 'DMC/Gate-of-Mists Style Rank HUD must remain hidden')
  assert.equal(createGameSrc.includes('beaconHud.hidden = true'), true, 'Ritual Beacon capture HUD must remain hidden')
  assert.equal(createGameSrc.includes('spawnParryGlint'), false, 'Boss attacks must not emit Sekiro parry glints')

  assert.match(touchSrc, /data-touch-guard[^>]*hidden/, 'Mobile touch guard/parry button must be hidden')
  assert.equal(bossHudSrc.includes('弹反'), false, 'Boss HUD must not prompt Parry')
  assert.equal(bossHudSrc.includes('格挡'), false, 'Boss HUD must not prompt Guard')
  assert.match(bossHudSrc, /dungeon-boss-poise-track"\s+hidden/, 'Boss HUD must hide Sekiro poise bar')
  assert.equal(pauseSrc.includes('完美弹反'), false, 'Pause guide must not reference Parry')
  assert.equal(resultSrc.includes('弹反 / 破煞'), false, 'Run result overlay must show Diablo Immortal kill streak instead of Parry/Poise')
  assert.equal(resultSrc.includes('最高连斩'), true, 'Run result overlay must show Diablo Immortal Massacre Kill Streak')
})

test('pure Diablo Immortal lore & descriptions contain zero Gate-of-Mists branding or Parry requirements', () => {
  assert.equal(DUNGEON_ROUTES.bambooMists.zhName, '幽冥竹境')
  assert.equal(DUNGEON_ROUTES.bambooMists.zhRooms.entrance, '幽冥石门')
  for (const power of Object.values(LEGENDARY_POWERS)) {
    assert.equal(power.summary.includes('弹反'), false, `Power ${power.id} must not require Parry`)
    assert.equal(power.summary.includes('破煞'), false, `Power ${power.id} must not require Poise Break`)
  }
  for (const entry of Object.values(BESTIARY_ENTRIES)) {
    assert.equal(entry.tacticTip.includes('弹反'), false, `Bestiary ${entry.id} must not advise Parry`)
  }
})
