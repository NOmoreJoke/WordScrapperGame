import { NextRequest, NextResponse } from "next/server";

/**
 * 词典 API
 * GET /api/dictionary?word=xxx
 */

interface DictionaryEntry {
  word: string;
  phonetic?: string;
  meanings: Array<{
    partOfSpeech: string;
    definitions: Array<{
      definition: string;
      example?: string;
    }>;
  }>;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const word = searchParams.get("word");

    if (!word) {
      return NextResponse.json(
        { error: "请提供单词" },
        { status: 400 }
      );
    }

    // 调用 Free Dictionary API
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${word.toLowerCase()}`
    );

    if (!response.ok) {
      // 单词不存在
      return NextResponse.json({
        success: false,
        valid: false,
        word,
        error: "单词不存在",
      });
    }

    const data: DictionaryEntry[] = await response.json();

    if (!Array.isArray(data) || data.length === 0) {
      return NextResponse.json({
        success: false,
        valid: false,
        word,
        error: "未找到单词定义",
      });
    }

    const entry = data[0];

    // 格式化输出
    const result = {
      success: true,
      valid: true,
      word: entry.word,
      phonetic: entry.phonetic || "",
      meanings: entry.meanings.map(meaning => ({
        partOfSpeech: meaning.partOfSpeech,
        definitions: meaning.definitions.slice(0, 3).map(def => ({
          definition: def.definition,
          example: def.example || "",
        })),
      })),
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("词典查询错误:", error);
    return NextResponse.json(
      { error: "查询失败" },
      { status: 500 }
    );
  }
}
