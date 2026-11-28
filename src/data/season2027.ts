// Saison 2027: alles, was bisher über Giro, Tour und Vuelta feststeht.
// Daraus entstehen supabase/seed_2027.sql (node scripts/season2027/build-sql.ts) und die
// Tour-Etappen im Demo-Modus. Stand: 28. November 2026.
//
// Tour de France 2027 – Strecke offiziell seit der Präsentation am 22.10.2026 (letour.fr):
//   Datum, Start/Ziel, Distanz, Etappentyp und Höhenmeter („D+“) von den Etappenseiten,
//   Durchfahrtsorte mit Kilometer und Höhe sowie die Anstiege (Länge, Steigung, Gipfelhöhe)
//   aus den offiziellen Profilen; Maximalsteigungen aus den Detailprofilen der Schlüsselanstiege.
//   Kategorien der Bergwertungen und Zwischensprints stehen erst im Roadbook (Juni 2027): cat '?'.
// Giro d'Italia 2027 – Strecke offiziell seit der Präsentation am 3.11.2026 in Rom (giroditalia.it):
//   Datum, Start/Ziel, Distanz und Streckenbeschreibung von der Streckenseite, Höhenmeter je Etappe aus den
//   Etappenblättern (tuttobiciweb, Summe = offizielle 50.250 m), Schwierigkeit (1–5 Sterne) aus der Präsentation.
//   Durchfahrtsorte mit Kilometer und Höhe sowie alle Bergwertungen (Lage, Gipfelhöhe) aus den offiziellen
//   Altimetrien (Etappe 8 Stand 3.11., Etappe 10 Stand 6.11., Etappe 12 Stand 16.11.2026); Länge, Steigung und
//   Maximalsteigung der Schlussanstiege, des Mortirolo und des Gavia aus den Detailprofilen. Widersprechen sich
//   Altimetrie und Detailprofil, gilt das in sich stimmige Detailprofil (Sassotetto 1.465 m, Monte Livata 1.368 m).
//   Zusätzliche Profilpunkte ohne Ort (shape) sind aus der Kurve abgelesen (etwa ±20 m).
//   Kategorien gibt es bisher nur für Gavia (Cima Coppi) und Monte di Procida (4.); die übrigen Kategorien und
//   die Zwischensprints stehen erst im Roadbook (Mai 2027).
// La Vuelta 2027 – offiziell 4.–26. September, Start in Santiago de Compostela, Ziel in Madrid;
//   Präsentation am 14. Januar 2027 in Lugo.
// Die Vuelta bekommt ihre Etappen, sobald die Strecke präsentiert ist.
import type { Climb, StageKind, TourInfo } from '../lib/types';

export interface SeasonWaypoint {
  km: number;
  alt: number;
  name: string;
}

export interface SeasonStage {
  n: number;
  date: string; // YYYY-MM-DD
  from: string | null;
  to: string | null;
  km: number | null;
  kind: StageKind;
  /** Höhenmeter laut Veranstalter */
  elevation?: number;
  climbs?: Climb[];
  /** Durchfahrtsorte aus dem offiziellen Profil (ergeben das Höhenprofil) */
  waypoints?: SeasonWaypoint[];
  /** Streckenbeschreibung (deutsch) */
  route?: string;
  /** Finale bzw. Schlussanstieg (deutsch) */
  finale?: string;
  /** Schwierigkeit laut Veranstalter (1–5 Sterne) */
  stars?: number;
  /** Hinweis, wenn die Bergwertungen noch nicht vollständig sind */
  climbsNote?: string;
  /** Zusätzliche Profilpunkte ohne Ort [km, Höhe]: Hoch- und Tiefpunkte aus der offiziellen Grafik */
  shape?: [number, number][];
}

export interface SeasonTour {
  id: string;
  name: string;
  /** Quelle für die Kommentare im SQL und das Höhenprofil */
  source: string;
  /** Quelle, die in der App unter der Streckenbeschreibung steht */
  routeSource?: string;
  info?: TourInfo;
  stages: SeasonStage[];
}

// Ein Eintrag je Durchfahrtsort; mit Länge/Steigung ist es eine Bergwertung (Gipfel bei km).
type P = [km: number, alt: number, name: string, len?: number, grad?: number, max?: number];

function profile(points: P[]): { waypoints: SeasonWaypoint[]; climbs: Climb[] } {
  const waypoints = points.map(([km, alt, name]) => ({ km, alt, name }));
  const climbs: Climb[] = points
    .filter((p) => p[3] !== undefined)
    .map(([km, alt, name, len, grad, max]) => ({
      name, cat: '?', km, len, grad, ...(max ? { max } : {}), alt,
    }));
  return { waypoints, climbs };
}

const tdf = (n: number, date: string, from: string, to: string, km: number, kind: StageKind, elevation: number, route: string, points?: P[]): SeasonStage => ({
  n, date, from, to, km, kind, elevation, route, ...(points ? profile(points) : {}),
});


// ------------------------------------------------------------------ Giro d'Italia 2027

const GIRO_NOTE = 'Weitere Bergwertungen mit Lage und Kategorie folgen mit dem Roadbook (Mai 2027).';

// Ein Eintrag je Ort aus der offiziellen Altimetrie; mit Kategorie ist er eine Bergwertung (Gipfel bei km).
// Länge, Steigung und Maximalsteigung nur, wo RCS sie angibt (Detailprofile der Schlussanstiege, Mortirolo, Gavia).
type GP = [km: number, alt: number, name: string, cat?: string, len?: number, grad?: number, max?: number];

const giro = (n: number, date: string, from: string, to: string, km: number, kind: StageKind, elevation: number, stars: number,
  route: string, o: { finale?: string; points: GP[]; shape?: [number, number][] }): SeasonStage => ({
  n, date, from, to, km, kind, elevation, stars, route, climbsNote: GIRO_NOTE,
  ...(o.finale ? { finale: o.finale } : {}),
  waypoints: o.points.map(([wkm, alt, name]) => ({ km: wkm, alt, name })),
  climbs: o.points
    .filter((p) => p[3] !== undefined)
    .map(([ckm, alt, name, cat, len, grad, max]) => ({ name, cat: cat ?? '?', km: ckm, ...(len !== undefined ? { len, grad, max } : {}), alt })),
  ...(o.shape ? { shape: o.shape } : {}),
});

const GIRO: SeasonStage[] = [
  giro(1, '2027-05-08', 'Triest', 'Triest', 172, 'hilly', 2400, 3,
    'Wellige Auftaktetappe mit Abstecher nach Slowenien (rund 40 km) und kurzen Anstiegen im Finale, die zu Angriffen einladen. 2014 endete der Giro in Triest.',
    { points: [[0, 42, 'Triest'], [31.3, 22, 'Redipuglia'], [76.5, 296, 'Rupinpiccolo'], [94.2, 401, 'Lipica'], [134, 151, 'Hrvatini', '?'], [142.6, 246, 'Prebeneg', '?'], [158.7, 283, 'Cattinara – Sella di Longera', '?'], [172, 2, 'Triest']],
      shape: [[6, 80], [13, 35], [36.5, 170], [40, 90], [45, 190], [50, 270], [55.5, 340], [59, 290], [64.5, 140], [69, 250], [78.5, 350], [81, 290], [85, 350], [89.5, 380], [100.3, 425], [103.2, 475], [104.7, 545], [106.9, 540], [109, 470], [111.2, 440], [114.9, 435], [119.2, 255], [122.1, 120], [123.6, 65], [129.4, 23], [136, 160], [139, 20], [146, 20], [152, 80], [160.5, 180], [163, 225], [167, 100]] }),
  giro(2, '2027-05-09', 'Ljubljana', 'Koper', 166, 'hilly', 2200, 3,
    'Komplett in Slowenien, von der Hauptstadt an die Adria nach Koper (Capodistria): ständig auf und ab – eine Chance für Sprinter, die über Hügel kommen.',
    { points: [[0, 314, 'Ljubljana'], [24.5, 478, 'Logatec'], [46.8, 548, 'Postojna'], [73.6, 442, 'Divača'], [106.4, 317, 'Galantiči', '?'], [130.8, 214, 'Srgaši', '?'], [148.4, 6, 'Portorož'], [159.1, 13, 'Izola'], [162.7, 134, 'Markovec', '?'], [166, 3, 'Koper']],
      shape: [[5, 317], [14.5, 300], [19, 440], [30.5, 500], [37, 495], [41, 590], [51, 537], [56, 537], [60.4, 615], [63, 555], [67, 537], [70.7, 440], [77.6, 530], [80, 520], [83.5, 460], [88, 415], [92.5, 290], [97.6, 70], [99.5, 115], [108.6, 350], [111, 325], [116, 290], [119, 130], [122.5, 20], [127, 25], [134, 115], [136, 60], [141, 18], [152, 80], [154, 25], [155.7, 80], [157.3, 25]] }),
  giro(3, '2027-05-10', 'Cervignano del Friuli', 'Possagno', 163, 'hilly', 1450, 3,
    'Zurück in Italien, überwiegend schnell. Montello und Mostaccin können das Rennen beleben; Ziel in Possagno am Fuß des Monte Grappa.',
    { points: [[0, 3, 'Cervignano del Friuli'], [48.4, 2, 'Concordia Sagittaria'], [107.2, 90, 'Nervesa della Battaglia'], [126.7, 363, 'Santa Maria della Vittoria (Montello)', '?'], [147.9, 372, 'Forcella Mostaccin', '?'], [163, 322, 'Possagno']],
      shape: [[90, 15], [97.5, 70], [102, 100], [109, 155], [114, 230], [115.6, 140], [119, 100], [122.4, 255], [129.6, 290], [132.6, 155], [136, 190], [139.3, 135], [142.7, 125], [150.6, 175], [152.8, 155], [156.2, 210], [159.6, 275]] }),
  giro(4, '2027-05-11', 'Argenta', 'Misano Adriatico', 151, 'flat', 750, 1,
    'Flach durch die Emilia-Romagna an die Adria, ohne nennenswerte Anstiege. Ziel auf der Rennstrecke Marco Simoncelli – erste Chance für die Sprinter.',
    { points: [[0, 2, 'Argenta'], [44.2, 41, 'Faenza'], [60.2, 36, 'Forlì'], [77.9, 217, 'Bertinoro', '?'], [94.8, 38, 'Cesena'], [128.6, 136, 'Cerasolo'], [151, 26, 'Misano Adriatico (Autodromo Marco Simoncelli)']],
      shape: [[67.6, 90], [69.7, 25], [82.9, 290], [85.5, 90], [87.6, 50], [118, 40], [121.8, 125], [123.7, 25], [131, 110], [133.3, 60], [134.7, 100], [136.8, 60], [140, 125], [143.2, 100], [147.4, 25]] }),
  giro(5, '2027-05-12', 'Filottrano', 'Sarnano-Sassotetto', 139, 'mountain', 3300, 3,
    'Erste Bergetappe, Start in Filottrano, dem Heimatort von Michele Scarponi. Über die steilen „Muri“ der Marken in die Monti Sibillini – hier entstehen die ersten Abstände in der Gesamtwertung.',
    { finale: 'Bergankunft in Sassotetto: mehrere Kilometer gleichmäßig bergauf ins Ziel.',
      points: [[0, 90, 'Filottrano'], [2.8, 222, 'Osteria Nuova'], [8.3, 194, 'Appignano'], [11.5, 196, 'Chiesanuova'], [15.8, 292, 'Treia'], [19.8, 146, 'Passo di Treia'], [25.3, 238, 'Bivio di Cantagallo'], [31.5, 206, 'Tolentino'], [40, 213, 'Taccoli'], [42.9, 233, 'San Severino Marche'], [54.7, 310, 'Castelraimondo'], [64.1, 625, 'Camerino', '?'], [73.3, 350, 'Sfercia'], [77.3, 337, 'Campolarzo'], [82.9, 293, 'Caccamo'], [84.9, 304, 'Caldarola'], [90.2, 288, 'Bivio di Camporotondo di Fiastrone'], [97.3, 634, 'San Ginesio', '?'], [104.2, 342, 'Passo San Ginesio'], [107.1, 484, 'Sant\'Angelo in Pontano'], [116.1, 621, 'Gualdo', '?'], [124.7, 517, 'Sarnano'], [129.5, 697, 'Stinco'], [136.9, 1290, 'Sarnano Neve'], [139, 1465, 'Sarnano-Sassotetto', '?', 13.1, 7.4, 14]],
      shape: [[35.8, 280], [58.5, 335], [119.2, 600], [126.2, 500]] }),
  giro(6, '2027-05-13', 'Alba Adriatica', 'Lanciano', 148, 'hilly', 1700, 3,
    'Durch das hügelige Hinterland der Abruzzen über Ripa Teatina und Chieti; ständiger Wechsel aus Anstiegen und Abfahrten. Das Finale hinauf nach Lanciano liegt explosiven Fahrern.',
    { points: [[0, 2, 'Alba Adriatica'], [48.3, 2, 'Pescara'], [68.5, 302, 'Chieti', '?'], [76.1, 196, 'Ripa Teatina', '?'], [108.4, 439, 'Orsogna'], [134.7, 12, 'Marina di San Vito'], [148, 276, 'Lanciano']],
      shape: [[55, 12], [59, 145], [60, 120], [62, 185], [64.5, 255], [66.5, 170], [70.2, 210], [72.9, 110], [78.4, 170], [80.9, 70], [82.7, 110], [85.6, 65], [88.6, 190], [92.7, 255], [96.8, 305], [100.9, 370], [104.6, 410], [113.2, 350], [119.3, 230], [124.5, 130], [127.5, 70], [129.6, 105], [131.6, 40], [137.8, 90], [140.8, 200], [143.9, 250], [146.4, 255]] }),
  giro(7, '2027-05-14', 'Sulmona', 'Campo di Giove', 19.6, 'itt', 700, 4,
    'Einzelzeitfahren mit Bergankunft (Cronoscalata): flacher Beginn, die zweite Hälfte steigt mit rund 5 % nach Campo di Giove. Die Einteilung der Kräfte entscheidet.',
    { finale: 'Zweite Hälfte bergauf mit rund 5 % bis Campo di Giove.',
      points: [[0, 405, 'Sulmona'], [7.1, 528, 'Bivio Cansano/Campo di Giove'], [13.6, 843, 'Cansano'], [19.6, 1068, 'Campo di Giove', '?', 12.5, 4.4, 9]],
      shape: [[0.4, 412], [0.7, 402], [1.9, 423], [4, 470], [5.8, 538], [6.5, 522], [18.2, 1067], [18.8, 1085]] }),
  giro(8, '2027-05-15', 'Trasacco', 'Neapel', 219, 'flat', 1300, 2,
    'Eine der längsten Etappen: aus den Abruzzen über den Apennin nach Kampanien. Neapel ist zum sechsten Mal in Folge Zielort – meist ein Tag für die Sprinter.',
    { points: [[0, 665, 'Trasacco'], [14.7, 732, 'Capistrello'], [22.7, 519, 'Civitella Roveto'], [29, 443, 'Civita d\'Antino Scalo'], [42.2, 344, 'Balsorano Nuovo'], [54.4, 315, 'Sora'], [80, 340, 'Belmonte Castello'], [91.5, 36, 'Cassino'], [134.6, 7, 'Cellole'], [144.7, 6, 'Mondragone'], [155.5, 2, 'Castel Volturno'], [170.9, 9, 'Lago Patria'], [177.8, 9, 'Licola'], [186.4, 3, 'Torregaveta'], [190.7, 128, 'Monte di Procida', '4'], [196.7, 2, 'Bacoli'], [205.8, 46, 'Pozzuoli'], [219, 142, 'Neapel']],
      shape: [[9.1, 679], [47.7, 308], [65.4, 352], [73.6, 348], [76.6, 510], [104, 40], [109.4, 175], [114.6, 37], [126.7, 11], [138.5, 10], [161.8, 3], [193.5, 40], [199.9, 77], [202.5, 30], [207.5, 120], [210, 50], [212.7, 29]] }),
  giro(9, '2027-05-16', 'Itri', 'Subiaco-Monte Livata', 180, 'mountain', 3150, 4,
    'Bergetappe durch Latium mit Bergankunft am Monte Livata im Apennin über Subiaco – schon 2026 beim Giro Next Gen im Programm. Der Schlussanstieg ist ein echter Test für die Klassementfahrer. Danach der erste Ruhetag.',
    { finale: 'Schlussanstieg von Subiaco zum Monte Livata.',
      points: [[0, 35, 'Itri'], [4.9, 8, 'Fondi'], [22.3, 9, 'Terracina'], [70.4, 60, 'Cisterna di Latina'], [85.3, 349, 'Velletri'], [91.7, 359, 'Lariano'], [100.6, 286, 'Artena'], [104.9, 264, 'Valmontone'], [114.7, 296, 'Genazzano'], [123.6, 515, 'Olevano Romano'], [128, 760, 'Bellegra', '?'], [136.2, 688, 'San Vito Romano'], [145.6, 395, 'Cerreto Laziale'], [151.5, 665, 'Colle Ferro', '?'], [160.4, 343, 'Madonna della Pace'], [166.3, 408, 'Subiaco'], [169.5, 685, 'Camarde'], [180, 1368, 'Monte Livata', '?', 13.9, 6.9, 17]],
      shape: [[29.7, 4], [46, 12], [51.6, 5], [59.7, 12], [78, 180], [88, 380], [96.4, 326], [110, 285], [117.5, 250], [131.4, 680], [135, 725], [153.8, 655]] }),
  giro(10, '2027-05-18', 'Palombara Sabina', 'Norcia', 218, 'hilly', 3600, 3,
    'Lange Apennin-Etappe mit vielen Wechseln der Steigung. Im Finale über Forca di Presta (1.536 m) auf die Hochebene von Castelluccio, dann über Forca Ventosola (1.521 m) und 20 km bergab nach Norcia.',
    { points: [[0, 282, 'Palombara Sabina'], [33.1, 88, 'Guidonia'], [96.9, 387, 'Rieti'], [184.7, 1536, 'Forca di Presta', '?'], [198.1, 1521, 'Forca Ventosola', '?'], [218, 611, 'Norcia']],
      shape: [[4, 320], [10.6, 620], [14.5, 455], [17.5, 300], [22, 280], [25, 100], [29.5, 100], [38.6, 205], [43, 115], [49, 255], [52.8, 280], [56.7, 175], [58.8, 150], [62.7, 255], [65.7, 235], [68.7, 330], [71.8, 375], [76.3, 305], [79.3, 415], [83.8, 595], [88.3, 440], [92.9, 415], [115.5, 460], [121.5, 535], [129, 765], [136.6, 800], [141, 860], [145.6, 1010], [148.6, 990], [153.2, 850], [157.7, 775], [166.7, 690], [171.2, 630], [191.4, 1300], [194.8, 1300], [205.9, 1140], [211.9, 840], [216.5, 660]] }),
  giro(11, '2027-05-19', 'Gualdo Tadino', 'Scarperia (Mugello)', 220, 'hilly', 2150, 2,
    'Längste Etappe des Giro: über den umbrischen und toskanischen Apennin mit vielen Anstiegen und Abfahrten im Mittelteil, Ziel auf der Rennstrecke von Mugello.',
    { points: [[0, 416, 'Gualdo Tadino'], [20.2, 490, 'Gubbio'], [68.7, 284, 'Città di Castello'], [110.5, 247, 'Arezzo'], [140.6, 144, 'Montevarchi'], [191.1, 551, 'Vetta Le Croci', '?'], [212.6, 288, 'Scarperia'], [220, 255, 'Autodromo del Mugello']],
      shape: [[5, 445], [13, 445], [26.6, 435], [32.7, 375], [35.8, 390], [38.9, 320], [42.5, 390], [46.5, 275], [51, 250], [60.3, 275], [78.6, 295], [87.8, 295], [95.5, 400], [101, 480], [105.2, 285], [118.4, 275], [124.5, 250], [130.7, 260], [133.7, 170], [152, 150], [161.3, 150], [162.8, 195], [165.9, 140], [172, 150], [179.6, 105], [185.7, 170], [193.4, 465], [198, 320], [201, 240], [204, 215], [208.7, 230], [216.3, 260]] }),
  giro(12, '2027-05-20', 'Montecatini Terme', 'Zeri (Passo dei Due Santi)', 173, 'mountain', 3400, 3,
    'Bartali-Etappe: neue Bergankunft am Passo dei Due Santi im Skigebiet Zum Zeri. Die meisten Höhenmeter kommen in der zweiten Hälfte – ein Tag für reine Kletterer.',
    { finale: 'Bergankunft am Passo dei Due Santi (Zum Zeri).',
      points: [[0, 28, 'Montecatini Terme'], [5.6, 63, 'Pescia'], [17.3, 18, 'Lunata'], [23.5, 37, 'Marlia'], [33.1, 70, 'Pastino'], [37.5, 90, 'Borgo a Mozzano'], [41.4, 117, 'Piano della Rocca'], [49.3, 157, 'Fornaci di Barga'], [53.6, 385, 'Barga'], [60, 208, 'Campia'], [68.7, 271, 'Castelnuovo di Garfagnana'], [78.9, 480, 'Camporgiano'], [84, 522, 'Piazza al Serchio'], [88.2, 616, 'Gragnana'], [94.3, 839, 'Foce Carpinelli', '?'], [104.5, 332, 'Casola in Lunigiana'], [111.2, 168, 'Gragnola'], [116, 131, 'Soliera'], [124.9, 67, 'Aulla'], [136.4, 130, 'Villafranca in Lunigiana'], [140.5, 149, 'Filattiera'], [148.2, 241, 'Pontremoli'], [165.4, 745, 'Zeri'], [173, 1392, 'Passo dei Due Santi', '?', 8.7, 8.7, 13]],
      shape: [[154, 470], [158.7, 600], [161.5, 665], [163.2, 650], [164.3, 665]] }),
  giro(13, '2027-05-21', 'Borgo Val di Taro', 'Reggio Emilia', 176, 'flat', 750, 1,
    'Aus dem Apennin bei Parma hinunter in die Po-Ebene: anfangs leichte Anstiege, dann schnell und gerade – vermutlich ein Massensprint in Reggio Emilia.',
    { points: [[0, 385, 'Borgo Val di Taro'], [48.6, 115, 'Collecchio'], [78.1, 389, 'Borsea', '?'], [92.5, 99, 'Montecchio Emilia'], [133, 23, 'Guastalla'], [156, 32, 'Correggio'], [176, 55, 'Reggio Emilia']],
      shape: [[5.6, 355], [12.9, 290], [20.2, 240], [24.3, 275], [26.3, 210], [32.4, 170], [39.7, 120], [47, 100], [55.5, 160], [59.2, 180], [64, 160], [71.3, 160], [73.3, 190], [81.1, 380], [82.3, 315], [84.7, 140], [88.4, 100], [98, 42]] }),
  giro(14, '2027-05-22', 'Cantù', 'Piani di Bobbio/Valtorta', 187, 'mountain', 4900, 4,
    'Bergetappe in den Lombardischen Voralpen mit 4.900 Höhenmetern: Madonna del Ghisallo, Culmine di San Pietro, Miragolo San Salvatore und Alino, zum Schluss hinauf zu den Liften der Piani di Bobbio – eine der großen Prüfungen der zweiten Woche.',
    { finale: 'Schlussanstieg von Valtorta zu den Piani di Bobbio: 10,1 km mit 9 %, Rampen bis 18 %.',
      points: [[0, 371, 'Cantù Arena'], [3.1, 353, 'Alzate Brianza'], [7.7, 342, 'Erba'], [15.9, 392, 'Canzo'], [19.3, 495, 'Maglio'], [25.7, 754, 'Madonna del Ghisallo', '?'], [34.4, 275, 'Regatola (Bellagio)'], [42.6, 206, 'Onno'], [53.7, 201, 'Lecco'], [63, 672, 'Ballabio'], [66.1, 723, 'Colle Balisio'], [69.9, 748, 'Barzio'], [80.4, 1254, 'Culmine di San Pietro', '?'], [91, 765, 'Olda'], [97.1, 798, 'Peghera'], [102.3, 772, 'Gerosa'], [111, 418, 'Brembilla'], [115.8, 291, 'Ponti'], [119.3, 308, 'Zogno'], [129, 945, 'Miragolo San Salvatore', '?'], [134.2, 585, 'Bivio di Selvino'], [138.4, 448, 'Follo'], [142.6, 326, 'Ambria'], [146.5, 357, 'San Pellegrino Terme'], [150, 687, 'Alino', '?'], [154.2, 386, 'San Giovanni Bianco'], [157.2, 450, 'Camerata Cornello'], [165, 519, 'Piazza Brembana'], [168.2, 540, 'Olmo al Brembo'], [176.9, 776, 'Forno Nuovo'], [179.1, 933, 'Valtorta'], [187, 1682, 'Piani di Bobbio', '?', 10.1, 9, 18]],
      shape: [[11.2, 369], [29.4, 690], [93.4, 690], [100.7, 880]] }),
  giro(15, '2027-05-23', 'Monza', 'Mailand', 37.3, 'itt', 150, 3,
    'Flaches, schnelles Einzelzeitfahren vom Autodromo Nazionale in Monza nach Mailand – für die Spezialisten und möglicherweise entscheidend für die Gesamtwertung. Danach der zweite Ruhetag.',
    { points: [[0, 187, 'Monza (Autodromo Nazionale)'], [12.3, 169, 'Concorezzo'], [22.8, 135, 'Cernusco sul Naviglio'], [33.6, 131, 'Piazzale Loreto'], [37.3, 120, 'Mailand']],
      shape: [[3, 190], [28, 127]] }),
  giro(16, '2027-05-25', 'Sondrio', 'Aprica', 192, 'mountain', 5700, 5,
    'Königsetappe mit 5.700 Höhenmetern und zum ersten Mal der Folge Mortirolo – Gavia – Mortirolo. Der Passo Gavia (2.618 m) ist die Cima Coppi, der höchste Punkt des Giro, und nach 13 Jahren zurück. Ziel in Aprica, dem Ort großer Giro-Geschichten.',
    { finale: 'Der Mortirolo von Mazzo di Valtellina: 12,8 km mit 10,1 %, Rampen bis 18 %. Ziel in Aprica.',
      points: [[0, 294, 'Sondrio'], [14, 375, 'Tresenda'], [23.5, 433, 'Tirano'], [28.7, 522, 'Lovero'], [32.8, 552, 'Mazzo di Valtellina'], [45.2, 1854, 'Passo del Mortirolo', '?', 12.8, 10.1, 18], [55.9, 1058, 'Monno'], [62.8, 1055, 'Vezza d\'Oglio'], [68.8, 1144, 'Temù'], [72.2, 1240, 'Ponte di Legno'], [78.4, 1514, 'Bivio di Pezzo'], [91.5, 2618, 'Passo di Gavia', 'CC', 16.5, 8, 16], [104.7, 1734, 'Santa Caterina Valfurva'], [112.5, 1347, 'Sant\'Antonio'], [117.1, 1202, 'Bormio'], [122.5, 1126, 'Cepina'], [131.5, 953, 'Le Prese'], [135.7, 857, 'Sondalo'], [141.2, 653, 'Grosio'], [146.3, 552, 'Mazzo di Valtellina'], [158.7, 1854, 'Passo del Mortirolo', '?', 12.8, 10.1, 18], [169.4, 1058, 'Monno'], [176.4, 688, 'Edolo'], [181.9, 890, 'Santicolo'], [184.5, 933, 'Corteno Golgi'], [192, 1173, 'Aprica', '?']],
      shape: [[33.75, 565], [57.8, 900], [74.9, 1298], [147.25, 565]] }),
  giro(17, '2027-05-26', 'Chiari', 'Vo’', 194, 'hilly', 1100, 2,
    'Erst flach, dann ein schweres Finale in den Euganeischen Hügeln: mehrere kurze, steile „Muri“ kurz vor dem Ziel in Vo’.',
    { points: [[0, 119, 'Chiari'], [65.4, 121, 'Solferino'], [106.4, 29, 'Isola della Scala'], [141, 22, 'Cologna Veneta'], [173.4, 268, 'Passo Roverello', '?'], [185, 293, 'Castelnuovo', '?'], [194, 21, 'Vo’']],
      shape: [[7, 100], [31.6, 90], [53, 120], [69.3, 143], [77.4, 50], [80.1, 95], [82.8, 50], [166.5, 40], [169.2, 75], [177.3, 110], [180, 75], [188.1, 155], [190.8, 110]] }),
  giro(18, '2027-05-27', 'Rovereto', 'Madonna di Campiglio', 154, 'mountain', 4450, 4,
    'Bergetappe ganz im Trentino mit immer härteren Anstiegen: zwischen Ponte Arche und Spiazzo eine Schleife von rund 50 km mit zweimal Passo Durone und dem schweren Passo Daone. Der Schlussanstieg nach Madonna di Campiglio lädt zu Angriffen ein.',
    { finale: 'Schlussanstieg nach Madonna di Campiglio.',
      points: [[0, 214, 'Rovereto'], [3.9, 197, 'Mori'], [12.9, 212, 'Nago'], [14.9, 69, 'Torbole'], [18.3, 77, 'Riva del Garda'], [25.8, 427, 'Tenno'], [29.8, 601, 'Lago di Tenno'], [34.6, 763, 'Passo Ballino', '?'], [41.4, 486, 'Vigo Lomaso'], [45.4, 530, 'Poia'], [48.1, 400, 'Ponte Arche'], [53.9, 676, 'Cavrasto'], [58.7, 1020, 'Passo Durone', '?'], [66.9, 565, 'Tione di Trento'], [73.1, 625, 'Vigo Rendena'], [76.2, 652, 'Spiazzo'], [83.3, 1292, 'Passo Daone', '?'], [91.5, 525, 'Preore'], [101.3, 664, 'Stenico'], [105.2, 400, 'Ponte Arche'], [111, 676, 'Cavrasto'], [115.8, 1020, 'Passo Durone', '?'], [124, 565, 'Tione di Trento'], [130.2, 625, 'Vigo Rendena'], [133.3, 652, 'Spiazzo'], [137, 716, 'Caderzone Terme'], [140.9, 775, 'Pinzolo'], [142, 805, 'Carisolo'], [146.9, 1127, 'Sant\'Antonio di Mavignola'], [154, 1514, 'Madonna di Campiglio', '?', 12.5, 5.7, 9]],
      shape: [[37.9, 735], [43.2, 600], [95, 570]] }),
  giro(19, '2027-05-28', 'Rovereto', 'Sacile', 199, 'hilly', 3000, 2,
    'Gleich zu Beginn die Anstiege von Vigolo Vattaro und Bieno, dann lange bergab und flach. Im Finale die kurzen, steilen Rampen von Montaner und Castello di Caneva vor dem Ziel in Sacile – ein Tag für Angreifer.',
    { points: [[0, 175, 'Rovereto'], [19.6, 718, 'Vigolo Vattaro', '?'], [45.4, 391, 'Borgo Valsugana'], [57.9, 887, 'Bieno', '?'], [95.1, 274, 'Feltre'], [138.2, 259, 'Miane'], [164.6, 88, 'San Martino – Colle Umberto'], [173.1, 310, 'Montaner', '?'], [188.1, 201, 'Sarone'], [199, 22, 'Sacile']],
      shape: [[7.5, 255], [9.7, 235], [11.6, 400], [15.2, 600], [21.3, 650], [24.1, 470], [26.8, 460], [32.4, 500], [35.2, 460], [40.7, 500], [43.5, 430], [47.6, 420], [50.4, 600], [60.1, 885], [63.4, 845], [69.2, 910], [73.9, 600], [76.7, 500], [79.4, 520], [82.2, 400], [86.4, 370], [107.1, 300], [116.8, 260], [125.1, 270], [129.3, 340], [133.7, 440], [136.2, 370], [145.9, 300], [154.2, 290], [158.3, 220], [169.4, 220], [176.3, 180], [181.8, 125], [191.5, 115], [195.7, 85]] }),
  giro(20, '2027-05-29', 'Pordenone', 'Monte Zoncolan', 180, 'mountain', 3600, 5,
    'Letzte große Bergetappe über Passo Duron (1.069 m) und Sella Valcalda (958 m) zum Monte Zoncolan – seit Froomes Sieg 2018 nicht mehr von dieser Seite gefahren und wohl die Entscheidung über das Rosa Trikot.',
    { finale: 'Monte Zoncolan von Ovaro: 10,1 km mit 11,9 %, Rampen bis 22 %, die steilsten Stücke in der Mitte.',
      points: [[0, 25, 'Pordenone'], [7.6, 14, 'Azzano Decimo'], [15.1, 12, 'Cinto Caomaggiore'], [19.7, 13, 'Sesto al Reghena'], [27, 15, 'Cordovado'], [31.2, 14, 'Morsano al Tagliamento'], [39, 17, 'Varmo'], [49.2, 42, 'Codroipo'], [53.8, 65, 'Gradisca'], [64.6, 112, 'Dignano'], [69.8, 130, 'Spilimbergo'], [76.9, 181, 'Valeriano'], [80.4, 199, 'Pinzano al Tagliamento'], [87.1, 263, 'Forgaria nel Friuli'], [95.1, 178, 'Peonis'], [103.7, 203, 'Alesso'], [108.2, 201, 'Somplago'], [118.1, 319, 'Tolmezzo'], [125, 397, 'Cedarchis'], [131.6, 561, 'Bivio di Chiaulis'], [137.1, 648, 'Paularo'], [141.4, 1069, 'Passo Duron', '?'], [144.8, 896, 'Ligosullo'], [152.5, 568, 'Paluzza'], [154.4, 607, 'Cercivento'], [159.9, 958, 'Sella Valcalda', '?'], [166.3, 564, 'Comeglians'], [170, 530, 'Ovaro'], [180, 1730, 'Monte Zoncolan', '?', 10.1, 11.9, 22]],
      shape: [[88.3, 275], [171.65, 681], [172.15, 683], [178.07, 1567], [179.13, 1645]] }),
  giro(21, '2027-05-30', 'Rom', 'Rom', 131, 'flat', 500, 1,
    'Flache Schlussetappe: erst über Ostia ans Meer, dann auf einen 9,5 km langen Stadtkurs durch Rom – nach der ersten Zieldurchfahrt noch acht Runden, Ziel am Circus Maximus. Traditionell ein Massensprint.',
    { points: [[0, 32, 'Rom'], [20.1, 4, 'Ostia'], [55.1, 26, 'Rom (1. Zieldurchfahrt)'], [131, 26, 'Rom']],
      shape: [[3, 45], [6, 32], [9, 48], [12, 30], [30, 15], [32, 45], [34, 25], [36.5, 40]] }),
];

const TOUR: SeasonStage[] = [
  tdf(1, '2027-07-02', 'Edinburgh', 'Carlisle', 185, 'flat', 2000,
    'Von Edinburgh durch die Scottish Borders über Innerleithen, Galashiels und Hawick nach England. Einzige Bergwertung ist die Côte de Melrose (2,2 km, 6,7 %) bei km 65, danach wellig und zum Schluss flach nach Carlisle.',
    [[0, 70, 'Edinburgh'], [18, 407, 'Broad Law (Heriot)'], [36, 155, 'Innerleithen'], [53, 157, 'Galashiels'],
      [65, 247, 'Côte de Melrose', 2.2, 6.7], [91.5, 142, 'Hawick'], [125.5, 106, 'Newcastleton'], [151.5, 12, 'Longtown'],
      [169, 65, 'Brampton'], [185, 21, 'Carlisle']]),
  tdf(2, '2027-07-03', 'Keswick', 'Liverpool', 223, 'hilly', 3000,
    'Aus dem Lake District nach Lancashire. In der zweiten Hälfte fünf kurze Bergwertungen – Jubilee Tower, Trough of Bowland, Waddington Fell, Belmont und Parbold bei km 183 –, dann flach nach Liverpool.',
    [[0, 166, 'Keswick'], [28.5, 110, 'Windermere'], [52.5, 46, 'Milnthorpe'], [65.5, 24, 'Carnforth'], [76, 10, 'Lancaster'],
      [88, 285, 'Côte de Jubilee Tower', 3.8, 6.1], [98.5, 293, 'Côte de Trough of Bowland', 1.9, 5.2],
      [112, 347, 'Côte de Waddington Fell', 3.4, 6.4], [132.5, 150, 'Blackburn'], [152.5, 326, 'Côte de Belmont', 2, 4],
      [161, 108, 'Chorley'], [183, 122, 'Côte de Parbold', 1.8, 5.6], [206, 83, 'Prescot'], [223, 24, 'Liverpool']]),
  tdf(3, '2027-07-04', 'Welshpool', 'Cardiff', 223, 'hilly', 3000,
    'Komplett durch Wales mit acht Bergwertungen, die meisten im letzten Drittel durch die Rhondda-Täler: Rhigos, Penrhys (1,3 km, 10,1 %), Maerdy, Hengoed (0,7 km, 11 %) und 12,5 km vor dem Ziel die Côte de Caerphilly (2 km, 8,2 %, bis 11,8 %).',
    [[0, 72, 'Welshpool'], [15.5, 104, 'Newtown'], [59.5, 201, 'Llandrindod Wells'], [72, 123, 'Builth Wells'],
      [85.5, 450, "Côte d'Epynt", 3.7, 7.9], [107, 190, 'Brecon'], [121.5, 441, 'Côte de Bannau Brycheiniog', 6.6, 3.5],
      [138.5, 199, 'Hirwaun'], [145.5, 486, 'Côte de Rhigos', 4.6, 5.8], [154.5, 170, 'Treorchy'],
      [160.5, 284, 'Côte de Penrhys', 1.3, 10.1], [163, 224, 'Ferndale'], [169, 408, 'Côte de Maerdy', 1.5, 8.7],
      [174, 204, 'Aberdare'], [188.5, 138, 'Nelson'], [197.5, 194, 'Côte de Hengoed', 0.7, 11], [206, 84, 'Caerphilly'],
      [210.5, 249, 'Côte de Caerphilly', 2, 8.2, 11.8], [223, 14, 'Cardiff']]),
  tdf(4, '2027-07-06', 'Cherbourg-en-Cotentin', 'Cherbourg-en-Cotentin', 171, 'hilly', 2200,
    'Erste Etappe in Frankreich, ein Rundkurs über die Halbinsel Cotentin: erst durch La Hague im Westen, dann an der Ostküste über Saint-Vaast-la-Hougue und Barfleur zurück. Keine Bergwertung, aber ständig wellig.',
    [[0, 6, 'Cherbourg-en-Cotentin'], [22, 65, 'Saint-Germain-des-Vaux'], [34.5, 163, 'Beaumont-Hague'], [47, 101, 'Vasteville'],
      [66.5, 108, 'Les Pieux'], [82, 43, 'Bricquebec-en-Cotentin'], [94, 33, 'Valognes'], [113, 3, 'Saint-Vaast-la-Hougue'],
      [124, 4, 'Barfleur'], [135, 15, 'Quettehou'], [146.5, 108, 'Saint-Pierre-Église'], [171, 83, 'Cherbourg-en-Cotentin']]),
  tdf(5, '2027-07-07', 'Pontorson', 'Plumelec', 178, 'hilly', 1900,
    'Start an der Bucht des Mont-Saint-Michel, quer durch die Bretagne. Im Finale zweimal die Côte de Cadoudal (1,7 km, 6,2 %): bei km 164 und als Zielanstieg in Plumelec.',
    [[0, 9, 'Pontorson'], [2.5, 6, 'Baie du Mont-Saint-Michel'], [15, 49, 'Pleine-Fougères'], [34, 81, 'Combourg'],
      [57, 138, 'Bécherel'], [87.5, 108, 'Saint-Méen-le-Grand'], [122.5, 63, 'Ploërmel'], [142.5, 66, 'Sérent'],
      [164, 153, 'Côte de Cadoudal', 1.7, 6.2, 7.2], [178, 153, 'Plumelec – Côte de Cadoudal', 1.7, 6.2, 7.2]]),
  tdf(6, '2027-07-08', 'Vannes', 'Angers', 193, 'hilly', 1500,
    'Von der Bretagne an die Loire, ohne Bergwertung und mit nur 1.500 Höhenmetern – eine Chance für die Sprinter.',
    [[0, 11, 'Vannes'], [11, 131, 'Sulniac'], [30.5, 62, 'Rochefort-en-Terre'], [54, 16, 'Redon'], [74, 7, 'Guémené-Penfao'],
      [93.5, 67, 'Nozay'], [143.5, 38, 'Candé'], [184, 29, 'Bouchemaine'], [193, 41, 'Angers']]),
  tdf(7, '2027-07-09', 'Blois', 'Chambord', 38, 'itt', 200,
    'Flaches Einzelzeitfahren durch das Loiretal über Cellettes, Cour-Cheverny und Mont-près-Chambord zum Schloss Chambord.',
    [[0, 106, 'Blois'], [8, 100, 'Cellettes'], [18.5, 90, 'Cour-Cheverny'], [26, 93, 'Mont-près-Chambord'], [38, 85, 'Chambord']]),
  tdf(8, '2027-07-10', 'Bourges', 'Le Creusot', 224.5, 'hilly', 3100,
    'Längste Etappe der Tour. Flach bis Nevers, dann durch den Morvan (Col de la Gravelle, 774 m). Im Finale die Côte de la Croix de la Libération (4,6 km, 5,3 %) und 18 km vor dem Ziel der Signal d’Uchon (5,7 km, 5,7 %, Rampe mit 18 %).',
    [[0, 150, 'Bourges'], [19, 171, 'Avord'], [43, 179, "La Guerche-sur-l'Aubois"], [62.5, 172, 'Nevers'],
      [83.5, 236, "Saint-Benin-d'Azy"], [105, 250, 'Châtillon-en-Bazois'], [129, 495, 'Château-Chinon'],
      [143.5, 774, 'Col de la Gravelle'], [153.5, 675, 'Glux-en-Glenne'], [162.5, 439, 'Saint-Léger-sous-Beuvray'],
      [180.5, 282, 'Autun'], [189, 577, 'Côte de la Croix de la Libération', 4.6, 5.3], [198, 304, 'Mesvres'],
      [206.5, 635, "Signal d'Uchon", 5.7, 5.7, 18], [224.5, 371, 'Le Creusot']]),
  tdf(9, '2027-07-11', 'Villars-les-Dombes', 'Grand Colombier', 162, 'mountain', 3750,
    'Erste Bergankunft. Nach Col du Berthiand, Côte des Neyrolles und Col de Richemond geht es von Culoz hinauf zum Grand Colombier: 17,4 km mit 7,1 %, Abschnitte mit 12 %.',
    [[0, 279, 'Villars-les-Dombes (Parc des Oiseaux)'], [10.5, 299, 'Chalamont'], [26.5, 238, "Pont-d'Ain"], [37, 265, 'Poncin'],
      [47, 361, 'Hautecourt-Romanèche'], [57.5, 780, 'Col du Berthiand', 6.3, 7.5], [69.5, 479, 'Nantua'],
      [77, 825, 'Côte des Neyrolles', 3.6, 7.7], [84, 1144, 'Col de Bérentin'], [89.5, 1181, 'Col de Cuvéry'],
      [97.5, 753, 'Ochiaz'], [106.5, 542, 'Injoux'], [115, 1036, 'Col de Richemond', 7.7, 6], [136, 285, 'Artemare'],
      [144, 263, 'Culoz'], [162, 1501, 'Grand Colombier', 17.4, 7.1, 12]]),
  tdf(10, '2027-07-13', 'Annecy', 'Sallanches', 171, 'mountain', 3750,
    'Sechs Bergwertungen in Hochsavoyen: Col du Plan du Salève und Montée de Brison, dann ab Sallanches eine Schleife mit Côte de Domancy, Montée du Bettex und Côte du Plateau d’Assy. Die zweite Auffahrt zur Côte de Domancy (2,5 km, 9,4 %) endet 9 km vor dem Ziel.',
    [[0, 519, 'Annecy'], [4.5, 782, 'Ferrières'], [16, 785, 'Cruseilles'], [26, 1300, 'Col du Plan du Salève', 9.6, 5.4],
      [39.5, 677, 'La Muraz'], [55, 582, 'La Roche-sur-Foron'], [64, 452, 'Bonneville'], [74, 991, 'Montée de Brison', 5, 10.2],
      [87, 486, 'Cluses'], [107, 546, 'Sallanches (1. Zieldurchfahrt)'], [111.5, 810, 'Côte de Domancy', 2.5, 9.4, 11],
      [116.5, 1040, 'La Demi-Lune'], [126.5, 1353, 'Montée du Bettex', 5.5, 8], [132.5, 916, 'Saint-Gervais-les-Bains'],
      [140.5, 590, 'Chedde'], [147.5, 990, "Côte du Plateau d'Assy", 5.1, 7.5], [154, 737, 'Passy'],
      [162, 810, 'Côte de Domancy', 2.5, 9.4, 11], [171, 546, 'Sallanches']]),
  tdf(11, '2027-07-14', 'Cluses', 'Les Saisies', 150, 'mountain', 4750,
    'Kurze, schwere Bergetappe am Nationalfeiertag mit fünf Anstiegen: Col de la Colombière (15,9 km, 7 %), Col de la Croix Fry, Col de la Forclaz de Queige, Col du Pré (12,6 km, 7,8 %) und zum Schluss die Montée de Bisanne (12,4 km, 8,3 %) – das Ziel in Les Saisies liegt 4 km nach dem Gipfel.',
    [[0, 506, 'Cluses'], [16, 1618, 'Col de la Colombière', 15.9, 7], [26, 1003, 'Le Grand-Bornand'], [33, 1040, 'La Clusaz'],
      [40, 1477, 'Col de la Croix Fry', 7.2, 5.5], [52, 656, 'Thônes'], [67, 532, 'Saint-Ferréol'], [76, 422, 'Ugine'],
      [85, 853, 'Col de la Forclaz de Queige', 5.1, 8.2], [99.5, 726, 'Beaufort'], [113, 1748, 'Col du Pré', 12.6, 7.8, 11.3],
      [117.5, 1605, 'Col du Méraillet'], [130, 761, 'Beaufort'], [134, 711, 'Villard-sur-Doron'],
      [146, 1723, 'Montée de Bisanne', 12.4, 8.3, 10], [150, 1650, 'Les Saisies']]),
  tdf(12, '2027-07-15', 'Chambéry', 'Valence', 162, 'flat', 1600,
    'Aus den Alpen über Voiron und Roybon hinunter ins Rhonetal nach Valence, ohne Bergwertung – eine Etappe für die Sprinter.',
    [[0, 436, 'Chambéry'], [19.5, 400, 'Saint-Laurent-du-Pont'], [35.5, 347, 'Voiron'], [56, 236, 'Tullins-Fures'], [70.5, 267, 'Vinay'],
      [90, 541, 'Roybon'], [107.5, 312, 'Hauterives'], [133, 169, 'Romans-sur-Isère'], [162, 150, 'Valence']]),
  tdf(13, '2027-07-16', 'Aubenas', 'Montpellier', 164, 'flat', 1500,
    'Aus der Ardèche über Alès und Anduze ans Mittelmeer nach Montpellier, ohne Bergwertung.',
    [[0, 179, 'Aubenas'], [11, 273, 'Largentière'], [27, 248, 'Lablachère'], [56, 141, 'Saint-Ambroix'], [76, 136, 'Alès'],
      [91.5, 143, 'Anduze'], [112, 96, 'Quissac'], [133, 113, 'Saint-Mathieu-de-Tréviers'], [157, 54, 'Castelnau-le-Lez'],
      [164, 19, 'Montpellier']]),
  tdf(14, '2027-07-17', 'Montpellier', 'Mende', 199, 'mountain', 4300,
    'Durch den Cirque de Navacelles in die Cevennen: Col du Vent, Col de la Lusette (11,6 km, 7,3 %) und Mont Aigoual (1.552 m). Im Finale die Côte de l’Estrade und die Montée Jalabert (Côte de la Croix Neuve, 3 km, 10,1 %), deren Gipfel 1,5 km vor dem Ziel liegt.',
    [[0, 87, 'Montpellier'], [20, 106, 'Aniane'], [40.5, 703, 'Col du Vent', 8.4, 5.8], [55, 575, 'Saint-Maurice-Navacelles'],
      [64.5, 340, 'Cirque de Navacelles'], [87, 230, 'Le Vigan'], [108.5, 1351, 'Col de la Lusette', 11.6, 7.3],
      [122, 1552, 'Mont Aigoual'], [157, 554, 'Florac-Trois-Rivières'], [175, 1002, "Côte de l'Estrade", 5.7, 8.3],
      [197.5, 1055, 'Côte de la Croix Neuve (Montée Jalabert)', 3, 10.1, 10.9], [199, 1030, 'Mende']]),
  tdf(15, '2027-07-18', 'Rodez', 'Albi', 168, 'hilly', 2500,
    'Ständig auf und ab durch Aveyron und Tarn, ohne Bergwertung, zum Schluss hinunter nach Albi.',
    [[0, 634, 'Rodez'], [39, 510, 'Naucelle'], [66.5, 715, 'Rieupeyroux'], [88.5, 364, 'Villefranche-de-Rouergue'],
      [125, 195, 'Laguépie'], [152.5, 211, 'Monestiés'], [168, 178, 'Albi']]),
  tdf(16, '2027-07-20', 'Toulouse', 'Toulouse', 33, 'itt', 200,
    'Flaches Einzelzeitfahren südlich von Toulouse entlang der Garonne – mit einer Ausnahme: der Côte de Pech David (0,8 km, 12,4 %) 9 km vor dem Ziel.',
    [[0, 140, 'Toulouse'], [6, 149, 'Portet-sur-Garonne'], [11, 145, 'Pinsaguel'], [15, 155, 'Lacroix-Falgarde'],
      [24, 249, 'Côte de Pech David', 0.8, 12.4], [26, 144, 'Toulouse-Empalot'], [33, 142, 'Toulouse']]),
  tdf(17, '2027-07-21', 'Muret', 'Pau', 186, 'flat', 2000,
    'Über die Hügel von Comminges und Bigorre nach Pau, ohne Bergwertung.',
    [[0, 183, 'Muret'], [20, 209, 'Carbonne'], [58, 423, 'Aurignac'], [80.5, 310, 'Boulogne-sur-Gesse'], [93, 289, 'Castelnau-Magnoac'],
      [109, 240, 'Trie-sur-Baïse'], [133, 221, 'Rabastens-de-Bigorre'], [140, 217, 'Vic-en-Bigorre'], [170.5, 289, 'Morlaàs'],
      [186, 203, 'Pau']]),
  tdf(18, '2027-07-22', 'Pau', 'Saint-Lary-Soulan (Col du Portet)', 174, 'mountain', 5400,
    'Königsetappe mit 5.400 Höhenmetern: Col du Soulor, Col du Tourmalet (19 km, 7,4 %, Souvenir Jacques Goddet), Hourquette d’Ancizan und als Ziel der Col du Portet (16 km, 8,7 %) auf 2.215 m – der höchste Punkt der Tour (Souvenir Henri Desgrange).',
    [[0, 207, 'Pau'], [21, 301, 'Asson'], [50, 1474, 'Col du Soulor', 11.8, 7.3], [70.5, 447, 'Argelès-Gazost'],
      [87.5, 714, 'Luz-Saint-Sauveur'], [106.5, 2115, 'Col du Tourmalet (Souvenir Jacques Goddet)', 19, 7.4, 10.9],
      [123.5, 867, 'Sainte-Marie-de-Campan'], [140.5, 1564, "Hourquette d'Ancizan", 8.2, 5.1], [156, 808, 'Saint-Lary-Soulan'],
      [174, 2215, 'Col du Portet (Souvenir Henri Desgrange)', 16, 8.7]]),
  tdf(19, '2027-07-23', 'Hasparren', 'Laruns', 160, 'mountain', 4300,
    'Letzte Bergetappe durch das Baskenland und das Béarn: Col de Burdincurutcheta (8,7 km, 9,3 %, Rampen mit 15 %), Col de Bagargui, Col de Soudet (15,1 km, 7,2 %) und 18,5 km vor dem Ziel der Col de Marie Blanque (7,7 km, 8,6 %).',
    [[0, 129, 'Hasparren'], [25, 190, 'Saint-Jean-le-Vieux'], [44.5, 1135, 'Col de Burdincurutcheta', 8.7, 9.3, 15],
      [52.5, 1330, 'Col de Bagargui', 4.8, 6.4, 9.7], [64.5, 624, 'Larrau'], [83.5, 593, 'Sainte-Engrâce'],
      [95.5, 1540, 'Col de Soudet', 15.1, 7.2], [116, 338, 'Arette'], [132, 325, 'Escot'],
      [141.5, 1035, 'Col de Marie Blanque', 7.7, 8.6], [160, 495, 'Laruns']]),
  tdf(20, '2027-07-24', 'Maubourguet', 'Libourne', 198, 'flat', 1700,
    'Flach durch Gers und Lot-et-Garonne in die Gironde nach Libourne.',
    [[0, 166, 'Maubourguet'], [12.5, 141, 'Plaisance du Gers'], [48.5, 166, 'Eauze'], [74, 106, 'Sos'], [109, 73, 'Casteljaloux'],
      [128.5, 122, 'Cocumont'], [148.5, 48, 'La Réole'], [161.5, 67, 'Sauveterre-de-Guyenne'], [180, 61, 'Saint-Quentin-de-Baron'],
      [198, 16, 'Libourne']]),
  tdf(21, '2027-07-25', 'Saint-Quentin-en-Yvelines', 'Paris (Champs-Élysées)', 116, 'flat', 800,
    'Schlussetappe von Saint-Quentin-en-Yvelines nach Paris, Ziel auf den Champs-Élysées.'),
];

export const SEASON_2027: SeasonTour[] = [
  {
    id: 'giro-2027',
    name: "Giro d'Italia 2027",
    source: 'Profil giroditalia.it (Streckenpräsentation 3.11.2026)',
    routeSource: 'offizielle Streckenpräsentation vom 3.11.2026 (giroditalia.it)',
    // Reglement wie 2026 (Bergpunkte, Zwischensprints, Zeitbonus, Red Bull KM)
    info: {
      kom: { '1': [40, 18, 12, 9, 6, 4, 2, 1], '2': [18, 8, 6, 4, 2, 1], '3': [9, 4, 2, 1], '4': [3, 2, 1], CC: [50, 30, 20, 14, 10, 6, 4, 2, 1] },
      sprint_points: [12, 8, 5, 3, 1],
      finish_bonus: [10, 6, 4],
      redbull_bonus: [6, 4, 2],
      redbull_points: [15, 8, 5, 3, 1],
      stage_points: {
        'A/B (flach)': [50, 35, 25, 18, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1],
        'C (mittel)': [25, 18, 12, 8, 6, 5, 4, 3, 2, 1],
        'D/E (Berg, Zeitfahren)': [15, 12, 9, 7, 6, 5, 4, 3, 2, 1],
      },
      overview: {
        km: 3418.9, elevation: 50250, summit_finishes: 8, itt_km: 56.9,
        highest: { name: 'Passo Gavia (Cima Coppi)', alt: 2618 },
        start: 'Triest', finish: 'Rom',
        note: 'Abstecher nach Slowenien zum Auftakt, zwei Zeitfahren (Bergzeitfahren nach Campo di Giove, flach Monza–Mailand), zum ersten Mal Mortirolo – Gavia – Mortirolo an einem Tag und am vorletzten Tag der Monte Zoncolan.',
      },
    },
    stages: GIRO,
  },
  {
    id: 'tour-2027',
    name: 'Tour de France 2027',
    source: 'Profil letour.fr (Streckenpräsentation 22.10.2026)',
    routeSource: 'offizielle Streckenpräsentation vom 22.10.2026 (Profile auf letour.fr)',
    // Reglement 2026 (das von 2027 erscheint erst kurz vor der Tour)
    info: {
      kom: { HC: [20, 15, 12, 10, 8, 6, 4, 2], '1': [10, 8, 6, 4, 2, 1], '2': [5, 3, 2, 1], '3': [2, 1], '4': [1] },
      sprint_points: [25, 20, 16, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1],
      finish_bonus: [10, 6, 4],
      stage_points: {
        'Flach (Massensprint)': [70, 50, 40, 35, 30, 26, 24, 22, 20, 18, 16, 14, 12, 10, 8, 6, 4, 2],
        'Leicht wellig': [50, 30, 20, 18, 16, 14, 12, 10, 8, 7, 6, 5, 4, 3, 2],
        'Hügelig, Berg': [30, 25, 22, 19, 17, 15, 13, 11, 9, 7, 6, 5, 4, 3, 2],
        Zeitfahren: [20, 17, 15, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
      },
    },
    stages: TOUR,
  },
  {
    id: 'vuelta-2027',
    name: 'La Vuelta 2027',
    source: 'Unipublic: 4.–26. September, Start in Santiago de Compostela, Ziel in Madrid; Strecke folgt am 14. Januar 2027',
    stages: [],
  },
];

/** Höhenprofil aus den Durchfahrtsorten und Zusatzpunkten, ergänzt um den Fuß jedes Anstiegs (Gipfelhöhe − Länge × Steigung) */
export function profilePoints(stage: SeasonStage): [number, number][] {
  const pts = new Map<number, number>();
  for (const w of stage.waypoints ?? []) pts.set(w.km, w.alt);
  for (const [km, alt] of stage.shape ?? []) pts.set(km, alt);
  for (const c of stage.climbs ?? []) {
    if (c.len === undefined || c.grad === undefined || c.alt === undefined) continue;
    const foot = Math.round((c.km - c.len) * 10) / 10;
    const footAlt = Math.round(c.alt - c.len * c.grad * 10);
    // nur, wenn kein Durchfahrtsort im Anstieg liegt (sonst ist das Profil dort schon genauer)
    const inside = [...pts.keys()].some((k) => k > foot && k < c.km);
    if (foot > 0.5 && !inside && !pts.has(foot)) pts.set(foot, Math.max(0, footAlt));
  }
  return [...pts.entries()].sort((a, b) => a[0] - b[0]);
}
