/**
 * Seiten, die erst bei Bedarf geladen werden: die Spiele (mit 3D-Grafik) und die Garage. Die Startseite holt
 * die Dateien nach dem Start vorab (prefetchGames), damit der Wechsel ins Minispiel ohne Ladepause gelingt.
 */
import { lazyPage } from './lazy';

export const GamePage = lazyPage(() => import('../pages/Game').then((m) => m.GamePage));
export const SprintPage = lazyPage(() => import('../pages/Sprint').then((m) => m.SprintPage));
export const BergPage = lazyPage(() => import('../pages/Berg').then((m) => m.BergPage));
export const ZeitfahrenPage = lazyPage(() => import('../pages/Zeitfahren').then((m) => m.ZeitfahrenPage));
export const GaragePage = lazyPage(() => import('../pages/Garage').then((m) => m.GaragePage));
export const JourneyPage = lazyPage(() => import('../pages/Journey').then((m) => m.JourneyPage));
/** Prototyp „Akku leer!“ – vorerst nur im Admin-Bereich (2D, klein, wird nicht vorab geladen) */
export const AkkuPage = lazyPage(() => import('../pages/Akku').then((m) => m.AkkuPage));

let fetched = false;
/**
 * Dateien der Spiele, der Garage und der Europareise vorab holen (nacheinander, nur einmal) – nur in den
 * Zwischenspeicher des Browsers, nicht ausführen: Schon das Einlesen der 3D-Engine ließe die Startseite haken. Das
 * geschieht erst beim Öffnen, unter der Startanimation. Die Liste schreibt scripts/build.mjs in index.html.
 */
export function prefetchGames() {
  if (fetched) return;
  fetched = true;
  const list = document.querySelector<HTMLMetaElement>('meta[name="gruppetto-games"]')?.content.split(' ').filter(Boolean) ?? [];
  void (async () => {
    for (const f of list) await fetch(f, { priority: 'low' } as RequestInit).then((r) => r.arrayBuffer());
  })().catch(() => { fetched = false; });
}

/** Admin-Bereich (Übersicht und Verwaltung) */
export const AdminPage = lazyPage(() => import('../pages/admin/AdminRouter').then((m) => m.AdminRouter));
/** Welt-Editor (Admin): 3D-Welt der Minispiele bearbeiten – wird nicht vorab geladen */
export const WorldEditorPage = lazyPage(() => import('../pages/admin/AdminWorld').then((m) => m.WorldEditorPage));
/** WebGPU-Test (Admin): Passabfahrt mit dem WebGPU-Renderer – wird nicht vorab geladen */
export const GpuTestPage = lazyPage(() => import('../pages/admin/AdminGpu').then((m) => m.GpuTestPage));
/** Abfahrt auf WebGPU (Admin): das ganze Spiel mit der neuen Grafik – wird nicht vorab geladen */
export const RaceGpuPage = lazyPage(() => import('../pages/admin/AdminRace').then((m) => m.RaceGpuPage));
/** Zeitfahren auf WebGPU (Admin) */
export const TtGpuPage = lazyPage(() => import('../pages/admin/AdminRace').then((m) => m.TtGpuPage));
/** Takt-Prüfstand (Admin): Bildaufrufe des Browsers ohne das Spiel messen */
export const TaktTestPage = lazyPage(() => import('../pages/admin/AdminTakt').then((m) => m.TaktTestPage));
