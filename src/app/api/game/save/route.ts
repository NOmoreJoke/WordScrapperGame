import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 保存游戏记录
 * POST /api/game/save
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, score, rank, totalRounds, wordsSpelled, opponentType } = body;

    if (!userId || score === undefined) {
      return NextResponse.json(
        { error: "缺少必要参数" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 插入游戏记录
    const { data, error } = await client
      .from("game_records")
      .insert({
        user_id: userId,
        score,
        rank: rank || null,
        total_rounds: totalRounds || 10,
        words_spelled: wordsSpelled || [],
        opponent_type: opponentType || "ai",
      })
      .select("id")
      .single();

    if (error) {
      console.error("保存游戏记录失败:", error);
      return NextResponse.json(
        { error: "保存失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      recordId: data.id,
    });
  } catch (error) {
    console.error("保存错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}

/**
 * 获取游戏历史记录
 * GET /api/game/save?userId=xxx&limit=10
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const limit = parseInt(searchParams.get("limit") || "20");

    if (!userId) {
      return NextResponse.json(
        { error: "缺少用户ID" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    const { data, error } = await client
      .from("game_records")
      .select("*")
      .eq("user_id", userId)
      .order("played_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("获取游戏记录失败:", error);
      return NextResponse.json(
        { error: "获取失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      records: data,
    });
  } catch (error) {
    console.error("获取错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
