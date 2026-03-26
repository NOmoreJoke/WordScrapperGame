import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 删除用户单词
 * DELETE /api/user/words/delete?userId=xxx&word=xxx
 */
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const word = searchParams.get("word");

    if (!userId || !word) {
      return NextResponse.json(
        { error: "缺少必要参数" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    const { error } = await client
      .from("user_word_status")
      .delete()
      .eq("user_id", userId)
      .eq("word", word);

    if (error) {
      console.error("删除单词失败:", error);
      return NextResponse.json(
        { error: "删除失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "单词已删除",
    });
  } catch (error) {
    console.error("删除错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
