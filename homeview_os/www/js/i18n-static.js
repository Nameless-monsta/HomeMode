(function () {
  'use strict';
  var RW = window.RW;
  function walk(node) {
    if (node.nodeType === 3) {
      var raw = node.nodeValue, text = raw.replace(/^\s+|\s+$/g, '');
      if (text) node.nodeValue = raw.replace(text, RW.tr(text));
      return;
    }
    if (node.nodeType !== 1 || /^(SCRIPT|STYLE|CODE|PRE|INPUT|TEXTAREA)$/.test(node.tagName)) return;
    var attrs = ['aria-label', 'placeholder', 'title', 'alt'];
    for (var i = 0; i < attrs.length; i++) { var v = node.getAttribute(attrs[i]); if (v) node.setAttribute(attrs[i], RW.tr(v)); }
    for (var c = node.firstChild; c; c = c.nextSibling) walk(c);
  }
  walk(document.body);
  document.title = RW.tr(document.title);
})();
