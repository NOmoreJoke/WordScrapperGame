'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';

interface WordItem {
  id: number;
  word: string;
  status: 'unlearned' | 'learned' | 'mastered';
  game_score: number;
  learned_at: string | null;
  mastered_at: string | null;
  created_at: string;
  definition?: string;
  example?: string;
  phonetic?: string;
}

interface GameUser {
  id: string;
  username: string;
  grade: number;
}

export default function VocabularyPage() {
  const router = useRouter();
  const [user, setUser] = useState<GameUser | null>(null);
  const [words, setWords] = useState<WordItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [selectedWord, setSelectedWord] = useState<WordItem | null>(null);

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
        // 获取每个单词的详情
        const wordsWithDetails = await Promise.all(
          (data.words || []).map(async (word: WordItem) => {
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
        setWords(wordsWithDetails);
      }
    } catch {
      toast.error('加载单词失败');
    } finally {
      setIsLoading(false);
    }
  };

  const updateWordStatus = async (word: string, newStatus: 'learned' | 'mastered') => {
    if (!user) return;

    try {
      const response = await fetch('/api/user/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          words: [{ word, status: newStatus, gameScore: 0 }],
        }),
      });

      if (response.ok) {
        setWords(prev =>
          prev.map(w =>
            w.word === word ? { ...w, status: newStatus } : w
          )
        );
        toast.success('状态已更新');
      }
    } catch {
      toast.error('更新失败');
    }
  };

  const deleteWord = async (word: string) => {
    if (!user) return;

    try {
      const response = await fetch(`/api/user/words/delete?userId=${user.id}&word=${word}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setWords(prev => prev.filter(w => w.word !== word));
        toast.success('单词已删除');
        setSelectedWord(null);
      }
    } catch {
      toast.error('删除失败');
    }
  };

  const filteredWords = words.filter(word => {
    const matchesSearch = word.word.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab =
      activeTab === 'all' ||
      (activeTab === 'mastered' && word.status === 'mastered') ||
      (activeTab === 'learned' && word.status === 'learned') ||
      (activeTab === 'unlearned' && word.status === 'unlearned');
    return matchesSearch && matchesTab;
  });

  const stats = {
    total: words.length,
    mastered: words.filter(w => w.status === 'mastered').length,
    learned: words.filter(w => w.status === 'learned').length,
    unlearned: words.filter(w => w.status === 'unlearned').length,
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-400 via-pink-300 to-yellow-200">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4">
      <div className="max-w-4xl mx-auto">
        {/* 顶部导航 */}
        <Card className="mb-6 backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-800">📚 我的单词本</h1>
                <p className="text-gray-500 text-sm">管理你学过的单词</p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => router.push('/review')}
                  className="border-green-500 text-green-600 hover:bg-green-50"
                >
                  🔄 开始复习
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push('/lobby')}
                  className="border-purple-300 text-purple-600 hover:bg-purple-50"
                >
                  返回大厅
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 统计卡片 */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-purple-600">{stats.total}</div>
              <div className="text-gray-500 text-sm">总单词</div>
            </CardContent>
          </Card>
          <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-green-600">{stats.mastered}</div>
              <div className="text-gray-500 text-sm">已掌握</div>
            </CardContent>
          </Card>
          <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-blue-600">{stats.learned}</div>
              <div className="text-gray-500 text-sm">学习中</div>
            </CardContent>
          </Card>
          <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-gray-500">{stats.unlearned}</div>
              <div className="text-gray-500 text-sm">未学习</div>
            </CardContent>
          </Card>
        </div>

        {/* 搜索和筛选 */}
        <Card className="mb-6 backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row gap-4">
              <Input
                placeholder="搜索单词..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1"
              />
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full md:w-auto">
                <TabsList>
                  <TabsTrigger value="all">全部</TabsTrigger>
                  <TabsTrigger value="mastered">已掌握</TabsTrigger>
                  <TabsTrigger value="learned">学习中</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardContent>
        </Card>

        {/* 单词列表 */}
        <Card className="backdrop-blur-sm bg-white/90 shadow-xl border-0">
          <CardContent className="p-4">
            {filteredWords.length > 0 ? (
              <div className="space-y-3">
                {filteredWords.map((word) => (
                  <div
                    key={word.id}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-xl hover:bg-gray-100 cursor-pointer transition-colors"
                    onClick={() => setSelectedWord(word)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="text-2xl font-bold text-purple-700">{word.word}</div>
                      {word.phonetic && (
                        <span className="text-gray-500 text-sm">{word.phonetic}</span>
                      )}
                      {word.status === 'mastered' && (
                        <Badge className="bg-green-500 text-white">已掌握</Badge>
                      )}
                      {word.status === 'learned' && (
                        <Badge className="bg-blue-500 text-white">学习中</Badge>
                      )}
                      {word.status === 'unlearned' && (
                        <Badge className="bg-gray-400 text-white">未学习</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {word.game_score > 0 && (
                        <Badge variant="outline" className="border-yellow-500 text-yellow-600">
                          +{word.game_score} 分
                        </Badge>
                      )}
                      <span className="text-gray-400 text-sm">点击查看详情 →</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-gray-500 py-12">
                {searchQuery ? '没有找到匹配的单词' : '单词本是空的，快去游戏中学习新单词吧！'}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 单词详情弹窗 */}
        {selectedWord && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <Card className="w-full max-w-lg backdrop-blur-sm bg-white/95 shadow-2xl">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-2xl">{selectedWord.word}</CardTitle>
                    {selectedWord.phonetic && (
                      <CardDescription>{selectedWord.phonetic}</CardDescription>
                    )}
                  </div>
                  <Button variant="ghost" onClick={() => setSelectedWord(null)}>
                    ✕
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {selectedWord.definition && (
                  <div>
                    <div className="text-sm text-gray-500 mb-1">释义</div>
                    <div className="text-gray-700">{selectedWord.definition}</div>
                  </div>
                )}
                {selectedWord.example && (
                  <div>
                    <div className="text-sm text-gray-500 mb-1">例句</div>
                    <div className="text-gray-600 italic">{selectedWord.example}</div>
                  </div>
                )}
                {selectedWord.game_score > 0 && (
                  <div>
                    <div className="text-sm text-gray-500 mb-1">游戏得分</div>
                    <Badge className="bg-yellow-500 text-yellow-900">
                      {selectedWord.game_score} 分
                    </Badge>
                  </div>
                )}

                <div className="flex gap-2 pt-4 border-t">
                  {selectedWord.status !== 'mastered' && (
                    <Button
                      onClick={() => {
                        updateWordStatus(selectedWord.word, 'mastered');
                        setSelectedWord({ ...selectedWord, status: 'mastered' });
                      }}
                      className="flex-1 bg-green-500 hover:bg-green-600"
                    >
                      标记为已掌握
                    </Button>
                  )}
                  {selectedWord.status === 'mastered' && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        updateWordStatus(selectedWord.word, 'learned');
                        setSelectedWord({ ...selectedWord, status: 'learned' });
                      }}
                      className="flex-1"
                    >
                      重新学习
                    </Button>
                  )}
                  <Button
                    variant="destructive"
                    onClick={() => deleteWord(selectedWord.word)}
                  >
                    删除
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
