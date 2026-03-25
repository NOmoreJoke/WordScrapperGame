/**
 * 字母牌初始化数据
 * 根据设计方案：共204张字母牌
 */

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
export const calculateWordScore = (word: string, wildcardMappings?: Record<number, string>): number => {
  let score = 0;
  const upperWord = word.toUpperCase();
  
  for (let i = 0; i < upperWord.length; i++) {
    const char = upperWord[i];
    // 如果是万能牌，固定3分
    if (char === '★') {
      score += 3;
    } else {
      score += getLetterScore(char);
    }
  }
  
  return score;
};
