'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface WordItem {
  id: number;
  word: string;
  status: 'unlearned' | 'learned' | 'mastered';
  game_score: number;
  definition?: string;
  example?: string;
  phonetic?: string;
}

interface GameUser {
  id: string;
  username: string;
  grade: number;
}

type ReviewMode = 'flashcard' | 'quiz';

export default function ReviewPage() {
  const router = useRouter();
  const [user, setUser] = useState<GameUser | null>(null);
  const [words, setWords] = useState<WordItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reviewMode, setReviewMode] = useState<ReviewMode>('flashcard');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [reviewStats, setReviewStats] = useState({ correct: 0, incorrect: 0 });
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/');
      return;
    }

    try {
      const userData = JSON.parse(userStr);
      setUser(userData);
      loadWords(userData.id);
    } catch {
      router.push('/');
    }
  }, [router]);

  const loadWords = async (userId: string) => {
    try {
      const response = await fetch(`/api/user/words?userId=${userId}`);
      const data = await response.json();

      if (data.success) {
        // 只复习已学习的单词（不包括已掌握的）
        const wordsToReview = (data.words || []).filter(
          (w: WordItem) => w.status === 'learned' || w.status === 'unlearned'
        );

        // 获取单词详情
        const wordsWithDetails = await Promise.all(
          wordsToReview.map(async (word: WordItem) => {
            try {
              const dictResponse = await fetch(`/api/dictionary?word=${word.word}`);
              const dictData = await dictResponse.json();
              if (dictData.valid) {
                return {
                  ...word,
                  definition: dictData.meanings?.[0]?.definitions?.[0]?.definition,
                  example: dictData.meanings?.[0]?.definitions?.[0]?.example,
                  phonetic: dictData.phonetic,
                };
              }
            } catch {
              // 忽略错误
            }
            return word;
          })
        );

        // 随机打乱顺序
        const shuffled = wordsWithDetails.sort(() => Math.random() - 0.5);
        setWords(shuffled);
      }
    } catch {
      toast.error('加载单词失败');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCorrect = useCallback(async () => {
    if (!user) return;

    const currentWord = words[currentIndex];
    
    // 更新状态为已掌握
    await fetch('/api/user/words', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        words: [{ word: currentWord.word, status: 'mastered', gameScore: currentWord.game_score }],
      }),
    });

    setReviewStats(prev => ({ ...prev, correct: prev.correct + 1 }));
    nextWord();
  }, [user, words, currentIndex]);

  const handleIncorrect = useCallback(() => {
    setReviewStats(prev => ({ ...prev, incorrect: prev.incorrect + 1 }));
    nextWord();
  }, []);

  const nextWord = () => {
    if (currentIndex + 1 >= words.length) {
      setIsFinished(true);
    } else {
      setCurrentIndex(prev => prev + 1);
      setShowAnswer(false);
    }
  };

  const restartReview = () => {
    setCurrentIndex(0);
    setShowAnswer(false);
    setReviewStats({ correct: 0, incorrect: 0 });
    setIsFinished(false);
    // 重新打乱
    setWords(prev => [...prev].sort(() => Math.random() - 0.5));
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-400 via-pink-300 to-yellow-200">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  if (words.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4 flex items-center justify-center">
        <Card className="w-full max-w-md backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardContent className="p-8 text-center">
            <div className="text-6xl mb-4">📚</div>
            <h2 className="text-2xl font-bold mb-2">没有需要复习的单词</h2>
            <p className="text-gray-500 mb-6">去游戏中学习更多新单词吧！</p>
            <Button onClick={() => router.push('/lobby')} className="bg-purple-500 hover:bg-purple-600">
              返回大厅
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isFinished) {
    const total = reviewStats.correct + reviewStats.incorrect;
    const accuracy = total > 0 ? Math.round((reviewStats.correct / total) * 100) : 0;

    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4 flex items-center justify-center">
        <Card className="w-full max-w-md backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardHeader className="text-center">
            <div className="text-6xl mb-4">🎉</div>
            <CardTitle className="text-2xl">复习完成！</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-4 bg-green-50 rounded-xl">
                <div className="text-2xl font-bold text-green-600">{reviewStats.correct}</div>
                <div className="text-sm text-gray-500">正确</div>
              </div>
              <div className="p-4 bg-red-50 rounded-xl">
                <div className="text-2xl font-bold text-red-600">{reviewStats.incorrect}</div>
                <div className="text-sm text-gray-500">错误</div>
              </div>
              <div className="p-4 bg-purple-50 rounded-xl">
                <div className="text-2xl font-bold text-purple-600">{accuracy}%</div>
                <div className="text-sm text-gray-500">正确率</div>
              </div>
            </div>

            <Progress value={accuracy} className="h-3" />

            <div className="flex gap-4">
              <Button onClick={restartReview} className="flex-1 bg-purple-500 hover:bg-purple-600">
                再复习一次
              </Button>
              <Button variant="outline" onClick={() => router.push('/vocabulary')} className="flex-1">
                查看单词本
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentWord = words[currentIndex];
  const progress = ((currentIndex + 1) / words.length) * 100;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4">
      <div className="max-w-2xl mx-auto">
        {/* 顶部进度 */}
        <Card className="mb-6 backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-600">
                复习进度: {currentIndex + 1} / {words.length}
              </span>
              <div className="flex gap-2">
                <Badge className="bg-green-500 text-white">✓ {reviewStats.correct}</Badge>
                <Badge className="bg-red-500 text-white">✗ {reviewStats.incorrect}</Badge>
              </div>
            </div>
            <Progress value={progress} className="h-2" />
          </CardContent>
        </Card>

        {/* 模式选择 */}
        <div className="flex gap-4 mb-6 justify-center">
          <Button
            variant={reviewMode === 'flashcard' ? 'default' : 'outline'}
            onClick={() => setReviewMode('flashcard')}
            className={reviewMode === 'flashcard' ? 'bg-purple-500' : 'border-white text-white'}
          >
            📝 闪卡模式
          </Button>
          <Button
            variant="outline"
            onClick={() => router.push('/vocabulary')}
            className="border-white text-white"
          >
            📚 单词本
          </Button>
        </div>

        {/* 闪卡 */}
        <Card className="backdrop-blur-sm bg-white/90 shadow-2xl border-0 min-h-[400px]">
          <CardContent className="p-8 flex flex-col items-center justify-center min-h-[400px]">
            {!showAnswer ? (
              <>
                {/* 正面 - 单词 */}
                <div className="text-center">
                  <div className="text-6xl font-bold text-purple-700 mb-4">
                    {currentWord.word}
                  </div>
                  {currentWord.phonetic && (
                    <div className="text-xl text-gray-500 mb-8">
                      {currentWord.phonetic}
                    </div>
                  )}
                  <Button
                    onClick={() => setShowAnswer(true)}
                    className="bg-purple-500 hover:bg-purple-600 text-lg px-8 py-4"
                  >
                    显示答案
                  </Button>
                </div>
              </>
            ) : (
              <>
                {/* 背面 - 答案 */}
                <div className="text-center mb-8">
                  <div className="text-4xl font-bold text-purple-700 mb-2">
                    {currentWord.word}
                  </div>
                  {currentWord.phonetic && (
                    <div className="text-lg text-gray-500 mb-4">
                      {currentWord.phonetic}
                    </div>
                  )}
                  <div className="w-16 h-0.5 bg-gray-300 mx-auto my-4"></div>
                  {currentWord.definition && (
                    <div className="text-xl text-gray-700 mb-4">
                      {currentWord.definition}
                    </div>
                  )}
                  {currentWord.example && (
                    <div className="text-gray-500 italic">
                      例: {currentWord.example}
                    </div>
                  )}
                </div>

                <div className="flex gap-4">
                  <Button
                    onClick={handleIncorrect}
                    variant="destructive"
                    className="text-lg px-8 py-4"
                  >
                    ✗ 不认识
                  </Button>
                  <Button
                    onClick={handleCorrect}
                    className="bg-green-500 hover:bg-green-600 text-lg px-8 py-4"
                  >
                    ✓ 认识
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
