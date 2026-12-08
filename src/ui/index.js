import { createControls } from './controls.js';
import { createFpsCounter } from './fpsCounter.js';
import { createHud } from './hud.js';
import { createPixelInspector } from './pixelInspector.js';
import { createPrefs } from './prefs.js';
import { createScreenshot } from './screenshot.js';
import { createSplitDivider } from './splitDivider.js';

function ensureStylesheet() {
  const href = new URL('./styles.css', import.meta.url).href;
  const exists = [...document.querySelectorAll('link[rel="stylesheet"]')]
    .some((link) => link.href === href);
  if (exists) return;

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = href;
  document.head.append(stylesheet);
}

export function createUI({ root, canvas, store, services }) {
  if (!root || !canvas || !store || !services) {
    throw new TypeError('createUI requer root, canvas, store e services.');
  }
  if (typeof services.listTestImages !== 'function' || typeof services.sampleColors !== 'function') {
    throw new TypeError('services deve implementar listTestImages() e sampleColors(u, v).');
  }

  ensureStylesheet();
  const alreadyStyledRoot = root.classList.contains('ui-root');
  root.classList.add('ui-root');
  const content = document.createElement('div');
  content.className = 'ui-content';

  const message = document.createElement('p');
  message.className = 'ui-message';
  message.setAttribute('role', 'status');
  message.hidden = true;
  const reportMessage = (text) => {
    message.textContent = text;
    message.hidden = !text;
  };

  const controls = createControls({ store, services, onMessage: reportMessage });
  const hud = createHud({ store });
  const fpsCounter = createFpsCounter({ onUpdate: (metrics) => hud.report(metrics) });
  const extraContainer = document.createElement('div');
  extraContainer.className = 'ui-extra-container';
  extraContainer.setAttribute('aria-label', 'Painéis adicionais');

  const toolbar = document.createElement('div');
  toolbar.className = 'ui-toolbar';
  const screenshotButton = document.createElement('button');
  screenshotButton.type = 'button';
  screenshotButton.className = 'ui-button';
  screenshotButton.textContent = 'Salvar captura (S)';
  const fullscreenButton = document.createElement('button');
  fullscreenButton.type = 'button';
  fullscreenButton.className = 'ui-button ui-fullscreen-button';
  fullscreenButton.textContent = 'Tela cheia (F)';
  toolbar.append(screenshotButton, fullscreenButton);

  content.append(hud.element, controls.element, toolbar, extraContainer, message);
  root.append(content);
  const divider = createSplitDivider({ canvas, store });
  const inspector = createPixelInspector({ canvas, services });
  document.body.append(inspector.element);

  const takeScreenshot = createScreenshot({
    canvas,
    store,
    onError: reportMessage,
  });
  const prefs = createPrefs({ store, onError: reportMessage });

  screenshotButton.addEventListener('click', takeScreenshot);
  fullscreenButton.addEventListener('click', () => {
    const target = root.parentElement || root;
    if (!document.fullscreenElement) {
      target.requestFullscreen().catch((error) => {
        reportMessage(`Não foi possível ativar a tela cheia: ${error.message}`);
      });
    } else {
      document.exitFullscreen().catch((error) => {
        reportMessage(`Não foi possível sair da tela cheia: ${error.message}`);
      });
    }
  });

  const isEditableTarget = (target) => target instanceof HTMLElement
    && (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName));
  const onKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || isEditableTarget(event.target)) return;
    const key = event.key.toLowerCase();
    if (key === '1' || key === '2' || key === '3') {
      store.set({ deficiency: ['protan', 'deutan', 'tritan'][Number(key) - 1] });
    } else if (key === 'v') {
      const modes = ['split3', 'original', 'sim', 'corr'];
      const currentIndex = modes.indexOf(store.get().viewMode);
      store.set({ viewMode: modes[(currentIndex + 1) % modes.length] });
    } else if (key === 'p') {
      store.set({ running: !store.get().running });
    } else if (key === 's') {
      takeScreenshot();
    } else if (key === 'f') {
      fullscreenButton.click();
    } else {
      return;
    }
    event.preventDefault();
  };
  document.addEventListener('keydown', onKeyDown);

  const onDrop = (event) => {
    const file = event.dataTransfer && event.dataTransfer.files[0];
    if (!file) return;
    event.preventDefault();
    controls.uploadFile(file);
  };
  const onDragOver = (event) => {
    if (event.dataTransfer && [...event.dataTransfer.types].includes('Files')) {
      event.preventDefault();
      root.classList.add('ui-dragging');
    }
  };
  const onDragLeave = (event) => {
    if (!root.contains(event.relatedTarget)) root.classList.remove('ui-dragging');
  };
  root.addEventListener('dragover', onDragOver);
  root.addEventListener('dragleave', onDragLeave);
  canvas.addEventListener('dragover', onDragOver);
  canvas.addEventListener('dragleave', onDragLeave);
  const dropTargets = root.contains(canvas) ? [root] : [root, canvas];
  dropTargets.forEach((target) => target.addEventListener('drop', onDrop));

  return {
    reportFrame(deltaMs) {
      fpsCounter.report(deltaMs);
    },
    extraContainer,
    destroy() {
      document.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('dragover', onDragOver);
      root.removeEventListener('dragleave', onDragLeave);
      canvas.removeEventListener('dragover', onDragOver);
      canvas.removeEventListener('dragleave', onDragLeave);
      dropTargets.forEach((target) => target.removeEventListener('drop', onDrop));
      screenshotButton.removeEventListener('click', takeScreenshot);
      controls.destroy();
      hud.destroy();
      divider.destroy();
      inspector.destroy();
      prefs.destroy();
      root.classList.remove('ui-dragging');
      if (!alreadyStyledRoot) root.classList.remove('ui-root');
      content.remove();
    },
  };
}
