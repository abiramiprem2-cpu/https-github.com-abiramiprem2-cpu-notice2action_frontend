import { ToastViewport } from '@/components/ui';
import { AppRouter } from '@/routes';
import { AppProvider, DocumentCaptureProvider, ThemeProvider, ToastProvider } from '@/store';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AppProvider>
          <DocumentCaptureProvider>
            <AppRouter />
            <ToastViewport />
          </DocumentCaptureProvider>
        </AppProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
