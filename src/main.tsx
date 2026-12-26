import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource-variable/lexend';
import './ui/styles.css';
import { bootFailed, progress } from './ui/boot';

/** A few lines that start at once. The game itself and the finished models arrive together. */
const link = document.querySelector<HTMLLinkElement>('link[data-models]');
progress(0.1);
void (async () => {
  try {
    const models = import('./characters/models').then((m) => (link ? m.fetchModels(link.href) : undefined)), game = import('./start').then((g) => { progress(0.25); return g; });
    await models; progress(0.2); (await game).start();
  } catch (e) { console.error(e); bootFailed('The game could not be downloaded. Check your connection, then reload the page.'); }
})();
