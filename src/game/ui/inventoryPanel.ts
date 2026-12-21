import { INVENTORY_CAPACITY, findItem } from '../loot/inventory'
import {
  EQUIPMENT_SLOTS,
  SLOT_LABELS,
  STAT_KEYS,
  formatStat,
  getItemDisplayName,
  getItemStatTotals,
  getItemUpgradeLevel,
  getSalvageGoldValue,
  getUpgradeCost,
} from '../loot/items'
import type { EquipmentSlot, ItemInstance } from '../loot/items'
import { getXpProgress } from '../progression/progression'
import { REFORGE_GOLD_COST, computeHeroPowerScore } from '../progression/forge'
import {
  TALENT_DEFINITIONS,
  getAvailableTalentPoints,
  getSpentTalentPoints,
} from '../progression/talents'
import type { TalentId } from '../progression/talents'
import { compareWithEquipped } from '../progression/stats'
import type { DerivedStats } from '../progression/stats'
import { SKILL_SLOTS, getClassDefinition } from '../simulation/classes'
import { ULTIMATE_DEFINITIONS } from '../combat/ultimateSystem'
import { getAttackTuning } from '../combat/attackSystem'
import { getHeroPortrait, getSkillIcon, getSlotIcon, getUiIcon } from './icons'
import type { CharacterProfile } from '../profile/profile'

export type CharacterModalTab = 'bag' | 'skills' | 'talents'

export interface InventoryPanelCallbacks {
  onEquip(id: string): void
  onUnequip(slot: EquipmentSlot): void
  onUpgrade(id: string): void
  onReforge(id: string): void
  onSalvage(id: string): void
  onBatchSalvageLow(): void
  onAllocateTalent(id: TalentId): void
  onResetTalents(): void
  onToggleTelemetry(show: boolean): void
  onNewCharacter(): void
  onOpenChange(open: boolean): void
}

export interface InventoryPanelView {
  profile: Readonly<CharacterProfile>
  stats: Readonly<DerivedStats>
  saveStatus: string
}

export interface InventoryPanel {
  readonly isOpen: boolean
  open(tab?: CharacterModalTab): void
  close(): void
  toggle(tab?: CharacterModalTab): void
  render(view: InventoryPanelView): void
  /** Selects an item by id (used by tests/debug and keyboard flows). */
  select(id: string | null): void
  dispose(): void
}

const SLOT_SHORT: Readonly<Record<EquipmentSlot, string>> = {
  weapon: 'WPN',
  armor: 'ARM',
  amulet: 'AMU',
}

export function createInventoryPanel(
  container: HTMLElement,
  callbacks: InventoryPanelCallbacks,
): InventoryPanel {
  const overlay = document.createElement('div')
  overlay.className = 'inventory-overlay'
  overlay.hidden = true
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-labelledby', 'inventory-title')
  overlay.innerHTML = `
    <section class="inventory-panel">
      <header class="inventory-header">
        <div class="inventory-title-block">
          <span class="inventory-class-crest" data-class-crest></span>
          <div>
            <h2 id="inventory-title">HERO SHEET</h2>
            <span class="inventory-level" data-level>LEVEL 1</span>
          </div>
        </div>
        <div class="inventory-tabs" role="tablist">
          <button class="inventory-tab is-active" type="button" data-action="tab" data-tab="bag">GEAR &amp; BAG <kbd>I</kbd></button>
          <button class="inventory-tab" type="button" data-action="tab" data-tab="skills">SKILLS <kbd>K</kbd></button>
          <button class="inventory-tab" type="button" data-action="tab" data-tab="talents" data-talent-tab>TALENTS <kbd>T</kbd></button>
        </div>
        <div class="inventory-xp"><span data-xp-label>0 / 100 XP</span><div class="inventory-xp-track"><span data-xp-fill></span></div></div>
        <div class="inventory-gold" data-gold-display>0 GOLD</div>
        <button class="inventory-close" type="button" data-close aria-label="Close inventory">✕ <kbd>ESC</kbd></button>
      </header>
      <div class="inventory-body" data-bag-view>
        <div class="inventory-column inventory-equipment">
          <span class="inventory-section-label">EQUIPPED</span>
          <div class="equipment-slots" data-slots></div>
          <span class="inventory-section-label">ATTRIBUTES</span>
          <dl class="inventory-stats" data-stats></dl>
        </div>
        <div class="inventory-column inventory-bag">
          <div class="inventory-bag-head">
            <span class="inventory-section-label">BAG <em data-capacity>0 / ${INVENTORY_CAPACITY}</em></span>
            <button class="inventory-batch-salvage" type="button" data-action="batchSalvage" data-batch-salvage hidden>SALVAGE LOW (0)</button>
          </div>
          <div class="inventory-grid" data-grid></div>
        </div>
        <div class="inventory-column inventory-detail" data-detail></div>
      </div>
      <div class="skills-body" data-skills-view hidden>
        <div class="skills-toolbar">
          <strong data-skills-heading>BARBARIAN · ACTIVE LOADOUT</strong>
          <span data-skills-meta>CDR 0% · CRIT 10%</span>
        </div>
        <div class="skills-grid" data-skills-grid></div>
      </div>
      <div class="talent-body" data-talent-view hidden>
        <div class="talent-toolbar">
          <div class="talent-points-info">
            <strong data-talent-points>1 POINT AVAILABLE</strong>
            <span>每升 1 级获得 1 点天赋 · 可随时免费洗点</span>
          </div>
          <button class="inventory-button inventory-button-quiet" type="button" data-action="resetTalents" data-reset-talents>RESET TALENTS</button>
        </div>
        <div class="talent-grid" data-talent-grid></div>
      </div>
      <footer class="inventory-footer">
        <span class="inventory-save" data-save>SAVE · —</span>
        <label class="inventory-toggle"><input type="checkbox" data-telemetry /> TELEMETRY</label>
        <button class="inventory-danger" type="button" data-new-character>NEW CHARACTER</button>
      </footer>
    </section>
  `
  container.append(overlay)

  const query = <T extends HTMLElement>(selector: string): T => {
    const found = overlay.querySelector<T>(selector)
    if (!found) throw new Error(`Inventory panel is missing "${selector}".`)
    return found
  }
  const classCrest = query('[data-class-crest]')
  const levelLabel = query('[data-level]')
  const xpLabel = query('[data-xp-label]')
  const xpFill = query('[data-xp-fill]')
  const goldDisplay = query('[data-gold-display]')
  const bagView = query('[data-bag-view]')
  const skillsView = query('[data-skills-view]')
  const skillsHeading = query('[data-skills-heading]')
  const skillsMeta = query('[data-skills-meta]')
  const skillsGrid = query('[data-skills-grid]')
  const talentView = query('[data-talent-view]')
  const talentTabButton = query<HTMLButtonElement>('[data-talent-tab]')
  const talentPointsLabel = query('[data-talent-points]')
  const talentResetButton = query<HTMLButtonElement>('[data-reset-talents]')
  const talentGrid = query('[data-talent-grid]')
  const tabButtons = [...overlay.querySelectorAll<HTMLButtonElement>('[data-tab]')]
  const slotsRoot = query('[data-slots]')
  const statsRoot = query('[data-stats]')
  const capacity = query('[data-capacity]')
  const batchSalvageBtn = query<HTMLButtonElement>('[data-batch-salvage]')
  const grid = query('[data-grid]')
  const detail = query('[data-detail]')
  const saveLabel = query('[data-save]')
  const telemetry = query<HTMLInputElement>('[data-telemetry]')
  const newCharacter = query<HTMLButtonElement>('[data-new-character]')
  const closeButton = query<HTMLButtonElement>('[data-close]')

  let isOpen = false
  let activeTab: CharacterModalTab = 'bag'
  let selectedId: string | null = null
  let pendingDiscardId: string | null = null
  let newCharacterArmed = false
  let lastView: InventoryPanelView | null = null

  const rerender = (): void => {
    if (lastView) render(lastView)
  }

  const setOpen = (open: boolean, tab?: CharacterModalTab): void => {
    if (tab) activeTab = tab
    if (open === isOpen) {
      if (open && tab) rerender()
      return
    }
    isOpen = open
    overlay.hidden = !open
    pendingDiscardId = null
    newCharacterArmed = false
    newCharacter.textContent = 'NEW CHARACTER'
    rerender()
    callbacks.onOpenChange(open)
    if (open) closeButton.focus({ preventScroll: true })
  }

  const handleClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-action]') : null
    if (event.target === overlay) {
      setOpen(false)
      return
    }
    if (!target) return
    const action = target.dataset.action
    const id = target.dataset.itemId ?? null
    switch (action) {
      case 'tab':
        if (target.dataset.tab === 'bag' || target.dataset.tab === 'skills' || target.dataset.tab === 'talents') {
          activeTab = target.dataset.tab
          rerender()
        }
        break
      case 'allocateTalent':
        if (target.dataset.talentId) {
          callbacks.onAllocateTalent(target.dataset.talentId as TalentId)
        }
        break
      case 'resetTalents':
        callbacks.onResetTalents()
        break
      case 'select':
        selectedId = id
        pendingDiscardId = null
        rerender()
        break
      case 'equip':
        if (id) callbacks.onEquip(id)
        break
      case 'unequip':
        if (target.dataset.slot) callbacks.onUnequip(target.dataset.slot as EquipmentSlot)
        break
      case 'upgrade':
        if (id) callbacks.onUpgrade(id)
        break
      case 'reforge':
        if (id) callbacks.onReforge(id)
        break
      case 'batchSalvage':
        callbacks.onBatchSalvageLow()
        break
      case 'salvage':
        if (!id) break
        if (pendingDiscardId === id) {
          pendingDiscardId = null
          if (selectedId === id) selectedId = null
          callbacks.onSalvage(id)
        } else {
          pendingDiscardId = id
          rerender()
        }
        break
    }
  }

  const handleClose = (): void => setOpen(false)
  const handleTelemetry = (): void => callbacks.onToggleTelemetry(telemetry.checked)
  const handleNewCharacter = (): void => {
    if (!newCharacterArmed) {
      newCharacterArmed = true
      newCharacter.textContent = 'CONFIRM — ERASE SAVE'
      return
    }
    newCharacterArmed = false
    newCharacter.textContent = 'NEW CHARACTER'
    selectedId = null
    callbacks.onNewCharacter()
  }

  overlay.addEventListener('click', handleClick)
  closeButton.addEventListener('click', handleClose)
  telemetry.addEventListener('change', handleTelemetry)
  newCharacter.addEventListener('click', handleNewCharacter)

  function render(view: InventoryPanelView): void {
    lastView = view
    if (!isOpen) return
    const { profile, stats } = view
    const inventory = profile.inventory
    if (selectedId && !findItem(inventory, selectedId)) selectedId = null

    const progress = getXpProgress(profile.progression)
    const classDef = getClassDefinition(profile.classId)
    const className = classDef.name.toUpperCase()
    classCrest.innerHTML = getHeroPortrait(profile.classId, 44)
    levelLabel.innerHTML = `LVL ${profile.progression.level} · ${className} · <span class="power-inline">${getUiIcon('power', 14)} ${computeHeroPowerScore(profile)}</span>`
    xpLabel.textContent = progress.isMaxLevel ? 'MAX LEVEL' : `${progress.current} / ${progress.required} XP`
    xpFill.style.transform = `scaleX(${progress.fraction})`
    goldDisplay.innerHTML = `${getUiIcon('gold', 15)} ${profile.gold.toLocaleString()} G`

    slotsRoot.replaceChildren(...EQUIPMENT_SLOTS.map((slot) => {
      const item = inventory.equipment[slot]
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'equipment-slot'
      button.dataset.action = item ? 'select' : ''
      if (item) {
        button.dataset.itemId = item.id
        button.dataset.rarity = item.rarity
      }
      button.classList.toggle('is-selected', !!item && item.id === selectedId)
      const label = document.createElement('span')
      label.className = 'equipment-slot-label'
      label.innerHTML = `${getSlotIcon(slot, 13)} ${SLOT_LABELS[slot].toUpperCase()}`
      const name = document.createElement('strong')
      name.textContent = item ? getItemDisplayName(item) : 'EMPTY'
      button.append(label, name)
      button.setAttribute('aria-label', `${SLOT_LABELS[slot]}: ${item ? getItemDisplayName(item) : 'empty'}`)
      return button
    }))

    const availablePoints = getAvailableTalentPoints(profile.progression.level, profile.talents)
    const spentPoints = getSpentTalentPoints(profile.talents)
    talentTabButton.innerHTML = availablePoints > 0
      ? `TALENTS <em class="talent-tab-badge">+${availablePoints}</em> <kbd>T</kbd>`
      : `TALENTS <kbd>T</kbd>`
    for (const btn of tabButtons) {
      btn.classList.toggle('is-active', btn.dataset.tab === activeTab)
    }
    bagView.hidden = activeTab !== 'bag'
    skillsView.hidden = activeTab !== 'skills'
    talentView.hidden = activeTab !== 'talents'

    // Render Skills Loadout Showcase tab with live scaled damage & CDR-adjusted cooldowns
    const cdrScale = Math.max(0.5, 1 - stats.cooldownReduction / 100)
    const scaleDmg = (base: number) => Math.round((base + stats.attackPower) * stats.damageMultiplier)
    const ultDef = ULTIMATE_DEFINITIONS[profile.classId]
    const basicTuning = getAttackTuning(1, profile.classId)
    skillsHeading.textContent = `${className} · ${classDef.role}`
    skillsMeta.textContent = `ATK +${stats.attackPower} · DMG +${stats.damagePercent}% · CDR ${stats.cooldownReduction}% · CRIT ${stats.critChance}%`
    const skillCards: string[] = [
      `
      <article class="skill-card is-core">
        <div class="skill-card-head">
          <span class="skill-icon-box">${getSkillIcon('basic', 34)}</span>
          <div><strong>${classDef.basicAttackName}</strong><span>PRIMARY · LEFT CLICK / ATK</span></div>
          <em class="skill-dmg-pill">${scaleDmg(basicTuning.damage)} DMG</em>
        </div>
        <p>${classDef.basicAttackSummary}</p>
      </article>`,
      ...SKILL_SLOTS.map((slot, idx) => {
        const spec = classDef.skills[slot]
        const effCd = (spec.cooldown * cdrScale).toFixed(1)
        const dmgText = spec.damage > 0 ? `${scaleDmg(spec.damage)} DMG` : 'BUFF / WARD'
        const costText = spec.cost > 0 ? `${spec.cost} ${classDef.resource.label}` : 'FREE'
        return `
        <article class="skill-card">
          <div class="skill-card-head">
            <span class="skill-icon-box">${getSkillIcon(spec.id, 34)}</span>
            <div><strong>${spec.name}</strong><span>SLOT [${idx + 1}] · ${costText} · CD ${effCd}s</span></div>
            <em class="skill-dmg-pill">${dmgText}</em>
          </div>
          <p>${spec.description}</p>
        </article>`
      }),
      `
      <article class="skill-card is-ultimate">
        <div class="skill-card-head">
          <span class="skill-icon-box">${getSkillIcon('ultimate', 34)}</span>
          <div><strong>${ultDef.name} (${ultDef.zhName})</strong><span>ULTIMATE [R] · 100% CHARGE · 10s AWAKENED</span></div>
          <em class="skill-dmg-pill">${scaleDmg(ultDef.blastDamage)} BLAST</em>
        </div>
        <p>Unleashes an awakening shockwave (${ultDef.blastRadius}m), +40% DMG, +25% SPD, 35% Max HP Shield &amp; 20% instant heal.</p>
      </article>`,
    ]
    skillsGrid.innerHTML = skillCards.join('')

    talentPointsLabel.textContent = `${availablePoints} POINT${availablePoints === 1 ? '' : 'S'} AVAILABLE (${spentPoints} SPENT)`
    talentResetButton.disabled = spentPoints === 0
    talentGrid.replaceChildren(...TALENT_DEFINITIONS.map((def) => {
      const rank = profile.talents?.[def.id] ?? 0
      const maxed = rank >= def.maxRank
      const card = document.createElement('div')
      card.className = `talent-card is-${def.category}${rank > 0 ? ' is-allocated' : ''}`
      card.innerHTML = `
        <div class="talent-card-top">
          <span class="talent-cat-icon">${getUiIcon(def.category, 15)}</span>
          <div class="talent-title-wrap">
            <strong>${def.zhName}</strong>
            <span>${def.name.toUpperCase()}</span>
          </div>
          <em class="talent-rank">${rank} / ${def.maxRank}</em>
        </div>
        <p class="talent-desc">${def.summaryPerRank} / RANK</p>
        <div class="talent-pips">${Array.from({ length: def.maxRank }, (_, i) => `<span class="${i < rank ? 'is-filled' : ''}"></span>`).join('')}</div>
        <button class="inventory-button${maxed ? ' inventory-button-quiet' : ' inventory-button-forge'}" type="button" data-action="allocateTalent" data-talent-id="${def.id}" ${maxed || availablePoints <= 0 ? 'disabled' : ''}>
          ${maxed ? 'MAXED' : `LEARN (+1)`}
        </button>
      `
      return card
    }))

    statsRoot.replaceChildren(
      statRow('MAX VITALITY', String(stats.maxHealth)),
      statRow('ATTACK POWER', `+${stats.attackPower}`),
      statRow('DAMAGE', `+${stats.damagePercent}%`),
      statRow('CRIT CHANCE', `${stats.critChance}%`),
      statRow('LIFE ON KILL', `+${stats.lifeOnKill}`),
      statRow('COOLDOWN RED.', `${stats.cooldownReduction}%`),
      statRow('MOVE SPEED', `+${stats.moveSpeedPercent}%`),
    )

    capacity.textContent = `${inventory.items.length} / ${INVENTORY_CAPACITY}`
    const lowCount = inventory.items.filter((it) => it.rarity === 'common' || it.rarity === 'magic').length
    batchSalvageBtn.hidden = lowCount === 0
    batchSalvageBtn.textContent = `SALVAGE LOW (${lowCount})`
    const cells: HTMLElement[] = []
    for (let index = 0; index < INVENTORY_CAPACITY; index += 1) {
      const item = inventory.items[index]
      const cell = document.createElement('button')
      cell.type = 'button'
      cell.className = 'inventory-cell'
      if (item) {
        cell.dataset.action = 'select'
        cell.dataset.itemId = item.id
        cell.dataset.rarity = item.rarity
        cell.classList.toggle('is-selected', item.id === selectedId)
        const slot = document.createElement('span')
        slot.className = 'inventory-cell-slot'
        slot.innerHTML = `${getSlotIcon(item.slot, 13)} ${SLOT_SHORT[item.slot]}`
        const level = document.createElement('em')
        const upg = getItemUpgradeLevel(item)
        level.textContent = upg > 0 ? `★+${upg} i${item.itemLevel}` : `i${item.itemLevel}`
        cell.append(slot, level)
        const delta = compareWithEquipped(item, inventory.equipment[item.slot])
        const score = delta.attackPower * 2
          + delta.maxHealth * 0.5
          + delta.damagePercent * 1.5
          + delta.critChance * 2
          + delta.lifeOnKill * 1.5
        if (score > 0) cell.classList.add('is-upgrade')
        cell.setAttribute('aria-label', `${item.name}, ${item.rarity} ${SLOT_LABELS[item.slot]}`)
      } else {
        cell.disabled = true
        cell.setAttribute('aria-label', 'Empty bag slot')
      }
      cells.push(cell)
    }
    grid.replaceChildren(...cells)

    renderDetail(selectedId ? findItem(inventory, selectedId) : null, profile)

    saveLabel.textContent = view.saveStatus
    telemetry.checked = profile.settings.showTelemetry
  }

  function renderDetail(item: ItemInstance | null, profile: Readonly<CharacterProfile>): void {
    if (!item) {
      const hint = document.createElement('p')
      hint.className = 'inventory-hint'
      hint.textContent = 'Select an item to inspect, compare, and equip it. Walk over drops to pick them up.'
      detail.replaceChildren(hint)
      return
    }
    const inventory = profile.inventory
    const isEquipped = inventory.equipment[item.slot]?.id === item.id
    const nodes: HTMLElement[] = []

    const name = document.createElement('strong')
    name.className = 'inventory-item-name'
    name.dataset.rarity = item.rarity
    name.textContent = getItemDisplayName(item)
    nodes.push(name)

    const meta = document.createElement('span')
    meta.className = 'inventory-item-meta'
    const upg = getItemUpgradeLevel(item)
    meta.textContent = `${item.rarity.toUpperCase()} ${SLOT_LABELS[item.slot].toUpperCase()} · iLVL ${item.itemLevel}${upg > 0 ? ` · FORGE +${upg}` : ''}${isEquipped ? ' · EQUIPPED' : ''}`
    nodes.push(meta)

    const lines = document.createElement('ul')
    lines.className = 'inventory-item-stats'
    const totals = getItemStatTotals(item)
    const implicitMult = 1 + 0.15 * upg
    const implicit = document.createElement('li')
    implicit.textContent = formatStat(item.implicit.stat, Math.round(item.implicit.value * implicitMult))
    lines.append(implicit)
    for (const affix of item.affixes) {
      const line = document.createElement('li')
      line.className = 'is-affix'
      line.textContent = formatStat(affix.stat, Math.round(affix.value * implicitMult))
      lines.append(line)
    }
    if (upg > 0) {
      const summary = document.createElement('li')
      summary.className = 'is-forge-bonus'
      summary.textContent = `FORGE BONUS +${upg * 15}% (TOTAL: ${STAT_KEYS.filter((k) => totals[k] > 0).map((k) => formatStat(k, totals[k])).join(' / ')})`
      lines.append(summary)
    }
    nodes.push(lines)

    if (!isEquipped) {
      const equipped = inventory.equipment[item.slot]
      const delta = compareWithEquipped(item, equipped)
      const compare = document.createElement('div')
      compare.className = 'inventory-compare'
      const heading = document.createElement('span')
      heading.textContent = equipped ? `VS ${equipped.name.toUpperCase()}` : 'VS EMPTY SLOT'
      compare.append(heading)
      for (const stat of STAT_KEYS) {
        if (delta[stat] === 0) continue
        const row = document.createElement('span')
        row.className = delta[stat] > 0 ? 'is-gain' : 'is-loss'
        row.textContent = `${delta[stat] > 0 ? '▲ ' : '▼ '}${formatStat(stat, delta[stat])}`
        compare.append(row)
      }
      if (compare.children.length === 1) {
        const same = document.createElement('span')
        same.textContent = 'No stat change'
        compare.append(same)
      }
      nodes.push(compare)
    }

    const actions = document.createElement('div')
    actions.className = 'inventory-actions'
    const primary = document.createElement('button')
    primary.type = 'button'
    primary.className = 'inventory-button'
    if (isEquipped) {
      primary.dataset.action = 'unequip'
      primary.dataset.slot = item.slot
      primary.textContent = 'UNEQUIP'
      primary.disabled = inventory.items.length >= INVENTORY_CAPACITY
      if (primary.disabled) primary.title = 'Bag is full'
    } else {
      primary.dataset.action = 'equip'
      primary.dataset.itemId = item.id
      primary.textContent = 'EQUIP'
    }
    actions.append(primary)

    const upgradeCost = getUpgradeCost(item)
    const upgradeBtn = document.createElement('button')
    upgradeBtn.type = 'button'
    upgradeBtn.className = 'inventory-button inventory-button-forge'
    upgradeBtn.dataset.action = 'upgrade'
    upgradeBtn.dataset.itemId = item.id
    if (upgradeCost === null) {
      upgradeBtn.textContent = 'MAX +5'
      upgradeBtn.disabled = true
    } else {
      upgradeBtn.textContent = `FORGE +${upg + 1} (${upgradeCost}G)`
      upgradeBtn.disabled = profile.gold < upgradeCost
    }
    actions.append(upgradeBtn)

    if (item.rarity === 'rare' || item.rarity === 'legendary') {
      const reforgeBtn = document.createElement('button')
      reforgeBtn.type = 'button'
      reforgeBtn.className = 'inventory-button inventory-button-reforge'
      reforgeBtn.dataset.action = 'reforge'
      reforgeBtn.dataset.itemId = item.id
      reforgeBtn.textContent = `REFORGE (${REFORGE_GOLD_COST}G)`
      reforgeBtn.disabled = profile.gold < REFORGE_GOLD_COST
      actions.append(reforgeBtn)
    }

    if (!isEquipped) {
      const salvageValue = getSalvageGoldValue(item)
      const salvage = document.createElement('button')
      salvage.type = 'button'
      salvage.className = 'inventory-button inventory-button-quiet'
      salvage.dataset.action = 'salvage'
      salvage.dataset.itemId = item.id
      salvage.textContent = pendingDiscardId === item.id ? `CONFIRM (+${salvageValue}G)` : `SALVAGE +${salvageValue}G`
      actions.append(salvage)
    }
    nodes.push(actions)
    detail.replaceChildren(...nodes)
  }

  return {
    get isOpen() {
      return isOpen
    },
    open: (tab) => setOpen(true, tab),
    close: () => setOpen(false),
    toggle: (tab) => {
      if (isOpen && tab && activeTab !== tab) {
        activeTab = tab
        rerender()
      } else {
        setOpen(!isOpen, tab)
      }
    },
    render,
    select(id) {
      selectedId = id
      rerender()
    },
    dispose() {
      overlay.removeEventListener('click', handleClick)
      closeButton.removeEventListener('click', handleClose)
      telemetry.removeEventListener('change', handleTelemetry)
      newCharacter.removeEventListener('click', handleNewCharacter)
      overlay.remove()
    },
  }
}

function statRow(label: string, value: string): HTMLElement {
  const row = document.createElement('div')
  const term = document.createElement('dt')
  term.textContent = label
  const description = document.createElement('dd')
  description.textContent = value
  row.append(term, description)
  return row
}
