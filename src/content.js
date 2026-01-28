// Style Pick - Content Script

(function() {
  'use strict';

  let isActive = false;
  let highlightedElement = null;
  let selectedElement = null;
  let overlayContainer = null;
  let shadowRoot = null;
  let vueBridgeInjected = false;
  let vueRequestId = 0;
  const vuePendingRequests = new Map();
  let vueBridgeReady = null;
  let vueBridgeReadyResolve = null;
  let vueMode = 'vue2';

  // CSS properties to extract, grouped by category
  const CSS_PROPERTIES = {
    '布局样式': [
      'display', 'position', 'top', 'right', 'bottom', 'left',
      'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
      'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
      'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
      'box-sizing', 'flex', 'flex-direction', 'flex-wrap', 'justify-content',
      'align-items', 'align-content', 'gap', 'grid-template-columns', 'grid-template-rows'
    ],
    '文字样式': [
      'font-family', 'font-size', 'font-weight', 'font-style',
      'color', 'line-height', 'letter-spacing', 'text-align',
      'text-decoration', 'text-transform', 'white-space', 'word-break'
    ],
    '背景样式': [
      'background-color', 'background-image', 'background-size',
      'background-position', 'background-repeat'
    ],
    '边框样式': [
      'border', 'border-width', 'border-style', 'border-color',
      'border-radius', 'box-shadow', 'outline'
    ],
    '其他样式': [
      'opacity', 'z-index', 'overflow', 'overflow-x', 'overflow-y',
      'visibility', 'cursor', 'transform', 'transition'
    ]
  };

  // Default values to filter out
  const DEFAULT_VALUES = {
    'display': 'block',
    'position': 'static',
    'top': 'auto',
    'right': 'auto',
    'bottom': 'auto',
    'left': 'auto',
    'margin': '0px',
    'margin-top': '0px',
    'margin-right': '0px',
    'margin-bottom': '0px',
    'margin-left': '0px',
    'padding': '0px',
    'padding-top': '0px',
    'padding-right': '0px',
    'padding-bottom': '0px',
    'padding-left': '0px',
    'border': '0px none rgb(0, 0, 0)',
    'border-width': '0px',
    'border-style': 'none',
    'border-radius': '0px',
    'box-shadow': 'none',
    'outline': 'none',
    'background-image': 'none',
    'opacity': '1',
    'z-index': 'auto',
    'overflow': 'visible',
    'overflow-x': 'visible',
    'overflow-y': 'visible',
    'visibility': 'visible',
    'cursor': 'auto',
    'transform': 'none',
    'transition': 'all 0s ease 0s',
    'flex': '0 1 auto',
    'flex-direction': 'row',
    'flex-wrap': 'nowrap',
    'justify-content': 'normal',
    'align-items': 'normal',
    'align-content': 'normal',
    'gap': 'normal',
    'grid-template-columns': 'none',
    'grid-template-rows': 'none',
    'text-decoration': 'none solid rgb(0, 0, 0)',
    'text-transform': 'none',
    'white-space': 'normal',
    'word-break': 'normal',
    'letter-spacing': 'normal'
  };

  // Generate XPath for an element
  function getXPath(element) {
    if (element.id) {
      return `//*[@id="${element.id}"]`;
    }

    const parts = [];
    let current = element;

    while (current && current.nodeType === Node.ELEMENT_NODE) {
      let index = 1;
      let sibling = current.previousElementSibling;

      while (sibling) {
        if (sibling.tagName === current.tagName) {
          index++;
        }
        sibling = sibling.previousElementSibling;
      }

      const tagName = current.tagName.toLowerCase();
      const hasMultipleSiblings = current.parentElement &&
        Array.from(current.parentElement.children).filter(c => c.tagName === current.tagName).length > 1;

      if (hasMultipleSiblings) {
        parts.unshift(`${tagName}[${index}]`);
      } else {
        parts.unshift(tagName);
      }

      current = current.parentElement;
    }

    return '/' + parts.join('/');
  }

  // Extract computed CSS styles
  function extractStyles(element) {
    const hadHighlight = element.classList.contains('style-pick-highlight');
    const hadSelected = element.classList.contains('style-pick-selected');

    if (hadHighlight) {
      element.classList.remove('style-pick-highlight');
    }
    if (hadSelected) {
      element.classList.remove('style-pick-selected');
    }

    const computed = window.getComputedStyle(element);
    const styles = {};

    for (const [category, properties] of Object.entries(CSS_PROPERTIES)) {
      const categoryStyles = {};

      for (const prop of properties) {
        const value = computed.getPropertyValue(prop);
        const defaultValue = DEFAULT_VALUES[prop];

        // Filter out default/empty values
        if (value && value !== defaultValue && value !== '' && value !== 'none' && value !== 'normal') {
          categoryStyles[prop] = value;
        }
      }

      if (Object.keys(categoryStyles).length > 0) {
        styles[category] = categoryStyles;
      }
    }

    if (hadHighlight) {
      element.classList.add('style-pick-highlight');
    }
    if (hadSelected) {
      element.classList.add('style-pick-selected');
    }

    return styles;
  }

  // Generate Markdown output for an element
  function generateMarkdown(element, isParent = false, vueInfo = null) {
    const tagName = element.tagName.toLowerCase();
    const xpath = getXPath(element);
    const removedPickClasses = [];
    if (element.classList && element.classList.length > 0) {
      for (const cls of Array.from(element.classList)) {
        if (cls.startsWith('style-pick-')) {
          removedPickClasses.push(cls);
          element.classList.remove(cls);
        }
      }
    }

    const className = element.className && typeof element.className === 'string'
      ? element.className.trim()
      : '';
    const id = element.id || '';
    const inlineStyle = element.getAttribute('style') || '';
    const styles = extractStyles(element);
    if (removedPickClasses.length > 0) {
      for (const cls of removedPickClasses) {
        element.classList.add(cls);
      }
    }

    let md = isParent ? `## 父元素\n` : `## 选中元素\n`;
    md += `- **Tag**: ${tagName}\n`;
    md += `- **XPath**: \`${xpath}\`\n`;

    if (id) {
      md += `- **ID**: ${id}\n`;
    }
    if (className) {
      md += `- **ClassName**: ${className}\n`;
    }
    if (inlineStyle.trim()) {
      md += `- **Style**: \`${inlineStyle.trim()}\`\n`;
    }

    md += '\n';

    if (vueInfo && (vueInfo.tag || vueInfo.parentTag)) {
      md += '### Vuetag\n';
      md += `**已选元素**: ${vueInfo.tag || 'N/A'}\n`;
      md += `**父级组件**: ${vueInfo.parentTag || 'N/A'}\n\n`;
    }

    for (const [category, props] of Object.entries(styles)) {
      md += `### ${category}\n`;
      for (const [prop, value] of Object.entries(props)) {
        md += `- ${prop}: ${value}\n`;
      }
      md += '\n';
    }

    return md;
  }

  // Create the overlay UI
  function createOverlay() {
    if (overlayContainer) return;

    overlayContainer = document.createElement('div');
    overlayContainer.id = 'style-pick-overlay-container';

    shadowRoot = overlayContainer.attachShadow({ mode: 'closed' });

    const styles = document.createElement('style');
    styles.textContent = `
      :host {
        all: initial;
      }
      * {
        box-sizing: border-box;
      }
      .overlay {
        position: fixed;
        bottom: 20px;
        right: 20px;
        width: 400px;
        max-height: 500px;
        background: #fff;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 13px;
        color: #333;
        z-index: 2147483647;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 16px;
        background: linear-gradient(135deg, #4285f4, #1a73e8);
        color: #fff;
        cursor: move;
        user-select: none;
      }
      .header h3 {
        margin: 0;
        font-size: 14px;
        font-weight: 600;
      }
      .header-buttons {
        display: flex;
        gap: 8px;
      }
      .header-btn {
        background: rgba(255, 255, 255, 0.2);
        border: none;
        color: #fff;
        width: 28px;
        height: 28px;
        border-radius: 6px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        transition: background 0.2s;
      }
      .header-btn:hover {
        background: rgba(255, 255, 255, 0.3);
      }
      .content {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
        max-height: 400px;
      }
      .locate {
        display: flex;
        gap: 8px;
        align-items: center;
        margin-bottom: 12px;
      }
      .locate input {
        flex: 1;
        padding: 6px 8px;
        border: 1px solid #e0e0e0;
        border-radius: 6px;
        font-size: 12px;
      }
      .locate button {
        padding: 6px 10px;
        border: none;
        border-radius: 6px;
        background: #1a73e8;
        color: #fff;
        font-size: 12px;
        cursor: pointer;
      }
      .locate button:hover {
        background: #1557b0;
      }
      .locate-tip {
        font-size: 12px;
        color: #999;
        margin-bottom: 12px;
      }
      .markdown {
        white-space: pre-wrap;
        word-break: break-word;
        line-height: 1.6;
      }
      .markdown h2 {
        font-size: 16px;
        font-weight: 600;
        color: #1a73e8;
        margin: 0 0 12px 0;
        padding-bottom: 8px;
        border-bottom: 2px solid #e8f0fe;
      }
      .markdown h3 {
        font-size: 13px;
        font-weight: 600;
        color: #5f6368;
        margin: 16px 0 8px 0;
      }
      .markdown ul {
        margin: 0;
        padding-left: 0;
        list-style: none;
      }
      .markdown li {
        padding: 4px 0;
        border-bottom: 1px solid #f1f3f4;
      }
      .markdown li:last-child {
        border-bottom: none;
      }
      .markdown code {
        background: #f1f3f4;
        padding: 2px 6px;
        border-radius: 4px;
        font-family: 'SF Mono', Monaco, monospace;
        font-size: 12px;
      }
      .markdown strong {
        color: #202124;
      }
      hr {
        border: none;
        border-top: 2px solid #e8f0fe;
        margin: 16px 0;
      }
      .empty {
        color: #999;
        text-align: center;
        padding: 40px 20px;
      }
      .footer {
        padding: 12px 16px;
        border-top: 1px solid #e8f0fe;
        display: flex;
        gap: 8px;
      }
      .footer-btn {
        flex: 1;
        padding: 8px 16px;
        border: none;
        border-radius: 6px;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.2s;
      }
      .copy-btn {
        background: #1a73e8;
        color: #fff;
      }
      .copy-btn:hover {
        background: #1557b0;
      }
      .copy-btn.copied {
        background: #34a853;
      }
      .clear-btn {
        background: #f1f3f4;
        color: #5f6368;
      }
      .clear-btn:hover {
        background: #e8eaed;
      }
      .download-wrap {
        position: relative;
        flex: 1;
      }
      .download-wrap .footer-btn {
        width: 100%;
      }
      .download-btn {
        background: #f1f3f4;
        color: #202124;
      }
      .download-btn:hover {
        background: #e8eaed;
      }
      .download-menu {
        position: absolute;
        left: 0;
        right: 0;
        bottom: calc(100% + 6px);
        background: #fff;
        border: 1px solid #e0e0e0;
        border-radius: 6px;
        box-shadow: 0 6px 14px rgba(0, 0, 0, 0.12);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        z-index: 1;
      }
      .download-item {
        padding: 8px 10px;
        font-size: 12px;
        color: #202124;
        background: #fff;
        border: none;
        text-align: left;
        cursor: pointer;
      }
      .download-item:hover {
        background: #f1f3f4;
      }
      .hidden {
        display: none;
      }
    `;

    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.innerHTML = `
      <div class="header">
        <h3>Style Pick</h3>
        <div class="header-buttons">
          <button class="header-btn copy-btn-header" title="Copy">📋</button>
          <button class="header-btn close-btn" title="Close">✕</button>
        </div>
      </div>
      <div class="content">
        <div class="locate">
          <input class="xpath-input" type="text" placeholder='XPath 例如: //*[@id="app"]/div[1]' />
          <button class="xpath-btn">定位</button>
        </div>
        <div class="locate-tip">输入 XPath 后点击定位</div>
        <div class="markdown"></div>
        <div class="empty">Click an element to extract its styles</div>
      </div>
      <div class="footer">
        <button class="footer-btn copy-btn">Copy Markdown</button>
        <div class="download-wrap">
          <button class="footer-btn download-btn">Download</button>
          <div class="download-menu hidden">
            <button class="download-item" data-file="workflow.md">workflow.md</button>
            <button class="download-item" data-file="SKILL.md">SKILL.md</button>
          </div>
        </div>
        <button class="footer-btn clear-btn">Clear</button>
      </div>
    `;

    shadowRoot.appendChild(styles);
    shadowRoot.appendChild(overlay);
    document.body.appendChild(overlayContainer);

    // Dragging functionality
    const header = overlay.querySelector('.header');
    let isDragging = false;
    let dragOffset = { x: 0, y: 0 };

    header.addEventListener('mousedown', (e) => {
      if (e.target.closest('.header-btn')) return;
      isDragging = true;
      const rect = overlay.getBoundingClientRect();
      dragOffset.x = e.clientX - rect.left;
      dragOffset.y = e.clientY - rect.top;
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const x = e.clientX - dragOffset.x;
      const y = e.clientY - dragOffset.y;
      overlay.style.left = `${x}px`;
      overlay.style.top = `${y}px`;
      overlay.style.right = 'auto';
      overlay.style.bottom = 'auto';
    });

    document.addEventListener('mouseup', () => {
      isDragging = false;
    });

    // Button handlers
    const closeBtn = overlay.querySelector('.close-btn');
    closeBtn.addEventListener('click', () => {
      deactivate();
    });

    const copyBtnHeader = overlay.querySelector('.copy-btn-header');
    const copyBtnFooter = overlay.querySelector('.copy-btn');
    const downloadBtn = overlay.querySelector('.download-btn');
    const downloadMenu = overlay.querySelector('.download-menu');
    const downloadItems = Array.from(overlay.querySelectorAll('.download-item'));

    const copyHandler = () => {
      const markdown = overlay.querySelector('.markdown').dataset.raw || '';
      if (markdown) {
        navigator.clipboard.writeText(markdown).then(() => {
          copyBtnFooter.textContent = 'Copied!';
          copyBtnFooter.classList.add('copied');
          setTimeout(() => {
            copyBtnFooter.textContent = 'Copy Markdown';
            copyBtnFooter.classList.remove('copied');
          }, 2000);
        });
      }
    };

    copyBtnHeader.addEventListener('click', copyHandler);
    copyBtnFooter.addEventListener('click', copyHandler);

    function setDownloadMenuOpen(isOpen) {
      downloadMenu.classList.toggle('hidden', !isOpen);
    }

    async function downloadPromptFile(fileName) {
      const fileMap = {
        'workflow.md': 'src/prompt/workflow.md',
        'SKILL.md': 'src/prompt/skill.md'
      };
      const filePath = fileMap[fileName];
      if (!filePath) return;
      try {
        const response = await fetch(chrome.runtime.getURL(filePath));
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
        URL.revokeObjectURL(url);
      } catch (e) {
        // Ignore download failures silently.
      }
    }

    downloadBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = downloadMenu.classList.contains('hidden');
      setDownloadMenuOpen(isHidden);
    });

    downloadItems.forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const fileName = item.dataset.file;
        if (fileName) {
          downloadPromptFile(fileName);
        }
        setDownloadMenuOpen(false);
      });
    });

    document.addEventListener('click', (e) => {
      if (downloadMenu.classList.contains('hidden')) return;
      const path = e.composedPath ? e.composedPath() : [];
      if (!path.includes(downloadBtn) && !path.includes(downloadMenu)) {
        setDownloadMenuOpen(false);
      }
    });

    const clearBtn = overlay.querySelector('.clear-btn');
    clearBtn.addEventListener('click', () => {
      clearSelection();
    });

    const xpathInput = overlay.querySelector('.xpath-input');
    const xpathBtn = overlay.querySelector('.xpath-btn');
    const locateTip = overlay.querySelector('.locate-tip');
    xpathBtn.addEventListener('click', async () => {
      const xpath = xpathInput.value.trim();
      if (!xpath) {
        locateTip.textContent = '请输入 XPath';
        return;
      }
      const result = await locateByXPath(xpath);
      locateTip.textContent = result.ok ? '已定位' : (result.error || '定位失败');
    });

    return shadowRoot;
  }

  // Update overlay content
  function updateOverlay(markdown) {
    if (!overlayContainer || !shadowRoot) return;

    const markdownEl = shadowRoot.querySelector('.markdown');
    const emptyEl = shadowRoot.querySelector('.empty');

    if (markdown) {
      markdownEl.dataset.raw = markdown;
      markdownEl.innerHTML = renderMarkdown(markdown);
      markdownEl.style.display = 'block';
      emptyEl.style.display = 'none';
    } else {
      markdownEl.dataset.raw = '';
      markdownEl.innerHTML = '';
      markdownEl.style.display = 'none';
      emptyEl.style.display = 'block';
    }
  }

  // Simple Markdown to HTML renderer
  function renderMarkdown(md) {
    return md
      .replace(/^## (.+)$/gm, '<h2>$1</h2>')
      .replace(/^### (.+)$/gm, '<h3>$1</h3>')
      .replace(/^\*\*(.+?)\*\*:\s*(.+)$/gm, '<p><strong>$1</strong>: $2</p>')
      .replace(/^- \*\*(.+?)\*\*: (.+)$/gm, '<ul><li><strong>$1</strong>: $2</li></ul>')
      .replace(/^- (.+)$/gm, '<ul><li>$1</li></ul>')
      .replace(/<\/ul>\n<ul>/g, '')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/^---$/gm, '<hr>')
      .replace(/\n\n/g, '\n');
  }

  function ensureVueBridgeInjected() {
    if (vueBridgeInjected) return;
    vueBridgeInjected = true;
    vueBridgeReady = new Promise((resolve) => {
      vueBridgeReadyResolve = resolve;
    });

    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('src/content-bridge.js');
    script.onload = () => script.remove();
    (document.head || document.documentElement).appendChild(script);
  }

  async function getVueInfo(element) {
    if (!element) {
      return Promise.resolve({ tag: '', parentTag: '' });
    }

    ensureVueBridgeInjected();
    if (vueBridgeReady) {
      await Promise.race([
        vueBridgeReady,
        new Promise((resolve) => setTimeout(resolve, 200))
      ]);
    }

    const xpath = getXPath(element);
    const requestId = ++vueRequestId;

    return new Promise((resolve) => {
      const timeoutId = setTimeout(() => {
        vuePendingRequests.delete(requestId);
        resolve({ tag: '', parentTag: '' });
      }, 200);

      vuePendingRequests.set(requestId, { resolve, timeoutId });
      window.postMessage({
        source: 'style-pick-vue-request',
        requestId,
        xpath,
        mode: vueMode
      }, '*');
    });
  }

  window.addEventListener('message', (event) => {
    const data = event && event.data;
    if (data && data.source === 'style-pick-vue-ready') {
      if (vueBridgeReadyResolve) {
        vueBridgeReadyResolve();
        vueBridgeReadyResolve = null;
      }
      return;
    }
    if (!data || data.source !== 'style-pick-vue-response') return;

    const pending = vuePendingRequests.get(data.requestId);
    if (!pending) return;

    clearTimeout(pending.timeoutId);
    vuePendingRequests.delete(data.requestId);
    pending.resolve({
      tag: data.tag || '',
      parentTag: data.parentTag || ''
    });
  });

  // Remove overlay
  function removeOverlay() {
    if (overlayContainer) {
      overlayContainer.remove();
      overlayContainer = null;
      shadowRoot = null;
    }
  }

  // Clear selection
  function clearSelection() {
    if (selectedElement) {
      selectedElement.classList.remove('style-pick-selected');
      selectedElement = null;
    }
    updateOverlay('');
  }

  async function locateByXPath(xpath) {
    let element = null;
    try {
      const result = document.evaluate(
        xpath,
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null
      );
      element = result.singleNodeValue;
    } catch (e) {
      return { ok: false, error: 'XPath 无效' };
    }

    if (!element || element.nodeType !== Node.ELEMENT_NODE) {
      return { ok: false, error: '未找到元素' };
    }

    if (!overlayContainer) {
      createOverlay();
    }

    if (highlightedElement) {
      highlightedElement.classList.remove('style-pick-highlight');
      highlightedElement = null;
    }

    if (selectedElement) {
      selectedElement.classList.remove('style-pick-selected');
    }

    selectedElement = element;
    selectedElement.classList.add('style-pick-selected');

    const parent = selectedElement.parentElement;
    const selectedVueInfo = await getVueInfo(selectedElement);

    let markdown = generateMarkdown(selectedElement, false, selectedVueInfo);

    if (parent && parent !== document.body && parent !== document.documentElement) {
      markdown += '---\n\n';
      markdown += generateMarkdown(parent, true);
    }

    updateOverlay(markdown);
    return { ok: true };
  }

  // Mouse move handler for highlighting
  function handleMouseMove(e) {
    if (!isActive) return;

    const target = e.target;

    // Ignore our own overlay
    if (target.closest('#style-pick-overlay-container')) return;

    if (highlightedElement && highlightedElement !== target) {
      highlightedElement.classList.remove('style-pick-highlight');
    }

    if (target !== selectedElement) {
      target.classList.add('style-pick-highlight');
      highlightedElement = target;
    }
  }

  // Click handler for selection
  async function handleClick(e) {
    if (!isActive) return;

    const target = e.target;

    // Ignore our own overlay
    if (target.closest('#style-pick-overlay-container')) return;

    e.preventDefault();
    e.stopPropagation();

    // Clear previous highlight
    if (highlightedElement) {
      highlightedElement.classList.remove('style-pick-highlight');
      highlightedElement = null;
    }

    // Clear previous selection
    if (selectedElement) {
      selectedElement.classList.remove('style-pick-selected');
    }

    // Set new selection
    selectedElement = target;
    selectedElement.classList.add('style-pick-selected');

    // Generate markdown
    const parent = selectedElement.parentElement;
    const selectedVueInfo = await getVueInfo(selectedElement);

    let markdown = generateMarkdown(selectedElement, false, selectedVueInfo);

    // Add parent element info
    if (parent && parent !== document.body && parent !== document.documentElement) {
      markdown += '---\n\n';
      markdown += generateMarkdown(parent, true);
    }

    updateOverlay(markdown);
  }

  // Activate picking mode
  function activate() {
    if (isActive) return;

    isActive = true;
    createOverlay();
    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('click', handleClick, true);
  }

  // Deactivate picking mode
  function deactivate() {
    if (!isActive) return;

    isActive = false;

    if (highlightedElement) {
      highlightedElement.classList.remove('style-pick-highlight');
      highlightedElement = null;
    }

    if (selectedElement) {
      selectedElement.classList.remove('style-pick-selected');
      selectedElement = null;
    }

    removeOverlay();
    document.removeEventListener('mousemove', handleMouseMove, true);
    document.removeEventListener('click', handleClick, true);
  }

  // Listen for messages from popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'toggle') {
      if (isActive) {
        deactivate();
      } else {
        activate();
      }
      sendResponse({ isActive });
    } else if (message.action === 'setVueMode') {
      vueMode = message.vueMode === 'vue3' ? 'vue3' : 'vue2';
      sendResponse({ vueMode });
    } else if (message.action === 'locateXpath') {
      locateByXPath(message.xpath).then(sendResponse);
    } else if (message.action === 'getStatus') {
      sendResponse({ isActive });
    }
    return true;
  });

  chrome.storage.sync.get('vueMode', (data) => {
    if (data && data.vueMode) {
      vueMode = data.vueMode === 'vue3' ? 'vue3' : 'vue2';
    }
  });
})();
