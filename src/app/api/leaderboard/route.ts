import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 获取排行榜
 * GET /api/leaderboard?type=all&grade=1&limit=50&userId=xxx
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "all"; // all, grade
    const grade = searchParams.get("grade");
    const limit = parseInt(searchParams.get("limit") || "50");
    const userId = searchParams.get("userId");

    const client = getSupabaseClient();

    // 获取所有游戏记录
    const { data: gameRecords, error: gameError } = await client
      .from("game_records")
      .select("user_id, score");

    if (gameError) {
      console.error("获取游戏记录失败:", gameError);
      return NextResponse.json(
        { error: "获取失败" },
        { status: 500 }
      );
    }

    // 按用户ID分组计算总得分
    const userScores: Record<string, { totalScore: number; gameCount: number }> = {};
    (gameRecords || []).forEach((record) => {
      const uid = record.user_id;
      if (!userScores[uid]) {
        userScores[uid] = { totalScore: 0, gameCount: 0 };
      }
      userScores[uid].totalScore += record.score || 0;
      userScores[uid].gameCount += 1;
    });

    // 获取用户信息
    const userIds = Object.keys(userScores);
    if (userIds.length === 0) {
      return NextResponse.json({
        success: true,
        leaderboard: [],
        currentUserRank: null,
        type,
        grade: grade ? parseInt(grade) : null,
      });
    }

    let query = client
      .from("users")
      .select("id, username, grade, real_grade")
      .in("id", userIds);

    // 年级筛选
    if (type === "grade" && grade) {
      query = query.eq("grade", parseInt(grade));
    }

    const { data: users, error: userError } = await query;

    if (userError) {
      console.error("获取用户信息失败:", userError);
      return NextResponse.json(
        { error: "获取失败" },
        { status: 500 }
      );
    }

    // 组装排行榜数据
    const leaderboard = (users || [])
      .map((user) => {
        const scores = userScores[user.id];
        return {
          id: user.id,
          username: user.username,
          grade: user.grade,
          realGrade: user.real_grade,
          totalScore: scores?.totalScore || 0,
          gameCount: scores?.gameCount || 0,
          averageScore: scores && scores.gameCount > 0 
            ? Math.round(scores.totalScore / scores.gameCount) 
            : 0,
        };
      })
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, limit)
      .map((user, index) => ({
        ...user,
        rank: index + 1,
      }));

    // 获取当前用户的排名
    let currentUserRank = null;
    if (userId && userScores[userId]) {
      // 计算排名
      const sortedScores = Object.entries(userScores)
        .sort((a, b) => b[1].totalScore - a[1].totalScore);
      const rank = sortedScores.findIndex(([uid]) => uid === userId) + 1;
      
      if (rank > 0) {
        currentUserRank = {
          rank,
          totalScore: userScores[userId].totalScore,
        };
      }
    }

    return NextResponse.json({
      success: true,
      leaderboard,
      currentUserRank,
      type,
      grade: grade ? parseInt(grade) : null,
    });
  } catch (error) {
    console.error("排行榜错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
