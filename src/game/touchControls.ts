import type {
  GameActionInput,
  GameActionSlot,
  SkillActionSlot,
  TouchMovementInput,
} from './simulation/types'

export type TouchMovement = TouchMovementInput
export type { GameActionInput, GameActionSlot, SkillActionSlot } from './simulation/types'

const ACTION_SLOTS: readonly GameActionSlot[] = [
  'attack',
  'dodge',
  'skill1',
  'skill2',
  'skill3',
  'skill4',
]

function isActionSlot(value: string | undefined): value is GameActionSlot {
  return ACTION_SLOTS.some((slot) => slot === value)
}

export class TouchControls {
  private readonly root: HTMLDivElement
  private readonly joystick: HTMLDivElement
  private readonly joystickBase: HTMLDivElement
  private readonly joystickKnob: HTMLDivElement
  private readonly actionButtons = new Map<GameActionSlot, HTMLButtonElement>()
  private readonly ultimateButton: HTMLButtonElement
  private readonly ultimateLabel: HTMLElement
  private readonly ultimateMeta: HTMLElement
  private readonly guardButton: HTMLButtonElement
  private pendingUltimatePress = false
  private readonly guardPointers = new Set<number>()
  private guardHeld = false
  private readonly pointersByAction = new Map<GameActionSlot, Set<number>>()
  private readonly actionByPointer = new Map<number, GameActionSlot>()
  private readonly movement: TouchMovement = { x: 0, forward: 0 }
  private readonly lastMovement: TouchMovement = { x: 0, forward: 0 }
  private readonly actionInput: GameActionInput = {
    attack: false,
    dodge: false,
    skill1: false,
    skill2: false,
    skill3: false,
    skill4: false,
  }
  private readonly pendingActionPresses: GameActionInput = {
    attack: false,
    dodge: false,
    skill1: false,
    skill2: false,
    skill3: false,
    skill4: false,
  }
  private joystickPointerId: number | null = null
  private joystickCenterX = 0
  private joystickCenterY = 0
  private joystickTravel = 1

  constructor(container: HTMLElement) {
    this.root = document.createElement('div')
    this.root.className = 'touch-controls'
    this.root.innerHTML = `
      <div class="touch-joystick" data-control="joystick" role="group" aria-label="Movement joystick">
        <div class="touch-joystick-base"></div>
        <div class="touch-joystick-knob"></div>
        <span class="touch-joystick-label">MOVE</span>
      </div>
      <div class="touch-actions" role="group" aria-label="Combat action inputs">
        <span class="touch-actions-note" data-touch-class-note>4 SKILLS ACTIVE</span>
        <button class="touch-action-button touch-ultimate" type="button" data-touch-ultimate aria-label="Ultimate Skill" data-ready="false" data-active="false">
          <span class="touch-icon-wrap" data-touch-icon="ultimate"></span>
          <span class="touch-action-label" data-ultimate-label>ULT</span>
          <em class="touch-ultimate-pct" data-ultimate-pct>0%</em>
        </button>
        <button class="touch-action-button touch-guard" type="button" data-touch-guard aria-label="格挡与完美弹反" data-active="false">
          <span class="touch-icon-wrap" data-touch-icon="guard"></span>
          <span class="touch-action-label" data-guard-label>弹反</span>
        </button>
        <button class="touch-action-button touch-skill touch-skill-1" type="button" data-action="skill1" aria-label="Skill 1" aria-pressed="false">
          <span class="touch-icon-wrap" data-touch-icon="skill1"></span>
          <span class="touch-action-label" data-skill-label="skill1">S1</span><span class="touch-cooldown-overlay" aria-hidden="true"></span>
        </button>
        <button class="touch-action-button touch-skill touch-skill-2" type="button" data-action="skill2" aria-label="Skill 2" aria-pressed="false">
          <span class="touch-icon-wrap" data-touch-icon="skill2"></span>
          <span class="touch-action-label" data-skill-label="skill2">S2</span><span class="touch-cooldown-overlay" aria-hidden="true"></span>
        </button>
        <button class="touch-action-button touch-skill touch-skill-3" type="button" data-action="skill3" aria-label="Skill 3" aria-pressed="false">
          <span class="touch-icon-wrap" data-touch-icon="skill3"></span>
          <span class="touch-action-label" data-skill-label="skill3">S3</span><span class="touch-cooldown-overlay" aria-hidden="true"></span>
        </button>
        <button class="touch-action-button touch-skill touch-skill-4" type="button" data-action="skill4" aria-label="Skill 4" aria-pressed="false">
          <span class="touch-icon-wrap" data-touch-icon="skill4"></span>
          <span class="touch-action-label" data-skill-label="skill4">S4</span><span class="touch-cooldown-overlay" aria-hidden="true"></span>
        </button>
        <button class="touch-action-button touch-dodge" type="button" data-action="dodge" aria-label="Dodge" aria-pressed="false">
          <span class="touch-icon-wrap" data-touch-icon="dodge"></span>
          <span class="touch-action-label">DODGE</span><span class="touch-cooldown-overlay" aria-hidden="true"></span>
        </button>
        <button class="touch-action-button touch-attack" type="button" data-action="attack" aria-label="Basic attack" aria-pressed="false">
          <span class="touch-icon-wrap" data-touch-icon="attack"></span>
          <span class="touch-action-label">ATK</span>
        </button>
      </div>
    `

    const joystick = this.root.querySelector<HTMLDivElement>('[data-control="joystick"]')
    const joystickBase = this.root.querySelector<HTMLDivElement>('.touch-joystick-base')
    const joystickKnob = this.root.querySelector<HTMLDivElement>('.touch-joystick-knob')
    const ultimateButton = this.root.querySelector<HTMLButtonElement>('[data-touch-ultimate]')
    const ultimateLabel = this.root.querySelector<HTMLElement>('[data-ultimate-label]')
    const ultimateMeta = this.root.querySelector<HTMLElement>('[data-ultimate-pct]')
    const guardButton = this.root.querySelector<HTMLButtonElement>('[data-touch-guard]')
    if (!joystick || !joystickBase || !joystickKnob || !ultimateButton || !ultimateLabel || !ultimateMeta || !guardButton) {
      throw new Error('The touch movement control is missing a required element.')
    }

    this.joystick = joystick
    this.joystickBase = joystickBase
    this.joystickKnob = joystickKnob
    this.ultimateButton = ultimateButton
    this.ultimateLabel = ultimateLabel
    this.ultimateMeta = ultimateMeta
    this.guardButton = guardButton

    for (const slot of ACTION_SLOTS) {
      const button = this.root.querySelector<HTMLButtonElement>(`[data-action="${slot}"]`)
      if (!button) {
        throw new Error(`The touch action control "${slot}" is missing.`)
      }

      this.actionButtons.set(slot, button)
      this.pointersByAction.set(slot, new Set())
    }

    this.root.addEventListener('pointerdown', this.handlePointerDown)
    this.root.addEventListener('pointermove', this.handlePointerMove)
    this.root.addEventListener('pointerup', this.handlePointerEnd)
    this.root.addEventListener('pointercancel', this.handlePointerEnd)
    this.root.addEventListener('lostpointercapture', this.handlePointerEnd)
    this.root.addEventListener('contextmenu', this.preventDefault)
    window.addEventListener('blur', this.clear)
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
    container.append(this.root)
  }

  getMovement(): Readonly<TouchMovement> {
    return this.movement
  }

  getLastMovement(): Readonly<TouchMovement> {
    return this.lastMovement
  }

  getActionInput(): Readonly<GameActionInput> {
    return this.actionInput
  }

  getPendingActionPresses(): Readonly<GameActionInput> {
    return this.pendingActionPresses
  }

  clearPendingActionPresses(): void {
    for (const slot of ACTION_SLOTS) this.pendingActionPresses[slot] = false
    this.pendingUltimatePress = false
  }

  consumePendingUltimatePress(): boolean {
    const pressed = this.pendingUltimatePress
    this.pendingUltimatePress = false
    return pressed
  }

  isGuardHeld(): boolean {
    return this.guardHeld
  }

  setGuardState(active: boolean, counterReady: boolean): void {
    this.guardButton.dataset.active = String(active)
    this.guardButton.classList.toggle('is-counter-ready', counterReady)
    const lbl = this.guardButton.querySelector<HTMLElement>('[data-guard-label]')
    if (lbl) lbl.textContent = counterReady ? '反击!' : '弹反'
  }

  setUltimateState(
    label: string,
    chargeFraction: number,
    ready: boolean,
    active: boolean,
    remainingSeconds = 0,
  ): void {
    this.ultimateLabel.textContent = label
    this.ultimateMeta.textContent = active
      ? `${remainingSeconds.toFixed(0)}s`
      : ready ? 'MAX' : `${Math.round(chargeFraction * 100)}%`
    this.ultimateButton.dataset.ready = String(ready)
    this.ultimateButton.dataset.active = String(active)
    this.ultimateButton.style.setProperty('--ult-pct', `${Math.round(Math.max(0, Math.min(1, chargeFraction)) * 100)}%`)
  }

  getHeldActions(): GameActionSlot[] {
    return ACTION_SLOTS.filter((slot) => this.actionInput[slot])
  }

  setSkillCooldown(slot: SkillActionSlot, remainingFraction: number): void {
    this.setCooldown(slot, remainingFraction)
  }

  setSkillState(
    slot: SkillActionSlot,
    label: string,
    available: boolean,
    cooldownFraction: number,
  ): void {
    const button = this.actionButtons.get(slot)
    if (button) {
      const text = button.querySelector<HTMLElement>(`[data-skill-label="${slot}"]`)
      if (text) text.textContent = label
      button.dataset.available = String(available)
      button.setAttribute('aria-label', `${slot.toUpperCase()}: ${label}`)
    }
    this.setCooldown(slot, cooldownFraction)
  }

  setClassNote(note: string): void {
    const el = this.root.querySelector<HTMLElement>('[data-touch-class-note]')
    if (el) el.textContent = note
  }

  setActionIcon(key: SkillActionSlot | 'attack' | 'dodge' | 'ultimate' | 'guard', svgHtml: string): void {
    const el = this.root.querySelector<HTMLElement>(`[data-touch-icon="${key}"]`)
    if (el) el.innerHTML = svgHtml
  }

  setDodgeCooldown(remainingFraction: number): void {
    this.setCooldown('dodge', remainingFraction)
  }

  private setCooldown(slot: GameActionSlot, remainingFraction: number): void {
    if (!Number.isFinite(remainingFraction)) {
      throw new RangeError('Action cooldown progress must be a finite number.')
    }

    const button = this.actionButtons.get(slot)
    if (!button) {
      throw new Error(`The touch action control "${slot}" is missing.`)
    }

    const clampedFraction = Math.max(0, Math.min(1, remainingFraction))
    button.style.setProperty('--cooldown-angle', `${clampedFraction * 360}deg`)
    button.dataset.cooldown = clampedFraction > 0 ? 'active' : 'ready'
  }

  dispose(): void {
    this.root.removeEventListener('pointerdown', this.handlePointerDown)
    this.root.removeEventListener('pointermove', this.handlePointerMove)
    this.root.removeEventListener('pointerup', this.handlePointerEnd)
    this.root.removeEventListener('pointercancel', this.handlePointerEnd)
    this.root.removeEventListener('lostpointercapture', this.handlePointerEnd)
    this.root.removeEventListener('contextmenu', this.preventDefault)
    window.removeEventListener('blur', this.clear)
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    this.clear()
    this.root.remove()
  }

  private handlePointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return

    const target = this.findControlTarget(event.target)
    if (!target) return

    event.preventDefault()

    if (target.dataset.control === 'joystick') {
      this.startJoystick(event)
      return
    }

    if (target.hasAttribute('data-touch-ultimate')) {
      this.pendingUltimatePress = true
      this.ultimateButton.classList.add('is-pressed')
      setTimeout(() => this.ultimateButton.classList.remove('is-pressed'), 120)
      return
    }

    if (target.hasAttribute('data-touch-guard')) {
      this.guardButton.setPointerCapture(event.pointerId)
      this.guardPointers.add(event.pointerId)
      this.guardHeld = true
      this.guardButton.classList.add('is-pressed')
      return
    }

    const slot = target.dataset.action
    if (!isActionSlot(slot)) return
    this.startAction(event, slot)
  }

  private handlePointerMove = (event: PointerEvent): void => {
    if (this.joystickPointerId !== event.pointerId) return
    event.preventDefault()

    const offsetX = event.clientX - this.joystickCenterX
    const offsetY = event.clientY - this.joystickCenterY
    const distance = Math.hypot(offsetX, offsetY)
    const scale = distance > this.joystickTravel ? this.joystickTravel / distance : 1
    const knobX = offsetX * scale
    const knobY = offsetY * scale

    this.movement.x = knobX / this.joystickTravel
    this.movement.forward = -knobY / this.joystickTravel
    this.rememberMovement()
    this.joystickKnob.style.transform =
      `translate(calc(-50% + ${knobX}px), calc(-50% + ${knobY}px))`
  }

  private handlePointerEnd = (event: PointerEvent): void => {
    if (this.joystickPointerId === event.pointerId) {
      this.resetJoystick()
    }
    if (this.guardPointers.delete(event.pointerId)) {
      this.guardHeld = this.guardPointers.size > 0
      this.guardButton.classList.toggle('is-pressed', this.guardHeld)
    }
    this.releaseAction(event.pointerId, event.type !== 'pointerup')
  }

  private handleVisibilityChange = (): void => {
    if (document.visibilityState !== 'visible') this.clear()
  }

  private preventDefault = (event: Event): void => {
    event.preventDefault()
  }

  private findControlTarget(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) return null
    return target.closest<HTMLElement>('[data-control="joystick"], [data-action], [data-touch-ultimate], [data-touch-guard]')
  }

  private startJoystick(event: PointerEvent): void {
    if (this.joystickPointerId !== null) return

    this.joystickPointerId = event.pointerId
    this.joystick.setPointerCapture(event.pointerId)

    const base = this.joystickBase.getBoundingClientRect()
    const knob = this.joystickKnob.getBoundingClientRect()
    this.joystickCenterX = base.left + base.width / 2
    this.joystickCenterY = base.top + base.height / 2
    this.joystickTravel = Math.max(1, (base.width - knob.width) / 2)
    this.joystick.classList.add('is-active')

    const offsetX = event.clientX - this.joystickCenterX
    const offsetY = event.clientY - this.joystickCenterY
    const distance = Math.hypot(offsetX, offsetY)
    const scale = distance > this.joystickTravel ? this.joystickTravel / distance : 1
    const knobX = offsetX * scale
    const knobY = offsetY * scale
    this.movement.x = knobX / this.joystickTravel
    this.movement.forward = -knobY / this.joystickTravel
    this.rememberMovement()
    this.joystickKnob.style.transform =
      `translate(calc(-50% + ${knobX}px), calc(-50% + ${knobY}px))`
  }

  private startAction(event: PointerEvent, slot: GameActionSlot): void {
    if (this.actionByPointer.has(event.pointerId) || this.joystickPointerId === event.pointerId) return

    const button = this.actionButtons.get(slot)
    const pointers = this.pointersByAction.get(slot)
    if (!button || !pointers) {
      throw new Error(`The touch action control "${slot}" is not initialized.`)
    }

    button.setPointerCapture(event.pointerId)
    this.actionByPointer.set(event.pointerId, slot)
    pointers.add(event.pointerId)
    if (pointers.size === 1) this.pendingActionPresses[slot] = true
    this.actionInput[slot] = true
    button.classList.add('is-pressed')
    button.setAttribute('aria-pressed', 'true')
  }

  private releaseAction(pointerId: number, cancelled = false): void {
    const slot = this.actionByPointer.get(pointerId)
    if (!slot) return

    this.actionByPointer.delete(pointerId)
    const pointers = this.pointersByAction.get(slot)
    const button = this.actionButtons.get(slot)
    if (!pointers || !button) {
      throw new Error(`The touch action control "${slot}" is not initialized.`)
    }

    pointers.delete(pointerId)
    const isPressed = pointers.size > 0
    if (cancelled && !isPressed) this.pendingActionPresses[slot] = false
    this.actionInput[slot] = isPressed
    button.classList.toggle('is-pressed', isPressed)
    button.setAttribute('aria-pressed', String(isPressed))
  }

  private resetJoystick(forgetDirection = false): void {
    this.joystickPointerId = null
    this.movement.x = 0
    this.movement.forward = 0
    if (forgetDirection) {
      this.lastMovement.x = 0
      this.lastMovement.forward = 0
    }
    this.joystickKnob.style.transform = ''
    this.joystick.classList.remove('is-active')
  }

  private rememberMovement(): void {
    const lengthSquared = this.movement.x * this.movement.x
      + this.movement.forward * this.movement.forward
    if (lengthSquared <= 0.01) return
    this.lastMovement.x = this.movement.x
    this.lastMovement.forward = this.movement.forward
  }

  /** Releases joystick and all held actions (used on blur and when a modal UI opens). */
  clear = (): void => {
    this.resetJoystick(true)
    this.actionByPointer.clear()
    this.guardPointers.clear()
    this.guardHeld = false
    this.guardButton.classList.remove('is-pressed')
    this.clearPendingActionPresses()

    for (const slot of ACTION_SLOTS) {
      const pointers = this.pointersByAction.get(slot)
      const button = this.actionButtons.get(slot)
      if (!pointers || !button) {
        throw new Error(`The touch action control "${slot}" is not initialized.`)
      }

      pointers.clear()
      this.actionInput[slot] = false
      button.classList.remove('is-pressed')
      button.setAttribute('aria-pressed', 'false')
    }
  }
}
