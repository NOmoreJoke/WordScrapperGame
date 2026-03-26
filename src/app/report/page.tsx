"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  ArrowLeft,
  BarChart3,
  Gamepad2,
  BookOpen,
  Calendar,
  Trophy,
  TrendingUp,
  Target,
  Star,
} from "lucide-react";

interface DailyTrend {
  date: string;
  dayOfWeek: string;
  games: number;
  score: number;
  words: number;
}

interface ReportData {
  summary: {
    learningLevel: string;
    totalGames: number;
    totalScore: number;
    averageScore: number;
    maxScore: number;
    winRate: number;
    totalWords: number;
    masteredWords: number;
    uniqueWordsSpelled: number;
    totalCheckIns: number;
    currentStreak: number;
    maxStreak: number;
  };
  games: {
    total: number;
    totalScore: number;
    averageScore: number;
    maxScore: number;
    firstPlaceCount: number;
    winRate: number;
    recent7Days: number;
    recent30Days: number;
  };
  words: {
    total: number;
    mastered: number;
    learned: number;
    unlearned: number;
    uniqueSpelled: number;
    masteryRate: number;
    avgWordsPerGame: string;
  };
  checkIns: {
    total: number;
    currentStreak: number;
    maxStreak: number;
    totalPoints: number;
  };
  trends: {
    daily: DailyTrend[];
  };
}

interface GameUser {
  id: string;
  username: string;
  grade: number;
}

export default function ReportPage() {
  const router = useRouter();
  const [user, setUser] = useState<GameUser | null>(null);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (!userStr) {
      router.push("/");
      return;
    }

    try {
      const userData = JSON.parse(userStr);
      setUser(userData);
      fetchReport(userData.id);
    } catch {
      router.push("/");
    }
  }, [router]);

  const fetchReport = async (userId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/user/report?userId=${userId}`);
      const data = await res.json();

      if (data.success) {
        setReport(data.report);
      }
    } catch (error) {
      console.error("获取学习报告失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case "大师":
        return "from-yellow-400 to-amber-500";
      case "专家":
        return "from-purple-400 to-pink-500";
      case "进阶":
        return "from-blue-400 to-indigo-500";
      case "入门":
        return "from-green-400 to-emerald-500";
      default:
        return "from-gray-400 to-gray-500";
    }
  };

  if (loading || !report) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-cyan-50 to-blue-100">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-50 via-blue-50 to-indigo-50">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* 头部 */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/profile">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <BarChart3 className="w-8 h-8 text-blue-500" />
              学习报告
            </h1>
            <p className="text-muted-foreground mt-1">全面了解你的学习情况</p>
          </div>
        </div>

        {/* 学习等级卡片 */}
        <Card className={`mb-6 bg-gradient-to-r ${getLevelColor(report.summary.learningLevel)} text-white border-0`}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Star className="w-6 h-6" />
                  <span className="text-xl">学习等级</span>
                </div>
                <div className="text-4xl font-bold">{report.summary.learningLevel}</div>
              </div>
              <div className="text-right">
                <div className="text-sm opacity-90">已掌握单词</div>
                <div className="text-3xl font-bold">{report.summary.masteredWords}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 核心指标 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <Gamepad2 className="w-6 h-6 mx-auto text-purple-500 mb-2" />
              <div className="text-2xl font-bold">{report.games.total}</div>
              <div className="text-xs text-gray-500">总游戏</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <Trophy className="w-6 h-6 mx-auto text-yellow-500 mb-2" />
              <div className="text-2xl font-bold">{report.games.winRate}%</div>
              <div className="text-xs text-gray-500">胜率</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <BookOpen className="w-6 h-6 mx-auto text-blue-500 mb-2" />
              <div className="text-2xl font-bold">{report.words.uniqueSpelled}</div>
              <div className="text-xs text-gray-500">拼写单词</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <Calendar className="w-6 h-6 mx-auto text-green-500 mb-2" />
              <div className="text-2xl font-bold">{report.checkIns.currentStreak}</div>
              <div className="text-xs text-gray-500">连续签到</div>
            </CardContent>
          </Card>
        </div>

        {/* 游戏统计详情 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-purple-500" />
              游戏统计
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
              <div>
                <div className="text-sm text-gray-500">总得分</div>
                <div className="text-2xl font-bold text-purple-600">{report.games.totalScore}</div>
              </div>
              <div>
                <div className="text-sm text-gray-500">平均得分</div>
                <div className="text-2xl font-bold text-blue-600">{report.games.averageScore}</div>
              </div>
              <div>
                <div className="text-sm text-gray-500">最高得分</div>
                <div className="text-2xl font-bold text-green-600">{report.games.maxScore}</div>
              </div>
              <div>
                <div className="text-sm text-gray-500">第一名次数</div>
                <div className="text-2xl font-bold text-yellow-600">{report.games.firstPlaceCount}</div>
              </div>
              <div>
                <div className="text-sm text-gray-500">最近7天</div>
                <div className="text-2xl font-bold text-indigo-600">{report.games.recent7Days}</div>
              </div>
              <div>
                <div className="text-sm text-gray-500">最近30天</div>
                <div className="text-2xl font-bold text-pink-600">{report.games.recent30Days}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 单词学习统计 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-500" />
              单词学习
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span>掌握进度</span>
                  <span>{report.words.masteryRate}%</span>
                </div>
                <Progress value={report.words.masteryRate} className="h-3" />
              </div>

              <div className="grid grid-cols-4 gap-4 text-center">
                <div className="p-3 bg-green-50 rounded-lg">
                  <div className="text-xl font-bold text-green-600">{report.words.mastered}</div>
                  <div className="text-xs text-gray-500">已掌握</div>
                </div>
                <div className="p-3 bg-blue-50 rounded-lg">
                  <div className="text-xl font-bold text-blue-600">{report.words.learned}</div>
                  <div className="text-xs text-gray-500">学习中</div>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <div className="text-xl font-bold text-gray-600">{report.words.unlearned}</div>
                  <div className="text-xs text-gray-500">未学习</div>
                </div>
                <div className="p-3 bg-purple-50 rounded-lg">
                  <div className="text-xl font-bold text-purple-600">{report.words.avgWordsPerGame}</div>
                  <div className="text-xs text-gray-500">每局单词</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 每日趋势 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-green-500" />
              最近7天趋势
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end justify-around gap-2 h-32">
              {report.trends.daily.map((day) => {
                const maxScore = Math.max(...report.trends.daily.map((d) => d.score), 1);
                const heightPercent = (day.score / maxScore) * 100;
                const hasData = day.games > 0;

                return (
                  <div key={day.date} className="flex flex-col items-center gap-1 flex-1">
                    <div className="text-xs text-gray-500">{day.games}局</div>
                    <div
                      className={`w-full rounded-t-lg transition-all ${
                        hasData
                          ? "bg-gradient-to-t from-blue-400 to-cyan-400"
                          : "bg-gray-200"
                      }`}
                      style={{ height: `${Math.max(heightPercent, hasData ? 10 : 5)}%` }}
                      title={`${day.score}分`}
                    />
                    <div className="text-xs text-gray-500">{day.dayOfWeek}</div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* 学习建议 */}
        <Card className="bg-muted/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5 text-amber-500" />
              学习建议
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-gray-600">
              {report.games.recent7Days < 3 && (
                <li>• 建议每天至少玩3局游戏，保持学习节奏</li>
              )}
              {report.words.masteryRate < 50 && (
                <li>• 多复习已学单词，提高掌握率</li>
              )}
              {report.checkIns.currentStreak < 3 && (
                <li>• 坚持每日签到，养成学习习惯</li>
              )}
              {report.games.averageScore < 100 && (
                <li>• 尝试拼写更长的单词获取更高分数</li>
              )}
              {report.games.recent7Days >= 7 &&
                report.words.masteryRate >= 50 &&
                report.checkIns.currentStreak >= 3 && (
                  <li>• 表现出色！继续保持，挑战更高等级！</li>
                )}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
