'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  LetterTile, 
} from '@/lib/types/game';
import { createLetterTile } from '@/lib/game-engine';
import { useSound } from '@/hooks/useSound';

type GameState = 'intro' | 'playing' | 'finished';

interface DailyChallenge {
  date: string;
  letters: string[];
  hasCompleted: boolean;
}

interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  grade: number;
  score: number;
  wordsCount: number;
}

export default function DailyChallengePage() {
  const router = useRouter();
  const [gameState, setGameState] = useState<GameState>('intro');
  const [challenge, setChallenge] = useState<DailyChallenge | null>(null);
  const [tiles, setTiles] = useState<LetterTile[]>([]);
  const [selectedTiles, setSelectedTiles] = useState<LetterTile[]>([]);
  const [usedIndices, setUsedIndices] = useState<Set<number>>(new Set());
  const [score, setScore] = useState(0);
  const [words, setWords] = useState<string[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [userId, setUserId] = useState<string>('');
  const [isValidating, setIsValidating] = useState(false);
  const [bonusPoints, setBonusPoints] = useState(0);
  
  const { playSound, playCountdownWarning } = useSound();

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
      fetchChallenge(user.id);
    } catch {
      router.push('/');
    }
  }, [router]);

  // 获取每日挑战
  const fetchChallenge = async (uid: string) => {
    try {
      const response = await fetch(`/api/daily-challenge?userId=${uid}`);
      const data = await response.json();
      
      if (data.success) {
        setChallenge(data.challenge);
        setLeaderboard(data.leaderboard || []);
        
        // 如果已经完成，显示结果
        if (data.challenge.hasCompleted && data.userBest) {
          setScore(data.userBest.score);
          setWords(data.userBest.words || []);
        }
      }
    } catch (error) {
      console.error('获取每日挑战失败:', error);
    }
  };

  // 开始游戏
  const startGame = () => {
    if (!challenge) return;
    
    // 创建字母牌
    const letterTiles = challenge.letters.map((letter, index) => 
      createLetterTile(letter)
    );
    
    setTiles(letterTiles);
    setSelectedTiles([]);
    setUsedIndices(new Set());
    setScore(0);
    setWords([]);
    setGameState('playing');
  };

  // 选择字母牌
  const handleTileClick = (index: number) => {
    if (gameState !== 'playing') return;
    if (usedIndices.has(index)) return;
    
    const isSelected = selectedTiles.find((_, i) => 
      tiles.findIndex(t => t.id === selectedTiles[i]?.id) === index
    );
    
    if (isSelected !== undefined) {
      // 取消选择（从后往前找到对应的选中项）
      const selectedIndex = selectedTiles.findIndex((t, i) => {
        const tileIndex = tiles.findIndex(tile => tile.id === t.id);
        return tileIndex === index;
      });
      
      if (selectedIndex !== -1) {
        setSelectedTiles(prev => prev.filter((_, i) => i !== selectedIndex));
      }
    } else {
      // 添加选择
      setSelectedTiles(prev => [...prev, tiles[index]]);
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
      toast.error('这不是一个有效的单词');
      return;
    }
    
    // 计算得分
    const wordScore = selectedTiles.reduce((sum, tile) => sum + tile.score, 0);
    const lengthBonus = word.length >= 5 ? (word.length - 4) * 3 : 0;
    const totalScore = wordScore + lengthBonus;
    
    playSound('correct');
    
    // 标记已使用的字母牌
    const newUsedIndices = new Set(usedIndices);
    selectedTiles.forEach(t => {
      const index = tiles.findIndex(tile => tile.id === t.id);
      if (index !== -1) {
        newUsedIndices.add(index);
      }
    });
    
    // 更新状态
    setScore(prev => prev + totalScore);
    setWords(prev => [...prev, word.toLowerCase()]);
    setUsedIndices(newUsedIndices);
    setSelectedTiles([]);
    
    toast.success(`+${totalScore} 分${lengthBonus > 0 ? ` (长度奖励 +${lengthBonus})` : ''}`);
    
    // 检查是否所有字母都用完了
    if (newUsedIndices.size >= tiles.length) {
      setTimeout(() => endGame(), 500);
    }
  };

  // 结束游戏
  const endGame = async () => {
    setGameState('finished');
    
    // 保存记录
    try {
      const response = await fetch('/api/daily-challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          score,
          wordsCount: words.length,
          words,
        }),
      });
      
      const data = await response.json();
      if (data.success && data.bonusPoints > 0) {
        setBonusPoints(data.bonusPoints);
        toast.success(`🎉 首次完成每日挑战，获得 ${data.bonusPoints} 积分奖励！`);
      }
      
      // 刷新排行榜
      fetchChallenge(userId);
    } catch (error) {
      console.error('保存记录失败:', error);
    }
  };

  // 返回大厅
  const backToLobby = () => {
    router.push('/lobby');
  };

  // 介绍界面
  if (gameState === 'intro' && challenge) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-500 via-red-500 to-pink-500 flex items-center justify-center p-4">
        <Card className="w-full max-w-lg backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardHeader className="text-center">
            <div className="text-5xl mb-4">📅</div>
            <CardTitle className="text-3xl font-bold text-gray-900">
              每日挑战
            </CardTitle>
            <p className="text-gray-500">{challenge.date}</p>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 今日字母 */}
            <div className="text-center">
              <div className="text-sm text-gray-500 mb-3">今日字母</div>
              <div className="flex gap-2 justify-center flex-wrap">
                {challenge.letters.map((letter, i) => (
                  <div
                    key={i}
                    className="w-12 h-14 rounded-lg bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center text-white font-bold text-xl shadow-lg"
                  >
                    {letter}
                  </div>
                ))}
              </div>
            </div>
            
            {/* 规则说明 */}
            <div className="p-4 bg-orange-50 rounded-xl space-y-2">
              <div className="font-semibold text-orange-800">游戏规则</div>
              <ul className="text-sm text-orange-700 space-y-1">
                <li>• 使用给定的12个字母拼写单词</li>
                <li>• 每个字母只能使用一次</li>
                <li>• 尽可能拼出更多单词获得高分</li>
                <li>• 5个字母以上的单词有额外奖励</li>
              </ul>
            </div>
            
            {/* 排行榜预览 */}
            {leaderboard.length > 0 && (
              <div className="p-4 bg-gray-50 rounded-xl">
                <div className="text-sm text-gray-500 mb-2">今日排行榜</div>
                <div className="space-y-2">
                  {leaderboard.slice(0, 3).map((entry) => (
                    <div
                      key={entry.userId}
                      className="flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-lg">
                          {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : '🥉'}
                        </span>
                        <span className="font-medium">{entry.username}</span>
                      </div>
                      <span className="font-bold text-orange-600">{entry.score}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* 按钮 */}
            <div className="space-y-3">
              {challenge.hasCompleted ? (
                <>
                  <div className="text-center text-green-600 font-medium">
                    ✓ 今日挑战已完成
                  </div>
                  <Button
                    onClick={startGame}
                    variant="outline"
                    className="w-full"
                  >
                    再次挑战
                  </Button>
                </>
              ) : (
                <Button
                  onClick={startGame}
                  className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold py-6 text-xl"
                >
                  🎯 开始挑战
                </Button>
              )}
              
              <Button
                onClick={backToLobby}
                variant="ghost"
                className="w-full"
              >
                返回大厅
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 结束界面
  if (gameState === 'finished') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-500 via-red-500 to-pink-500 flex items-center justify-center p-4">
        <Card className="w-full max-w-lg backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardHeader className="text-center">
            <div className="text-6xl mb-4">🏆</div>
            <CardTitle className="text-3xl font-bold">
              挑战完成！
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center space-y-4">
              <div>
                <div className="text-sm text-gray-500">最终得分</div>
                <div className="text-5xl font-bold text-orange-600">{score}</div>
              </div>
              
              {bonusPoints > 0 && (
                <div className="p-3 bg-yellow-50 rounded-xl">
                  <div className="text-yellow-700 font-medium">
                    🎁 首次完成奖励: +{bonusPoints} 积分
                  </div>
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-orange-50 rounded-xl">
                  <div className="text-2xl font-bold text-orange-600">{words.length}</div>
                  <div className="text-sm text-gray-500">拼出单词</div>
                </div>
                <div className="p-3 bg-green-50 rounded-xl">
                  <div className="text-2xl font-bold text-green-600">
                    {12 - (tiles.length - usedIndices.size)}
                  </div>
                  <div className="text-sm text-gray-500">使用字母</div>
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
            
            {/* 排行榜 */}
            {leaderboard.length > 0 && (
              <div className="p-4 bg-gray-50 rounded-xl">
                <div className="text-sm text-gray-500 mb-2">今日排行榜</div>
                <div className="space-y-2">
                  {leaderboard.slice(0, 5).map((entry) => (
                    <div
                      key={entry.userId}
                      className={`flex items-center justify-between p-2 rounded ${
                        entry.userId === userId ? 'bg-orange-100' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-600">#{entry.rank}</span>
                        <span className="font-medium">{entry.username}</span>
                        {entry.userId === userId && (
                          <Badge variant="secondary" className="text-xs">我</Badge>
                        )}
                      </div>
                      <span className="font-bold text-orange-600">{entry.score}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div className="space-y-3">
              <Button
                onClick={() => setGameState('intro')}
                className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold py-4"
              >
                🔄 再次挑战
              </Button>
              <Button
                onClick={backToLobby}
                variant="outline"
                className="w-full"
              >
                返回大厅
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 游戏界面
  if (!challenge) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-500 via-red-500 to-pink-500 p-4">
      <div className="max-w-2xl mx-auto">
        {/* 顶部信息 */}
        <div className="flex items-center justify-between mb-4 text-white">
          <div className="text-sm">
            📅 {challenge.date}
          </div>
          <div className="text-right">
            <div className="text-sm text-white/60">得分</div>
            <div className="text-4xl font-bold text-yellow-300">{score}</div>
          </div>
        </div>
        
        {/* 已拼单词 */}
        {words.length > 0 && (
          <div className="mb-4 p-3 bg-white/20 rounded-xl backdrop-blur-sm">
            <div className="text-sm text-white/60 mb-2">
              已拼单词 ({words.length})
            </div>
            <div className="flex flex-wrap gap-1">
              {words.map((word, i) => (
                <Badge key={i} variant="secondary" className="bg-white/80 text-gray-700 text-xs">
                  {word}
                </Badge>
              ))}
            </div>
          </div>
        )}
        
        {/* 当前单词 */}
        <Card className="mb-4 backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardContent className="p-4">
            <div className="text-center text-gray-500 text-sm mb-2">当前单词</div>
            <div className="flex gap-2 justify-center min-h-[60px] items-center">
              {selectedTiles.length === 0 ? (
                <div className="text-gray-400">点击字母拼写单词</div>
              ) : (
                selectedTiles.map((tile, i) => (
                  <div
                    key={i}
                    onClick={() => {
                      // 找到对应的索引并取消选择
                      const tileIndex = tiles.findIndex(t => t.id === tile.id);
                      if (tileIndex !== -1 && !usedIndices.has(tileIndex)) {
                        setSelectedTiles(prev => prev.filter((_, idx) => idx !== i));
                        playSound('select');
                      }
                    }}
                    className="w-12 h-14 rounded-lg bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center text-white font-bold text-xl shadow-lg cursor-pointer hover:scale-105 transition-transform"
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
        
        {/* 字母牌 */}
        <Card className="mb-4 backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardContent className="p-4">
            <div className="text-sm text-gray-500 mb-2">
              剩余字母 ({tiles.length - usedIndices.size})
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {tiles.map((tile, index) => {
                const isUsed = usedIndices.has(index);
                const isSelected = selectedTiles.some(t => t.id === tile.id);
                
                return (
                  <button
                    key={tile.id}
                    onClick={() => !isUsed && handleTileClick(index)}
                    disabled={isUsed}
                    className={`w-14 h-16 rounded-lg flex items-center justify-center font-bold text-xl shadow-lg transition-all ${
                      isUsed
                        ? 'bg-gray-200 text-gray-400 opacity-50 cursor-not-allowed'
                        : isSelected
                          ? 'opacity-30 scale-90'
                          : 'hover:scale-105 hover:-translate-y-1'
                    } ${
                      !isUsed && !isSelected
                        ? tile.score === 1
                          ? 'bg-gradient-to-br from-green-400 to-emerald-500 text-white'
                          : tile.score <= 3
                            ? 'bg-gradient-to-br from-blue-400 to-indigo-500 text-white'
                            : 'bg-gradient-to-br from-purple-400 to-pink-500 text-white'
                        : ''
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
            onClick={endGame}
            variant="outline"
            className="bg-white/80 hover:bg-white"
          >
            结束
          </Button>
        </div>
      </div>
    </div>
  );
}
