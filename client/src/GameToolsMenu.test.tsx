import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameToolsMenu } from './GameToolsMenu';

afterEach(cleanup);

describe('GameToolsMenu', () => {
  it('moves through actions with the keyboard and returns focus on Escape', () => {
    render(<GameToolsMenu onRestart={vi.fn()} onTutorialGuide={vi.fn()} />);
    const opener = screen.getByRole('button', { name: 'Game tools' });
    fireEvent.click(opener);
    const items = screen.getAllByRole('menuitem');
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(items.at(-1));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.activeElement).toBe(opener);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('keeps secondary mobile actions behind one toolbar control', () => {
    render(
      <GameToolsMenu
        onRestart={vi.fn()}
      />,
    );

    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Game tools' }));
    expect(screen.getByRole('menu', { name: 'Game tools' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Restart turn' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Report a problem' })).toBeNull();
  });

  it('runs an action and closes the menu', () => {
    const onRestart = vi.fn();
    render(
      <GameToolsMenu
        onRestart={onRestart}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Game tools' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Restart turn' }));
    expect(onRestart).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('can reopen the current Tutorial guide', () => {
    const onTutorialGuide = vi.fn();
    render(
      <GameToolsMenu
        onTutorialGuide={onTutorialGuide}
        onRestart={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Game tools' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Tutorial guide' }));
    expect(onTutorialGuide).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('keeps reporting out of game tools because it lives in the account menu', () => {
    render(
      <GameToolsMenu
        onRestart={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Game tools' }));
    expect(screen.queryByRole('menuitem', { name: 'Report a problem' })).toBeNull();
  });
});
