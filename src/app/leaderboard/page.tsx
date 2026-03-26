"use client";

import { useState, useEffect } from "react";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Trophy,
  Medal,
  Crown,
  ArrowLeft,
  Gamepad2,
  Target,
  TrendingUp,
  User,
} from "lucide-react";
import { getSupabaseClient } from "@/storage/database/supabase-client";

interface LeaderboardEntry {
  id: string;
  username: string;
  grade: number;
  realGrade?: string;
  totalScore: number;
  gameCount: number;
  averageScore: number;
  rank: number;
}

interface CurrentUserRank {
  rank: number;
  totalScore: number;
}

interface LeaderboardResponse {
  success: boolean;
  leaderboard: LeaderboardEntry[];
  currentUserRank: CurrentUserRank | null;
}

const GRADE_NAMES: Record<number, string> = {
  1: "一年级",
  2: "二年级",
  3: "三年级",
  4: "四年级",
  5: "五年级",
  6: "六年级",
};

interface GameUser {
  id: string;
  username: string;
  grade: number;
}

export default function LeaderboardPage() {
  const [user, setUser] = useState<GameUser | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [currentUserRank, setCurrentUserRank] = useState<CurrentUserRank | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);

  // 获取用户信息
  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        setUser(JSON.parse(userStr));
      } catch {
        console.error("解析用户信息失败");
      }
    }
  }, []);

  // 获取排行榜数据
  const fetchLeaderboard = async (type: string, grade?: number) => {
    setLoading(true);
    try {
      const userStr = localStorage.getItem("user");
      const userData = userStr ? JSON.parse(userStr) : null;
      
      const params = new URLSearchParams({
        type,
        limit: "50",
        ...(userData && { userId: userData.id }),
        ...(grade && { grade: grade.toString() }),
      });

      const res = await fetch(`/api/leaderboard?${params}`);
      const data: LeaderboardResponse = await res.json();

      if (data.success) {
        setLeaderboard(data.leaderboard);
        setCurrentUserRank(data.currentUserRank);
      }
    } catch (error) {
      console.error("获取排行榜失败:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "all") {
      fetchLeaderboard("all");
      setSelectedGrade(null);
    } else if (activeTab === "grade" && selectedGrade) {
      fetchLeaderboard("grade", selectedGrade);
    }
  }, [activeTab, selectedGrade]); // eslint-disable-line react-hooks/exhaustive-deps

  // 获取年级排名
  const handleGradeTab = () => {
    if (!selectedGrade) {
      // 默认选择用户所在年级或一年级
      const userStr = localStorage.getItem("user");
      const userData = userStr ? JSON.parse(userStr) : null;
      const grade = userData?.grade || 1;
      setSelectedGrade(grade);
      setActiveTab("grade");
    }
  };

  // 获取排名徽章
  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <div className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-yellow-400 to-amber-500 rounded-full shadow-lg">
          <Crown className="w-5 h-5 text-white" />
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-gray-300 to-gray-400 rounded-full shadow-lg">
          <Medal className="w-5 h-5 text-white" />
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-amber-600 to-orange-700 rounded-full shadow-lg">
          <Medal className="w-5 h-5 text-white" />
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center w-10 h-10 bg-muted rounded-full font-bold text-muted-foreground">
        {rank}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* 头部 */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/lobby">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <Trophy className="w-8 h-8 text-yellow-500" />
              排行榜
            </h1>
            <p className="text-muted-foreground mt-1">与全球玩家一较高下</p>
          </div>
        </div>

        {/* 我的排名卡片 */}
        {currentUserRank && (
          <Card className="mb-6 border-primary/20 bg-gradient-to-r from-primary/5 to-primary/10">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center">
                    <User className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">我的排名</p>
                    <p className="text-sm text-muted-foreground">{user?.username}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-primary">#{currentUserRank.rank}</p>
                  <p className="text-sm text-muted-foreground">{currentUserRank.totalScore} 分</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 排行榜标签页 */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="all" className="flex items-center gap-2">
              <Trophy className="w-4 h-4" />
              全服排行
            </TabsTrigger>
            <TabsTrigger value="grade" onClick={handleGradeTab} className="flex items-center gap-2">
              <Target className="w-4 h-4" />
              年级排行
            </TabsTrigger>
          </TabsList>

          {/* 全服排行 */}
          <TabsContent value="all">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  全服总积分排行
                </CardTitle>
                <CardDescription>基于所有游戏的总得分排名</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8 text-muted-foreground">加载中...</div>
                ) : leaderboard.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    暂无排行数据，快去玩游戏吧！
                  </div>
                ) : (
                  <div className="space-y-3">
                    {leaderboard.map((entry) => (
                      <div
                        key={entry.id}
                        className={`flex items-center justify-between p-3 rounded-lg transition-colors ${
                          entry.id === user?.id
                            ? "bg-primary/10 border border-primary/20"
                            : "bg-muted/50 hover:bg-muted"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {getRankBadge(entry.rank)}
                          <div>
                            <p className="font-medium flex items-center gap-2">
                              {entry.username}
                              {entry.id === user?.id && (
                                <Badge variant="outline" className="text-xs">
                                  我
                                </Badge>
                              )}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {GRADE_NAMES[entry.grade] || `${entry.grade}年级`}
                              {entry.realGrade && ` · ${entry.realGrade}`}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-lg">{entry.totalScore}</p>
                          <p className="text-xs text-muted-foreground">
                            {entry.gameCount}局 · 均分{entry.averageScore}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* 年级排行 */}
          <TabsContent value="grade">
            <div className="space-y-4">
              {/* 年级选择器 */}
              <div className="flex gap-2 flex-wrap">
                {[1, 2, 3, 4, 5, 6].map((g) => (
                  <Button
                    key={g}
                    variant={selectedGrade === g ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedGrade(g)}
                  >
                    {GRADE_NAMES[g]}
                  </Button>
                ))}
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="w-5 h-5 text-primary" />
                    {selectedGrade ? GRADE_NAMES[selectedGrade] : "选择年级"}排行
                  </CardTitle>
                  <CardDescription>同年级同学的积分排名</CardDescription>
                </CardHeader>
                <CardContent>
                  {!selectedGrade ? (
                    <div className="text-center py-8 text-muted-foreground">
                      请选择一个年级查看排行
                    </div>
                  ) : loading ? (
                    <div className="text-center py-8 text-muted-foreground">加载中...</div>
                  ) : leaderboard.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      该年级暂无排行数据
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {leaderboard.map((entry) => (
                        <div
                          key={entry.id}
                          className={`flex items-center justify-between p-3 rounded-lg transition-colors ${
                            entry.id === user?.id
                              ? "bg-primary/10 border border-primary/20"
                              : "bg-muted/50 hover:bg-muted"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            {getRankBadge(entry.rank)}
                            <div>
                              <p className="font-medium flex items-center gap-2">
                                {entry.username}
                                {entry.id === user?.id && (
                                  <Badge variant="outline" className="text-xs">
                                    我
                                  </Badge>
                                )}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {entry.realGrade || GRADE_NAMES[entry.grade]}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-lg">{entry.totalScore}</p>
                            <p className="text-xs text-muted-foreground">
                              {entry.gameCount}局 · 均分{entry.averageScore}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        {/* 提示信息 */}
        <Card className="mt-6 bg-muted/30">
          <CardContent className="py-4">
            <div className="flex items-start gap-3">
              <Gamepad2 className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div className="text-sm text-muted-foreground">
                <p className="font-medium mb-1">排行榜规则</p>
                <ul className="space-y-1 text-xs">
                  <li>• 排名基于所有游戏的总得分计算</li>
                  <li>• 每局游戏结束后自动记录得分</li>
                  <li>• 年级排行仅显示同年级玩家</li>
                  <li>• 坚持每日游戏，冲击榜首吧！</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
