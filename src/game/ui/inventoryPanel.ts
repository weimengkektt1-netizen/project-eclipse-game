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
import { getGearVisualSpec, resolveItemVisualId } from '../loot/gearVisuals'
import { getLegendaryPowerForItem, LEGENDARY_POWERS } from '../loot/legendaryPowers'
import type { LegendaryPowerId } from '../loot/legendaryPowers'
import { ensureEssenceLibrary, getAllPowersForSlot } from '../progression/essenceTransfer'
import {
  DEMONIC_REMAINS,
  DEMONIC_REMAIN_IDS,
  MAX_HELLIQUARY_LEVEL,
  MAX_SOCKETED_REMAINS,
  ensureHelliquaryState,
  getHelliquaryBonuses,
  getHelliquaryUpgradeCost,
} from '../progression/helliquary'
import type { DemonicRemainId } from '../progression/helliquary'
import { PARAGON_TREES, PARAGON_TREE_IDS, getParagonTree } from '../progression/paragonTrees'
import type { ParagonTreeId } from '../progression/paragonTrees'
import { getXpProgress } from '../progression/progression'
import { REFORGE_GOLD_COST, TRANSMUTE_RARE_COUNT, computeHeroPowerScore, scoreItemPower } from '../progression/forge'
import { HERO_TRANSMOGS, HERO_TRANSMOG_IDS } from '../progression/reliquary'
import type { HeroTransmogId } from '../progression/reliquary'
import { getCultivationRealm } from '../progression/realms'
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_IDS,
  countClaimableAchievements,
  getActiveHeroTitleText,
} from '../progression/achievements'
import type { AchievementId } from '../progression/achievements'
import { getSkillRunesForClass } from '../progression/skillRunes'
import type { SkillRuneId } from '../progression/skillRunes'
import { DAILY_TRIAL_DAYS, canClaimDailyTrial } from '../progression/dailyTrial'
import { BESTIARY_ENTRIES, BESTIARY_IDS, countClaimableBestiary } from '../progression/bestiary'
import type { BestiaryEntryId } from '../progression/bestiary'
import {
  TALENT_DEFINITIONS,
  getAvailableTalentPoints,
  getSpentTalentPoints,
} from '../progression/talents'
import type { TalentId } from '../progression/talents'
import {
  GEM_CRAFT_COST,
  LEGENDARY_GEMS,
  MAX_GEM_RANK,
  getGemUpgradeCost,
  getTotalGemRank,
} from '../progression/gems'
import { countClaimableBounties } from '../progression/bounties'
import type { BountyId } from '../progression/bounties'
import {
  CODEX_POINTS_PER_TIER,
  CODEX_TIERS,
  MAX_CODEX_TIER,
  countClaimableCodexTiers,
  getCodexRank,
} from '../progression/codex'
import { compareWithEquipped, computeEffectiveHealth, computeEstimatedDps } from '../progression/stats'
import type { DerivedStats } from '../progression/stats'
import { computeEquipmentSetBonuses } from '../progression/setBonus'
import { SKILL_SLOTS, getClassDefinition } from '../simulation/classes'
import { ULTIMATE_DEFINITIONS } from '../combat/ultimateSystem'
import { getAttackTuning } from '../combat/attackSystem'
import { getEquipmentIcon, getGemIcon, getHeroPortrait, getSkillIcon, getSlotIcon, getUiIcon } from './icons'
import { createHeroShowcase } from './heroPreviewCanvas'
import type { CharacterProfile } from '../profile/profile'
import type { PlayerClassId } from '../simulation/types'

export type CharacterModalTab = 'bag' | 'essence' | 'helliquary' | 'skills' | 'talents' | 'gems' | 'bounties'

export interface InventoryPanelCallbacks {
  onEquip(id: string): void
  onUnequip(slot: EquipmentSlot): void
  onUpgrade(id: string): void
  onReforge(id: string): void
  onSalvage(id: string): void
  onExtractEssence?(id: string): void
  onInheritEssence?(slot: EquipmentSlot, powerId: LegendaryPowerId | null): void
  onUpgradeHelliquary?(): void
  onToggleRemain?(id: DemonicRemainId): void
  onSelectParagonTree?(id: ParagonTreeId): void
  onToggleLock?(id: string): void
  onBatchSalvageLow(): void
  onTransmuteRares?(): void
  onAutoEquipBest?(): void
  onSelectTransmog?(id: HeroTransmogId): void
  onOpenReliquary?(): void
  onAllocateTalent(id: TalentId): void
  onResetTalents(): void
  onCraftGem(): void
  onSocketGem(uid: string, slot: EquipmentSlot): void
  onUnsocketGem(slot: EquipmentSlot): void
  onUpgradeGem(uid: string): void
  onClaimBounty(id: BountyId): void
  onClaimCodexTier(tier: number): void
  onClaimAchievement?(id: AchievementId): void
  onEquipTitle?(id: AchievementId | null): void
  onSelectSkillRune?(id: SkillRuneId): void
  onClaimDailyTrial?(): void
  onClaimBestiary?(id: BestiaryEntryId): void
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
  weapon: '武器',
  armor: '护甲',
  amulet: '护符',
}

const CLASS_ZH: Readonly<Record<PlayerClassId, string>> = {
  barbarian: '古神剑尊',
  wizard: '禁幡仙尊',
  demonHunter: '血煞修罗',
}

const RARITY_ZH: Readonly<Record<string, string>> = {
  common: '普通',
  magic: '魔法',
  rare: '稀有',
  legendary: '传奇',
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
    <section class="inventory-panel diablo-ornate">
      <header class="inventory-header">
        <div class="inventory-title-block">
          <span class="inventory-class-crest" data-class-crest></span>
          <div>
            <h2 id="inventory-title">英雄圣典</h2>
            <span class="inventory-level" data-level>Lv.1</span>
          </div>
        </div>
        <div class="inventory-tabs" role="tablist">
          <button class="inventory-tab is-active" type="button" data-action="tab" data-tab="bag">装备 <kbd>I</kbd></button>
          <button class="inventory-tab" type="button" data-action="tab" data-tab="essence" data-essence-tab>精华</button>
          <button class="inventory-tab" type="button" data-action="tab" data-tab="helliquary" data-helliquary-tab>魔匣 <kbd>H</kbd></button>
          <button class="inventory-tab" type="button" data-action="tab" data-tab="skills">技能 <kbd>K</kbd></button>
          <button class="inventory-tab" type="button" data-action="tab" data-tab="talents" data-talent-tab>天赋 <kbd>T</kbd></button>
          <button class="inventory-tab" type="button" data-action="tab" data-tab="gems" data-gems-tab>宝石 <kbd>G</kbd></button>
          <button class="inventory-tab" type="button" data-action="tab" data-tab="bounties" data-bounties-tab>悬赏 <kbd>B</kbd></button>
        </div>
        <div class="inventory-xp"><span data-xp-label>0 / 100 经验</span><div class="inventory-xp-track"><span data-xp-fill></span></div></div>
        <div class="inventory-gold" data-gold-display>0 金币</div>
        <button class="inventory-close" type="button" data-close aria-label="关闭角色面板">✕ <kbd>ESC</kbd></button>
      </header>
      <div class="inventory-body" data-bag-view>
        <div class="inventory-column inventory-equipment">
          <div class="hero-showcase-card" data-hero-showcase-host>
            <div class="hero-resonance-badge" data-resonance-badge>共鸣光翼 · 未觉醒</div>
            <div class="hero-transmog-bar" data-transmog-bar></div>
          </div>
          <span class="inventory-section-label">已穿戴装备</span>
          <div class="equipment-slots" data-slots></div>
          <span class="inventory-section-label">角色属性</span>
          <dl class="inventory-stats" data-stats></dl>
          <span class="inventory-section-label">装备共鸣羁绊</span>
          <div class="set-bonus-list" data-set-bonuses></div>
        </div>
        <div class="inventory-column inventory-bag">
          <div class="inventory-bag-head">
            <span class="inventory-section-label">行囊空间 <em data-capacity>0 / ${INVENTORY_CAPACITY}</em></span>
            <div class="inventory-bag-tools">
              <button class="inventory-auto-equip" type="button" data-action="autoEquipBest" data-auto-equip hidden>✦ 一键最强</button>
              <button class="inventory-transmute-btn" type="button" data-action="transmuteRares" data-transmute-rares hidden>✦ 熔炼传奇 (3稀有)</button>
              <button class="inventory-batch-salvage" type="button" data-action="batchSalvage" data-batch-salvage hidden>一键分解低阶 (0)</button>
              <button class="inventory-reliquary-link" type="button" data-action="openReliquary" data-bag-reliquary>✦ 暗蚀秘匣</button>
            </div>
          </div>
          <div class="inventory-grid" data-grid></div>
        </div>
        <div class="inventory-column inventory-detail" data-detail></div>
      </div>
      <div class="essence-body" data-essence-view hidden>
        <div class="talent-toolbar">
          <div class="talent-points-info">
            <strong data-essence-heading>传奇精华萃取与继承 · Essence Transfer</strong>
            <span>萃取行囊中的传奇装备永久收录异能，随后可随时免费将已解锁精华继承至当前装备，自由切换构筑！</span>
          </div>
        </div>
        <div class="essence-slots-grid" data-essence-grid></div>
      </div>
      <div class="helliquary-body" data-helliquary-view hidden>
        <div class="talent-toolbar helliquary-toolbar">
          <div class="talent-points-info">
            <strong data-helliquary-heading>地狱魔匣 · Lv.1 / ${MAX_HELLIQUARY_LEVEL}</strong>
            <span data-helliquary-meta>击败六大秘境首领收集地狱熔渣与恶魔遗骸，镶嵌最多 ${MAX_SOCKETED_REMAINS} 件遗骸大幅提升战力 CR 与全属性！</span>
          </div>
          <div class="helliquary-upgrade-wrap">
            <span class="helliquary-scoria-pill" data-helliquary-scoria>🔥 20 熔渣</span>
            <button class="diablo-gold-btn" type="button" data-action="upgradeHelliquary" data-upgrade-helliquary>强化魔匣</button>
          </div>
        </div>
        <div class="helliquary-summary-bar" data-helliquary-summary></div>
        <div class="helliquary-remains-grid" data-helliquary-grid></div>
      </div>
      <div class="skills-body" data-skills-view hidden>
        <div class="skills-toolbar">
          <strong data-skills-heading>职业技能体系</strong>
          <span data-skills-meta>冷却缩减 0% · 暴击 10%</span>
        </div>
        <div class="skill-rune-strip" data-skill-runes></div>
        <div class="skills-grid" data-skills-grid></div>
      </div>
      <div class="talent-body" data-talent-view hidden>
        <section class="paragon-tree-section">
          <div class="paragon-section-head">
            <strong data-paragon-heading>巅峰专精树 · Diablo Immortal Paragon</strong>
            <span>三大巅峰流派随时免费切换：征服者爆发、生存者稳健、寻宝者刷装</span>
          </div>
          <div class="paragon-tree-bar" data-paragon-bar></div>
        </section>
        <div class="talent-toolbar">
          <div class="talent-points-info">
            <strong data-talent-points>可用天赋点：1</strong>
            <span>每升 1 级获得 1 点巅峰天赋 · 可随时免费洗点重构流派</span>
          </div>
          <button class="inventory-button inventory-button-quiet" type="button" data-action="resetTalents" data-reset-talents>重置天赋</button>
        </div>
        <div class="talent-grid" data-talent-grid></div>
      </div>
      <div class="gems-body" data-gems-view hidden>
        <div class="talent-toolbar">
          <div class="talent-points-info">
            <strong data-gem-resonance-title>传奇宝石共鸣 · 圣所镶嵌</strong>
            <span>镶嵌宝石即可激活 3D 炽金光翼与专属词条 · 最高可升至 5 阶</span>
          </div>
          <button class="diablo-gold-btn" type="button" data-action="craftGem" data-craft-gem>锻造传奇宝石 (${GEM_CRAFT_COST} 金币)</button>
        </div>
        <div class="gem-sockets-row" data-gem-sockets></div>
        <div class="gem-stash-head"><span>宝石宝库</span><em data-gem-stash-count>0 颗库存</em></div>
        <div class="gem-stash-grid" data-gem-stash></div>
      </div>
      <div class="bounties-body" data-bounties-view hidden>
        <section class="daily-trial-panel">
          <div class="daily-trial-head">
            <div>
              <strong data-daily-title>圣所七日密令 · 第 0 / 7 日</strong>
              <span>每日登录即领金币、暗蚀秘钥、传奇宝石与必得传奇装备</span>
            </div>
            <button class="diablo-gold-btn daily-claim-btn" type="button" data-action="claimDailyTrial" data-daily-claim>✦ 领取今日密令</button>
          </div>
          <div class="daily-trial-grid" data-daily-grid></div>
        </section>
        <section class="codex-panel">
          <div class="codex-head">
            <div>
              <strong data-codex-title>不朽赛季战令 · 第 0 / 10 阶</strong>
              <span>完成悬赏、击杀精英/首领与秘境通关均可积累战令积分，解锁传奇宝石与必得传奇装备</span>
            </div>
            <em data-codex-points>0 / 1000 积分</em>
          </div>
          <div class="codex-progress-track"><span data-codex-fill></span></div>
          <div class="codex-tier-strip" data-codex-tiers></div>
        </section>
        <div class="talent-toolbar">
          <div class="talent-points-info">
            <strong data-bounty-cycle>悬赏公告板 · 第 1 轮</strong>
            <span>完成悬赏领取海量经验、金币与战令积分 · 全部领完自动开启下一轮（+20% 收益）</span>
          </div>
        </div>
        <div class="bounty-list" data-bounty-list></div>
        <div class="talent-toolbar achievement-toolbar">
          <div class="talent-points-info">
            <strong data-ach-heading>圣所荣誉成就与称号 · 0 / 8</strong>
            <span>达成里程碑领取暗蚀秘钥与金币，佩戴专属荣誉称号展示于战场 HUD</span>
          </div>
        </div>
        <div class="achievement-grid" data-ach-list></div>
        <div class="talent-toolbar achievement-toolbar">
          <div class="talent-points-info">
            <strong data-bestiary-heading>圣所怪物图鉴与破招指南 · 0 / 8</strong>
            <span>击杀各类魔物与秘境首领解锁战术破招攻略与精通嘉奖（首领精通更赠暗蚀秘钥）</span>
          </div>
        </div>
        <div class="bestiary-grid" data-bestiary-list></div>
      </div>
      <footer class="inventory-footer">
        <span class="inventory-save" data-save>存档 · —</span>
        <label class="inventory-toggle"><input type="checkbox" data-telemetry /> 性能监视</label>
        <button class="inventory-danger" type="button" data-new-character>重置角色</button>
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
  const essenceView = query('[data-essence-view]')
  const essenceTabButton = query<HTMLButtonElement>('[data-essence-tab]')
  const essenceHeading = query('[data-essence-heading]')
  const essenceGrid = query('[data-essence-grid]')
  const helliquaryView = query('[data-helliquary-view]')
  const helliquaryTabButton = query<HTMLButtonElement>('[data-helliquary-tab]')
  const helliquaryHeading = query('[data-helliquary-heading]')
  const helliquaryScoria = query('[data-helliquary-scoria]')
  const helliquaryUpgradeBtn = query<HTMLButtonElement>('[data-upgrade-helliquary]')
  const helliquarySummary = query('[data-helliquary-summary]')
  const helliquaryGrid = query('[data-helliquary-grid]')
  const paragonHeading = query('[data-paragon-heading]')
  const paragonBar = query('[data-paragon-bar]')
  const skillsView = query('[data-skills-view]')
  const skillsHeading = query('[data-skills-heading]')
  const skillsMeta = query('[data-skills-meta]')
  const skillRunesRoot = query('[data-skill-runes]')
  const skillsGrid = query('[data-skills-grid]')
  const talentView = query('[data-talent-view]')
  const talentTabButton = query<HTMLButtonElement>('[data-talent-tab]')
  const talentPointsLabel = query('[data-talent-points]')
  const talentResetButton = query<HTMLButtonElement>('[data-reset-talents]')
  const talentGrid = query('[data-talent-grid]')
  const gemsView = query('[data-gems-view]')
  const gemsTabButton = query<HTMLButtonElement>('[data-gems-tab]')
  const craftGemButton = query<HTMLButtonElement>('[data-craft-gem]')
  const gemSocketsRoot = query('[data-gem-sockets]')
  const gemResonanceTitle = query('[data-gem-resonance-title]')
  const gemStashCount = query('[data-gem-stash-count]')
  const gemStashRoot = query('[data-gem-stash]')
  const bountiesView = query('[data-bounties-view]')
  const bountiesTabButton = query<HTMLButtonElement>('[data-bounties-tab]')
  const bountyCycleLabel = query('[data-bounty-cycle]')
  const bountyListRoot = query('[data-bounty-list]')
  const codexTitle = query('[data-codex-title]')
  const codexPoints = query('[data-codex-points]')
  const codexFill = query('[data-codex-fill]')
  const codexTiersRoot = query('[data-codex-tiers]')
  const achHeading = query('[data-ach-heading]')
  const achListRoot = query('[data-ach-list]')
  const dailyTitle = query('[data-daily-title]')
  const dailyClaimBtn = query<HTMLButtonElement>('[data-daily-claim]')
  const dailyGridRoot = query('[data-daily-grid]')
  const bestiaryHeading = query('[data-bestiary-heading]')
  const bestiaryListRoot = query('[data-bestiary-list]')
  const tabButtons = [...overlay.querySelectorAll<HTMLButtonElement>('[data-tab]')]
  const showcaseHost = query('[data-hero-showcase-host]')
  const resonanceBadge = query('[data-resonance-badge]')
  const transmogBar = query('[data-transmog-bar]')
  const heroShowcase = createHeroShowcase()
  showcaseHost.prepend(heroShowcase.element)
  const slotsRoot = query('[data-slots]')
  const statsRoot = query('[data-stats]')
  const setBonusesRoot = query('[data-set-bonuses]')
  const capacity = query('[data-capacity]')
  const autoEquipBtn = query<HTMLButtonElement>('[data-auto-equip]')
  const transmuteBtn = query<HTMLButtonElement>('[data-transmute-rares]')
  const batchSalvageBtn = query<HTMLButtonElement>('[data-batch-salvage]')
  const bagReliquaryBtn = query<HTMLButtonElement>('[data-bag-reliquary]')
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
    newCharacter.textContent = '重置角色'
    heroShowcase.setVisible(open && activeTab === 'bag')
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
        if (
          target.dataset.tab === 'bag'
          || target.dataset.tab === 'essence'
          || target.dataset.tab === 'helliquary'
          || target.dataset.tab === 'skills'
          || target.dataset.tab === 'talents'
          || target.dataset.tab === 'gems'
          || target.dataset.tab === 'bounties'
        ) {
          activeTab = target.dataset.tab
          rerender()
        }
        break
      case 'upgradeHelliquary':
        callbacks.onUpgradeHelliquary?.()
        break
      case 'toggleRemain':
        if (target.dataset.remainId) {
          callbacks.onToggleRemain?.(target.dataset.remainId as DemonicRemainId)
        }
        break
      case 'selectParagonTree':
        if (target.dataset.paragonId) {
          callbacks.onSelectParagonTree?.(target.dataset.paragonId as ParagonTreeId)
        }
        break
      case 'craftGem':
        callbacks.onCraftGem()
        break
      case 'socketGem':
        if (target.dataset.gemUid && target.dataset.slot) {
          callbacks.onSocketGem(target.dataset.gemUid, target.dataset.slot as EquipmentSlot)
        }
        break
      case 'unsocketGem':
        if (target.dataset.slot) {
          callbacks.onUnsocketGem(target.dataset.slot as EquipmentSlot)
        }
        break
      case 'upgradeGem':
        if (target.dataset.gemUid) {
          callbacks.onUpgradeGem(target.dataset.gemUid)
        }
        break
      case 'claimBounty':
        if (target.dataset.bountyId) {
          callbacks.onClaimBounty(target.dataset.bountyId as BountyId)
        }
        break
      case 'claimCodex':
        if (target.dataset.codexTier) {
          callbacks.onClaimCodexTier(Number(target.dataset.codexTier))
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
        if (id && (window.innerWidth <= 980 || window.innerHeight <= 550 || matchMedia('(pointer: coarse)').matches)) {
          detail.scrollIntoView({ block: 'start', inline: 'nearest' })
        }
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
      case 'transmuteRares':
        callbacks.onTransmuteRares?.()
        break
      case 'autoEquipBest':
        callbacks.onAutoEquipBest?.()
        break
      case 'openReliquary':
        setOpen(false)
        callbacks.onOpenReliquary?.()
        break
      case 'claimAchievement': {
        const achId = target.dataset.achId as AchievementId | undefined
        if (achId) callbacks.onClaimAchievement?.(achId)
        break
      }
      case 'equipTitle': {
        const achId = target.dataset.achId as AchievementId | undefined
        if (achId) callbacks.onEquipTitle?.(achId)
        break
      }
      case 'selectSkillRune': {
        const runeId = target.dataset.runeId as SkillRuneId | undefined
        if (runeId) callbacks.onSelectSkillRune?.(runeId)
        break
      }
      case 'claimDailyTrial':
        callbacks.onClaimDailyTrial?.()
        break
      case 'claimBestiary': {
        const bId = target.dataset.bestiaryId as BestiaryEntryId | undefined
        if (bId) callbacks.onClaimBestiary?.(bId)
        break
      }
      case 'selectTransmog': {
        const tmId = target.dataset.transmogId as HeroTransmogId | undefined
        if (!tmId) break
        if (target.dataset.locked === 'true') {
          setOpen(false)
          callbacks.onOpenReliquary?.()
        } else {
          callbacks.onSelectTransmog?.(tmId)
        }
        break
      }
      case 'toggleLock':
        if (id) {
          pendingDiscardId = null
          callbacks.onToggleLock?.(id)
        }
        break
      case 'extractEssence':
        if (id) {
          if (selectedId === id) selectedId = null
          callbacks.onExtractEssence?.(id)
        }
        break
      case 'inheritEssence': {
        const slot = target.dataset.slot as EquipmentSlot | undefined
        const rawPower = target.dataset.powerId
        if (slot) {
          callbacks.onInheritEssence?.(slot, rawPower ? (rawPower as LegendaryPowerId) : null)
        }
        break
      }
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
      newCharacter.textContent = '确认清空存档'
      return
    }
    newCharacterArmed = false
    newCharacter.textContent = '重置角色'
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
    const classNameZh = CLASS_ZH[profile.classId]
    const totalGemRank = getTotalGemRank(profile.gems)
    classCrest.innerHTML = getHeroPortrait(profile.classId, 46)
    const activeTitleText = getActiveHeroTitleText(profile)
    const realm = getCultivationRealm(profile.progression.level)
    levelLabel.innerHTML = `Lv.${profile.progression.level} · <span style="color:${realm.color};font-weight:700">${realm.name}</span> · ${classNameZh}${activeTitleText ? ` · <span class="title-inline">「${activeTitleText}」</span>` : ''} · <span class="power-inline">${getUiIcon('power', 14)} ${computeHeroPowerScore(profile)} 战力</span>`
    xpLabel.textContent = progress.isMaxLevel ? '已达满级' : `${progress.current} / ${progress.required} 经验`
    xpFill.style.transform = `scaleX(${progress.fraction})`
    goldDisplay.innerHTML = `${getUiIcon('gold', 15)} ${profile.gold.toLocaleString()} 金币`

    const activeTransmog = profile.reliquary?.activeTransmog ?? 'default'
    const unlockedTransmogs = profile.reliquary?.unlockedTransmogs ?? ['default']
    heroShowcase.setVisible(isOpen && activeTab === 'bag')
    if (activeTab === 'bag') {
      heroShowcase.sync(profile.classId, inventory.equipment, totalGemRank, activeTransmog)
    }
    transmogBar.replaceChildren(...HERO_TRANSMOG_IDS.map((tmId) => {
      const def = HERO_TRANSMOGS[tmId]
      const unlocked = unlockedTransmogs.includes(tmId)
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `transmog-pill${activeTransmog === tmId ? ' is-active' : ''}${unlocked ? '' : ' is-locked'}`
      btn.dataset.action = 'selectTransmog'
      btn.dataset.transmogId = tmId
      btn.dataset.locked = String(!unlocked)
      btn.style.setProperty('--tm-color', def.cssColor)
      btn.textContent = unlocked ? def.zhName : `🔒 ${def.zhName}`
      btn.title = unlocked ? `${def.zhName} · ${def.subtitle}` : `在暗蚀秘匣中解锁「${def.zhName}」`
      return btn
    }))
    resonanceBadge.textContent = totalGemRank >= 9
      ? `炽炎圣翼 · 共鸣 ${totalGemRank} 阶`
      : totalGemRank >= 4
        ? `耀金光翼 · 共鸣 ${totalGemRank} 阶`
        : totalGemRank >= 1
          ? `微光羽翼 · 共鸣 ${totalGemRank} 阶`
          : '镶嵌宝石解锁 3D 共鸣光翼'
    resonanceBadge.classList.toggle('is-awakened', totalGemRank >= 1)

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
      const row = document.createElement('div')
      row.className = 'equipment-slot-row'
      const thumb = document.createElement('span')
      thumb.className = 'equipment-slot-thumb'
      thumb.innerHTML = item ? getEquipmentIcon(item, 36) : getSlotIcon(slot, 20)
      const textWrap = document.createElement('div')
      textWrap.className = 'equipment-slot-text'
      const label = document.createElement('span')
      label.className = 'equipment-slot-label'
      label.textContent = SLOT_SHORT[slot]
      const name = document.createElement('strong')
      name.textContent = item ? getItemDisplayName(item) : '空槽位'
      textWrap.append(label, name)
      row.append(thumb, textWrap)
      button.append(row)
      button.setAttribute('aria-label', `${SLOT_SHORT[slot]}: ${item ? getItemDisplayName(item) : '空'}`)
      return button
    }))

    const availablePoints = getAvailableTalentPoints(profile.progression.level, profile.talents)
    const spentPoints = getSpentTalentPoints(profile.talents)
    const claimableBounties = countClaimableBounties(profile.bounties)
    const claimableCodex = countClaimableCodexTiers(profile.codex)
    const claimableAch = countClaimableAchievements(profile)
    const claimableDaily = canClaimDailyTrial(profile.dailyTrial) ? 1 : 0
    const claimableBestiary = countClaimableBestiary(profile)
    const totalBountyBadges = claimableBounties + claimableCodex + claimableAch + claimableDaily + claimableBestiary
    talentTabButton.innerHTML = availablePoints > 0
      ? `天赋 <em class="talent-tab-badge">+${availablePoints}</em> <kbd>T</kbd>`
      : `天赋 <kbd>T</kbd>`
    gemsTabButton.innerHTML = profile.gems.stash.length > 0
      ? `宝石 <em class="gem-tab-badge">${profile.gems.stash.length}</em> <kbd>G</kbd>`
      : `宝石 <kbd>G</kbd>`
    bountiesTabButton.innerHTML = totalBountyBadges > 0
      ? `悬赏 <em class="talent-tab-badge">!${totalBountyBadges}</em> <kbd>B</kbd>`
      : `悬赏 <kbd>B</kbd>`
    const essenceLib = profile.essenceLibrary ?? { extracted: { weapon: [], armor: [], amulet: [] }, inherited: {} }
    const totalExtracted = EQUIPMENT_SLOTS.reduce((acc, s) => acc + (essenceLib.extracted[s]?.length ?? 0), 0)
    const totalPossibleEssences = Object.keys(LEGENDARY_POWERS).length
    essenceTabButton.innerHTML = totalExtracted > 0
      ? `精华 <em class="gem-tab-badge">${totalExtracted}/${totalPossibleEssences}</em>`
      : '精华'
    const hqState = ensureHelliquaryState(profile as CharacterProfile)
    const hqCost = getHelliquaryUpgradeCost(hqState.level)
    const canUpgradeHq = Boolean(hqCost && hqState.scoria >= hqCost.scoria && profile.gold >= hqCost.gold)
    helliquaryTabButton.innerHTML = canUpgradeHq
      ? `魔匣 <em class="talent-tab-badge">↑</em> <kbd>H</kbd>`
      : hqState.socketedRemains.length > 0
        ? `魔匣 <em class="gem-tab-badge">${hqState.socketedRemains.length}/${MAX_SOCKETED_REMAINS}</em> <kbd>H</kbd>`
        : `魔匣 <kbd>H</kbd>`
    for (const btn of tabButtons) {
      btn.classList.toggle('is-active', btn.dataset.tab === activeTab)
    }
    bagView.hidden = activeTab !== 'bag'
    essenceView.hidden = activeTab !== 'essence'
    helliquaryView.hidden = activeTab !== 'helliquary'
    skillsView.hidden = activeTab !== 'skills'
    talentView.hidden = activeTab !== 'talents'
    gemsView.hidden = activeTab !== 'gems'
    bountiesView.hidden = activeTab !== 'bounties'

    // Render Diablo Immortal Helliquary (地狱魔匣) tab
    if (activeTab === 'helliquary') {
      const hqBonus = getHelliquaryBonuses(profile)
      helliquaryHeading.textContent = `地狱魔匣 · Lv.${hqState.level} / ${MAX_HELLIQUARY_LEVEL}（已镶嵌 ${hqState.socketedRemains.length} / ${MAX_SOCKETED_REMAINS} 遗骸）`
      helliquaryScoria.textContent = `🔥 ${hqState.scoria} 地狱熔渣`
      if (!hqCost) {
        helliquaryUpgradeBtn.textContent = '已满级'
        helliquaryUpgradeBtn.disabled = true
      } else {
        helliquaryUpgradeBtn.textContent = `强化魔匣 (${hqCost.scoria}熔渣 + ${hqCost.gold}G)`
        helliquaryUpgradeBtn.disabled = !canUpgradeHq
      }
      helliquarySummary.innerHTML = `
        <span>战力加成 <strong>+${hqBonus.combatRating} CR</strong></span>
        <span>攻击力 <strong>+${hqBonus.attackPower}</strong></span>
        <span>最大生命 <strong>+${hqBonus.maxHealth}</strong></span>
        <span>全伤害 <strong>+${Math.round(hqBonus.damagePercent)}%</strong></span>
        <span>暴击率 <strong>+${hqBonus.critChance}%</strong></span>
      `
      helliquaryGrid.replaceChildren(...DEMONIC_REMAIN_IDS.map((remainId) => {
        const def = DEMONIC_REMAINS[remainId]
        const unlocked = hqState.unlockedRemains.includes(remainId)
        const socketed = hqState.socketedRemains.includes(remainId)
        const socketsFull = hqState.socketedRemains.length >= MAX_SOCKETED_REMAINS && !socketed
        const card = document.createElement('article')
        card.className = `helliquary-remain-card${unlocked ? ' is-unlocked' : ' is-locked'}${socketed ? ' is-socketed' : ''}`
        card.innerHTML = `
          <div class="helliquary-remain-head">
            <strong>${unlocked ? '🔥' : '🔒'} ${def.zhName}</strong>
            <span class="helliquary-cr-pill">+${def.combatRating} CR</span>
          </div>
          <span class="helliquary-remain-source">${def.zhSource}</span>
          <p class="helliquary-remain-stats">${def.summary}</p>
          <div class="helliquary-remain-foot">
            ${unlocked
              ? `<button type="button" class="${socketed ? 'inventory-button inventory-button-quiet' : 'diablo-gold-btn'}" data-action="toggleRemain" data-remain-id="${remainId}" ${socketsFull ? 'disabled' : ''}>${socketed ? '卸下遗骸' : socketsFull ? '槽位已满 (5/5)' : '镶嵌至魔匣'}</button>`
              : '<span class="essence-locked-tag">击败对应秘境首领掉落</span>'}
          </div>
        `
        return card
      }))
    }

    // Render Diablo Immortal Essence Transfer tab
    if (activeTab === 'essence') {
      const lib = ensureEssenceLibrary(profile as CharacterProfile)
      essenceHeading.textContent = `传奇精华库 · 已萃取 ${totalExtracted} / ${totalPossibleEssences} 种异能`
      essenceGrid.replaceChildren(...EQUIPMENT_SLOTS.map((slot) => {
        const col = document.createElement('section')
        col.className = 'essence-slot-card'
        const eq = inventory.equipment[slot]
        const inheritedId = lib.inherited[slot]
        const innatePower = eq ? getLegendaryPowerForItem(eq) : null
        const header = document.createElement('div')
        header.className = 'essence-slot-head'
        header.innerHTML = `
          <strong>${SLOT_SHORT[slot]}精华槽</strong>
          <span>${eq ? `已穿戴：${eq.name}` : '未穿戴装备'}${inheritedId ? ` · 当前继承「${LEGENDARY_POWERS[inheritedId].zhName}」` : innatePower ? ` · 原生「${innatePower.zhName}」` : ''}</span>
        `
        col.append(header)

        // Extractable legendaries in bag for this slot
        const extractables = inventory.items.filter((it) => {
          const p = getLegendaryPowerForItem(it)
          return it.slot === slot && p && !it.locked && !lib.extracted[slot].includes(p.id)
        })
        if (extractables.length > 0) {
          const extractRow = document.createElement('div')
          extractRow.className = 'essence-extract-row'
          for (const donor of extractables) {
            const p = getLegendaryPowerForItem(donor)!
            const btn = document.createElement('button')
            btn.type = 'button'
            btn.className = 'diablo-gold-btn essence-extract-btn'
            btn.dataset.action = 'extractEssence'
            btn.dataset.itemId = donor.id
            btn.textContent = `✦ 萃取「${p.zhName}」（消耗 ${donor.name}）`
            extractRow.append(btn)
          }
          col.append(extractRow)
        }

        const list = document.createElement('div')
        list.className = 'essence-power-list'
        for (const pId of getAllPowersForSlot(slot)) {
          const def = LEGENDARY_POWERS[pId]
          const unlocked = lib.extracted[slot].includes(pId)
          const active = inheritedId === pId
          const row = document.createElement('div')
          row.className = `essence-power-item${unlocked ? ' is-unlocked' : ' is-locked'}${active ? ' is-inherited' : ''}`
          row.innerHTML = `
            <div>
              <strong>${unlocked ? '✦' : '🔒'} ${def.zhName}</strong>
              <p>${def.summary}</p>
            </div>
            ${unlocked
              ? `<button type="button" class="${active ? 'inventory-button inventory-button-quiet' : 'diablo-gold-btn'}" data-action="inheritEssence" data-slot="${slot}" data-power-id="${active ? '' : pId}" ${!eq ? 'disabled' : ''}>${active ? '还原原异能' : '免费继承'}</button>`
              : '<span class="essence-locked-tag">掉落传奇后萃取</span>'}
          `
          list.append(row)
        }
        col.append(list)
        return col
      }))
    }

    // Render Legendary Gems tab
    craftGemButton.disabled = profile.gold < GEM_CRAFT_COST
    gemResonanceTitle.textContent = totalGemRank > 0
      ? `传奇宝石共鸣 · 总阶数 ${totalGemRank} 阶（3D 光翼已激活）`
      : '传奇宝石共鸣 · 圣所镶嵌'
    gemSocketsRoot.replaceChildren(...EQUIPMENT_SLOTS.map((slot) => {
      const gem = profile.gems.socketed[slot]
      const card = document.createElement('div')
      card.className = `gem-socket-card${gem ? ' is-filled' : ''}`
      if (!gem) {
        card.innerHTML = `
          <div class="gem-socket-head"><span>${getSlotIcon(slot, 15)} ${SLOT_SHORT[slot]}孔位</span><em>未镶嵌</em></div>
          <p class="gem-socket-empty">从下方宝石宝库选择传奇宝石镶嵌于此。</p>
        `
      } else {
        const def = LEGENDARY_GEMS[gem.gemId]
        const upgCost = getGemUpgradeCost(gem)
        card.innerHTML = `
          <div class="gem-socket-head">
            <span>${getSlotIcon(slot, 15)} ${SLOT_SHORT[slot]}孔位</span>
            <em style="color:${def.colorHex}">${gem.rank} / ${MAX_GEM_RANK} 阶</em>
          </div>
          <div class="gem-card-main">
            <span class="gem-icon-wrap">${getGemIcon(gem.gemId, 46)}</span>
            <div>
              <strong style="color:${def.accentHex}">${def.zhName}</strong>
              <span class="gem-sub">${'★'.repeat(gem.rank)}${'☆'.repeat(MAX_GEM_RANK - gem.rank)}</span>
              <p class="gem-stat-line">${def.summaryPerRank} ×${gem.rank}</p>
            </div>
          </div>
          <p class="gem-effect-desc">${def.effectSummary}</p>
          <div class="gem-card-actions">
            <button class="inventory-button inventory-button-forge" type="button" data-action="upgradeGem" data-gem-uid="${gem.uid}" ${upgCost === null || profile.gold < upgCost ? 'disabled' : ''}>
              ${upgCost === null ? '已满 5 阶' : `升阶 (${upgCost} 金币)`}
            </button>
            <button class="inventory-button inventory-button-quiet" type="button" data-action="unsocketGem" data-slot="${slot}">卸下</button>
          </div>
        `
      }
      return card
    }))

    gemStashCount.textContent = `${profile.gems.stash.length} 颗库存`
    if (profile.gems.stash.length === 0) {
      gemStashRoot.innerHTML = `<p class="inventory-hint">宝库暂无闲置宝石。可消耗 ${GEM_CRAFT_COST} 金币锻造传奇宝石，或击杀精英、首领与完成悬赏获取！</p>`
    } else {
      gemStashRoot.replaceChildren(...profile.gems.stash.map((gem) => {
        const def = LEGENDARY_GEMS[gem.gemId]
        const card = document.createElement('div')
        card.className = 'gem-stash-card'
        card.innerHTML = `
          <div class="gem-card-main">
            <span class="gem-icon-wrap">${getGemIcon(gem.gemId, 40)}</span>
            <div>
              <strong style="color:${def.accentHex}">${def.zhName} · ${gem.rank}阶</strong>
              <span class="gem-sub">${def.summaryPerRank}</span>
            </div>
          </div>
          <div class="gem-socket-btns">
            ${EQUIPMENT_SLOTS.map((slot) => `<button class="gem-slot-btn" type="button" data-action="socketGem" data-gem-uid="${gem.uid}" data-slot="${slot}">镶嵌${SLOT_SHORT[slot]}</button>`).join('')}
          </div>
        `
        return card
      }))
    }

    // Render 7-Day Sanctum Trial Sign-In Strip
    const dailyState = profile.dailyTrial
    const claimedDays = dailyState?.claimedDays ?? 0
    const dailyReady = canClaimDailyTrial(dailyState)
    dailyTitle.textContent = `圣所七日密令 · 已领 ${claimedDays} / ${DAILY_TRIAL_DAYS.length} 日`
    dailyClaimBtn.disabled = !dailyReady
    dailyClaimBtn.textContent = claimedDays >= DAILY_TRIAL_DAYS.length
      ? '七日密令已全领'
      : dailyReady
        ? `✦ 领取第 ${claimedDays + 1} 日密令`
        : '今日已领取'
    dailyGridRoot.replaceChildren(...DAILY_TRIAL_DAYS.map((dayDef) => {
      const isClaimed = dayDef.day <= claimedDays
      const isNext = dayDef.day === claimedDays + 1 && dailyReady
      const card = document.createElement('div')
      card.className = `daily-day-card${isClaimed ? ' is-claimed' : ''}${isNext ? ' is-ready' : ''}${dayDef.legendarySlot ? ' is-mythic' : ''}`
      card.innerHTML = `
        <span class="daily-day-num">第 ${dayDef.day} 日</span>
        <strong>${dayDef.zhTitle}</strong>
        <em>${dayDef.summary}</em>
        <span class="daily-day-status">${isClaimed ? '✓ 已领' : isNext ? '可领取' : '待解锁'}</span>
      `
      return card
    }))

    // Render Season Codex Battle Pass strip
    const codexState = profile.codex
    const maxCodexPoints = MAX_CODEX_TIER * CODEX_POINTS_PER_TIER
    const codexRank = getCodexRank(codexState.points)
    codexTitle.textContent = `不朽赛季战令 · 第 ${codexRank} / ${MAX_CODEX_TIER} 阶`
    codexPoints.textContent = `${codexState.points} / ${maxCodexPoints} 积分`
    codexFill.style.transform = `scaleX(${Math.min(1, codexState.points / maxCodexPoints)})`
    codexTiersRoot.replaceChildren(...CODEX_TIERS.map((tierDef) => {
      const unlocked = codexState.points >= tierDef.requiredPoints
      const claimed = codexState.claimedTiers.includes(tierDef.tier)
      const isMythic = tierDef.grantsGem || tierDef.grantsLegendaryItem
      const card = document.createElement('div')
      card.className = `codex-tier-card${isMythic ? ' is-mythic' : ''}${claimed ? ' is-claimed' : unlocked ? ' is-ready' : ''}`
      card.innerHTML = `
        <span class="codex-tier-num">第 ${tierDef.tier} 阶</span>
        <strong class="codex-tier-name">${tierDef.title}</strong>
        <span class="codex-tier-reward">${tierDef.summary}</span>
        <button type="button" class="${unlocked && !claimed ? 'diablo-gold-btn codex-claim-btn' : 'inventory-button inventory-button-quiet codex-claim-btn'}" data-action="claimCodex" data-codex-tier="${tierDef.tier}" ${!unlocked || claimed ? 'disabled' : ''}>
          ${claimed ? '已领取' : unlocked ? '领取' : `${tierDef.requiredPoints}分`}
        </button>
      `
      return card
    }))

    // Render Bounties tab
    bountyCycleLabel.textContent = `悬赏公告板 · 第 ${profile.bounties.cycle} 轮`
    bountyListRoot.replaceChildren(...profile.bounties.entries.map((entry) => {
      const done = entry.progress >= entry.target
      const frac = Math.min(1, entry.progress / Math.max(1, entry.target))
      const row = document.createElement('article')
      row.className = `bounty-card${entry.claimed ? ' is-claimed' : done ? ' is-ready' : ''}`
      row.innerHTML = `
        <div class="bounty-info">
          <div class="bounty-head">
            <strong>${entry.zhTitle}</strong>
          </div>
          <div class="bounty-progress-row">
            <div class="bounty-track"><span style="transform:scaleX(${frac})"></span></div>
            <em>${entry.progress} / ${entry.target}</em>
          </div>
          <div class="bounty-rewards">
            <span>+${entry.rewardXp} 经验</span>
            <span>+${entry.rewardGold} 金币</span>
            ${entry.grantsGem ? '<span class="bounty-gem-tag">+1 传奇宝石</span>' : ''}
          </div>
        </div>
        <button class="${done && !entry.claimed ? 'diablo-gold-btn' : 'inventory-button inventory-button-quiet'}" type="button" data-action="claimBounty" data-bounty-id="${entry.id}" ${!done || entry.claimed ? 'disabled' : ''}>
          ${entry.claimed ? '已领取' : done ? '领取嘉奖' : '进行中'}
        </button>
      `
      return row
    }))

    // Render Prestige Achievements & Equipable Hero Titles
    const achState = profile.achievements
    const unlockedIds = achState?.unlocked ?? []
    const claimedIds = achState?.claimed ?? []
    const equippedTitleId = achState?.activeTitle ?? null
    achHeading.textContent = `圣所荣誉成就与称号 · ${unlockedIds.length} / ${ACHIEVEMENT_IDS.length}`
    achListRoot.replaceChildren(...ACHIEVEMENT_IDS.map((achId) => {
      const def = ACHIEVEMENTS[achId]
      const unlocked = unlockedIds.includes(achId)
      const claimed = claimedIds.includes(achId)
      const equipped = equippedTitleId === achId
      const card = document.createElement('article')
      card.className = `ach-card${unlocked ? ' is-unlocked' : ''}${unlocked && !claimed ? ' is-ready' : ''}`
      card.innerHTML = `
        <div class="ach-head">
          <strong>${unlocked ? '✦ ' : ''}${def.zhName}</strong>
          <span class="ach-title-tag">称号「${def.titleReward}」</span>
        </div>
        <p class="ach-desc">${def.desc}</p>
        <div class="ach-foot">
          <span class="ach-rewards">+${def.rewardGold} 金币 · +${def.rewardKeys} 秘钥</span>
          <div class="ach-actions">
            ${unlocked && !claimed
              ? `<button class="diablo-gold-btn ach-btn" type="button" data-action="claimAchievement" data-ach-id="${achId}">领奖</button>`
              : claimed
                ? '<span class="ach-done">已领</span>'
                : '<span class="ach-locked">未达成</span>'}
            ${unlocked
              ? `<button class="inventory-button ${equipped ? 'is-equipped-title' : 'inventory-button-quiet'} ach-btn" type="button" data-action="equipTitle" data-ach-id="${achId}" ${equipped ? 'disabled' : ''}>${equipped ? '佩戴中' : '佩戴称号'}</button>`
              : ''}
          </div>
        </div>
      `
      return card
    }))

    // Render Sanctum Bestiary & Boss Mechanics Guide
    const bestiaryState = profile.bestiary
    const masteredCount = BESTIARY_IDS.filter((id) => (bestiaryState?.kills[id] ?? 0) >= BESTIARY_ENTRIES[id].masteryTarget).length
    bestiaryHeading.textContent = `圣所怪物图鉴与破招指南 · 已精通 ${masteredCount} / ${BESTIARY_IDS.length}`
    bestiaryListRoot.replaceChildren(...BESTIARY_IDS.map((bId) => {
      const def = BESTIARY_ENTRIES[bId]
      const kills = bestiaryState?.kills[bId] ?? 0
      const mastered = kills >= def.masteryTarget
      const claimed = bestiaryState?.claimed.includes(bId) ?? false
      const card = document.createElement('article')
      card.className = `bestiary-card${mastered ? ' is-mastered' : ''}${mastered && !claimed ? ' is-ready' : ''}`
      card.innerHTML = `
        <div class="bestiary-head">
          <strong>${def.zhName}</strong>
          <span class="bestiary-tag">${def.tierTag}</span>
        </div>
        <p class="bestiary-tip">${def.tacticTip}</p>
        <div class="bestiary-foot">
          <span class="bestiary-count">击杀 ${kills} / ${def.masteryTarget} · +${def.rewardGold}G${def.rewardKeys > 0 ? ` · +${def.rewardKeys}秘钥` : ''}</span>
          ${mastered && !claimed
            ? `<button class="diablo-gold-btn ach-btn" type="button" data-action="claimBestiary" data-bestiary-id="${bId}">领奖</button>`
            : claimed
              ? '<span class="ach-done">已领</span>'
              : '<span class="ach-locked">探索中</span>'}
        </div>
      `
      return card
    }))

    // Render Skills Loadout Showcase tab with live scaled damage & CDR-adjusted cooldowns
    const cdrScale = Math.max(0.5, 1 - stats.cooldownReduction / 100)
    const scaleDmg = (base: number) => Math.round((base + stats.attackPower) * stats.damageMultiplier)
    const ultDef = ULTIMATE_DEFINITIONS[profile.classId]
    const basicTuning = getAttackTuning(1, profile.classId)
    skillsHeading.textContent = `${classNameZh} · 技能与流派符文`
    skillsMeta.textContent = `攻击 +${stats.attackPower} · 增伤 +${stats.damagePercent}% · 冷却缩减 ${stats.cooldownReduction}% · 暴击 ${stats.critChance}%`
    const classRunes = getSkillRunesForClass(profile.classId)
    skillRunesRoot.replaceChildren(...classRunes.map((rune) => {
      const active = profile.skillRune === rune.id
      const card = document.createElement('button')
      card.type = 'button'
      card.className = `skill-rune-card${active ? ' is-active' : ''}`
      card.dataset.action = 'selectSkillRune'
      card.dataset.runeId = rune.id
      card.style.setProperty('--rune-accent', rune.accentHex)
      card.innerHTML = `
        <div class="skill-rune-head">
          <strong>${active ? '✦ ' : ''}${rune.zhName}</strong>
          <span>${active ? '已装备流派' : rune.tagline}</span>
        </div>
        <p>${rune.summary}</p>
      `
      return card
    }))
    const skillCards: string[] = [
      `
      <article class="skill-card is-core">
        <div class="skill-card-head">
          <span class="skill-icon-box">${getSkillIcon('basic', 34)}</span>
          <div><strong>${classDef.basicAttackName}</strong><span>普攻连招 · 左键 / 普攻键</span></div>
          <em class="skill-dmg-pill">${scaleDmg(basicTuning.damage)} 伤害</em>
        </div>
        <p>${classDef.basicAttackSummary}</p>
      </article>`,
      ...SKILL_SLOTS.map((slot, idx) => {
        const spec = classDef.skills[slot]
        const effCd = (spec.cooldown * cdrScale).toFixed(1)
        const dmgText = spec.damage > 0 ? `${scaleDmg(spec.damage)} 伤害` : '增益 / 护盾'
        const costText = spec.cost > 0 ? `消耗 ${spec.cost} ${classDef.resource.label}` : '无消耗'
        return `
        <article class="skill-card">
          <div class="skill-card-head">
            <span class="skill-icon-box">${getSkillIcon(spec.id, 34)}</span>
            <div><strong>${spec.name}</strong><span>技能 [${idx + 1}] · ${costText} · 冷却 ${effCd}秒</span></div>
            <em class="skill-dmg-pill">${dmgText}</em>
          </div>
          <p>${spec.description}</p>
        </article>`
      }),
      `
      <article class="skill-card is-ultimate">
        <div class="skill-card-head">
          <span class="skill-icon-box">${getSkillIcon('ultimate', 34)}</span>
          <div><strong>${ultDef.zhName} · ${ultDef.name}</strong><span>终极绝技 [R] · 100% 充能 · 10秒法相觉醒</span></div>
          <em class="skill-dmg-pill">${scaleDmg(ultDef.blastDamage)} 爆发</em>
        </div>
        <p>释放 ${ultDef.blastRadius} 米觉醒震荡波，获得 +40% 伤害、+25% 移速、35% 最大生命真元护盾并瞬息回复 20% 生命。</p>
      </article>`,
    ]
    skillsGrid.innerHTML = skillCards.join('')

    const activeParagon = getParagonTree(profile.activeParagonTree)
    paragonHeading.textContent = `巅峰专精树 · 当前激活「${activeParagon.zhName}」`
    paragonBar.replaceChildren(...PARAGON_TREE_IDS.map((treeId) => {
      const def = PARAGON_TREES[treeId]
      const isActive = activeParagon.id === treeId
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `paragon-tree-card${isActive ? ' is-active' : ''}`
      btn.dataset.action = 'selectParagonTree'
      btn.dataset.paragonId = treeId
      btn.style.setProperty('--paragon-accent', def.accentHex)
      btn.innerHTML = `
        <div class="paragon-tree-head">
          <strong>${isActive ? '✦ ' : ''}${def.zhName}</strong>
          <span>${isActive ? '激活中' : def.enName}</span>
        </div>
        <p>${def.summary}</p>
      `
      return btn
    }))

    talentPointsLabel.textContent = `可用天赋点：${availablePoints}（已投入 ${spentPoints} 点）`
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
          </div>
          <em class="talent-rank">${rank} / ${def.maxRank}</em>
        </div>
        <p class="talent-desc">每级 ${def.summaryPerRank}</p>
        <div class="talent-pips">${Array.from({ length: def.maxRank }, (_, i) => `<span class="${i < rank ? 'is-filled' : ''}"></span>`).join('')}</div>
        <button class="${maxed ? 'inventory-button inventory-button-quiet' : 'diablo-gold-btn talent-learn-btn'}" type="button" data-action="allocateTalent" data-talent-id="${def.id}" ${maxed || availablePoints <= 0 ? 'disabled' : ''}>
          ${maxed ? '已满级' : '升级 (+1)'}
        </button>
      `
      return card
    }))

    const estDps = computeEstimatedDps(profile.classId, stats)
    const ehp = computeEffectiveHealth(stats)
    statsRoot.replaceChildren(
      statRow('预估秒伤', `${estDps.toLocaleString()} DPS`),
      statRow('有效生命', `${ehp.toLocaleString()} EHP`),
      statRow('最大生命', String(stats.maxHealth)),
      statRow('攻击力', `+${stats.attackPower}`),
      statRow('伤害加成', `+${stats.damagePercent}%`),
      statRow('暴击率', `${stats.critChance}%`),
      statRow('击杀回血', `+${stats.lifeOnKill}`),
      statRow('冷却缩减', `${stats.cooldownReduction}%`),
      statRow('移动速度', `+${stats.moveSpeedPercent}%`),
    )

    const setSummary = computeEquipmentSetBonuses(inventory.equipment)
    setBonusesRoot.replaceChildren(...setSummary.tiers.map((tier) => {
      const el = document.createElement('div')
      el.className = `set-bonus-item${tier.active ? ' is-active' : ''}`
      el.innerHTML = `
        <div class="set-bonus-head"><strong>${tier.active ? '✦ ' : ''}${tier.zhName}</strong><span>${tier.active ? '已激活' : tier.requirementLabel}</span></div>
        <p>${tier.summary}</p>
      `
      return el
    }))

    capacity.textContent = `${inventory.items.length} / ${INVENTORY_CAPACITY}`
    const upgradeableSlots = EQUIPMENT_SLOTS.filter((slot) => {
      const cur = inventory.equipment[slot]
      const curScore = cur ? scoreItemPower(cur) : -1
      return inventory.items.some((it) => it.slot === slot && scoreItemPower(it) > curScore)
    }).length
    autoEquipBtn.hidden = upgradeableSlots === 0
    autoEquipBtn.textContent = `✦ 一键最强 (${upgradeableSlots})`
    const relKeys = profile.reliquary?.keys ?? 0
    bagReliquaryBtn.textContent = relKeys > 0 ? `✦ 秘匣 (${relKeys}钥)` : '✦ 暗蚀秘匣'
    bagReliquaryBtn.classList.toggle('has-keys', relKeys > 0)
    const lowCount = inventory.items.filter((it) => !it.locked && (it.rarity === 'common' || it.rarity === 'magic')).length
    batchSalvageBtn.hidden = lowCount === 0
    batchSalvageBtn.textContent = `一键分解低阶 (${lowCount})`
    const unlockedRareCount = inventory.items.filter((it) => !it.locked && it.rarity === 'rare').length
    transmuteBtn.hidden = unlockedRareCount < TRANSMUTE_RARE_COUNT
    transmuteBtn.textContent = `✦ 熔炼传奇 (${unlockedRareCount}/${TRANSMUTE_RARE_COUNT}稀有)`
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
        cell.classList.toggle('is-locked', Boolean(item.locked))
        cell.classList.add('has-art')
        const artWrap = document.createElement('span')
        artWrap.className = 'inventory-cell-art'
        artWrap.innerHTML = getEquipmentIcon(item, 56)
        const slot = document.createElement('span')
        slot.className = 'inventory-cell-slot'
        slot.textContent = SLOT_SHORT[item.slot]
        const level = document.createElement('em')
        const upg = getItemUpgradeLevel(item)
        level.textContent = upg > 0 ? `+${upg} · ${item.itemLevel}` : `Lv.${item.itemLevel}`
        cell.append(artWrap, slot, level)
        if (item.locked) {
          const lockMark = document.createElement('span')
          lockMark.className = 'item-lock-badge'
          lockMark.textContent = '🔒'
          lockMark.setAttribute('aria-hidden', 'true')
          cell.append(lockMark)
        }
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
      hint.textContent = '点击左侧装备或行囊物品查看属性、对比提升、铁匠强化、重铸词条或分解换取金币。'
      detail.replaceChildren(hint)
      return
    }
    const inventory = profile.inventory
    const isEquipped = inventory.equipment[item.slot]?.id === item.id
    const nodes: HTMLElement[] = []

    const detailHead = document.createElement('div')
    detailHead.className = 'inventory-detail-head'
    const iconBox = document.createElement('span')
    iconBox.className = 'inventory-detail-art'
    iconBox.dataset.rarity = item.rarity
    iconBox.innerHTML = getEquipmentIcon(item, 56)
    const headText = document.createElement('div')

    const name = document.createElement('strong')
    name.className = 'inventory-item-name'
    name.dataset.rarity = item.rarity
    name.textContent = getItemDisplayName(item)

    const meta = document.createElement('span')
    meta.className = 'inventory-item-meta'
    const upg = getItemUpgradeLevel(item)
    const visualSpec = getGearVisualSpec(resolveItemVisualId(item))
    meta.textContent = `${RARITY_ZH[item.rarity] ?? item.rarity}${SLOT_SHORT[item.slot]} · 装等 ${item.itemLevel}${upg > 0 ? ` · 强化 +${upg}` : ''}${isEquipped ? ' · 已穿戴' : ''} · ${visualSpec.zhStyleLabel}`
    headText.append(name, meta)
    detailHead.append(iconBox, headText)
    nodes.push(detailHead)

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
      summary.textContent = `淬炼强化 +${upg * 15}%（总计：${STAT_KEYS.filter((k) => totals[k] > 0).map((k) => formatStat(k, totals[k])).join(' / ')}）`
      lines.append(summary)
    }
    nodes.push(lines)

    const legPower = getLegendaryPowerForItem(item)
    if (legPower) {
      const powerBox = document.createElement('div')
      powerBox.className = 'legendary-power-box'
      powerBox.innerHTML = `
        <strong>✦ 传奇异能 · ${legPower.zhName}</strong>
        <p>${legPower.summary}</p>
      `
      nodes.push(powerBox)
    }

    if (!isEquipped) {
      const equipped = inventory.equipment[item.slot]
      const delta = compareWithEquipped(item, equipped)
      const crDiff = scoreItemPower(item) - (equipped ? scoreItemPower(equipped) : 0)
      const compare = document.createElement('div')
      compare.className = 'inventory-compare'
      const heading = document.createElement('span')
      heading.className = 'compare-cr-head'
      const crSpan = crDiff === 0
        ? '<em class="cr-same">战力持平</em>'
        : crDiff > 0
          ? `<em class="is-gain">▲ +${crDiff} 战力 CR</em>`
          : `<em class="is-loss">▼ ${crDiff} 战力 CR</em>`
      heading.innerHTML = `${equipped ? `对比已穿戴 · ${equipped.name}` : '对比空槽位'} · ${crSpan}`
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
        same.textContent = '基础属性无变化'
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
      primary.textContent = '卸下装备'
      primary.disabled = inventory.items.length >= INVENTORY_CAPACITY
      if (primary.disabled) primary.title = '行囊已满'
    } else {
      primary.dataset.action = 'equip'
      primary.dataset.itemId = item.id
      primary.textContent = '穿戴装备'
    }
    actions.append(primary)

    const upgradeCost = getUpgradeCost(item)
    const upgradeBtn = document.createElement('button')
    upgradeBtn.type = 'button'
    upgradeBtn.className = 'diablo-gold-btn'
    upgradeBtn.dataset.action = 'upgrade'
    upgradeBtn.dataset.itemId = item.id
    if (upgradeCost === null) {
      upgradeBtn.textContent = '已满阶 +5'
      upgradeBtn.disabled = true
    } else {
      upgradeBtn.textContent = `铁匠强化 +${upg + 1} (${upgradeCost} 金币)`
      upgradeBtn.disabled = profile.gold < upgradeCost
    }
    actions.append(upgradeBtn)

    if (item.rarity === 'rare' || item.rarity === 'legendary') {
      const reforgeBtn = document.createElement('button')
      reforgeBtn.type = 'button'
      reforgeBtn.className = 'inventory-button inventory-button-reforge'
      reforgeBtn.dataset.action = 'reforge'
      reforgeBtn.dataset.itemId = item.id
      reforgeBtn.textContent = `重铸词条 (${REFORGE_GOLD_COST} 金币)`
      reforgeBtn.disabled = profile.gold < REFORGE_GOLD_COST
      actions.append(reforgeBtn)
    }

    const lockBtn = document.createElement('button')
    lockBtn.type = 'button'
    lockBtn.className = `inventory-button inventory-button-lock${item.locked ? ' is-locked' : ''}`
    lockBtn.dataset.action = 'toggleLock'
    lockBtn.dataset.itemId = item.id
    lockBtn.textContent = item.locked ? '🔓 已锁定' : '🔒 锁定保护'
    actions.append(lockBtn)

    if (!isEquipped) {
      if (legPower) {
        const extractedList = profile.essenceLibrary?.extracted?.[item.slot] ?? []
        const alreadyKnown = extractedList.includes(legPower.id)
        const extractBtn = document.createElement('button')
        extractBtn.type = 'button'
        extractBtn.className = 'inventory-button inventory-button-essence'
        extractBtn.dataset.action = 'extractEssence'
        extractBtn.dataset.itemId = item.id
        extractBtn.disabled = Boolean(item.locked) || alreadyKnown
        extractBtn.textContent = alreadyKnown
          ? `✦ 精华已收录 (${legPower.zhName})`
          : item.locked
            ? '解锁后可萃取精华'
            : `✦ 萃取精华 (${legPower.zhName})`
        actions.append(extractBtn)
      }
      const salvageValue = getSalvageGoldValue(item)
      const salvage = document.createElement('button')
      salvage.type = 'button'
      salvage.className = 'inventory-button inventory-button-quiet'
      salvage.dataset.action = 'salvage'
      salvage.dataset.itemId = item.id
      if (item.locked) {
        salvage.disabled = true
        salvage.textContent = '已锁定保护'
        salvage.title = '解除锁定后方可分解'
      } else {
        salvage.textContent = pendingDiscardId === item.id ? `确认分解 (+${salvageValue} 金币)` : `分解 +${salvageValue} 金币`
      }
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
      heroShowcase.destroy()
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
