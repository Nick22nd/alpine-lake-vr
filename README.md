# 浮游 · VR 风景集

在 PICO 浏览器打开[风景集](https://nick22nd.me/alpine-lake-vr/)，选好场景再点「进入 VR」。退出沉浸模式后，可切换场景、分享链接。《逆飞的流星》有旅行者故事和静赏云海两种模式。

| 场景 | 直达链接参数 |
| --- | --- |
| 逆飞的流星 | `?scene=wish`，云上视角用 `?scene=wish&sky=1` |
| 星环之下 | `?scene=orbit` |
| 潮汐之门 | `?scene=tide` |
| 雪山湖畔 | `?scene=lake` |

## 旅行者故事

[《拾星之旅》整章剧情与过场解读](CHAPTER-2.md) 从稻妻烟花店写到奥摩斯港送别，记录木刻、苍松石和逆飞的流星如何串起三段任务。

[《流星知愿》VR 改编手记](STORY.md) 记录项目初衷、任务前后对白、短片时间点、现版完整字幕和三种视角的取舍。

根据提供的《流星知愿》短片改编。92 秒的第一人称故事包含自动跃崖、乘星、下落和滑翔。角色为程序建模，结尾字幕保留原片台词，其余对白为改写。艾文起身的镜头提前到跃崖前，便于从正面看到。

- 桌面和手机点「开始故事」，拖动环顾，进度条可跳转，点「暂停」停下。
- 在头显中选择「进入 VR」会从开头自动播放。控制器的选择键可暂停、继续或在结尾重播。
- 想固定视角时，进入 VR 前选择「静赏云海」。
- 时间线与镜头路径见 `src/journey.js`，角色和风之翼见 `src/companions.js`。

## 配乐与人物查看

故事可选原创配乐、静音或设备上的音频。音频随播放、暂停和进度条同步。个人开发服务器会读取相邻 `../YoimiyaChapter2/starflight-local.m4a`，有此文件时优先使用它。该文件为本机参考视频 68–160 秒的混合音轨。

从首页进入「人物查看」可多选包含 PMX 和贴图的 ZIP。模型在浏览器中解析，刷新后需要重新导入。全身与面部可切换取景，支持旋转、骨骼叠加和形变检查。头显中使用选择键切换旋转。

在本机运行 `npm run dev` 会自动列出 `../YoimiyaChapter2/` 下文件名含宵宫、派蒙、兰那摩、荧-复地重天或琳妮特的 ZIP。含多个 PMX 的包默认读取最大的模型。模型与视频原声位于项目之外，GitHub Pages 不包含模型包和视频原声。

《流星知愿》在本机开发预览会自动读取宵宫、派蒙、兰那摩和荧。荧使用「复地重天」包内的 PMX，人物查看展示全身，剧情中只显示前臂和双手。模型来源 miHoYo，编辑 葵岚，仅供非商业使用，请遵循包内说明。在线版先点「角色模型」→「导入 ZIP」，可一次选择多个包，勾选后点「完成」再进入 VR。取消勾选会恢复对应的简化角色。兰那摩使用含兰纳摩 FBX 和 BaseColor PNG 的压缩包，人物查看也支持这个包。

## 开发与发布

在 [source 分支](https://github.com/Nick22nd/alpine-lake-vr/tree/source) 开发和提交源码。运行 `npm run build` 后，把 `dist/` 内的文件同步到 [main 分支](https://github.com/Nick22nd/alpine-lake-vr/tree/main) 根目录，保留 `.nojekyll`。推送 `main` 后 GitHub Pages 会更新站点。

## 增加场景

1. 在 `src/catalog.js` 的 `scenes` 中登记唯一的 id、中英文名称和预览仰角 pitch（弧度）。第一项作为首页主图，需要提供 description。
2. 在 `src/worlds.js` 的 `createWorld` 中为新 id 添加分支，返回 Three.js 场景 scene 和逐帧更新函数 update，参数为累计秒数。地面高度为 0，初始朝向为负 Z 轴。
3. 添加 `public/covers/<id>.jpg`，构建后检查首页卡片、直达链接和 VR 会话。发布时将 `dist/` 的内容同步到发布仓库根目录。

## 电脑预览

在此目录下使用 Node.js 20.19+ 或 22.12+。

```powershell
npm ci
npm run dev
```

访问 [http://127.0.0.1:4173](http://127.0.0.1:4173)，用鼠标或触屏拖动观察。

### 使用外层目录的静态服务器

如果已经从包含 `VR/` 的父目录用 `serve` 启动了 3000 端口，在本项目目录执行 `npm ci` 和 `npm run build`，然后访问 `http://<电脑IP>:3000/VR/projects/alpine-lake/dist/`。保留结尾的斜杠，让浏览器从同目录下的 `assets/` 加载资源。

项目根目录的 `index.html` 是 Vite 的开发入口。静态服务器无法将它引用的 `/src/main.js` 转换成独立可运行的浏览器代码。修改场景后重新执行 `npm run build` 即可更新静态页面。

## 在 PICO Space Pro 上运行

**USB 本地测试**

1. 保持电脑的开发服务器运行。准备 [Android Platform-Tools](https://developer.android.com/tools/releases/platform-tools)，在 PICO 上启用开发者选项和 USB 调试，用支持数据传输的线连接电脑，并在头显上允许调试。
2. 在电脑上执行 `adb devices`，确认头显显示为 `device`。然后执行 `adb reverse tcp:4173 tcp:4173`。连了多个设备时，使用 `adb -s <序列号> reverse tcp:4173 tcp:4173`。
3. 在头显的 PICO 浏览器打开 `http://127.0.0.1:4173`，选择「雪山湖畔」，点击「进入 VR」。转头确认视角随头部转动，低头应能看到栈桥。测试结束后可执行 `adb reverse --remove tcp:4173`。

也可以复用 3000 端口的静态服务器。执行 `adb reverse tcp:3000 tcp:3000`，然后在头显浏览器打开 `http://127.0.0.1:3000/VR/projects/alpine-lake/dist/`。

**通过 HTTPS 打开**

执行 `npm run build`，将生成的整个 `dist/` 目录部署到支持 HTTPS 的静态站点，再在 PICO 浏览器打开站点。WebXR 需要 HTTPS 或本机回环地址。普通局域网 IP 的 HTTP 地址只能用于 3D 预览。

## 项目结构

- `src/landscape.js` 生成雪山湖畔的地形、植被、栈桥和水面。
- `src/worlds.js` 生成流星、星环和海上鸟居。首页封面取自场景渲染。
- `src/main.js` 管理桌面预览，以及使用地面参考坐标系的 WebXR 会话。

平台说明见 [PICO Space Pro 开发能力](https://developer.picoxr.com/document/discover/xr-devices/) 和 [PICO WebXR 文档](https://developer.picoxr.com/document/web/webxr/)。

## 验证记录

- Windows Chrome 生产构建预览通过，鼠标拖动可改变视角。
- IWER 模拟 WebXR 验证通过，覆盖进入 VR、双眼视图、头部位移、退出和重新进入。
- USB 设备列表为空，尚未进行 PICO Space Pro 真机验证。
