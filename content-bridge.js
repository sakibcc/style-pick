// Style Pick - Page Context Bridge (Vue info)

(function() {
  if (window.__stylePickVueBridgeInstalled) return;
  window.__stylePickVueBridgeInstalled = true;
  window.postMessage({ source: 'style-pick-vue-ready' }, '*');

  window.addEventListener('message', function(event) {
    const data = event && event.data;
    if (!data || data.source !== 'style-pick-vue-request') return;

    let el = null;
    if (data.xpath) {
      try {
        const result = document.evaluate(
          data.xpath,
          document,
          null,
          XPathResult.FIRST_ORDERED_NODE_TYPE,
          null
        );
        el = result.singleNodeValue;
      } catch (e) {
        el = null;
      }
    }

    const vue = el && el.__vue__;
    const tag = vue && vue.$vnode && vue.$vnode.tag ? vue.$vnode.tag : '';
    const parentTag = vue && vue.$parent && vue.$parent.$vnode && vue.$parent.$vnode.tag
      ? vue.$parent.$vnode.tag
      : '';

    window.postMessage({
      source: 'style-pick-vue-response',
      requestId: data.requestId,
      tag,
      parentTag
    }, '*');
  }, false);
})();
