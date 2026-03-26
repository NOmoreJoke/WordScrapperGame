import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 获取用户成就
 * GET /api/achievements?userId=xxx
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

    // 获取所有成就定义
    const { data: achievements, error: achievementError } = await client
      .from("achievements")
      .select("*")
      .order("points", { ascending: true });

    if (achievementError) {
      console.error("获取成就列表失败:", achievementError);
      return NextResponse.json(
        { error: "获取失败" },
        { status: 500 }
      );
    }

    // 获取用户已解锁的成就
    const { data: userAchievements, error: userError } = await client
      .from("user_achievements")
      .select("achievement_id, unlocked_at")
      .eq("user_id", userId);

    if (userError) {
      console.error("获取用户成就失败:", userError);
    }

    // 获取用户统计数据用于计算进度
    const { data: gameRecords } = await client
      .from("game_records")
      .select("score, rank")
      .eq("user_id", userId);

    const { data: wordStatus } = await client
      .from("user_word_status")
      .select("status")
      .eq("user_id", userId);

    // 计算各项统计数据
    const stats = {
      gamesPlayed: (gameRecords || []).length,
      firstPlace: (gameRecords || []).filter((r) => r.rank === 1).length,
      maxScore: Math.max(0, ...(gameRecords || []).map((r) => r.score || 0)),
      wordsLearned: (wordStatus || []).filter((w) => w.status !== "unlearned").length,
      wordsMastered: (wordStatus || []).filter((w) => w.status === "mastered").length,
    };

    // 组装成就数据
    const unlockedIds = new Set((userAchievements || []).map((ua) => ua.achievement_id));
    const unlockedMap = new Map(
      (userAchievements || []).map((ua) => [ua.achievement_id, ua.unlocked_at])
    );

    const achievementsWithStatus = (achievements || []).map((achievement) => {
      const isUnlocked = unlockedIds.has(achievement.id);
      const requirement = achievement.requirement as { type: string; value: number };

      // 计算进度
      let progress = 0;
      let currentValue = 0;
      switch (requirement.type) {
        case "games_played":
          currentValue = stats.gamesPlayed;
          break;
        case "first_place":
          currentValue = stats.firstPlace;
          break;
        case "single_game_score":
          currentValue = stats.maxScore;
          break;
        case "words_learned":
          currentValue = stats.wordsLearned;
          break;
        case "words_mastered":
          currentValue = stats.wordsMastered;
          break;
        case "consecutive_wins":
          currentValue = stats.firstPlace; // 简化处理
          break;
        case "login_streak":
          currentValue = 1; // 需要单独计算登录连续天数
          break;
      }
      progress = Math.min(100, Math.round((currentValue / requirement.value) * 100));

      return {
        id: achievement.id,
        code: achievement.code,
        name: achievement.name,
        description: achievement.description,
        icon: achievement.icon,
        category: achievement.category,
        points: achievement.points,
        isUnlocked,
        unlockedAt: isUnlocked ? unlockedMap.get(achievement.id) : null,
        progress,
        currentValue,
        targetValue: requirement.value,
      };
    });

    // 按类别分组
    const groupedAchievements = {
      games: achievementsWithStatus.filter((a) => a.category === "games"),
      words: achievementsWithStatus.filter((a) => a.category === "words"),
      streak: achievementsWithStatus.filter((a) => a.category === "streak"),
    };

    // 计算总积分
    const totalPoints = achievementsWithStatus
      .filter((a) => a.isUnlocked)
      .reduce((sum, a) => sum + a.points, 0);

    const unlockedCount = achievementsWithStatus.filter((a) => a.isUnlocked).length;
    const totalCount = achievementsWithStatus.length;

    return NextResponse.json({
      success: true,
      achievements: achievementsWithStatus,
      groupedAchievements,
      stats: {
        totalPoints,
        unlockedCount,
        totalCount,
        progress: Math.round((unlockedCount / totalCount) * 100),
      },
    });
  } catch (error) {
    console.error("成就错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}

/**
 * 解锁成就
 * POST /api/achievements
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, achievementCode } = body;

    if (!userId || !achievementCode) {
      return NextResponse.json(
        { error: "参数错误" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 获取成就ID
    const { data: achievement, error: achievementError } = await client
      .from("achievements")
      .select("id, name, points")
      .eq("code", achievementCode)
      .single();

    if (achievementError || !achievement) {
      return NextResponse.json(
        { error: "成就不存在" },
        { status: 404 }
      );
    }

    // 检查是否已解锁
    const { data: existing } = await client
      .from("user_achievements")
      .select("id")
      .eq("user_id", userId)
      .eq("achievement_id", achievement.id)
      .single();

    if (existing) {
      return NextResponse.json({
        success: true,
        message: "成就已解锁",
        isNew: false,
      });
    }

    // 解锁成就
    const { error: insertError } = await client.from("user_achievements").insert({
      user_id: userId,
      achievement_id: achievement.id,
    });

    if (insertError) {
      console.error("解锁成就失败:", insertError);
      return NextResponse.json(
        { error: "解锁失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `恭喜解锁成就：${achievement.name}`,
      isNew: true,
      achievement: {
        name: achievement.name,
        points: achievement.points,
      },
    });
  } catch (error) {
    console.error("解锁成就错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
