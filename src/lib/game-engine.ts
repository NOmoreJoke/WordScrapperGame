/**
 * 游戏核心逻辑
 */

import { 
  Player, 
  LetterTile, 
  GameState, 
  GameRound, 
  PlayerSubmission,
  PlayerRanking,
  GameConfig,
  DEFAULT_GAME_CONFIG,
  calculateTimeLimit,
  calculateHandSize,
} from "@/lib/types/game";
import { 
  LETTERS_CONFIG, 
  shuffleArray, 
  getLetterScore,
} from "@/storage/database/init-letters";

// 生成唯一ID
export const generateId = (): string => {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
};

// 创建字母池
export const createLetterPool = (): string[] => {
  const pool: string[] = [];
  LETTERS_CONFIG.forEach(config => {
    for (let i = 0; i < config.count; i++) {
      pool.push(config.letter);
    }
  });
  return shuffleArray(pool);
};

// 创建字母牌对象
export const createLetterTile = (letter: string): LetterTile => {
  return {
    id: generateId(),
    letter,
    score: getLetterScore(letter),
    isWildcard: letter === '★',
  };
};

// 发牌
export const dealCards = (
  pool: string[], 
  count: number
): { cards: LetterTile[]; remainingPool: string[] } => {
  const actualCount = Math.min(count, pool.length);
  const letters = pool.slice(0, actualCount);
  const cards = letters.map(createLetterTile);
  const remainingPool = pool.slice(actualCount);
  
  return { cards, remainingPool };
};

// 计算单词得分
export const calculateWordScore = (
  tiles: LetterTile[],
  wildcardMappings?: Map<string, string>
): number => {
  return tiles.reduce((sum, tile) => {
    if (tile.isWildcard) {
      return sum + 3; // 万能牌固定3分
    }
    return sum + tile.score;
  }, 0);
};

// 验证单词（调用词典API）
export const validateWord = async (word: string): Promise<boolean> => {
  try {
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${word.toLowerCase()}`
    );
    return response.ok;
  } catch {
    return false;
  }
};

// 获取单词解释和例句
export const getWordDefinition = async (
  word: string
): Promise<{ definition: string; example: string } | null> => {
  try {
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${word.toLowerCase()}`
    );
    
    if (!response.ok) return null;
    
    const data = await response.json();
    
    if (!Array.isArray(data) || data.length === 0) return null;
    
    const entry = data[0];
    const meanings = entry.meanings;
    
    if (!meanings || meanings.length === 0) return null;
    
    const firstMeaning = meanings[0];
    const definitions = firstMeaning.definitions;
    
    if (!definitions || definitions.length === 0) return null;
    
    const firstDef = definitions[0];
    
    return {
      definition: firstDef.definition || "",
      example: firstDef.example || "",
    };
  } catch {
    return null;
  }
};

// 初始化游戏状态
export const initializeGame = (
  players: Omit<Player, 'hand' | 'score' | 'currentWord' | 'submittedAt'>[],
  config: GameConfig = DEFAULT_GAME_CONFIG
): GameState => {
  const letterPool = createLetterPool();
  const playersWithHands: Player[] = [];
  let remainingPool = letterPool;
  
  // 为每个玩家发初始手牌
  players.forEach(player => {
    const { cards, remainingPool: newPool } = dealCards(remainingPool, config.initialHandSize);
    playersWithHands.push({
      ...player,
      hand: cards,
      score: 0,
      currentWord: null,
      submittedAt: null,
    });
    remainingPool = newPool;
  });
  
  // 按玩家人数添加万能牌
  const wildcardCount = Math.min(players.length, config.wildcardCount);
  for (let i = 0; i < wildcardCount; i++) {
    remainingPool.push('★');
  }
  
  // 再次洗牌
  remainingPool = shuffleArray(remainingPool);
  
  const now = Date.now();
  
  return {
    gameId: generateId(),
    status: 'playing',
    currentRound: 1,
    totalRounds: config.totalRounds,
    players: playersWithHands,
    letterPool: remainingPool,
    rounds: [],
    startTime: now,
    roundStartTime: now,
    timeRemaining: calculateTimeLimit(1, config),
  };
};

// 玩家提交单词
export const submitWord = (
  gameState: GameState,
  playerId: string,
  word: string,
  tileIds: string[],
  wildcardMappings?: Map<string, string>
): GameState => {
  const player = gameState.players.find(p => p.id === playerId);
  if (!player) return gameState;
  
  // 找到使用的字母牌
  const usedTiles = player.hand.filter(tile => tileIds.includes(tile.id));
  
  // 计算得分
  const score = calculateWordScore(usedTiles, wildcardMappings);
  
  // 更新玩家状态
  const updatedPlayers = gameState.players.map(p => {
    if (p.id === playerId) {
      return {
        ...p,
        currentWord: word,
        submittedAt: Date.now(),
      };
    }
    return p;
  });
  
  return {
    ...gameState,
    players: updatedPlayers,
  };
};

// 结束当前轮次
export const endRound = async (
  gameState: GameState,
  config: GameConfig = DEFAULT_GAME_CONFIG
): Promise<GameState> => {
  const roundSubmissions: PlayerSubmission[] = [];
  
  // 处理每个玩家的提交
  for (const player of gameState.players) {
    let isValid = false;
    let score = 0;
    
    if (player.currentWord) {
      isValid = await validateWord(player.currentWord);
      if (isValid) {
        const usedTiles = player.hand.filter(
          (_, index) => player.currentWord![index] !== undefined
        );
        score = calculateWordScore(usedTiles);
      }
    }
    
    roundSubmissions.push({
      playerId: player.id,
      word: player.currentWord,
      score: isValid ? score : 0,
      submittedAt: player.submittedAt || Date.now(),
      isValid,
    });
  }
  
  // 排名（按得分降序，同分按提交时间升序）
  const rankings = roundSubmissions
    .map((sub, index) => ({
      playerId: sub.playerId,
      rank: 0,
      score: sub.score,
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aTime = roundSubmissions.find(s => s.playerId === a.playerId)?.submittedAt || 0;
      const bTime = roundSubmissions.find(s => s.playerId === b.playerId)?.submittedAt || 0;
      return aTime - bTime;
    })
    .map((item, index) => ({ ...item, rank: index + 1 }));
  
  // 记录轮次
  const round: GameRound = {
    roundNumber: gameState.currentRound,
    timeLimit: calculateTimeLimit(gameState.currentRound, config),
    playerSubmissions: roundSubmissions,
    rankings,
  };
  
  // 更新玩家分数
  const updatedPlayers = gameState.players.map(player => {
    const submission = roundSubmissions.find(s => s.playerId === player.id);
    const usedTiles: LetterTile[] = [];
    
    // 如果单词有效，移除使用的字母牌
    if (submission?.isValid && player.currentWord) {
      // 简化处理：移除单词长度对应的字母牌
      const wordLength = player.currentWord.length;
      const newHand = player.hand.slice(wordLength);
      
      return {
        ...player,
        hand: newHand,
        score: player.score + submission.score,
        currentWord: null,
        submittedAt: null,
      };
    }
    
    return {
      ...player,
      currentWord: null,
      submittedAt: null,
    };
  });
  
  // 发新牌（按排名顺序）
  let remainingPool = gameState.letterPool;
  const targetHandSize = calculateHandSize(gameState.currentRound + 1, config);
  
  const sortedRankings = [...rankings].sort((a, b) => a.rank - b.rank);
  
  const finalPlayers = sortedRankings.map(ranking => {
    const player = updatedPlayers.find(p => p.id === ranking.playerId)!;
    const cardsNeeded = targetHandSize - player.hand.length;
    
    if (cardsNeeded > 0) {
      const { cards, remainingPool: newPool } = dealCards(remainingPool, cardsNeeded);
      remainingPool = newPool;
      
      return {
        ...player,
        hand: [...player.hand, ...cards],
      };
    } else if (cardsNeeded < 0) {
      // 手牌超过上限，需要替换
      const { cards, remainingPool: newPool } = dealCards(remainingPool, 3);
      remainingPool = newPool;
      
      // 随机替换3张
      const newHand = [...player.hand];
      const indicesToReplace = shuffleArray(
        Array.from({ length: newHand.length }, (_, i) => i)
      ).slice(0, 3);
      
      indicesToReplace.forEach((index, i) => {
        if (cards[i]) {
          newHand[index] = cards[i];
        }
      });
      
      return {
        ...player,
        hand: newHand,
      };
    }
    
    return player;
  });
  
  // 检查是否游戏结束
  const isGameFinished = gameState.currentRound >= config.totalRounds;
  
  return {
    ...gameState,
    status: isGameFinished ? 'finished' : 'playing',
    currentRound: isGameFinished ? gameState.currentRound : gameState.currentRound + 1,
    players: finalPlayers,
    letterPool: remainingPool,
    rounds: [...gameState.rounds, round],
    roundStartTime: Date.now(),
    timeRemaining: isGameFinished 
      ? 0 
      : calculateTimeLimit(gameState.currentRound + 1, config),
  };
};

// 获取游戏最终排名
export const getFinalRankings = (gameState: GameState): PlayerRanking[] => {
  return [...gameState.players]
    .sort((a, b) => b.score - a.score)
    .map((player, index) => ({
      playerId: player.id,
      rank: index + 1,
      score: player.score,
    }));
};

// 获取所有拼出的单词（去重）
export const getAllWords = (gameState: GameState): string[] => {
  const words = gameState.rounds
    .flatMap(round => round.playerSubmissions)
    .filter(sub => sub.isValid && sub.word)
    .map(sub => sub.word!.toLowerCase());
  
  return [...new Set(words)];
};
