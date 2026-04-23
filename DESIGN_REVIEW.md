# Word Scrabble 游戏设计复盘

> 日期：2026-04-23
> 评审范围：全量存量代码（src/ 约 11k 行）
> 结论：**产品定位与实现严重割裂** —— 挂着"英语学习"之名做的是"字母组词对战"，学习闭环缺失。存在 3 个 P0 级阻断性问题，需先修 bug 再谈 AI 增量。

---

## 一、扫描范围与事实基线

| 模块 | 代码量 | 关键事实 |
|---|---|---|
| `src/lib/game-engine.ts` | 366 行 | 字母池 / 发牌 / 算分 / 轮次结算核心 |
| `src/lib/ai-opponent.ts` | 224 行 | **规则引擎**，非 LLM；5 级词库硬编码 |
| `src/lib/types/game.ts` | 88 行 | 游戏状态机定义 |
| `src/app/game/page.tsx` | 870 行 | 单机游戏页，上帝组件 |
| `src/app/multiplayer/page.tsx` | 712 行 | 多人房，与单机**完全分离的两套实现** |
| `src/app/api/*` | 2407 行（19 个路由） | 用户/成就/每日挑战/词典/排行榜 |
| 数据库 | Supabase PostgreSQL 17.5 | 业务表未初始化，只有 Supabase 系统 schema |

项目里**没有任何真实的 LLM 调用**。`coze-coding-dev-sdk` 是 Coze 脚手架，不是 LLM；`COZE_SUPABASE_*` 环境变量是数据库连接。

---

## 二、🔴 P0 致命问题

### P0-1. 核心产品悖论：这是"回忆游戏"不是"学习游戏"

玩家从手牌挑字母拼词 → 玩家**永远只能拼自己已经会的词**。

| 真正的学习闭环 | 当前实际闭环 |
|---|---|
| 遇到生词 → 认识 → 间隔复习 → 掌握 | 拼会的词 → 拿分 → 结束 |

- `/api/dictionary` 事后查释义是唯一微弱的学习信号
- **没有任何 SRS（间隔重复记忆）机制**
- **没有错词本、没有生词学习入口**
- `/report` 页面显示的"已掌握单词数"，看 `api/user/report` 实现其实是**"拼出过的去重单词"**，与"掌握"无关

### P0-2. 游戏引擎 Bug：手牌移除逻辑错误

`src/lib/game-engine.ts:221`：
```ts
const usedTiles = player.hand.filter(
  (_, index) => player.currentWord![index] !== undefined
);
```
这行看似按使用的牌过滤，实际 `player.currentWord[index]` 是字符串取字符，等价于 `player.hand.slice(0, currentWord.length)`。

`src/lib/game-engine.ts:268`：
```ts
// 简化处理：移除单词长度对应的字母牌
const newHand = player.hand.slice(wordLength);
```
注释都写了"简化处理"，但玩家用的不一定是前 N 张牌！拼 `CAT` 用的可能是第 2/4/5 张牌，这里却把前 3 张（可能是没用过的牌）直接砍掉。

**后果**：玩家的手牌被随机消耗；`calculateWordScore(usedTiles)` 按被砍掉的牌算分，分数也是错的。

### P0-3. 分数机制激励错位

- 元音（AEIOU）**52 张 × 1 分**，低频字母（JQXZ）**仅 2-3 张 × 4-5 分**
- `calculateWordScore` 只是简单相加字母分值：**没有长度奖励、没有组合奖励、没有速度奖励**
- 拼 `QUIZ`（5+1+1+5=12）vs 拼 `questioning`（22 分）—— 长词回报太低，玩家博弈最优解是**抢拼 2-3 字母短词拿速度排名**，完全反学习

---

## 三、🟠 P1 机制问题

### P1-1. AI 对手无学习价值

- `ai-opponent.ts:47-51`：难度**按年级硬分**（≤3 easy, ≤6 medium, >6 hard），不按实时水平自适应
  - 一个 K1 但词汇量强的学生，会被判到 easy，被 AI 吊打或碾压
- `ai-opponent.ts:143-148`：词库**硬编码在代码里**（5 级，几 KB 字符串），和数据库路线 `storage/database/init-letters.ts` 分裂
- AI 思考 3-8s 固定，和倒计时 20-50s 脱钩
- AI **不展示思考过程、不解释选词、不教学** —— 纯对抗型对手，无认知友方角色

### P1-2. 词典 API 方案不稳

- `game-engine.ts:79` 前端直连 `dictionaryapi.dev`
- `/api/dictionary` 后端又调一次，**重复造轮子**
- Free Dictionary API 有速率限制，多人房高并发必挂
- 没有缓存层，同一个 `the` 也能打 100 次
- 只校验"是不是英文单词"，**不校验"是不是年级合适"** —— K1 玩家拼 `encephalopathy` 照样得分

### P1-3. 每日挑战熵太低

```ts
// daily-challenge/route.ts:5-40
function generateDailyLetters(date: Date): string[] {
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
```
- **全球玩家同日拿同 12 字母**（没加用户盐）
- 不含 wildcard
- 排行榜按 `challenge_date + score` 排，老玩家看穿规律即可屠榜

### P1-4. 前端算分，可作弊

`game/page.tsx:360` 在浏览器里用 `LETTERS_CONFIG` 算分再提交后端；`/api/game/save` 只存不验。F12 直接改分数上传。

### P1-5. 状态持久化薄弱

`game/page.tsx:64-73` 读 `sessionStorage` 加载 `gameState`，刷新/后台切换直接丢失，移动端体验尤其差。

---

## 四、🟡 P2 工程问题

### P2-1. 代码重复

| 重复项 | 位置 A | 位置 B |
|---|---|---|
| `createLetterPool` | `game-engine.ts:30` | `init-letters.ts:58` |
| `createLetterTile` | `game-engine.ts:41` | `init-letters.ts` |
| `shuffleArray` | `game/page.tsx:28` | `init-letters.ts` |
| `validateWord` | `game-engine.ts:77` 前端 | `/api/dictionary` 后端 |

### P2-2. 双实现割裂

单机游戏（`game/page.tsx`）和多人房（`multiplayer/page.tsx` + `ws-handlers/multiplayer.ts`）是**两套独立实现**，1500+ 行重复逻辑，后续任何规则调整都要改两遍。

### P2-3. 首页虚假数据

`page.tsx:308-324` 硬编码：
- "10K+ 活跃玩家"
- "50K+ 单词学习"
- "4.9 评分"

新用户进来看见空排行榜会一眼破防，信任崩塌。

### P2-4. 上帝组件

`game/page.tsx` 870 行，游戏状态机、倒计时、AI 调度、提交校验、音效、弹窗全在一个文件内，不可维护。

---

## 五、✅ 值得肯定的地方

- **字母分布**（`init-letters.ts`）参照 Scrabble 经典比例，设计合理
- **游戏状态机**（waiting/playing/round_end/finished）定义清晰
- **UI 组件栈**（Radix + Tailwind + shadcn）干净现代
- **功能广度**充足：游戏引导、每日签到、多人房、成就、学习报告、词汇本都铺了基础
- **字母池 204 张**，弹药充足

---

## 六、核心指标对比（设计与实现 Gap）

| 维度 | 设计文档宣称 | 实际代码实现 | Gap |
|---|---|---|---|
| 学习价值 | "轻松学英语" | 只能拼已会的词 | 🔴 彻底缺失 |
| 单词掌握度 | 学习报告展示 | 实际是"拼出过"去重 | 🔴 定义错误 |
| AI 智能 | "智能 AI 自适应" | 按年级硬编码 | 🟠 无自适应 |
| 公平竞赛 | 排行榜 | 前端算分可作弊 | 🟠 风险高 |
| 数据可信 | "10K+ 玩家" | 空数据库 | 🟡 虚假宣传 |

---

## 七、改进方向速览

详见 [`IMPROVEMENT_PLAN.md`](./IMPROVEMENT_PLAN.md)。

核心主张：**先修 bug 再上 AI**，AI 能力（GLM）集中用在"智能词典 + AI 教练"两个刀刃上，不要撒胡椒面。
