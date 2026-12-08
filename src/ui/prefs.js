const STORAGE_KEY = 'assistente-visao-ui-prefs';
const VALID_DEFICIENCIES = new Set(['protan', 'deutan', 'tritan']);
const VALID_VIEW_MODES = new Set(['split3', 'original', 'sim', 'corr']);
const VALID_RESOLUTIONS = new Set(['1280x720', '1920x1080']);

function readPreferences() {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  const value = JSON.parse(raw);
  if (!value || typeof value !== 'object') return null;
  const preferences = {};
  if (VALID_DEFICIENCIES.has(value.deficiency)) preferences.deficiency = value.deficiency;
  if (Number.isFinite(value.severity)) {
    preferences.severity = Math.min(1, Math.max(0, value.severity));
  }
  if (VALID_VIEW_MODES.has(value.viewMode)) preferences.viewMode = value.viewMode;
  if (VALID_RESOLUTIONS.has(value.resolution)) {
    preferences.resolution = value.resolution.split('x').map(Number);
  }
  return preferences;
}

export function createPrefs({ store, onError }) {
  try {
    const preferences = readPreferences();
    if (preferences && Object.keys(preferences).length) store.set(preferences);
  } catch (error) {
    onError(`Não foi possível restaurar as preferências: ${error.message}`);
  }

  const unsubscribe = store.subscribe((state, changed) => {
    if (!changed.some((key) => ['deficiency', 'severity', 'viewMode', 'resolution'].includes(key))) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        deficiency: state.deficiency,
        severity: state.severity,
        viewMode: state.viewMode,
        resolution: state.resolution.join('x'),
      }));
    } catch (error) {
      onError(`Não foi possível salvar as preferências: ${error.message}`);
    }
  });

  return { destroy: unsubscribe };
}
