"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Settings,
  ArrowLeft,
  User,
  Lock,
  Calendar,
  Gamepad2,
  BookOpen,
  Save,
  Volume2,
  VolumeX,
  Moon,
  Sun,
} from "lucide-react";

interface UserSettings {
  id: string;
  username: string;
  age: number | null;
  grade: number;
  realGrade: number;
  createdAt: string;
  updatedAt: string | null;
  stats: {
    totalGames: number;
    totalWords: number;
  };
}

interface GameUser {
  id: string;
  username: string;
  grade: number;
}

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<GameUser | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // 表单状态
  const [username, setUsername] = useState("");
  const [grade, setGrade] = useState("1");
  const [age, setAge] = useState("");

  // 密码修改
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // 游戏偏好设置
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [defaultAIDifficulty, setDefaultAIDifficulty] = useState<"easy" | "medium" | "hard">("medium");

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (!userStr) {
      router.push("/");
      return;
    }

    try {
      const userData = JSON.parse(userStr);
      setUser(userData);
      fetchSettings(userData.id);
      
      // 读取游戏偏好设置
      const savedSoundEnabled = localStorage.getItem("soundEnabled");
      const savedTheme = localStorage.getItem("theme");
      const savedDifficulty = localStorage.getItem("defaultAIDifficulty");
      
      if (savedSoundEnabled !== null) {
        setSoundEnabled(savedSoundEnabled === "true");
      }
      if (savedTheme) {
        setTheme(savedTheme as "light" | "dark");
      }
      if (savedDifficulty) {
        setDefaultAIDifficulty(savedDifficulty as "easy" | "medium" | "hard");
      }
    } catch {
      router.push("/");
    }
  }, [router]);

  const fetchSettings = async (userId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/user/settings?userId=${userId}`);
      const data = await res.json();

      if (data.success) {
        setSettings(data.settings);
        setUsername(data.settings.username);
        setGrade(data.settings.grade.toString());
        setAge(data.settings.age?.toString() || "");
      }
    } catch (error) {
      console.error("获取设置失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!user) return;

    if (username.trim().length < 2) {
      toast.error("用户名至少需要2个字符");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/user/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          username: username.trim(),
          grade: parseInt(grade),
          age: age ? parseInt(age) : null,
        }),
      });

      const data = await res.json();

      if (data.success) {
        toast.success("设置已保存");
        // 更新本地存储
        localStorage.setItem(
          "user",
          JSON.stringify({
            ...user,
            username: username.trim(),
            grade: parseInt(grade),
          })
        );
        setUser({
          ...user,
          username: username.trim(),
          grade: parseInt(grade),
        });
      } else {
        toast.error(data.error || "保存失败");
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!user) return;

    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("请填写所有密码字段");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("两次输入的新密码不一致");
      return;
    }

    if (newPassword.length < 6) {
      toast.error("新密码至少需要6个字符");
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch("/api/user/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();

      if (data.success) {
        toast.success("密码已更新");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        toast.error(data.error || "密码修改失败");
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setChangingPassword(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  if (loading || !settings) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-gray-100">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-zinc-100">
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        {/* 头部 */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/profile">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <Settings className="w-8 h-8 text-gray-600" />
              账户设置
            </h1>
            <p className="text-muted-foreground mt-1">管理你的账户信息</p>
          </div>
        </div>

        {/* 账户概览 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="w-5 h-5" />
              账户概览
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div className="p-3 bg-muted/50 rounded-lg">
                <Gamepad2 className="w-6 h-6 mx-auto text-purple-500 mb-1" />
                <div className="text-2xl font-bold">{settings.stats.totalGames}</div>
                <div className="text-xs text-gray-500">游戏场次</div>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg">
                <BookOpen className="w-6 h-6 mx-auto text-blue-500 mb-1" />
                <div className="text-2xl font-bold">{settings.stats.totalWords}</div>
                <div className="text-xs text-gray-500">学习单词</div>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg">
                <Calendar className="w-6 h-6 mx-auto text-green-500 mb-1" />
                <div className="text-sm font-bold">{formatDate(settings.createdAt)}</div>
                <div className="text-xs text-gray-500">注册时间</div>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg">
                <User className="w-6 h-6 mx-auto text-amber-500 mb-1" />
                <div className="text-sm font-bold">K{settings.realGrade}</div>
                <div className="text-xs text-gray-500">真实水平</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 基本信息 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">基本信息</CardTitle>
            <CardDescription>更新你的个人资料</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">用户名</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="输入用户名"
                maxLength={20}
              />
              <p className="text-xs text-gray-500">2-20个字符</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="grade">年级</Label>
              <Select value={grade} onValueChange={setGrade}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6].map((g) => (
                    <SelectItem key={g} value={g.toString()}>
                      K{g} ({g <= 6 ? "小学" : "初中"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500">选择你的年级，影响单词难度</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="age">年龄（选填）</Label>
              <Input
                id="age"
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="输入年龄"
                min={5}
                max={18}
              />
            </div>

            <Button
              onClick={handleSaveSettings}
              disabled={saving}
              className="w-full"
            >
              <Save className="w-4 h-4 mr-2" />
              {saving ? "保存中..." : "保存设置"}
            </Button>
          </CardContent>
        </Card>

        {/* 修改密码 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Lock className="w-5 h-5" />
              修改密码
            </CardTitle>
            <CardDescription>定期更换密码可以提高账户安全性</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">当前密码</Label>
              <Input
                id="currentPassword"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="输入当前密码"
              />
            </div>

            <Separator />

            <div className="space-y-2">
              <Label htmlFor="newPassword">新密码</Label>
              <Input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="输入新密码"
              />
              <p className="text-xs text-gray-500">至少6个字符</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">确认新密码</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="再次输入新密码"
              />
            </div>

            <Button
              onClick={handleChangePassword}
              disabled={changingPassword}
              variant="outline"
              className="w-full"
            >
              <Lock className="w-4 h-4 mr-2" />
              {changingPassword ? "修改中..." : "修改密码"}
            </Button>
          </CardContent>
        </Card>

        {/* 游戏偏好设置 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Gamepad2 className="w-5 h-5" />
              游戏偏好
            </CardTitle>
            <CardDescription>自定义你的游戏体验</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 音效开关 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {soundEnabled ? (
                  <Volume2 className="w-5 h-5 text-green-500" />
                ) : (
                  <VolumeX className="w-5 h-5 text-gray-400" />
                )}
                <div>
                  <p className="font-medium">游戏音效</p>
                  <p className="text-sm text-gray-500">
                    {soundEnabled ? "音效已开启" : "音效已关闭"}
                  </p>
                </div>
              </div>
              <Button
                variant={soundEnabled ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  const newValue = !soundEnabled;
                  setSoundEnabled(newValue);
                  localStorage.setItem("soundEnabled", String(newValue));
                  toast.success(newValue ? "音效已开启" : "音效已关闭");
                }}
              >
                {soundEnabled ? "开启" : "关闭"}
              </Button>
            </div>

            <Separator />

            {/* 默认AI难度 */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">默认AI难度</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => {
                    setDefaultAIDifficulty("easy");
                    localStorage.setItem("defaultAIDifficulty", "easy");
                    toast.success("默认难度已设置为简单");
                  }}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    defaultAIDifficulty === "easy"
                      ? "border-green-500 bg-green-50"
                      : "border-gray-200 hover:border-green-300"
                  }`}
                >
                  <div className="text-xl mb-1">🌱</div>
                  <div className="text-sm font-medium">简单</div>
                </button>
                <button
                  onClick={() => {
                    setDefaultAIDifficulty("medium");
                    localStorage.setItem("defaultAIDifficulty", "medium");
                    toast.success("默认难度已设置为中等");
                  }}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    defaultAIDifficulty === "medium"
                      ? "border-yellow-500 bg-yellow-50"
                      : "border-gray-200 hover:border-yellow-300"
                  }`}
                >
                  <div className="text-xl mb-1">⚡</div>
                  <div className="text-sm font-medium">中等</div>
                </button>
                <button
                  onClick={() => {
                    setDefaultAIDifficulty("hard");
                    localStorage.setItem("defaultAIDifficulty", "hard");
                    toast.success("默认难度已设置为困难");
                  }}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    defaultAIDifficulty === "hard"
                      ? "border-red-500 bg-red-50"
                      : "border-gray-200 hover:border-red-300"
                  }`}
                >
                  <div className="text-xl mb-1">🔥</div>
                  <div className="text-sm font-medium">困难</div>
                </button>
              </div>
              <p className="text-xs text-gray-500">新游戏时默认选择的AI难度</p>
            </div>
          </CardContent>
        </Card>

        {/* 危险操作 */}
        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="text-lg text-red-600">危险区域</CardTitle>
            <CardDescription>以下操作不可撤销</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">退出登录</p>
                <p className="text-sm text-gray-500">退出当前登录状态</p>
              </div>
              <Button
                variant="destructive"
                onClick={() => {
                  localStorage.removeItem("user");
                  router.push("/");
                }}
              >
                退出登录
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
