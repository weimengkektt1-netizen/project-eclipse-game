import type { GameActionInput, PlayerMovementInput } from './simulation/types'

const CONTROL_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyF',
  'KeyQ',
  'KeyR',
  'ShiftLeft',
  'ShiftRight',
  'Space',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Escape',
])

const MODIFIER_CODES = new Set(['MetaLeft', 'MetaRight', 'AltLeft', 'AltRight', 'ControlLeft', 'ControlRight'])

const OPPOSITES: Partial<Record<string, string>> = {
  KeyW: 'KeyS',
  KeyS: 'KeyW',
  KeyA: 'KeyD',
  KeyD: 'KeyA',
}

export class KeyboardInput {
  private readonly held = new Set<string>()
  private readonly canvas: HTMLCanvasElement
  private readonly movement: PlayerMovementInput = { x: 0, forward: 0, sprint: false }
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
  private pendingFlaskPress = false
  private pendingUltimatePress = false

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    window.addEventListener('keydown', this.handleKeyDown)
    window.addEventListener('keyup', this.handleKeyUp)
    window.addEventListener('blur', this.clear)
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
    canvas.addEventListener('pointerdown', this.focusCanvas)
    canvas.addEventListener('pointerdown', this.handleCanvasPointerDown)
  }

  getMovement(): Readonly<PlayerMovementInput> {
    this.movement.x = Number(this.held.has('KeyD')) - Number(this.held.has('KeyA'))
    this.movement.forward = Number(this.held.has('KeyW')) - Number(this.held.has('KeyS'))
    this.movement.sprint = this.held.has('ShiftLeft') || this.held.has('ShiftRight')
    return this.movement
  }

  isGuardHeld(): boolean {
    return this.held.has('KeyF')
  }

  getActionInput(): Readonly<GameActionInput> {
    this.actionInput.dodge = this.held.has('Space')
    this.actionInput.skill1 = this.held.has('Digit1')
    this.actionInput.skill2 = this.held.has('Digit2')
    this.actionInput.skill3 = this.held.has('Digit3')
    this.actionInput.skill4 = this.held.has('Digit4')
    return this.actionInput
  }

  getPendingActionPresses(): Readonly<GameActionInput> {
    return this.pendingActionPresses
  }

  consumePendingFlaskPress(): boolean {
    const pressed = this.pendingFlaskPress
    this.pendingFlaskPress = false
    return pressed
  }

  consumePendingUltimatePress(): boolean {
    const pressed = this.pendingUltimatePress
    this.pendingUltimatePress = false
    return pressed
  }

  clearPendingActionPresses(): void {
    this.pendingActionPresses.attack = false
    this.pendingActionPresses.dodge = false
    this.pendingActionPresses.skill1 = false
    this.pendingActionPresses.skill2 = false
    this.pendingActionPresses.skill3 = false
    this.pendingActionPresses.skill4 = false
    this.pendingFlaskPress = false
    this.pendingUltimatePress = false
  }

  getHeldCodes(): string[] {
    return [...this.held]
  }

  setDebugKey(code: string, isDown: boolean): void {
    if (!CONTROL_CODES.has(code)) return
    this.setKey(code, isDown)
  }

  clear = (): void => {
    this.held.clear()
    this.clearPendingActionPresses()
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown)
    window.removeEventListener('keyup', this.handleKeyUp)
    window.removeEventListener('blur', this.clear)
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    this.canvas.removeEventListener('pointerdown', this.focusCanvas)
    this.canvas.removeEventListener('pointerdown', this.handleCanvasPointerDown)
    this.clear()
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.isComposing || event.keyCode === 229) return

    if (MODIFIER_CODES.has(event.code)) {
      this.clear()
      return
    }

    if (event.metaKey || event.altKey || event.ctrlKey) {
      this.clear()
      return
    }

    if (!CONTROL_CODES.has(event.code)) return
    event.preventDefault()
    if (!event.repeat) this.setKey(event.code, true)
  }

  private handleKeyUp = (event: KeyboardEvent): void => {
    if (MODIFIER_CODES.has(event.code)) {
      this.clear()
      return
    }

    if (!CONTROL_CODES.has(event.code)) return
    event.preventDefault()
    this.setKey(event.code, false)
  }

  private handleVisibilityChange = (): void => {
    if (document.visibilityState !== 'visible') this.clear()
  }

  private focusCanvas = (): void => {
    this.canvas.focus({ preventScroll: true })
  }

  private handleCanvasPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button === 0) {
      this.pendingActionPresses.attack = true
    }
  }

  private setKey(code: string, isDown: boolean): void {
    if (isDown) {
      if (!this.held.has(code)) {
        if (code === 'Space') this.pendingActionPresses.dodge = true
        else if (code === 'KeyQ') this.pendingFlaskPress = true
        else if (code === 'KeyR') this.pendingUltimatePress = true
        else if (code === 'Digit1') this.pendingActionPresses.skill1 = true
        else if (code === 'Digit2') this.pendingActionPresses.skill2 = true
        else if (code === 'Digit3') this.pendingActionPresses.skill3 = true
        else if (code === 'Digit4') this.pendingActionPresses.skill4 = true
      }
      const opposite = OPPOSITES[code]
      if (opposite) this.held.delete(opposite)
      this.held.add(code)
    } else {
      this.held.delete(code)
    }
  }
}
