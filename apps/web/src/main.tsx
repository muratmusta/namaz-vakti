import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { DesktopWidgetView } from './components/DesktopWidgetView';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Uygulama kök elementi (#root) bulunamadı.');
}

const isWidgetView = new URLSearchParams(window.location.search).get('view') === 'widget';

if (isWidgetView) {
  document.documentElement.classList.add('widget-mode');
}

createRoot(rootElement).render(
  <StrictMode>{isWidgetView ? <DesktopWidgetView /> : <App />}</StrictMode>,
);
