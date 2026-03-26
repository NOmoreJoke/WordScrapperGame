import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 获取游戏详情
 * GET /api/game/detail?id=xxx
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const recordId = searchParams.get("id");

    if (!recordId) {
      return NextResponse.json(
        { error: "缺少记录ID" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 获取游戏记录
    const { data: record, error } = await client
      .from("game_records")
      .select("*")
      .eq("id", recordId)
      .single();

    if (error || !record) {
      console.error("获取游戏详情失败:", error);
      return NextResponse.json(
        { error: "记录不存在" },
        { status: 404 }
      );
    }

    // 获取用户信息
    const { data: user } = await client
      .from("users")
      .select("id, username, grade, real_grade")
      .eq("id", record.user_id)
      .single();

    // 获取单词详情
    const wordsSpelled = (record.words_spelled as string[]) || [];
    const wordDetails: Array<{
      word: string;
      valid: boolean;
      meanings?: Array<{
        partOfSpeech: string;
        definitions: Array<{ definition: string; example?: string }>;
      }>;
    }> = [];

    // 尝试获取每个单词的解释
    for (const word of wordsSpelled) {
      try {
        const dictRes = await fetch(
          `https://api.dictionaryapi.dev/api/v2/entries/en/${word}`
        );
        if (dictRes.ok) {
          const dictData = await dictRes.json();
          wordDetails.push({
            word,
            valid: true,
            meanings: dictData[0]?.meanings?.slice(0, 2).map((m: { partOfSpeech: string; definitions: { definition: string; example?: string }[] }) => ({
              partOfSpeech: m.partOfSpeech,
              definitions: (m.definitions || []).slice(0, 2).map((d: { definition: string; example?: string }) => ({
                definition: d.definition,
                example: d.example,
              })),
            })),
          });
        } else {
          wordDetails.push({ word, valid: false });
        }
      } catch {
        wordDetails.push({ word, valid: false });
      }
    }

    return NextResponse.json({
      success: true,
      record: {
        id: record.id,
        score: record.score,
        rank: record.rank,
        totalRounds: record.total_rounds,
        wordsSpelled: wordDetails,
        opponentType: record.opponent_type,
        playedAt: record.played_at,
        user: user || { id: record.user_id, username: "未知用户" },
      },
    });
  } catch (error) {
    console.error("游戏详情错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
