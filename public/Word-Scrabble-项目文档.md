# Word Scrabble 项目文档

## 目录

1. [项目概述](#1-项目概述)
2. [技术架构](#2-技术架构)
3. [目录结构](#3-目录结构)
4. [核心功能](#4-核心功能)
5. [游戏设计](#5-游戏设计)
6. [数据库设计](#6-数据库设计)
7. [API 接口文档](#7-api-接口文档)
8. [WebSocket 协议](#8-websocket-协议)
9. [类型定义](#9-类型定义)
10. [开发指南](#10-开发指南)
11. [部署说明](#11-部署说明)

---

## 1. 项目概述

### 1.1 简介

**Word Scrabble** 是一款结合麻将玩法的趣味英语拼字游戏，旨在帮助玩家在轻松愉快的氛围中学习英语单词。游戏支持多种模式：AI对战、限时挑战、每日挑战和多人在线对战。

### 1.2 核心玩法

- 玩家使用手中的字母牌拼出英文单词
- 每轮有时间限制，需要在倒计时结束前提交单词
- 单词越长、字母越稀有，得分越高
- 所有玩家提交后立即结束倒计时，加快游戏节奏

### 1.3 功能特色

| 功能模块 | 描述 |
|---------|------|
| 🎮 AI对战 | 与 AI 对手对战，支持简单/中等/困难三种难度 |
| ⏱️ 限时挑战 | 60秒挑战和无尽模式，挑战最高分 |
| 📅 每日挑战 | 每日固定字母池，全球排行榜竞技 |
| 👥 多人对战 | 2-4人实时在线对战，WebSocket 实时通信 |
| 📚 单词本 | 学习记录管理，支持标记已掌握/学习中 |
| 🔄 复习系统 | 闪卡复习模式，巩固学习成果 |
| 📊 学习中心 | 统计数据、得分趋势、游戏历史 |
| 🏆 排行榜 | 全局排名展示 |
| 🎖️ 成就系统 | 游戏成就解锁 |
| 📝 每日签到 | 积分奖励系统 |
| 📈 学习报告 | 周期性学习报告 |

---

## 2. 技术架构

### 2.1 技术栈

| 类别 | 技术 |
|------|------|
| **框架** | Next.js 16 (App Router) |
| **核心** | React 19 |
| **语言** | TypeScript 5 |
| **UI 组件** | shadcn/ui (基于 Radix UI) |
| **样式** | Tailwind CSS 4 |
| **数据库** | Supabase (PostgreSQL) |
| **实时通信** | WebSocket (ws) |
| **密码加密** | bcryptjs |
| **单词验证** | Free Dictionary API |

### 2.2 架构图

```
┌─────────────────────────────────────────────────────────────┐
│                        客户端 (Browser)                      │
├─────────────────────────────────────────────────────────────┤
│  Pages (src/app/)                                           │
│  ├── game          - 游戏主页面                              │
│  ├── multiplayer   - 多人对战                                │
│  ├── challenge     - 限时挑战                                │
│  ├── daily-challenge - 每日挑战                              │
│  ├── vocabulary    - 单词本                                  │
│  ├── review        - 复习系统                                │
│  ├── profile       - 学习中心                                │
│  └── ...                                                    │
├─────────────────────────────────────────────────────────────┤
│  Components (src/components/ui/)                            │
│  └── shadcn/ui 组件库                                       │
├─────────────────────────────────────────────────────────────┤
│  Hooks (src/hooks/)                                         │
│  └── useSound - 音效系统                                    │
└───────────────────────────┬─────────────────────────────────┘
                            │
         ┌──────────────────┼──────────────────┐
         │ HTTP             │ WebSocket        │
         ▼                  ▼                  ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  API Routes     │  │  WS Handlers    │  │  External API   │
│  (src/app/api/) │  │  (src/ws-*)     │  │                 │
├─────────────────┤  ├─────────────────┤  ├─────────────────┤
│  /auth/*        │  │  /ws/multiplayer│  │  Free Dict API  │
│  /user/*        │  │                 │  │  (单词验证)      │
│  /game/*        │  │                 │  │                 │
│  /challenge/*   │  │                 │  │                 │
│  /dictionary    │  │                 │  │                 │
└────────┬────────┘  └────────┬────────┘  └─────────────────┘
         │                    │
         └──────────┬─────────┘
                    ▼
         ┌─────────────────────┐
         │   Custom Server     │
         │   (src/server.ts)   │
         │   HTTP + WS :5000   │
         └──────────┬──────────┘
                    │
         ┌──────────▼──────────┐
         │    Supabase         │
         │    (PostgreSQL)     │
         └─────────────────────┘
```

---

## 3. 目录结构

```
.
├── .coze                       # 项目配置文件（构建和运行）
├── scripts/                    # 构建与启动脚本
│   ├── build.sh                # 构建脚本
│   ├── dev.sh                  # 开发环境启动脚本
│   ├── prepare.sh              # 预处理脚本
│   └── start.sh                # 生产环境启动脚本
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── page.tsx            # 首页/登录
│   │   ├── layout.tsx          # 根布局
│   │   ├── globals.css         # 全局样式
│   │   ├── game/               # 游戏页面
│   │   │   ├── page.tsx        # 游戏主页面
│   │   │   └── history/        # 游戏历史
│   │   ├── multiplayer/        # 多人对战
│   │   ├── challenge/          # 限时挑战
│   │   ├── daily-challenge/    # 每日挑战
│   │   ├── lobby/              # 游戏大厅
│   │   ├── profile/            # 学习中心
│   │   ├── vocabulary/         # 单词本
│   │   ├── review/             # 复习系统
│   │   ├── leaderboard/        # 排行榜
│   │   ├── achievements/       # 成就系统
│   │   ├── checkin/            # 每日签到
│   │   ├── report/             # 学习报告
│   │   ├── settings/           # 设置
│   │   ├── result/             # 结果页面
│   │   └── api/                # API 路由
│   │       ├── auth/           # 认证 API
│   │       ├── user/           # 用户 API
│   │       ├── game/           # 游戏 API
│   │       ├── challenge/      # 挑战 API
│   │       ├── dictionary/     # 词典 API
│   │       ├── letters/        # 字母牌 API
│   │       ├── leaderboard/    # 排行榜 API
│   │       ├── achievements/   # 成就 API
│   │       ├── checkin/        # 签到 API
│   │       └── daily-challenge/# 每日挑战 API
│   ├── components/             # React 组件
│   │   └── ui/                 # shadcn/ui 组件库
│   ├── hooks/                  # 自定义 Hooks
│   │   └── useSound.ts         # 音效系统
│   ├── lib/                    # 工具库
│   │   ├── utils.ts            # 通用工具函数
│   │   ├── types/              # 类型定义
│   │   │   ├── game.ts         # 游戏类型
│   │   │   └── index.ts        # 导出
│   │   ├── ai-opponent.ts      # AI 对手逻辑
│   │   ├── ws-client.ts        # WebSocket 客户端
│   │   └── ws-types.ts         # WebSocket 类型
│   ├── ws-handlers/            # WebSocket 处理器
│   │   └── multiplayer.ts      # 多人对战处理器
│   ├── storage/database/       # 数据库相关
│   │   ├── supabase-client.ts  # Supabase 客户端
│   │   ├── init-letters.ts     # 字母牌配置
│   │   ├── init-challenge.sql  # 挑战表 DDL
│   │   └── init-daily-challenge.sql # 每日挑战表 DDL
│   └── server.ts               # 自定义服务器入口
├── public/                     # 静态资源
├── next.config.ts              # Next.js 配置
├── package.json                # 项目依赖
└── tsconfig.json               # TypeScript 配置
```

---

## 4. 核心功能

### 4.1 游戏模式

| 模式 | 路由 | 描述 |
|------|------|------|
| AI对战 | `/game` | 与 AI 对手对战，支持三种难度 |
| 限时挑战 | `/challenge` | 60秒挑战和无尽模式 |
| 每日挑战 | `/daily-challenge` | 每日固定字母池，全球排行 |
| 多人对战 | `/multiplayer` | 2-4人实时在线对战 |

### 4.2 学习系统

| 功能 | 路由 | 描述 |
|------|------|------|
| 单词本 | `/vocabulary` | 学习记录管理 |
| 复习系统 | `/review` | 闪卡复习模式 |
| 学习中心 | `/profile` | 统计数据、趋势分析 |
| 学习报告 | `/report` | 周期性学习报告 |

### 4.3 辅助功能

| 功能 | 路由 | 描述 |
|------|------|------|
| 排行榜 | `/leaderboard` | 全局排名展示 |
| 成就系统 | `/achievements` | 游戏成就解锁 |
| 每日签到 | `/checkin` | 积分奖励系统 |
| 设置 | `/settings` | 游戏偏好设置 |
| 游戏大厅 | `/lobby` | 模式选择入口 |

---

## 5. 游戏设计

### 5.1 基础配置

| 配置项 | 数值 |
|--------|------|
| 总轮次 | 10 轮 |
| 初始手牌数 | 6 张 |
| 最大手牌数 | 12 张 |
| 初始思考时间 | 20 秒 |
| 每轮增加时间 | +5 秒 |
| 最大思考时间 | 50 秒（第7轮后封顶）|
| 万能牌数量 | 4 张 |

### 5.2 思考时间计算

```
第N轮思考时间 = min(20 + (N-1) * 5, 50) 秒
```

| 轮次 | 思考时间 |
|------|----------|
| 第1轮 | 20秒 |
| 第2轮 | 25秒 |
| 第3轮 | 30秒 |
| 第4轮 | 35秒 |
| 第5轮 | 40秒 |
| 第6轮 | 45秒 |
| 第7-10轮 | 50秒 |

### 5.3 手牌数量计算

```
第N轮手牌上限 = min(6 + (N-1), 12) 张
```

| 轮次 | 手牌上限 |
|------|----------|
| 第1轮 | 6张 |
| 第2轮 | 7张 |
| 第3轮 | 8张 |
| 第4轮 | 9张 |
| 第5轮 | 10张 |
| 第6轮 | 11张 |
| 第7-10轮 | 12张 |

### 5.4 字母牌系统

#### 字母牌分布（共162张）

**元音字母（1分，共52张）**

| 字母 | 数量 | 得分 |
|------|------|------|
| A | 12 | 1 |
| E | 12 | 1 |
| I | 10 | 1 |
| O | 10 | 1 |
| U | 8 | 1 |

**高频辅音（2分，共48张）**

| 字母 | 数量 | 得分 |
|------|------|------|
| T | 10 | 2 |
| N | 10 | 2 |
| R | 8 | 2 |
| S | 8 | 2 |
| L | 6 | 2 |
| C | 6 | 2 |

**中频辅音（3分，共44张）**

| 字母 | 数量 | 得分 |
|------|------|------|
| D | 6 | 3 |
| P | 6 | 3 |
| M | 6 | 3 |
| H | 5 | 3 |
| G | 5 | 3 |
| B | 4 | 3 |
| W | 4 | 3 |
| Y | 4 | 3 |
| F | 4 | 3 |

**低频辅音（4-5分，共14张）**

| 字母 | 数量 | 得分 |
|------|------|------|
| K | 3 | 4 |
| V | 3 | 4 |
| X | 2 | 5 |
| Z | 2 | 5 |
| J | 2 | 5 |
| Q | 2 | 5 |

**万能牌（3分，共4张）**

| 字母 | 数量 | 得分 |
|------|------|------|
| ★ | 4 | 3 |

### 5.5 万能牌规则

- 万能牌可以替代任意字母
- 玩家使用万能牌时，需要选择它代表的字母
- 万能牌固定得分为3分

### 5.6 得分计算

```
单词得分 = 单词中所有字母得分之和
```

**示例：**
- "CAT" = C(2) + A(1) + T(2) = 5分
- "QUIZ" = Q(5) + U(1) + I(1) + Z(5) = 12分
- "QU★CK" (使用万能牌替代I) = Q(5) + U(1) + ★(3) + C(2) + K(4) = 15分

### 5.7 排名规则

1. 按得分降序排列
2. 同分按提交时间升序排列（先提交者优先）

### 5.8 轮次转换规则

#### 轮次结束条件

**所有玩家提交后立即结束倒计时**：当所有玩家都提交单词后，倒计时立即结束，进入评分环节。

#### 手牌更新规则

1. **移除已使用字母牌**：无论单词是否有效，只要玩家提交了单词，就移除对应数量的字母牌
   - 有效单词：移除单词长度对应的字母牌，获得得分
   - 无效单词：移除单词长度对应的字母牌，得分为0
   - 未提交：不移除字母牌

2. **发新牌**：
   - 如果手牌数低于当前轮次的手牌上限，从字母池发新牌补齐
   - 如果手牌数超过上限，随机替换3张牌
   - 如果字母池耗尽，无法发新牌

3. **发牌顺序**：按上轮排名顺序发牌（排名靠前者先发）

### 5.9 AI 难度分级

| 难度 | 词库范围 | 思考时间 |
|------|----------|----------|
| 简单 (easy) | 简单词库 | 8-15秒 |
| 中等 (medium) | 中等词库 | 5-10秒 |
| 困难 (hard) | 全部词库 | 2-5秒 |

#### AI 选词策略

1. 扫描词库，找出当前手牌能拼出的所有单词
2. 根据难度选择策略：
   - 简单：偏好短词，较少使用万能牌
   - 中等：平衡得分和长度
   - 困难：优先选择得分最高的词
3. 如果无法拼写任何单词，提交空单词（得0分）

---

## 6. 数据库设计

### 6.1 用户表 (users)

```sql
CREATE TABLE users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  age INTEGER,
  grade INTEGER NOT NULL,
  real_grade INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### 6.2 游戏记录表 (game_records)

```sql
CREATE TABLE game_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL DEFAULT 0,
  rank INTEGER NOT NULL,
  total_rounds INTEGER NOT NULL DEFAULT 10,
  words_spelled TEXT[] DEFAULT '{}',
  played_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_game_records_user ON game_records(user_id);
CREATE INDEX idx_game_records_score ON game_records(score DESC);
```

### 6.3 限时挑战记录表 (challenge_records)

```sql
CREATE TABLE challenge_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_type VARCHAR(20) NOT NULL, -- 'time-attack' | 'endless'
  score INTEGER NOT NULL DEFAULT 0,
  words_count INTEGER NOT NULL DEFAULT 0,
  words TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_challenge_records_type_score ON challenge_records(challenge_type, score DESC);
CREATE INDEX idx_challenge_records_user_type ON challenge_records(user_id, challenge_type);
```

### 6.4 每日挑战记录表 (daily_challenges)

```sql
CREATE TABLE daily_challenges (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_date DATE NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  words_count INTEGER NOT NULL DEFAULT 0,
  words TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, challenge_date)
);

CREATE INDEX idx_daily_challenges_date_score ON daily_challenges(challenge_date, score DESC);
CREATE INDEX idx_daily_challenges_user_date ON daily_challenges(user_id, challenge_date);
```

### 6.5 用户单词状态表 (user_word_status)

```sql
CREATE TABLE user_word_status (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  word VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'unlearned', -- 'unlearned' | 'learned' | 'mastered'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, word)
);

CREATE INDEX idx_user_word_status_user ON user_word_status(user_id);
CREATE INDEX idx_user_word_status_status ON user_word_status(user_id, status);
```

### 6.6 签到记录表 (checkins)

```sql
CREATE TABLE checkins (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  checkin_date DATE NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, checkin_date)
);
```

### 6.7 成就表 (achievements)

```sql
CREATE TABLE achievements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_type VARCHAR(50) NOT NULL,
  unlocked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, achievement_type)
);
```

---

## 7. API 接口文档

### 7.1 认证接口

#### 用户注册

```
POST /api/auth/register
```

**请求体：**
```json
{
  "username": "string (2-50字符)",
  "password": "string (至少6字符)",
  "grade": 1-12,
  "age": 6-18
}
```

**响应：**
```json
{
  "success": true,
  "user": {
    "id": "uuid",
    "username": "string",
    "grade": 1-12,
    "realGrade": 1-12,
    "createdAt": "timestamp"
  }
}
```

**错误响应：**
```json
{
  "error": "用户名已存在" | "缺少必填参数" | "密码长度至少6个字符"
}
```

#### 用户登录

```
POST /api/auth/login
```

**请求体：**
```json
{
  "username": "string",
  "password": "string"
}
```

**响应：**
```json
{
  "success": true,
  "user": {
    "id": "uuid",
    "username": "string",
    "grade": 1-12,
    "realGrade": 1-12
  }
}
```

---

### 7.2 用户接口

#### 获取用户统计

```
GET /api/user/stats?userId={userId}
```

**响应：**
```json
{
  "success": true,
  "stats": {
    "games": {
      "total": 10,
      "totalScore": 500,
      "averageScore": 50,
      "rankCounts": {
        "first": 3,
        "second": 2,
        "third": 1,
        "other": 4
      },
      "trend": "up" | "down" | "stable"
    },
    "words": {
      "total": 100,
      "mastered": 50,
      "learned": 30,
      "unlearned": 20,
      "masteryProgress": 50
    },
    "recentGames": [
      {
        "game": 1,
        "score": 80,
        "rank": 1,
        "rounds": 10,
        "wordsCount": 8,
        "playedAt": "timestamp"
      }
    ]
  }
}
```

#### 获取用户单词列表

```
GET /api/user/words?userId={userId}&status={status}
```

**查询参数：**
- `userId` (必填): 用户ID
- `status` (可选): 筛选状态 `unlearned` | `learned` | `mastered`

**响应：**
```json
{
  "success": true,
  "words": [
    {
      "word": "example",
      "status": "learned",
      "phonetic": "/ɪɡˈzæmpəl/",
      "meanings": [...]
    }
  ],
  "stats": {
    "total": 100,
    "mastered": 50,
    "learned": 30,
    "unlearned": 20
  }
}
```

#### 删除用户单词

```
DELETE /api/user/words/delete
```

**请求体：**
```json
{
  "userId": "uuid",
  "word": "example"
}
```

#### 更新用户设置

```
POST /api/user/settings
```

**请求体：**
```json
{
  "userId": "uuid",
  "settings": {
    "soundEnabled": true,
    "defaultDifficulty": "medium"
  }
}
```

#### 获取学习报告

```
GET /api/user/report?userId={userId}&period={period}
```

**查询参数：**
- `userId` (必填): 用户ID
- `period` (可选): 时间周期 `week` | `month` (默认: `week`)

---

### 7.3 游戏接口

#### 创建游戏

```
POST /api/game/create
```

**请求体：**
```json
{
  "userId": "uuid",
  "difficulty": "easy" | "medium" | "hard"
}
```

**响应：**
```json
{
  "success": true,
  "gameId": "uuid",
  "letterPool": ["A", "B", "C", ...],
  "playerHand": [...],
  "aiHand": [...]
}
```

#### 保存游戏记录

```
POST /api/game/save
```

**请求体：**
```json
{
  "userId": "uuid",
  "score": 100,
  "rank": 1,
  "totalRounds": 10,
  "words": ["CAT", "DOG", "BIRD"]
}
```

#### 获取游戏历史

```
GET /api/game/history?userId={userId}&limit={limit}
```

**查询参数：**
- `userId` (必填): 用户ID
- `limit` (可选): 返回条数 (默认: 20)

**响应：**
```json
{
  "success": true,
  "games": [
    {
      "id": "uuid",
      "score": 100,
      "rank": 1,
      "totalRounds": 10,
      "wordsSpelled": ["CAT", "DOG"],
      "playedAt": "timestamp"
    }
  ]
}
```

#### 获取游戏详情

```
GET /api/game/detail?id={gameId}
```

---

### 7.4 词典接口

#### 查询单词

```
GET /api/dictionary?word={word}
```

**响应（单词有效）：**
```json
{
  "success": true,
  "valid": true,
  "word": "example",
  "phonetic": "/ɪɡˈzæmpəl/",
  "meanings": [
    {
      "partOfSpeech": "noun",
      "definitions": [
        {
          "definition": "a thing characteristic of its kind",
          "example": "this is an example"
        }
      ]
    }
  ]
}
```

**响应（单词无效）：**
```json
{
  "success": false,
  "valid": false,
  "word": "xyzabc",
  "error": "单词不存在"
}
```

---

### 7.5 挑战接口

#### 保存挑战记录

```
POST /api/challenge/save
```

**请求体：**
```json
{
  "userId": "uuid",
  "challengeType": "time-attack" | "endless",
  "score": 100,
  "wordsCount": 10,
  "words": ["CAT", "DOG"]
}
```

#### 获取排行榜

```
GET /api/challenge/leaderboard?type={type}&limit={limit}
```

**查询参数：**
- `type` (必填): 挑战类型 `time-attack` | `endless`
- `limit` (可选): 返回条数 (默认: 10)

**响应：**
```json
{
  "success": true,
  "leaderboard": [
    {
      "rank": 1,
      "userId": "uuid",
      "username": "player1",
      "score": 200,
      "wordsCount": 15
    }
  ]
}
```

---

### 7.6 每日挑战接口

#### 获取每日挑战

```
GET /api/daily-challenge?date={date}
```

**查询参数：**
- `date` (可选): 日期 (格式: YYYY-MM-DD，默认: 今天)

**响应：**
```json
{
  "success": true,
  "date": "2024-01-15",
  "letters": ["A", "B", "C", "D", "E", "F"],
  "completed": false,
  "bestScore": null
}
```

#### 提交每日挑战

```
POST /api/daily-challenge
```

**请求体：**
```json
{
  "userId": "uuid",
  "date": "2024-01-15",
  "score": 100,
  "words": ["CAT", "DOG"]
}
```

---

### 7.7 字母牌接口

#### 获取字母牌配置

```
GET /api/letters/init
```

**响应：**
```json
{
  "success": true,
  "letters": [
    { "letter": "A", "score": 1, "count": 12 },
    { "letter": "E", "score": 1, "count": 12 },
    ...
  ],
  "totalCount": 162
}
```

#### 获取随机字母牌

```
GET /api/letters?count={count}
```

**查询参数：**
- `count` (可选): 获取数量 (默认: 6)

---

### 7.8 排行榜接口

#### 获取全局排行榜

```
GET /api/leaderboard?type={type}&limit={limit}
```

**查询参数：**
- `type` (可选): 排行类型 `total` | `daily` | `weekly` (默认: `total`)
- `limit` (可选): 返回条数 (默认: 10)

---

### 7.9 签到接口

#### 每日签到

```
POST /api/checkin
```

**请求体：**
```json
{
  "userId": "uuid"
}
```

**响应：**
```json
{
  "success": true,
  "points": 10,
  "streak": 5,
  "message": "签到成功！连续签到5天"
}
```

#### 获取签到状态

```
GET /api/checkin?userId={userId}
```

---

### 7.10 成就接口

#### 获取用户成就

```
GET /api/achievements?userId={userId}
```

**响应：**
```json
{
  "success": true,
  "achievements": [
    {
      "type": "first_win",
      "name": "首次胜利",
      "description": "赢得第一场游戏",
      "unlockedAt": "timestamp"
    }
  ],
  "lockedAchievements": [
    {
      "type": "word_master",
      "name": "单词大师",
      "description": "掌握100个单词",
      "progress": 50,
      "target": 100
    }
  ]
}
```

---

## 8. WebSocket 协议

### 8.1 连接地址

```
ws(s)://{host}/ws/multiplayer
```

- 开发环境: `ws://localhost:5000/ws/multiplayer`
- 生产环境: `wss://{domain}/ws/multiplayer`

### 8.2 消息格式

所有消息采用 JSON 格式：

```typescript
interface WsMessage<T = unknown> {
  type: string;
  payload: T;
}
```

### 8.3 心跳机制

客户端每 30 秒发送一次心跳：

```json
// 客户端 → 服务器
{ "type": "ping", "payload": null }

// 服务器 → 客户端
{ "type": "pong", "payload": null }
```

### 8.4 消息类型

#### 客户端 → 服务器

| 类型 | 描述 | Payload |
|------|------|---------|
| `ping` | 心跳 | `null` |
| `join-room` | 加入/创建房间 | `JoinRoomPayload` |
| `leave-room` | 离开房间 | `LeaveRoomPayload` |
| `player-ready` | 准备/取消准备 | `PlayerReadyPayload` |
| `game-start` | 开始游戏（房主） | `GameStartPayload` |
| `submit-word` | 提交单词 | `SubmitWordPayload` |
| `chat-message` | 发送聊天 | `ChatMessagePayload` |

#### 服务器 → 客户端

| 类型 | 描述 | Payload |
|------|------|---------|
| `pong` | 心跳响应 | `null` |
| `room-update` | 房间状态更新 | `RoomUpdatePayload` |
| `game-start` | 游戏开始 | `GameStartPayload` |
| `round-result` | 轮次结果 | `RoundResultPayload` |
| `game-end` | 游戏结束 | `GameEndPayload` |
| `chat-message` | 聊天消息 | `ChatMessagePayload` |
| `error` | 错误消息 | `ErrorPayload` |

### 8.5 Payload 详细定义

#### JoinRoomPayload

```typescript
interface JoinRoomPayload {
  roomId?: string;      // 可选，指定房间ID则加入该房间
  userId: string;       // 用户ID
  username: string;     // 用户名
  grade: number;        // 年级
}
```

#### LeaveRoomPayload

```typescript
interface LeaveRoomPayload {
  roomId: string;       // 房间ID
  userId: string;       // 用户ID
}
```

#### PlayerReadyPayload

```typescript
interface PlayerReadyPayload {
  roomId: string;       // 房间ID
  userId: string;       // 用户ID
  ready: boolean;       // 准备状态
}
```

#### SubmitWordPayload

```typescript
interface SubmitWordPayload {
  roomId: string;       // 房间ID
  userId: string;       // 用户ID
  word: string;         // 提交的单词
}
```

#### ChatMessagePayload

```typescript
interface ChatMessagePayload {
  roomId: string;       // 房间ID
  userId: string;       // 用户ID
  username: string;     // 用户名
  message: string;      // 消息内容
}
```

#### RoomUpdatePayload

```typescript
interface RoomUpdatePayload {
  room: Room;           // 房间完整信息
}
```

#### RoundResultPayload

```typescript
interface RoundResultPayload {
  roundNumber: number;  // 轮次
  rankings: Array<{
    playerId: string;
    playerName: string;
    word: string;
    score: number;
    rank: number;
  }>;
}
```

#### GameEndPayload

```typescript
interface GameEndPayload {
  rankings: Array<{
    playerId: string;
    playerName: string;
    score: number;
    rank: number;
  }>;
}
```

#### ErrorPayload

```typescript
interface ErrorPayload {
  message: string;      // 错误信息
}
```

### 8.6 数据结构

#### Room

```typescript
interface Room {
  id: string;                    // 房间ID
  hostId: string;                // 房主ID
  players: Player[];             // 玩家列表
  status: 'waiting' | 'playing' | 'finished';  // 房间状态
  currentRound: number;          // 当前轮次
  totalRounds: number;           // 总轮次
  letterPool: string[];          // 字母池
  createdAt: number;             // 创建时间戳
}
```

#### Player (WebSocket)

```typescript
interface Player {
  id: string;                    // 玩家ID
  username: string;              // 用户名
  grade: number;                 // 年级
  isReady: boolean;              // 准备状态
  hand: LetterTile[];            // 手牌
  score: number;                 // 总得分
  currentWord: string | null;    // 当前提交的单词
  submittedAt: number | null;    // 提交时间戳
}
```

#### LetterTile

```typescript
interface LetterTile {
  id: string;                    // 字母牌唯一ID
  letter: string;                // 字母
  score: number;                 // 得分
  isWildcard: boolean;           // 是否为万能牌
  wildcardChar?: string;         // 万能牌替代的字母
}
```

### 8.7 通信流程示例

#### 1. 玩家加入房间

```json
// 客户端 → 服务器
{
  "type": "join-room",
  "payload": {
    "userId": "user-123",
    "username": "Player1",
    "grade": 5
  }
}

// 服务器 → 房间所有玩家
{
  "type": "room-update",
  "payload": {
    "room": {
      "id": "room-abc",
      "hostId": "user-123",
      "players": [
        {
          "id": "user-123",
          "username": "Player1",
          "grade": 5,
          "isReady": true,
          "hand": [...],
          "score": 0,
          "currentWord": null,
          "submittedAt": null
        }
      ],
      "status": "waiting",
      "currentRound": 0,
      "totalRounds": 10,
      "letterPool": [...],
      "createdAt": 1705312800000
    }
  }
}
```

#### 2. 玩家准备并开始游戏

```json
// 客户端 → 服务器 (玩家准备)
{
  "type": "player-ready",
  "payload": {
    "roomId": "room-abc",
    "userId": "user-456",
    "ready": true
  }
}

// 客户端 → 服务器 (房主开始游戏)
{
  "type": "game-start",
  "payload": {
    "roomId": "room-abc"
  }
}

// 服务器 → 房间所有玩家
{
  "type": "game-start",
  "payload": {
    "room": { ... }
  }
}
```

#### 3. 提交单词

```json
// 客户端 → 服务器
{
  "type": "submit-word",
  "payload": {
    "roomId": "room-abc",
    "userId": "user-123",
    "word": "CAT"
  }
}

// 服务器 → 房间所有玩家 (所有玩家提交后)
{
  "type": "round-result",
  "payload": {
    "roundNumber": 1,
    "rankings": [
      {
        "playerId": "user-123",
        "playerName": "Player1",
        "word": "CAT",
        "score": 5,
        "rank": 1
      },
      {
        "playerId": "user-456",
        "playerName": "Player2",
        "word": "DOG",
        "score": 5,
        "rank": 2
      }
    ]
  }
}
```

#### 4. 游戏结束

```json
// 服务器 → 房间所有玩家
{
  "type": "game-end",
  "payload": {
    "rankings": [
      {
        "playerId": "user-123",
        "playerName": "Player1",
        "score": 150,
        "rank": 1
      },
      {
        "playerId": "user-456",
        "playerName": "Player2",
        "score": 120,
        "rank": 2
      }
    ]
  }
}
```

---

## 9. 类型定义

### 9.1 游戏核心类型

```typescript
// src/lib/types/game.ts

export interface Player {
  id: string;
  username: string;
  grade: number;
  isAI: boolean;
  hand: LetterTile[];
  score: number;
  currentWord: string | null;
  submittedAt: number | null;
  aiDifficulty?: 'easy' | 'medium' | 'hard';
}

export interface LetterTile {
  id: string;
  letter: string;
  score: number;
  isWildcard: boolean;
  wildcardChar?: string;
}

export interface GameRound {
  roundNumber: number;
  timeLimit: number;
  playerSubmissions: PlayerSubmission[];
  rankings: PlayerRanking[];
}

export interface PlayerSubmission {
  playerId: string;
  word: string | null;
  score: number;
  submittedAt: number;
  isValid: boolean;
}

export interface PlayerRanking {
  playerId: string;
  rank: number;
  score: number;
}

export interface GameState {
  gameId: string;
  status: 'waiting' | 'playing' | 'round_end' | 'finished';
  currentRound: number;
  totalRounds: number;
  players: Player[];
  letterPool: string[];
  rounds: GameRound[];
  startTime: number;
  roundStartTime: number;
  timeRemaining: number;
}

export interface GameConfig {
  totalRounds: number;
  initialHandSize: number;
  maxHandSize: number;
  initialTimeLimit: number;
  timeIncrementPerRound: number;
  maxTimeLimit: number;
  wildcardCount: number;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  totalRounds: 10,
  initialHandSize: 6,
  maxHandSize: 12,
  initialTimeLimit: 20,
  timeIncrementPerRound: 5,
  maxTimeLimit: 50,
  wildcardCount: 4,
};

// 计算第N轮的思考时间
export const calculateTimeLimit = (round: number, config: GameConfig = DEFAULT_GAME_CONFIG): number => {
  const time = config.initialTimeLimit + (round - 1) * config.timeIncrementPerRound;
  return Math.min(time, config.maxTimeLimit);
};

// 计算第N轮的手牌上限
export const calculateHandSize = (round: number, config: GameConfig = DEFAULT_GAME_CONFIG): number => {
  const size = config.initialHandSize + (round - 1);
  return Math.min(size, config.maxHandSize);
};
```

### 9.2 字母牌配置类型

```typescript
// src/storage/database/init-letters.ts

export interface LetterConfig {
  letter: string;
  score: number;
  count: number;
  category: 'vowel' | 'high_freq' | 'mid_freq' | 'low_freq' | 'wildcard';
}

export const LETTERS_CONFIG: LetterConfig[] = [
  // 元音 (1分)
  { letter: 'A', score: 1, count: 12, category: 'vowel' },
  { letter: 'E', score: 1, count: 12, category: 'vowel' },
  { letter: 'I', score: 1, count: 10, category: 'vowel' },
  { letter: 'O', score: 1, count: 10, category: 'vowel' },
  { letter: 'U', score: 1, count: 8, category: 'vowel' },
  
  // 高频辅音 (2分)
  { letter: 'T', score: 2, count: 10, category: 'high_freq' },
  { letter: 'N', score: 2, count: 10, category: 'high_freq' },
  { letter: 'R', score: 2, count: 8, category: 'high_freq' },
  { letter: 'S', score: 2, count: 8, category: 'high_freq' },
  { letter: 'L', score: 2, count: 6, category: 'high_freq' },
  { letter: 'C', score: 2, count: 6, category: 'high_freq' },
  
  // 中频辅音 (3分)
  { letter: 'D', score: 3, count: 6, category: 'mid_freq' },
  { letter: 'P', score: 3, count: 6, category: 'mid_freq' },
  { letter: 'M', score: 3, count: 6, category: 'mid_freq' },
  { letter: 'H', score: 3, count: 5, category: 'mid_freq' },
  { letter: 'G', score: 3, count: 5, category: 'mid_freq' },
  { letter: 'B', score: 3, count: 4, category: 'mid_freq' },
  { letter: 'W', score: 3, count: 4, category: 'mid_freq' },
  { letter: 'Y', score: 3, count: 4, category: 'mid_freq' },
  { letter: 'F', score: 3, count: 4, category: 'mid_freq' },
  
  // 低频辅音 (4-5分)
  { letter: 'K', score: 4, count: 3, category: 'low_freq' },
  { letter: 'V', score: 4, count: 3, category: 'low_freq' },
  { letter: 'X', score: 5, count: 2, category: 'low_freq' },
  { letter: 'Z', score: 5, count: 2, category: 'low_freq' },
  { letter: 'J', score: 5, count: 2, category: 'low_freq' },
  { letter: 'Q', score: 5, count: 2, category: 'low_freq' },
  
  // 万能牌 (3分)
  { letter: '★', score: 3, count: 4, category: 'wildcard' },
];

// 获取总分
export const getTotalLetterCount = (): number => {
  return LETTERS_CONFIG.reduce((sum, letter) => sum + letter.count, 0);
};

// 创建字母池（用于发牌）
export const createLetterPool = (): string[] => {
  const pool: string[] = [];
  LETTERS_CONFIG.forEach(config => {
    for (let i = 0; i < config.count; i++) {
      pool.push(config.letter);
    }
  });
  return pool;
};

// 洗牌
export const shuffleArray = <T>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

// 获取字母得分
export const getLetterScore = (letter: string): number => {
  const config = LETTERS_CONFIG.find(l => l.letter === letter);
  return config?.score ?? 0;
};

// 计算单词得分
export const calculateWordScore = (word: string): number => {
  let score = 0;
  const upperWord = word.toUpperCase();
  
  for (let i = 0; i < upperWord.length; i++) {
    const char = upperWord[i];
    if (char === '★') {
      score += 3;
    } else {
      score += getLetterScore(char);
    }
  }
  
  return score;
};
```

### 9.3 WebSocket 类型

```typescript
// src/lib/ws-types.ts

export interface WsMessage<T = unknown> {
  type: string;
  payload: T;
}

export type MultiplayerMessageType =
  | 'ping'
  | 'pong'
  | 'join-room'
  | 'leave-room'
  | 'room-update'
  | 'game-start'
  | 'submit-word'
  | 'round-result'
  | 'game-end'
  | 'player-ready'
  | 'chat-message'
  | 'error';

export interface Room {
  id: string;
  hostId: string;
  players: Player[];
  status: 'waiting' | 'playing' | 'finished';
  currentRound: number;
  totalRounds: number;
  letterPool: string[];
  createdAt: number;
}

export interface Player {
  id: string;
  username: string;
  grade: number;
  isReady: boolean;
  hand: LetterTile[];
  score: number;
  currentWord: string | null;
  submittedAt: number | null;
}

export interface LetterTile {
  id: string;
  letter: string;
  score: number;
  isWildcard: boolean;
  wildcardChar?: string;
}

// Payload 类型定义
export interface JoinRoomPayload {
  roomId?: string;
  userId: string;
  username: string;
  grade: number;
}

export interface LeaveRoomPayload {
  roomId: string;
  userId: string;
}

export interface SubmitWordPayload {
  roomId: string;
  userId: string;
  word: string;
}

export interface PlayerReadyPayload {
  roomId: string;
  userId: string;
  ready: boolean;
}

export interface ChatMessagePayload {
  roomId: string;
  userId: string;
  username: string;
  message: string;
}

export interface RoomUpdatePayload {
  room: Room;
}

export interface GameStartPayload {
  room: Room;
}

export interface RoundResultPayload {
  roundNumber: number;
  rankings: Array<{
    playerId: string;
    playerName: string;
    word: string;
    score: number;
    rank: number;
  }>;
}

export interface GameEndPayload {
  rankings: Array<{
    playerId: string;
    playerName: string;
    score: number;
    rank: number;
  }>;
}

export interface ErrorPayload {
  message: string;
}
```

---

## 10. 开发指南

### 10.1 环境要求

- Node.js 20+
- pnpm 9+

### 10.2 开发命令

```bash
# 安装依赖
pnpm install

# 启动开发服务器（支持热更新）
coze dev

# 或使用自定义脚本
./scripts/dev.sh

# 类型检查
npx tsc --noEmit

# 构建生产版本
coze build

# 或使用自定义脚本
./scripts/build.sh

# 启动生产服务器
coze start

# 或使用自定义脚本
./scripts/start.sh
```

### 10.3 包管理规范

**仅允许使用 pnpm**，严禁使用 npm 或 yarn：

```bash
# ✅ 正确
pnpm add package-name
pnpm add -D package-name
pnpm install

# ❌ 禁止
npm install
yarn add
```

### 10.4 UI 组件规范

项目预装 shadcn/ui 组件库，开发时应优先使用：

```tsx
// ✅ 推荐：使用 shadcn 基础组件
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

export default function MyComponent() {
  return (
    <Card>
      <CardHeader>标题</CardHeader>
      <CardContent>
        <Input placeholder="输入内容" />
        <Button>提交</Button>
      </CardContent>
    </Card>
  );
}
```

**可用的 shadcn 组件：**

- 表单：`button`, `input`, `textarea`, `select`, `checkbox`, `radio-group`, `switch`, `slider`
- 布局：`card`, `separator`, `tabs`, `accordion`, `collapsible`, `scroll-area`
- 反馈：`alert`, `alert-dialog`, `dialog`, `toast`, `sonner`, `progress`
- 导航：`dropdown-menu`, `menubar`, `navigation-menu`, `context-menu`
- 数据展示：`table`, `avatar`, `badge`, `hover-card`, `tooltip`, `popover`

### 10.5 状态管理

| 数据类型 | 存储位置 | 说明 |
|---------|---------|------|
| 游戏状态 | `sessionStorage` | 当前游戏进行中的数据 |
| 用户信息 | `localStorage` | 登录状态、用户偏好 |
| 历史记录 | `Supabase` | 持久化游戏历史 |
| 单词本 | `Supabase` | 用户学习记录 |

### 10.6 代码规范

- 使用 **TypeScript 5** 进行类型安全开发
- 使用 **`@/` 路径别名** 导入模块
- 遵循 **Next.js App Router 规范**
- 正确区分服务端/客户端组件（`'use client'`）
- **Hydration 错误预防**：严禁在 JSX 渲染逻辑中直接使用 `typeof window`、`Date.now()`、`Math.random()` 等动态数据

### 10.7 目录规范

```
src/
├── app/              # 页面和 API 路由
├── components/       # React 组件
│   └── ui/          # shadcn 组件（不要修改）
├── hooks/           # 自定义 Hooks
├── lib/             # 工具函数和类型
│   ├── utils.ts     # cn() 等工具
│   └── types/       # 类型定义
├── ws-handlers/     # WebSocket 处理器
└── storage/         # 数据存储相关
```

---

## 11. 部署说明

### 11.1 端口规范

- 服务监听端口：**5000**（由环境变量 `DEPLOY_RUN_PORT` 指定）
- HTTP 和 WebSocket 共用同一端口

### 11.2 环境变量

| 变量名 | 说明 | 示例值 |
|--------|------|--------|
| `COZE_WORKSPACE_PATH` | 项目工作目录 | `/workspace/projects/` |
| `COZE_PROJECT_DOMAIN_DEFAULT` | 对外访问域名 | `https://xxx.dev.coze.site` |
| `DEPLOY_RUN_PORT` | 服务监听端口 | `5000` |
| `COZE_PROJECT_ENV` | 环境类型 | `DEV` / `PROD` |

### 11.3 构建流程

```bash
# 1. 安装依赖
pnpm install --prefer-frozen-lockfile --prefer-offline

# 2. 构建 Next.js 项目
npx next build

# 3. 打包服务器
npx tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify

# 4. 启动服务
PORT=5000 node dist/server.js
```

### 11.4 自定义服务器

项目使用自定义 Next.js 服务器以支持 WebSocket：

```typescript
// src/server.ts
import { createServer } from 'http';
import next from 'next';
import { WebSocketServer } from 'ws';

const dev = process.env.COZE_PROJECT_ENV !== 'PROD';
const port = parseInt(process.env.DEPLOY_RUN_PORT || '5000');

const app = next({ dev, hostname: 'localhost', port });
const handle = app.getRequestHandler();

// WebSocket 路由注册
const wssMap = new Map<string, WebSocketServer>();

function registerWsEndpoint(path: string): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });
  wssMap.set(path, wss);
  return wss;
}

app.prepare().then(() => {
  // 注册多人对战 WebSocket 端点
  const { setupMultiplayerHandler } = require('./ws-handlers/multiplayer');
  setupMultiplayerHandler(registerWsEndpoint('/ws/multiplayer'));
  
  const server = createServer((req, res) => handle(req, res));
  
  // 处理 WebSocket 升级请求
  server.on('upgrade', (req, socket, head) => {
    const { pathname } = new URL(req.url!, `http://${req.headers.host}`);
    const wss = wssMap.get(pathname);
    if (wss) {
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
    }
  });
  
  server.listen(port);
});
```

### 11.5 脚本说明

| 脚本 | 文件 | 说明 |
|------|------|------|
| 开发启动 | `scripts/dev.sh` | 启动开发服务器，支持热更新 |
| 构建 | `scripts/build.sh` | 构建生产版本 |
| 生产启动 | `scripts/start.sh` | 启动生产服务器 |

---

## 更新日志

### v1.4.0 (当前版本)
- 新增多人在线对战功能
- 实现 WebSocket 实时通信
- 支持房间管理和匹配系统
- 新增聊天功能

### v1.3.0
- 新增单词本系统
- 新增复习系统
- 优化游戏音效
- 新增音效开关设置

### v1.2.0
- 新增用户学习中心
- 实现游戏记录自动保存
- 新增统计和趋势分析
- 新增得分趋势图表

### v1.1.0
- 优化游戏节奏（所有玩家提交后立即结束倒计时）
- 修复第五轮后游戏卡住问题
- 改进 AI 提交逻辑

### v1.0.0
- 初始版本发布
- 实现基础游戏玩法
- 实现用户认证系统
- 实现 AI 对手功能
- 支持三种 AI 难度

---

## 附录

### A. 外部依赖

| 包名 | 版本 | 用途 |
|------|------|------|
| `next` | 16.x | 框架 |
| `react` | 19.x | UI 库 |
| `typescript` | 5.x | 类型系统 |
| `tailwindcss` | 4.x | 样式框架 |
| `@radix-ui/*` | 各版本 | UI 原语 |
| `ws` | 8.x | WebSocket 服务端 |
| `bcryptjs` | 2.x | 密码加密 |
| `@supabase/supabase-js` | 2.x | 数据库客户端 |
| `zod` | 3.x | 数据验证 |
| `sonner` | 1.x | Toast 通知 |
| `lucide-react` | 0.x | 图标库 |

### B. API 端点汇总

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/api/auth/register` | 用户注册 |
| POST | `/api/auth/login` | 用户登录 |
| GET | `/api/user/stats` | 获取用户统计 |
| GET | `/api/user/words` | 获取单词列表 |
| DELETE | `/api/user/words/delete` | 删除单词 |
| POST | `/api/user/settings` | 更新设置 |
| GET | `/api/user/report` | 学习报告 |
| POST | `/api/game/create` | 创建游戏 |
| POST | `/api/game/save` | 保存游戏 |
| GET | `/api/game/history` | 游戏历史 |
| GET | `/api/game/detail` | 游戏详情 |
| GET | `/api/dictionary` | 查询单词 |
| POST | `/api/challenge/save` | 保存挑战 |
| GET | `/api/challenge/leaderboard` | 挑战排行 |
| GET | `/api/daily-challenge` | 获取每日挑战 |
| POST | `/api/daily-challenge` | 提交每日挑战 |
| GET | `/api/letters/init` | 字母配置 |
| GET | `/api/letters` | 获取字母牌 |
| GET | `/api/leaderboard` | 全局排行 |
| POST | `/api/checkin` | 每日签到 |
| GET | `/api/checkin` | 签到状态 |
| GET | `/api/achievements` | 用户成就 |

### C. WebSocket 端点

| 路径 | 描述 |
|------|------|
| `/ws/multiplayer` | 多人对战实时通信 |

---

*文档版本: v1.4.0*
*最后更新: 2024年*
