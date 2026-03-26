'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  GameState, 
  Player, 
  LetterTile, 
  GameRound,
  PlayerSubmission,
  DEFAULT_GAME_CONFIG,
  calculateTimeLimit,
  calculateHandSize,
} from '@/lib/types/game';
import { createLetterTile } from '@/lib/game-engine';
import { LETTERS_CONFIG } from '@/storage/database/init-letters';
import { selectWord, getAIThinkTime } from '@/lib/ai-opponent';
import GameGuide from '@/components/game/GameGuide';
import { useSound, SoundType } from '@/hooks/useSound';

// 洗牌函数
const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export default function GamePage() {
  const router = useRouter();
  const [showGuide, setShowGuide] = useState(false);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [playerId, setPlayerId] = useState<string>('');
  const [selectedTiles, setSelectedTiles] = useState<LetterTile[]>([]);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [wildcardModal, setWildcardModal] = useState<{
    isOpen: boolean;
    tileId: string;
    index: number;
  } | null>(null);
  const [showRoundResult, setShowRoundResult] = useState(false);
  const [roundResult, setRoundResult] = useState<{
    rankings: Array<{ playerId: string; playerName: string; word: string; score: number; rank: number }>;
  } | null>(null);
  const [lastTimeWarning, setLastTimeWarning] = useState(0);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const aiTimersRef = useRef<NodeJS.Timeout[]>([]);
  
  // 音效系统
  const { playSound, playCountdownWarning } = useSound();

  // 初始化游戏
  useEffect(() => {
    const gameStateStr = sessionStorage.getItem('gameState');
    const userStr = localStorage.getItem('user');
    
    if (!gameStateStr || !userStr) {
      router.push('/lobby');
      return;
    }
    
    try {
      const game = JSON.parse(gameStateStr) as GameState;
      const user = JSON.parse(userStr);
      
      setGameState(game);
      setPlayerId(user.id);
      setTimeRemaining(calculateTimeLimit(game.currentRound));
      
      // 检查是否需要显示引导（首次游戏）
      const hasSeenGuide = localStorage.getItem('hasSeenGameGuide');
      if (!hasSeenGuide) {
        setShowGuide(true);
      }
    } catch {
      router.push('/lobby');
    }
    
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      aiTimersRef.current.forEach(t => clearTimeout(t));
    };
  }, [router]);

  // 倒计时
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing' || showRoundResult) return;
    
    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        const newTime = prev - 1;
        
        // 播放倒计时警告音效
        if (newTime <= 10 && newTime > 0 && newTime !== lastTimeWarning) {
          playCountdownWarning(newTime);
          setLastTimeWarning(newTime);
        }
        
        if (newTime <= 1) {
          // 时间到，自动提交（如果还没提交）
          handleAutoSubmit();
          return 0;
        }
        return newTime;
      });
    }, 1000);
    
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState?.currentRound, gameState?.status, showRoundResult, lastTimeWarning, playCountdownWarning]);

  // AI 自动出牌
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing' || showRoundResult) return;
    
    const currentPlayer = gameState.players.find(p => p.id === playerId);
    if (!currentPlayer) return;
    
    const aiPlayers = gameState.players.filter(p => p.isAI && !p.currentWord);
    
    aiPlayers.forEach(aiPlayer => {
      const thinkTime = 3000 + Math.random() * 5000; // 3-8秒后出牌
      
      const timer = setTimeout(() => {
        setGameState(prev => {
          if (!prev || prev.status !== 'playing') return prev;
          
          // 检查该AI是否已经提交
          const currentAI = prev.players.find(p => p.id === aiPlayer.id);
          if (currentAI?.currentWord) return prev;
          
          const result = selectWord(aiPlayer.hand, 'medium', timeRemaining);
          
          // 无论是否能拼写单词，AI都必须提交
          // 如果找不到单词，设置currentWord为空字符串标记
          return {
            ...prev,
            players: prev.players.map(p => {
              if (p.id === aiPlayer.id) {
                return {
                  ...p,
                  currentWord: result ? result.word : '', // 空字符串表示无法拼写
                  submittedAt: Date.now(),
                };
              }
              return p;
            }),
          };
        });
      }, thinkTime);
      
      aiTimersRef.current.push(timer);
    });
  }, [gameState?.currentRound, gameState?.status, showRoundResult, playerId]);

  // 检查是否所有玩家都已提交
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing' || showRoundResult) return;
    
    const allSubmitted = gameState.players.every(p => p.currentWord !== null);
    
    if (allSubmitted) {
      // 清除倒计时
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      // 结束本轮
      setTimeout(() => processRoundEnd(), 500);
    }
  }, [gameState?.players, gameState?.status, showRoundResult]);

  // 自动提交
  const handleAutoSubmit = useCallback(() => {
    if (!gameState || isSubmitting) return;
    
    const player = gameState.players.find(p => p.id === playerId);
    if (!player || player.currentWord) return; // 已提交
    
    setIsSubmitting(true);
    
    const word = getCurrentWord();
    
    // 更新游戏状态
    setGameState(prev => {
      if (!prev) return prev;
      
      return {
        ...prev,
        players: prev.players.map(p => {
          if (p.id === playerId) {
            return {
              ...p,
              currentWord: word || null,
              submittedAt: Date.now(),
            };
          }
          return p;
        }),
      };
    });
    
    setSelectedTiles([]);
    setIsSubmitting(false);
  }, [gameState, isSubmitting, playerId]);

  // 选择字母牌
  const handleTileClick = (tile: LetterTile) => {
    if (gameState?.status !== 'playing' || showRoundResult) return;
    
    const player = gameState.players.find(p => p.id === playerId);
    if (!player || player.currentWord) return; // 已提交
    
    // 检查是否已选择
    const isSelected = selectedTiles.find(t => t.id === tile.id);
    
    if (isSelected) {
      // 取消选择
      setSelectedTiles(prev => prev.filter(t => t.id !== tile.id));
      playSound('select');
    } else {
      // 如果是万能牌，弹出输入框
      if (tile.isWildcard) {
        setWildcardModal({
          isOpen: true,
          tileId: tile.id,
          index: selectedTiles.length,
        });
      } else {
        // 添加选择
        setSelectedTiles(prev => [...prev, tile]);
        playSound('select');
      }
    }
  };

  // 处理万能牌选择
  const handleWildcardSelect = (letter: string) => {
    if (!wildcardModal) return;
    
    const player = gameState?.players.find(p => p.id === playerId);
    if (!player) return;
    
    const tile = player.hand.find(t => t.id === wildcardModal.tileId);
    if (!tile) return;
    
    // 创建带有替代字母的万能牌副本
    const wildcardTile: LetterTile = {
      ...tile,
      wildcardChar: letter.toUpperCase(),
    };
    
    setSelectedTiles(prev => [...prev, wildcardTile]);
    setWildcardModal(null);
    playSound('select');
  };

  // 获取当前拼写的单词
  const getCurrentWord = (): string => {
    return selectedTiles
      .map(t => t.isWildcard && t.wildcardChar ? t.wildcardChar : t.letter)
      .join('');
  };

  // 验证单词
  const validateWord = async (word: string): Promise<boolean> => {
    try {
      const response = await fetch(`/api/dictionary?word=${word}`);
      const data = await response.json();
      return data.valid === true;
    } catch {
      return false;
    }
  };

  // 提交单词
  const handleSubmit = async () => {
    if (!gameState || isSubmitting || showRoundResult) return;
    
    const player = gameState.players.find(p => p.id === playerId);
    if (!player || player.currentWord) return; // 已提交
    
    const word = getCurrentWord();
    
    if (!word) {
      toast.error('请先拼写单词！');
      return;
    }
    
    setIsSubmitting(true);
    setIsValidating(true);
    
    const isValid = await validateWord(word);
    
    setIsValidating(false);
    
    if (!isValid) {
      toast.error('这不是一个有效的单词！');
      playSound('wrong');
      setIsSubmitting(false);
      return;
    }
    
    // 播放正确音效
    playSound('correct');
    playSound('submit');
    
    // 更新游戏状态
    setGameState(prev => {
      if (!prev) return prev;
      
      return {
        ...prev,
        players: prev.players.map(p => {
          if (p.id === playerId) {
            return {
              ...p,
              currentWord: word,
              submittedAt: Date.now(),
            };
          }
          return p;
        }),
      };
    });
    
    setSelectedTiles([]);
    setIsSubmitting(false);
  };

  // 处理本轮结束
  const processRoundEnd = async () => {
    if (!gameState) return;
    
    // 计算每个玩家的得分
    const submissions: PlayerSubmission[] = [];
    
    for (const player of gameState.players) {
      let isValid = false;
      let score = 0;
      
      if (player.currentWord) {
        // 验证单词
        isValid = await validateWord(player.currentWord);
        
        if (isValid) {
          // 计算得分
          const word = player.currentWord.toUpperCase();
          score = word.split('').reduce((sum, char) => {
            if (char === '★') return sum + 3;
            const config = LETTERS_CONFIG.find(l => l.letter === char);
            return sum + (config?.score || 0);
          }, 0);
        }
      }
      
      submissions.push({
        playerId: player.id,
        word: player.currentWord,
        score: isValid ? score : 0,
        submittedAt: player.submittedAt || Date.now(),
        isValid,
      });
    }
    
    // 排名
    const rankings = submissions
      .map(sub => ({
        playerId: sub.playerId,
        score: sub.score,
        submittedAt: sub.submittedAt,
      }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.submittedAt - b.submittedAt;
      })
      .map((item, index) => ({ ...item, rank: index + 1 }));
    
    // 显示轮次结果
    const resultData = {
      rankings: rankings.map(r => {
        const player = gameState.players.find(p => p.id === r.playerId)!;
        const submission = submissions.find(s => s.playerId === r.playerId)!;
        return {
          playerId: r.playerId,
          playerName: player.username,
          word: submission.word || '无',
          score: r.score,
          rank: r.rank,
        };
      }),
    };
    
    setRoundResult(resultData);
    setShowRoundResult(true);
    
    // 2秒后自动继续
    setTimeout(() => {
      continueToNextRound(submissions, rankings);
    }, 3000);
  };

  // 继续下一轮
  const continueToNextRound = (
    submissions: PlayerSubmission[],
    rankings: Array<{ playerId: string; score: number; rank: number; submittedAt: number }>
  ) => {
    if (!gameState) return;
    
    const isLastRound = gameState.currentRound >= gameState.totalRounds;
    
    if (isLastRound) {
      // 游戏结束，更新最终分数
      const finalPlayers = gameState.players.map(player => {
        const submission = submissions.find(s => s.playerId === player.id);
        return {
          ...player,
          score: player.score + (submission?.score || 0),
        };
      });
      
      const finalState = {
        ...gameState,
        players: finalPlayers,
        status: 'finished' as const,
        rounds: [...gameState.rounds, {
          roundNumber: gameState.currentRound,
          timeLimit: calculateTimeLimit(gameState.currentRound),
          playerSubmissions: submissions,
          rankings,
        }],
      };
      
      // 播放游戏结束音效
      const myRank = rankings.find(r => r.playerId === playerId)?.rank || 0;
      if (myRank === 1) {
        playSound('win');
      } else {
        playSound('lose');
      }
      
      sessionStorage.setItem('finalGameState', JSON.stringify(finalState));
      router.push('/result');
      return;
    }
    
    // 进入下一轮
    setShowRoundResult(false);
    setRoundResult(null);
    
    // 更新玩家状态：移除已使用的字母牌，发新牌，更新分数
    const nextRound = gameState.currentRound + 1;
    const targetHandSize = calculateHandSize(nextRound);
    
    // 更新字母池
    let remainingPool = [...gameState.letterPool];
    
    // 按排名顺序处理玩家
    const sortedRankings = [...rankings].sort((a, b) => a.rank - b.rank);
    
    const updatedPlayers = sortedRankings.map(ranking => {
      const player = gameState.players.find(p => p.id === ranking.playerId)!;
      const submission = submissions.find(s => s.playerId === ranking.playerId)!;
      
      // 计算新分数
      const newScore = player.score + ranking.score;
      
      // 移除已使用的字母牌
      // 无论单词是否有效，只要玩家提交了单词，就移除对应数量的字母牌
      let newHand = [...player.hand];
      
      if (submission.word && submission.word.length > 0) {
        // 移除与单词长度相等数量的字母牌
        const wordLength = submission.word.length;
        newHand = newHand.slice(wordLength);
      }
      
      // 发新牌到目标手牌数
      const cardsNeeded = targetHandSize - newHand.length;
      
      if (cardsNeeded > 0 && remainingPool.length > 0) {
        const { cards, remainingPool: newPool } = dealCards(remainingPool, cardsNeeded);
        remainingPool = newPool;
        newHand = [...newHand, ...cards];
      } else if (cardsNeeded < 0) {
        // 手牌超过上限，随机替换3张（保留已提交的牌）
        if (remainingPool.length >= 3) {
          const { cards, remainingPool: newPool } = dealCards(remainingPool, 3);
          remainingPool = newPool;
          
          // 随机选择3个位置替换
          const indicesToReplace = shuffleArray(
            Array.from({ length: newHand.length }, (_, i) => i)
          ).slice(0, 3);
          
          indicesToReplace.forEach((idx: number, i: number) => {
            if (cards[i]) {
              newHand[idx] = cards[i];
            }
          });
        }
      }
      
      return {
        ...player,
        hand: newHand,
        score: newScore,
        currentWord: null,
        submittedAt: null,
      };
    });
    
    // 按原始顺序排列玩家
    const originalOrderPlayers = gameState.players.map(p => 
      updatedPlayers.find(up => up.id === p.id)!
    );
    
    // 更新游戏状态
    setGameState(prev => {
      if (!prev) return prev;
      
      return {
        ...prev,
        currentRound: nextRound,
        players: originalOrderPlayers,
        letterPool: remainingPool,
        rounds: [...prev.rounds, {
          roundNumber: prev.currentRound,
          timeLimit: calculateTimeLimit(prev.currentRound),
          playerSubmissions: submissions,
          rankings,
        }],
      };
    });
    
    // 重置计时器
    setTimeRemaining(calculateTimeLimit(nextRound));
  };

  // 发牌辅助函数
  const dealCards = (
    pool: string[],
    count: number
  ): { cards: LetterTile[]; remainingPool: string[] } => {
    const actualCount = Math.min(count, pool.length);
    const letters = pool.slice(0, actualCount);
    const cards = letters.map(letter => createLetterTile(letter));
    const remainingPool = pool.slice(actualCount);
    
    return { cards, remainingPool };
  };

  // 计算得分
  const calculateScore = (): number => {
    return selectedTiles.reduce((sum, tile) => {
      if (tile.isWildcard) return sum + 3;
      return sum + tile.score;
    }, 0);
  };

  // 获取玩家
  const currentPlayer = gameState?.players.find(p => p.id === playerId);
  const opponents = gameState?.players.filter(p => p.id !== playerId) || [];

  if (!gameState || !currentPlayer) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-400 via-pink-300 to-yellow-200">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4">
      {/* 游戏引导 */}
      {showGuide && (
        <GameGuide
          onComplete={() => {
            setShowGuide(false);
            localStorage.setItem('hasSeenGameGuide', 'true');
          }}
          onSkip={() => {
            setShowGuide(false);
            localStorage.setItem('hasSeenGameGuide', 'true');
          }}
        />
      )}
      
      {/* 顶部信息栏 */}
      <div className="max-w-6xl mx-auto mb-4">
        <div className="flex items-center justify-between text-white">
          <div className="flex items-center gap-4">
            <Badge className="bg-yellow-500 text-yellow-900 px-4 py-2 text-lg font-bold">
              第 {gameState.currentRound} / {gameState.totalRounds} 轮
            </Badge>
          </div>
          
          {/* 计时器 */}
          <div className="flex items-center gap-3">
            <div className="text-4xl font-bold font-mono">
              {Math.floor(timeRemaining / 60)}:{(timeRemaining % 60).toString().padStart(2, '0')}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-lg">我的分数:</span>
            <span className="text-3xl font-bold text-yellow-300">{currentPlayer.score}</span>
          </div>
        </div>
        
        {/* 时间进度条 */}
        <Progress 
          value={(timeRemaining / calculateTimeLimit(gameState.currentRound)) * 100}
          className="h-2 mt-2 bg-white/20"
        />
      </div>
      
      {/* 对手状态 */}
      <div className="max-w-6xl mx-auto mb-6">
        <div className="grid grid-cols-3 gap-4">
          {opponents.map(opponent => (
            <Card 
              key={opponent.id}
              className={`backdrop-blur-sm border-0 ${
                opponent.currentWord 
                  ? 'bg-green-500/30' 
                  : 'bg-white/20'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center">
                      {opponent.isAI ? '🤖' : '👤'}
                    </div>
                    <div>
                      <div className="font-semibold text-white">{opponent.username}</div>
                      <div className="text-sm text-white/70">
                        {opponent.isAI ? 'AI' : `K${opponent.grade}`}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-yellow-300">{opponent.score}</div>
                    {opponent.currentWord && (
                      <div className="text-xs text-green-300">✓ 已提交</div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
      
      {/* 拼写区域 */}
      <div className="max-w-6xl mx-auto mb-6">
        <Card className="backdrop-blur-sm bg-white/90 shadow-2xl border-0 min-h-[120px]">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm text-gray-500">
                已选择字母 → 拼写区域
              </div>
              <div className="flex items-center gap-4">
                <span className="text-lg">当前单词:</span>
                <span className="text-2xl font-bold text-purple-600">
                  {getCurrentWord() || '_'.repeat(selectedTiles.length || 3)}
                </span>
                {selectedTiles.length > 0 && (
                  <Badge className="bg-yellow-500 text-yellow-900 px-3 py-1">
                    +{calculateScore()} 分
                  </Badge>
                )}
              </div>
            </div>
            
            <div className="flex flex-wrap gap-3 justify-center min-h-[60px] items-center">
              {selectedTiles.length === 0 ? (
                <div className="text-gray-400 text-lg">
                  点击下方字母牌来拼写单词
                </div>
              ) : (
                selectedTiles.map((tile) => (
                  <div
                    key={tile.id}
                    onClick={() => setSelectedTiles(prev => prev.filter(t => t.id !== tile.id))}
                    className="relative cursor-pointer transform hover:scale-105 transition-transform"
                  >
                    <div className={`w-14 h-16 rounded-lg flex flex-col items-center justify-center font-bold text-xl shadow-lg ${
                      tile.isWildcard 
                        ? 'bg-gradient-to-br from-yellow-400 to-orange-500 text-white' 
                        : tile.score === 1
                          ? 'bg-gradient-to-br from-green-400 to-emerald-500 text-white'
                          : tile.score <= 3
                            ? 'bg-gradient-to-br from-blue-400 to-indigo-500 text-white'
                            : 'bg-gradient-to-br from-purple-400 to-pink-500 text-white'
                    }`}>
                      <span>{tile.isWildcard && tile.wildcardChar ? tile.wildcardChar : tile.letter}</span>
                      <span className="text-xs opacity-80">{tile.score}分</span>
                    </div>
                    {tile.isWildcard && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-yellow-300 rounded-full text-xs flex items-center justify-center">
                        ★
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* 手牌区域 */}
      <div className="max-w-6xl mx-auto">
        <Card className="backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm text-gray-500">
                我的字母牌 ({currentPlayer.hand.length}张)
              </div>
              <Button
                onClick={() => setSelectedTiles([])}
                variant="outline"
                size="sm"
                disabled={selectedTiles.length === 0 || !!currentPlayer.currentWord || showRoundResult}
              >
                清空选择
              </Button>
            </div>
            
            <div className="flex flex-wrap gap-3 justify-center">
              {currentPlayer.hand.map(tile => {
                const isSelected = selectedTiles.find(t => t.id === tile.id);
                const isDisabled = !!currentPlayer.currentWord || showRoundResult;
                
                return (
                  <button
                    key={tile.id}
                    onClick={() => !isDisabled && handleTileClick(tile)}
                    disabled={isDisabled}
                    className={`relative transform transition-all ${
                      isSelected 
                        ? 'opacity-30 scale-90' 
                        : 'hover:scale-105 hover:-translate-y-1'
                    } ${isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                  >
                    <div className={`w-16 h-20 rounded-xl flex flex-col items-center justify-center font-bold text-2xl shadow-lg ${
                      tile.isWildcard 
                        ? 'bg-gradient-to-br from-yellow-400 to-orange-500 text-white animate-pulse' 
                        : tile.score === 1
                          ? 'bg-gradient-to-br from-green-400 to-emerald-500 text-white'
                          : tile.score <= 3
                            ? 'bg-gradient-to-br from-blue-400 to-indigo-500 text-white'
                            : 'bg-gradient-to-br from-purple-400 to-pink-500 text-white'
                    }`}>
                      <span>{tile.letter}</span>
                      <span className="text-sm opacity-80">{tile.score}分</span>
                    </div>
                    {tile.isWildcard && (
                      <div className="absolute -top-2 -right-2 w-6 h-6 bg-yellow-300 rounded-full text-sm flex items-center justify-center shadow-lg animate-bounce">
                        ★
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            
            {/* 提交按钮 */}
            <div className="mt-6 flex justify-center gap-4">
              <Button
                onClick={handleSubmit}
                disabled={selectedTiles.length === 0 || isSubmitting || !!currentPlayer.currentWord || showRoundResult}
                className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold py-6 px-12 text-xl shadow-lg hover:shadow-xl transition-all"
              >
                {isValidating ? '验证中...' : currentPlayer.currentWord ? '已提交 ✓' : '✓ 提交单词'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* 轮次结果弹窗 */}
      {showRoundResult && roundResult && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md backdrop-blur-sm bg-white/95 shadow-2xl">
            <CardContent className="p-6">
              <h3 className="text-2xl font-bold text-center mb-6">
                第 {gameState?.currentRound} 轮结果
              </h3>
              <div className="space-y-3">
                {roundResult.rankings.map((r, index) => (
                  <div
                    key={r.playerId}
                    className={`flex items-center justify-between p-3 rounded-lg ${
                      r.playerId === playerId
                        ? 'bg-yellow-100 border-2 border-yellow-400'
                        : 'bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                        index === 0 ? 'bg-yellow-400 text-yellow-900' :
                        index === 1 ? 'bg-gray-300 text-gray-700' :
                        'bg-amber-600 text-amber-100'
                      }`}>
                        {r.rank}
                      </div>
                      <div>
                        <div className="font-semibold">{r.playerName}</div>
                        <div className="text-sm text-gray-500">{r.word}</div>
                      </div>
                    </div>
                    <div className="text-xl font-bold text-purple-600">
                      +{r.score} 分
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 text-center text-gray-500 text-sm">
                即将进入下一轮...
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      
      {/* 万能牌选择弹窗 */}
      {wildcardModal?.isOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md backdrop-blur-sm bg-white/95 shadow-2xl">
            <CardContent className="p-6">
              <h3 className="text-xl font-bold text-center mb-4">选择万能牌代表的字母</h3>
              <div className="grid grid-cols-6 gap-2">
                {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(letter => (
                  <button
                    key={letter}
                    onClick={() => handleWildcardSelect(letter)}
                    className="w-10 h-10 rounded-lg bg-gradient-to-br from-yellow-400 to-orange-500 text-white font-bold hover:scale-110 transition-transform"
                  >
                    {letter}
                  </button>
                ))}
              </div>
              <Button
                onClick={() => setWildcardModal(null)}
                variant="outline"
                className="w-full mt-4"
              >
                取消
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
