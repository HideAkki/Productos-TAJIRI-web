// Shared by the React header and the standalone product pages.
function readingText(element) {
  if (element.matches('script, style, template, nav, input, select, textarea, [hidden], [inert], [aria-hidden="true"], [data-tj-consent-slot]')) return '';
  const style = getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return '';
  if (element.matches('br')) return ' ';
  if (element.matches('button')) {
    const photo = element.querySelector('img[alt]:not([aria-hidden="true"])');
    return photo?.alt ? '\n' + photo.alt + '\n' : '';
  }
  if (element.matches('details:not([open])')) {
    const summary = element.querySelector(':scope > summary');
    return summary ? readingText(summary) : '';
  }

  let text = '';
  for (const child of element.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) text += child.textContent;
    else if (child instanceof HTMLElement) text += readingText(child);
  }
  return style.display.startsWith('inline') ? text : '\n' + text + '\n';
}

function speechChunks(text) {
  const chunks = [];
  for (const line of text.split(/\n|(?<=[.!?…])\s+/)) {
    let chunk = '';
    for (const word of line.trim().split(/\s+/)) {
      if (chunk && chunk.length + 1 + word.length > 140) {
        chunks.push(chunk);
        chunk = '';
      }
      chunk = chunk ? chunk + ' ' + word : word;
    }
    if (/[\p{L}\p{N}]/u.test(chunk)) chunks.push(chunk);
  }
  return chunks;
}

export function mountPageReader(host) {
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path/></svg>`;
  const icon = button.querySelector('path');
  const label = document.createElement('span');
  button.append(label);
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  host.append(button, status);

  let current = null;
  function setReading(reading) {
    const text = reading ? 'Detener lectura' : 'Escuchar página';
    icon.setAttribute('d', reading ? 'M6 6h12v12H6z' : 'M11 5 6 9H3v6h3l5 4z M15 9a4 4 0 0 1 0 6 M18 6a8 8 0 0 1 0 12');
    icon.setAttribute('fill', reading ? 'currentColor' : 'none');
    label.textContent = text;
    button.title = text;
    button.setAttribute('aria-label', text);
  }
  function stop() {
    if (current) {
      current.onend = current.onerror = null;
      current = null;
      synth.cancel();
    }
    setReading(false);
    status.textContent = '';
  }
  function toggle() {
    if (current) return stop();
    const main = document.querySelector('main');
    const chunks = main ? speechChunks(readingText(main)) : [];
    if (!chunks.length) {
      status.textContent = 'No hay texto disponible para leer.';
      return;
    }
    const voices = synth.getVoices();
    const language = document.documentElement.lang || 'es-CO';
    const voice = voices.find(v => v.lang.toLowerCase() === language.toLowerCase())
      || voices.find(v => /^es(?:-|$)/i.test(v.lang));
    let index = 0;
    status.textContent = '';
    setReading(true);

    function speakNext() {
      const utterance = new SpeechSynthesisUtterance(chunks[index++]);
      current = utterance;
      utterance.lang = voice?.lang || language;
      if (voice) utterance.voice = voice;
      utterance.onend = () => {
        if (current !== utterance) return;
        if (index < chunks.length) speakNext();
        else {
          current = null;
          setReading(false);
        }
      };
      utterance.onerror = () => {
        if (current !== utterance) return;
        current = null;
        setReading(false);
        status.textContent = 'No se pudo iniciar la voz. Revisa las voces en español de tu dispositivo.';
      };
      synth.speak(utterance);
    }
    speakNext();
  }

  setReading(false);
  button.addEventListener('click', toggle);
  window.addEventListener('pagehide', stop);
  return () => {
    stop();
    window.removeEventListener('pagehide', stop);
    button.removeEventListener('click', toggle);
    host.replaceChildren();
  };
}

if (typeof document !== 'undefined') {
  const campaignReader = document.querySelector('[data-campaign-reader]');
  if (campaignReader) mountPageReader(campaignReader);
}
