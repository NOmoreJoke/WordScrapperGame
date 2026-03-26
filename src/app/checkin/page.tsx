"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Calendar as CalendarIcon,
  ArrowLeft,
  Gift,
  Flame,
  CheckCircle2,
  Star,
} from "lucide-react";

interface CheckInHistory {
  date: string;
  streak: number;
  points: number;
}

interface CheckInStatus {
  todayCheckedIn: boolean;
  currentStreak: number;
  maxStreak: number;
  totalDays: number;
  monthlyDays: number;
  history: CheckInHistory[];
}

interface GameUser {
  id: string;
  username: string;
  grade: number;
}

export default function CheckInPage() {
  const router = useRouter();
  const [user, setUser] = useState<GameUser | null>(null);
  const [checkInStatus, setCheckInStatus] = useState<CheckInStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (!userStr) {
      router.push("/");
      return;
    }

    try {
      const userData = JSON.parse(userStr);
      setUser(userData);
      fetchCheckInStatus(userData.id);
    } catch {
      router.push("/");
    }
  }, [router]);

  const fetchCheckInStatus = async (userId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/checkin?userId=${userId}`);
      const data = await res.json();

      if (data.success) {
        setCheckInStatus(data.checkIn);
      }
    } catch (error) {
      console.error("获取签到状态失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckIn = async () => {
    if (!user) return;

    setCheckingIn(true);
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });

      const data = await res.json();

      if (data.success) {
        if (data.isNew) {
          toast.success(data.message);
        } else {
          toast.info(data.message);
        }
        fetchCheckInStatus(user.id);
      } else {
        toast.error(data.error || "签到失败");
      }
    } catch {
      toast.error("网络错误");
    } finally {
      setCheckingIn(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("zh-CN", {
      month: "short",
      day: "numeric",
    });
  };

  // 生成日历数据
  const generateCalendarDays = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay();

    const days = [];
    const checkedDates = new Set(
      (checkInStatus?.history || []).map((h) => h.date)
    );

    // 填充月初空白
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push({ day: null, checked: false, isToday: false });
    }

    // 填充日期
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({
        day: d,
        checked: checkedDates.has(dateStr),
        isToday: d === today.getDate(),
      });
    }

    return days;
  };

  const weekDays = ["日", "一", "二", "三", "四", "五", "六"];

  if (loading || !checkInStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-100">
        <div className="text-xl">加载中...</div>
      </div>
    );
  }

  const calendarDays = generateCalendarDays();

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        {/* 头部 */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/lobby">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
              <CalendarIcon className="w-8 h-8 text-green-500" />
              每日签到
            </h1>
            <p className="text-muted-foreground mt-1">坚持签到，获取奖励</p>
          </div>
        </div>

        {/* 签到按钮 */}
        <Card className="mb-6 bg-gradient-to-r from-green-400 to-emerald-400 text-white border-0">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Flame className="w-6 h-6" />
                  <span className="text-2xl font-bold">
                    连续签到 {checkInStatus.currentStreak} 天
                  </span>
                </div>
                <p className="text-green-100">
                  {checkInStatus.todayCheckedIn
                    ? "今天已签到，明天继续加油！"
                    : "今日未签到，点击签到获取奖励"}
                </p>
              </div>
              <Button
                onClick={handleCheckIn}
                disabled={checkingIn || checkInStatus.todayCheckedIn}
                className="bg-white text-green-600 hover:bg-green-50 font-bold px-8"
                size="lg"
              >
                {checkInStatus.todayCheckedIn ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 mr-2" />
                    已签到
                  </>
                ) : (
                  <>
                    <Gift className="w-5 h-5 mr-2" />
                    {checkingIn ? "签到中..." : "签到"}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 统计卡片 */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-orange-500">
                {checkInStatus.maxStreak}
              </div>
              <div className="text-sm text-gray-500 mt-1">最长连续</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-green-500">
                {checkInStatus.totalDays}
              </div>
              <div className="text-sm text-gray-500 mt-1">累计签到</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-blue-500">
                {checkInStatus.monthlyDays}
              </div>
              <div className="text-sm text-gray-500 mt-1">本月签到</div>
            </CardContent>
          </Card>
        </div>

        {/* 日历视图 */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">
              {new Date().toLocaleDateString("zh-CN", { year: "numeric", month: "long" })}
            </CardTitle>
            <CardDescription>本月签到日历</CardDescription>
          </CardHeader>
          <CardContent>
            {/* 星期标题 */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {weekDays.map((day) => (
                <div
                  key={day}
                  className="text-center text-xs text-gray-500 font-medium py-1"
                >
                  {day}
                </div>
              ))}
            </div>
            {/* 日期格子 */}
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day, index) => (
                <div
                  key={index}
                  className={`
                    aspect-square flex items-center justify-center rounded-lg text-sm
                    ${day.day === null ? "" : "bg-muted/50"}
                    ${day.checked ? "bg-green-100 text-green-700 font-bold" : ""}
                    ${day.isToday ? "ring-2 ring-green-500" : ""}
                  `}
                >
                  {day.day && (
                    <>
                      {day.day}
                      {day.checked && (
                        <CheckCircle2 className="w-3 h-3 ml-0.5 text-green-500" />
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 签到奖励说明 */}
        <Card className="bg-muted/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Star className="w-5 h-5 text-yellow-500" />
              签到奖励规则
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-gray-600">
              <li className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-green-500" />
                每日签到获得 10 基础积分
              </li>
              <li className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-500" />
                连续签到每天额外 +2 积分
              </li>
              <li className="flex items-center gap-2">
                <Star className="w-4 h-4 text-yellow-500" />
                最多每天额外获得 50 积分
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
