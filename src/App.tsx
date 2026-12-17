import { AppShell } from '@/shell/AppShell';
import { CurrencyProvider } from '@/services/currency';

export default function App() {
  return (
    <CurrencyProvider>
      <AppShell />
    </CurrencyProvider>
  );
}
