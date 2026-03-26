import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { initializeGame } from "@/lib/game-engine";
import { 
  createAIPlayer, 
  getAIDifficultyByGrade,
  selectWord,
  getAIThinkTime,
  AIDifficulty,
} from "@/lib/ai-opponent";
import { DEFAULT_GAME_CONFIG } from "@/lib/types/game";

/**
 * 创建游戏 API
 * POST /api/game/create
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      playerId, 
      playerGrade, 
      opponentType = 'ai', 
      playerCount = 2,
      aiDifficulty: requestedDifficulty,
    } = body;

    if (!playerId || !playerGrade) {
      return NextResponse.json(
        { error: "缺少玩家信息" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 获取玩家信息
    const { data: user, error: userError } = await client
      .from("users")
      .select("id, username, grade, real_grade")
      .eq("id", playerId)
      .single();

    if (userError || !user) {
      return NextResponse.json(
        { error: "玩家不存在" },
        { status: 404 }
      );
    }

    // 创建玩家列表
    const players = [
      {
        id: user.id,
        username: user.username,
        grade: user.grade,
        isAI: false,
      },
    ];

    // 添加AI对手
    if (opponentType === 'ai') {
      const aiCount = playerCount - 1;
      // 优先使用用户选择的难度，否则根据玩家等级自动选择
      const difficulty: AIDifficulty = requestedDifficulty || getAIDifficultyByGrade(user.real_grade);
      
      for (let i = 0; i < aiCount; i++) {
        players.push(createAIPlayer(difficulty, i));
      }
    }

    // 初始化游戏
    const gameState = initializeGame(players, DEFAULT_GAME_CONFIG);

    return NextResponse.json({
      success: true,
      game: gameState,
    });
  } catch (error) {
    console.error("创建游戏错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
