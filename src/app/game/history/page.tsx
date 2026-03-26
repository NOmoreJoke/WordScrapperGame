"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  History,
  ArrowLeft,
  Trophy,
  Calendar,
  Target,
  ChevronLeft,
  ChevronRight,
  Eye,
} from "lucide-react";

interface GameRecord {
  id: number;
  gameNumber: number;
  score: number;
  rank: number;
  totalRounds: number;
  wordsSpelled: string[];
  opponentType: string;
  playedAt: string;
}

interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface GameUser {
  id: string;
  username: string;
  grade: number;
}

export default function GameHistoryPage() {
  const router = useRouter();
  const [user, setUser] = useState<GameUser | null>(null);
  const [records, setRecords] = useState<GameRecord[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 0,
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
      fetchHistory(userData.id, 1);
    } catch {
      router.push("/");
    }
  }, [router]);

  const fetchHistory = async (userId: string, page: number) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/game/history?userId=${userId}&page=${page}&pageSize=10`
      );
      const data = await res.json();

      if (data.success) {
        setRecords(data.records);
        setPagination(data.pagination);
      }
    } catch (error) {
      console.error("获取游戏历史失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (user && newPage >= 1 && newPage <= pagination.totalPages) {
      fetchHistory(user.id, newPage);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="text-2xl" title="第一名">
          🥇
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="text-2xl" title="第二名">
          🥈
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="text-2xl" title="第三名">
          🥉
        </span>
      );
    }
    return (
      <span className="text-lg font-bold text-gray-400">#{rank}</span>
    );
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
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
              <History className="w-8 h-8 text-indigo-500" />
              游戏历史
            </h1>
            <p className="text-muted-foreground mt-1">查看你的游戏记录</p>
          </div>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-indigo-600">{pagination.total}</div>
              <div className="text-sm text-gray-500 mt-1">总游戏场次</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-green-600">
                {records.filter((r) => r.rank === 1).length}
              </div>
              <div className="text-sm text-gray-500 mt-1">第一名次数</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-amber-600">
                {records.length > 0
                  ? Math.round(records.reduce((sum, r) => sum + r.score, 0) / records.length)
                  : 0}
              </div>
              <div className="text-sm text-gray-500 mt-1">平均得分</div>
            </CardContent>
          </Card>
        </div>

        {/* 游戏记录列表 */}
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-500" />
              游戏记录
            </CardTitle>
            <CardDescription>共 {pagination.total} 场游戏</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-gray-500">加载中...</div>
            ) : records.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                暂无游戏记录，快去开始你的第一场游戏吧！
              </div>
            ) : (
              <div className="space-y-4">
                {records.map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between p-4 bg-muted/50 rounded-lg hover:bg-muted transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      {/* 排名 */}
                      <div className="w-12 h-12 flex items-center justify-center">
                        {getRankBadge(record.rank)}
                      </div>

                      {/* 游戏信息 */}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-lg">
                            第 {record.gameNumber} 场
                          </span>
                          <Badge variant="outline" className="text-xs">
                            {record.opponentType === "ai" ? "AI对战" : "多人对战"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-gray-500 mt-1">
                          <span className="flex items-center gap-1">
                            <Target className="w-3 h-3" />
                            {record.score} 分
                          </span>
                          <span>{record.wordsSpelled.length} 个单词</span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatDate(record.playedAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 查看详情按钮 */}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => router.push(`/game/history/${record.id}`)}
                      className="flex items-center gap-1"
                    >
                      <Eye className="w-4 h-4" />
                      详情
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* 分页 */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-4 mt-6 pt-6 border-t">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page <= 1}
                >
                  <ChevronLeft className="w-4 h-4" />
                  上一页
                </Button>
                <span className="text-sm text-gray-500">
                  第 {pagination.page} / {pagination.totalPages} 页
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page >= pagination.totalPages}
                >
                  下一页
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
