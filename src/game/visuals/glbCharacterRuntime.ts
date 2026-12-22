import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Bone,
  Group,
  LoopOnce,
  LoopRepeat,
  Object3D,
} from 'three'
import { disposeObject3D } from './sceneResources'

export type GlbAnimState = 'idle' | 'run' | 'attack' | 'skill' | 'dodge' | 'guard' | 'death'

export type GlbClipMap = Partial<Record<GlbAnimState, AnimationClip>>

const CLIP_MATCHERS: ReadonlyArray<{ state: GlbAnimState; pattern: RegExp }> = [
  { state: 'death', pattern: /death|die|dead|fall|defeat|ko/i },
  { state: 'dodge', pattern: /dodge|roll|dash|evade|step/i },
  { state: 'guard', pattern: /guard|block|parry|defend|shield/i },
  { state: 'skill', pattern: /skill|cast|spell|magic|special|spin|whirl|ult|heavy|slam/i },
  { state: 'attack', pattern: /attack|slash|swing|combo|strike|sword|hit|punch|shoot|fire/i },
  { state: 'run', pattern: /run|sprint|walk|jog|move|locomotion/i },
  { state: 'idle', pattern: /idle|stand|breath|wait|rest|pose/i },
]

const RIGHT_HAND_BONE_PATTERNS: readonly RegExp[] = [
  /mixamorig:?righthand$/i,
  /right[_.\-\s]?hand$/i,
  /hand[_.\-\s]?r$/i,
  /r[_.\-\s]?hand$/i,
  /bip01[_.\-\s]?r[_.\-\s]?hand$/i,
  /wrist[_.\-\s]?r$/i,
  /right[_.\-\s]?wrist$/i,
]

/**
 * Maps arbitrary Tripo3D / Meshy / Mixamo / Blender animation clip names into our gameplay state machine.
 */
export function resolveGlbClipMap(clips: readonly AnimationClip[]): GlbClipMap {
  const mapped: GlbClipMap = {}
  for (const clip of clips) {
    const name = clip.name || ''
    for (const { state, pattern } of CLIP_MATCHERS) {
      if (!mapped[state] && pattern.test(name)) {
        mapped[state] = clip
        break
      }
    }
  }
  // If an exported GLB has only generic clip names (e.g. "ArmatureAction" or "Take 001"), bind it to idle
  if (!mapped.idle && clips.length > 0) {
    mapped.idle = clips[0]
  }
  return mapped
}

/**
 * Finds the right-hand bone socket inside a rigged Mixamo / Tripo3D / Meshy / Blender GLB hierarchy
 * so our glowing Xianxia sword or spirit banner can be mounted cleanly to the 3D character's hand.
 */
export function findRightHandSocketBone(root: Object3D): Bone | null {
  let matched: Bone | null = null
  root.traverse((obj) => {
    if (matched) return
    if (obj instanceof Bone || (obj as { isBone?: boolean }).isBone) {
      const name = obj.name || ''
      if (RIGHT_HAND_BONE_PATTERNS.some((re) => re.test(name))) {
        matched = obj as Bone
      }
    }
  })
  return matched
}

/**
 * Full Three.js AnimationMixer controller for rigged .glb characters with smooth cross-fading,
 * speed-scaled locomotion, one-shot combat/death actions, and right-hand weapon socket support.
 */
export class GlbCharacterController {
  readonly root: Group
  readonly mixer: AnimationMixer
  readonly clipMap: GlbClipMap
  readonly clipCount: number
  readonly handBone: Bone | null
  private readonly actions = new Map<GlbAnimState, AnimationAction>()
  private currentState: GlbAnimState | null = null
  private currentAction: AnimationAction | null = null

  constructor(sceneRoot: Group, animations: readonly AnimationClip[]) {
    this.root = sceneRoot
    this.clipCount = animations.length
    this.mixer = new AnimationMixer(sceneRoot)
    this.clipMap = resolveGlbClipMap(animations)
    this.handBone = findRightHandSocketBone(sceneRoot)

    for (const [state, clip] of Object.entries(this.clipMap) as Array<[GlbAnimState, AnimationClip]>) {
      const action = this.mixer.clipAction(clip)
      if (state === 'death' || state === 'attack' || state === 'skill' || state === 'dodge') {
        action.setLoop(LoopOnce, 1)
        action.clampWhenFinished = state === 'death'
      } else {
        action.setLoop(LoopRepeat, Infinity)
      }
      this.actions.set(state, action)
    }

    this.transitionTo('idle', 0)
  }

  getState(): GlbAnimState | null {
    return this.currentState
  }

  transitionTo(nextState: GlbAnimState, fadeSeconds = 0.14): void {
    // Graceful fallback chain when an AI-rigged GLB only has a subset of animations (e.g., Idle + Run + Attack)
    const resolvedState: GlbAnimState = this.actions.has(nextState)
      ? nextState
      : nextState === 'skill' && this.actions.has('attack')
        ? 'attack'
        : nextState === 'dodge' && this.actions.has('run')
          ? 'run'
          : this.actions.has('idle')
            ? 'idle'
            : nextState

    if (this.currentState === resolvedState && resolvedState !== 'attack' && resolvedState !== 'skill') {
      return
    }
    const nextAction = this.actions.get(resolvedState)
    if (!nextAction) {
      this.currentState = nextState
      return
    }

    if (this.currentAction && this.currentAction !== nextAction) {
      nextAction.reset()
      nextAction.enabled = true
      nextAction.setEffectiveWeight(1)
      nextAction.play()
      if (fadeSeconds > 0) {
        this.currentAction.crossFadeTo(nextAction, fadeSeconds, false)
      } else {
        this.currentAction.stop()
      }
    } else if (this.currentAction !== nextAction) {
      nextAction.reset()
      nextAction.play()
    } else if (resolvedState === 'attack' || resolvedState === 'skill') {
      nextAction.reset()
      nextAction.play()
    }

    this.currentAction = nextAction
    this.currentState = resolvedState
  }

  update(deltaSeconds: number, desiredState: GlbAnimState, speedFactor = 0): void {
    if (desiredState !== this.currentState) {
      this.transitionTo(desiredState, desiredState === 'death' ? 0.1 : 0.14)
    }
    if (this.currentAction && this.currentState === 'run') {
      this.currentAction.setEffectiveTimeScale(0.75 + Math.min(1, speedFactor) * 0.55)
    } else if (this.currentAction) {
      this.currentAction.setEffectiveTimeScale(1)
    }
    if (deltaSeconds > 0) {
      this.mixer.update(Math.min(deltaSeconds, 0.1))
    }
  }

  dispose(): void {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.root)
    disposeObject3D(this.root)
  }
}
