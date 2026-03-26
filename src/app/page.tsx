'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  Sparkles, 
  Trophy, 
  Brain, 
  Zap, 
  BookOpen, 
  Users, 
  Target, 
  Star,
  ChevronRight,
  Play,
} from 'lucide-react';

// 滚动字母动画组件
const LetterAnimation = () => {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const [displayLetters, setDisplayLetters] = useState<string[]>([]);
  
  useEffect(() => {
    const interval = setInterval(() => {
      setDisplayLetters(
        Array(8).fill(0).map(() => letters[Math.floor(Math.random() * letters.length)])
      );
    }, 150);
    return () => clearInterval(interval);
  }, []);
  
  return (
    <div className="flex gap-2 justify-center">
      {displayLetters.map((letter, i) => (
        <div
          key={i}
          className="w-12 h-14 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold text-xl shadow-lg animate-bounce"
          style={{ animationDelay: `${i * 100}ms` }}
        >
          {letter}
        </div>
      ))}
    </div>
  );
};

// 功能卡片组件
const FeatureCard = ({ icon: Icon, title, description, color }: {
  icon: React.ElementType;
  title: string;
  description: string;
  color: string;
}) => (
  <div className="group p-6 rounded-2xl bg-white/80 backdrop-blur-sm shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 border border-gray-100">
    <div className={`w-14 h-14 rounded-xl ${color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
      <Icon className="w-7 h-7 text-white" />
    </div>
    <h3 className="text-xl font-bold text-gray-800 mb-2">{title}</h3>
    <p className="text-gray-600">{description}</p>
  </div>
);

// 游戏预览组件
const GamePreview = () => (
  <div className="relative">
    <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-3xl blur-3xl" />
    <div className="relative bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 rounded-3xl p-8 shadow-2xl">
      {/* 模拟游戏界面 */}
      <div className="text-center mb-4">
        <Badge className="bg-yellow-500 text-yellow-900 px-4 py-1 text-lg">
          第 3 / 10 轮
        </Badge>
      </div>
      
      {/* 模拟玩家状态 */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white/20 rounded-xl p-3 text-center backdrop-blur-sm">
          <div className="text-white/60 text-sm">🤖 AI Alpha</div>
          <div className="text-white font-bold text-xl">120</div>
        </div>
        <div className="bg-yellow-500/30 rounded-xl p-3 text-center border-2 border-yellow-400">
          <div className="text-yellow-200 text-sm">👤 你</div>
          <div className="text-white font-bold text-xl">185</div>
        </div>
        <div className="bg-white/20 rounded-xl p-3 text-center backdrop-blur-sm">
          <div className="text-white/60 text-sm">🤖 AI Beta</div>
          <div className="text-white font-bold text-xl">95</div>
        </div>
      </div>
      
      {/* 模拟拼写区域 */}
      <div className="bg-white/90 rounded-2xl p-4 mb-6">
        <div className="text-center text-gray-500 text-sm mb-2">当前单词</div>
        <div className="flex gap-2 justify-center">
          {['W', 'O', 'R', 'D'].map((letter, i) => (
            <div
              key={i}
              className="w-12 h-14 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold text-xl shadow-lg"
            >
              {letter}
            </div>
          ))}
        </div>
        <div className="text-center mt-2">
          <Badge className="bg-green-500 text-white">+12 分</Badge>
        </div>
      </div>
      
      {/* 模拟手牌 */}
      <div className="flex gap-2 justify-center flex-wrap">
        {['A', 'E', 'I', 'O', 'U', 'S', 'T', '★'].map((letter, i) => (
          <div
            key={i}
            className={`w-10 h-12 rounded-lg flex items-center justify-center font-bold text-lg shadow-md ${
              letter === '★' 
                ? 'bg-gradient-to-br from-yellow-400 to-orange-500 text-white animate-pulse' 
                : ['A', 'E', 'I', 'O', 'U'].includes(letter)
                  ? 'bg-gradient-to-br from-green-400 to-emerald-500 text-white'
                  : 'bg-gradient-to-br from-blue-400 to-indigo-500 text-white'
            }`}
          >
            {letter}
          </div>
        ))}
      </div>
    </div>
  </div>
);

export default function LoginPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  
  // 登录表单
  const [loginData, setLoginData] = useState({
    username: '',
    password: '',
  });
  
  // 注册表单
  const [registerData, setRegisterData] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    age: '',
    grade: '1',
  });

  // 处理登录
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData),
      });
      
      const data = await response.json();
      
      if (data.success) {
        localStorage.setItem('user', JSON.stringify(data.user));
        toast.success('登录成功！');
        router.push('/lobby');
      } else {
        toast.error(data.error || '登录失败');
      }
    } catch {
      toast.error('网络错误，请稍后重试');
    } finally {
      setIsLoading(false);
    }
  };

  // 处理注册
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (registerData.password !== registerData.confirmPassword) {
      toast.error('两次密码输入不一致');
      return;
    }
    
    if (registerData.password.length < 6) {
      toast.error('密码长度至少6个字符');
      return;
    }
    
    setIsLoading(true);
    
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: registerData.username,
          password: registerData.password,
          age: registerData.age ? parseInt(registerData.age) : null,
          grade: parseInt(registerData.grade),
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        localStorage.setItem('user', JSON.stringify(data.user));
        toast.success('注册成功！');
        router.push('/lobby');
      } else {
        toast.error(data.error || '注册失败');
      }
    } catch {
      toast.error('网络错误，请稍后重试');
    } finally {
      setIsLoading(false);
    }
  };

  const gradeOptions = Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1),
    label: `K${i + 1} (${i < 6 ? '小学' : i < 9 ? '初中' : '高中'})`,
  }));

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-yellow-50">
      {/* 导航栏 */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-lg">
              <span className="text-xl">🎲</span>
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              Word Scrabble
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              onClick={() => setShowAuthModal(true)}
              className="text-gray-600"
            >
              登录
            </Button>
            <Button 
              onClick={() => setShowAuthModal(true)}
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white"
            >
              开始游戏
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero 区域 */}
      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <div className="space-y-4">
                <Badge className="bg-purple-100 text-purple-700 px-4 py-1 text-sm">
                  🎯 寓教于乐 · 轻松学英语
                </Badge>
                <h1 className="text-5xl lg:text-6xl font-bold text-gray-900 leading-tight">
                  用麻将玩法
                  <br />
                  <span className="bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                    学英语单词
                  </span>
                </h1>
                <p className="text-xl text-gray-600 leading-relaxed">
                  Word Scrabble 将经典拼字游戏与麻将玩法结合，
                  让你在紧张刺激的对战中轻松记忆单词，提升词汇量。
                </p>
              </div>
              
              <div className="flex flex-wrap gap-4">
                <Button 
                  size="lg"
                  onClick={() => setShowAuthModal(true)}
                  className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white text-lg px-8 py-6 shadow-lg hover:shadow-xl transition-all"
                >
                  <Play className="w-5 h-5 mr-2" />
                  免费开始
                </Button>
                <Button 
                  size="lg"
                  variant="outline"
                  className="text-lg px-8 py-6 border-purple-200 text-purple-600 hover:bg-purple-50"
                >
                  了解更多
                  <ChevronRight className="w-5 h-5 ml-1" />
                </Button>
              </div>
              
              {/* 统计数据 */}
              <div className="flex gap-8 pt-4">
                <div>
                  <div className="text-3xl font-bold text-gray-900">10K+</div>
                  <div className="text-gray-500">活跃玩家</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-gray-900">50K+</div>
                  <div className="text-gray-500">单词学习</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-gray-900">4.9</div>
                  <div className="text-gray-500 flex items-center gap-1">
                    <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                    评分
                  </div>
                </div>
              </div>
            </div>
            
            {/* 游戏预览 */}
            <div className="hidden lg:block">
              <GamePreview />
            </div>
          </div>
        </div>
      </section>

      {/* 字母动画区域 */}
      <section className="py-16 bg-gradient-to-r from-purple-600 via-pink-500 to-yellow-500">
        <div className="container mx-auto px-4">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-white mb-2">拼写你的单词</h2>
            <p className="text-white/80">从手牌中选择字母，拼出有效的英语单词</p>
          </div>
          <LetterAnimation />
        </div>
      </section>

      {/* 功能特色 */}
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">为什么选择 Word Scrabble？</h2>
            <p className="text-xl text-gray-600">独特的游戏体验，让学习变得有趣</p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={Sparkles}
              title="创新玩法"
              description="结合麻将与拼字游戏的独特玩法，让学习过程充满乐趣和挑战"
              color="bg-gradient-to-br from-purple-500 to-pink-500"
            />
            <FeatureCard
              icon={Brain}
              title="AI 对战"
              description="智能 AI 对手，根据你的水平自动调整难度，始终给你合适的挑战"
              color="bg-gradient-to-br from-blue-500 to-indigo-500"
            />
            <FeatureCard
              icon={BookOpen}
              title="单词学习"
              description="每个单词都有详细释义和例句，游戏结束后可复习巩固"
              color="bg-gradient-to-br from-green-500 to-emerald-500"
            />
            <FeatureCard
              icon={Trophy}
              title="成就系统"
              description="丰富的成就徽章等你解锁，记录你的每一步进步"
              color="bg-gradient-to-br from-yellow-500 to-orange-500"
            />
            <FeatureCard
              icon={Target}
              title="智能分级"
              description="根据年级和水平智能推荐单词难度，适合各个年龄段"
              color="bg-gradient-to-br from-red-500 to-pink-500"
            />
            <FeatureCard
              icon={Zap}
              title="实时反馈"
              description="即时验证单词正确性，快速了解自己的拼写能力"
              color="bg-gradient-to-br from-amber-500 to-yellow-500"
            />
          </div>
        </div>
      </section>

      {/* 学习效果 */}
      <section className="py-20 px-4 bg-gradient-to-br from-purple-50 to-pink-50">
        <div className="container mx-auto max-w-6xl">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="order-2 lg:order-1">
              <div className="bg-white rounded-3xl shadow-xl p-8">
                <h3 className="text-2xl font-bold text-gray-900 mb-6">📊 学习报告</h3>
                
                <div className="space-y-6">
                  <div>
                    <div className="flex justify-between mb-2">
                      <span className="text-gray-600">学习等级</span>
                      <span className="font-bold text-purple-600">中级学习者</span>
                    </div>
                    <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full w-3/5 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full" />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center p-4 bg-purple-50 rounded-xl">
                      <div className="text-3xl font-bold text-purple-600">156</div>
                      <div className="text-sm text-gray-500">游戏场次</div>
                    </div>
                    <div className="text-center p-4 bg-green-50 rounded-xl">
                      <div className="text-3xl font-bold text-green-600">89%</div>
                      <div className="text-sm text-gray-500">胜率</div>
                    </div>
                    <div className="text-center p-4 bg-blue-50 rounded-xl">
                      <div className="text-3xl font-bold text-blue-600">423</div>
                      <div className="text-sm text-gray-500">已学单词</div>
                    </div>
                  </div>
                  
                  <div className="pt-4 border-t border-gray-100">
                    <div className="text-sm text-gray-500 mb-2">学习建议</div>
                    <p className="text-gray-700">继续努力！你已掌握大部分基础词汇，建议尝试更高难度的AI对手。</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="order-1 lg:order-2 space-y-6">
              <h2 className="text-4xl font-bold text-gray-900">
                追踪你的
                <br />
                <span className="bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                  学习进度
                </span>
              </h2>
              <p className="text-xl text-gray-600">
                详细的学习报告帮助你了解自己的进步，
                包括游戏统计、单词掌握度、学习趋势等。
              </p>
              <ul className="space-y-3">
                {[
                  '游戏统计：场次、胜率、最高分',
                  '单词掌握：已学、已掌握、待复习',
                  '学习趋势：每日学习曲线图',
                  '智能建议：个性化学习指导',
                ].map((item, i) => (
                  <li key={i} className="flex items-center gap-3 text-gray-700">
                    <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center">
                      <span className="text-green-600 text-sm">✓</span>
                    </div>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* CTA 区域 */}
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-4xl text-center">
          <h2 className="text-4xl font-bold text-gray-900 mb-6">
            准备好开始你的单词冒险了吗？
          </h2>
          <p className="text-xl text-gray-600 mb-8">
            立即注册，开启你的趣味英语学习之旅！
          </p>
          <Button 
            size="lg"
            onClick={() => setShowAuthModal(true)}
            className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white text-xl px-12 py-8 shadow-xl hover:shadow-2xl transition-all"
          >
            🎮 立即开始
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-gray-100 bg-white">
        <div className="container mx-auto max-w-6xl">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg flex items-center justify-center">
                <span className="text-lg">🎲</span>
              </div>
              <span className="font-bold text-gray-700">Word Scrabble</span>
            </div>
            <div className="text-gray-500 text-sm">
              © 2024 Word Scrabble. Made with ❤️ for English learners.
            </div>
          </div>
        </div>
      </footer>

      {/* 登录/注册弹窗 */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md relative backdrop-blur-sm bg-white shadow-2xl border-0">
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
            <CardHeader className="text-center pb-2">
              <div className="mx-auto mb-4 w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl flex items-center justify-center shadow-lg">
                <span className="text-3xl">🎲</span>
              </div>
              <CardTitle className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                Word Scrabble
              </CardTitle>
              <CardDescription className="text-gray-600">
                趣味拼字游戏 · 轻松学英语
              </CardDescription>
            </CardHeader>
            
            <CardContent>
              <Tabs defaultValue="login" className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-6">
                  <TabsTrigger value="login" className="text-base">登录</TabsTrigger>
                  <TabsTrigger value="register" className="text-base">注册</TabsTrigger>
                </TabsList>
                
                {/* 登录表单 */}
                <TabsContent value="login">
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="login-username" className="text-gray-700">用户名</Label>
                      <Input
                        id="login-username"
                        placeholder="请输入用户名"
                        value={loginData.username}
                        onChange={(e) => setLoginData({ ...loginData, username: e.target.value })}
                        required
                        className="border-purple-200 focus:border-purple-400 focus:ring-purple-400"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="login-password" className="text-gray-700">密码</Label>
                      <Input
                        id="login-password"
                        type="password"
                        placeholder="请输入密码"
                        value={loginData.password}
                        onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                        required
                        className="border-purple-200 focus:border-purple-400 focus:ring-purple-400"
                      />
                    </div>
                    
                    <Button 
                      type="submit" 
                      className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-semibold py-6 text-lg shadow-lg hover:shadow-xl transition-all"
                      disabled={isLoading}
                    >
                      {isLoading ? '登录中...' : '🎮 开始游戏'}
                    </Button>
                  </form>
                </TabsContent>
                
                {/* 注册表单 */}
                <TabsContent value="register">
                  <form onSubmit={handleRegister} className="space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="register-username" className="text-gray-700">用户名 *</Label>
                      <Input
                        id="register-username"
                        placeholder="2-50个字符"
                        value={registerData.username}
                        onChange={(e) => setRegisterData({ ...registerData, username: e.target.value })}
                        required
                        minLength={2}
                        maxLength={50}
                        className="border-purple-200 focus:border-purple-400 focus:ring-purple-400"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="register-password" className="text-gray-700">密码 *</Label>
                      <Input
                        id="register-password"
                        type="password"
                        placeholder="至少6个字符"
                        value={registerData.password}
                        onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                        required
                        minLength={6}
                        className="border-purple-200 focus:border-purple-400 focus:ring-purple-400"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="register-confirm-password" className="text-gray-700">确认密码 *</Label>
                      <Input
                        id="register-confirm-password"
                        type="password"
                        placeholder="再次输入密码"
                        value={registerData.confirmPassword}
                        onChange={(e) => setRegisterData({ ...registerData, confirmPassword: e.target.value })}
                        required
                        className="border-purple-200 focus:border-purple-400 focus:ring-purple-400"
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="register-age" className="text-gray-700">年龄</Label>
                        <Input
                          id="register-age"
                          type="number"
                          placeholder="选填"
                          value={registerData.age}
                          onChange={(e) => setRegisterData({ ...registerData, age: e.target.value })}
                          min={1}
                          max={100}
                          className="border-purple-200 focus:border-purple-400 focus:ring-purple-400"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="register-grade" className="text-gray-700">年级 *</Label>
                        <Select
                          value={registerData.grade}
                          onValueChange={(value) => setRegisterData({ ...registerData, grade: value })}
                        >
                          <SelectTrigger className="border-purple-200 focus:border-purple-400 focus:ring-purple-400">
                            <SelectValue placeholder="选择年级" />
                          </SelectTrigger>
                          <SelectContent>
                            {gradeOptions.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    
                    <Button 
                      type="submit" 
                      className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600 text-white font-semibold py-6 text-lg shadow-lg hover:shadow-xl transition-all"
                      disabled={isLoading}
                    >
                      {isLoading ? '注册中...' : '✨ 立即注册'}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
