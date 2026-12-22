/**
 * Eine 3D-Bühne (Leinwand + Renderer) für alle Minispiele, die zwischen den Besuchen erhalten bleibt: Beim ersten
 * Spiel entsteht sie unter der Startanimation (app/gameIntro.ts, gamePrep.ts) – nie auf der Startseite, das ließe
 * sie haken. Beim Verlassen wandert sie in den Vorrat, das nächste Spiel hängt sie nur wieder ein (die Shader
 * bleiben; ein verlorener Kontext wird verworfen).
 */
import { Renderer3D } from './render3d';
import { attachWeather, type WeatherFx } from './weather';
import { gfxOn, setStageAA } from './gfxOpts';

export interface Stage {
  renderer: Renderer3D; canvas: HTMLCanvasElement; overlay: HTMLCanvasElement; weather: WeatherFx | null;
  /** welches Spiel zuletzt auf dieser Bühne stand  */
  game: string | null;
  /** zeigt kein Bild mehr (Wächter, siehe watchStage) – nicht wieder verwenden */
  broken?: boolean;
}

let spare: Stage | null = null;
let inUse = 0;
/** vom Wächter neu gebaute Bühnen (höchstens zwei je App-Start – falls ein Gerät den Bildpunkt nie lesen lässt) */
let rescues = 0;

function makeStage(): Stage {
  const canvas = document.createElement('canvas');
  canvas.className = 'abf__canvas';
  const overlay = document.createElement('canvas');
  overlay.className = 'abf__overlay';
  overlay.setAttribute('aria-hidden', 'true');
  const renderer = new Renderer3D(canvas, overlay);
  setStageAA(renderer.aa);
  // Wetter (Schatten, Licht, Nachbearbeitung) vor dem ersten Bild anhängen – so übersetzt das erste Bild gleich die richtigen Shader
  return { renderer, canvas, overlay, weather: attachWeather(renderer), game: null };
}

/**
 * passt die Bühne zur Grafikstufe? Nur die PC-Grafik entsteht mit dem Renderer – nach einem Wechsel darüber hinweg
 * baut das nächste Spiel eine neue Bühne. Die Kantenglättung zählt nicht (sie bleibt bis zum nächsten App-Start,
 * siehe gfxOpts.stageAA)
 */
const fits = (s: Stage) => !s.broken && !s.renderer.lost && s.renderer.pc === gfxOn('pc');

function drop(s: Stage) {
  s.weather?.dispose();
  s.renderer.dispose();
}

/** liegt eine Bühne von vorhin bereit? */
export function hasWarmStage(): boolean {
  return !!spare && fits(spare);
}

/** Bühne für ein Spiel: die von vorhin oder eine neue (wirft, wenn kein WebGL) */
export function acquireStage(game: string): Stage {
  const s = spare;
  spare = null;
  if (s && fits(s)) {
    inUse += 1;
    s.game = game;
    // jetzt sieht jemand zu: das Vorbauen der Welt tritt hinter ein flüssiges Bild zurück
    s.renderer.idleK = 0.3;
    s.renderer.active = true;
    return s;
  }
  if (s) drop(s);
  const fresh = makeStage();
  fresh.game = game;
  fresh.renderer.idleK = 0.3;
  fresh.renderer.active = true;
  inUse += 1;
  return fresh;
}

/** Spiel verlassen: Leinwand aushängen und für das nächste Mal behalten */
export function releaseStage(s: Stage) {
  inUse = Math.max(0, inUse - 1);
  s.renderer.active = false;
  s.canvas.remove();
  s.overlay.remove();
  if (spare || s.broken || s.renderer.lost) drop(s);
  else spare = s;
}

/**
 * Wächter für die Bühne eines laufenden Spiels – direkt nach jedem Zeichnen aufrufen. Prüft am Anfang (nach 1, 3 und
 * 6 Sekunden) und danach alle 20 Sekunden: hängt die Leinwand noch im Spiel und ist sie eingeblendet (sonst wieder
 * einhängen)? Kommt das Bild an? Bleibt es zweimal hintereinander leer, obwohl gezeichnet wird (ein still
 * gestorbener Grafikkontext – auf dem iPhone sah man dann nur noch Schwarz), meldet er true: neue Bühne bauen.
 */
export function watchStage(s: Stage, host: HTMLElement): (defer?: boolean) => boolean {
  const t0 = performance.now();
  const at = [1000, 3000, 6000];
  let next = 0;
  let blanks = 0;
  // defer: gerade nicht prüfen (Countdown, Kameraschwenk, erste Sekunden der Fahrt) – das Lesen eines Bildpunkts
  // wartet auf die Grafikkarte, ein kleiner Ruckler genau im falschen Moment; die Prüfung kommt danach
  return (defer = false) => {
    const t = performance.now() - t0;
    const due = next < at.length ? at[next] : at[at.length - 1] + (next - at.length + 1) * 20000;
    if (t < due || defer) return false;
    next += 1;
    if (s.canvas.parentElement !== host) host.append(s.canvas, s.overlay);
    if (!s.canvas.classList.contains('is-drawn')) s.canvas.classList.add('is-drawn');
    if (document.visibilityState !== 'visible') return false;
    blanks = s.renderer.blank() ? blanks + 1 : 0;
    if (blanks < 2 || rescues >= 2) return false;
    rescues += 1;
    console.warn('Bühne zeigt kein Bild – neu gebaut');
    s.broken = true;
    return true;
  };
}
