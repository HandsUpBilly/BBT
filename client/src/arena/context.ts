import { createContext } from 'react';
import type { LeaderboardEntry, PlayerPiece } from '../types';

export interface ArenaSession {
  motion: boolean;
  rankings?: LeaderboardEntry[];
  localIds: string[];
  userId?: string;
  compare: boolean;
  scorer?: PlayerPiece;
}
export const ArenaContext = createContext<ArenaSession | null>(null);
