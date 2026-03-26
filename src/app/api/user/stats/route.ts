import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 获取用户学习统计
 * GET /api/user/stats?userId=xxx
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { error: "缺少用户ID" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 并行查询多个统计数据
    const [gamesResult, wordsResult, recentGamesResult] = await Promise.all([
      // 总游戏次数和总得分
      client
        .from("game_records")
        .select("score, rank, played_at")
        .eq("user_id", userId),

      // 单词学习统计
      client
        .from("user_word_status")
        .select("status, word")
        .eq("user_id", userId),

      // 最近10场游戏
      client
        .from("game_records")
        .select("score, rank, total_rounds, words_spelled, played_at")
        .eq("user_id", userId)
        .order("played_at", { ascending: false })
        .limit(10),
    ]);

    // 处理游戏统计
    const games = gamesResult.data || [];
    const totalGames = games.length;
    const totalScore = games.reduce((sum, g) => sum + (g.score || 0), 0);
    const averageScore = totalGames > 0 ? Math.round(totalScore / totalGames) : 0;
    
    // 排名统计
    const rankCounts = { first: 0, second: 0, third: 0, other: 0 };
    games.forEach((g) => {
      if (g.rank === 1) rankCounts.first++;
      else if (g.rank === 2) rankCounts.second++;
      else if (g.rank === 3) rankCounts.third++;
      else rankCounts.other++;
    });

    // 处理单词统计
    const words = wordsResult.data || [];
    const wordStats = {
      total: words.length,
      mastered: words.filter((w) => w.status === "mastered").length,
      learned: words.filter((w) => w.status === "learned").length,
      unlearned: words.filter((w) => w.status === "unlearned").length,
    };

    // 计算学习进度（假设目标是掌握100个单词）
    const masteryProgress = Math.min(100, Math.round((wordStats.mastered / 100) * 100));

    // 处理最近游戏数据（用于图表）
    const recentGames = (recentGamesResult.data || []).reverse().map((g, index) => ({
      game: index + 1,
      score: g.score,
      rank: g.rank,
      rounds: g.total_rounds,
      wordsCount: Array.isArray(g.words_spelled) ? g.words_spelled.length : 0,
      playedAt: g.played_at,
    }));

    // 计算趋势（最近5场 vs 之前5场）
    const recent5 = games.slice(0, 5);
    const previous5 = games.slice(5, 10);
    const recentAvg = recent5.length > 0 
      ? recent5.reduce((sum, g) => sum + (g.score || 0), 0) / recent5.length 
      : 0;
    const previousAvg = previous5.length > 0 
      ? previous5.reduce((sum, g) => sum + (g.score || 0), 0) / previous5.length 
      : 0;
    const trend = recentAvg > previousAvg ? "up" : recentAvg < previousAvg ? "down" : "stable";

    return NextResponse.json({
      success: true,
      stats: {
        games: {
          total: totalGames,
          totalScore,
          averageScore,
          rankCounts,
          trend,
        },
        words: {
          ...wordStats,
          masteryProgress,
        },
        recentGames,
      },
    });
  } catch (error) {
    console.error("获取统计失败:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
