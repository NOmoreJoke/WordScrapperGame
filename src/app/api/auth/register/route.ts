import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { hash, compare } from "bcryptjs";

/**
 * 用户注册 API
 * POST /api/auth/register
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password, age, grade } = body;

    // 参数验证
    if (!username || !password || !grade) {
      return NextResponse.json(
        { error: "缺少必填参数" },
        { status: 400 }
      );
    }

    if (username.length < 2 || username.length > 50) {
      return NextResponse.json(
        { error: "用户名长度需在2-50个字符之间" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "密码长度至少6个字符" },
        { status: 400 }
      );
    }

    if (grade < 1 || grade > 12) {
      return NextResponse.json(
        { error: "年级需在K1-K12之间" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 检查用户名是否已存在
    const { data: existingUser } = await client
      .from("users")
      .select("id")
      .eq("username", username)
      .single();

    if (existingUser) {
      return NextResponse.json(
        { error: "用户名已存在" },
        { status: 400 }
      );
    }

    // 加密密码
    const passwordHash = await hash(password, 10);

    // 创建用户
    const { data: user, error } = await client
      .from("users")
      .insert({
        username,
        password_hash: passwordHash,
        age: age || null,
        grade,
        real_grade: grade, // 初始真实年级等于设置的年级
      })
      .select("id, username, age, grade, real_grade, created_at")
      .single();

    if (error) {
      console.error("创建用户失败:", error);
      return NextResponse.json(
        { error: "注册失败，请稍后重试" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        age: user.age,
        grade: user.grade,
        realGrade: user.real_grade,
        createdAt: user.created_at,
      },
    });
  } catch (error) {
    console.error("注册错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
