/* 4.2.16 内置插件库：玩家可在「插件」页一键安装，也可以在卡片里改配置。
   每个插件都是普通 PhiraTool.registerPlugin({...}) 脚本，可继续手动修改/导出分享。 */
window.PHIRA_PLUGIN_PRESETS = [
  {
    key: 'drum', btnId: 'pluginDemo1', name: '鼓点加强', file: '内置-鼓点加强.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'demo-drum-fill', name: '鼓点加强', version: '1.0.0', author: 'PhiraTool',
  description: 'IN/AT 谱每隔几拍在强拍后补一个黄键 Drag，让鼓点更密（最多补充原物量的 10%）。',
  config: [{ key: 'pct', label: '补键比例（%）', type: 'number', default: 8, min: 0, max: 25, step: 1 }],
  hooks: {
    'notes:after': function (notes, ctx) {
      if (!ctx || (ctx.diff !== 'IN' && ctx.diff !== 'AT')) return notes;
      var pct = Math.max(0, Math.min(25, +ctx.api.config('pct') || 8));
      var real = notes.filter(function (n) { return n && !n.isFake; });
      var maxAdd = Math.floor(real.length * pct / 100);
      if (maxAdd <= 0) return notes;
      var out = notes.slice(), added = 0;
      for (var i = 0; i < real.length && added < maxAdd; i++) {
        if (i % 6 !== 2) continue;
        var n = real[i];
        if (!n || n.type === 2 || n.type === 3) continue;
        var nb = Math.round((n.beat + 0.25) * 100) / 100;
        var dup = real.some(function (m) { return Math.abs(m.beat - nb) < 0.03 && m.line === n.line && Math.abs(m.x - n.x) < 150; });
        if (dup) continue;
        out.push({ line: n.line, type: 4, beat: nb, holdEnd: nb, x: n.x, speed: n.speed, size: n.size, yOffset: 0, alpha: 255, above: 1, isFake: 0 });
        added++;
      }
      return out;
    }
  }
});`
  },
  {
    key: 'melody', btnId: 'pluginDemo2', name: '高难旋律改黄键', file: '内置-旋律改黄键.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'demo-melody-drag', name: '高难旋律改黄键', version: '1.0.0', author: 'PhiraTool',
  description: '把 IN/AT 谱中一部分 Tap 改成黄键 Drag，适合旋律密集的段落降点击压力。',
  config: [{ key: 'every', label: '每隔几个 Tap 改一个黄键', type: 'number', default: 3, min: 2, max: 8, step: 1 }],
  hooks: {
    'notes:after': function (notes, ctx) {
      if (!ctx || (ctx.diff !== 'IN' && ctx.diff !== 'AT')) return notes;
      var ev = Math.max(2, Math.min(8, Math.round(+ctx.api.config('every') || 3)));
      var c = 0;
      notes.forEach(function (n) {
        if (!n || n.isFake || n.type !== 1) return;
        c++;
        if (c % ev === 0) n.type = 4;
      });
      return notes;
    }
  }
});`
  },
  {
    key: 'charter', name: '自动署名', file: '内置-自动署名.js',
    code: String.raw`function ptAutoMetaOn(v) { return !(v === false || v === 0 || v === '0' || v === 'false' || v === 'off'); }
function ptAutoMetaApply(ctx, isExport, rpe) {
  if (!ctx || !ctx.state || !ctx.state.meta) return;
  var api = ctx.api || {};
  var cfg = function (k) { try { return api.config ? api.config(k) : undefined; } catch (e) { return undefined; } };
  var when = String(cfg('when') || 'both');
  if (when === 'audio' && isExport) return;
  if (when === 'export' && !isExport) return;
  var only = cfg('onlyEmpty');
  if (only === undefined || only === null) only = true; else only = ptAutoMetaOn(only);
  var meta = ctx.state.meta;
  var changed = [];
  var blank = function (v) { v = String(v == null ? '' : v).trim(); return !v || /^(unknown|未知|untitled|未命名|使用phiratool)$/i.test(v) || /(?:^|\s)Lv\.?\s*0$/i.test(v); };
  var put = function (jsKey, rpeKey, value, label, force) {
    if (force || !only || blank(meta[jsKey])) {
      if (meta[jsKey] !== value) { meta[jsKey] = value; changed.push(label); }
    }
    if (isExport && rpe && rpe.META && rpeKey && meta[jsKey] != null && String(meta[jsKey]).trim() !== '') rpe.META[rpeKey] = meta[jsKey];
    if (isExport && rpe && jsKey === 'offset') rpe.offset = Math.round(+meta.offset || 0);
  };
  var charter = String(cfg('charter') == null ? '' : cfg('charter')).trim();
  if (charter) put('charter', 'charter', charter, '谱师', false);
  var composer = String(cfg('composer') == null ? '' : cfg('composer')).trim();
  if (composer) put('composer', 'composer', composer, '曲师', false);
  var name = String(cfg('name') == null ? '' : cfg('name')).trim();
  if (name) put('name', 'name', name, '曲名', false);
  var illustrator = String(cfg('illustrator') == null ? '' : cfg('illustrator')).trim();
  if (illustrator) put('illustrator', 'illustrator', illustrator, '曲绘', false);
  var level = String(cfg('level') == null ? '' : cfg('level')).trim();
  if (level) put('level', 'level', level, '等级', false);
  var diff = +(cfg('difficulty') || 0);
  if (diff > 0) {
    if (!only || !(+meta.difficulty > 0)) {
      if (meta.difficulty !== diff) { meta.difficulty = diff; changed.push('难度'); }
    }
    if (isExport && rpe && rpe.META) rpe.META.difficulty = meta.difficulty;
  }
  var offset = +(cfg('offset') || 0);
  if (offset) {
    if (!only || !(+meta.offset)) {
      if (+meta.offset !== offset) { meta.offset = offset; changed.push('偏移'); }
    }
  }
  if (isExport && rpe) {
    var finalOffset = Math.round(+meta.offset || 0);
    rpe.offset = finalOffset;
    if (rpe.META) rpe.META.offset = finalOffset;
  }
  var tip = String(cfg('tip') == null ? '' : cfg('tip')).trim();
  if (tip) put('tip', 'tip', tip, '提示', false);
  var bgDim = +(cfg('bgDim') == null ? -1 : cfg('bgDim'));
  if (bgDim >= 0 && bgDim <= 1 && +meta.bgDim !== bgDim) { meta.bgDim = bgDim; changed.push('背景暗度'); }
  if (changed.length) {
    try { if (api.redraw) api.redraw(); } catch (e) { }
    if (!isExport) { try { if (api.toast) api.toast('已更新谱面信息：' + changed.join('、')); } catch (e2) { } }
  }
}
PhiraTool.registerPlugin({
  id: 'auto-charter', name: '自动署名', version: '2.0.0', author: 'PhiraTool',
  description: '导入音频或导出前，自动填写/修改任意谱面信息：谱师、曲师、曲名、曲绘、等级、难度、偏移、提示、背景暗度；可只补空白，也可强制覆盖。',
  config: [
    { key: 'onlyEmpty', label: '仅在空白/Unknown 时填写（取消=总是覆盖）', type: 'checkbox', default: true },
    { key: 'charter', label: '谱师 charter', type: 'text', default: 'PhiraTool' },
    { key: 'composer', label: '曲师 composer', type: 'text', default: '' },
    { key: 'name', label: '曲名 name（留空不改）', type: 'text', default: '' },
    { key: 'illustrator', label: '曲绘 illustrator', type: 'text', default: '' },
    { key: 'level', label: '等级 level（如 IN Lv.13）', type: 'text', default: '' },
    { key: 'difficulty', label: '难度数值 0~20（0=不改）', type: 'number', default: 0, min: 0, max: 20, step: 0.1 },
    { key: 'offset', label: '谱面偏移 ms（0=不改）', type: 'number', default: 0, min: -10000, max: 10000, step: 1 },
    { key: 'tip', label: '谱面提示 tip', type: 'text', default: '' },
    { key: 'bgDim', label: '背景暗度 0~1（-1=不改）', type: 'number', default: -1, min: -1, max: 1, step: 0.05 },
    { key: 'when', label: '应用时机', type: 'select', default: 'both', options: [ { label: '导入音频 + 导出前', value: 'both' }, { label: '仅导入音频时', value: 'audio' }, { label: '仅导出前', value: 'export' } ] }
  ],
  hooks: {
    'audio:loaded': function (info, ctx) { ptAutoMetaApply(ctx, false, null); },
    'chart:beforeExport': function (rpe, ctx) { ptAutoMetaApply(ctx, true, rpe); return rpe; }
  }
});`
  },
  {
    key: 'safe', name: '落点收边（防卡边）', file: '内置-落点收边.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'safe-margin', name: '落点收边（防卡边）', version: '1.0.0', author: 'PhiraTool',
  description: '把所有真音符的横向落点按比例向中间收拢，避免音符卡在屏幕左右极限。',
  config: [{ key: 'percent', label: '横向范围（%）', type: 'number', default: 88, min: 50, max: 100, step: 1 }],
  hooks: {
    'notes:after': function (notes, ctx) {
      var p = Math.max(50, Math.min(100, +ctx.api.config('percent') || 88)) / 100;
      return (notes || []).map(function (n) {
        if (!n || n.isFake) return n;
        var o = Object.assign({}, n);
        o.x = (+n.x || 0) * p;
        return o;
      });
    }
  }
});`
  },
  {
    key: 'speed', name: '整体流速微调', file: '内置-流速微调.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'speed-tune', name: '整体流速微调', version: '1.0.0', author: 'PhiraTool',
  description: '生成后把所有音符的流速乘以一个倍率：想更慢就 <1，想更快就 >1。',
  config: [{ key: 'factor', label: '流速倍率', type: 'number', default: 1.08, min: 0.6, max: 1.5, step: 0.01 }],
  hooks: {
    'notes:after': function (notes, ctx) {
      var f = Math.max(0.6, Math.min(1.5, +ctx.api.config('factor') || 1));
      return (notes || []).map(function (n) {
        if (!n) return n;
        var o = Object.assign({}, n);
        o.speed = Math.max(0.1, (+n.speed || 1) * f);
        return o;
      });
    }
  }
});`
  },
  {
    key: 'fakeclean', name: '清除假音符', file: '内置-清除假音符.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'fake-clean', name: '清除假音符', version: '1.0.0', author: 'PhiraTool',
  description: '生成后自动删除所有假音符（包括刚生成的假音符），让谱面更干净、只保留真音符。',
  hooks: {
    'notes:after': function (notes) {
      return (notes || []).filter(function (n) { return n && !n.isFake; });
    }
  }
});`
  },
  {
    key: 'mirror', name: '谱面镜像', file: '内置-谱面镜像.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'chart-mirror', name: '谱面镜像', version: '1.0.0', author: 'PhiraTool',
  description: '生成后把所有真音符左右镜像（x 取反），适合给同一首曲子做镜像差分。',
  hooks: {
    'notes:after': function (notes) {
      return (notes || []).map(function (n) {
        if (!n || n.isFake) return n;
        var o = Object.assign({}, n);
        o.x = -(+n.x || 0);
        return o;
      });
    }
  }
});`
  },
  {
    key: 'holdtrim', name: '长条缩短', file: '内置-长条缩短.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'hold-trim', name: '长条缩短', version: '1.0.0', author: 'PhiraTool',
  description: '把 Hold 长条的长度按比例缩放，手忙时更好接；超过 100% 则会加长。',
  config: [{ key: 'percent', label: '长条长度（%）', type: 'number', default: 75, min: 30, max: 120, step: 5 }],
  hooks: {
    'notes:after': function (notes, ctx) {
      var p = Math.max(30, Math.min(120, +ctx.api.config('percent') || 75)) / 100;
      return (notes || []).map(function (n) {
        if (!n || n.type !== 2) return n;
        var o = Object.assign({}, n);
        var dur = Math.max(0.15, (+n.holdEnd - +n.beat) * p);
        o.holdEnd = (+n.beat) + dur;
        return o;
      });
    }
  }
});`
  }
,
  {
    key: 'funswap', name: '点击滑动互换', file: '内置-点击滑动互换.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'fun-tap-flick-swap', name: '点击滑动互换', version: '1.0.0', author: 'PhiraTool',
  description: '把所有 Tap 和 Flick 对调，蓝键变滑动、滑动变蓝键，长条和黄键不变，给谱面换一种手感。',
  hooks: {
    'notes:after': function (notes) {
      return (notes || []).map(function (n) {
        if (!n) return n;
        var o = Object.assign({}, n);
        if (o.type === 1) o.type = 3;
        else if (o.type === 3) o.type = 1;
        return o;
      });
    }
  }
});`
  },
  {
    key: 'funsize', name: '音符大小变变变', file: '内置-音符大小变变变.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'fun-note-size', name: '音符大小变变变', version: '1.0.0', author: 'PhiraTool',
  description: '把所有音符按倍率放大或缩小，做迷你音符或超大音符整活；长条也会一起变粗变大。',
  config: [{ key: 'factor', label: '音符大小倍率', type: 'number', default: 1.25, min: 0.5, max: 2, step: 0.05 }],
  hooks: {
    'notes:after': function (notes, ctx) {
      var f = Math.max(0.5, Math.min(2, +(ctx.api.config('factor') || 1.25)));
      return (notes || []).map(function (n) {
        if (!n) return n;
        var o = Object.assign({}, n);
        o.size = Math.max(0.4, Math.min(2.5, (+n.size || 1) * f));
        return o;
      });
    }
  }
});`
  },
  {
    key: 'funreverse', name: '时间倒流（谱面倒放）', file: '内置-时间倒流.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'fun-time-reverse', name: '时间倒流（谱面倒放）', version: '1.0.0', author: 'PhiraTool',
  description: '把整张谱面按时间镜像倒放：结尾变开头、开头变结尾，位置不变、顺序全反，纯属整活玩法。',
  hooks: {
    'notes:after': function (notes) {
      var list = (notes || []).filter(function (n) { return n && typeof n === 'object' && isFinite(+n.beat); });
      if (!list.length) return notes;
      var end = 0;
      list.forEach(function (n) {
        var b = +n.beat || 0, e = Math.max(b, +n.holdEnd || b);
        if (b > end) end = b;
        if (e > end) end = e;
      });
      if (!(end > 0)) return notes;
      var out = list.map(function (n) {
        var o = Object.assign({}, n);
        var b = +n.beat || 0, e = Math.max(b, +n.holdEnd || b);
        o.beat = Math.round((end - e) * 1000) / 1000;
        if (o.type === 2) o.holdEnd = Math.round((end - b) * 1000) / 1000;
        else o.holdEnd = o.beat;
        if (o._embed) { delete o._embed; delete o._holdAt; delete o._holdLine; delete o._sus; delete o._rel; }
        return o;
      }).sort(function (a, b) { return a.beat - b.beat || (+a.x || 0) - (+b.x || 0); });
      return out;
    }
  }
});`
  },
  {
    key: 'funrandomx', name: '随机手位挑战', file: '内置-随机手位挑战.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'fun-random-x', name: '随机手位挑战', version: '1.0.0', author: 'PhiraTool',
  description: '把每个音符的横向位置随机偏移，节奏不变但每次执行都换一种手位，适合刷图整活；长条内嵌黄键会自动跟随长条。',
  config: [{ key: 'spread', label: '随机偏移幅度（%）', type: 'number', default: 60, min: 10, max: 100, step: 5 }],
  hooks: {
    'notes:after': function (notes, ctx) {
      var api = ctx && ctx.api;
      var pct = Math.max(10, Math.min(100, +(api && api.config ? api.config('spread') : 60) || 60));
      var lim = 420 * pct / 100;
      var run = 1;
      try { run = (+api.storage.get('run', 0) || 0) + 1; api.storage.set('run', run); } catch (e) { run = 1; }
      var seed = (Math.imul ? Math.imul(run, 9176) : run * 9176) + 20261219;
      var s = seed >>> 0;
      function rnd() { s = (Math.imul ? Math.imul(s, 1664525) : s * 1664525) + 1013904223 >>> 0; return s / 4294967296; }
      var list = (notes || []).map(function (n) {
        if (!n) return n;
        var o = Object.assign({}, n);
        if (o._embed) return o;
        var x = (+n.x || 0) + (rnd() * 2 - 1) * lim;
        o.x = Math.round(Math.max(-420, Math.min(420, x)) * 1000) / 1000;
        return o;
      });
      list.forEach(function (n) {
        if (!n || !n._embed) return;
        var h = list.filter(function (m) { return m && m.type === 2 && !m._embed && m.line === n._holdLine && Math.abs((+m.beat || 0) - (n._holdAt || 0)) < 0.03; })[0];
        if (h) n.x = h.x;
      });
      return list;
    }
  }
});`
  },
  {
    key: 'funfake', name: '观赏模式（假键比例）', file: '内置-观赏模式.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'fun-fake-mode', name: '观赏模式（假键比例）', version: '1.0.0', author: 'PhiraTool',
  description: '把指定比例的真音符变成假音符：100% 就是全观赏谱，只留视觉效果不参与判定；每次执行随机换一批，关掉插件或重新生成谱面即可恢复。',
  config: [{ key: 'percent', label: '转为假音符的比例（%）', type: 'number', default: 100, min: 5, max: 100, step: 5 }],
  hooks: {
    'notes:after': function (notes, ctx) {
      var api = ctx && ctx.api;
      var pct = Math.max(5, Math.min(100, +(api && api.config ? api.config('percent') : 100) || 100));
      var run = 1;
      try { run = (+api.storage.get('run', 0) || 0) + 1; api.storage.set('run', run); } catch (e) { run = 1; }
      var s = (run * 7919 + 8801) >>> 0;
      function rnd() { s = ((Math.imul ? Math.imul(s, 1664525) : s * 1664525) + 1013904223) >>> 0; return s / 4294967296; }
      return (notes || []).map(function (n) {
        if (!n) return n;
        var o = Object.assign({}, n);
        if (pct >= 100) o.isFake = 1;
        else if (!o.isFake && rnd() < pct / 100) o.isFake = 1;
        return o;
      });
    }
  }
});`
  },
  {
    key: 'funroulette', name: '音符类型轮盘', file: '内置-音符类型轮盘.js',
    code: String.raw`PhiraTool.registerPlugin({
  id: 'fun-note-roulette', name: '音符类型轮盘', version: '1.0.0', author: 'PhiraTool',
  description: '把 Tap / 黄键 Drag / Flick 随机重新分配，长条和假音符保持不变；每次执行都会转出新组合。',
  hooks: {
    'notes:after': function (notes, ctx) {
      var api = ctx && ctx.api;
      var run = 1;
      try { run = (+api.storage.get('run', 0) || 0) + 1; api.storage.set('run', run); } catch (e) { run = 1; }
      var s = (run * 3571 + 4242) >>> 0;
      function rnd() { s = ((Math.imul ? Math.imul(s, 1103515245) : s * 1103515245) + 12345) >>> 0; return s / 4294967296; }
      var pool = [1, 4, 3];
      return (notes || []).map(function (n) {
        if (!n || n.isFake) return n;
        if (n.type === 2) return n;
        var o = Object.assign({}, n);
        o.type = pool[Math.floor(rnd() * pool.length)];
        o.holdEnd = o.beat;
        return o;
      });
    }
  }
});`
  }
  ,
  {
    key: 'funmismatch', name: '按键不对应（整活）', file: '内置-按键不对应.js',
    code: String.raw`function ptMisReadCfg(api) {
  var target = +((api && api.config('target')) || 2);
  if (target !== 2 && target !== 3 && target !== 4) target = 2;
  var beats = +((api && api.config('holdBeats')) || 1);
  if (!isFinite(beats)) beats = 1;
  beats = Math.max(0.25, Math.min(8, beats));
  var hv = api && api.config('hideReal');
  var hide = !(hv === false || hv === 0 || hv === '0' || hv === 'false' || hv === 'off');
  return { target: target, beats: beats, hide: hide };
}
function ptMisNewId() {
  return 'kp-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36);
}
function ptMisMakePair(n, cfg) {
  var pid = ptMisNewId();
  var real = Object.assign({}, n, {
    type: cfg.target, isFake: 0, alpha: cfg.hide ? 0 : (n.alpha == null ? 255 : n.alpha),
    holdEnd: cfg.target === 2 ? (+n.beat || 0) + cfg.beats : (+n.beat || 0),
    _pairId: pid, _pairRole: 'real'
  });
  var visual = Object.assign({}, n, {
    type: 1, isFake: 1, alpha: 255, holdEnd: (+n.beat || 0),
    _pairId: pid, _pairRole: 'visual', _pairFake: 1, _forceFake: 1
  });
  return [real, visual];
}
function ptMisSync(api, showToast) {
  var st = api && api.state;
  if (!st || !Array.isArray(st.notes) || !st.notes.length) return 0;
  var cfg = ptMisReadCfg(api);
  var notes = st.notes;
  var added = 0;
  var selObj = st.sel >= 0 ? notes[st.sel] : null;
  for (var i = 0; i < notes.length; i++) {
    var n = notes[i];
    if (!n || n.isFake || +n.type !== 1 || n._pairId) continue;
    var pid = ptMisNewId();
    var b = +n.beat || 0;
    n.type = cfg.target;
    n.holdEnd = cfg.target === 2 ? b + cfg.beats : b;
    if (cfg.hide) n.alpha = 0;
    n._pairId = pid; n._pairRole = 'real';
    var visual = Object.assign({}, n, {
      type: 1, isFake: 1, alpha: 255, holdEnd: b,
      _pairId: pid, _pairRole: 'visual', _pairFake: 1, _forceFake: 1
    });
    notes.splice(i + 1, 0, visual);
    i++;
    added++;
  }
  if (added) {
    if (selObj) {
      var ni = notes.indexOf(selObj);
      if (ni >= 0) {
        var nx = notes[ni + 1];
        if (nx && nx._pairId === selObj._pairId && nx._pairRole === 'visual') st.sel = ni + 1;
        else st.sel = ni;
      }
    }
    try { api.redraw(); } catch (e) { }
    if (showToast) { try { api.toast('按键不对应：已自动转换 ' + added + ' 个蓝键'); } catch (e2) { } }
  }
  return added;
}
PhiraTool.registerPlugin({
  id: 'fun-note-mismatch', name: '按键不对应（整活）', version: '1.0.0', author: 'PhiraTool',
  description: '放下蓝键（Tap）时，实际生成一个蓝色假音符 + 同坐标的真音符：真音符可选长条黄键 Hold、红箭 Flick、黄键 Drag；勾选隐藏真音符外观后，看起来仍只是一个蓝键。启用时也会自动转换谱面上已有的蓝键。',
  config: [
    { key: 'target', label: '蓝键实际变成', type: 'select', default: '2', options: [
      { label: '长条黄键（Hold）', value: '2' },
      { label: '红箭（Flick）', value: '3' },
      { label: '黄键（Drag）', value: '4' }
    ] },
    { key: 'holdBeats', label: '真 Hold 长度（拍）', type: 'number', default: 1, min: 0.25, max: 8, step: 0.25 },
    { key: 'hideReal', label: '隐藏真音符外观（只看到蓝键）', type: 'checkbox', default: true }
  ],
  hooks: {
    'init': function (_, ctx) { ptMisSync(ctx.api, false); },
    'app:ready': function (_, ctx) { ptMisSync(ctx.api, false); },
    'chart:changed': function (_, ctx) { ptMisSync(ctx.api, false); },
    'note:beforePlace': function (notes, ctx) {
      if (!notes || notes.length !== 1) return notes;
      var n = notes[0];
      if (!n || n.type !== 1 || n.isFake) return notes;
      if (ctx && (ctx.tool !== 'tap' || ctx.fakeMode)) return notes;
      var cfg = ptMisReadCfg(ctx && ctx.api);
      return ptMisMakePair(n, cfg);
    }
  }
});`
  },
  {
    key: 'csstheme', name: '界面换肤（CSS）', file: '内置-界面换肤.js',
    code: String.raw`var PT_THEMES = {
  ocean:  { accent: '#3b82f6', accent2: '#22d3ee', bg: '#0b1220', panel: '#111c2f', card: '#132038', card2: '#0f1a2c', border: '#253a5e', border2: '#31496f', btn: '#1a2b47', input: '#0b1526' },
  violet: { accent: '#8b5cf6', accent2: '#e879f9', bg: '#0b0d1a', panel: '#14132a', card: '#1a1735', card2: '#121028', border: '#382f63', border2: '#4a3d80', btn: '#241f45', input: '#100e22' },
  lime:   { accent: '#22c55e', accent2: '#a3e635', bg: '#08130f', panel: '#0f201a', card: '#12291f', card2: '#0c1d17', border: '#244b3a', border2: '#316350', btn: '#163326', input: '#0a1913' },
  sunset: { accent: '#f97316', accent2: '#f59e0b', bg: '#150e0a', panel: '#211610', card: '#2a1c13', card2: '#1c130d', border: '#573823', border2: '#744b2f', btn: '#332016', input: '#160f0b' },
  sakura: { accent: '#ec4899', accent2: '#f472b6', bg: '#150b11', panel: '#221321', card: '#2a1828', card2: '#1d101c', border: '#5a2c4c', border2: '#763a64', btn: '#331b2f', input: '#160d14' }
};
function ptThemeApply(ctx) {
  if (!ctx || !ctx.api || !ctx.api.css) return;
  var api = ctx.api, cssApi = api.css;
  var key = String(api.config('theme') || 'ocean');
  var t = PT_THEMES[key] || PT_THEMES.ocean;
  var r = Math.max(0, Math.min(24, Math.round(+(api.config('radius') || 12))));
  cssApi.vars({
    '--accent': t.accent, '--accent2': t.accent2, '--bg': t.bg, '--panel': t.panel,
    '--card': t.card, '--card2': t.card2, '--border': t.border, '--border2': t.border2,
    '--btn': t.btn, '--input': t.input,
    '--r-lg': r + 'px', '--r-md': Math.max(0, r - 4) + 'px', '--r-sm': Math.max(0, r - 8) + 'px'
  });
  var css = 'html,body{background:' + t.bg + ' !important;}' +
    '#top{background:linear-gradient(180deg,' + t.panel + ',' + t.card2 + ')!important;border-bottom-color:' + t.border + '!important;}' +
    '.pluginCard{background:linear-gradient(180deg,' + t.card + ',' + t.card2 + ')!important;border-color:' + t.border + '!important;}' +
    '.pluginBtn{background:' + t.btn + '!important;border-color:' + t.border2 + '!important;}' +
    '.pluginBtn.primary,.draftsAction.primary{background:linear-gradient(135deg,' + t.accent + ',' + t.accent2 + ')!important;border-color:' + t.accent + '!important;color:#fff!important;}' +
    '.draftsAction,.sheetTabs button,.topBtn{background:' + t.btn + '!important;border-color:' + t.border2 + '!important;}' +
    '.pluginCardTitle::before,.spBar i{background:' + t.accent + '!important;}' +
    'input,textarea,select{background:' + t.input + '!important;border-color:' + t.border + '!important;}' +
    '.pluginToggle input:checked{background:' + t.accent + '!important;}';
  cssApi.add('theme', css);
  var glass = api.config('glass');
  if (!(glass === false || glass === 0 || glass === '0' || glass === 'false')) {
    cssApi.add('glass', '.pluginCard,#top,.draftItem{box-shadow:0 8px 26px ' + t.accent + '22, inset 0 1px 0 rgba(255,255,255,.04)!important;}' +
      '.pluginBtn.primary,.draftsAction.primary{box-shadow:0 4px 16px ' + t.accent + '55!important;}');
  } else { cssApi.remove('glass'); }
}
PhiraTool.registerPlugin({
  id: 'css-theme', name: '界面换肤（CSS）', version: '1.0.0', author: 'PhiraTool',
  description: '用 CSS 变量给整个界面换肤：5 套配色 + 自定义圆角 + 高光阴影。停用插件或一键修复会还原原界面。',
  config: [
    { key: 'theme', label: '主题配色', type: 'select', default: 'ocean', options: [ { label: '深海蓝', value: 'ocean' }, { label: '暗夜紫', value: 'violet' }, { label: '青柠绿', value: 'lime' }, { label: '日落橙', value: 'sunset' }, { label: '樱粉', value: 'sakura' } ] },
    { key: 'radius', label: '面板圆角（px）', type: 'number', default: 12, min: 0, max: 24, step: 2 },
    { key: 'glass', label: '卡片/按钮高光阴影', type: 'checkbox', default: true }
  ],
  hooks: { 'init': function (_, ctx) { ptThemeApply(ctx); }, 'app:ready': function (_, ctx) { ptThemeApply(ctx); } }
});`
  },
  {
    key: 'cssneon', name: '霓虹描边主题（CSS）', file: '内置-霓虹主题.js',
    code: String.raw`var PT_NEON = { cyan: ['#22d3ee', '#0ea5e9'], pink: ['#f472b6', '#ec4899'], purple: ['#a78bfa', '#8b5cf6'], gold: ['#fbbf24', '#f59e0b'] };
function ptNeonApply(ctx) {
  if (!ctx || !ctx.api || !ctx.api.css) return;
  var api = ctx.api, cfg = function (k) { return api.config(k); };
  var c = PT_NEON[String(cfg('hue') || 'cyan')] || PT_NEON.cyan;
  var lv = Math.max(1, Math.min(3, Math.round(+(cfg('glow') || 2))));
  var css = '.pluginCard{border-color:' + c[0] + '66!important;box-shadow:0 0 ' + (6 + lv * 5) + 'px ' + c[0] + '33, inset 0 0 0 1px ' + c[0] + '22!important;}' +
    '.pluginBtn{border-color:' + c[0] + '66!important;color:#eaf6ff!important;}' +
    '.pluginBtn.primary,.draftsAction.primary{background:linear-gradient(135deg,' + c[0] + ',' + c[1] + ')!important;border-color:' + c[0] + '!important;box-shadow:0 0 ' + (8 + lv * 4) + 'px ' + c[0] + '88!important;}' +
    '#top{border-bottom-color:' + c[0] + '55!important;box-shadow:0 2px 20px ' + c[0] + '22!important;}' +
    '.pluginCardTitle::before{background:' + c[0] + '!important;box-shadow:0 0 10px ' + c[0] + '!important;}' +
    '.pluginCardHead .pluginDrawerArrow{border-color:' + c[0] + '88!important;color:' + c[0] + '!important;box-shadow:0 0 ' + (lv * 3) + 'px ' + c[0] + '55!important;}' +
    'input:focus,textarea:focus,select:focus{border-color:' + c[0] + '!important;box-shadow:0 0 0 2px ' + c[0] + '33!important;}';
  if (!(cfg('scan') === false || cfg('scan') === 0 || cfg('scan') === 'false')) {
    css += '@keyframes ptNeonPulse{0%,100%{box-shadow:0 0 ' + (5 + lv * 3) + 'px ' + c[0] + '33;}50%{box-shadow:0 0 ' + (16 + lv * 5) + 'px ' + c[0] + '77;}}' +
      '.pluginCard{animation:ptNeonPulse 2.8s ease-in-out infinite;}';
  }
  api.css.add('neon', css);
  api.css.vars({ '--accent': c[0], '--accent2': c[1] });
}
PhiraTool.registerPlugin({
  id: 'css-neon', name: '霓虹描边主题（CSS）', version: '1.0.0', author: 'PhiraTool',
  description: '给插件卡片、按钮、顶栏加上霓虹描边与发光效果，可选 4 种霓虹色与 3 档光晕强度，支持呼吸灯动画。',
  config: [
    { key: 'hue', label: '霓虹配色', type: 'select', default: 'cyan', options: [ { label: '电光青', value: 'cyan' }, { label: '霓虹粉', value: 'pink' }, { label: '电浆紫', value: 'purple' }, { label: '流光金', value: 'gold' } ] },
    { key: 'glow', label: '光晕强度（1~3）', type: 'number', default: 2, min: 1, max: 3, step: 1 },
    { key: 'scan', label: '呼吸灯动画', type: 'checkbox', default: true }
  ],
  hooks: { 'init': function (_, ctx) { ptNeonApply(ctx); }, 'app:ready': function (_, ctx) { ptNeonApply(ctx); } }
});`
  },
  {
    key: 'cssclean', name: '界面净化（CSS）', file: '内置-界面净化.js',
    code: String.raw`function ptCleanOn(v) { return !(v === false || v === 0 || v === '0' || v === 'false' || v === 'off'); }
function ptCleanApply(ctx) {
  if (!ctx || !ctx.api || !ctx.api.css) return;
  var api = ctx.api, cfg = function (k) { return api.config(k); };
  var css = '';
  if (ptCleanOn(cfg('hideAi'))) css += '#btnAiAssistant,#btnAiFeatureToggle{display:none!important;}';
  if (ptCleanOn(cfg('hidePluginBtn'))) css += '#btnPluginTop{display:none!important;}';
  if (ptCleanOn(cfg('hideTitle'))) css += '#hName,#hSub{visibility:hidden!important;}';
  if (ptCleanOn(cfg('compact'))) css += '.pluginCard{padding:12px!important;border-radius:12px!important;}' +
    '.pluginWrap{gap:10px!important;}.pluginBody{padding-left:10px!important;padding-right:10px!important;}' +
    '.pluginCardTip{margin-bottom:8px!important;line-height:1.55!important;}' +
    '.pluginBody::-webkit-scrollbar{width:0!important;height:0!important;}';
  if (css) api.css.add('clean', css);
}
PhiraTool.registerPlugin({
  id: 'css-clean', name: '界面净化（CSS）', version: '1.0.0', author: 'PhiraTool',
  description: '用 CSS 按需隐藏 AI 助手按钮、顶栏插件按钮、顶栏曲名，并收紧插件页卡片间距与滚动条，让界面更清爽。',
  config: [
    { key: 'hideAi', label: '隐藏顶栏 AI 助手按钮', type: 'checkbox', default: true },
    { key: 'hidePluginBtn', label: '隐藏顶栏插件按钮', type: 'checkbox', default: false },
    { key: 'hideTitle', label: '隐藏顶栏曲名/副标题', type: 'checkbox', default: false },
    { key: 'compact', label: '紧凑面板间距并隐藏滚动条', type: 'checkbox', default: true }
  ],
  hooks: { 'init': function (_, ctx) { ptCleanApply(ctx); }, 'app:ready': function (_, ctx) { ptCleanApply(ctx); } }
});`
  },
  {
    key: 'linerainbow', name: '判定线彩虹（JS）', file: '内置-判定线彩虹.js',
    code: String.raw`function ptHslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
  if (s === 0) { var g = Math.round(l * 255); return [g, g, g]; }
  var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  var p = 2 * l - q;
  var f = function (t) {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
}
function ptRainbowApply(lines, ctx) {
  if (!Array.isArray(lines) || !lines.length) return lines;
  var api = ctx.api, cfg = function (k) { return api.config(k); };
  var mode = String(cfg('mode') || 'rainbow');
  var base = +(cfg('hue') || 200);
  var bright = Math.max(30, Math.min(100, +(cfg('bright') || 68)));
  var sat = Math.max(20, Math.min(100, +(cfg('sat') || 85)));
  var n = lines.length;
  return lines.map(function (ln, i) {
    if (!ln) return ln;
    var o = Object.assign({}, ln);
    var hue = mode === 'solid' ? base : base + (n > 1 ? (i * 300 / (n - 1)) : 0);
    var rgb = ptHslToRgb(hue, sat, bright);
    o.kf = Object.assign({}, ln.kf || {}, { color: [{ b: 0, v: rgb, e: 1 }] });
    return o;
  });
}
PhiraTool.registerPlugin({
  id: 'line-rainbow', name: '判定线彩虹（JS）', version: '1.0.0', author: 'PhiraTool',
  description: '生成判定线后自动给每条判定线分配彩虹渐变色，可调起始色相、饱和度、亮度，也支持单色统一；重新生成谱面即可看到效果。',
  config: [
    { key: 'mode', label: '配色模式', type: 'select', default: 'rainbow', options: [ { label: '彩虹渐变（逐线变化）', value: 'rainbow' }, { label: '单色统一', value: 'solid' } ] },
    { key: 'hue', label: '起始色相（0~360）', type: 'number', default: 200, min: 0, max: 360, step: 10 },
    { key: 'sat', label: '饱和度（%）', type: 'number', default: 85, min: 20, max: 100, step: 5 },
    { key: 'bright', label: '亮度（%）', type: 'number', default: 68, min: 30, max: 100, step: 4 }
  ],
  hooks: { 'lines:after': function (lines, ctx) { return ptRainbowApply(lines, ctx); } }
});`
  },
  {
    key: 'notealpha', name: '音符不透明度（JS）', file: '内置-音符透明度.js',
    code: String.raw`function ptAlphaApply(notes, ctx) {
  if (!Array.isArray(notes)) return notes;
  var api = ctx.api, cfg = function (k) { return api.config(k); };
  var pct = Math.max(5, Math.min(100, +(cfg('percent') || 65)));
  var incFake = cfg('fake');
  var fakeOn = !(incFake === false || incFake === 0 || incFake === '0' || incFake === 'false');
  return notes.map(function (n) {
    if (!n) return n;
    if (n.isFake && !fakeOn) return n;
    var o = Object.assign({}, n);
    var a = n.alpha == null ? 255 : +n.alpha;
    o.alpha = Math.round(Math.max(0, Math.min(255, a * pct / 100)));
    return o;
  });
}
PhiraTool.registerPlugin({
  id: 'note-alpha', name: '音符不透明度（JS）', version: '1.0.0', author: 'PhiraTool',
  description: '统一调整所有音符的不透明度，做出半透明幽灵谱面效果；可选择同时影响假音符。',
  config: [
    { key: 'percent', label: '不透明度（%）', type: 'number', default: 65, min: 5, max: 100, step: 5 },
    { key: 'fake', label: '同时影响假音符', type: 'checkbox', default: true }
  ],
  hooks: { 'notes:after': function (notes, ctx) { return ptAlphaApply(notes, ctx); } }
});`
  },
  {
    key: 'speedramp', name: '流速渐变（JS）', file: '内置-流速渐变.js',
    code: String.raw`function ptSpeedRamp(notes, ctx) {
  if (!Array.isArray(notes) || !notes.length) return notes;
  var api = ctx.api, cfg = function (k) { return api.config(k); };
  var start = Math.max(0.2, Math.min(3, +(cfg('start') || 0.8)));
  var end = Math.max(0.2, Math.min(3, +(cfg('end') || 1.3)));
  var minB = Infinity, maxB = -Infinity;
  notes.forEach(function (n) { if (!n || n.isFake) return; var b = +n.beat; if (isFinite(b)) { if (b < minB) minB = b; if (b > maxB) maxB = b; } });
  if (!isFinite(minB) || !isFinite(maxB) || maxB <= minB) return notes;
  return notes.map(function (n) {
    if (!n || n.isFake) return n;
    var t = Math.max(0, Math.min(1, ((+n.beat || 0) - minB) / (maxB - minB)));
    var f = start + (end - start) * t;
    var o = Object.assign({}, n);
    o.speed = Math.max(0.1, (+n.speed || 1) * f);
    return o;
  });
}
PhiraTool.registerPlugin({
  id: 'note-speed-ramp', name: '流速渐变（JS）', version: '1.0.0', author: 'PhiraTool',
  description: '按音符在谱面中的时间位置线性缩放流速：开头用起始倍率，结尾用结束倍率，做出越打越快或越打越慢的视觉效果。',
  config: [
    { key: 'start', label: '开头流速倍率', type: 'number', default: 0.8, min: 0.2, max: 3, step: 0.05 },
    { key: 'end', label: '结尾流速倍率', type: 'number', default: 1.3, min: 0.2, max: 3, step: 0.05 }
  ],
  hooks: { 'notes:after': function (notes, ctx) { return ptSpeedRamp(notes, ctx); } }
});`
  },
  {
    key: 'systurbo', name: '流畅模式快捷设置（JS）', file: '内置-流畅模式.js',
    code: String.raw`function ptTurboApply(ctx) {
  if (!ctx || !ctx.api || !ctx.api.system) return;
  var api = ctx.api, cfg = function (k) { return api.config(k); };
  var patch = {};
  var perf = cfg('perf');
  if (!(perf === false || perf === 0 || perf === '0' || perf === 'false')) patch.perfRender = true;
  var simple = cfg('simple');
  if (simple === true || simple === 1 || simple === '1' || simple === 'true') patch.simpleMode = true;
  var speed = +(cfg('speed') || 0);
  if (speed > 0) patch.noteSpeed = Math.max(1, Math.min(30, speed));
  var orient = String(cfg('orient') || 'keep');
  if (orient === 'portrait' || orient === 'landscape') patch.screenOrient = orient;
  if (Object.keys(patch).length) { try { api.system.patch(patch); } catch (e) { } }
  if (api.config('toast') === true || api.config('toast') === 1 || api.config('toast') === '1' || api.config('toast') === 'true') {
    try { api.toast('流畅模式已应用'); } catch (e2) { }
  }
}
PhiraTool.registerPlugin({
  id: 'sys-turbo', name: '流畅模式快捷设置（JS）', version: '1.0.0', author: 'PhiraTool',
  description: '启用后通过系统接口一键应用流畅设置：轻量渲染、精简模式、指定流速和屏幕方向；停用或一键修复可还原。',
  config: [
    { key: 'perf', label: '开启轻量渲染', type: 'checkbox', default: true },
    { key: 'simple', label: '开启精简模式', type: 'checkbox', default: false },
    { key: 'speed', label: '谱面流速（0=不改）', type: 'number', default: 0, min: 0, max: 30, step: 1 },
    { key: 'orient', label: '屏幕方向', type: 'select', default: 'keep', options: [ { label: '不改', value: 'keep' }, { label: '竖屏', value: 'portrait' }, { label: '横屏', value: 'landscape' } ] },
    { key: 'toast', label: '应用时弹出提示', type: 'checkbox', default: false }
  ],
  hooks: { 'app:ready': function (_, ctx) { ptTurboApply(ctx); }, 'init': function (_, ctx) { ptTurboApply(ctx); } }
});`
  }
];

/* 给 AI 用的完整提示词（插件页「AI 提示词」入口会读取这段文字） */
window.PHIRA_AI_PROMPT = String.raw`你是 PhiraTool（安卓离线制谱器）的插件编写助手。请严格按下面规范为用户写插件。优先使用本机独创的 PT 规则语法（4.2.27 已支持循环、系统设置、元数据、换线、判定线变换等）；只有用户明确要高级功能（比如任意 JS 逻辑 / 读写复杂谱面字段 / 底层存储）时才使用 JS API。

一、输出要求
1. 只输出一个可直接导入的插件代码，不要写解释、不要写 Markdown 代码围栏之外的废话。
2. PT 规则语法：保存为 .pt / .pts / .ptl 文件，或在 PhiraTool「插件」页粘贴，必须包含「插件 名称」。
3. PT 语法每条指令一行，用 # 注释，所有块用「结束」闭合，不能省略 插件 名称。
4. 每行只能用一个指令；字符串用双引号；表达式支持 + - * / % 比较 == != > >= < <= 逻辑 && || ! 和括号。
5. 如果你不确定某个字段，优先用 PT 语法中的现成指令；不要编造不存在的指令。

二、PT 规则语法完整规范

【顶层元信息（必填：插件）】
插件 名称
编号 my-plugin（可选，2~48 位英文/数字/点/短横线；中文名会自动生成编号）
版本 1.0.0
作者 作者名
说明 一句话说明

【配置】
配置 键 开关 真 "显示名"
配置 键 数字 8 "显示名"
配置 键 文本 "" "显示名"
配置 键 选项 "标准|多|少" "显示名"（选项默认是第一个）
键只能用中文/字母/数字/下划线，不能以数字开头。配置值会生成插件卡片里的表单，PT 代码里直接用键名当变量。

【事件（当 ... 结束）】
当 应用启动          对应 app:ready，插件加载/重载完成时触发，适合注入样式、初始化
当 音频载入          对应 audio:loaded，变量 音频名 是文件名（如 song.ogg），可改名/署名/提示
当 音符生成后        真音符和假音符生成后都会触发，可用 源 判断（notes 或 fake）
当 真音符生成后      只在真音符生成后触发
当 假音符生成后      只在假音符生成后触发
当 判定线生成后      payload 是判定线数组，可执行「判定线 ...」指令
当 噪域生成后        payload 是噪域数组，可执行「噪域 ...」指令
当 着色器生成后      payload 是着色器数组，可执行「着色器 ...」指令
当 导出前            导出谱面前触发，可改名/署名（会同时写进导出 META）
当 谱面改变          对应 chart:changed，谱面自动保存时触发
当 谱面保存          对应 chart:saved
当 打开面板          对应 sheet:open，可配合「注入样式」按面板状态改界面
当 关闭面板          对应 sheet:close

【流程语句】
设 变量 = 表达式
如果 条件
  ...
否则如果 条件
  ...
否则
  ...
结束
仅难度 IN, AT
  ...
结束     （等价于对 难度 在列表中的情况执行）
重复 3 次
  ...     （块内可用变量 次数 / 循环序号，从 1 开始；最多 500 次）
结束
提示 表达式
改名 表达式      修改谱面名并刷新界面
署名 表达式      修改谱师名并刷新界面
元数据 字段 表达式
  字段可用：名称/曲师/谱师/曲绘/等级/难度/偏移/提示/背景暗度（也可写英文 name/composer/charter/illustrator/level/difficulty/offset/tip/bgDim）
  例：元数据 谱师 "我的名字"   元数据 曲师 "某作者"
设置 系统项 值
  修改系统设置（与插件最高权限系统接口互通）。系统项可用中文别名或英文键：
  流速/音符流速(noteSpeed)、大小/音符大小(noteSize)、轻量渲染(perfRender)、屏幕方向(screenOrient：横屏/竖屏/跟随系统)、自动适配视图(autoViewFit)、AI功能(aiFeatures)、难度(anDiff)、密度(anDensity)、事件密度(evDensity)、判定线密度(jlDens)、假音符比例(fakePct)、自动流速(autoFlowSpeed)、局内变速(anSpeedVar)、变速缓动(anSpeedEase)、小音符(anMelodyMode)、宽松卡点(anLooseMode)、收边模式(anEdgeMode)、辅助线(anAuxMode)、装饰同步(anDecorSync)、全部噪域(allAreasOn)、全部事件(allEventsOn)、全部着色器(allShaderOn)、精简模式(simpleMode)
  例：设置 流速 12    设置 轻量渲染 开    设置 屏幕方向 竖屏

【音符操作（写在 音符生成后 / 真音符生成后 / 假音符生成后）】
移除假音符
仅保留真音符
改类型 蓝键 黄键 每 3 偏移 0
  可用类型名：蓝键/Tap=1，长条/Hold=2，红键/Flick=3，黄键/Drag=4
  每 N：只改每第 N 个匹配音符；偏移 M：从第几个开始偏移（默认 0）；省略「每」表示全改
补黄键 每 6 偏移 2 比例 8% 间隔 0.25 类型 黄键
  每隔 N 个真音符补一个黄键（默认类型黄键）；比例是占真音符上限百分比（0~100）；间隔是拍数（默认 0.25 拍）；遇到 Hold/Flick 会跳过且自动去重
收边 88%        把所有真音符横向落点向中间收拢到 88%（1~100）
镜像            真音符 x 坐标左右翻转
流速 乘 1.08    所有音符流速乘 1.08
流速 设为 1.0   所有音符流速设为固定值
长条 缩放 75%   所有 Hold 长度缩放 75%（10~200）
抽稀 保留 80%   只保留 80% 真音符（1~100），假音符不动
移除类型 红键 黄键        删除指定类型的音符（可写多个，支持中文/英文类型名）
保留类型 蓝键 长条 黄键    只保留指定类型
音符大小 乘 1.1 / 音符大小 设为 1.0   调整音符 size（0.4~2.5）
换线 到 0 / 换线 循环     把所有音符换到指定判定线；循环表示按顺序轮流分配到各线

【判定线操作（写在 判定线生成后）】
判定线 换色 120 190 255     所有判定线换色，RGB 0~255
判定线 亮度 95%             所有判定线 alpha 关键帧按比例缩放
判定线 隐藏美化             把自动美化装饰线 alpha 设为 0（保留演奏线）
判定线 透明度 255 / 判定线 不透明度 80%   设置所有判定线 alpha（0~255 或 0~100%）
判定线 变速 乘 1.2 / 判定线 变速 设为 1.0  缩放或设置所有判定线 speed 关键帧
判定线 平移 X 20 / 判定线 平移 Y -10      平移所有判定线的 X/Y 关键帧
判定线 旋转 5              所有判定线角度增加 5°
判定线 归位 / 判定线 重置位置    X=0 / Y=-320 / 角度=0
注入样式 "选择器 { 属性: 值; }"   向界面注入一段 CSS（可多次注入）
样式 "选择器" "属性" "值"         修改元素内联样式，例如：样式 "#top" "background" "#123456"
样式变量 名称 值                  设置 CSS 变量，例如：样式变量 accent #ffcc00（变量名 --accent）
移除样式                          移除本插件注入的全部 CSS 与样式修改

【噪域操作（写在 噪域生成后）】
噪域 清除
噪域 移除装饰

【着色器操作（写在 着色器生成后）】
着色器 清除
着色器 等级 3               所有着色器等级设为 1~4
着色器 移除 shockwave       删除指定 shader 名称的着色器
着色器 只留 glitch          只保留指定 shader 名称的着色器

【可用变量】
难度（IN/HD/AT/EZ）、密度（1~4）、源（notes/fake）、谱面名、谱师、曲师、谱面等级（如 IN Lv.13）、音频名（含扩展名）、时长（秒）、数量（当前数组长度）、真、假，以及所有配置键名。

【可用函数】
去扩展名(s)、去编号(s)（去掉开头曲目编号）、整理名(s)（去扩展名+下划线转空格+去编号）、替换(s,a,b)、包含(s,x)、长度(s)、取整(x)、夹取(x,min,max)、转文本(v)、是数字(x)、
绝对值(x)、最小(a,b,...)、最大(a,b,...)、向下取整(x)、向上取整(x)、小数(x,位数)、随机数()、随机(最小,最大)、正弦(x)、余弦(x)、平方根(x)、连接(a,b,...)、小写(s)、大写(s)、是空(v)、系统值(系统项)。
例：设 当前流速 = 系统值("流速")    设置 流速 夹取(当前流速 + 2, 1, 30)

【PT 语法完整示例】
# 自动改名
插件 自动改名
编号 auto-rename
版本 1.0.0
作者 我
配置 onlyUntitled 开关 真 "仅当名称为 Untitled 时改"
配置 prefix 文本 "" "前缀"
当 音频载入
  如果 onlyUntitled && 谱面名 != "" && 谱面名 != "Untitled" && 谱面名 != "未命名"
    提示 "保留原谱面名"
  否则
    设 名称 = prefix + 替换(去扩展名(音频名), "_", " ")
    如果 名称 != ""
      改名 名称
      提示 "已改名：" + 名称
    结束
  结束
结束

# 高难谱补黄键 + 黄键旋律
插件 高难补键
编号 hard-fill
版本 1.0.0
配置 比例 数字 8 "补键比例（%）"
配置 保留 数字 85 "抽稀保留（%）"
当 真音符生成后
  仅难度 IN, AT
    改类型 Tap 黄键 每 4
    补黄键 每 5 偏移 1 比例 比例% 间隔 0.25
    收边 88%
    抽稀 保留 保留%
  结束
结束

# 判定线 / 噪域 / 着色器
插件 演出增强
编号 show-plus
版本 1.0.0
当 判定线生成后
  判定线 换色 120 190 255
  判定线 亮度 92%
结束
当 噪域生成后
  噪域 移除装饰
结束
当 着色器生成后
  着色器 等级 3
结束

三、JavaScript API（仅在用户明确要 JS 时使用）
写法：
PhiraTool.registerPlugin({
  id: 'my-plugin', name: '我的插件', version: '1.0.0', author: '你',
  description: '说明',
  config: [{ key: 'amount', label: '数量', type: 'number', default: 4, min: 0, max: 50, step: 1 }],
  hooks: { 'notes:after': function (notes, ctx) { return notes; } }
});
config 支持 type: checkbox / number / text / select（select 用 options 数组）。
可用 hooks 与 ctx：
notes:after(notes, ctx)         生成真/假音符后；notes 是数组，可原地改或返回新数组；ctx={diff,dens,an,state,api,source}（source 为 notes 或 fake）
lines:after(lines, ctx)         判定线生成后；lines 数组
areas:after(areas, ctx)         噪域生成后；areas 数组
fx:after(effects, ctx)          着色器生成后；effects 数组
chart:beforeExport(rpe, ctx)    导出前；rpe 是最终 RPE 对象，可改任意字段后返回
audio:loaded(info, ctx)         音频导入后；info={name,dur}
plugin api（ctx.api）可用：config(key) 读配置；storage.get(key,默认值) / storage.set(key,值) 本地存储；toast(msg)；redraw()/refresh() 刷新界面；getChart()/state 取当前谱面；renameChart(name) 改谱面名；analysis 取音乐分析缓存（可能为 null，读 an.win 等字段前必须先判空）；log(...)；id/name/apiVersion(=2.0)。
最高权限接口（v2.0）：插件拥有 system/chart/storage/ui/app 全部权限。
- api.system.info() 读取完整系统信息：app(版本/模式)、platform(平台/语言/在线/触屏/时区)、screen(宽高/DPI/方向)、runtime(存储/CPU/画布)、audio(音频/分析状态)、chart(谱面统计)、editor(流速/大小/插件数) 等对象。
- api.system.settings() 一次读取全部系统设置；api.system.keys() 列出可设置项；api.system.get(key) 读取单项；api.system.set(key, value) 修改单项并立即生效/持久化；api.system.patch({...}) 批量修改；api.system.reset() 还原本插件改过的系统存储。
- 系统设置项：aiFeatures, noteSpeed, noteSize, perfRender, screenOrient('landscape'|'portrait'|'auto'), autoViewFit, anDiff, anDensity, evDensity, jlDens, fakePct, autoFlowSpeed, expFlowAuto, expFlowMode, anSpeedVar, anSpeedEase, anMelodyMode, anLooseMode, anEdgeMode, anAuxMode, anDecorSync, allAreasOn, allEventsOn, allShaderOn, simpleMode。
- api.system.storage.get/set/remove/keys/json/setJson：底层 localStorage 读写（会记录原值，一键修复时自动还原）。
- api.app：redraw()/save()/toast()/openSheet(tab)/preview()/version；api.exec(action, params) 可调用 AI 助手的应用内动作（如 'check_chart'、'repair_issues'、'set_bpm' 等，Promise 返回）。
- api.css：注入/修改 CSS 与界面样式（随插件停用/重载/一键修复自动还原）。
  · api.css.add(id, css) / add(selector, {属性:值}) / add(css)；set/update/inject 同 add；remove(id)；clear()；list()；rules({ '.sel': {color:'#fff'} })
  · api.css.vars({ accent:'#ffcc00' }) 或 api.css.var('--accent', '#ffcc00') 设置 CSS 变量
  · api.css.style(selector, prop, value) / styles(selector, {属性:值}) 修改匹配元素内联样式
- api.hook(name, fn) / api.on(name, fn) 动态注册钩子，返回取消函数；api.off(name, fn) 取消；api.emit(name, payload, ctx) 主动触发钩子。
  可用钩子名：init、app:ready、notes:after、lines:after、areas:after、fx:after、chart:beforeExport、chart:changed、chart:saved、sheet:open、sheet:close、audio:loaded，也可自定义名称。
  init / app:ready 适合初始化、注入样式；sheet:open 可随面板打开调整界面。
- 插件修改的系统设置/底层存储/CSS 可通过「谱面 → 一键修复」或停用/重载插件自动还原；请只安装可信插件。
谱面对象字段（JS 插件可读写）：
state.meta = {name, composer, charter, illustrator, level, difficulty, offset, tip, bgDim}
state.notes 元素 = {line, type(1 Tap/2 Hold/3 Flick/4 Drag), beat, holdEnd, x, speed, size, yOffset, alpha, above, isFake}
state.lines 元素 = {name, kf:{alpha:[{b,v}], x:[{b,v}], y:[{b,v}], rot:[{b,v}], speed:[{b,v}], color:[{b,v:[r,g,b]}]}, _autoRole, _autoDecor}
state.areas 元素 = {t0,t1,t2,t3,x1,x2,y1,y2,decor,subtract,ev}
state.effects 元素 = {shader,lvl,t0,t1,global,vars}
提示：JS 插件只允许本地可信来源；不要调用网络/文件系统；不要破坏数组结构。

四、zip 插件包格式（用户要打包/分享时）
压缩包里建一个文件夹，放两个文件：module.prop 和 plugin.js。module.prop 写 id、name、version、author、description（每行 key: value）；plugin.js 放完整的 PT 规则代码或 JS 插件代码。可以额外放一个空的 disable 文件表示关闭；PhiraTool 导入 zip 后默认关闭，玩家在插件列表手动启用。单文件 plugin.js 的 zip 也能导入。

五、最终检查清单
- PT 插件是否有「插件 名称」？所有块是否有「结束」？配置键是否合法？
- 事件名、指令名、类型名是否在以上列表内？不要写「当 音频导入」之类不存在的名字。
- 需要只在 IN/AT 生效时用「仅难度 IN, AT」包住。
- 输出完整可粘贴代码即可。`;
