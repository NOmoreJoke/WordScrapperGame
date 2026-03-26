"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Gamepad2,
  Clock,
  Trophy,
  BookOpen,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  X,
} from "lucide-react";

interface GameGuideProps {
  onComplete: () => void;
  onSkip: () => void;
}

const guideSteps = [
  {
    title: "欢迎来到 Word Scrabble！",
    description: "这是一个有趣的英语拼字游戏，结合了麻将玩法，帮助你在游戏中学习英语单词。",
    icon: <Sparkles className="w-12 h-12 text-yellow-500" />,
    color: "from-yellow-400 to-orange-400",
  },
  {
    title: "游戏目标",
    description: "使用你手中的字母牌拼出有效的英语单词。每个字母有不同的分数，拼出单词获得相应分数。",
    icon: <Trophy className="w-12 h-12 text-amber-500" />,
    color: "from-amber-400 to-yellow-400",
  },
  {
    title: "字母牌与得分",
    description: "元音字母(A,E,I,O,U)得1分，高频辅音得2分，中频辅音得3分，低频辅音得4-5分，万能牌(★)得3分。",
    icon: <Gamepad2 className="w-12 h-12 text-purple-500" />,
    color: "from-purple-400 to-pink-400",
  },
  {
    title: "游戏节奏",
    description: "第一轮有20秒思考时间，每轮增加5秒，第七轮后封顶50秒。所有玩家提交后，倒计时立即结束。",
    icon: <Clock className="w-12 h-12 text-blue-500" />,
    color: "from-blue-400 to-indigo-400",
  },
  {
    title: "学习成长",
    description: "游戏中拼出的单词会自动保存到你的单词本，你可以复习学习。坚持游戏，解锁更多成就！",
    icon: <BookOpen className="w-12 h-12 text-green-500" />,
    color: "from-green-400 to-emerald-400",
  },
];

export default function GameGuide({ onComplete, onSkip }: GameGuideProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const handleNext = () => {
    if (currentStep < guideSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      onComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const step = guideSteps[currentStep];
  const progress = ((currentStep + 1) / guideSteps.length) * 100;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-lg relative overflow-hidden">
        {/* 关闭按钮 */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2 z-10"
          onClick={onSkip}
        >
          <X className="w-4 h-4" />
        </Button>

        {/* 进度条 */}
        <div className="absolute top-0 left-0 right-0">
          <Progress value={progress} className="h-1 rounded-none" />
        </div>

        <CardContent className="pt-8 pb-6 px-6">
          {/* 图标区域 */}
          <div
            className={`w-24 h-24 mx-auto rounded-full bg-gradient-to-br ${step.color} flex items-center justify-center mb-6 shadow-lg`}
          >
            {step.icon}
          </div>

          {/* 标题 */}
          <h2 className="text-2xl font-bold text-center mb-3">{step.title}</h2>

          {/* 描述 */}
          <p className="text-gray-600 text-center mb-8 leading-relaxed">
            {step.description}
          </p>

          {/* 步骤指示器 */}
          <div className="flex justify-center gap-2 mb-6">
            {guideSteps.map((_, index) => (
              <div
                key={index}
                className={`w-2 h-2 rounded-full transition-colors ${
                  index === currentStep
                    ? "bg-primary"
                    : index < currentStep
                    ? "bg-primary/50"
                    : "bg-gray-300"
                }`}
              />
            ))}
          </div>

          {/* 导航按钮 */}
          <div className="flex gap-3">
            {currentStep > 0 && (
              <Button variant="outline" onClick={handlePrev} className="flex-1">
                <ChevronLeft className="w-4 h-4 mr-1" />
                上一步
              </Button>
            )}
            <Button onClick={handleNext} className="flex-1">
              {currentStep === guideSteps.length - 1 ? (
                "开始游戏"
              ) : (
                <>
                  下一步
                  <ChevronRight className="w-4 h-4 ml-1" />
                </>
              )}
            </Button>
          </div>

          {/* 跳过提示 */}
          {currentStep < guideSteps.length - 1 && (
            <Button
              variant="ghost"
              className="w-full mt-3 text-gray-400"
              onClick={onSkip}
            >
              跳过引导
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
