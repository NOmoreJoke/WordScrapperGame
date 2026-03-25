/**
 * AI 对手逻辑
 */

import { Player, LetterTile } from "@/lib/types/game";
import { LETTERS_CONFIG, getLetterScore } from "@/storage/database/init-letters";

// AI难度级别
export type AIDifficulty = 'easy' | 'medium' | 'hard';

// 根据年级获取AI难度
export const getAIDifficultyByGrade = (grade: number): AIDifficulty => {
  if (grade <= 3) return 'easy'; // K1-K3
  if (grade <= 6) return 'medium'; // K4-K6
  return 'hard'; // K7+
};

// 常用单词库（按难度分级）
const EASY_WORDS = [
  'a', 'an', 'the', 'is', 'it', 'in', 'on', 'at', 'to', 'do',
  'go', 'so', 'no', 'my', 'by', 'he', 'we', 'be', 'or', 'as',
  'up', 'us', 'if', 'me', 'of', 'am', 'and', 'but', 'for', 'not',
  'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our', 'out',
  'day', 'get', 'has', 'him', 'his', 'how', 'its', 'let', 'may',
  'new', 'now', 'old', 'see', 'two', 'way', 'who', 'boy', 'did',
  'cat', 'dog', 'big', 'red', 'run', 'sun', 'top', 'box', 'six',
  'ten', 'mom', 'dad', 'yes', 'eat', 'cup', 'bus', 'pen', 'hen',
];

const MEDIUM_WORDS = [
  'about', 'after', 'again', 'being', 'called', 'could', 'every',
  'first', 'found', 'great', 'house', 'large', 'learn', 'never',
  'number', 'other', 'people', 'place', 'right', 'small', 'sound',
  'still', 'study', 'their', 'there', 'these', 'thing', 'think',
  'three', 'water', 'where', 'which', 'world', 'would', 'write',
  'years', 'young', 'better', 'change', 'child', 'close', 'country',
  'different', 'during', 'family', 'friend', 'group', 'hand', 'high',
  'important', 'just', 'keep', 'kind', 'last', 'life', 'light', 'live',
];

const HARD_WORDS = [
  'accommodate', 'achievement', 'acknowledge', 'acquire', 'advantage',
  'aggressive', 'alternative', 'ambitious', 'analyze', 'announcement',
  'appreciate', 'approximately', 'architecture', 'association', 'atmosphere',
  'bachelor', 'bargain', 'beautiful', 'beneficial', 'bibliography',
  'brilliant', 'calculate', 'capability', 'celebration', 'characteristic',
  'circumstance', 'communicate', 'comparative', 'compensate', 'competent',
  'comprehensive', 'concentrate', 'consequence', 'considerable', 'contemporary',
  'contribution', 'controversial', 'convenience', 'coordinate', 'corporation',
];

// 获取AI词库
const getAIWordBank = (difficulty: AIDifficulty): string[] => {
  switch (difficulty) {
    case 'easy':
      return EASY_WORDS;
    case 'medium':
      return [...EASY_WORDS, ...MEDIUM_WORDS];
    case 'hard':
      return [...EASY_WORDS, ...MEDIUM_WORDS, ...HARD_WORDS];
  }
};

// 检查手牌能否拼出单词
const canSpellWord = (word: string, hand: LetterTile[]): boolean => {
  const handLetters = hand.map(t => t.isWildcard ? '★' : t.letter.toUpperCase());
  const wordLetters = word.toUpperCase().split('');
  
  // 统计手牌中每个字母的数量
  const letterCount: Record<string, number> = {};
  let wildcardCount = 0;
  
  handLetters.forEach(letter => {
    if (letter === '★') {
      wildcardCount++;
    } else {
      letterCount[letter] = (letterCount[letter] || 0) + 1;
    }
  });
  
  // 检查每个需要的字母
  const neededCount: Record<string, number> = {};
  wordLetters.forEach(letter => {
    neededCount[letter] = (neededCount[letter] || 0) + 1;
  });
  
  let missingLetters = 0;
  
  for (const [letter, count] of Object.entries(neededCount)) {
    const available = letterCount[letter] || 0;
    if (available < count) {
      missingLetters += count - available;
    }
  }
  
  // 缺失的字母可以用万能牌补足
  return missingLetters <= wildcardCount;
};

// 计算单词得分
const calculateWordScoreForAI = (word: string, hand: LetterTile[]): number => {
  let score = 0;
  const upperWord = word.toUpperCase();
  let wildcardRemaining = hand.filter(t => t.isWildcard).length;
  const usedLetters: Record<string, number> = {};
  
  for (const char of upperWord) {
    const tile = hand.find(t => 
      !t.isWildcard && 
      t.letter.toUpperCase() === char &&
      (usedLetters[t.id] || 0) < 1
    );
    
    if (tile) {
      score += tile.score;
      usedLetters[tile.id] = (usedLetters[tile.id] || 0) + 1;
    } else if (wildcardRemaining > 0) {
      score += 3; // 万能牌
      wildcardRemaining--;
    }
  }
  
  return score;
};

// AI选择单词
export const selectWord = (
  hand: LetterTile[],
  difficulty: AIDifficulty,
  timeRemaining: number
): { word: string; tileIds: string[] } | null => {
  const wordBank = getAIWordBank(difficulty);
  
  // 根据难度决定AI的选择策略
  const strategy = {
    easy: { 
      preferShort: true, 
      useWildcardChance: 0.2,
      delayMs: 8000, // 8秒后提交
    },
    medium: { 
      preferShort: false, 
      useWildcardChance: 0.5,
      delayMs: 5000,
    },
    hard: { 
      preferShort: false, 
      useWildcardChance: 0.8,
      delayMs: 2000,
    },
  }[difficulty];
  
  // 找出所有能拼出的单词
  const possibleWords = wordBank
    .filter(word => canSpellWord(word, hand))
    .map(word => ({
      word,
      score: calculateWordScoreForAI(word, hand),
      length: word.length,
    }))
    .sort((a, b) => {
      // 简单难度偏好短词
      if (strategy.preferShort && a.length !== b.length) {
        return a.length - b.length;
      }
      // 否则按得分排序
      return b.score - a.score;
    });
  
  if (possibleWords.length === 0) {
    return null;
  }
  
  // 选择最佳单词
  const selected = possibleWords[0];
  const word = selected.word.toUpperCase();
  
  // 找到对应的字母牌ID
  const tileIds: string[] = [];
  const handCopy = [...hand];
  
  for (const char of word) {
    // 优先使用精确匹配的字母牌
    const exactMatch = handCopy.find(t => 
      !t.isWildcard && t.letter.toUpperCase() === char
    );
    
    if (exactMatch) {
      tileIds.push(exactMatch.id);
      const index = handCopy.indexOf(exactMatch);
      handCopy.splice(index, 1);
    } else {
      // 使用万能牌
      const wildcard = handCopy.find(t => t.isWildcard);
      if (wildcard) {
        tileIds.push(wildcard.id);
        const index = handCopy.indexOf(wildcard);
        handCopy.splice(index, 1);
      }
    }
  }
  
  return { word, tileIds };
};

// 创建AI玩家
export const createAIPlayer = (
  difficulty: AIDifficulty,
  name?: string
): Omit<Player, 'hand' | 'score' | 'currentWord' | 'submittedAt'> => {
  const aiNames = {
    easy: ['小萌新', '初学者', '小可爱'],
    medium: ['小能手', '学霸', '高手'],
    hard: ['大神', '王者', '专家'],
  };
  
  const nameList = aiNames[difficulty];
  const aiName = name || nameList[Math.floor(Math.random() * nameList.length)];
  
  return {
    id: `ai_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    username: aiName,
    grade: difficulty === 'easy' ? 3 : difficulty === 'medium' ? 6 : 9,
    isAI: true,
  };
};

// AI思考时间（模拟）
export const getAIThinkTime = (
  difficulty: AIDifficulty,
  wordLength: number
): number => {
  const baseTime = {
    easy: 10000 + Math.random() * 5000, // 10-15秒
    medium: 5000 + Math.random() * 5000, // 5-10秒
    hard: 2000 + Math.random() * 3000, // 2-5秒
  }[difficulty];
  
  // 单词越长，思考时间越长
  return baseTime + wordLength * 200;
};
