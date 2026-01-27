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

    function getVue2Tag(vueInstance) {
      if (!vueInstance || !vueInstance.$vnode) return '';
      return vueInstance.$vnode.tag || '';
    }

    function getVue3Name(instance) {
      if (!instance) return '';
      const type = instance.type;
      if (!type) return '';
      if (typeof type === 'string') return type;
      return type.name || type.__name || type.__file || '';
    }

    let tag = '';
    let parentTag = '';
    if (data.mode === 'vue3') {
      const instance = el && el.__vueParentComponent;
      tag = getVue3Name(instance);
      parentTag = getVue3Name(instance && instance.parent);
    } else {
      const vue = el && el.__vue__;
      tag = getVue2Tag(vue);
      parentTag = getVue2Tag(vue && vue.$parent);
    }

    window.postMessage({
      source: 'style-pick-vue-response',
      requestId: data.requestId,
      tag,
      parentTag
    }, '*');
  }, false);
})();
