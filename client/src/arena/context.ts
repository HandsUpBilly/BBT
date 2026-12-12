import { createContext } from 'react';
import type { LeaderboardEntry } from '../types';

export interface ArenaSession {
  motion: boolean;
  rankings?: LeaderboardEntry[];
  localIds: string[];
  userId?: string;
  compare: boolean;
}
export const ArenaContext = createContext<ArenaSession | null>(null);
