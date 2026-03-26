// 多人对战 WebSocket 处理器

import { WebSocket, type WebSocketServer } from 'ws';
import type {
  WsMessage,
  Room,
  Player,
  LetterTile,
  JoinRoomPayload,
  LeaveRoomPayload,
  SubmitWordPayload,
  PlayerReadyPayload,
  ChatMessagePayload,
} from '../lib/ws-types';
import { LETTERS_CONFIG, shuffleArray, getLetterScore } from '@/storage/database/init-letters';

// 房间管理
const rooms = new Map<string, Room>();
const playerRoomMap = new Map<string, string>(); // playerId -> roomId

// 生成唯一ID
function generateId(): string {
  return Math.random().toString(36).substring(2, 15);
}

// 创建字母牌
function createLetterTile(letter: string): LetterTile {
  return {
    id: generateId(),
    letter,
    score: getLetterScore(letter),
    isWildcard: letter === '★',
  };
}

// 生成字母池
function createLetterPool(): string[] {
  const pool: string[] = [];
  LETTERS_CONFIG.forEach((config) => {
    for (let i = 0; i < config.count; i++) {
      pool.push(config.letter);
    }
  });
  return shuffleArray(pool);
}

// 创建房间
function createRoom(hostId: string, hostUsername: string, hostGrade: number): Room {
  const letterPool = createLetterPool();
  const hand: LetterTile[] = [];
  
  // 给房主发初始手牌
  for (let i = 0; i < 6; i++) {
    if (letterPool.length > 0) {
      hand.push(createLetterTile(letterPool.pop()!));
    }
  }
  
  const room: Room = {
    id: generateId(),
    hostId,
    players: [{
      id: hostId,
      username: hostUsername,
      grade: hostGrade,
      isReady: true,
      hand,
      score: 0,
      currentWord: null,
      submittedAt: null,
    }],
    status: 'waiting',
    currentRound: 0,
    totalRounds: 10,
    letterPool,
    createdAt: Date.now(),
  };
  
  rooms.set(room.id, room);
  playerRoomMap.set(hostId, room.id);
  
  return room;
}

// 加入房间
function joinRoom(roomId: string, userId: string, username: string, grade: number): Room | null {
  const room = rooms.get(roomId);
  if (!room) return null;
  if (room.status !== 'waiting') return null;
  if (room.players.length >= 4) return null;
  if (room.players.find(p => p.id === userId)) return null;
  
  // 发初始手牌
  const hand: LetterTile[] = [];
  for (let i = 0; i < 6; i++) {
    if (room.letterPool.length > 0) {
      hand.push(createLetterTile(room.letterPool.pop()!));
    }
  }
  
  room.players.push({
    id: userId,
    username,
    grade,
    isReady: false,
    hand,
    score: 0,
    currentWord: null,
    submittedAt: null,
  });
  
  playerRoomMap.set(userId, room.id);
  
  return room;
}

// 离开房间
function leaveRoom(roomId: string, userId: string): Room | null {
  const room = rooms.get(roomId);
  if (!room) return null;
  
  const playerIndex = room.players.findIndex(p => p.id === userId);
  if (playerIndex === -1) return null;
  
  room.players.splice(playerIndex, 1);
  playerRoomMap.delete(userId);
  
  // 如果房间空了，删除房间
  if (room.players.length === 0) {
    rooms.delete(roomId);
    return null;
  }
  
  // 如果房主离开，转让房主
  if (room.hostId === userId && room.players.length > 0) {
    room.hostId = room.players[0].id;
  }
  
  return room;
}

// 开始游戏
function startGame(roomId: string): Room | null {
  const room = rooms.get(roomId);
  if (!room) return null;
  if (room.status !== 'waiting') return null;
  if (!room.players.every(p => p.isReady)) return null;
  if (room.players.length < 2) return null;
  
  room.status = 'playing';
  room.currentRound = 1;
  
  return room;
}

// 广播消息给房间所有玩家
function broadcastToRoom(roomId: string, message: WsMessage, wsMap: Map<string, WebSocket>) {
  const room = rooms.get(roomId);
  if (!room) return;
  
  const messageStr = JSON.stringify(message);
  
  for (const player of room.players) {
    const ws = wsMap.get(player.id);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(messageStr);
    }
  }
}

export function setupMultiplayerHandler(wss: WebSocketServer) {
  const wsMap = new Map<string, WebSocket>();
  const userIdMap = new Map<WebSocket, string>();
  
  wss.on('connection', (ws: WebSocket) => {
    let userId: string | null = null;
    
    ws.on('message', (raw) => {
      try {
        const msg: WsMessage = JSON.parse(raw.toString());
        
        // 处理心跳
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', payload: null }));
          return;
        }
        
        switch (msg.type) {
          case 'join-room': {
            const payload = msg.payload as JoinRoomPayload;
            userId = payload.userId;
            userIdMap.set(ws, userId);
            wsMap.set(userId, ws);
            
            let room: Room | null = null;
            
            if (payload.roomId) {
              // 加入指定房间
              room = joinRoom(payload.roomId, payload.userId, payload.username, payload.grade);
            } else {
              // 创建新房间或加入等待中的房间
              let foundRoom = false;
              for (const [id, r] of rooms) {
                if (r.status === 'waiting' && r.players.length < 4) {
                  room = joinRoom(id, payload.userId, payload.username, payload.grade);
                  foundRoom = true;
                  break;
                }
              }
              if (!foundRoom) {
                room = createRoom(payload.userId, payload.username, payload.grade);
              }
            }
            
            if (room) {
              // 发送房间更新给所有玩家
              broadcastToRoom(room.id, {
                type: 'room-update',
                payload: { room },
              }, wsMap);
            } else {
              ws.send(JSON.stringify({
                type: 'error',
                payload: { message: '无法加入房间' },
              }));
            }
            break;
          }
          
          case 'leave-room': {
            const payload = msg.payload as LeaveRoomPayload;
            const room = leaveRoom(payload.roomId, payload.userId);
            
            if (room) {
              broadcastToRoom(room.id, {
                type: 'room-update',
                payload: { room },
              }, wsMap);
            }
            break;
          }
          
          case 'player-ready': {
            const payload = msg.payload as PlayerReadyPayload;
            const room = rooms.get(payload.roomId);
            
            if (room) {
              const player = room.players.find(p => p.id === payload.userId);
              if (player) {
                player.isReady = payload.ready;
                
                broadcastToRoom(room.id, {
                  type: 'room-update',
                  payload: { room },
                }, wsMap);
              }
            }
            break;
          }
          
          case 'game-start': {
            const roomId = playerRoomMap.get(userId || '');
            if (roomId) {
              const room = startGame(roomId);
              if (room) {
                broadcastToRoom(room.id, {
                  type: 'game-start',
                  payload: { room },
                }, wsMap);
              }
            }
            break;
          }
          
          case 'submit-word': {
            const payload = msg.payload as SubmitWordPayload;
            const room = rooms.get(payload.roomId);
            
            if (room && room.status === 'playing') {
              const player = room.players.find(p => p.id === payload.userId);
              if (player && !player.currentWord) {
                player.currentWord = payload.word;
                player.submittedAt = Date.now();
                
                broadcastToRoom(room.id, {
                  type: 'room-update',
                  payload: { room },
                }, wsMap);
                
                // 检查是否所有玩家都提交了
                if (room.players.every(p => p.currentWord)) {
                  // 计算得分和排名
                  const rankings = room.players.map(p => ({
                    playerId: p.id,
                    playerName: p.username,
                    word: p.currentWord || '',
                    score: p.currentWord ? 
                      p.currentWord.split('').reduce((sum, char) => {
                        if (char === '★') return sum + 3;
                        return sum + getLetterScore(char.toUpperCase());
                      }, 0) : 0,
                    rank: 0,
                  })).sort((a, b) => b.score - a.score).map((r, i) => ({ ...r, rank: i + 1 }));
                  
                  // 更新玩家分数
                  rankings.forEach(r => {
                    const p = room.players.find(pl => pl.id === r.playerId);
                    if (p) p.score += r.score;
                  });
                  
                  // 发送轮次结果
                  broadcastToRoom(room.id, {
                    type: 'round-result',
                    payload: {
                      roundNumber: room.currentRound,
                      rankings,
                    },
                  }, wsMap);
                  
                  // 进入下一轮或结束游戏
                  setTimeout(() => {
                    if (room.currentRound >= room.totalRounds) {
                      room.status = 'finished';
                      broadcastToRoom(room.id, {
                        type: 'game-end',
                        payload: {
                          rankings: room.players
                            .map(p => ({
                              playerId: p.id,
                              playerName: p.username,
                              score: p.score,
                              rank: 0,
                            }))
                            .sort((a, b) => b.score - a.score)
                            .map((r, i) => ({ ...r, rank: i + 1 })),
                        },
                      }, wsMap);
                    } else {
                      room.currentRound++;
                      
                      // 重置玩家状态，发新牌
                      room.players.forEach(p => {
                        p.currentWord = null;
                        p.submittedAt = null;
                        // 发新牌
                        while (p.hand.length < 6 && room.letterPool.length > 0) {
                          p.hand.push(createLetterTile(room.letterPool.pop()!));
                        }
                      });
                      
                      broadcastToRoom(room.id, {
                        type: 'room-update',
                        payload: { room },
                      }, wsMap);
                    }
                  }, 3000);
                }
              }
            }
            break;
          }
          
          case 'chat-message': {
            const payload = msg.payload as ChatMessagePayload;
            broadcastToRoom(payload.roomId, {
              type: 'chat-message',
              payload,
            }, wsMap);
            break;
          }
        }
      } catch (error) {
        console.error('Error handling WS message:', error);
      }
    });
    
    ws.on('close', () => {
      const uid = userIdMap.get(ws);
      if (uid) {
        const roomId = playerRoomMap.get(uid);
        if (roomId) {
          const room = leaveRoom(roomId, uid);
          if (room) {
            broadcastToRoom(room.id, {
              type: 'room-update',
              payload: { room },
            }, wsMap);
          }
        }
        wsMap.delete(uid);
        userIdMap.delete(ws);
      }
    });
  });
}
