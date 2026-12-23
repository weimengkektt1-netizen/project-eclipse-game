import {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Bone,
  Color,
  Group,
  LoopOnce,
  LoopRepeat,
  Mesh,
  MeshStandardMaterial,
  Object3D,
} from 'three'
import { disposeObject3D } from './sceneResources'
import type { PlayerClassId } from '../simulation/types'

export type GlbAnimState = 'idle' | 'run' | 'attack' | 'skill' | 'dodge' | 'guard' | 'death'

export type GlbClipMap = Partial<Record<GlbAnimState, AnimationClip>>

export interface GlbCombatMotion {
  elapsedTime: number
  speedFactor: number
  classId?: PlayerClassId
  attackStage?: 1 | 2 | 3
  attackPhase?: 'ready' | 'windup' | 'active' | 'recovery'
  attackProgress?: number
  anySkillTimer?: number
  deathElapsed?: number
  hitFlashRemaining?: number
}

interface HumanoidRigBones {
  hips?: Bone
  spine?: Bone
  chest?: Bone
  upperChest?: Bone
  neck?: Bone
  head?: Bone
  leftShoulder?: Bone
  leftUpperArm?: Bone
  leftLowerArm?: Bone
  leftHand?: Bone
  rightShoulder?: Bone
  rightUpperArm?: Bone
  rightLowerArm?: Bone
  rightHand?: Bone
  leftUpperLeg?: Bone
  leftLowerLeg?: Bone
  rightUpperLeg?: Bone
  rightLowerLeg?: Bone
  baseHipY: number
}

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
  /^right[_.\-\s]?hand$/i,
  /hand[_.\-\s]?r$/i,
  /r[_.\-\s]?hand$/i,
  /bip01[_.\-\s]?r[_.\-\s]?hand$/i,
  /wrist[_.\-\s]?r$/i,
  /right[_.\-\s]?wrist$/i,
]

const HUMANOID_BONE_MATCHERS: ReadonlyArray<[keyof Omit<HumanoidRigBones, 'baseHipY'>, RegExp]> = [
  ['hips', /^(mixamorig:?)?hips$/i],
  ['spine', /^(mixamorig:?)?spine$/i],
  ['chest', /^(mixamorig:?)?(chest|spine1)$/i],
  ['upperChest', /^(mixamorig:?)?(upperchest|spine2)$/i],
  ['neck', /^(mixamorig:?)?neck$/i],
  ['head', /^(mixamorig:?)?head$/i],
  ['leftShoulder', /^(mixamorig:?)?leftshoulder$/i],
  ['leftUpperArm', /^(mixamorig:?)?(leftupperarm|leftarm)$/i],
  ['leftLowerArm', /^(mixamorig:?)?(leftlowerarm|leftforearm)$/i],
  ['leftHand', /^(mixamorig:?)?lefthand$/i],
  ['rightShoulder', /^(mixamorig:?)?rightshoulder$/i],
  ['rightUpperArm', /^(mixamorig:?)?(rightupperarm|rightarm)$/i],
  ['rightLowerArm', /^(mixamorig:?)?(rightlowerarm|rightforearm)$/i],
  ['rightHand', /^(mixamorig:?)?righthand$/i],
  ['leftUpperLeg', /^(mixamorig:?)?(leftupperleg|leftupleg)$/i],
  ['leftLowerLeg', /^(mixamorig:?)?(leftlowerleg|leftleg)$/i],
  ['rightUpperLeg', /^(mixamorig:?)?(rightupperleg|rightupleg)$/i],
  ['rightLowerLeg', /^(mixamorig:?)?(rightlowerleg|rightleg)$/i],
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
  if (!mapped.idle && clips.length > 0) {
    mapped.idle = clips[0]
  }
  return mapped
}

/**
 * Finds the right-hand bone socket inside a rigged VRM / Mixamo / Tripo3D / Meshy / Blender GLB hierarchy.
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

function collectHumanoidBones(root: Object3D): HumanoidRigBones {
  const bones: HumanoidRigBones = { baseHipY: 1.16 }
  root.traverse((obj) => {
    if (!(obj instanceof Bone || (obj as { isBone?: boolean }).isBone)) return
    const name = (obj.name || '').trim()
    for (const [key, pattern] of HUMANOID_BONE_MATCHERS) {
      if (!bones[key] && pattern.test(name)) {
        bones[key] = obj as Bone
        break
      }
    }
  })
  if (bones.hips) {
    bones.baseHipY = bones.hips.position.y
  }
  return bones
}

export type WangLinHairMode = 'auto' | 'white' | 'ink'

const HAIR_MODE_STORAGE_KEY = 'eclipse.wanglin.hairMode'
let currentWangLinHairMode: WangLinHairMode = (() => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(HAIR_MODE_STORAGE_KEY)
      if (saved === 'white' || saved === 'ink' || saved === 'auto') return saved
    }
  } catch {
    // Ignore storage access errors in headless/sandbox environments
  }
  return 'auto'
})()
const hairModeListeners = new Set<(mode: WangLinHairMode) => void>()

export function getWangLinHairMode(): WangLinHairMode {
  return currentWangLinHairMode
}

export function setWangLinHairMode(mode: WangLinHairMode): void {
  currentWangLinHairMode = mode
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(HAIR_MODE_STORAGE_KEY, mode)
    }
  } catch {
    // Ignore storage quota errors
  }
  for (const listener of hairModeListeners) {
    listener(mode)
  }
}

export function subscribeWangLinHairMode(listener: (mode: WangLinHairMode) => void): () => void {
  hairModeListeners.add(listener)
  return () => {
    hairModeListeners.delete(listener)
  }
}

/**
 * Applies reversible Wang Lin hair & robe appearance styling on the shared 230k-triangle WangLin.glb:
 * Preserves original material colors in userData so switching transmogs (墨发本尊 / 白发古神 / 白衣化神 / 血月修罗)
 * or toggling instant White-Hair Wang Lin updates the live 3D model instantaneously and cleanly!
 */
export function applyWangLinClassTint(
  root: Object3D,
  classId: PlayerClassId,
  transmogId: 'default' | 'solarPaladin' | 'voidSovereign' | 'bloodEmperor' = 'default',
  hairModeOverride?: WangLinHairMode,
  armorTint?: { robeHex: number; emissiveHex: number } | null,
): void {
  const hairMode = hairModeOverride ?? currentWangLinHairMode
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    const cloned = mats.map((m) => {
      if (!(m instanceof MeshStandardMaterial)) return m
      const next = m.userData.__wangLinCloned ? m : m.clone()
      if (!next.userData.__wangLinCloned) {
        next.userData.__wangLinCloned = true
        next.userData.__baseColorHex = next.color.getHex()
        next.userData.__baseEmissiveHex = next.emissive.getHex()
        next.userData.__baseEmissiveInt = next.emissiveIntensity
      }
      // Restore base authentic WangLin.glb material before applying active look
      next.color.setHex(next.userData.__baseColorHex)
      next.emissive.setHex(next.userData.__baseEmissiveHex)
      next.emissiveIntensity = next.userData.__baseEmissiveInt

      const matName = (next.name || '').toLowerCase()
      const meshName = (obj.name || '').toLowerCase()
      const isHair = matName.includes('lock') || meshName.includes('hair')
      const isRobe = matName.includes('brocade') || matName.includes('silk') || matName.includes('onyx') || matName.includes('ink')

      if (transmogId === 'solarPaladin') {
        // 白发古神: Luminous Silver-White Hair + Ancient Gold-Trimmed Sovereign Robes
        if (isHair) {
          next.color.setHex(0xf2f6ff)
          next.emissive.setHex(0x6b7892)
          next.emissiveIntensity = 0.28
        } else if (isRobe) {
          next.color.lerp(new Color(0xd6a64c), 0.36)
          next.emissive.setHex(0x3a260a)
          next.emissiveIntensity = 0.16
        }
      } else if (transmogId === 'voidSovereign' || (transmogId === 'default' && classId === 'wizard')) {
        // 白衣化神: Silver-White Hair + Moonlit White-Indigo Immortal Robes
        if (isHair) {
          next.color.setHex(0xedf4ff)
          next.emissive.setHex(0x526480)
          next.emissiveIntensity = 0.24
        } else if (isRobe) {
          next.color.lerp(new Color(0xdce8ff), 0.58)
          next.emissive.setHex(0x1b2d52)
          next.emissiveIntensity = 0.15
        }
      } else if (transmogId === 'bloodEmperor' || (transmogId === 'default' && classId === 'demonHunter')) {
        // 血月修罗: Silver-Ash Hair + Deep Crimson-Obsidian Battle Robes
        if (isHair) {
          next.color.setHex(0xcbd4e2)
          next.emissive.setHex(0x383e4c)
          next.emissiveIntensity = 0.18
        } else if (isRobe) {
          next.color.lerp(new Color(0x7c182a), 0.45)
          next.emissive.setHex(0x420c18)
          next.emissiveIntensity = 0.16
        }
      }

      // Unique equipped armor brocade tint when using default transmog
      if (isRobe && armorTint && transmogId === 'default') {
        next.color.lerp(new Color(armorTint.robeHex), 0.48)
        next.emissive.setHex(armorTint.emissiveHex)
        next.emissiveIntensity = 0.22
      }

      // Instant player hair-color preference override (白发王林 / 墨发本尊)
      if (isHair && hairMode === 'white') {
        next.color.setHex(0xf5f9ff)
        next.emissive.setHex(0x7486a8)
        next.emissiveIntensity = 0.34
      } else if (isHair && hairMode === 'ink') {
        next.color.setHex(next.userData.__baseColorHex)
        next.emissive.setHex(next.userData.__baseEmissiveHex)
        next.emissiveIntensity = next.userData.__baseEmissiveInt
      }

      next.needsUpdate = true
      return next
    })
    obj.material = Array.isArray(obj.material) ? cloned : cloned[0]
  })
}

function dampRot(bone: Bone | undefined, tx: number, ty: number, tz: number, alpha: number): void {
  if (!bone) return
  bone.rotation.x += (tx - bone.rotation.x) * alpha
  bone.rotation.y += (ty - bone.rotation.y) * alpha
  bone.rotation.z += (tz - bone.rotation.z) * alpha
}

/**
 * Full Three.js Skeletal Controller for rigged .glb characters:
 * - Uses embedded AnimationMixer clips when present (Tripo3D / Meshy / Mixamo / Blender).
 * - Automatically drives real 52-bone Humanoid skeletons procedurally when a rigged GLB (like WangLin.glb)
 *   has zero embedded clips, producing smooth Idle, Run, 3-Hit Sword Slash, Guard, Dodge, Skill & Death motion!
 */
export class GlbCharacterController {
  readonly root: Group
  readonly mixer: AnimationMixer
  readonly clipMap: GlbClipMap
  readonly clipCount: number
  readonly handBone: Bone | null
  readonly chestBone: Bone | null
  readonly hasHumanoidRig: boolean
  private readonly actions = new Map<GlbAnimState, AnimationAction>()
  private readonly bones: HumanoidRigBones
  private currentState: GlbAnimState | null = null
  private currentAction: AnimationAction | null = null
  private internalTime = 0

  constructor(sceneRoot: Group, animations: readonly AnimationClip[]) {
    this.root = sceneRoot
    this.clipCount = animations.length
    this.mixer = new AnimationMixer(sceneRoot)
    this.clipMap = resolveGlbClipMap(animations)
    this.handBone = findRightHandSocketBone(sceneRoot)
    this.bones = collectHumanoidBones(sceneRoot)
    this.chestBone = this.bones.upperChest ?? this.bones.chest ?? this.bones.spine ?? null
    this.hasHumanoidRig = Boolean(
      this.bones.hips && this.bones.rightUpperArm && this.bones.leftUpperArm && this.bones.rightUpperLeg,
    )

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

    if (this.clipCount > 0) {
      this.transitionTo('idle', 0)
    } else {
      this.currentState = 'idle'
      if (this.hasHumanoidRig) {
        // Immediately settle out of A-pose into calm immortal sword-cultivator stance on frame 0
        this.animateHumanoidRig(1.0, 'idle', { elapsedTime: 0, speedFactor: 0 })
      }
    }
  }

  getState(): GlbAnimState | null {
    return this.currentState
  }

  transitionTo(nextState: GlbAnimState, fadeSeconds = 0.14): void {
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

  update(
    deltaSeconds: number,
    desiredState: GlbAnimState,
    speedFactor = 0,
    motion?: Partial<GlbCombatMotion>,
  ): void {
    const dt = Math.max(0, Math.min(deltaSeconds, 0.1))
    this.internalTime += dt

    if (this.clipCount > 0) {
      if (desiredState !== this.currentState) {
        this.transitionTo(desiredState, desiredState === 'death' ? 0.1 : 0.14)
      }
      if (this.currentAction && this.currentState === 'run') {
        this.currentAction.setEffectiveTimeScale(0.75 + Math.min(1, speedFactor) * 0.55)
      } else if (this.currentAction) {
        this.currentAction.setEffectiveTimeScale(1)
      }
      if (dt > 0) {
        this.mixer.update(dt)
      }
      return
    }

    // Procedural real-time 52-bone Humanoid skeletal animation for rigged GLBs without baked clips!
    this.currentState = desiredState
    if (this.hasHumanoidRig) {
      const blend = dt > 0 ? Math.min(1, dt * 14) : 1
      this.animateHumanoidRig(blend, desiredState, {
        elapsedTime: motion?.elapsedTime ?? this.internalTime,
        speedFactor,
        classId: motion?.classId ?? 'barbarian',
        attackStage: motion?.attackStage ?? 1,
        attackPhase: motion?.attackPhase ?? 'ready',
        attackProgress: motion?.attackProgress ?? 0,
        anySkillTimer: motion?.anySkillTimer ?? 0,
        deathElapsed: motion?.deathElapsed ?? 0,
        hitFlashRemaining: motion?.hitFlashRemaining ?? 0,
      })
    }
  }

  private animateHumanoidRig(alpha: number, state: GlbAnimState, m: GlbCombatMotion): void {
    const b = this.bones
    const t = m.elapsedTime
    const run = Math.min(1, m.speedFactor)
    const stridePhase = t * (8.8 + run * 3.2)
    const stride = Math.sin(stridePhase) * run
    const breathe = Math.sin(t * 2.2) * 0.025
    const recoil = Math.min(1, (m.hitFlashRemaining ?? 0) * 7)

    if (state === 'death') {
      const fall = Math.min(1, (m.deathElapsed ?? 0.55) / 0.55)
      if (b.hips) {
        b.hips.position.y = b.baseHipY * (1 - fall * 0.78)
      }
      dampRot(b.hips, fall * 1.42, 0, fall * 0.15, alpha)
      dampRot(b.spine, fall * 0.18, 0, 0, alpha)
      dampRot(b.rightUpperArm, -0.35, 0, -0.55 * fall, alpha)
      dampRot(b.leftUpperArm, -0.25, 0, 0.65 * fall, alpha)
      dampRot(b.rightUpperLeg, -0.2 * fall, 0, 0, alpha)
      dampRot(b.leftUpperLeg, 0.15 * fall, 0, 0, alpha)
      return
    }

    // 1. Hips & Legs (grounded Xianxia stride — refined so flowing court robes glide smoothly)
    const hipBob = state === 'dodge'
      ? -0.14
      : run > 0.05
        ? Math.abs(Math.sin(stridePhase)) * 0.045 * run
        : breathe * 0.25
    if (b.hips) {
      const targetHipY = b.baseHipY + hipBob
      b.hips.position.y += (targetHipY - b.hips.position.y) * alpha
    }
    const hipPitch = state === 'dodge' ? 0.34 : run * 0.11
    dampRot(b.hips, hipPitch, stride * 0.07, -stride * 0.03, alpha)

    // In +Z forward coordinates: negative X swings upper leg forward, positive X bends knee backward
    const legSwing = stride * 0.46
    dampRot(b.leftUpperLeg, -legSwing, 0, 0, alpha)
    dampRot(b.rightUpperLeg, legSwing, 0, 0, alpha)
    const leftKnee = state === 'dodge' ? 0.68 : Math.max(0, Math.cos(stridePhase)) * run * 0.64
    const rightKnee = state === 'dodge' ? 0.52 : Math.max(0, -Math.cos(stridePhase)) * run * 0.64
    dampRot(b.leftLowerLeg, leftKnee, 0, 0, alpha)
    dampRot(b.rightLowerLeg, rightKnee, 0, 0, alpha)

    // 2. Spine, Chest, Head & Arms (class-tailored immortal martial poses!)
    let spineY = -stride * 0.08
    let chestX = breathe * 0.6 + run * 0.06
    let chestY = Math.sin(t * 1.1) * 0.03 * (1 - run)

    // Calm regal Immortal Cultivator default arms (slightly poised forward out of flat A-pose)
    let rUA_x = -0.26 + stride * 0.26
    let rUA_y = -0.06
    let rUA_z = -0.12
    let rLA_x = -0.34
    let rLA_z = 0.04

    let lUA_x = -0.16 - stride * 0.32
    let lUA_y = 0.08
    let lUA_z = 0.14
    let lLA_x = -0.28
    let lLA_z = -0.05

    if (m.classId === 'wizard') {
      // Serene Immortal Caster stance holding Soul-Restriction Banner clearly beside shoulder (unobstructed face!)
      rUA_x = -0.24 + stride * 0.16
      rUA_z = -0.26
      rLA_x = -0.24
      lUA_x = -0.32 - stride * 0.18
      lUA_y = 0.22
      lLA_x = -0.48
    } else if (m.classId === 'demonHunter') {
      // Agile Shadow-Slayer forward aim stance
      rUA_x = -0.78 + stride * 0.15
      rLA_x = -0.28
      lUA_x = -0.68 - stride * 0.15
      lLA_x = -0.26
    }

    if (state === 'guard') {
      // Horizontal Xianxia Sword-Parry Stance (横剑格挡)
      spineY = 0.24
      chestX = 0.08
      rUA_x = -1.05
      rUA_y = 0.42
      rUA_z = 0.18
      rLA_x = -0.78
      lUA_x = -0.96
      lUA_y = -0.48
      lUA_z = -0.16
      lLA_x = -0.72
    } else if (state === 'skill') {
      // Dramatic Xianxia Sword-Summon / Daoist Spell Release!
      const pulse = Math.sin((Math.min(0.28, m.anySkillTimer ?? 0.14) / 0.28) * Math.PI)
      spineY = 0.56 * pulse
      chestX = -0.12 * pulse
      rUA_x = -1.72 * pulse - 0.35
      rUA_z = -0.32 * pulse
      rLA_x = -0.24
      lUA_x = -1.15 * pulse - 0.25
      lUA_z = 0.28 * pulse
      lLA_x = -0.42
    } else if (state === 'attack') {
      const dir = m.attackStage === 2 ? -1 : 1
      const prog = m.attackProgress ?? 0.5
      const phase = m.attackPhase ?? 'active'
      if (phase === 'windup') {
        spineY = -dir * 0.42 * prog
        rUA_x = -1.35 * prog - 0.25
        rUA_z = -dir * 0.35 * prog - 0.12
        rLA_x = -0.38
        lUA_x = -0.42 * prog
      } else if (phase === 'active') {
        const swing = prog * 2 - 1
        spineY = dir * 0.58 * swing
        chestX = 0.14
        rUA_x = -1.45 + prog * 1.95
        rUA_y = dir * 0.48 * swing
        rUA_z = -0.24 + dir * 0.35 * swing
        rLA_x = -0.22
        lUA_x = -0.48
        lUA_z = 0.28
      } else {
        const settle = 1 - prog
        spineY = dir * 0.3 * settle
        rUA_x = 0.35 * settle - 0.26 * prog
        rLA_x = -0.34
      }
    } else if (state === 'dodge') {
      chestX = 0.28
      rUA_x = 0.38
      rUA_z = -0.32
      lUA_x = 0.32
      lUA_z = 0.32
    }

    dampRot(b.spine, chestX * 0.45, spineY * 0.55, recoil * 0.1, alpha)
    dampRot(b.chest, chestX * 0.55, spineY * 0.45 + chestY, 0, alpha)
    dampRot(b.upperChest, breathe * 0.4, chestY * 0.5, 0, alpha)
    dampRot(b.neck, -chestX * 0.35, -spineY * 0.3, 0, alpha)
    dampRot(b.head, -recoil * 0.16 - breathe * 0.2, -spineY * 0.25, 0, alpha)

    dampRot(b.rightUpperArm, rUA_x, rUA_y, rUA_z, alpha)
    dampRot(b.rightLowerArm, rLA_x, 0, rLA_z, alpha)
    dampRot(b.leftUpperArm, lUA_x, lUA_y, lUA_z, alpha)
    dampRot(b.leftLowerArm, lLA_x, 0, lLA_z, alpha)
  }

  dispose(): void {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.root)
    disposeObject3D(this.root)
  }
}
