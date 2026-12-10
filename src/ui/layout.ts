export interface LayoutRefs {
  toolbar: HTMLElement
  stage: HTMLElement
  info: HTMLElement
  infoTitle: HTMLElement
  infoRows: HTMLElement
  infoNote: HTMLElement
  infoClose: HTMLButtonElement
  toolHint: HTMLElement
  coordReadout: HTMLElement
  layersButton: HTMLButtonElement
  layersPanel: HTMLElement
  layersList: HTMLElement
  layersCount: HTMLElement
  layersClose: HTMLButtonElement
  layersPlates: HTMLButtonElement
  legend: HTMLElement
  solarPoint: HTMLElement
  solarDate: HTMLInputElement
  solarTime: HTMLElement
  solarSlider: HTMLInputElement
  solarPlay: HTMLButtonElement
  solarSpeed: HTMLSelectElement
  solarNow: HTMLButtonElement
  solarLocate: HTMLButtonElement
  topbarActions: HTMLElement
  dataBadge: HTMLElement
  mode3d: HTMLButtonElement
  mode2d: HTMLButtonElement
  sourceNote: HTMLElement
  notice: HTMLElement
  noticeText: HTMLElement
  noticeClose: HTMLButtonElement
  stageHint: HTMLElement
}

function must<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector)
  if (!element) throw new Error(`Missing UI element: ${selector}`)
  return element
}

export function createLayout(root: HTMLElement): LayoutRefs {
  root.innerHTML = `
    <div class="app">
      <header class="topbar">
        <div class="brand">
          <span class="brand-orb" aria-hidden="true"></span>
          <span class="brand-name">TerraShell</span>
          <span class="brand-cn">壳层地球</span>
        </div>
        <div class="topbar-right">
          <div class="mode-switch" role="group" aria-label="视图模式">
            <button type="button" id="mode-3d" aria-pressed="true">3D</button>
            <button type="button" id="mode-2d" aria-pressed="false">2D</button>
          </div>
          <span class="data-badge" id="data-badge" data-scope="schematic">示意数据 · 非官方</span>
          <span class="version">v0.1</span>
        </div>
      </header>

      <nav class="toolbar" id="toolbar" aria-label="地图工具"></nav>

      <main class="stage" id="stage">
        <div class="stage-hint" id="stage-hint">拖拽旋转 · 滚轮缩放</div>
        <section class="solar-panel" id="solar-panel" aria-label="太阳直射点">
          <div class="solar-head"><span class="sun-dot" aria-hidden="true"></span><span>太阳直射点</span></div>
          <div class="solar-point" id="solar-point">—</div>
          <div class="solar-when">
            <input type="date" class="solar-date" id="solar-date" aria-label="日期" />
            <span class="solar-time" id="solar-time">—</span>
          </div>
          <input type="range" class="solar-slider" id="solar-slider" min="0" max="1439" step="1" value="720" aria-label="当日时刻" />
          <div class="solar-controls">
            <button class="solar-btn solar-play" id="solar-play" type="button" aria-pressed="false">▶ 播放</button>
            <button class="solar-btn" id="solar-now" type="button">现在</button>
            <button class="solar-btn" id="solar-locate" type="button" title="把地球转到太阳直射点">对准</button>
            <select class="solar-speed" id="solar-speed" aria-label="播放速度">
              <option value="1" selected>实时</option>
              <option value="60">60×</option>
              <option value="600">600×</option>
            </select>
          </div>
        </section>
        <div class="legend" id="legend" hidden>
          <span><i class="swatch divergent"></i>离散</span>
          <span><i class="swatch convergent"></i>汇聚</span>
          <span><i class="swatch transform"></i>转换</span>
        </div>
        <aside class="info-rail" id="info-rail" hidden aria-live="polite">
          <div class="info-head">
            <div>
              <p class="info-eyebrow">位置信息</p>
              <h2 id="info-title"></h2>
            </div>
            <button class="icon-btn" id="info-close" type="button" aria-label="关闭信息">×</button>
          </div>
          <dl class="info-rows" id="info-rows"></dl>
          <p class="info-note" id="info-note"></p>
        </aside>
      </main>

      <footer class="statusbar">
        <span class="status-hint" id="tool-hint"></span>
        <span class="coord" id="coord-readout"></span>
        <button class="layers-btn" id="layers-btn" type="button" aria-expanded="false" aria-controls="layers-panel">
          <span>图层</span>
          <span class="layers-count" id="layers-count">0</span>
        </button>
        <span class="source" id="source-note"></span>
      </footer>

      <div class="layers-panel" id="layers-panel" hidden>
        <div class="layers-head">
          <span>图层</span>
          <div class="layers-head-actions">
            <button class="layers-plates" id="layers-plates" type="button">板块列表</button>
            <button class="icon-btn" id="layers-close" type="button" aria-label="关闭图层面板">×</button>
          </div>
        </div>
        <div class="layers-list" id="layers-list"></div>
      </div>

      <div class="notice" id="notice" hidden>
        <span id="notice-text"></span>
        <button type="button" id="notice-close">知道了</button>
      </div>
    </div>
  `

  return {
    toolbar: must(root, '#toolbar'),
    stage: must(root, '#stage'),
    info: must(root, '#info-rail'),
    infoTitle: must(root, '#info-title'),
    infoRows: must(root, '#info-rows'),
    infoNote: must(root, '#info-note'),
    infoClose: must(root, '#info-close'),
    toolHint: must(root, '#tool-hint'),
    coordReadout: must(root, '#coord-readout'),
    layersButton: must(root, '#layers-btn'),
    layersPanel: must(root, '#layers-panel'),
    layersList: must(root, '#layers-list'),
    layersCount: must(root, '#layers-count'),
    layersClose: must(root, '#layers-close'),
    layersPlates: must(root, '#layers-plates'),
    legend: must(root, '#legend'),
    solarPoint: must(root, '#solar-point'),
    solarDate: must(root, '#solar-date'),
    solarTime: must(root, '#solar-time'),
    solarSlider: must(root, '#solar-slider'),
    solarPlay: must(root, '#solar-play'),
    solarSpeed: must(root, '#solar-speed'),
    solarNow: must(root, '#solar-now'),
    solarLocate: must(root, '#solar-locate'),
    topbarActions: must(root, '.topbar-right'),
    dataBadge: must(root, '#data-badge'),
    mode3d: must(root, '#mode-3d'),
    mode2d: must(root, '#mode-2d'),
    sourceNote: must(root, '#source-note'),
    notice: must(root, '#notice'),
    noticeText: must(root, '#notice-text'),
    noticeClose: must(root, '#notice-close'),
    stageHint: must(root, '#stage-hint'),
  }
}
