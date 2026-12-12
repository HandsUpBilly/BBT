import { memo, useLayoutEffect, useRef } from 'react';
import type { Team } from '../types';
import { DEFAULT_PLAYER_ROLE, PLAYER_ROLES } from '../playerPortraits';
import { paintFigure, SIZE } from './figure';

const figures = new Map<string, ImageData>();

export const Miniature = memo(function Miniature({ team, role }: { team: Team; role?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const node = canvas.current;
    const context = node?.getContext('2d');
    if (!node || !context) return;
    const model = role && PLAYER_ROLES[team].includes(role) ? role : DEFAULT_PLAYER_ROLE[team];
    const id = team + '/' + model;
    let image = figures.get(id);
    if (!image) {
      image = context.createImageData(SIZE, SIZE);
      image.data.set(paintFigure(team, model));
      figures.set(id, image);
    }
    context.putImageData(image, 0, 0);
    node.dataset.painted = 'true';
  }, [team, role]);

  return <canvas ref={canvas} className="miniature" width={SIZE} height={SIZE} aria-hidden="true" />;
});
