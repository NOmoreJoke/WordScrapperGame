// WebSocket 消息类型定义

export interface WsMessage<T = unknown> {
  type: string;
  payload: T;
}

// 多人对战消息类型
export type MultiplayerMessageType =
  | 'ping'
  | 'pong'
  | 'join-room'
  | 'leave-room'
  | 'room-update'
  | 'game-start'
  | 'submit-word'
  | 'round-result'
  | 'game-end'
  | 'player-ready'
  | 'chat-message'
  | 'error';

// 房间状态
export interface Room {
  id: string;
  hostId: string;
  players: Player[];
  status: 'waiting' | 'playing' | 'finished';
  currentRound: number;
  totalRounds: number;
  letterPool: string[];
  createdAt: number;
}

// 玩家信息
export interface Player {
  id: string;
  username: string;
  grade: number;
  isReady: boolean;
  hand: LetterTile[];
  score: number;
  currentWord: string | null;
  submittedAt: number | null;
}

// 字母牌
export interface LetterTile {
  id: string;
  letter: string;
  score: number;
  isWildcard: boolean;
  wildcardChar?: string;
}

// 加入房间消息
export interface JoinRoomPayload {
  roomId?: string;
  userId: string;
  username: string;
  grade: number;
}

// 离开房间消息
export interface LeaveRoomPayload {
  roomId: string;
  userId: string;
}

// 提交单词消息
export interface SubmitWordPayload {
  roomId: string;
  userId: string;
  word: string;
}

// 玩家准备消息
export interface PlayerReadyPayload {
  roomId: string;
  userId: string;
  ready: boolean;
}

// 聊天消息
export interface ChatMessagePayload {
  roomId: string;
  userId: string;
  username: string;
  message: string;
}

// 房间更新消息
export interface RoomUpdatePayload {
  room: Room;
}

// 游戏开始消息
export interface GameStartPayload {
  room: Room;
}

// 轮次结果消息
export interface RoundResultPayload {
  roundNumber: number;
  rankings: Array<{
    playerId: string;
    playerName: string;
    word: string;
    score: number;
    rank: number;
  }>;
}

// 游戏结束消息
export interface GameEndPayload {
  rankings: Array<{
    playerId: string;
    playerName: string;
    score: number;
    rank: number;
  }>;
}

// 错误消息
export interface ErrorPayload {
  message: string;
}
