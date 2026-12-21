/** Admin-Bereich: ein eigener Teil, der erst beim Öffnen geladen wird – im Startskript hat er nichts verloren */
import { Suspense } from 'react';
import { AkkuPage, GpuTestPage, RaceGpuPage, TaktTestPage, TtGpuPage, WorldEditorPage } from '../../app/pages';
import { RouteSkeleton } from '../../ui/skeleton';
import { Empty } from '../../ui/kit';
import { AdminHome } from './AdminHome';
import { AdminTours } from './AdminTours';
import { AdminStages } from './AdminStages';
import { AdminRiders } from './AdminRiders';
import { AdminResults } from './AdminResults';
import { AdminBonus } from './AdminBonus';
import { AdminMembers } from './AdminMembers';
import { AdminSync } from './AdminSync';
import { AdminIntro } from './AdminIntro';

export function AdminRouter({ section }: { section?: string }) {
  switch (section) {
    case undefined: return <AdminHome />;
    case 'rundfahrten': return <AdminTours />;
    case 'etappen': return <AdminStages />;
    case 'startliste': return <AdminRiders />;
    case 'ergebnis': return <AdminResults />;
    case 'bonus': return <AdminBonus />;
    case 'mitglieder': return <AdminMembers />;
    case 'automatik': return <AdminSync />;
    case 'intro': return <AdminIntro />;
    case 'akku': return <Suspense fallback={<RouteSkeleton parts={['spiel', 'akku']} />}><AkkuPage /></Suspense>;
    case 'welt': return <Suspense fallback={<RouteSkeleton parts={['spiel', 'welt']} />}><WorldEditorPage /></Suspense>;
    case 'gpu': return <Suspense fallback={<RouteSkeleton parts={['spiel', 'gpu']} />}><GpuTestPage /></Suspense>;
    case 'takt': return <Suspense fallback={<RouteSkeleton parts={['spiel', 'gpu']} />}><TaktTestPage /></Suspense>;
    case 'abfahrt': return <Suspense fallback={<RouteSkeleton parts={['spiel', 'abfahrt']} />}><RaceGpuPage /></Suspense>;
    case 'zeitfahren': return <Suspense fallback={<RouteSkeleton parts={['spiel', 'abfahrt']} />}><TtGpuPage /></Suspense>;
    default: return <Empty icon="flag" title="Seite nicht gefunden">Diese Seite gibt es nicht (mehr).</Empty>;
  }
}
