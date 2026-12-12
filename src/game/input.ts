import type { GameActionInput, PlayerMovementInput } from './simulation/types'

const CONTROL_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
  'Space',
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

  getActionInput(): Readonly<GameActionInput> {
    this.actionInput.dodge = this.held.has('Space')
    return this.actionInput
  }

  getPendingActionPresses(): Readonly<GameActionInput> {
    return this.pendingActionPresses
  }

  clearPendingActionPresses(): void {
    this.pendingActionPresses.attack = false
    this.pendingActionPresses.dodge = false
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
      if (!this.held.has(code) && code === 'Space') {
        this.pendingActionPresses.dodge = true
      }
      const opposite = OPPOSITES[code]
      if (opposite) this.held.delete(opposite)
      this.held.add(code)
    } else {
      this.held.delete(code)
    }
  }
}
