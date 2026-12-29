(function () {
  'use strict';
  var RW = window.RW;
  var labels = { en: 'English (US)', 'en-GB': 'English (Great Britain)', de: 'Deutsch', fr: 'Français', es: 'Español (España)', it: 'Italiano' };
  document.addEventListener('keydown', function (event) { var item = event.target; if ((event.keyCode === 13 || event.keyCode === 32) && item && item.getAttribute && item.getAttribute('data-language')) { event.preventDefault(); RW.setLanguage(item.getAttribute('data-language')); } }, false);
  document.addEventListener('change',function(e){var t=e.target;if(t&&t.hasAttribute&&t.hasAttribute('data-week-start')){RW.save('weekStart',t.value==='auto'?null:Number(t.value));location.reload();}});
  RW.registerSettingsPage({
    id: 'language', title: RW.tr('Language & Region'), symbol: 'globe', tint: '#007AFF', group: 2, after: 'display',
    keywords: 'language sprache langue deutsch français english spanish español espanol idioma región italiano lingua zona',
    build: function () {
      var UI = RW.SettingsUI, rows = '', codes = ['en', 'en-GB', 'de', 'fr', 'es', 'it'];
      for (var i = 0; i < codes.length; i++) {
        var c = codes[i];
        rows += (i ? UI.sep() : '') + UI.line(UI.label(labels[c]) + UI.value(c === RW.language ? '✓' : ''), ' data-language="' + c + '" role="button" tabindex="0" aria-label="' + labels[c] + '"');
      }
      var first=RW.load('weekStart',null), opt=[['auto',RW.tr('Use language default')],['0',RW.tr('Sunday')],['1',RW.tr('Monday')]];
      var week=UI.line(UI.label(RW.tr('First day of the week'))+'<select class="hv-sys-select" data-week-start aria-label="'+RW.esc(RW.tr('First day of the week'))+'">'+opt.map(function(o){return '<option value="'+o[0]+'"'+((first===null?'auto':String(first))===o[0]?' selected':'')+'>'+RW.esc(o[1])+'</option>';}).join('')+'</select>');
      return UI.group(null, rows, RW.tr('Language is saved for this display. Device names from Home Assistant stay unchanged.'))+UI.group(null,week,RW.tr('Region and units follow Home Assistant and device settings.'));
    },
    onClick: function (event) { var item = event.target.closest && event.target.closest('[data-language]'); if (!item) return false; RW.setLanguage(item.getAttribute('data-language')); return true; }
  });
})();
