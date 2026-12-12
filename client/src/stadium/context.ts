import { createContext } from 'react';
import type { LeaderboardEntry, PlayerPiece } from '../types';

export interface StadiumSession {
  motion: boolean;
  rankings?: LeaderboardEntry[];
  localIds: string[];
  userId?: string;
  compare: boolean;
  scorer?: PlayerPiece;
}
export const StadiumContext = createContext<StadiumSession | null>(null);
