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
  activeSkillId?: string | null
  activeSkillProgress?: number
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
        activeSkillId: motion?.activeSkillId ?? null,
        activeSkillProgress: motion?.activeSkillProgress ?? 0,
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

    // 1. Hips & Legs (grounded Xianxia stride + skill/attack dynamic elevation, spin & forward step!)
    let extraHipY = 0
    let extraHipYaw = 0
    let extraHipPitch = 0
    let extraHipZ = 0
    const skillId = m.activeSkillId ?? null
    const sp = Math.max(0, Math.min(1, m.activeSkillProgress ?? 0))

    if (state === 'skill' && skillId) {
      if (skillId === 'sunderCleave') {
        // Explosive 360-degree full-body whirlwind sword cleave!
        const spinEase = 1 - Math.pow(1 - sp, 2.2)
        extraHipYaw = spinEase * Math.PI * 2
        extraHipPitch = 0.22 * Math.sin(sp * Math.PI)
        extraHipY = -0.06 * Math.sin(sp * Math.PI)
      } else if (skillId === 'ruinSlam') {
        // Leap into sky during 0.0 -> 0.39 (0.22s telegraph), SLAM down into earth at 0.39 -> 0.55!
        if (sp < 0.38) {
          const rise = Math.sin((sp / 0.38) * (Math.PI / 2))
          extraHipY = rise * 0.44
          extraHipPitch = -0.24 * rise
        } else if (sp < 0.56) {
          const slam = (sp - 0.38) / 0.18
          extraHipY = (1 - slam) * 0.44 - slam * 0.22
          extraHipPitch = -0.24 + slam * 0.68
          extraHipZ = slam * 0.16
        } else {
          const rec = (sp - 0.56) / 0.44
          extraHipY = -0.22 * (1 - rec)
          extraHipPitch = 0.44 * (1 - rec)
          extraHipZ = 0.16 * (1 - rec)
        }
      } else if (skillId === 'ironRoar') {
        // Gather crouch -> explosive chest-open skyward Ancient God roar!
        extraHipY = sp < 0.28 ? -0.18 * (sp / 0.28) : -0.18 * (1 - Math.min(1, (sp - 0.28) / 0.3))
        extraHipPitch = sp < 0.28 ? 0.26 * (sp / 0.28) : -0.34 * Math.sin(Math.min(1, (sp - 0.28) / 0.72) * Math.PI)
      } else if (skillId === 'bloodWard' || skillId === 'aetherWard') {
        // Ethereal levitating Daoist ward meditation
        extraHipY = Math.sin(sp * Math.PI) * 0.24
      } else if (skillId === 'caltropSnare') {
        // Agile low crouch-scatter dropping near the stone floor
        extraHipY = -0.34 * Math.sin(sp * Math.PI)
        extraHipPitch = 0.42 * Math.sin(sp * Math.PI)
      } else if (skillId === 'shadowSurge') {
        // High-speed 360-degree crimson aerial corkscrew dash!
        extraHipYaw = sp * Math.PI * 2
        extraHipY = Math.sin(sp * Math.PI) * 0.2
        extraHipPitch = 0.28 * Math.sin(sp * Math.PI)
      } else if (skillId === 'starlightLance') {
        // Deep forward martial lunge driving thunder spear down the beam line
        const thrust = Math.sin(Math.min(1, sp * 1.4) * Math.PI)
        extraHipZ = thrust * 0.22
        extraHipPitch = 0.24 * thrust
      } else if (skillId === 'duskSnipe') {
        // Braced sniper stance -> sharp backward kick recoil
        extraHipY = -0.12 * Math.sin(sp * Math.PI)
        extraHipZ = sp > 0.3 ? -0.18 * Math.sin(((sp - 0.3) / 0.7) * Math.PI) : 0
      } else if (skillId === 'ultimate') {
        // Ancient God Levitating Ascension (+0.48m hover with regal aura burst)
        extraHipY = Math.sin(sp * Math.PI) * 0.48
        extraHipPitch = -0.16 * Math.sin(sp * Math.PI)
      }
    } else if (state === 'attack' && m.classId === 'barbarian') {
      const prog = m.attackProgress ?? 0.5
      const phase = m.attackPhase ?? 'active'
      if (m.attackStage === 3) {
        // Stage 3 Heavy Finisher: subtle vertical hop during windup -> forward plunge on active!
        if (phase === 'windup') {
          extraHipY = prog * 0.24
          extraHipPitch = -0.16 * prog
        } else if (phase === 'active') {
          extraHipY = (1 - prog) * 0.24 - prog * 0.1
          extraHipPitch = 0.28 * prog
          extraHipZ = prog * 0.18
        } else {
          extraHipZ = (1 - prog) * 0.18
        }
      } else if (phase === 'active') {
        // Stage 1 & 2 snappy forward step-in reach surge
        extraHipZ = Math.sin(prog * Math.PI) * 0.14
        extraHipPitch = 0.12 * Math.sin(prog * Math.PI)
      }
    }

    const hipBob = state === 'dodge'
      ? -0.14
      : run > 0.05
        ? Math.abs(Math.sin(stridePhase)) * 0.045 * run
        : breathe * 0.25
    if (b.hips) {
      const targetHipY = b.baseHipY + hipBob + extraHipY
      b.hips.position.y += (targetHipY - b.hips.position.y) * alpha
      b.hips.position.z += (extraHipZ - b.hips.position.z) * alpha
    }
    const hipPitch = (state === 'dodge' ? 0.34 : run * 0.11) + extraHipPitch
    dampRot(b.hips, hipPitch, stride * 0.07 + extraHipYaw, -stride * 0.03, alpha)

    // In +Z forward coordinates: negative X swings upper leg forward, positive X bends knee backward
    const legSwing = stride * 0.46
    dampRot(b.leftUpperLeg, -legSwing, 0, 0, alpha)
    dampRot(b.rightUpperLeg, legSwing, 0, 0, alpha)
    const crouchKnee = extraHipY < -0.12 ? Math.min(0.85, -extraHipY * 2.4) : 0
    const leftKnee = (state === 'dodge' ? 0.68 : Math.max(0, Math.cos(stridePhase)) * run * 0.64) + crouchKnee
    const rightKnee = (state === 'dodge' ? 0.52 : Math.max(0, -Math.cos(stridePhase)) * run * 0.64) + crouchKnee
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
      // 15 Bespoke Xianxia Skill & Ultimate 52-Bone Martial Choreographies!
      const pulse = Math.sin(sp * Math.PI)
      switch (skillId) {
        case 'sunderCleave':
          // 青霜横扫: Wide horizontal 360-degree sword extension
          spineY = 0.68 * pulse
          chestX = 0.16 * pulse
          rUA_x = -1.35 * pulse - 0.15
          rUA_y = 0.72 * pulse
          rUA_z = -0.95 * pulse
          rLA_x = -0.12
          lUA_x = -0.65 * pulse
          lUA_z = 0.85 * pulse
          lLA_x = -0.35
          break
        case 'ironRoar':
          // 古神战吼: Gather inward then fling both arms wide & throw chest to the sky
          if (sp < 0.28) {
            const g = sp / 0.28
            chestX = 0.24 * g
            rUA_x = -0.85 * g
            rUA_y = 0.45 * g
            lUA_x = -0.85 * g
            lUA_y = -0.45 * g
          } else {
            const bOut = Math.sin(Math.min(1, (sp - 0.28) / 0.72) * Math.PI)
            chestX = -0.36 * bOut
            rUA_x = -1.55 * bOut - 0.2
            rUA_z = -0.98 * bOut
            rLA_x = -0.15
            lUA_x = -1.35 * bOut - 0.2
            lUA_z = 0.98 * bOut
            lLA_x = -0.15
          }
          break
        case 'ruinSlam':
          // 万剑归宗: Overhead two-handed sword raise -> earth-shattering vertical slam right at sp=0.39!
          if (sp < 0.38) {
            const r = sp / 0.38
            chestX = -0.28 * r
            rUA_x = -2.55 * r - 0.25
            rUA_z = -0.12
            rLA_x = -0.22
            lUA_x = -2.35 * r - 0.2
            lUA_z = 0.12
          } else if (sp < 0.58) {
            const s = (sp - 0.38) / 0.2
            chestX = -0.28 + s * 0.76
            rUA_x = -2.8 + s * 3.15
            rLA_x = -0.14
            lUA_x = -2.55 + s * 2.85
            lLA_x = -0.24
          } else {
            const settle = 1 - (sp - 0.58) / 0.42
            chestX = 0.48 * settle
            rUA_x = 0.35 * settle - 0.26
            lUA_x = 0.3 * settle - 0.16
          }
          break
        case 'bloodWard':
          // 古神护体: Upright Daoist sword-seal before chest + twin-finger left mudra
          chestX = -0.08 * pulse
          spineY = 0.16 * pulse
          rUA_x = -1.28 * pulse - 0.22
          rUA_y = 0.48 * pulse
          rLA_x = -1.15 * pulse - 0.2
          lUA_x = -1.18 * pulse - 0.18
          lUA_y = -0.52 * pulse
          lLA_x = -1.05 * pulse - 0.2
          break
        case 'eclipseNova':
          // 太虚禁爆: Lift Soul-Banner high then plant staff downward & snap left palm toward target array
          if (sp < 0.42) {
            const lift = sp / 0.42
            rUA_x = -2.1 * lift - 0.25
            rUA_z = -0.35 * lift
            lUA_x = -1.35 * lift
            lUA_z = 0.25 * lift
          } else {
            const snap = Math.sin(((sp - 0.42) / 0.58) * Math.PI)
            chestX = 0.16 * snap
            rUA_x = -0.55 - 0.4 * (1 - snap)
            lUA_x = -1.55 * snap - 0.3
            lLA_x = -0.1
          }
          break
        case 'frostRing':
          // 极寒玄环: Pull hands inward -> blast both palms wide horizontally in 360 frost wave
          if (sp < 0.3) {
            const c = sp / 0.3
            rUA_x = -1.1 * c
            rUA_y = 0.55 * c
            lUA_x = -1.1 * c
            lUA_y = -0.55 * c
          } else {
            const push = Math.sin(((sp - 0.3) / 0.7) * Math.PI)
            rUA_x = -1.25 * push
            rUA_z = -1.22 * push
            rLA_x = -0.1
            lUA_x = -1.25 * push
            lUA_z = 1.22 * push
            lLA_x = -0.1
          }
          break
        case 'starlightLance':
          // 星陨雷矛: Deep forward spear-thrust channeling straight down the 12m lightning beam
          spineY = -0.52 * pulse
          chestX = 0.2 * pulse
          rUA_x = -1.62 * pulse - 0.18
          rUA_y = 0.22 * pulse
          rLA_x = -0.06
          lUA_x = -1.38 * pulse - 0.15
          lUA_y = -0.26 * pulse
          lLA_x = -0.18
          break
        case 'aetherWard':
          // 玄光仙盾: Rising Tai-Chi circular weave lifting both arms gracefully overhead
          chestX = -0.14 * pulse
          rUA_x = -1.85 * pulse - 0.25
          rUA_z = -0.78 * pulse
          rLA_x = -0.52 * pulse
          lUA_x = -1.85 * pulse - 0.25
          lUA_z = 0.78 * pulse
          lLA_x = -0.52 * pulse
          break
        case 'piercingVolley':
          // 三煞穿云: Dual arms sweep wide across horizontal fan spread with sharp recoil
          chestX = -0.14 * pulse
          rUA_x = -1.48 - 0.22 * pulse
          rUA_y = -0.48 * pulse
          rUA_z = -0.52 * pulse
          lUA_x = -1.48 - 0.22 * pulse
          lUA_y = 0.48 * pulse
          lUA_z = 0.52 * pulse
          break
        case 'caltropSnare':
          // 锁魂钉阵: Low crouch sweeping both hands downward across the floor
          chestX = 0.35 * pulse
          rUA_x = -0.45 + 0.55 * pulse
          rUA_z = -0.68 * pulse
          lUA_x = -0.45 + 0.55 * pulse
          lUA_z = 0.68 * pulse
          break
        case 'duskSnipe': {
          // 绝影狙杀: Braced precision aim -> sharp high-caliber recoil kickback
          const kick = sp > 0.32 ? Math.sin(((sp - 0.32) / 0.68) * Math.PI) : 0
          spineY = 0.48 * (1 - kick * 0.4)
          chestX = -0.26 * kick
          rUA_x = -1.55 - 0.45 * kick
          rLA_x = -0.14
          lUA_x = -1.48 - 0.25 * kick
          lLA_x = -0.24
          break
        }
        case 'shadowSurge':
          // 血遁疾影: Swept-back crimson shadow-sprint wings during aerial spin
          chestX = 0.26 * pulse
          rUA_x = 0.62 * pulse
          rUA_z = -0.82 * pulse
          lUA_x = 0.62 * pulse
          lUA_z = 0.82 * pulse
          break
        case 'ultimate':
          // 古神降临 / 太虚禁阵 / 修罗降世: Levitating skyward Ancient God Awakening!
          chestX = -0.32 * pulse
          rUA_x = -2.05 * pulse - 0.2
          rUA_z = -1.12 * pulse
          rLA_x = -0.18
          lUA_x = -2.05 * pulse - 0.2
          lUA_z = 1.12 * pulse
          lLA_x = -0.18
          break
        default: {
          const fallbackPulse = Math.sin((Math.min(0.28, m.anySkillTimer ?? 0.14) / 0.28) * Math.PI)
          spineY = 0.56 * fallbackPulse
          chestX = -0.12 * fallbackPulse
          rUA_x = -1.72 * fallbackPulse - 0.35
          rUA_z = -0.32 * fallbackPulse
          rLA_x = -0.24
          lUA_x = -1.15 * fallbackPulse - 0.25
          lUA_z = 0.28 * fallbackPulse
          lLA_x = -0.42
          break
        }
      }
    } else if (state === 'attack') {
      const prog = m.attackProgress ?? 0.5
      const phase = m.attackPhase ?? 'active'
      if (m.classId === 'wizard') {
        // Crisp Immortal Banner forward snap cast
        if (phase === 'windup') {
          spineY = -0.28 * prog
          rUA_x = -1.45 * prog - 0.25
          lUA_x = -0.85 * prog - 0.2
        } else if (phase === 'active') {
          spineY = 0.36 * prog
          rUA_x = -1.65 + prog * 0.95
          lUA_x = -1.35 * (1 - prog * 0.4)
          lLA_x = -0.12
        } else {
          const settle = 1 - prog
          rUA_x = -0.7 * settle - 0.24 * prog
        }
      } else if (m.classId === 'demonHunter') {
        // Alternating left/right agile quickfire recoil
        const alt = m.attackStage === 2 ? -1 : 1
        const kick = phase === 'active' ? Math.sin(prog * Math.PI) * 0.36 : 0
        spineY = alt * 0.24 * (phase === 'active' ? 1 : 0.4)
        rUA_x = -1.36 - (alt > 0 ? kick : kick * 0.3)
        lUA_x = -1.28 - (alt < 0 ? kick : kick * 0.3)
      } else if (m.attackStage === 3) {
        // Stage 3 Heavy Finisher: Dramatic Two-Handed Overhead Vertical Cleave!
        if (phase === 'windup') {
          chestX = -0.26 * prog
          rUA_x = -2.45 * prog - 0.25
          rUA_z = -0.14
          lUA_x = -2.15 * prog - 0.2
        } else if (phase === 'active') {
          chestX = -0.26 + prog * 0.68
          spineY = 0.38 * prog
          rUA_x = -2.7 + prog * 3.1
          rUA_y = 0.22 * prog
          rLA_x = -0.12
          lUA_x = -2.35 + prog * 2.55
        } else {
          const settle = 1 - prog
          chestX = 0.42 * settle
          rUA_x = 0.4 * settle - 0.26 * prog
          lUA_x = 0.2 * settle - 0.16 * prog
        }
      } else {
        // Stage 1 (Right-to-Left horizontal cleave) vs Stage 2 (Fast reverse backhand diagonal uppercut!)
        const dir = m.attackStage === 2 ? -1 : 1
        if (phase === 'windup') {
          spineY = -dir * 0.56 * prog
          chestX = 0.08 * prog
          rUA_x = (dir > 0 ? -1.48 : -0.82) * prog - 0.25
          rUA_z = -dir * 0.52 * prog - 0.12
          rLA_x = -0.34
          lUA_x = -0.52 * prog
        } else if (phase === 'active') {
          const swing = prog * 2 - 1
          spineY = dir * 0.72 * swing
          chestX = 0.18
          rUA_x = dir > 0 ? -1.55 + prog * 2.1 : -0.85 - prog * 1.15
          rUA_y = dir * 0.62 * swing
          rUA_z = -0.22 + dir * 0.52 * swing
          rLA_x = -0.16
          lUA_x = -0.56
          lUA_z = 0.36
        } else {
          const settle = 1 - prog
          spineY = dir * 0.36 * settle
          rUA_x = (dir > 0 ? 0.42 : -1.2) * settle - 0.26 * prog
          rLA_x = -0.34
        }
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
