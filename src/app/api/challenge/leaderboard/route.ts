import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 获取限时挑战排行榜
 * GET /api/challenge/leaderboard?type=time-attack | endless
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "time-attack";
    const limit = parseInt(searchParams.get("limit") || "10");

    const client = getSupabaseClient();

    // 获取排行榜数据
    const { data: records, error } = await client
      .from("challenge_records")
      .select(`
        id,
        user_id,
        score,
        words_count,
        created_at,
        users!inner(id, username, grade)
      `)
      .eq("challenge_type", type)
      .order("score", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("获取排行榜失败:", error);
      return NextResponse.json(
        { error: "获取排行榜失败" },
        { status: 500 }
      );
    }

    // 转换数据格式
    const leaderboard = records.map((record, index) => {
      const userData = Array.isArray(record.users) ? record.users[0] : record.users;
      return {
        rank: index + 1,
        userId: record.user_id,
        username: userData?.username || 'Unknown',
        grade: userData?.grade || 1,
        score: record.score,
        wordsCount: record.words_count,
        createdAt: record.created_at,
      };
    });

    return NextResponse.json({
      success: true,
      leaderboard,
    });
  } catch (error) {
    console.error("获取排行榜错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}

/**
 * 提交限时挑战记录
 * POST /api/challenge/leaderboard
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, challengeType, score, wordsCount, words } = body;

    if (!userId || !challengeType || score === undefined) {
      return NextResponse.json(
        { error: "缺少必要参数" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 插入挑战记录
    const { error } = await client.from("challenge_records").insert({
      user_id: userId,
      challenge_type: challengeType,
      score,
      words_count: wordsCount || 0,
      words: words || [],
    });

    if (error) {
      console.error("保存挑战记录失败:", error);
      return NextResponse.json(
        { error: "保存记录失败" },
        { status: 500 }
      );
    }

    // 获取用户在该模式下的最高分
    const { data: bestRecord } = await client
      .from("challenge_records")
      .select("score")
      .eq("user_id", userId)
      .eq("challenge_type", challengeType)
      .order("score", { ascending: false })
      .limit(1)
      .single();

    const isNewBest = bestRecord && bestRecord.score === score;

    return NextResponse.json({
      success: true,
      isNewBest: isNewBest || false,
    });
  } catch (error) {
    console.error("提交挑战记录错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
