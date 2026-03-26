"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Trophy,
  ArrowLeft,
  Lock,
  CheckCircle,
  Star,
  Gamepad2,
  BookOpen,
  Calendar,
} from "lucide-react";

interface Achievement {
  id: number;
  code: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  points: number;
  isUnlocked: boolean;
  unlockedAt: string | null;
  progress: number;
  currentValue: number;
  targetValue: number;
}

interface AchievementStats {
  totalPoints: number;
  unlockedCount: number;
  totalCount: number;
  progress: number;
}

interface GroupedAchievements {
  games: Achievement[];
  words: Achievement[];
  streak: Achievement[];
}

interface GameUser {
  id: string;
  username: string;
  grade: number;
}

export default function AchievementsPage() {
  const router = useRouter();
  const [user, setUser] = useState<GameUser | null>(null);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [groupedAchievements, setGroupedAchievements] = useState<GroupedAchievements>({
    games: [],
    words: [],
    streak: [],
  });
  const [stats, setStats] = useState<AchievementStats>({
    totalPoints: 0,
    unlockedCount: 0,
    totalCount: 0,
    progress: 0,
  });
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
      fetchAchievements(userData.id);
    } catch {
      router.push("/");
    }
  }, [router]);

  const fetchAchievements = async (userId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/achievements?userId=${userId}`);
      const data = await res.json();

      if (data.success) {
        setAchievements(data.achievements);
        setGroupedAchievements(data.groupedAchievements);
        setStats(data.stats);
      }
    } catch (error) {
      console.error("获取成就失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const renderAchievementCard = (achievement: Achievement) => (
    <div
      key={achievement.id}
      className={`p-4 rounded-xl border transition-all ${
        achievement.isUnlocked
          ? "bg-gradient-to-br from-yellow-50 to-amber-50 border-yellow-200"
          : "bg-gray-50 border-gray-200"
      }`}
    >
      <div className="flex items-start gap-4">
        {/* 图标 */}
        <div
          className={`w-14 h-14 rounded-xl flex items-center justify-center text-3xl ${
            achievement.isUnlocked ? "bg-white shadow-lg" : "bg-gray-200 grayscale"
          }`}
        >
          {achievement.icon}
        </div>

        {/* 内容 */}
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-lg">{achievement.name}</h3>
            {achievement.isUnlocked ? (
              <CheckCircle className="w-5 h-5 text-green-500" />
            ) : (
              <Lock className="w-4 h-4 text-gray-400" />
            )}
          </div>
          <p className="text-sm text-gray-600 mt-1">{achievement.description}</p>

          {/* 进度条 */}
          {!achievement.isUnlocked && (
            <div className="mt-3">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>
                  {achievement.currentValue} / {achievement.targetValue}
                </span>
                <span>{achievement.progress}%</span>
              </div>
              <Progress value={achievement.progress} className="h-2" />
            </div>
          )}

          {/* 解锁时间 */}
          {achievement.isUnlocked && achievement.unlockedAt && (
            <p className="text-xs text-gray-400 mt-2">
              解锁于 {formatDate(achievement.unlockedAt)}
            </p>
          )}
        </div>

        {/* 积分 */}
        <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 text-amber-700">
          <Star className="w-4 h-4" />
          <span className="font-bold">{achievement.points}</span>
        </div>
      </div>
    </div>
  );

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 to-yellow-100">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50">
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
              <Trophy className="w-8 h-8 text-amber-500" />
              成就殿堂
            </h1>
            <p className="text-muted-foreground mt-1">收集成就，展示你的学习成果</p>
          </div>
        </div>

        {/* 总览卡片 */}
        <Card className="mb-6 bg-gradient-to-r from-amber-400 to-orange-400 text-white border-0">
          <CardContent className="p-6">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-4xl font-bold">{stats.totalPoints}</div>
                <div className="text-sm opacity-90 mt-1">总积分</div>
              </div>
              <div>
                <div className="text-4xl font-bold">
                  {stats.unlockedCount}/{stats.totalCount}
                </div>
                <div className="text-sm opacity-90 mt-1">已解锁</div>
              </div>
              <div>
                <div className="text-4xl font-bold">{stats.progress}%</div>
                <div className="text-sm opacity-90 mt-1">完成度</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 成就列表 */}
        {loading ? (
          <div className="text-center py-8 text-gray-500">加载中...</div>
        ) : (
          <Tabs defaultValue="games">
            <TabsList className="grid w-full grid-cols-3 mb-6">
              <TabsTrigger value="games" className="flex items-center gap-2">
                <Gamepad2 className="w-4 h-4" />
                游戏成就
                <Badge variant="secondary" className="ml-1">
                  {groupedAchievements.games.filter((a) => a.isUnlocked).length}/
                  {groupedAchievements.games.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="words" className="flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                单词成就
                <Badge variant="secondary" className="ml-1">
                  {groupedAchievements.words.filter((a) => a.isUnlocked).length}/
                  {groupedAchievements.words.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="streak" className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                坚持成就
                <Badge variant="secondary" className="ml-1">
                  {groupedAchievements.streak.filter((a) => a.isUnlocked).length}/
                  {groupedAchievements.streak.length}
                </Badge>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="games">
              <Card>
                <CardContent className="p-4 space-y-4">
                  {groupedAchievements.games.map(renderAchievementCard)}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="words">
              <Card>
                <CardContent className="p-4 space-y-4">
                  {groupedAchievements.words.map(renderAchievementCard)}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="streak">
              <Card>
                <CardContent className="p-4 space-y-4">
                  {groupedAchievements.streak.map(renderAchievementCard)}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}

        {/* 提示 */}
        <Card className="mt-6 bg-muted/30">
          <CardContent className="py-4">
            <div className="text-sm text-muted-foreground">
              <p className="font-medium mb-1">成就说明</p>
              <ul className="space-y-1 text-xs">
                <li>• 完成特定目标可自动解锁成就</li>
                <li>• 解锁成就可获得积分奖励</li>
                <li>• 坚持每日游戏和学习，解锁更多成就</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
