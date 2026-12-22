export type RunOutcome = 'victory' | 'defeat'

export interface RunSummary {
  outcome: RunOutcome
  xpGained: number
  goldGained?: number
  itemsFound: number
  level: number
  levelsGained: number
  clears: number
  durationSeconds?: number
  bestSeconds?: number | null
  isNewBestTime?: boolean
  peakStyleRank?: string
  nextTierLabel?: string | null
  totalDamageDealt?: number
  highestHit?: number
  perfectParries?: number
  poiseBreaks?: number
  reliquaryKeys?: number
  bossRushCleared?: boolean
}

export interface RunResultOverlay {
  readonly isVisible: boolean
  show(summary: RunSummary): void
  hide(): void
  dispose(): void
}

export function createRunResultOverlay(
  container: HTMLElement,
  onRestart: () => void,
  onChangeClass?: () => void,
  onAscendNext?: () => void,
  onOpenReliquary?: () => void,
): RunResultOverlay {
  const element = document.createElement('div')
  element.className = 'run-result'
  element.hidden = true
  element.setAttribute('role', 'dialog')
  element.setAttribute('aria-modal', 'true')
  element.setAttribute('aria-labelledby', 'run-result-title')
  element.innerHTML = `
    <section class="run-result-panel diablo-ornate">
      <span class="run-result-kicker" data-kicker>暗蚀圣所 · 战果结算</span>
      <h2 id="run-result-title" data-title>英雄陨落</h2>
      <span class="run-result-pb-badge" data-pb-badge hidden>★ 刷新个人速通纪录!</span>
      <p class="run-result-flavor" data-flavor></p>
      <dl class="run-result-stats">
        <div><dt>获得经验</dt><dd data-xp>0</dd></div>
        <div><dt>战利品收益</dt><dd data-items>0</dd></div>
        <div><dt>当前等级</dt><dd data-level>1</dd></div>
        <div><dt>耗时 / 通关</dt><dd data-clears>0</dd></div>
        <div><dt>总伤害 / 最高击</dt><dd data-dmg>0</dd></div>
        <div><dt>弹反 / 破煞</dt><dd data-tech>0</dd></div>
      </dl>
      <div class="run-result-actions">
        <button class="diablo-gold-btn" type="button" data-ascend hidden>跃迁下一重天 →</button>
        <button class="diablo-gold-btn" type="button" data-open-reliquary hidden>✦ 开启暗蚀秘匣</button>
        <button class="diablo-gold-btn" type="button" data-restart>再战秘境 <kbd>R</kbd></button>
        <button class="inventory-button inventory-button-quiet run-result-class" type="button" data-change-class>切换职业</button>
      </div>
      <span class="run-result-note">已获得的经验、金币、传奇装备与宝石均已永久保存。</span>
    </section>
  `
  container.append(element)

  const query = <T extends HTMLElement>(selector: string): T => {
    const found = element.querySelector<T>(selector)
    if (!found) throw new Error(`Run result overlay is missing "${selector}".`)
    return found
  }
  const title = query('[data-title]')
  const pbBadge = query('[data-pb-badge]')
  const flavor = query('[data-flavor]')
  const xp = query('[data-xp]')
  const items = query('[data-items]')
  const level = query('[data-level]')
  const clears = query('[data-clears]')
  const dmgEl = query('[data-dmg]')
  const techEl = query('[data-tech]')
  const button = query<HTMLButtonElement>('[data-restart]')
  const ascendButton = query<HTMLButtonElement>('[data-ascend]')
  const reliquaryButton = query<HTMLButtonElement>('[data-open-reliquary]')
  const changeClassButton = query<HTMLButtonElement>('[data-change-class]')
  changeClassButton.hidden = !onChangeClass

  const handleClick = (): void => onRestart()
  const handleAscend = (): void => { onAscendNext?.() }
  const handleReliquary = (): void => { onOpenReliquary?.() }
  const handleChangeClass = (): void => { onChangeClass?.() }
  button.addEventListener('click', handleClick)
  ascendButton.addEventListener('click', handleAscend)
  reliquaryButton.addEventListener('click', handleReliquary)
  changeClassButton.addEventListener('click', handleChangeClass)

  let visible = false
  return {
    get isVisible() {
      return visible
    },
    show(summary) {
      element.dataset.outcome = summary.outcome
      pbBadge.hidden = !(summary.outcome === 'victory' && summary.isNewBestTime)
      title.textContent = summary.bossRushCleared
        ? '三王试炼凯旋 · 至尊主宰'
        : summary.outcome === 'victory'
          ? '秘境凯旋 · 首领伏诛'
          : '英雄陨落 · 重整旗鼓'
      flavor.textContent = summary.bossRushCleared
        ? '灰烬守望者、熔炉巨像与星蚀大主教皆已臣服于你的锋芒之下！'
        : summary.outcome === 'victory'
          ? '秘境首领已在你的利刃下化为尘埃，圣所的暗蚀暂时褪去。'
          : '灰烬吞噬了身影，但战意永不熄灭——强化装备与宝石，再度踏入圣所。'
      xp.textContent = `+${summary.xpGained} 经验`
      const goldPart = summary.goldGained ? `+${summary.goldGained} 金币 · ` : ''
      items.textContent = `${goldPart}${summary.itemsFound} 件装备`
      level.textContent = summary.levelsGained > 0
        ? `${summary.level} (+${summary.levelsGained})`
        : String(summary.level)
      const timePart = typeof summary.durationSeconds === 'number'
        ? `${summary.durationSeconds.toFixed(1)}s · `
        : ''
      const stylePart = summary.peakStyleRank ? ` · 评级 ${summary.peakStyleRank}` : ''
      clears.textContent = `${timePart}${summary.clears} 次${stylePart}`
      const totalDmg = summary.totalDamageDealt ?? 0
      const maxHit = summary.highestHit ?? 0
      const dps = summary.durationSeconds && summary.durationSeconds > 1
        ? Math.round(totalDmg / summary.durationSeconds)
        : totalDmg
      dmgEl.textContent = `${totalDmg.toLocaleString()} (${dps}/s · 最高 ${maxHit})`
      techEl.textContent = `弹反 ${summary.perfectParries ?? 0} 次 · 破煞 ${summary.poiseBreaks ?? 0} 次`
      const keys = summary.reliquaryKeys ?? 0
      if (keys > 0 && onOpenReliquary) {
        reliquaryButton.textContent = `✦ 开启暗蚀秘匣 (${keys} 秘钥)`
        reliquaryButton.hidden = false
      } else {
        reliquaryButton.hidden = true
      }
      if (summary.outcome === 'victory' && summary.nextTierLabel && onAscendNext) {
        ascendButton.textContent = summary.nextTierLabel
        ascendButton.hidden = false
        button.className = 'inventory-button inventory-button-quiet'
        ascendButton.focus({ preventScroll: true })
      } else {
        ascendButton.hidden = true
        button.className = 'diablo-gold-btn'
        button.focus({ preventScroll: true })
      }
      element.hidden = false
      visible = true
    },
    hide() {
      element.hidden = true
      visible = false
    },
    dispose() {
      button.removeEventListener('click', handleClick)
      ascendButton.removeEventListener('click', handleAscend)
      reliquaryButton.removeEventListener('click', handleReliquary)
      changeClassButton.removeEventListener('click', handleChangeClass)
      element.remove()
    },
  }
}
