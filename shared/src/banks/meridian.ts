// First Meridian Reserve – the classic marble-and-steel city bank.
import { C, defineBank, F, H, L, tc, Tile, V } from '../bankBuilder';

export const MERIDIAN = defineBank({
  id: 'meridian',
  name: 'First Meridian Reserve',
  short: 'First Meridian',
  tagline: 'Old money, new alarms',
  description: 'The classic job: marble halls, long patrol corridors and a vault dead centre.',
  icon: '🏛️',
  theme: { accent: 0xfacc15, secondary: 0x38bdf8, wall: 0x1b2333, wallFace: 0x34405a, wallEdge: 0x5b6b8c, floors: {}, motif: 'meridian' },
  rooms: [
  { id: 'server', name: 'Server Room', x1: 1, y1: 1, x2: 14, y2: 11, floor: 'server', label: 'floor' },
  { id: 'security', name: 'Security Room', x1: 16, y1: 1, x2: 25, y2: 11, floor: 'security', label: 'floor' },
  { id: 'vault', name: 'Vault', x1: 27, y1: 1, x2: 40, y2: 11, floor: 'vault', label: 'floor' },
  { id: 'gallery', name: 'Laser Gallery', x1: 42, y1: 1, x2: 62, y2: 11, floor: 'gallery', label: 'floor' },
  { id: 'ncorr', name: 'North Patrol Corridor', x1: 1, y1: 13, x2: 62, y2: 15, floor: 'corridor', label: 'repeat' },
  { id: 'offices', name: 'Executive Offices', x1: 1, y1: 17, x2: 14, y2: 27, floor: 'office', label: 'floor' },
  { id: 'teller', name: 'Teller Hall', x1: 16, y1: 17, x2: 28, y2: 27, floor: 'marble', label: 'floor' },
  { id: 'central', name: 'Central Corridor', x1: 30, y1: 16, x2: 33, y2: 28, floor: 'corridor', label: 'vertical' },
  { id: 'deposit', name: 'Deposit Boxes', x1: 35, y1: 17, x2: 46, y2: 27, floor: 'deposit', label: 'floor' },
  { id: 'storage', name: 'Storage', x1: 48, y1: 17, x2: 62, y2: 27, floor: 'storage', label: 'floor' },
  { id: 'scorr', name: 'South Patrol Corridor', x1: 1, y1: 29, x2: 62, y2: 31, floor: 'corridor', label: 'repeat' },
  { id: 'dock', name: 'Loading Dock', x1: 1, y1: 33, x2: 14, y2: 42, floor: 'dock', label: 'floor' },
  { id: 'lobby', name: 'Main Entrance', x1: 16, y1: 33, x2: 46, y2: 42, floor: 'lobby', label: 'floor' },
  { id: 'parking', name: 'Underground Parking', x1: 48, y1: 33, x2: 62, y2: 42, floor: 'parking', label: 'floor' },
],
  /** Open doorways carved into walls (tile rects, inclusive). */
  doorways: [
  [20, 12, 21, 12], // security -> north corridor
  [44, 12, 45, 12], // gallery -> north corridor
  [5, 16, 6, 16], // offices -> north corridor
  [9, 28, 10, 28], // offices -> south corridor
  [15, 21, 15, 22], // offices <-> teller hall
  [21, 16, 22, 16], // teller -> north corridor
  [17, 28, 18, 28], // teller -> south corridor
  [29, 21, 29, 23], // teller <-> central
  [34, 21, 34, 23], // central <-> deposit
  [44, 28, 45, 28], // deposit -> south corridor
  [47, 24, 47, 25], // deposit <-> storage
  [54, 16, 55, 16], // storage -> north corridor
  [7, 32, 8, 32], // dock -> south corridor
  [15, 37, 15, 38], // dock <-> lobby
  [22, 32, 25, 32], // lobby -> south corridor (west)
  [37, 32, 40, 32], // lobby -> south corridor (east)
  [55, 32, 56, 32], // parking -> south corridor
  [47, 37, 47, 38], // lobby <-> parking
],
  doors: [
  { key: 'vault', name: 'Vault Door', kind: 'vault', x1: 32, y1: 12, x2: 35, y2: 12 },
  { key: 'server', name: 'Server Room Door', kind: 'security', x1: 7, y1: 12, x2: 8, y2: 12 },
  { key: 'deposit', name: 'Deposit Door', kind: 'security', x1: 40, y1: 16, x2: 41, y2: 16 },
  { key: 'storage', name: 'Storage Door', kind: 'security', x1: 51, y1: 28, x2: 52, y2: 28 },
],
  furniture: [
  // Server room – rows of racks
  F('rack', 3, 2, 3, 5, Tile.Tall),
  F('rack', 3, 7, 3, 9, Tile.Tall),
  F('rack', 6, 2, 6, 5, Tile.Tall),
  F('rack', 6, 7, 6, 9, Tile.Tall),
  F('rack', 9, 2, 9, 5, Tile.Tall),
  F('rack', 9, 7, 9, 9, Tile.Tall),
  F('rack', 12, 2, 12, 5, Tile.Tall),
  // Security room
  F('console', 17, 1, 24, 1, Tile.Low),
  F('table', 19, 6, 22, 7, Tile.Low),
  F('locker', 25, 6, 25, 9, Tile.Tall),
  // Vault
  F('deposit', 27, 1, 27, 8, Tile.Tall),
  F('deposit', 40, 1, 40, 8, Tile.Tall),
  F('deposit', 29, 1, 30, 1, Tile.Tall),
  F('deposit', 37, 1, 38, 1, Tile.Tall),
  F('pedestal', 31, 3, 31, 3, 0),
  F('pedestal', 36, 3, 36, 3, 0),
  // Gallery
  F('pillar', 47, 3, 47, 3, Tile.Tall),
  F('pillar', 47, 9, 47, 9, Tile.Tall),
  F('display', 58, 3, 60, 3, 0),
  F('display', 58, 9, 60, 9, 0),
  F('pedestal', 61, 6, 61, 6, 0),
  // North corridor
  F('plant', 1, 13, 1, 13, Tile.Low),
  F('plant', 24, 15, 24, 15, Tile.Low),
  F('plant', 47, 13, 47, 13, Tile.Low),
  // Offices
  F('shelf', 8, 17, 12, 17, Tile.Tall),
  F('desk', 3, 19, 5, 20, Tile.Low),
  F('desk', 9, 19, 11, 20, Tile.Low),
  F('desk', 3, 24, 5, 25, Tile.Low),
  F('desk', 9, 24, 11, 25, Tile.Low),
  F('sofa', 13, 24, 14, 26, Tile.Low),
  F('plant', 1, 27, 1, 27, Tile.Low),
  // Teller hall
  F('counter', 18, 20, 20, 20, Tile.Low),
  F('counter', 24, 20, 27, 20, Tile.Low),
  F('pillar', 19, 25, 19, 25, Tile.Tall),
  F('pillar', 26, 25, 26, 25, Tile.Tall),
  // Deposit boxes
  F('deposit', 35, 17, 39, 17, Tile.Tall),
  F('deposit', 42, 17, 46, 17, Tile.Tall),
  F('cabinet', 37, 21, 39, 21, Tile.Tall),
  F('cabinet', 42, 21, 44, 21, Tile.Tall),
  // Storage
  F('crate', 50, 19, 51, 20, Tile.Tall),
  F('crate', 56, 19, 57, 20, Tile.Tall),
  F('crate', 60, 20, 61, 21, Tile.Tall),
  F('crate', 49, 24, 50, 25, Tile.Tall),
  F('crate', 56, 24, 58, 25, Tile.Tall),
  F('pallet', 53, 23, 54, 23, Tile.Low),
  // South corridor
  F('plant', 14, 29, 14, 29, Tile.Low),
  F('plant', 46, 31, 46, 31, Tile.Low),
  // Loading dock
  F('pallet', 2, 34, 3, 35, Tile.Low),
  F('crate', 12, 33, 13, 33, Tile.Tall),
  F('truck', 9, 36, 12, 41, Tile.Tall),
  // Main entrance
  F('reception', 29, 35, 34, 35, Tile.Low),
  F('pillar', 20, 36, 20, 36, Tile.Tall),
  F('pillar', 42, 36, 42, 36, Tile.Tall),
  F('pillar', 20, 40, 20, 40, Tile.Tall),
  F('pillar', 42, 40, 42, 40, Tile.Tall),
  F('sofa', 24, 38, 25, 38, Tile.Low),
  F('sofa', 38, 38, 39, 38, Tile.Low),
  F('plant', 16, 33, 16, 33, Tile.Low),
  F('plant', 46, 33, 46, 33, Tile.Low),
  // Parking
  F('car', 50, 35, 51, 37, Tile.Low, 0),
  F('car', 54, 35, 55, 37, Tile.Low, 1),
  F('car', 58, 35, 59, 37, Tile.Low, 2),
  F('pillar', 52, 40, 52, 40, Tile.Tall),
  F('pillar', 56, 40, 56, 40, Tile.Tall),
],
  extractions: [
  { id: 0, name: 'Loading Dock', x1: 1, y1: 39, x2: 5, y2: 42 },
  { id: 1, name: 'Underground Parking', x1: 59, y1: 39, x2: 62, y2: 42 },
  { id: 2, name: 'Emergency Exit', x1: 59, y1: 13, x2: 62, y2: 15 },
],
  playerSpawns: [
  [27, 40], [29, 40], [31, 40], [33, 40], [35, 40], [37, 40], [28, 41.6], [36, 41.6],
],
  loot: [
  // Server room (behind security door)
  L('server', 4.5, 3, ['diamond', 'gold']),
  L('server', 7.5, 4, ['gold', 'jewellery']),
  L('server', 10.5, 8, ['diamond', 'gold']),
  L('server', 13, 10, ['gold']),
  L('server', 1.5, 10, ['jewellery', 'cash']),
  // Security room
  L('security', 17, 9, ['cash']),
  L('security', 23, 4, ['cash', 'jewellery']),
  // Vault
  L('vault', 31, 3, ['secret']),
  L('vault', 36, 3, ['secret']),
  L('vault', 29, 6, ['gold']),
  L('vault', 30, 9, ['gold']),
  L('vault', 37, 6, ['gold']),
  L('vault', 38, 9, ['diamond', 'gold']),
  L('vault', 33.5, 6, ['diamond']),
  // Gallery
  L('gallery', 44, 4, ['jewellery']),
  L('gallery', 59, 4.2, ['artifact']),
  L('gallery', 59, 7.8, ['artifact']),
  L('gallery', 61, 6, ['diamond']),
  // Offices
  L('offices', 7, 22, ['jewellery']),
  L('offices', 12.5, 22, ['diamond', 'jewellery']),
  L('offices', 2, 22, ['cash']),
  L('offices', 7, 18.5, ['cash', 'jewellery']),
  L('offices', 4, 26.5, ['cash']),
  // Teller hall
  L('teller', 19, 18, ['cash']),
  L('teller', 25, 18, ['cash']),
  L('teller', 27.5, 18, ['cash', 'jewellery']),
  L('teller', 22.5, 24, ['cash']),
  L('teller', 17, 26, ['jewellery']),
  L('teller', 24, 26, ['cash']),
  // Deposit boxes
  L('deposit', 36, 19, ['jewellery']),
  L('deposit', 45, 19, ['jewellery', 'gold']),
  L('deposit', 38, 24, ['jewellery']),
  L('deposit', 43.5, 24, ['gold']),
  L('deposit', 40.5, 22, ['gold', 'diamond']),
  L('deposit', 36, 26, ['gold']),
  // Storage
  L('storage', 53, 21, ['gold']),
  L('storage', 59, 23, ['gold', 'cash']),
  L('storage', 49, 22, ['cash']),
  L('storage', 54, 26, ['cash']),
  L('storage', 61, 18, ['diamond', 'gold']),
  // Corridors
  L('ncorr', 12, 14, ['cash'], 0.6),
  L('scorr', 34, 30, ['cash'], 0.6),
  // Dock
  L('dock', 6, 35, ['cash']),
  L('dock', 13.5, 35, ['gold', 'cash']),
  L('dock', 7, 41, ['cash'], 0.7),
  // Lobby
  L('lobby', 18, 38, ['cash']),
  L('lobby', 44, 38, ['cash']),
  // Parking
  L('parking', 53, 34, ['cash', 'jewellery']),
  L('parking', 61, 35, ['gold'], 0.7),
],
  /** Bonus loot that appears when security escalates — high value, hard to reach. */
  escalationLoot: [
  L('vault', 33.5, 3, ['secret']),
  L('gallery', 61, 3, ['artifact']),
  L('server', 13, 6.5, ['diamond']),
],
  gadgetCrates: [
  [24, 10], [13, 18.5], [39.5, 26], [61, 26], [17, 41], [45, 41], [13.5, 42], [49, 42], [2, 15],
],
  console: { x: tc(20.5), y: tc(2) - 8 },
  cameras: [
  C(14.75, 1.25, 135, 32),
  C(16.25, 1.25, 45, 30),
  C(27.25, 11.75, -45, 30, 0.38),
  C(40.75, 11.75, -135, 30, 0.38),
  C(42.25, 1.25, 40, 35, 0.5),
  C(28.75, 17.25, 135, 32),
  C(35.25, 27.75, -45, 32),
  C(25.5, 13.2, 90, 68, 0.32),
  C(47.5, 29.2, 90, 68, 0.32),
  C(62.75, 17.25, 135, 30),
  C(46.75, 33.25, 135, 28),
  C(62.75, 33.25, 135, 30),
  C(1.25, 33.25, 45, 30),
],
  lasers: [
  { ...V(49, 1, 11), period: 4, on: 2.4, offset: 0, escalationOnly: false },
  { ...V(52, 1, 11), period: 4, on: 2.4, offset: 1.3, escalationOnly: false },
  { ...V(55, 1, 11), period: 4, on: 2.4, offset: 2.6, escalationOnly: false },
  { ...H(22, 30, 33), period: 3.5, on: 1.8, offset: 0.5, escalationOnly: true },
  { ...H(5, 28, 39), period: 3.2, on: 1.9, offset: 1.1, escalationOnly: true },
],
  guardRoutes: [
  { name: 'North Patrol', points: [[3, 14], [57, 14]] },
  { name: 'South Patrol', points: [[58, 30], [3, 30]] },
  { name: 'Teller Sweep', points: [[22, 18], [22, 26], [27, 22], [31, 22], [31, 14], [22, 14]] },
  { name: 'Deposit Round', points: [[37, 23], [45, 25], [54, 22], [59, 26], [54, 18], [41, 19]] },
  { name: 'Office Round', points: [[4, 22], [12, 22], [7, 30], [7, 37], [13, 40], [7, 34]] },
  { name: 'Security Detail', points: [[20, 8], [20, 14], [12, 14], [26, 14]] },
  { name: 'Gallery Watch', points: [[44, 10], [60, 6], [44, 3]] },
  { name: 'Parking Sweep', points: [[49, 34], [61, 34], [57, 40], [49, 41]] },
],
  reinforcementRoutes: [
  { name: 'Lobby Response', points: [[18, 34], [44, 34], [31, 37]] },
  { name: 'Vault Response', points: [[31, 14], [31, 30], [38, 14]] },
],
  frontDoor: { x1: 29, x2: 34 },
});
