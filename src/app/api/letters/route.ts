import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { LETTERS_CONFIG } from "@/storage/database/init-letters";

/**
 * 初始化字母牌数据
 * POST /api/letters/init
 */
export async function POST(request: NextRequest) {
  try {
    const client = getSupabaseClient();

    // 检查是否已有数据
    const { data: existing } = await client
      .from("letters")
      .select("id")
      .limit(1);

    if (existing && existing.length > 0) {
      return NextResponse.json({
        success: true,
        message: "字母牌数据已存在",
      });
    }

    // 插入字母牌配置
    const { error } = await client
      .from("letters")
      .insert(
        LETTERS_CONFIG.map((letter) => ({
          letter: letter.letter,
          score: letter.score,
          count: letter.count,
          category: letter.category,
        }))
      );

    if (error) {
      console.error("初始化字母牌失败:", error);
      return NextResponse.json(
        { error: "初始化失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "字母牌初始化成功",
      totalLetters: LETTERS_CONFIG.reduce((sum, l) => sum + l.count, 0),
    });
  } catch (error) {
    console.error("初始化错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}

/**
 * 获取字母牌配置
 * GET /api/letters
 */
export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();

    const { data: letters, error } = await client
      .from("letters")
      .select("*")
      .order("score", { ascending: true });

    if (error) {
      console.error("获取字母牌失败:", error);
      return NextResponse.json(
        { error: "获取失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      letters,
    });
  } catch (error) {
    console.error("获取错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
