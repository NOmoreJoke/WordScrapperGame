import { pgTable, serial, varchar, integer, timestamp, text, jsonb, index, boolean } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createSchemaFactory } from "drizzle-zod";
import { z } from "zod";

// ============================================
// 系统健康检查表（保留，禁止删除）
// ============================================
export const healthCheck = pgTable("health_check", {
  id: serial().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

// ============================================
// 用户表
// ============================================
export const users = pgTable(
  "users",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    username: varchar("username", { length: 50 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    age: integer("age"),
    grade: integer("grade").notNull().default(1), // K1-K12 (1-12)
    realGrade: integer("real_grade").notNull().default(1), // 系统校准的真实水平年级
    gradeUpdatedAt: timestamp("grade_updated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("users_username_idx").on(table.username),
    index("users_grade_idx").on(table.grade),
  ]
);

// ============================================
// 字母牌配置表
// ============================================
export const letters = pgTable(
  "letters",
  {
    id: serial().notNull(),
    letter: varchar("letter", { length: 1 }).notNull().unique(),
    score: integer("score").notNull(),
    count: integer("count").notNull(),
    category: varchar("category", { length: 20 }).notNull(), // vowel, high_freq, mid_freq, low_freq, wildcard
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("letters_letter_idx").on(table.letter),
  ]
);

// ============================================
// 词库表（AI预处理）
// ============================================
export const wordBank = pgTable(
  "word_bank",
  {
    id: serial().notNull(),
    word: varchar("word", { length: 100 }).notNull(),
    gradeLevel: integer("grade_level").notNull(), // K1-K12 (1-12)，0表示全年级通用
    difficultyScore: integer("difficulty_score").notNull().default(1), // 难度评分 1-10
    category: varchar("category", { length: 50 }), // 分类标签（如：动物、食物、动词等）
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("word_bank_word_idx").on(table.word),
    index("word_bank_grade_idx").on(table.gradeLevel),
  ]
);

// ============================================
// 用户单词学习状态表
// ============================================
export const userWordStatus = pgTable(
  "user_word_status",
  {
    id: serial().notNull(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    word: varchar("word", { length: 100 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("unlearned"), // unlearned, learned, mastered
    gameScore: integer("game_score"), // 该单词在游戏中的得分
    learnedAt: timestamp("learned_at", { withTimezone: true }),
    masteredAt: timestamp("mastered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("user_word_status_user_idx").on(table.userId),
    index("user_word_status_word_idx").on(table.word),
    index("user_word_status_status_idx").on(table.status),
  ]
);

// ============================================
// 游戏记录表
// ============================================
export const gameRecords = pgTable(
  "game_records",
  {
    id: serial().notNull(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    score: integer("score").notNull().default(0),
    rank: integer("rank"),
    totalRounds: integer("total_rounds").notNull().default(10),
    wordsSpelled: jsonb("words_spelled").notNull().default([]), // 本局拼出的单词列表
    opponentType: varchar("opponent_type", { length: 20 }).notNull().default("ai"), // ai, player
    playedAt: timestamp("played_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("game_records_user_idx").on(table.userId),
    index("game_records_played_at_idx").on(table.playedAt),
  ]
);

// ============================================
// Zod Schemas for Validation
// ============================================
const { createInsertSchema: createCoercedInsertSchema } = createSchemaFactory({
  coerce: { date: true },
});

// User schemas
export const insertUserSchema = createCoercedInsertSchema(users).pick({
  username: true,
  passwordHash: true,
  age: true,
  grade: true,
});

export const updateUserSchema = createCoercedInsertSchema(users)
  .pick({
    age: true,
    grade: true,
    realGrade: true,
  })
  .partial();

// Word bank schema
export const insertWordBankSchema = createCoercedInsertSchema(wordBank).pick({
  word: true,
  gradeLevel: true,
  difficultyScore: true,
  category: true,
});

// User word status schema
export const insertUserWordStatusSchema = createCoercedInsertSchema(userWordStatus).pick({
  userId: true,
  word: true,
  status: true,
  gameScore: true,
});

// Game record schema
export const insertGameRecordSchema = createCoercedInsertSchema(gameRecords).pick({
  userId: true,
  score: true,
  rank: true,
  totalRounds: true,
  wordsSpelled: true,
  opponentType: true,
});

// ============================================
// TypeScript Types
// ============================================
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type UpdateUser = z.infer<typeof updateUserSchema>;

export type Letter = typeof letters.$inferSelect;

export type WordBank = typeof wordBank.$inferSelect;
export type InsertWordBank = z.infer<typeof insertWordBankSchema>;

export type UserWordStatus = typeof userWordStatus.$inferSelect;
export type InsertUserWordStatus = z.infer<typeof insertUserWordStatusSchema>;

export type GameRecord = typeof gameRecords.$inferSelect;
export type InsertGameRecord = z.infer<typeof insertGameRecordSchema>;

// 单词状态枚举
export type WordStatus = "unlearned" | "learned" | "mastered";

// 对手类型枚举
export type OpponentType = "ai" | "player";
