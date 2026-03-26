'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { GameState, Player } from '@/lib/types/game';
import { getLetterScore } from '@/storage/database/init-letters';

interface WordWithDetails {
  word: string;
  gameScore: number;
  status: 'unlearned' | 'learned' | 'mastered';
  definition?: string;
  example?: string;
  phonetic?: string;
  meanings?: Array<{
    partOfSpeech: string;
    definitions: Array<{
      definition: string;
      example?: string;
    }>;
  }>;
}

export default function ResultPage() {
  const router = useRouter();
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [playerId, setPlayerId] = useState<string>('');
  const [words, setWords] = useState<WordWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 初始化
  useEffect(() => {
    const gameStateStr = sessionStorage.getItem('finalGameState');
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
      
      // 保存游戏记录
      saveGameRecord(game, user.id);
      
      // 收集所有单词
      collectWords(game, user.id);
    } catch {
      router.push('/lobby');
    }
  }, [router]);

  // 保存游戏记录
  const saveGameRecord = async (game: GameState, userId: string) => {
    const player = game.players.find(p => p.id === userId);
    if (!player) return;

    const rankings = [...game.players].sort((a, b) => b.score - a.score);
    const rank = rankings.findIndex(p => p.id === userId) + 1;

    // 收集所有拼出的有效单词
    const wordsSpelled = game.rounds
      .flatMap(round => round.playerSubmissions)
      .filter(sub => sub.playerId === userId && sub.isValid && sub.word)
      .map(sub => sub.word!.toLowerCase());

    try {
      await fetch('/api/game/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          score: player.score,
          rank,
          totalRounds: game.totalRounds,
          wordsSpelled: [...new Set(wordsSpelled)],
          opponentType: 'ai',
        }),
      });
    } catch (error) {
      console.error('保存游戏记录失败:', error);
    }
  };

  // 收集单词并获取详情
  const collectWords = async (game: GameState, userId: string) => {
    // 从所有轮次中收集单词
    const allWords = game.rounds
      .flatMap(round => round.playerSubmissions)
      .filter(sub => sub.isValid && sub.word)
      .map(sub => sub.word!.toLowerCase());
    
    // 去重
    const uniqueWords = [...new Set(allWords)];
    
    // 获取单词详情
    const wordsWithDetails: WordWithDetails[] = await Promise.all(
      uniqueWords.map(async (word) => {
        // 计算游戏得分
        const score = word.split('').reduce((sum, char) => {
          if (char === '★') return sum + 3;
          return sum + getLetterScore(char.toUpperCase());
        }, 0);
        
        // 获取单词定义
        try {
          const response = await fetch(`/api/dictionary?word=${word}`);
          const data = await response.json();
          
          if (data.valid) {
            return {
              word,
              gameScore: score,
              status: 'unlearned' as const,
              definition: data.meanings?.[0]?.definitions?.[0]?.definition,
              example: data.meanings?.[0]?.definitions?.[0]?.example,
              phonetic: data.phonetic,
              meanings: data.meanings,
            };
          }
        } catch {
          // 忽略错误
        }
        
        return {
          word,
          gameScore: score,
          status: 'unlearned' as const,
        };
      })
    );
    
    // 补充到50个单词（从未学习/已学习的单词中随机选取）
    // 这里简化处理，实际应从用户单词库中获取
    const targetCount = 50;
    if (wordsWithDetails.length < targetCount) {
      // 可以从词库中补充单词
      // 暂时用占位符
    }
    
    setWords(wordsWithDetails);
    setIsLoading(false);
  };

  // 更新单词状态
  const handleWordStatusChange = (word: string, checked: boolean) => {
    setWords(prev => prev.map(w => {
      if (w.word === word) {
        return {
          ...w,
          status: checked ? 'mastered' : 'learned',
        };
      }
      return w;
    }));
  };

  // 保存学习进度
  const saveProgress = async () => {
    if (!gameState || !playerId) return;
    
    const masteredWords = words.filter(w => w.status === 'mastered');
    
    // 保存到数据库
    try {
      await fetch('/api/user/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: playerId,
          words: masteredWords.map(w => ({
            word: w.word,
            status: 'mastered',
            gameScore: w.gameScore,
          })),
        }),
      });
      
      toast.success('学习进度已保存！');
    } catch {
      toast.error('保存失败，请稍后重试');
    }
  };

  // 返回大厅
  const backToLobby = () => {
    sessionStorage.removeItem('gameState');
    sessionStorage.removeItem('finalGameState');
    router.push('/lobby');
  };

  // 获取排名
  const getRankings = (): Player[] => {
    if (!gameState) return [];
    return [...gameState.players].sort((a, b) => b.score - a.score);
  };

  const rankings = getRankings();
  const currentPlayer = gameState?.players.find(p => p.id === playerId);

  if (isLoading || !gameState) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-400 via-pink-300 to-yellow-200">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4">
      <div className="max-w-4xl mx-auto">
        {/* 游戏结束标题 */}
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold text-white mb-4 animate-bounce">
            🎉 游戏结束！
          </h1>
          <p className="text-xl text-white/80">
            恭喜完成 {gameState.totalRounds} 轮挑战
          </p>
        </div>
        
        {/* 排名卡片 */}
        <Card className="mb-6 backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardHeader>
            <CardTitle className="text-2xl">🏆 最终排名</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {rankings.map((player, index) => (
                <div
                  key={player.id}
                  className={`flex items-center justify-between p-4 rounded-xl ${
                    player.id === playerId
                      ? 'bg-gradient-to-r from-yellow-100 to-amber-100 border-2 border-yellow-400'
                      : 'bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl font-bold ${
                      index === 0 ? 'bg-yellow-400 text-yellow-900' :
                      index === 1 ? 'bg-gray-300 text-gray-700' :
                      index === 2 ? 'bg-amber-600 text-amber-100' :
                      'bg-gray-200 text-gray-600'
                    }`}>
                      {index + 1}
                    </div>
                    <div>
                      <div className="font-bold text-lg">
                        {player.username}
                        {player.isAI && <span className="ml-2 text-sm text-gray-500">(AI)</span>}
                        {player.id === playerId && (
                          <Badge className="ml-2 bg-purple-500">我</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-3xl font-bold text-purple-600">
                    {player.score} 分
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        
        {/* 单词清单 */}
        <Card className="mb-6 backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-2xl">📚 本局单词清单</CardTitle>
                <CardDescription>
                  共 {words.length} 个单词 · 勾选已掌握的单词
                </CardDescription>
              </div>
              <Button onClick={saveProgress} className="bg-green-500 hover:bg-green-600">
                保存学习进度
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {words.map((wordItem) => (
                <Card key={wordItem.word} className="bg-gray-50 border-0">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <Checkbox
                        checked={wordItem.status === 'mastered'}
                        onCheckedChange={(checked) => 
                          handleWordStatusChange(wordItem.word, checked as boolean)
                        }
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-xl font-bold text-purple-700">
                            {wordItem.word}
                          </span>
                          {wordItem.phonetic && (
                            <span className="text-sm text-gray-500">
                              {wordItem.phonetic}
                            </span>
                          )}
                          <Badge className="bg-yellow-500 text-yellow-900">
                            {wordItem.gameScore} 分
                          </Badge>
                          {wordItem.status === 'mastered' && (
                            <Badge className="bg-green-500 text-white">
                              ✓ 已掌握
                            </Badge>
                          )}
                        </div>
                        
                        {wordItem.definition && (
                          <div className="text-gray-600 mb-2">
                            {wordItem.definition}
                          </div>
                        )}
                        
                        {wordItem.example && (
                          <div className="text-gray-500 text-sm italic">
                            例: {wordItem.example}
                          </div>
                        )}
                        
                        {wordItem.meanings && wordItem.meanings.length > 1 && (
                          <div className="mt-2 text-xs text-gray-400">
                            点击展开查看更多释义
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
        
        {/* 操作按钮 */}
        <div className="flex gap-4 justify-center">
          <Button
            onClick={backToLobby}
            className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-6 px-8 text-lg"
          >
            返回大厅
          </Button>
          <Button
            onClick={() => router.push('/game')}
            variant="outline"
            className="border-white text-white hover:bg-white/20 font-bold py-6 px-8 text-lg"
          >
            再来一局
          </Button>
        </div>
      </div>
    </div>
  );
}
