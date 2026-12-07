/**
 * Gestão da captura de vídeo via webcam (getUserMedia).
 * Responsável por iniciar com resolução/taxa ideais (1280x720 @ 60fps),
 * parar as faixas ativas e devolver mensagens claras para erros comuns.
 */

let activeStream = null;
let activeVideo = null;

/**
 * Traduz erros do getUserMedia / elementos de vídeo em mensagens legíveis.
 * @param {unknown} err
 * @returns {string}
 */
function formatWebcamError(err) {
  if (!window.isSecureContext) {
    return 'Contexto inseguro: a webcam exige http://localhost ou HTTPS.';
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return 'API de câmara não suportada neste navegador.';
  }

  const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';

  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Permissão da webcam negada pelo usuário ou política do navegador.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'Nenhuma webcam foi encontrada no dispositivo.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'A webcam está em uso por outro aplicativo ou bloqueada pelo sistema.';
    case 'OverconstrainedError':
      return 'A webcam não suporta as restrições solicitadas (1280x720 @ 60fps).';
    case 'SecurityError':
      return 'Acesso à webcam bloqueado por restrição de segurança (use localhost ou HTTPS).';
    default:
      return err instanceof Error && err.message
        ? `Falha ao acessar a webcam: ${err.message}`
        : 'Falha inesperada ao inicializar a webcam.';
  }
}

/**
 * Inicia a webcam e devolve o elemento <video> pronto após loadedmetadata.
 * @returns {Promise<HTMLVideoElement>}
 */
export async function startWebcam() {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error(formatWebcamError(null));
  }

  // Encerra qualquer captura anterior antes de abrir uma nova
  stopWebcam();

  const constraints = {
    audio: false,
    video: {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 60 },
    },
  };

  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    const video = document.createElement('video');
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;

    await new Promise((resolve, reject) => {
      const onLoaded = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error('Falha ao carregar os metadados do fluxo de vídeo.'));
      };
      const cleanup = () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onError);
      };

      if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
        resolve();
      } else {
        video.addEventListener('loadedmetadata', onLoaded, { once: true });
        video.addEventListener('error', onError, { once: true });
      }
    });

    await video.play();

    activeStream = stream;
    activeVideo = video;
    return video;
  } catch (err) {
    stopWebcam();
    throw new Error(formatWebcamError(err));
  }
}

/**
 * Encerra todas as faixas de mídia ativas e limpa referências do elemento <video>.
 */
export function stopWebcam() {
  if (activeStream) {
    for (const track of activeStream.getTracks()) {
      track.stop();
    }
    activeStream = null;
  }

  if (activeVideo) {
    activeVideo.pause();
    activeVideo.srcObject = null;
    activeVideo = null;
  }
}