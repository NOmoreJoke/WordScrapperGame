# Word Scrabble 改进路线图

> 依据：[`DESIGN_REVIEW.md`](./DESIGN_REVIEW.md)
> 顶层设计：**先修 bug 再上 AI**。不在产品根基不稳时引入增量复杂度。
> GLM 定位：集中用在 "智能词典" + "AI 教练" 两个刀刃，不做 AI 对手替换（延迟/成本不划算）。

---

## 阶段 0：产品根基修复（P0，无 GLM 依赖）

### Task 0.1 — 修手牌移除 bug
- **文件**：`src/lib/game-engine.ts:211-225` + `:260-285`
- **改动**：
  - `submitWord` 产出 `PlayerSubmission` 时携带 `usedTileIds: string[]`
  - `endRound` 按 `usedTileIds` 从 `player.hand` 过滤移除，而不是 `slice(0, wordLength)`
  - `calculateWordScore` 输入改为 `LetterTile[]`（已是），确保传入的是真实使用的 tile
- **验收**：拼 `CAT` 使用第 2/4/5 张牌，回合结束后手牌只剩第 1/3/6 张 + 补的新牌

### Task 0.2 — 分数机制加长词/速度奖励
- **文件**：`src/lib/game-engine.ts`（`calculateWordScore` 改签名或新增 `calculateRoundScore`）
- **规则**：
  - 基础分 = Σ 字母分
  - 长度奖励：`length >= 5 → ×1.5, length >= 7 → ×2, length >= 9 → ×2.5`
  - 速度奖励：剩余时间 ≥ 50% 再加 20%
  - 全用 wildcard 的词不给长度奖励（防刷分）
- **验收**：拼 `questioning` 得分明显高于拼 4 次 `cat`

### Task 0.3 — 引入 SRS 错词本（学习闭环根基）
- **数据表**：新增 `word_mastery`
  ```sql
  CREATE TABLE word_mastery (
    user_id uuid REFERENCES users(id),
    word text,
    familiarity int DEFAULT 0,      -- 0=新词, 5=掌握
    next_review timestamptz,        -- 下次复习时间（SM-2 算法）
    last_result text,               -- 'correct' | 'wrong' | 'skipped'
    encountered_at timestamptz DEFAULT now(),
    PRIMARY KEY (user_id, word)
  );
  ```
- **写入点**：
  - 玩家拼出有效单词 → 写入 `last_result='correct'`, `familiarity++`
  - 玩家拼错 → 写入 `last_result='wrong'`
  - 玩家跳过（时间到没提交）→ `last_result='skipped'`
- **读取点**：
  - 新建 `/api/review/due` 返回今日到期复习词
  - 新建 `/review` 页面做单词卡复习
- **算法**：采用简化版 SM-2：
  - `correct`：`next_review = now + 2^familiarity 天`
  - `wrong`：`familiarity = max(0, familiarity-1)`, `next_review = now + 1 天`

### Task 0.4 — 后端算分防作弊
- **文件**：`src/app/api/game/save/route.ts`
- **改动**：入参只接 `word + usedTileIds + wildcardChars`，服务端重算分数，客户端传的 `score` 字段**丢弃**
- **验收**：Postman 改分数字段，后端返回仍按真实规则计算

**阶段 0 预估工作量**：6-8h；不需要 GLM API Key。

---

## 阶段 1：GLM 能力接入（P1）

### Task 1.1 — 智能词典（替换 Free Dictionary API）
- **文件**：
  - 新建 `src/lib/glm-client.ts`（OpenAI 兼容，endpoint `https://open.bigmodel.cn/api/paas/v4/chat/completions`）
  - 重写 `src/app/api/dictionary/route.ts`
- **模型**：`glm-4-flash`（免费额度，适合高频查询）
- **Prompt 骨架**：
  ```
  你是小学英语词典。用户年级：K{grade}。查询词：{word}。
  输出 JSON：
  {
    phonetic: "英标",
    chinese_meanings: [{ part: "n.", meanings: ["意思1","意思2"] }],
    example: { en: "例句", zh: "中文翻译" },
    difficulty_grade: 1-12,  // 这个词适合哪个年级
    memory_tip: "谐音/词根/联想记忆法（<30字）"
  }
  ```
- **缓存**：新增 `word_dict_cache` 表，命中直接返回，不打 GLM
- **降级**：GLM 失败时回退到 `dictionaryapi.dev`
- **验收**：查询 `apple` 返回中文释义和记忆技巧，二次查询走缓存 < 50ms

### Task 1.2 — AI 教练（局后复盘）
- **入口**：`/result` 页面结束后调用
- **API**：新建 `/api/coach/review` POST
- **输入**：本局所有单词、对手单词、玩家年级、历史错词
- **Prompt 骨架**：
  ```
  你是小学英语教练。学生年级 K{grade}，刚结束一局拼字游戏。
  学生拼出：[w1, w2, ...]（共 X 词，Y 有效）
  学生拼错/跳过：[s1, s2, ...]
  对手最优词：[o1]（学生没拼出）

  输出 Markdown：
  ## 本局亮点
  ## 可以进步的地方
  ## 推荐明天复习的 3 个词（带原因）
  ## 下一局建议策略
  ```
- **模型**：`glm-4-flash`
- **验收**：结束一局后看到个性化复盘文字

### Task 1.3 — GLM_API_KEY 配置闭环
- `.env.local` 追加 `GLM_API_KEY=xxx`
- `glm-client.ts` 读取 + 校验 + 友好错误提示
- README 增加配置指引

**阶段 1 预估工作量**：4-6h；依赖用户提供 GLM_API_KEY。

---

## 阶段 2：架构治理（P2）

### Task 2.1 — 消除代码重复
- 保留 `init-letters.ts` 作为唯一字母池 / shuffle 实现
- 删除 `game-engine.ts` 里的 `createLetterPool/createLetterTile` 副本
- 合并前端 `validateWord` 到 `/api/dictionary`

### Task 2.2 — 单机/多人房复用 GameEngine
- 抽象 `GameSession` 类，前端单机和 WebSocket 多人房复用同一套状态机
- 单机游戏转为"本地 AI 对手的 GameSession"，减少 ~800 行重复代码

### Task 2.3 — 状态持久化
- `gameState` 从 `sessionStorage` 迁到 `localStorage + server snapshot`
- 断线重连能恢复到最近一轮

### Task 2.4 — 清理虚假数据
- 首页"10K+/50K+/4.9" 改为真实的 `api/stats/global` 实时拉取
- 数据为 0 时展示"内测中，成为首批 100 名玩家"等替代文案

**阶段 2 预估工作量**：8-10h。

---

## 阶段 3：体验增强（P3，可选）

- **每日挑战加盐**：`seed = date * userId.hash`，每人字母不同
- **每日挑战引入 wildcard**
- **年级分桶发牌**：低年级元音比例更高，降低 JQXZ 出现概率
- **AI 思考过程可视化**：AI 展示 "我在考虑 X / Y / Z..."
- **对局录像**：记录每轮操作，支持回看
- **家长报告**：周报发给家长邮箱，GLM 生成

---

## 里程碑与验收

| 里程碑 | 完成标准 | 对用户价值 |
|---|---|---|
| M1 | 阶段 0 完成 | 游戏公平、学习闭环建立 |
| M2 | 阶段 1 完成 | AI 加持学习效率（中文释义 + 个性化复盘）|
| M3 | 阶段 2 完成 | 架构可持续演进 |
| M4 | 阶段 3 按需 | 持续打磨体验 |

---

## 决策记录

| 决策 | 依据 |
|---|---|
| 不用 GLM 替换 AI 对手 | 延迟 +1-2s/回合 × 10 轮 × 多玩家 = 体验崩坏；规则引擎已够用 |
| 不用 GLM 做每日字母生成 | 伪随机足够，AI 无增量 |
| GLM 模型选 `glm-4-flash` | 成本低、延迟低；复盘类非实时场景可考虑 `glm-4-plus` |
| SRS 采用简化 SM-2 | 标准算法，社区验证，易实现 |
| 错词本前置于 AI 复盘 | 没有数据积累，AI 复盘就是空中楼阁 |

---

## 风险清单

| 风险 | 等级 | 缓解 |
|---|---|---|
| GLM 接口调用配额 | 中 | 缓存 + 降级 |
| SM-2 算法调参 | 中 | 先用默认参数，根据用户留存迭代 |
| bug 修复引入新 bug | 高 | 补单元测试（`game-engine` 目前 0 测试）|
| GLM 输出格式不稳定 | 中 | 强制 `response_format: json` + zod 校验 |

---

## 下一步行动

等用户确认路线后，按 `阶段 0 → 阶段 1 → 阶段 2` 顺序执行。
每完成一个 Task 提交一个 commit，commit message 格式：`fix/feat/refactor(scope): 描述`。
