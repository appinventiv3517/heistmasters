import Phaser from 'phaser';
import { useApp } from '../store/appStore';
import { HeistScene } from './scenes/HeistScene';
import type { GameClient } from './net/GameClient';
import { enableWideColour, pickResolution } from './quality';

export function createPhaserGame(parent: HTMLElement, client: GameClient): Phaser.Game {
  const { graphics, hdr } = useApp.getState().settings;
  const size = () => ({ w: parent.clientWidth || 1280, h: parent.clientHeight || 720 });
  let { w, h } = size();
  let resolution = pickResolution(graphics, w, h);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#05070c',
    // The canvas is sized in real pixels and shown at CSS size, so it stays sharp on dense screens.
    scale: { mode: Phaser.Scale.NONE, width: Math.round(w * resolution), height: Math.round(h * resolution) },
    render: { antialias: true, powerPreference: 'high-performance' },
    input: { keyboard: true, touch: true },
    fps: { target: 60 },
    banner: false,
    audio: { noAudio: true },
    callbacks: {
      preBoot: (g) => {
        g.registry.set('client', client);
        g.registry.set('resolution', resolution);
      },
    },
    scene: [HeistScene],
  });

  const fit = () => {
    game.registry.set('resolution', resolution);
    game.scale.resize(Math.round(w * resolution), Math.round(h * resolution));
    game.canvas.style.width = `${w}px`;
    game.canvas.style.height = `${h}px`;
  };
  const observer = new ResizeObserver(() => {
    const s = size();
    if (s.w === w && s.h === h) return;
    ({ w, h } = s);
    // Keep any automatic slow-down in place when the window changes.
    resolution = Math.min(pickResolution(graphics, w, h), reduced ? resolution : Infinity);
    fit();
  });

  // On Auto, trade sharpness for smoothness if the device cannot keep up.
  let reduced = false;
  let slow = 0;
  const watch = window.setInterval(() => {
    if (graphics !== 'auto' || document.hidden || !game.loop.running) return;
    slow = game.loop.actualFps < 42 ? slow + 1 : 0;
    if (slow < 4 || resolution <= 1) return;
    slow = 0;
    reduced = true;
    resolution = Math.max(1, resolution * 0.75);
    fit();
  }, 1000);

  game.events.once(Phaser.Core.Events.READY, () => {
    if (hdr) {
      enableWideColour(game);
      game.canvas.style.filter = 'contrast(1.07) saturate(1.16) brightness(1.06)';
    }
    fit();
    observer.observe(parent);
  });
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    observer.disconnect();
    window.clearInterval(watch);
  });
  return game;
}
