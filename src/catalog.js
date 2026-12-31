import './style.css';

const scenes = [
  { id: 'wish', title: '逆飞的流星', english: 'RISING STARS', pitch: -.11,
    description: '和宵宫跃下花崖，乘流星穿越云海，在烟花绽放时展开风之翼。' },
  { id: 'orbit', title: '星环之下', english: 'BENEATH THE RINGS', pitch: .21 },
  { id: 'tide', title: '潮汐之门', english: 'GATE OF TIDES', pitch: .04 },
  { id: 'lake', title: '雪山湖畔', english: 'ALPINE LAKE', pitch: .08 },
];

const selected = scenes.find(item => item.id === new URLSearchParams(location.search).get('scene'));

function card(item, featured) {
  const link = document.createElement('a');
  link.href = '?scene=' + item.id;
  link.innerHTML = `
    <img src="./covers/${item.id}.jpg?v=2" alt="">
    <div>
      <small>${item.english}</small>
      ${featured
        ? `<h1>${item.title}</h1><p>${item.description}</p><span>进入场景　→</span>`
        : `<h3>${item.title}</h3><b>↗</b>`}
    </div>`;
  return link;
}

if (new URLSearchParams(location.search).get('scene') === 'people') {
  document.title = '人物查看 · 浮游 VR';
  import('./viewer.js').then(module => module.openViewer()).catch(error => {
    document.body.textContent = '人物查看加载失败，请刷新页面。';
    console.error(error);
  });
} else if (selected) {
  if (selected.id === 'wish') {
    selected.aboveClouds = new URLSearchParams(location.search).get('sky') === '1';
    const switchView = document.createElement('a');
    switchView.href = selected.aboveClouds ? '?scene=wish' : '?scene=wish&sky=1';
    switchView.textContent = selected.aboveClouds ? '旅行者故事' : '静赏云海';
    document.querySelector('.title a').after(switchView);
    if (selected.aboveClouds) selected.pitch = .04;
  }
  document.title = selected.title + ' · 浮游 VR';
  document.querySelector('#experience').hidden = false;
  document.querySelector('h1').textContent = selected.title;
  document.querySelector('#view').ariaLabel = selected.title + '三维预览';
  document.querySelector('#share').onclick = async event => {
    const button = event.currentTarget;
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url: location.href });
      } else {
        await navigator.clipboard.writeText(location.href);
        button.textContent = '已复制';
        setTimeout(() => { button.textContent = '分享'; }, 1800);
      }
    } catch (error) {
      if (error.name !== 'AbortError') window.prompt('复制场景链接', location.href);
    }
  };
  import('./main.js').then(module => module.openScene(selected)).catch(() => {
    document.querySelector('#status').textContent = '场景加载失败，请刷新重试。';
  });
} else {
  document.querySelector('#gallery').hidden = false;
  document.querySelector('#feature').append(card(scenes[0], true));
  const grid = document.querySelector('#grid');
  for (const item of scenes.slice(1)) grid.append(card(item, false));
  document.querySelector('#guide').onclick = () => document.querySelector('dialog').showModal();
}




