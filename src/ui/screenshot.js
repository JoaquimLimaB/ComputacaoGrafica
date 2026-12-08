function timestamp() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '-',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('');
}

export function createScreenshot({ canvas, store, onError }) {
  return function takeScreenshot() {
    const { deficiency, viewMode } = store.get();
    const filename = `print_${deficiency}_${viewMode}_${timestamp()}.png`;

    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          onError('Não foi possível gerar a captura de tela.');
          return;
        }

        let url;
        try {
          url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          link.hidden = true;
          document.body.append(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) {
          if (url) URL.revokeObjectURL(url);
          onError(`Não foi possível baixar a captura de tela: ${error.message}`);
        }
      }, 'image/png');
    } catch (error) {
      onError(`Não foi possível gerar a captura de tela: ${error.message}`);
    }
  };
}
