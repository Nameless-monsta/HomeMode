/* Local, ES5-compatible UI translation. Only authored UI literals call tr; user content is never scanned. */
(function () {
  'use strict';
  var RW = window.RW = window.RW || {}, supported = { en: true, de: true, fr: true, es: true, it: true };
  function code(v) { if (/^en[-_]gb$/i.test(v)) return 'en-GB'; v = String(v || '').toLowerCase().split(/[-_]/)[0]; return supported[v] === true ? v : null; }
  var match = /(?:^|[?&])lang=([^&#]*)/.exec(location.search || ''), saved = null;
  try { saved = code(localStorage.getItem('rw.language')); } catch (e) {}
  var selected = null;
  try { selected = match && code(decodeURIComponent(match[1])); } catch (e2) {}
  RW.language = selected || saved || code(navigator.language || navigator.userLanguage) || 'en';
  RW.locale = RW.language === 'it' ? 'it-IT' : RW.language === 'es' ? 'es-ES' : RW.language === 'en' ? 'en-US' : RW.language;
  document.documentElement.lang = RW.language === "en" ? RW.locale : RW.language;
  RW.translations = {};
  var index, catalog;
  function key(s) {
    return s.trim().toLowerCase().replace(/…/g,'...').replace(/’/g,"'").replace(/colour/g,'color').replace(/favourite/g,'favorite').replace(/customise/g,'customize').replace(/centre/g,'center');
  }
  function lookup(s) {
    var t = RW.translations;
    if (Object.prototype.hasOwnProperty.call(t,s)) return t[s];
    if (catalog !== t) {
      catalog = t;
      index = Object.create(null);
      Object.keys(t).forEach(function(k) {
        if (k.trim() && !/[<>]/.test(k) && typeof t[k] === 'string') index[key(k)] = t[k].trim();
      });
    }
    var v = index[key(s)];
    return v ? s.replace(/\S[\s\S]*\S|\S/, function(){return v;}) : s;
  }
  RW.tr = function(s) {
    if (typeof s !== 'string' || RW.language === 'en') return s;
    if (!/[<>]|aria-label="/.test(s)) return lookup(s);
    if (Object.prototype.hasOwnProperty.call(RW.translations,s)) return RW.translations[s];
    function safe(v) {
      var out = lookup(v);
      return out === v ? v : out.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    }
    return s.replace(/>([^<>]+)</g,function(_,v){return '>'+safe(v)+'<';})
      .replace(/\b(aria-label|placeholder|title|alt)="([^"]+)"/g,function(_,a,v){return a+'="'+safe(v)+'"';});
  };
  RW.setLanguage = function (value) {
    var lang = code(value) || 'en';
    try { localStorage.setItem('rw.language', lang); } catch (e) {}
    var search = (location.search || '').replace(/([?&])lang=[^&]*/g, '$1').replace(/\?&/g, '?').replace(/&+/g, '&').replace(/[?&]$/, '');
    location.replace(location.pathname + search + (search ? '&' : '?') + 'lang=' + lang + location.hash);
  };
  // Parser-blocking, same-origin catalog: compatible with the app's no-inline-script CSP and iOS 5.
  if (RW.language !== 'en') document.write('<script src="js/locales/' + RW.language + '.js?v=124c"><\/script>');
})();
