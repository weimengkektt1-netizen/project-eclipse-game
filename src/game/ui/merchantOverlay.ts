import { MERCHANT_OFFERS, canPurchaseOffer } from '../progression/merchant'
import type { MerchantOfferId, MerchantState } from '../progression/merchant'

export interface MerchantOverlayCallbacks {
  onPurchase(offerId: MerchantOfferId): void
  onClose(): void
}

export interface MerchantOverlay {
  readonly isOpen: boolean
  open(state: Readonly<MerchantState>, gold: number): void
  render(state: Readonly<MerchantState>, gold: number): void
  close(): void
  dispose(): void
}

/**
 * Pre-Boss Sanctum Merchant & Rest Camp modal ("秘境行商 · 战前营地"),
 * inspired by Gate of Mists' Market & Rest chambers.
 */
export function createMerchantOverlay(
  container: HTMLElement,
  callbacks: MerchantOverlayCallbacks,
): MerchantOverlay {
  const overlay = document.createElement('div')
  overlay.className = 'blessing-overlay merchant-overlay'
  overlay.hidden = true
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-label', '秘境行商战前补给')

  let open = false

  const render = (state: Readonly<MerchantState>, gold: number): void => {
    overlay.innerHTML = `
      <section class="blessing-panel merchant-panel diablo-ornate">
        <header class="blessing-header">
          <span class="blessing-kicker">守望者圣殿门前 · 秘境休整营地</span>
          <h2>秘境行商 · 战前补给</h2>
          <div class="merchant-gold-pill">当前金币：<strong>${gold.toLocaleString()} 金币</strong></div>
        </header>
        <div class="merchant-grid">
          ${MERCHANT_OFFERS.map((offer) => {
            const check = canPurchaseOffer(state, offer.id, gold)
            const soldOut = !check.ok && check.reason === 'soldOut'
            const cantAfford = !check.ok && check.reason === 'insufficientGold'
            const rarityClass = offer.id === 'mysteryRelic'
              ? 'is-legendary'
              : offer.id === 'arcaneScroll' || offer.id === 'crimsonElixir'
                ? 'is-epic'
                : 'is-rare'
            const ctaLabel = soldOut
              ? '已购罄'
              : offer.cost === 0
                ? '免费休整'
                : cantAfford
                  ? `金币不足 (${offer.cost}G)`
                  : `购买 · ${offer.cost} 金币`
            return `
              <button
                type="button"
                class="blessing-card merchant-card ${rarityClass} ${soldOut ? 'is-sold-out' : ''}"
                data-merchant-offer="${offer.id}"
                ${soldOut || cantAfford ? 'disabled' : ''}
              >
                <div class="blessing-card-top">
                  <span class="blessing-rarity">${offer.tag}</span>
                  <strong class="merchant-price">${offer.cost === 0 ? '免费' : `${offer.cost}G`}</strong>
                </div>
                <strong class="blessing-name">${offer.zhName}</strong>
                <p class="blessing-summary">${offer.summary}</p>
                <p class="blessing-detail">${offer.detail}</p>
                <span class="blessing-pick-cta">${ctaLabel}</span>
              </button>
            `
          }).join('')}
        </div>
        <footer class="blessing-footer">
          <button type="button" class="inventory-button inventory-button-quiet blessing-reroll-btn" data-merchant-close>
            离开营地 · 迎战首领 [ESC]
          </button>
        </footer>
      </section>
    `
  }

  const close = (): void => {
    if (!open) return
    open = false
    overlay.hidden = true
    callbacks.onClose()
  }

  const handleClick = (e: MouseEvent): void => {
    const target = e.target instanceof Element
      ? e.target.closest<HTMLElement>('[data-merchant-offer],[data-merchant-close]')
      : null
    if (!target) return
    if (target.hasAttribute('data-merchant-close')) {
      close()
      return
    }
    const offerId = target.dataset.merchantOffer as MerchantOfferId | undefined
    if (offerId) {
      callbacks.onPurchase(offerId)
    }
  }

  overlay.addEventListener('click', handleClick)
  container.append(overlay)

  return {
    get isOpen() {
      return open
    },
    open(state, gold) {
      open = true
      overlay.hidden = false
      render(state, gold)
      overlay.querySelector<HTMLButtonElement>('[data-merchant-offer]:not([disabled]), [data-merchant-close]')?.focus({ preventScroll: true })
    },
    render,
    close,
    dispose() {
      overlay.removeEventListener('click', handleClick)
      overlay.remove()
    },
  }
}
