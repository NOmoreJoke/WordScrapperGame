import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import bcrypt from "bcryptjs";

/**
 * 获取用户设置
 * GET /api/user/settings?userId=xxx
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

    const { data: user, error } = await client
      .from("users")
      .select("id, username, age, grade, real_grade, created_at, updated_at")
      .eq("id", userId)
      .single();

    if (error || !user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    // 获取用户统计
    const { count: gameCount } = await client
      .from("game_records")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    const { count: wordCount } = await client
      .from("user_word_status")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);

    return NextResponse.json({
      success: true,
      settings: {
        id: user.id,
        username: user.username,
        age: user.age,
        grade: user.grade,
        realGrade: user.real_grade,
        createdAt: user.created_at,
        updatedAt: user.updated_at,
        stats: {
          totalGames: gameCount || 0,
          totalWords: wordCount || 0,
        },
      },
    });
  } catch (error) {
    console.error("获取用户设置失败:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}

/**
 * 更新用户设置
 * PUT /api/user/settings
 */
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, username, grade, age } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "缺少用户ID" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 检查用户名是否已被占用
    if (username) {
      const { data: existingUser } = await client
        .from("users")
        .select("id")
        .eq("username", username)
        .neq("id", userId)
        .single();

      if (existingUser) {
        return NextResponse.json(
          { error: "用户名已被占用" },
          { status: 400 }
        );
      }
    }

    // 更新用户信息
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (username) updateData.username = username;
    if (grade !== undefined) updateData.grade = grade;
    if (age !== undefined) updateData.age = age;

    const { error } = await client
      .from("users")
      .update(updateData)
      .eq("id", userId);

    if (error) {
      console.error("更新用户设置失败:", error);
      return NextResponse.json(
        { error: "更新失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "设置已更新",
    });
  } catch (error) {
    console.error("更新用户设置错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}

/**
 * 修改密码
 * POST /api/user/settings (with action=changePassword)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, currentPassword, newPassword } = body;

    if (!userId || !currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "参数不完整" },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "新密码至少需要6个字符" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 获取当前密码
    const { data: user, error: userError } = await client
      .from("users")
      .select("password_hash")
      .eq("id", userId)
      .single();

    if (userError || !user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    // 验证当前密码
    const isValid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isValid) {
      return NextResponse.json(
        { error: "当前密码错误" },
        { status: 400 }
      );
    }

    // 加密新密码
    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    // 更新密码
    const { error: updateError } = await client
      .from("users")
      .update({
        password_hash: newPasswordHash,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (updateError) {
      console.error("更新密码失败:", updateError);
      return NextResponse.json(
        { error: "密码更新失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "密码已更新",
    });
  } catch (error) {
    console.error("修改密码错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
