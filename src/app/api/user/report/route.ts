import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 获取学习报告
 * GET /api/user/report?userId=xxx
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

    // 获取游戏记录
    const { data: gameRecords } = await client
      .from("game_records")
      .select("*")
      .eq("user_id", userId)
      .order("played_at", { ascending: false });

    // 获取单词学习状态
    const { data: wordStatus } = await client
      .from("user_word_status")
      .select("*")
      .eq("user_id", userId);

    // 获取签到记录
    const { data: checkIns } = await client
      .from("daily_check_ins")
      .select("*")
      .eq("user_id", userId)
      .order("check_in_date", { ascending: false });

    // 计算统计数据
    const games = gameRecords || [];
    const words = wordStatus || [];
    const checkInRecords = checkIns || [];

    // 游戏统计
    const totalGames = games.length;
    const totalScore = games.reduce((sum, g) => sum + (g.score || 0), 0);
    const averageScore = totalGames > 0 ? Math.round(totalScore / totalGames) : 0;
    const maxScore = Math.max(0, ...games.map((g) => g.score || 0));
    const firstPlaceCount = games.filter((g) => g.rank === 1).length;
    const winRate = totalGames > 0 ? Math.round((firstPlaceCount / totalGames) * 100) : 0;

    // 计算最近7天和30天的数据
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const recent7DaysGames = games.filter(
      (g) => new Date(g.played_at) >= sevenDaysAgo
    );
    const recent30DaysGames = games.filter(
      (g) => new Date(g.played_at) >= thirtyDaysAgo
    );

    // 单词统计
    const totalWords = words.length;
    const masteredWords = words.filter((w) => w.status === "mastered").length;
    const learnedWords = words.filter((w) => w.status === "learned").length;
    const unlearnedWords = words.filter((w) => w.status === "unlearned").length;

    // 计算所有游戏中拼写的单词
    const allSpelledWords = new Set<string>();
    games.forEach((g) => {
      const spelled = g.words_spelled as string[] | null;
      if (spelled) {
        spelled.forEach((word) => allSpelledWords.add(word.toLowerCase()));
      }
    });
    const uniqueWordsSpelled = allSpelledWords.size;

    // 签到统计
    const totalCheckIns = checkInRecords.length;
    const currentStreak = checkInRecords.length > 0 ? checkInRecords[0].streak_days : 0;
    const maxStreak = Math.max(0, ...checkInRecords.map((c) => c.streak_days));
    const totalCheckInPoints = checkInRecords.reduce(
      (sum, c) => sum + (c.reward_points || 0),
      0
    );

    // 每日游戏趋势（最近7天）
    const dailyTrend = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split("T")[0];
      const dayGames = games.filter(
        (g) => g.played_at.split("T")[0] === dateStr
      );
      const dayScore = dayGames.reduce((sum, g) => sum + (g.score || 0), 0);
      dailyTrend.push({
        date: dateStr,
        dayOfWeek: ["日", "一", "二", "三", "四", "五", "六"][date.getDay()],
        games: dayGames.length,
        score: dayScore,
        words: dayGames.reduce(
          (sum, g) => sum + ((g.words_spelled as string[])?.length || 0),
          0
        ),
      });
    }

    // 学习效率分析
    const avgWordsPerGame = totalGames > 0 ? (uniqueWordsSpelled / totalGames).toFixed(1) : "0";
    const masteryRate = totalWords > 0 ? Math.round((masteredWords / totalWords) * 100) : 0;

    // 估算学习等级
    let learningLevel = "初学者";
    if (totalGames >= 50 && masteredWords >= 50) {
      learningLevel = "大师";
    } else if (totalGames >= 30 && masteredWords >= 30) {
      learningLevel = "专家";
    } else if (totalGames >= 15 && masteredWords >= 15) {
      learningLevel = "进阶";
    } else if (totalGames >= 5 && masteredWords >= 5) {
      learningLevel = "入门";
    }

    return NextResponse.json({
      success: true,
      report: {
        summary: {
          learningLevel,
          totalGames,
          totalScore,
          averageScore,
          maxScore,
          winRate,
          totalWords,
          masteredWords,
          uniqueWordsSpelled,
          totalCheckIns,
          currentStreak,
          maxStreak,
        },
        games: {
          total: totalGames,
          totalScore,
          averageScore,
          maxScore,
          firstPlaceCount,
          winRate,
          recent7Days: recent7DaysGames.length,
          recent30Days: recent30DaysGames.length,
        },
        words: {
          total: totalWords,
          mastered: masteredWords,
          learned: learnedWords,
          unlearned: unlearnedWords,
          uniqueSpelled: uniqueWordsSpelled,
          masteryRate,
          avgWordsPerGame,
        },
        checkIns: {
          total: totalCheckIns,
          currentStreak,
          maxStreak,
          totalPoints: totalCheckInPoints,
        },
        trends: {
          daily: dailyTrend,
        },
        achievements: {
          learningLevel,
          avgWordsPerGame,
          masteryRate,
        },
      },
    });
  } catch (error) {
    console.error("获取学习报告失败:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
