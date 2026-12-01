import Phaser from 'phaser';
import { HeistScene } from './scenes/HeistScene';
import type { GameClient } from './net/GameClient';

export function createPhaserGame(parent: HTMLElement, client: GameClient): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#05070c',
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth || 1280, height: parent.clientHeight || 720 },
    render: { antialias: true, powerPreference: 'high-performance' },
    input: { keyboard: true, touch: true },
    fps: { target: 60 },
    banner: false,
    audio: { noAudio: true },
    callbacks: {
      preBoot: (g) => g.registry.set('client', client),
    },
    scene: [HeistScene],
  });
  return game;
}
