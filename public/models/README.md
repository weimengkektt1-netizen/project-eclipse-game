# 商业级 3D 高模（.GLB）接入指南

本游戏已经内置完整的 **`GLTFLoader` + `AnimationMixer` 骨骼动画融合 + 右手骨骼武器挂点** 运行时。只要生成或购买带骨骼动画的 `.glb` 模型，即可零代码直接替换游戏中的角色高模。

## 第一步：使用现成的全身 A-Pose 设定图

目录 `public/models/concept-sheets/` 中已准备好 3 张专为 AI 图生 3D 优化的无阴影、纯灰底、标准 A-Pose 设定图：

| 职业槽位 | 设定图路径 | 放入后自动生效的文件名 |
| --- | --- | --- |
| 默认剑修（白发黑袍） | `concept-sheets/hero-barbarian-apose.jpg` | `public/models/hero-barbarian.glb` |
| 法修仙尊（白衣玉冠） | `concept-sheets/hero-wizard-apose.jpg` | `public/models/hero-wizard.glb` |
| 暗影游侠（玄墨赤纹） | `concept-sheets/hero-demon-hunter-apose.jpg` | `public/models/hero-demon-hunter.glb` |

## 第二步：3 分钟生成 3 万面带骨骼动作的 `.glb`

推荐使用 **Tripo3D（tripo3d.ai）**、**Meshy（meshy.ai）** 或 **Hyper3D / Rodin**：

1. **上传设定图**：选择 **Image to 3D（图生 3D）**，上传 `concept-sheets/hero-barbarian-apose.jpg`。
2. **开启 PBR 贴图与高精度网格**：生成后点击 **Auto-Rig（自动绑骨）**（选择 Humanoid 人形骨骼）。
3. **添加基础动作（或在 Mixamo 免费套动作）**：
   - 推荐包含以下动作剪辑（名称包含关键词即可自动识别）：
     - 待机：`Idle` / `Stand`
     - 奔跑：`Run` / `Walk`
     - 普攻：`Attack` / `Slash` / `Sword`
     - 技能：`Skill` / `Cast` / `Spin`
     - 闪避：`Dodge` / `Roll`
     - 格挡：`Guard` / `Block`
     - 倒地：`Death` / `Die`
4. **导出格式**：选择 **GLB（`.glb`）**。

## 第三步：立刻在游戏里试玩 & 永久部署

- **零重启实时试看（推荐）**：直接打开游戏按 `I` 进入 **《英雄圣典》**，点击 3D 转台左上角的 **`导入 .GLB 高模`** 按钮，选中刚下载的 `.glb` 文件，**转台和战场内的主角会立刻切换成你的 3 万面高模并播放骨骼动画！**
- **永久发布到线上**：确认效果满意后，将文件重命名为 `hero-barbarian.glb`（或 `hero-wizard.glb` / `hero-demon-hunter.glb`）放入 `public/models/` 目录并提交推送到 `main` 即可。

> **武器挂点提示**：如果 `.glb` 使用标准人形骨骼（Mixamo `mixamorigRightHand`、Tripo/Meshy `RightHand` / `Hand_R` / `hand_r`），游戏会自动把发光的仙剑或禁幡挂在角色右手上；如模型已自带武器，可忽略或直接保留。
