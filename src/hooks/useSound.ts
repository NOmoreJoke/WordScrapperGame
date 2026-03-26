'use client';

import { useCallback, useRef, useEffect } from 'react';

// 音效类型
export type SoundType = 
  | 'select'      // 选择字母牌
  | 'submit'      // 提交单词
  | 'correct'     // 单词正确
  | 'wrong'       // 单词错误
  | 'countdown'   // 倒计时警告
  | 'achievement' // 成就解锁
  | 'win'         // 游戏胜利
  | 'lose'        // 游戏失败
  | 'tick';       // 计时滴答声

// 音效配置
const SOUND_FREQUENCIES: Record<SoundType, { frequency: number; duration: number; type: OscillatorType; volume: number }> = {
  select: { frequency: 600, duration: 0.08, type: 'sine', volume: 0.1 },
  submit: { frequency: 800, duration: 0.15, type: 'sine', volume: 0.15 },
  correct: { frequency: 523, duration: 0.2, type: 'sine', volume: 0.2 },
  wrong: { frequency: 200, duration: 0.3, type: 'sawtooth', volume: 0.15 },
  countdown: { frequency: 880, duration: 0.1, type: 'square', volume: 0.1 },
  achievement: { frequency: 1047, duration: 0.4, type: 'sine', volume: 0.2 },
  win: { frequency: 784, duration: 0.5, type: 'sine', volume: 0.2 },
  lose: { frequency: 196, duration: 0.6, type: 'sawtooth', volume: 0.15 },
  tick: { frequency: 1000, duration: 0.05, type: 'sine', volume: 0.05 },
};

export function useSound() {
  const audioContextRef = useRef<AudioContext | null>(null);
  const enabledRef = useRef<boolean>(true);

  // 初始化 AudioContext
  useEffect(() => {
    // 从 localStorage 读取音效设置
    const soundEnabled = localStorage.getItem('soundEnabled');
    enabledRef.current = soundEnabled !== 'false'; // 默认开启

    // 创建 AudioContext（延迟到用户交互后）
    const initAudioContext = () => {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      }
      // 只初始化一次
      document.removeEventListener('click', initAudioContext);
      document.removeEventListener('touchstart', initAudioContext);
    };

    document.addEventListener('click', initAudioContext);
    document.addEventListener('touchstart', initAudioContext);

    return () => {
      document.removeEventListener('click', initAudioContext);
      document.removeEventListener('touchstart', initAudioContext);
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  // 播放音效
  const playSound = useCallback((type: SoundType) => {
    if (!enabledRef.current) return;
    
    const ctx = audioContextRef.current;
    if (!ctx) return;

    const config = SOUND_FREQUENCIES[type];
    if (!config) return;

    try {
      // 确保 AudioContext 处于运行状态
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      // 创建振荡器
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.type = config.type;
      oscillator.frequency.setValueAtTime(config.frequency, ctx.currentTime);

      // 音量包络
      gainNode.gain.setValueAtTime(config.volume, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + config.duration);

      // 连接节点
      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      // 播放
      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + config.duration);

      // 播放和弦效果（正确/成就时）
      if (type === 'correct' || type === 'achievement' || type === 'win') {
        const oscillator2 = ctx.createOscillator();
        const gainNode2 = ctx.createGain();
        
        oscillator2.type = 'sine';
        oscillator2.frequency.setValueAtTime(config.frequency * 1.25, ctx.currentTime + 0.1);
        
        gainNode2.gain.setValueAtTime(config.volume * 0.7, ctx.currentTime + 0.1);
        gainNode2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + config.duration + 0.1);
        
        oscillator2.connect(gainNode2);
        gainNode2.connect(ctx.destination);
        
        oscillator2.start(ctx.currentTime + 0.1);
        oscillator2.stop(ctx.currentTime + config.duration + 0.1);
      }
    } catch (error) {
      console.error('播放音效失败:', error);
    }
  }, []);

  // 切换音效开关
  const toggleSound = useCallback(() => {
    enabledRef.current = !enabledRef.current;
    localStorage.setItem('soundEnabled', String(enabledRef.current));
    return enabledRef.current;
  }, []);

  // 设置音效开关
  const setSoundEnabled = useCallback((enabled: boolean) => {
    enabledRef.current = enabled;
    localStorage.setItem('soundEnabled', String(enabled));
  }, []);

  // 获取当前音效状态
  const isSoundEnabled = useCallback(() => {
    return enabledRef.current;
  }, []);

  // 播放倒计时警告音
  const playCountdownWarning = useCallback((secondsLeft: number) => {
    if (secondsLeft <= 10 && secondsLeft > 0) {
      playSound('countdown');
    }
    if (secondsLeft <= 5 && secondsLeft > 0) {
      playSound('tick');
    }
  }, [playSound]);

  return {
    playSound,
    toggleSound,
    setSoundEnabled,
    isSoundEnabled,
    playCountdownWarning,
  };
}
