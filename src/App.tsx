import { AppShell } from './components/AppShell';
import { WorkbenchProvider } from './core/store';

export function App() {
  return (
    <WorkbenchProvider>
      <AppShell />
    </WorkbenchProvider>
  );
}
