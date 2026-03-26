'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { 
  LetterTile, 
} from '@/lib/types/game';
import { createLetterTile } from '@/lib/game-engine';
import { LETTERS_CONFIG, shuffleArray, getLetterScore } from '@/storage/database/init-letters';
import { useSound } from '@/hooks/useSound';

type ChallengeMode = 'time-attack' | 'endless';
type GameState = 'menu' | 'playing' | 'finished';

interface ChallengeResult {
  score: number;
  wordsCount: number;
  words: string[];
}

export default function ChallengePage() {
  const router = useRouter();
  const [mode, setMode] = useState<ChallengeMode>('time-attack');
  const [gameState, setGameState] = useState<GameState>('menu');
  const [hand, setHand] = useState<LetterTile[]>([]);
  const [selectedTiles, setSelectedTiles] = useState<LetterTile[]>([]);
  const [timeRemaining, setTimeRemaining] = useState(60);
  const [score, setScore] = useState(0);
  const [words, setWords] = useState<string[]>([]);
  const [currentWord, setCurrentWord] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [bestScore, setBestScore] = useState(0);
  const [userId, setUserId] = useState<string>('');
  const [hearts, setHearts] = useState(3); // 用于无尽模式
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const { playSound, playCountdownWarning } = useSound();
  const [lastTimeWarning, setLastTimeWarning] = useState(0);

  // 初始化
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/');
      return;
    }
    
    try {
      const user = JSON.parse(userStr);
      setUserId(user.id);
      fetchBestScore(user.id);
    } catch {
      router.push('/');
    }
  }, [router, mode]);

  // 获取最高分
  const fetchBestScore = async (uid: string) => {
    try {
      const response = await fetch(`/api/challenge/leaderboard?type=${mode}&userId=${uid}`);
      const data = await response.json();
      if (data.success && data.leaderboard?.[0]) {
        setBestScore(data.leaderboard[0].score);
      }
    } catch (error) {
      console.error('获取最高分失败:', error);
    }
  };

  // 生成字母池
  const generateLetterPool = (): string[] => {
    return LETTERS_CONFIG.flatMap(l => Array(l.count).fill(l.letter));
  };

  // 发牌
  const dealCards = useCallback((count: number): LetterTile[] => {
    const pool = shuffleArray(generateLetterPool());
    return pool.slice(0, count).map(createLetterTile);
  }, []);

  // 开始游戏
  const startGame = () => {
    setGameState('playing');
    setHand(dealCards(8));
    setSelectedTiles([]);
    setTimeRemaining(60);
    setScore(0);
    setWords([]);
    setCurrentWord('');
    setHearts(3);
  };

  // 倒计时
  useEffect(() => {
    if (gameState !== 'playing') return;
    
    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        const newTime = prev - 1;
        
        // 时间攻击模式：时间到结束
        if (mode === 'time-attack' && newTime <= 0) {
          endGame();
          return 0;
        }
        
        // 播放倒计时警告
        if (newTime <= 10 && newTime > 0 && newTime !== lastTimeWarning) {
          playCountdownWarning(newTime);
          setLastTimeWarning(newTime);
        }
        
        return newTime;
      });
    }, 1000);
    
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, mode, lastTimeWarning, playCountdownWarning]);

  // 结束游戏
  const endGame = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setGameState('finished');
    
    // 保存记录
    try {
      await fetch('/api/challenge/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          challengeType: mode,
          score,
          wordsCount: words.length,
          words,
        }),
      });
    } catch (error) {
      console.error('保存记录失败:', error);
    }
  };

  // 选择字母牌
  const handleTileClick = (tile: LetterTile) => {
    if (gameState !== 'playing') return;
    
    const isSelected = selectedTiles.find(t => t.id === tile.id);
    
    if (isSelected) {
      setSelectedTiles(prev => prev.filter(t => t.id !== tile.id));
    } else {
      setSelectedTiles(prev => [...prev, tile]);
    }
    playSound('select');
  };

  // 获取当前单词
  const getCurrentWord = (): string => {
    return selectedTiles.map(t => t.letter).join('');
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
    if (selectedTiles.length === 0 || isValidating) return;
    
    const word = getCurrentWord();
    if (word.length < 2) {
      toast.error('单词至少需要2个字母');
      return;
    }
    
    // 检查是否已拼过
    if (words.includes(word.toLowerCase())) {
      toast.error('这个单词已经拼过了');
      playSound('wrong');
      return;
    }
    
    setIsValidating(true);
    
    const isValid = await validateWord(word);
    setIsValidating(false);
    
    if (!isValid) {
      playSound('wrong');
      
      // 无尽模式：错误扣心
      if (mode === 'endless') {
        const newHearts = hearts - 1;
        setHearts(newHearts);
        if (newHearts <= 0) {
          toast.error('游戏结束！');
          endGame();
          return;
        }
      }
      
      toast.error('这不是一个有效的单词');
      return;
    }
    
    // 计算得分
    const wordScore = selectedTiles.reduce((sum, tile) => sum + tile.score, 0);
    const lengthBonus = word.length >= 5 ? (word.length - 4) * 2 : 0;
    const totalScore = wordScore + lengthBonus;
    
    playSound('correct');
    
    // 更新状态
    setScore(prev => prev + totalScore);
    setWords(prev => [...prev, word.toLowerCase()]);
    
    // 移除已使用的字母牌，发新牌
    const usedIds = selectedTiles.map(t => t.id);
    const remainingHand = hand.filter(t => !usedIds.includes(t.id));
    const newCards = dealCards(selectedTiles.length);
    setHand([...remainingHand, ...newCards]);
    setSelectedTiles([]);
    
    toast.success(`+${totalScore} 分${lengthBonus > 0 ? ` (长度奖励 +${lengthBonus})` : ''}`);
  };

  // 跳过当前手牌
  const handleSkip = () => {
    if (mode === 'endless') {
      const newHearts = hearts - 1;
      setHearts(newHearts);
      if (newHearts <= 0) {
        toast.error('游戏结束！');
        endGame();
        return;
      }
    }
    
    setHand(dealCards(8));
    setSelectedTiles([]);
    toast.info('已换牌');
  };

  // 返回大厅
  const backToLobby = () => {
    router.push('/lobby');
  };

  // 菜单界面
  if (gameState === 'menu') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 flex items-center justify-center p-4">
        <Card className="w-full max-w-md backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardHeader className="text-center">
            <CardTitle className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              ⚡ 限时挑战
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 模式选择 */}
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => setMode('time-attack')}
                className={`p-4 rounded-xl border-2 transition-all ${
                  mode === 'time-attack'
                    ? 'border-yellow-500 bg-yellow-50 shadow-lg'
                    : 'border-gray-200 hover:border-yellow-300'
                }`}
              >
                <div className="text-3xl mb-2">⏱️</div>
                <div className="font-bold">60秒挑战</div>
                <div className="text-xs text-gray-500 mt-1">限时拼出最多单词</div>
              </button>
              <button
                onClick={() => setMode('endless')}
                className={`p-4 rounded-xl border-2 transition-all ${
                  mode === 'endless'
                    ? 'border-red-500 bg-red-50 shadow-lg'
                    : 'border-gray-200 hover:border-red-300'
                }`}
              >
                <div className="text-3xl mb-2">♾️</div>
                <div className="font-bold">无尽模式</div>
                <div className="text-xs text-gray-500 mt-1">3次错误机会</div>
              </button>
            </div>
            
            {/* 最高分 */}
            {bestScore > 0 && (
              <div className="text-center p-4 bg-purple-50 rounded-xl">
                <div className="text-sm text-gray-500">最高分</div>
                <div className="text-3xl font-bold text-purple-600">{bestScore}</div>
              </div>
            )}
            
            {/* 开始按钮 */}
            <Button
              onClick={startGame}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-6 text-xl"
            >
              🚀 开始挑战
            </Button>
            
            <Button
              onClick={backToLobby}
              variant="outline"
              className="w-full"
            >
              返回大厅
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 结束界面
  if (gameState === 'finished') {
    const isNewBest = score > bestScore;
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 flex items-center justify-center p-4">
        <Card className="w-full max-w-md backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardHeader className="text-center">
            <div className="text-6xl mb-4">
              {isNewBest ? '🏆' : '🎉'}
            </div>
            <CardTitle className="text-3xl font-bold">
              {isNewBest ? '新纪录！' : '挑战结束'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center space-y-4">
              <div>
                <div className="text-sm text-gray-500">最终得分</div>
                <div className="text-5xl font-bold text-purple-600">{score}</div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-purple-50 rounded-xl">
                  <div className="text-2xl font-bold text-purple-600">{words.length}</div>
                  <div className="text-sm text-gray-500">拼出单词</div>
                </div>
                <div className="p-3 bg-green-50 rounded-xl">
                  <div className="text-2xl font-bold text-green-600">
                    {words.length > 0 ? Math.round(score / words.length) : 0}
                  </div>
                  <div className="text-sm text-gray-500">平均得分</div>
                </div>
              </div>
              
              {/* 已拼单词 */}
              {words.length > 0 && (
                <div className="p-3 bg-gray-50 rounded-xl max-h-40 overflow-y-auto">
                  <div className="text-sm text-gray-500 mb-2">拼出的单词</div>
                  <div className="flex flex-wrap gap-1">
                    {words.map((word, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">
                        {word}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
            
            <div className="space-y-3">
              <Button
                onClick={startGame}
                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-6 text-lg"
              >
                🔄 再来一局
              </Button>
              <Button
                onClick={() => setGameState('menu')}
                variant="outline"
                className="w-full"
              >
                返回菜单
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 游戏界面
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4">
      <div className="max-w-2xl mx-auto">
        {/* 顶部信息 */}
        <div className="flex items-center justify-between mb-4 text-white">
          <div className="flex items-center gap-4">
            {mode === 'time-attack' ? (
              <div className="text-4xl font-bold font-mono">
                {Math.floor(timeRemaining / 60)}:{(timeRemaining % 60).toString().padStart(2, '0')}
              </div>
            ) : (
              <div className="flex gap-1">
                {Array.from({ length: 3 }).map((_, i) => (
                  <span
                    key={i}
                    className={`text-2xl ${i < hearts ? 'text-red-400' : 'text-gray-500'}`}
                  >
                    ❤️
                  </span>
                ))}
              </div>
            )}
          </div>
          
          <div className="text-right">
            <div className="text-sm text-white/60">得分</div>
            <div className="text-4xl font-bold text-yellow-300">{score}</div>
          </div>
        </div>
        
        {/* 时间进度条 */}
        {mode === 'time-attack' && (
          <Progress 
            value={(timeRemaining / 60) * 100}
            className="h-2 mb-6 bg-white/20"
          />
        )}
        
        {/* 当前单词 */}
        <Card className="mb-4 backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardContent className="p-4">
            <div className="text-center text-gray-500 text-sm mb-2">当前单词</div>
            <div className="flex gap-2 justify-center min-h-[60px] items-center">
              {selectedTiles.length === 0 ? (
                <div className="text-gray-400">点击字母牌拼写单词</div>
              ) : (
                selectedTiles.map((tile) => (
                  <div
                    key={tile.id}
                    onClick={() => handleTileClick(tile)}
                    className="w-12 h-14 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold text-xl shadow-lg cursor-pointer hover:scale-105 transition-transform"
                  >
                    {tile.letter}
                  </div>
                ))
              )}
            </div>
            {selectedTiles.length > 0 && (
              <div className="text-center mt-2">
                <Badge className="bg-yellow-500 text-yellow-900">
                  +{selectedTiles.reduce((sum, t) => sum + t.score, 0)} 分
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>
        
        {/* 手牌区域 */}
        <Card className="mb-4 backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardContent className="p-4">
            <div className="flex flex-wrap gap-2 justify-center">
              {hand.map((tile) => {
                const isSelected = selectedTiles.find(t => t.id === tile.id);
                return (
                  <button
                    key={tile.id}
                    onClick={() => handleTileClick(tile)}
                    className={`w-14 h-16 rounded-lg flex items-center justify-center font-bold text-xl shadow-lg transition-all ${
                      isSelected
                        ? 'opacity-30 scale-90'
                        : 'hover:scale-105 hover:-translate-y-1'
                    } ${
                      tile.score === 1
                        ? 'bg-gradient-to-br from-green-400 to-emerald-500 text-white'
                        : tile.score <= 3
                          ? 'bg-gradient-to-br from-blue-400 to-indigo-500 text-white'
                          : 'bg-gradient-to-br from-purple-400 to-pink-500 text-white'
                    }`}
                  >
                    <div className="flex flex-col items-center">
                      <span>{tile.letter}</span>
                      <span className="text-xs opacity-80">{tile.score}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
        
        {/* 操作按钮 */}
        <div className="flex gap-3">
          <Button
            onClick={handleSubmit}
            disabled={selectedTiles.length === 0 || isValidating}
            className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold py-6 text-lg"
          >
            {isValidating ? '验证中...' : '✓ 提交'}
          </Button>
          <Button
            onClick={handleSkip}
            variant="outline"
            className="bg-white/80 hover:bg-white"
          >
            🔄 换牌
          </Button>
        </div>
        
        {/* 已拼单词 */}
        {words.length > 0 && (
          <div className="mt-4 p-3 bg-white/20 rounded-xl backdrop-blur-sm">
            <div className="text-sm text-white/60 mb-2">已拼单词 ({words.length})</div>
            <div className="flex flex-wrap gap-1">
              {words.slice(-10).map((word, i) => (
                <Badge key={i} variant="secondary" className="bg-white/80 text-gray-700 text-xs">
                  {word}
                </Badge>
              ))}
              {words.length > 10 && (
                <Badge variant="secondary" className="bg-white/60 text-gray-500 text-xs">
                  +{words.length - 10} 更多
                </Badge>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
