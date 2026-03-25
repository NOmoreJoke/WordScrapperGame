'use client';

import { useState, useEffect, useCallback } from 'react';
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
  DEFAULT_GAME_CONFIG,
  calculateTimeLimit,
} from '@/lib/types/game';
import { getLetterScore } from '@/storage/database/init-letters';
import { selectWord, getAIThinkTime } from '@/lib/ai-opponent';

export default function GamePage() {
  const router = useRouter();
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
    } catch {
      router.push('/lobby');
    }
  }, [router]);

  // 倒计时
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing') return;
    
    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          // 时间到，自动提交（如果还没提交）
          handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    
    return () => clearInterval(timer);
  }, [gameState?.currentRound, gameState?.status]);

  // AI 自动出牌
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing') return;
    
    const aiPlayers = gameState.players.filter(p => p.isAI && !p.currentWord);
    
    aiPlayers.forEach(aiPlayer => {
      const thinkTime = 3000 + Math.random() * 5000; // 3-8秒后出牌
      
      setTimeout(() => {
        if (gameState.status !== 'playing') return;
        
        const result = selectWord(aiPlayer.hand, 'medium', timeRemaining);
        
        if (result) {
          setGameState(prev => {
            if (!prev) return prev;
            
            return {
              ...prev,
              players: prev.players.map(p => {
                if (p.id === aiPlayer.id) {
                  return {
                    ...p,
                    currentWord: result.word,
                    submittedAt: Date.now(),
                  };
                }
                return p;
              }),
            };
          });
        }
      }, thinkTime);
    });
  }, [gameState?.currentRound, gameState?.status]);

  // 选择字母牌
  const handleTileClick = (tile: LetterTile) => {
    if (gameState?.status !== 'playing') return;
    
    const player = gameState.players.find(p => p.id === playerId);
    if (!player || player.currentWord) return; // 已提交
    
    // 检查是否已选择
    const isSelected = selectedTiles.find(t => t.id === tile.id);
    
    if (isSelected) {
      // 取消选择
      setSelectedTiles(prev => prev.filter(t => t.id !== tile.id));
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
  const handleSubmit = async (forceSubmit = false) => {
    if (!gameState || isSubmitting) return;
    
    const player = gameState.players.find(p => p.id === playerId);
    if (!player || player.currentWord) return; // 已提交
    
    setIsSubmitting(true);
    setIsValidating(true);
    
    const word = getCurrentWord();
    
    if (word && !forceSubmit) {
      const isValid = await validateWord(word);
      
      if (!isValid) {
        toast.error('这不是一个有效的单词！');
        setIsSubmitting(false);
        setIsValidating(false);
        return;
      }
    }
    
    setIsValidating(false);
    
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
    
    // 检查是否所有玩家都已提交
    const allSubmitted = gameState.players.every(p => p.currentWord);
    
    if (allSubmitted) {
      // 结束本轮
      setTimeout(() => endRound(), 1000);
    }
  };

  // 结束本轮
  const endRound = async () => {
    if (!gameState) return;
    
    // 简化处理：这里应该调用后端API处理
    // 为了演示，直接在前端处理
    
    // 模拟结束本轮并进入下一轮或结束游戏
    const isLastRound = gameState.currentRound >= gameState.totalRounds;
    
    if (isLastRound) {
      // 游戏结束
      setGameState(prev => prev ? { ...prev, status: 'finished' } : prev);
      
      // 跳转到结算页
      sessionStorage.setItem('finalGameState', JSON.stringify(gameState));
      router.push('/result');
    } else {
      // 进入下一轮
      setGameState(prev => {
        if (!prev) return prev;
        
        // 重置玩家状态
        const updatedPlayers = prev.players.map(p => ({
          ...p,
          currentWord: null,
          submittedAt: null,
        }));
        
        return {
          ...prev,
          currentRound: prev.currentRound + 1,
          players: updatedPlayers,
          status: 'playing',
        };
      });
      
      setTimeRemaining(calculateTimeLimit(gameState.currentRound + 1));
    }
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
                selectedTiles.map((tile, index) => (
                  <div
                    key={tile.id}
                    onClick={() => setSelectedTiles(prev => prev.filter((_, i) => i !== index))}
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
                disabled={selectedTiles.length === 0 || !!currentPlayer.currentWord}
              >
                清空选择
              </Button>
            </div>
            
            <div className="flex flex-wrap gap-3 justify-center">
              {currentPlayer.hand.map(tile => {
                const isSelected = selectedTiles.find(t => t.id === tile.id);
                const isDisabled = !!currentPlayer.currentWord;
                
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
                onClick={() => handleSubmit()}
                disabled={selectedTiles.length === 0 || isSubmitting || !!currentPlayer.currentWord}
                className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold py-6 px-12 text-xl shadow-lg hover:shadow-xl transition-all"
              >
                {isValidating ? '验证中...' : currentPlayer.currentWord ? '已提交 ✓' : '✓ 提交单词'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      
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
