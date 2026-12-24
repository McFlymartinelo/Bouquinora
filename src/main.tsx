import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startAccount } from './lib/account';
import './lib/install';
import { reload } from './lib/store';
import './themes.css';
import './styles.css';
import './ambiances.css';
import './scenes.css';
import { startTheme } from './theme';

startTheme();
void reload().then(startAccount);
// Une autre fenêtre a pu modifier la bibliothèque entre-temps.
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void reload());
createRoot(document.getElementById('root')!).render(<App />);
