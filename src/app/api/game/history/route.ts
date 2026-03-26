import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 获取游戏历史记录
 * GET /api/game/history?userId=xxx&page=1&pageSize=10
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const page = parseInt(searchParams.get("page") || "1");
    const pageSize = parseInt(searchParams.get("pageSize") || "10");

    if (!userId) {
      return NextResponse.json(
        { error: "缺少用户ID" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 获取总记录数
    const { count, error: countError } = await client
      .from("game_records")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    if (countError) {
      console.error("获取记录数失败:", countError);
      return NextResponse.json(
        { error: "获取失败" },
        { status: 500 }
      );
    }

    // 获取分页记录
    const offset = (page - 1) * pageSize;
    const { data: records, error } = await client
      .from("game_records")
      .select("*")
      .eq("user_id", userId)
      .order("played_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) {
      console.error("获取游戏历史失败:", error);
      return NextResponse.json(
        { error: "获取失败" },
        { status: 500 }
      );
    }

    // 格式化记录
    const formattedRecords = (records || []).map((record, index) => ({
      id: record.id,
      gameNumber: (count || 0) - offset - index,
      score: record.score,
      rank: record.rank,
      totalRounds: record.total_rounds,
      wordsSpelled: record.words_spelled || [],
      opponentType: record.opponent_type,
      playedAt: record.played_at,
    }));

    return NextResponse.json({
      success: true,
      records: formattedRecords,
      pagination: {
        page,
        pageSize,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / pageSize),
      },
    });
  } catch (error) {
    console.error("游戏历史错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
