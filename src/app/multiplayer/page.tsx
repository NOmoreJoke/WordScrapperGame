'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { createWsConnection } from '@/lib/ws-client';
import type { 
  WsMessage, 
  Room, 
  LetterTile,
  Player,
} from '@/lib/ws-types';
import { useSound } from '@/hooks/useSound';

type GamePhase = 'connecting' | 'lobby' | 'waiting' | 'playing' | 'finished';

export default function MultiplayerPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<GamePhase>('connecting');
  const [room, setRoom] = useState<Room | null>(null);
  const [userId, setUserId] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [grade, setGrade] = useState<number>(1);
  const [selectedTiles, setSelectedTiles] = useState<LetterTile[]>([]);
  const [timeRemaining, setTimeRemaining] = useState(20);
  const [messages, setMessages] = useState<Array<{ user: string; msg: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [lastTimeWarning, setLastTimeWarning] = useState(0);
  
  const wsRef = useRef<ReturnType<typeof createWsConnection> | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const { playSound, playCountdownWarning } = useSound();

  // 初始化
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/');
      return;
    }
    
    try {
      const user = JSON.parse(userStr);
      setUserId(user.id);
      setUsername(user.username);
      setGrade(user.grade);
      
      // 连接 WebSocket
      wsRef.current = createWsConnection({
        path: '/ws/multiplayer',
        onMessage: handleMessage,
        onOpen: () => setPhase('lobby'),
        onClose: () => {
          toast.error('连接已断开');
          setPhase('connecting');
        },
        onError: () => {
          toast.error('连接失败');
        },
      });
      
      return () => {
        wsRef.current?.close();
        if (timerRef.current) clearInterval(timerRef.current);
      };
    } catch {
      router.push('/');
    }
  }, [router]);

  // 处理 WebSocket 消息
  const handleMessage = useCallback((msg: WsMessage) => {
    switch (msg.type) {
      case 'room-update': {
        const { room: updatedRoom } = msg.payload as { room: Room };
        setRoom(updatedRoom);
        
        if (updatedRoom.status === 'waiting') {
          setPhase('waiting');
        } else if (updatedRoom.status === 'playing') {
          setPhase('playing');
          setTimeRemaining(20 + (updatedRoom.currentRound - 1) * 5);
        } else if (updatedRoom.status === 'finished') {
          setPhase('finished');
        }
        break;
      }
      
      case 'game-start': {
        const { room: gameRoom } = msg.payload as { room: Room };
        setRoom(gameRoom);
        setPhase('playing');
        setTimeRemaining(20);
        playSound('correct');
        toast.success('游戏开始！');
        break;
      }
      
      case 'round-result': {
        const { roundNumber, rankings } = msg.payload as {
          roundNumber: number;
          rankings: Array<{
            playerId: string;
            playerName: string;
            word: string;
            score: number;
            rank: number;
          }>;
        };
        
        // 播放音效
        const myRank = rankings.find(r => r.playerId === userId)?.rank || 0;
        if (myRank === 1) {
          playSound('win');
        } else {
          playSound('correct');
        }
        
        toast.info(`第 ${roundNumber} 轮结束！第一名: ${rankings[0].playerName}`);
        break;
      }
      
      case 'game-end': {
        const { rankings } = msg.payload as {
          rankings: Array<{
            playerId: string;
            playerName: string;
            score: number;
            rank: number;
          }>;
        };
        
        setPhase('finished');
        const myRank = rankings.find(r => r.playerId === userId)?.rank || 0;
        if (myRank === 1) {
          playSound('win');
          toast.success('🎉 恭喜你获得第一名！');
        } else {
          playSound('lose');
          toast.info(`游戏结束！你获得了第 ${myRank} 名`);
        }
        break;
      }
      
      case 'chat-message': {
        const { username, message } = msg.payload as {
          username: string;
          message: string;
        };
        setMessages(prev => [...prev.slice(-50), { user: username, msg: message }]);
        break;
      }
      
      case 'error': {
        const { message } = msg.payload as { message: string };
        toast.error(message);
        break;
      }
    }
  }, [userId, playSound]);

  // 倒计时
  useEffect(() => {
    if (phase !== 'playing') return;
    
    timerRef.current = setInterval(() => {
      setTimeRemaining(prev => {
        const newTime = prev - 1;
        
        if (newTime <= 10 && newTime > 0 && newTime !== lastTimeWarning) {
          playCountdownWarning(newTime);
          setLastTimeWarning(newTime);
        }
        
        if (newTime <= 0) {
          // 自动提交空单词
          handleSubmit(true);
          return 0;
        }
        return newTime;
      });
    }, 1000);
    
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [phase, lastTimeWarning, playCountdownWarning]);

  // 加入游戏
  const joinGame = () => {
    wsRef.current?.send({
      type: 'join-room',
      payload: { userId, username, grade },
    });
  };

  // 准备/取消准备
  const toggleReady = () => {
    if (!room) return;
    
    const player = room.players.find(p => p.id === userId);
    if (!player) return;
    
    wsRef.current?.send({
      type: 'player-ready',
      payload: {
        roomId: room.id,
        userId,
        ready: !player.isReady,
      },
    });
  };

  // 开始游戏（仅房主）
  const startGame = () => {
    if (!room || room.hostId !== userId) return;
    wsRef.current?.send({
      type: 'game-start',
      payload: { roomId: room.id },
    });
  };

  // 选择字母牌
  const handleTileClick = (tile: LetterTile) => {
    if (phase !== 'playing') return;
    
    const player = room?.players.find(p => p.id === userId);
    if (!player || player.currentWord) return;
    
    const isSelected = selectedTiles.find(t => t.id === tile.id);
    
    if (isSelected) {
      setSelectedTiles(prev => prev.filter(t => t.id !== tile.id));
    } else {
      setSelectedTiles(prev => [...prev, tile]);
    }
    playSound('select');
  };

  // 获取当前单词
  const getCurrentWord = (): string => {
    return selectedTiles.map(t => t.letter).join('');
  };

  // 验证单词
  const validateWord = async (word: string): Promise<boolean> => {
    try {
      const response = await fetch(`/api/dictionary?word=${word}`);
      const data = await response.json();
      return data.valid === true;
    } catch {
      return false;
    }
  };

  // 提交单词
  const handleSubmit = async (autoSubmit = false) => {
    if (!room || phase !== 'playing') return;
    
    const player = room.players.find(p => p.id === userId);
    if (!player || player.currentWord) return;
    
    const word = getCurrentWord();
    
    if (!autoSubmit && word.length > 0) {
      setIsValidating(true);
      const isValid = await validateWord(word);
      setIsValidating(false);
      
      if (!isValid) {
        playSound('wrong');
        toast.error('这不是一个有效的单词');
        return;
      }
      
      playSound('correct');
    }
    
    wsRef.current?.send({
      type: 'submit-word',
      payload: {
        roomId: room.id,
        userId,
        word: word || '',
      },
    });
    
    setSelectedTiles([]);
  };

  // 发送聊天消息
  const sendChatMessage = () => {
    if (!room || !chatInput.trim()) return;
    
    wsRef.current?.send({
      type: 'chat-message',
      payload: {
        roomId: room.id,
        userId,
        username,
        message: chatInput.trim(),
      },
    });
    
    setChatInput('');
  };

  // 返回大厅
  const backToLobby = () => {
    router.push('/lobby');
  };

  // 获取当前玩家
  const currentPlayer = room?.players.find(p => p.id === userId);
  const opponents = room?.players.filter(p => p.id !== userId) || [];
  const isHost = room?.hostId === userId;
  const allReady = room?.players.every(p => p.isReady) && (room?.players.length || 0) >= 2;

  // 连接中
  if (phase === 'connecting') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700">
        <div className="text-xl text-white">连接中...</div>
      </div>
    );
  }

  // 大厅（选择加入/创建房间）
  if (phase === 'lobby') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4">
        <Card className="w-full max-w-md backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardHeader className="text-center">
            <CardTitle className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              👥 多人对战
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center text-gray-600">
              与其他玩家实时对战，比拼拼字速度！
            </div>
            
            <Button
              onClick={joinGame}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-6 text-xl"
            >
              🎮 快速匹配
            </Button>
            
            <Button
              onClick={backToLobby}
              variant="outline"
              className="w-full"
            >
              返回大厅
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 等待房间
  if (phase === 'waiting' && room) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4">
        <div className="max-w-2xl mx-auto">
          <Card className="backdrop-blur-sm bg-white/90 shadow-2xl border-0">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">
                等待玩家...
                <Badge className="ml-2">{room.id.slice(0, 6)}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 玩家列表 */}
              <div className="grid grid-cols-2 gap-4">
                {room.players.map((player) => (
                  <div
                    key={player.id}
                    className={`p-4 rounded-xl ${
                      player.isReady ? 'bg-green-100 border-2 border-green-400' : 'bg-gray-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center text-white font-bold">
                        {player.username.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-semibold">{player.username}</div>
                        <div className="text-xs text-gray-500">K{player.grade}</div>
                      </div>
                      {player.isReady && (
                        <Badge className="ml-auto bg-green-500">准备</Badge>
                      )}
                      {player.id === room.hostId && (
                        <Badge className="ml-auto bg-yellow-500">房主</Badge>
                      )}
                    </div>
                  </div>
                ))}
                {/* 空位 */}
                {Array.from({ length: 4 - room.players.length }).map((_, i) => (
                  <div
                    key={`empty-${i}`}
                    className="p-4 rounded-xl bg-gray-50 border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400"
                  >
                    等待玩家加入...
                  </div>
                ))}
              </div>
              
              {/* 操作按钮 */}
              <div className="flex gap-3">
                {isHost ? (
                  <Button
                    onClick={startGame}
                    disabled={!allReady}
                    className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold py-4"
                  >
                    {allReady ? '🚀 开始游戏' : '等待玩家准备'}
                  </Button>
                ) : (
                  <Button
                    onClick={toggleReady}
                    className={`flex-1 font-bold py-4 ${
                      currentPlayer?.isReady
                        ? 'bg-gray-400 hover:bg-gray-500'
                        : 'bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600'
                    }`}
                  >
                    {currentPlayer?.isReady ? '取消准备' : '✓ 准备'}
                  </Button>
                )}
                <Button
                  onClick={backToLobby}
                  variant="outline"
                  className="bg-white/80"
                >
                  离开
                </Button>
              </div>
              
              {/* 聊天 */}
              <div className="border-t pt-4">
                <div className="h-32 overflow-y-auto mb-2 p-2 bg-gray-50 rounded">
                  {messages.map((msg, i) => (
                    <div key={i} className="text-sm">
                      <span className="font-semibold">{msg.user}: </span>
                      <span>{msg.msg}</span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="输入消息..."
                    onKeyPress={(e) => e.key === 'Enter' && sendChatMessage()}
                  />
                  <Button onClick={sendChatMessage}>发送</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // 游戏结束
  if (phase === 'finished' && room) {
    const rankings = [...room.players].sort((a, b) => b.score - a.score);
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 flex items-center justify-center p-4">
        <Card className="w-full max-w-md backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardHeader className="text-center">
            <div className="text-6xl mb-4">🏆</div>
            <CardTitle className="text-3xl font-bold">游戏结束</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              {rankings.map((player, index) => (
                <div
                  key={player.id}
                  className={`flex items-center justify-between p-3 rounded-lg ${
                    player.id === userId ? 'bg-yellow-100 border-2 border-yellow-400' : 'bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                      index === 0 ? 'bg-yellow-400 text-yellow-900' :
                      index === 1 ? 'bg-gray-300 text-gray-700' :
                      'bg-amber-600 text-amber-100'
                    }`}>
                      {index + 1}
                    </div>
                    <div>
                      <div className="font-semibold">{player.username}</div>
                    </div>
                  </div>
                  <div className="text-xl font-bold text-purple-600">
                    {player.score} 分
                  </div>
                </div>
              ))}
            </div>
            
            <div className="flex gap-3">
              <Button
                onClick={() => {
                  setPhase('lobby');
                  setRoom(null);
                }}
                className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-4"
              >
                🔄 再来一局
              </Button>
              <Button
                onClick={backToLobby}
                variant="outline"
                className="flex-1"
              >
                返回大厅
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 游戏中
  if (!room || !currentPlayer) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-800 to-pink-700 p-4">
      <div className="max-w-6xl mx-auto">
        {/* 顶部信息栏 */}
        <div className="flex items-center justify-between mb-4 text-white">
          <div className="flex items-center gap-4">
            <Badge className="bg-yellow-500 text-yellow-900 px-4 py-2 text-lg font-bold">
              第 {room.currentRound} / {room.totalRounds} 轮
            </Badge>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="text-4xl font-bold font-mono">
              {Math.floor(timeRemaining / 60)}:{(timeRemaining % 60).toString().padStart(2, '0')}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-lg">我的分数:</span>
            <span className="text-3xl font-bold text-yellow-300">{currentPlayer.score}</span>
          </div>
        </div>
        
        <Progress 
          value={(timeRemaining / (20 + (room.currentRound - 1) * 5)) * 100}
          className="h-2 mb-6 bg-white/20"
        />
        
        {/* 对手状态 */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          {opponents.map(opponent => (
            <Card 
              key={opponent.id}
              className={`backdrop-blur-sm border-0 ${
                opponent.currentWord 
                  ? 'bg-green-500/30' 
                  : 'bg-white/20'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center text-white font-bold">
                      {opponent.username.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-semibold text-white">{opponent.username}</div>
                      <div className="text-sm text-white/70">K{opponent.grade}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-yellow-300">{opponent.score}</div>
                    {opponent.currentWord && (
                      <div className="text-xs text-green-300">✓ 已提交</div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        
        {/* 拼写区域 */}
        <Card className="mb-6 backdrop-blur-sm bg-white/90 shadow-2xl border-0 min-h-[120px]">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm text-gray-500">当前单词</div>
              <div className="flex items-center gap-4">
                <span className="text-2xl font-bold text-purple-600">
                  {getCurrentWord() || '_'.repeat(selectedTiles.length || 3)}
                </span>
                {selectedTiles.length > 0 && (
                  <Badge className="bg-yellow-500 text-yellow-900">
                    +{selectedTiles.reduce((sum, t) => sum + t.score, 0)} 分
                  </Badge>
                )}
                {currentPlayer.currentWord && (
                  <Badge className="bg-green-500 text-white">已提交 ✓</Badge>
                )}
              </div>
            </div>
            
            <div className="flex flex-wrap gap-3 justify-center min-h-[60px] items-center">
              {selectedTiles.length === 0 ? (
                <div className="text-gray-400 text-lg">
                  {currentPlayer.currentWord ? '等待其他玩家...' : '点击下方字母牌来拼写单词'}
                </div>
              ) : (
                selectedTiles.map((tile) => (
                  <div
                    key={tile.id}
                    onClick={() => setSelectedTiles(prev => prev.filter(t => t.id !== tile.id))}
                    className="w-14 h-16 rounded-lg flex items-center justify-center font-bold text-xl shadow-lg cursor-pointer bg-gradient-to-br from-purple-400 to-pink-500 text-white transform hover:scale-105 transition-transform"
                  >
                    {tile.letter}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
        
        {/* 手牌区域 */}
        <Card className="backdrop-blur-sm bg-white/90 shadow-2xl border-0">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm text-gray-500">
                我的字母牌 ({currentPlayer.hand.length}张)
              </div>
              <Button
                onClick={() => setSelectedTiles([])}
                variant="outline"
                size="sm"
                disabled={selectedTiles.length === 0 || !!currentPlayer.currentWord}
              >
                清空选择
              </Button>
            </div>
            
            <div className="flex flex-wrap gap-3 justify-center">
              {currentPlayer.hand.map(tile => {
                const isSelected = selectedTiles.find(t => t.id === tile.id);
                const isDisabled = !!currentPlayer.currentWord;
                
                return (
                  <button
                    key={tile.id}
                    onClick={() => !isDisabled && handleTileClick(tile)}
                    disabled={isDisabled}
                    className={`relative transform transition-all ${
                      isSelected 
                        ? 'opacity-30 scale-90' 
                        : 'hover:scale-105 hover:-translate-y-1'
                    } ${isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                  >
                    <div className={`w-16 h-20 rounded-xl flex items-center justify-center font-bold text-2xl shadow-lg ${
                      tile.isWildcard 
                        ? 'bg-gradient-to-br from-yellow-400 to-orange-500 text-white' 
                        : tile.score === 1
                          ? 'bg-gradient-to-br from-green-400 to-emerald-500 text-white'
                          : tile.score <= 3
                            ? 'bg-gradient-to-br from-blue-400 to-indigo-500 text-white'
                            : 'bg-gradient-to-br from-purple-400 to-pink-500 text-white'
                    }`}>
                      <span>{tile.letter}</span>
                      <span className="text-sm absolute bottom-1">{tile.score}分</span>
                    </div>
                  </button>
                );
              })}
            </div>
            
            {/* 提交按钮 */}
            {!currentPlayer.currentWord && (
              <div className="mt-6 flex justify-center">
                <Button
                  onClick={() => handleSubmit()}
                  disabled={selectedTiles.length === 0 || isValidating}
                  className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold py-6 px-12 text-xl shadow-lg"
                >
                  {isValidating ? '验证中...' : '✓ 提交单词'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
