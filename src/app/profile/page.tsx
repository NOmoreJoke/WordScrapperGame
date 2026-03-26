'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';

interface UserStats {
  games: {
    total: number;
    totalScore: number;
    averageScore: number;
    rankCounts: { first: number; second: number; third: number; other: number };
    trend: 'up' | 'down' | 'stable';
  };
  words: {
    total: number;
    mastered: number;
    learned: number;
    unlearned: number;
    masteryProgress: number;
  };
  recentGames: Array<{
    game: number;
    score: number;
    rank: number;
    rounds: number;
    wordsCount: number;
    playedAt: string;
  }>;
}

interface GameUser {
  id: string;
  username: string;
  grade: number;
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<GameUser | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/');
      return;
    }

    try {
      const userData = JSON.parse(userStr);
      setUser(userData);
      loadStats(userData.id);
    } catch {
      router.push('/');
    }
  }, [router]);

  const loadStats = async (userId: string) => {
    try {
      const response = await fetch(`/api/user/stats?userId=${userId}`);
      const data = await response.json();

      if (data.success) {
        setStats(data.stats);
      } else {
        toast.error('加载统计数据失败');
      }
    } catch {
      toast.error('网络错误');
    } finally {
      setIsLoading(false);
    }
  };

  const getGradeText = (grade: number) => {
    if (grade <= 6) return `K${grade} (小学)`;
    if (grade <= 9) return `K${grade} (初中)`;
    return `K${grade} (高中)`;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-400 via-pink-300 to-yellow-200">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4">
      <div className="max-w-6xl mx-auto">
        {/* 顶部用户信息 */}
        <Card className="mb-6 backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center text-3xl font-bold text-white shadow-lg">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-800">{user.username}</h1>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant="secondary" className="bg-purple-100 text-purple-700">
                      {getGradeText(user.grade)}
                    </Badge>
                  </div>
                </div>
              </div>
              <div className="flex gap-3 flex-wrap">
                <Button
                  variant="outline"
                  onClick={() => router.push('/report')}
                  className="border-cyan-300 text-cyan-600 hover:bg-cyan-50"
                >
                  📊 学习报告
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push('/settings')}
                  className="border-gray-300 text-gray-600 hover:bg-gray-50"
                >
                  ⚙️ 设置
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
                  onClick={() => router.push('/game/history')}
                  className="border-indigo-300 text-indigo-600 hover:bg-indigo-50"
                >
                  📋 游戏历史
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
                  onClick={() => router.push('/review')}
                  className="border-green-300 text-green-600 hover:bg-green-50"
                >
                  🔄 复习
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push('/lobby')}
                  className="border-purple-300 text-purple-600 hover:bg-purple-50"
                >
                  返回大厅
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 统计概览 */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardContent className="p-4 text-center">
              <div className="text-4xl font-bold text-purple-600">{stats?.games.total || 0}</div>
              <div className="text-gray-500 mt-1">总游戏次数</div>
            </CardContent>
          </Card>
          <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardContent className="p-4 text-center">
              <div className="text-4xl font-bold text-pink-600">{stats?.games.totalScore || 0}</div>
              <div className="text-gray-500 mt-1">总得分</div>
            </CardContent>
          </Card>
          <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardContent className="p-4 text-center">
              <div className="text-4xl font-bold text-indigo-600">{stats?.games.averageScore || 0}</div>
              <div className="text-gray-500 mt-1">平均得分</div>
            </CardContent>
          </Card>
          <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardContent className="p-4 text-center">
              <div className="text-4xl font-bold text-yellow-600">{stats?.words.mastered || 0}</div>
              <div className="text-gray-500 mt-1">已掌握单词</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 排名统计 */}
          <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                🏆 排名统计
                {stats?.games.trend === 'up' && (
                  <Badge className="bg-green-500 text-white">📈 进步中</Badge>
                )}
                {stats?.games.trend === 'down' && (
                  <Badge className="bg-orange-500 text-white">📉 需加油</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-4 text-center">
                <div className="p-4 bg-yellow-50 rounded-xl">
                  <div className="text-3xl font-bold text-yellow-600">
                    {stats?.games.rankCounts.first || 0}
                  </div>
                  <div className="text-sm text-gray-500 mt-1">🥇 第一名</div>
                </div>
                <div className="p-4 bg-gray-50 rounded-xl">
                  <div className="text-3xl font-bold text-gray-500">
                    {stats?.games.rankCounts.second || 0}
                  </div>
                  <div className="text-sm text-gray-500 mt-1">🥈 第二名</div>
                </div>
                <div className="p-4 bg-amber-50 rounded-xl">
                  <div className="text-3xl font-bold text-amber-600">
                    {stats?.games.rankCounts.third || 0}
                  </div>
                  <div className="text-sm text-gray-500 mt-1">🥉 第三名</div>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl">
                  <div className="text-3xl font-bold text-slate-500">
                    {stats?.games.rankCounts.other || 0}
                  </div>
                  <div className="text-sm text-gray-500 mt-1">其他</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 单词学习进度 */}
          <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardHeader>
              <CardTitle>📚 单词学习进度</CardTitle>
              <CardDescription>
                目标：掌握 100 个单词
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span>掌握进度</span>
                    <span>{stats?.words.masteryProgress || 0}%</span>
                  </div>
                  <Progress value={stats?.words.masteryProgress || 0} className="h-3" />
                </div>

                <div className="grid grid-cols-3 gap-4 text-center pt-2">
                  <div className="p-3 bg-green-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">
                      {stats?.words.mastered || 0}
                    </div>
                    <div className="text-xs text-gray-500">已掌握</div>
                  </div>
                  <div className="p-3 bg-blue-50 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">
                      {stats?.words.learned || 0}
                    </div>
                    <div className="text-xs text-gray-500">学习中</div>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <div className="text-2xl font-bold text-gray-600">
                      {stats?.words.unlearned || 0}
                    </div>
                    <div className="text-xs text-gray-500">未学习</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 最近游戏记录 */}
        <Card className="mt-6 backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardHeader>
            <CardTitle>🎮 最近游戏记录</CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.recentGames && stats.recentGames.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-gray-500 text-sm border-b">
                      <th className="pb-3 pr-4">场次</th>
                      <th className="pb-3 pr-4">得分</th>
                      <th className="pb-3 pr-4">排名</th>
                      <th className="pb-3 pr-4">单词数</th>
                      <th className="pb-3">时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recentGames.map((game) => (
                      <tr key={game.game} className="border-b last:border-0">
                        <td className="py-3 pr-4">
                          <Badge variant="outline">第 {game.game} 场</Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <span className="font-bold text-purple-600">{game.score}</span>
                        </td>
                        <td className="py-3 pr-4">
                          {game.rank === 1 ? (
                            <span className="text-yellow-500">🥇</span>
                          ) : game.rank === 2 ? (
                            <span className="text-gray-400">🥈</span>
                          ) : game.rank === 3 ? (
                            <span className="text-amber-600">🥉</span>
                          ) : (
                            <span className="text-gray-400">#{game.rank}</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">{game.wordsCount} 个</td>
                        <td className="py-3 text-gray-500 text-sm">
                          {formatDate(game.playedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center text-gray-500 py-8">
                暂无游戏记录，快去开始你的第一场游戏吧！
              </div>
            )}
          </CardContent>
        </Card>

        {/* 得分趋势图 */}
        {stats?.recentGames && stats.recentGames.length > 1 && (
          <Card className="mt-6 backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardHeader>
              <CardTitle>📈 得分趋势</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-48 flex items-end justify-around gap-2 pt-4">
                {stats.recentGames.map((game) => {
                  const maxScore = Math.max(...stats.recentGames.map(g => g.score));
                  const heightPercent = maxScore > 0 ? (game.score / maxScore) * 100 : 0;
                  
                  return (
                    <div key={game.game} className="flex flex-col items-center gap-1 flex-1">
                      <div 
                        className="w-full bg-gradient-to-t from-purple-500 to-pink-400 rounded-t-lg transition-all hover:from-purple-600 hover:to-pink-500"
                        style={{ height: `${Math.max(heightPercent, 5)}%` }}
                        title={`得分: ${game.score}`}
                      />
                      <div className="text-xs text-gray-500">第{game.game}场</div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
