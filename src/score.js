export function createScore() {
  const audio = document.createElement('audio');
  audio.preload = 'auto';
  audio.volume = .68;
  const original = './starflight.mp3';
  audio.src = original;
  const menu = document.createElement('select');
  menu.ariaLabel = '故事配乐';
  menu.add(new Option('原创配乐',original));
  menu.add(new Option('静音','off'));
  menu.add(new Option('导入音频…','file'));
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'audio/*,.m4a';
  picker.hidden = true;
  let imported;
  picker.onchange = () => {
    const file = picker.files[0];
    if (!file) return;
    if (imported) {
      URL.revokeObjectURL(imported.value);
      imported.remove();
    }
    imported = new Option('自选音轨',URL.createObjectURL(file));
    menu.add(imported,0);
    menu.value = imported.value;
    menu.onchange();
    picker.value = '';
  };
  document.querySelector('.controls').append(menu,audio,picker);
  let position = 0;
  let playing = false;

  function start() {
    audio.play().catch(error => {
      if (error.name === 'AbortError') return;
      menu.value = 'off';
      menu.title = '音乐未能播放，请重新选择配乐';
    });
  }
  function sync(time,running) {
    position = time;
    playing = running;
    if (!running || Math.abs(audio.currentTime-time) > .12) audio.currentTime = time;
    if (!running || menu.value === 'off') audio.pause();
    else if (audio.paused) start();
  }
  menu.onchange = () => {
    if (menu.value === 'file') {
      menu.value = audio.paused && playing ? 'off' : audio.getAttribute('src');
      picker.click();
      return;
    }
    if (menu.value !== 'off' && audio.getAttribute('src') !== menu.value) {
      audio.src = menu.value;
    }
    sync(position,playing);
  };
  if (import.meta.env.DEV) {
    fetch('/local-models/audio').then(async response => {
      if (!response.ok) return;
      const url = URL.createObjectURL(await response.blob());
      menu.add(new Option('流星知愿 · 原声',url),0);
      if (!playing && !position && menu.value !== 'off') {
        menu.value = url;
        menu.onchange();
      }
    }).catch(() => {});
  }
  return {
    sync,
    unlock() {
      if (menu.value !== 'off' && audio.paused) {
        start();
        audio.pause();
      }
    },
    follow(time) {
      position = time;
      if (!audio.paused && !audio.seeking && Math.abs(audio.currentTime-time) > .45) {
        audio.currentTime = time;
      }
    },
  };
}

