export function createFpsCounter({ onUpdate } = {}) {
  const samples = [];
  let elapsedMs = 0;

  return {
    report(deltaMs) {
      if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;

      samples.push(deltaMs);
      elapsedMs += deltaMs;

      while (elapsedMs - samples[0] >= 1000 && samples.length > 1) {
        elapsedMs -= samples.shift();
      }

      const frameTimeMs = elapsedMs / samples.length;
      const fps = 1000 / frameTimeMs;
      if (onUpdate) onUpdate({ fps, frameTimeMs });
    },
  };
}
