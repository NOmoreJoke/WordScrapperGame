import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 保存用户单词学习状态
 * POST /api/user/words
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, words } = body;

    if (!userId || !words || !Array.isArray(words)) {
      return NextResponse.json(
        { error: "参数错误" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 批量插入或更新单词状态
    const records = words.map((w: { word: string; status: string; gameScore: number }) => ({
      user_id: userId,
      word: w.word,
      status: w.status,
      game_score: w.gameScore,
      learned_at: w.status === 'learned' ? new Date().toISOString() : null,
      mastered_at: w.status === 'mastered' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }));

    // 使用 upsert 来插入或更新
    const { error } = await client
      .from("user_word_status")
      .upsert(records, {
        onConflict: "user_id,word",
      });

    if (error) {
      console.error("保存单词状态失败:", error);
      return NextResponse.json(
        { error: "保存失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `已保存 ${words.length} 个单词的学习状态`,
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
 * 获取用户单词学习状态
 * GET /api/user/words?userId=xxx&status=mastered
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const status = searchParams.get("status");

    if (!userId) {
      return NextResponse.json(
        { error: "缺少用户ID" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    let query = client
      .from("user_word_status")
      .select("*")
      .eq("user_id", userId);

    if (status) {
      query = query.eq("status", status);
    }

    const { data, error } = await query.order("created_at", { ascending: false });

    if (error) {
      console.error("获取单词状态失败:", error);
      return NextResponse.json(
        { error: "获取失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      words: data,
    });
  } catch (error) {
    console.error("获取错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
