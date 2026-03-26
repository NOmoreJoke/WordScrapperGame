import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

/**
 * 获取签到状态
 * GET /api/checkin?userId=xxx
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { error: "缺少用户ID" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();
    const today = new Date().toISOString().split("T")[0];

    // 检查今天是否已签到
    const { data: todayCheckIn } = await client
      .from("daily_check_ins")
      .select("*")
      .eq("user_id", userId)
      .eq("check_in_date", today)
      .single();

    // 获取签到历史（最近30天）
    const { data: history } = await client
      .from("daily_check_ins")
      .select("check_in_date, streak_days, reward_points")
      .eq("user_id", userId)
      .order("check_in_date", { ascending: false })
      .limit(30);

    // 获取最长连续签到天数
    const { data: lastCheckIn } = await client
      .from("daily_check_ins")
      .select("streak_days")
      .eq("user_id", userId)
      .order("check_in_date", { ascending: false })
      .limit(1)
      .single();

    // 计算总签到天数
    const totalDays = (history || []).length;
    const currentStreak = todayCheckIn ? todayCheckIn.streak_days : 0;
    const maxStreak = lastCheckIn?.streak_days || 0;

    // 计算本月签到天数
    const thisMonth = new Date().toISOString().slice(0, 7);
    const { count: monthlyDays } = await client
      .from("daily_check_ins")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("check_in_date", `${thisMonth}-01`);

    return NextResponse.json({
      success: true,
      checkIn: {
        todayCheckedIn: !!todayCheckIn,
        currentStreak,
        maxStreak,
        totalDays,
        monthlyDays: monthlyDays || 0,
        history: (history || []).map((h) => ({
          date: h.check_in_date,
          streak: h.streak_days,
          points: h.reward_points,
        })),
      },
    });
  } catch (error) {
    console.error("获取签到状态失败:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}

/**
 * 执行签到
 * POST /api/checkin
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "缺少用户ID" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();
    const today = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];

    // 检查今天是否已签到
    const { data: todayCheckIn } = await client
      .from("daily_check_ins")
      .select("*")
      .eq("user_id", userId)
      .eq("check_in_date", today)
      .single();

    if (todayCheckIn) {
      return NextResponse.json({
        success: true,
        message: "今天已经签到了",
        isNew: false,
        checkIn: todayCheckIn,
      });
    }

    // 获取昨天的签到记录
    const { data: yesterdayCheckIn } = await client
      .from("daily_check_ins")
      .select("streak_days")
      .eq("user_id", userId)
      .eq("check_in_date", yesterday)
      .single();

    // 计算连续签到天数
    const streakDays = yesterdayCheckIn ? yesterdayCheckIn.streak_days + 1 : 1;

    // 计算奖励积分（基础积分 + 连续签到奖励）
    const basePoints = 10;
    const streakBonus = Math.min(streakDays * 2, 50); // 最多额外50分
    const totalPoints = basePoints + streakBonus;

    // 插入签到记录
    const { data: newCheckIn, error } = await client
      .from("daily_check_ins")
      .insert({
        user_id: userId,
        check_in_date: today,
        streak_days: streakDays,
        reward_points: totalPoints,
      })
      .select()
      .single();

    if (error) {
      console.error("签到失败:", error);
      return NextResponse.json(
        { error: "签到失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `签到成功！获得 ${totalPoints} 积分`,
      isNew: true,
      checkIn: {
        ...newCheckIn,
        streakBonus,
      },
    });
  } catch (error) {
    console.error("签到错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
