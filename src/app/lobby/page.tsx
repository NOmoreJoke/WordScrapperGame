'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { User } from '@/storage/database/shared/schema';

interface GameUser {
  id: string;
  username: string;
  age?: number;
  grade: number;
  realGrade: number;
}

export default function LobbyPage() {
  const router = useRouter();
  const [user, setUser] = useState<GameUser | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [gameConfig, setGameConfig] = useState({
    opponentType: 'ai',
    playerCount: '2',
    aiDifficulty: 'medium' as 'easy' | 'medium' | 'hard',
  });

  useEffect(() => {
    // 从 localStorage 获取用户信息
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/');
      return;
    }
    
    try {
      const userData = JSON.parse(userStr);
      setUser(userData);
      
      // 读取默认AI难度设置
      const savedDifficulty = localStorage.getItem('defaultAIDifficulty');
      if (savedDifficulty) {
        setGameConfig(prev => ({
          ...prev,
          aiDifficulty: savedDifficulty as 'easy' | 'medium' | 'hard',
        }));
      }
    } catch {
      router.push('/');
    }
  }, [router]);

  // 开始游戏
  const startGame = async () => {
    if (!user) return;
    
    setIsLoading(true);
    
    try {
      const response = await fetch('/api/game/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: user.id,
          playerGrade: user.grade,
          opponentType: gameConfig.opponentType,
          playerCount: parseInt(gameConfig.playerCount),
          aiDifficulty: gameConfig.aiDifficulty,
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        // 保存游戏状态到 sessionStorage
        sessionStorage.setItem('gameState', JSON.stringify(data.game));
        toast.success('游戏开始！');
        router.push('/game');
      } else {
        toast.error(data.error || '创建游戏失败');
      }
    } catch {
      toast.error('网络错误，请稍后重试');
    } finally {
      setIsLoading(false);
    }
  };

  // 退出登录
  const handleLogout = () => {
    localStorage.removeItem('user');
    router.push('/');
  };

  // 获取年级显示文本
  const getGradeText = (grade: number) => {
    if (grade <= 6) return `K${grade} (小学)`;
    if (grade <= 9) return `K${grade} (初中)`;
    return `K${grade} (高中)`;
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-400 via-pink-300 to-yellow-200">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-400 via-pink-300 to-yellow-200 p-4">
      {/* 背景装饰 */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-20 w-40 h-40 bg-white/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-32 right-32 w-48 h-48 bg-purple-300/30 rounded-full blur-3xl animate-pulse delay-1000" />
      </div>
      
      <div className="max-w-4xl mx-auto relative">
        {/* 顶部用户信息栏 */}
        <Card className="mb-6 backdrop-blur-sm bg-white/80 shadow-xl border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center text-2xl shadow-lg">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="text-xl font-bold text-gray-800">{user.username}</div>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Badge variant="secondary" className="bg-purple-100 text-purple-700">
                      {getGradeText(user.grade)}
                    </Badge>
                    {user.realGrade !== user.grade && (
                      <Badge variant="secondary" className="bg-green-100 text-green-700">
                        真实水平: K{user.realGrade}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Button 
                  variant="outline"
                  onClick={() => router.push('/daily-challenge')}
                  className="border-orange-300 text-orange-600 hover:bg-orange-50"
                >
                  📅 每日
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => router.push('/challenge')}
                  className="border-red-300 text-red-600 hover:bg-red-50"
                >
                  ⚡ 挑战
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => router.push('/checkin')}
                  className="border-green-300 text-green-600 hover:bg-green-50"
                >
                  ✅ 签到
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => router.push('/achievements')}
                  className="border-amber-300 text-amber-600 hover:bg-amber-50"
                >
                  🎖️ 成就
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => router.push('/leaderboard')}
                  className="border-yellow-300 text-yellow-600 hover:bg-yellow-50"
                >
                  🏆 排行榜
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => router.push('/vocabulary')}
                  className="border-blue-300 text-blue-600 hover:bg-blue-50"
                >
                  📚 单词本
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => router.push('/profile')}
                  className="border-purple-300 text-purple-600 hover:bg-purple-50"
                >
                  📊 学习中心
                </Button>
                <Button 
                  variant="ghost" 
                  onClick={handleLogout}
                  className="text-gray-600 hover:text-gray-800"
                >
                  退出登录
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
        
        {/* 游戏模式选择 */}
        <Card className="mb-6 backdrop-blur-sm bg-white/80 shadow-xl border-0">
          <CardHeader>
            <CardTitle className="text-2xl">🎮 开始新游戏</CardTitle>
            <CardDescription>选择游戏模式开始你的单词冒险</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 对手类型选择 */}
            <div className="space-y-3">
              <label className="text-sm font-medium text-gray-700">对手类型</label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setGameConfig({ ...gameConfig, opponentType: 'ai' })}
                  className={`p-4 rounded-xl border-2 transition-all ${
                    gameConfig.opponentType === 'ai'
                      ? 'border-purple-500 bg-purple-50 shadow-lg'
                      : 'border-gray-200 hover:border-purple-300'
                  }`}
                >
                  <div className="text-3xl mb-2">🤖</div>
                  <div className="font-semibold">AI对战</div>
                  <div className="text-xs text-gray-500 mt-1">与智能AI较量</div>
                </button>
                <button
                  disabled
                  className="p-4 rounded-xl border-2 border-gray-200 opacity-50 cursor-not-allowed"
                >
                  <div className="text-3xl mb-2">👥</div>
                  <div className="font-semibold">多人对战</div>
                  <div className="text-xs text-gray-500 mt-1">即将推出</div>
                </button>
              </div>
            </div>
            
            {/* 玩家人数选择 */}
            <div className="space-y-3">
              <label className="text-sm font-medium text-gray-700">游戏人数</label>
              <Select
                value={gameConfig.playerCount}
                onValueChange={(value) => setGameConfig({ ...gameConfig, playerCount: value })}
              >
                <SelectTrigger className="border-purple-200 focus:border-purple-400">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">2人（1个AI对手）</SelectItem>
                  <SelectItem value="3">3人（2个AI对手）</SelectItem>
                  <SelectItem value="4">4人（3个AI对手）</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {/* AI难度选择 */}
            <div className="space-y-3">
              <label className="text-sm font-medium text-gray-700">AI难度</label>
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => setGameConfig({ ...gameConfig, aiDifficulty: 'easy' })}
                  className={`p-3 rounded-xl border-2 transition-all ${
                    gameConfig.aiDifficulty === 'easy'
                      ? 'border-green-500 bg-green-50 shadow-lg'
                      : 'border-gray-200 hover:border-green-300'
                  }`}
                >
                  <div className="text-2xl mb-1">🌱</div>
                  <div className="font-semibold text-sm">简单</div>
                  <div className="text-xs text-gray-500">适合初学者</div>
                </button>
                <button
                  onClick={() => setGameConfig({ ...gameConfig, aiDifficulty: 'medium' })}
                  className={`p-3 rounded-xl border-2 transition-all ${
                    gameConfig.aiDifficulty === 'medium'
                      ? 'border-yellow-500 bg-yellow-50 shadow-lg'
                      : 'border-gray-200 hover:border-yellow-300'
                  }`}
                >
                  <div className="text-2xl mb-1">⚡</div>
                  <div className="font-semibold text-sm">中等</div>
                  <div className="text-xs text-gray-500">平衡挑战</div>
                </button>
                <button
                  onClick={() => setGameConfig({ ...gameConfig, aiDifficulty: 'hard' })}
                  className={`p-3 rounded-xl border-2 transition-all ${
                    gameConfig.aiDifficulty === 'hard'
                      ? 'border-red-500 bg-red-50 shadow-lg'
                      : 'border-gray-200 hover:border-red-300'
                  }`}
                >
                  <div className="text-2xl mb-1">🔥</div>
                  <div className="font-semibold text-sm">困难</div>
                  <div className="text-xs text-gray-500">高手挑战</div>
                </button>
              </div>
            </div>
            
            {/* 开始按钮 */}
            <Button
              onClick={startGame}
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-6 text-xl shadow-lg hover:shadow-xl transition-all"
            >
              {isLoading ? '准备中...' : '🚀 开始游戏'}
            </Button>
          </CardContent>
        </Card>
        
        {/* 游戏规则说明 */}
        <Card className="backdrop-blur-sm bg-white/80 shadow-xl border-0">
          <CardHeader>
            <CardTitle className="text-xl">📖 游戏规则</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
              <div className="flex items-start gap-3">
                <span className="text-2xl">🃏</span>
                <div>
                  <div className="font-semibold text-gray-800">手牌规则</div>
                  <div>初始6张牌，上限12张</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-2xl">⏱️</span>
                <div>
                  <div className="font-semibold text-gray-800">时间规则</div>
                  <div>首轮20秒，每轮+5秒，封顶50秒</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-2xl">🏆</span>
                <div>
                  <div className="font-semibold text-gray-800">得分规则</div>
                  <div>根据字母稀有度得分，万能牌3分</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-2xl">📚</span>
                <div>
                  <div className="font-semibold text-gray-800">学习功能</div>
                  <div>游戏后可查看单词解释和例句</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
