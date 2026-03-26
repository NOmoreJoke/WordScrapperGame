import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { compare } from "bcryptjs";

/**
 * 用户登录 API
 * POST /api/auth/login
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password } = body;

    // 参数验证
    if (!username || !password) {
      return NextResponse.json(
        { error: "请输入用户名和密码" },
        { status: 400 }
      );
    }

    const client = getSupabaseClient();

    // 查询用户
    const { data: user, error } = await client
      .from("users")
      .select("*")
      .eq("username", username)
      .single();

    console.log("查询结果:", { 
      user: user?.username, 
      error, 
      hasPassword: !!user?.password_hash,
      allFields: user ? Object.keys(user) : [],
    });

    if (error || !user) {
      console.error("查询错误:", error);
      return NextResponse.json(
        { error: "用户名或密码错误" },
        { status: 401 }
      );
    }

    // 验证密码
    console.log("验证密码:", { input: password, hash: user.password_hash?.substring(0, 20) + '...' });
    const isValid = await compare(password, user.password_hash);
    console.log("验证结果:", isValid);

    if (!isValid) {
      return NextResponse.json(
        { error: "用户名或密码错误" },
        { status: 401 }
      );
    }

    // 检查是否需要更新年级（每年9月1日）
    const now = new Date();
    const gradeUpdatedAt = user.grade_updated_at ? new Date(user.grade_updated_at) : new Date(user.created_at);
    
    let shouldUpdateGrade = false;
    let newGrade = user.grade;
    
    // 如果距离上次更新已过一年且当前是9月或之后
    const yearsSinceUpdate = now.getFullYear() - gradeUpdatedAt.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-12
    
    if (yearsSinceUpdate >= 1 || 
        (yearsSinceUpdate === 0 && currentMonth >= 9 && gradeUpdatedAt.getMonth() + 1 < 9)) {
      // 如果当前年级小于12，则升级
      if (user.grade < 12) {
        newGrade = Math.min(user.grade + 1, 12);
        shouldUpdateGrade = true;
      }
    }
    
    // 更新年级（如果需要）
    if (shouldUpdateGrade) {
      await client
        .from("users")
        .update({
          grade: newGrade,
          grade_updated_at: now.toISOString(),
        })
        .eq("id", user.id);
      
      user.grade = newGrade;
      user.grade_updated_at = now.toISOString();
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
    console.error("登录错误:", error);
    return NextResponse.json(
      { error: "服务器错误" },
      { status: 500 }
    );
  }
}
