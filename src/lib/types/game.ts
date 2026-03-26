// 游戏类型定义

export interface Player {
  id: string;
  username: string;
  grade: number;
  isAI: boolean;
  hand: LetterTile[];
  score: number;
  currentWord: string | null;
  submittedAt: number | null;
  aiDifficulty?: 'easy' | 'medium' | 'hard'; // AI玩家难度
}

export interface LetterTile {
  id: string;
  letter: string;
  score: number;
  isWildcard: boolean;
  wildcardChar?: string; // 万能牌替代的字母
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

// 游戏配置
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
  initialTimeLimit: 20, // 秒
  timeIncrementPerRound: 5, // 秒
  maxTimeLimit: 50, // 秒（第7轮后封顶）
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
