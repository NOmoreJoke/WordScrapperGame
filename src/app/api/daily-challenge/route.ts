import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

// 生成每日挑战字母（基于日期的确定性随机）
function generateDailyLetters(date: Date): string[] {
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  
  // 使用简单的伪随机算法
  const random = (s: number) => {
    const x = Math.sin(s) * 10000;
    return x - Math.floor(x);
  };
  
  // 生成12个字母（保证有一定数量的元音）
  const vowels = 'AEIOU';
  const consonants = 'BCDFGHJKLMNPQRSTVWXYZ';
  
  const result: string[] = [];
  
  // 先添加3个元音
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(random(seed + i * 100) * vowels.length);
    result.push(vowels[idx]);
  }
  
  // 添加9个辅音
  for (let i = 0; i < 9; i++) {
    const idx = Math.floor(random(seed + i * 200 + 1000) * consonants.length);
    result.push(consonants[idx]);
  }
  
  // 打乱顺序
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random(seed + i * 300) * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  
  return result;
}

/**
 * 获取每日挑战
 * GET /api/daily-challenge
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const letters = generateDailyLetters(today);
    const dateStr = today.toISOString().split('T')[0];
    
    const client = getSupabaseClient();
    
    // 获取今日排行榜
    const { data: leaderboard, error: leaderboardError } = await client
      .from("daily_challenges")
      .select(`
        id,
        user_id,
        score,
        words_count,
        created_at,
        users!inner(id, username, grade)
      `)
      .eq("challenge_date", dateStr)
      .order("score", { ascending: false })
      .limit(10);
    
    if (leaderboardError) {
      console.error("获取排行榜失败:", leaderboardError);
    }
    
    // 获取用户今日最佳成绩
    let userBest = null;
    if (userId) {
      const { data: userRecord } = await client
        .from("daily_challenges")
        .select("score, words_count, words")
        .eq("user_id", userId)
        .eq("challenge_date", dateStr)
        .order("score", { ascending: false })
        .limit(1)
        .single();
      
      if (userRecord) {
        userBest = {
          score: userRecord.score,
          wordsCount: userRecord.words_count,
          words: userRecord.words,
        };
      }
    }
    
    // 检查用户是否已完成今日挑战
    let hasCompleted = false;
    if (userId) {
      const { count } = await client
        .from("daily_challenges")
        .select("*", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("challenge_date", dateStr);
      
      hasCompleted = (count || 0) > 0;
    }
    
    // 格式化排行榜
    const formattedLeaderboard = (leaderboard || []).map((record, index) => {
      const userData = Array.isArray(record.users) ? record.users[0] : record.users;
      return {
        rank: index + 1,
        userId: record.user_id,
        username: userData?.username || 'Unknown',
        grade: userData?.grade || 1,
        score: record.score,
        wordsCount: record.words_count,
      };
    });
    
    return NextResponse.json({
      success: true,
      challenge: {
        date: dateStr,
        letters,
        hasCompleted,
      },
      userBest,
      leaderboard: formattedLeaderboard,
    });
  } catch (error) {
    console.error("获取每日挑战错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}

/**
 * 提交每日挑战
 * POST /api/daily-challenge
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, score, wordsCount, words } = body;
    
    if (!userId || score === undefined) {
      return NextResponse.json(
        { error: "缺少必要参数" },
        { status: 400 }
      );
    }
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dateStr = today.toISOString().split('T')[0];
    
    const client = getSupabaseClient();
    
    // 检查今日是否已有记录
    const { data: existingRecord } = await client
      .from("daily_challenges")
      .select("id, score")
      .eq("user_id", userId)
      .eq("challenge_date", dateStr)
      .order("score", { ascending: false })
      .limit(1)
      .single();
    
    if (existingRecord && existingRecord.score >= score) {
      // 已有更好的成绩，不更新
      return NextResponse.json({
        success: true,
        isNewBest: false,
        message: "已有更好的成绩",
      });
    }
    
    // 插入或更新记录
    if (existingRecord) {
      // 更新更好的成绩
      const { error } = await client
        .from("daily_challenges")
        .update({
          score,
          words_count: wordsCount || 0,
          words: words || [],
          created_at: new Date().toISOString(),
        })
        .eq("id", existingRecord.id);
      
      if (error) {
        console.error("更新每日挑战失败:", error);
        return NextResponse.json(
          { error: "保存失败" },
          { status: 500 }
        );
      }
    } else {
      // 插入新记录
      const { error } = await client
        .from("daily_challenges")
        .insert({
          user_id: userId,
          challenge_date: dateStr,
          score,
          words_count: wordsCount || 0,
          words: words || [],
        });
      
      if (error) {
        console.error("保存每日挑战失败:", error);
        return NextResponse.json(
          { error: "保存失败" },
          { status: 500 }
        );
      }
      
      // 首次完成每日挑战，更新用户积分
      try {
        // 直接更新用户积分
        const { data: userData } = await client
          .from("users")
          .select("points")
          .eq("id", userId)
          .single();
        
        if (userData) {
          await client
            .from("users")
            .update({ points: (userData.points || 0) + 20 })
            .eq("id", userId);
        }
      } catch {
        // 忽略积分更新错误
      }
    }
    
    return NextResponse.json({
      success: true,
      isNewBest: true,
      bonusPoints: existingRecord ? 0 : 20,
    });
  } catch (error) {
    console.error("提交每日挑战错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
