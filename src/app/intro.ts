/**
 * App-Intro (in index.html, läuft schon vor dem Skript): Die App sagt Bescheid, wann es weitergeht – sobald die
 * Startseite mit Inhalt steht. Auf die 3D-Welt der Minispiele wartet der Start nicht: sie entsteht erst beim
 * Öffnen eines Spiels, unter dessen Startanimation (gameIntro.ts).
 */
type IntroApi = { finish: (target: Element | null) => void };

let ended = false;

function api(): IntroApi | undefined {
  return (window as unknown as { __intro?: IntroApi }).__intro;
}

/** läuft das Intro (noch)? */
export function introActive(): boolean {
  return !ended && !!api() && !!document.getElementById('intro');
}

/** der Inhalt steht: weiter zur App */
export function introReady() {
  endIntro();
}

/**
 * Wartet, bis das Intro ganz weg ist – erst dann Aufschiebbares beginnen (Spieldateien holen, Pässe zählen), sonst
 * konkurriert es mit dem Start um Leitung, Rechenzeit und Grafik. Ohne Intro sofort, spätestens nach 6 s.
 */
export function introGone(): Promise<void> {
  if (!document.getElementById('intro')) return Promise.resolve();
  return new Promise((ok) => {
    window.addEventListener('gruppetto-intro-gone', () => ok(), { once: true });
    window.setTimeout(ok, Math.max(0, 6000 - performance.now()));
  });
}

/** Intro beenden: die Wortmarke fliegt an ihren Platz in der App */
export function endIntro() {
  if (ended) return;
  ended = true;
  dropPreview();
  const a = api();
  if (!a) return;
  // ein Bild abwarten: die Seite ist gezeichnet, die Wortmarke steht an ihrem Platz
  requestAnimationFrame(() => requestAnimationFrame(() => a.finish(findMark())));
}

/** sichtbare Wortmarke der App (Kopf der Startseite oder Seitenleiste) */
function findMark(): Element | null {
  for (const el of Array.from(document.querySelectorAll('#root .wordmark'))) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight && getComputedStyle(el).visibility !== 'hidden') return el;
  }
  return null;
}

/** Vorschau-Parameter (?intro=…, ?introdate=…) nach dem Start aus der Adresse nehmen – neu laden zeigt wieder das normale Intro */
function dropPreview() {
  try {
    const u = new URL(location.href);
    if (!u.searchParams.has('intro') && !u.searchParams.has('introdate')) return;
    u.searchParams.delete('intro');
    u.searchParams.delete('introdate');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  } catch { /* egal */ }
}
