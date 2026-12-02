export type Icon = 'turnstile' | 'straight' | 'left' | 'right' | 'turn-left' | 'turn-right' | 'cross' | 'door' | 'stairs-up' | 'stairs-down' | 'lift' | 'arrive';
export type Profile = 'standard' | 'accessible';
export type Kind = 'walk' | 'stairs' | 'lift' | 'ramp' | 'door' | 'cross';
export interface Building { id: string; name: string; short_name?: string; address?: string; opening_hours?: string; notes?: string }
export interface Floor { id: string; building: string; level: number; label: string; plan_image?: string }
export interface GNode { id: string; building: string; floor: string; type: string; name?: string; lng?: number; lat?: number }
export interface Room { id: string; building: string; floor: string; number?: string; name: string; type?: string; capacity?: number; accessible: boolean; aliases: string[]; node: string; start: boolean; dest: boolean; notes?: string }
export interface Edge { from: string; to: string; distance: number; kind: Kind; accessible: boolean; verified: boolean; source?: string; title?: string; text: string[]; icon?: Icon; image?: string; alt?: string }
export interface Content { updated: string; buildings: Building[]; floors: Floor[]; nodes: GNode[]; rooms: Room[]; edges: Edge[] }
export async function loadContent(): Promise<Content> {
  const r = await fetch(import.meta.env.BASE_URL + 'data/via.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('content ' + r.status);
  return r.json();
}

export interface MapData { type: 'FeatureCollection'; features: any[] }
export async function loadMapData(): Promise<MapData | null> {
  try { const r = await fetch(import.meta.env.BASE_URL + 'data/campus-map.json', { cache: 'no-cache' }); return r.ok ? r.json() : null; } catch { return null; }
}
