"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Trophy,
  Calendar,
  Target,
  BookOpen,
  CheckCircle,
  XCircle,
  Loader2,
} from "lucide-react";

interface WordDetail {
  word: string;
  valid: boolean;
  meanings?: Array<{
    partOfSpeech: string;
    definitions: Array<{ definition: string; example?: string }>;
  }>;
}

interface GameDetail {
  id: number;
  score: number;
  rank: number;
  totalRounds: number;
  wordsSpelled: WordDetail[];
  opponentType: string;
  playedAt: string;
  user: {
    id: string;
    username: string;
    grade?: number;
    real_grade?: number;
  };
}

export default function GameDetailPage() {
  const router = useRouter();
  const params = useParams();
  const recordId = params.id as string;

  const [detail, setDetail] = useState<GameDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (recordId) {
      fetchDetail(recordId);
    }
  }, [recordId]);

  const fetchDetail = async (id: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/game/detail?id=${id}`);
      const data = await res.json();

      if (data.success) {
        setDetail(data.record);
      } else {
        console.error("获取详情失败:", data.error);
      }
    } catch (error) {
      console.error("获取游戏详情失败:", error);
    } finally {
      setLoading(false);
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

  const getRankDisplay = (rank: number) => {
    if (rank === 1) return { emoji: "🥇", text: "第一名", color: "text-yellow-500" };
    if (rank === 2) return { emoji: "🥈", text: "第二名", color: "text-gray-400" };
    if (rank === 3) return { emoji: "🥉", text: "第三名", color: "text-amber-600" };
    return { emoji: `#${rank}`, text: `第${rank}名`, color: "text-gray-500" };
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="flex items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
          <span className="text-xl">加载中...</span>
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <div className="text-xl text-gray-600 mb-4">记录不存在</div>
          <Link href="/game/history">
            <Button>返回游戏历史</Button>
          </Link>
        </div>
      </div>
    );
  }

  const rankDisplay = getRankDisplay(detail.rank);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* 头部 */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/game/history">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <Trophy className="w-8 h-8 text-yellow-500" />
              游戏详情
            </h1>
            <p className="text-muted-foreground mt-1">查看本局游戏的详细信息</p>
          </div>
        </div>

        {/* 游戏概览 */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <div className={`text-4xl ${rankDisplay.color}`}>{rankDisplay.emoji}</div>
              <div className="text-sm text-gray-500 mt-1">{rankDisplay.text}</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-indigo-600">{detail.score}</div>
              <div className="text-sm text-gray-500 mt-1">总得分</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-green-600">{detail.wordsSpelled.length}</div>
              <div className="text-sm text-gray-500 mt-1">拼写单词</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-amber-600">{detail.totalRounds}</div>
              <div className="text-sm text-gray-500 mt-1">总回合数</div>
            </CardContent>
          </Card>
        </div>

        {/* 游戏信息 */}
        <Card className="mb-6 bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-lg">游戏信息</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-gray-500">玩家</span>
                <p className="font-medium">{detail.user.username}</p>
              </div>
              <div>
                <span className="text-gray-500">对手类型</span>
                <p className="font-medium">
                  {detail.opponentType === "ai" ? "AI对战" : "多人对战"}
                </p>
              </div>
              <div>
                <span className="text-gray-500">游戏时间</span>
                <p className="font-medium flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {formatDate(detail.playedAt)}
                </p>
              </div>
              <div>
                <span className="text-gray-500">年级</span>
                <p className="font-medium">
                  {detail.user.grade ? `K${detail.user.grade}` : "未知"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 拼写的单词 */}
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-500" />
              拼写的单词
            </CardTitle>
            <CardDescription>本局游戏中成功拼写的单词</CardDescription>
          </CardHeader>
          <CardContent>
            {detail.wordsSpelled.length === 0 ? (
              <div className="text-center py-8 text-gray-500">本局没有拼写单词</div>
            ) : (
              <div className="space-y-4">
                {detail.wordsSpelled.map((wordDetail, index) => (
                  <div
                    key={index}
                    className="p-4 bg-muted/50 rounded-lg border border-muted"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xl font-bold text-indigo-600">
                        {wordDetail.word}
                      </span>
                      {wordDetail.valid ? (
                        <Badge className="bg-green-100 text-green-700">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          有效单词
                        </Badge>
                      ) : (
                        <Badge className="bg-gray-100 text-gray-600">
                          <XCircle className="w-3 h-3 mr-1" />
                          无词典记录
                        </Badge>
                      )}
                    </div>

                    {wordDetail.meanings && wordDetail.meanings.length > 0 && (
                      <div className="space-y-2 mt-3">
                        {wordDetail.meanings.map((meaning, mIndex) => (
                          <div key={mIndex}>
                            <Badge variant="outline" className="text-xs mb-1">
                              {meaning.partOfSpeech}
                            </Badge>
                            <ul className="text-sm text-gray-600 space-y-1 ml-2">
                              {meaning.definitions.map((def, dIndex) => (
                                <li key={dIndex}>
                                  • {def.definition}
                                  {def.example && (
                                    <span className="text-gray-400 ml-2 italic">
                                      例：{def.example}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 返回按钮 */}
        <div className="mt-6 text-center">
          <Link href="/game/history">
            <Button variant="outline">返回游戏历史</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
