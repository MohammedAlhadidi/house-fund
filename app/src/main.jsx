import '@fontsource/ibm-plex-sans-arabic/400.css'; import '@fontsource/ibm-plex-sans-arabic/500.css'; import '@fontsource/ibm-plex-sans-arabic/600.css'; import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/el-messiri/arabic-700.css';
import './styles.css';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
if (import.meta.env.MODE !== 'test' && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
createRoot(document.getElementById('root')).render(<App />);
