/* chart.js — 纯数据层：BPM 时间换算、RPE(chart.json) 导出/解析、info.yml、ZIP 打包/解包
   不依赖 DOM，可直接在浏览器或 WebView 中运行。 */
(function (global) {
  'use strict';

  const EPS = 1e-9;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* RPE 判定线坐标与编辑器内部坐标的换算：
     编辑器内部以 Y=-320 为屏幕中心，向下为正；RPE 以 Y=0 为屏幕中心，向上为正。
     编辑器中心到屏幕上下各 565 个单位，对应 Phira 的 450 个 RPE 单位。 */
  const RPE_Y_CENTER = -320;
  const RPE_Y_UNIT = 1130 / 900; // 编辑器单位 / RPE 单位
  function rpeYToEdY(y) { return RPE_Y_CENTER - (+y || 0) * RPE_Y_UNIT; }
  function edYToRpeY(y) { return -((+y || 0) - RPE_Y_CENTER) / RPE_Y_UNIT; }

  /* RPE / Phigros 缓动编号 1~31（与方块噪域的 easeType 0~14 不是同一张表） */
  function rpeEase(type, p) {
    p = clamp(+p || 0, 0, 1);
    const t = Math.round(+type || 1);
    const c1 = 1.70158, c2 = c1 * 1.525, c3 = c1 + 1, c4 = (2 * Math.PI) / 3, c5 = (2 * Math.PI) / 4.5;
    const bounceOut = function (x) {
      const n1 = 7.5625, d1 = 2.75;
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
      if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
      return n1 * (x -= 2.625 / d1) * x + 0.984375;
    };
    switch (t) {
      case 2: return 1 - Math.cos((p * Math.PI) / 2);
      case 3: return Math.sin((p * Math.PI) / 2);
      case 4: return -(Math.cos(Math.PI * p) - 1) / 2;
      case 5: return p * p;
      case 6: return 1 - (1 - p) * (1 - p);
      case 7: return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      case 8: return p * p * p;
      case 9: return 1 - Math.pow(1 - p, 3);
      case 10: return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      case 11: return p * p * p * p;
      case 12: return 1 - Math.pow(1 - p, 4);
      case 13: return p < 0.5 ? 8 * p * p * p * p : 1 - Math.pow(-2 * p + 2, 4) / 2;
      case 14: return Math.pow(p, 5);
      case 15: return 1 - Math.pow(1 - p, 5);
      case 16: return p < 0.5 ? 16 * Math.pow(p, 5) : 1 - Math.pow(-2 * p + 2, 5) / 2;
      case 17: return p === 0 ? 0 : Math.pow(2, 10 * p - 10);
      case 18: return p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      case 19: return p === 0 ? 0 : p === 1 ? 1 : p < 0.5 ? Math.pow(2, 20 * p - 10) / 2 : (2 - Math.pow(2, -20 * p + 10)) / 2;
      case 20: return 1 - Math.sqrt(1 - p * p);
      case 21: return Math.sqrt(1 - Math.pow(p - 1, 2));
      case 22: return p < 0.5 ? (1 - Math.sqrt(1 - Math.pow(2 * p, 2))) / 2 : (Math.sqrt(1 - Math.pow(-2 * p + 2, 2)) + 1) / 2;
      case 23: return c3 * p * p * p - c1 * p * p;
      case 24: return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
      case 25: return p < 0.5 ? (Math.pow(2 * p, 2) * ((c2 + 1) * 2 * p - c2)) / 2 : (Math.pow(2 * p - 2, 2) * ((c2 + 1) * (p * 2 - 2) + c2) + 2) / 2;
      case 26: return p === 0 ? 0 : p === 1 ? 1 : -Math.pow(2, 10 * p - 10) * Math.sin((p * 10 - 10.75) * c4);
      case 27: return p === 0 ? 0 : p === 1 ? 1 : Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * c4) + 1;
      case 28: return p === 0 ? 0 : p === 1 ? 1 : p < 0.5 ? -(Math.pow(2, 20 * p - 10) * Math.sin((20 * p - 11.125) * c5)) / 2 : (Math.pow(2, -20 * p + 10) * Math.sin((20 * p - 11.125) * c5)) / 2 + 1;
      case 29: return 1 - bounceOut(1 - p);
      case 30: return bounceOut(p);
      case 31: return p < 0.5 ? (1 - bounceOut(1 - 2 * p)) / 2 : (1 + bounceOut(2 * p - 1)) / 2;
      default: return p;
    }
  }
  function normBezierPoints(bp) {
    if (!Array.isArray(bp)) return null;
    let a = null;
    if (bp.length >= 4 && typeof bp[0] === 'number') a = [+bp[0], +bp[1], +bp[2], +bp[3]];
    else if (bp.length >= 2 && Array.isArray(bp[0]) && Array.isArray(bp[1])) a = [+bp[0][0], +bp[0][1], +bp[1][0], +bp[1][1]];
    else if (bp.length >= 4 && bp[0] && typeof bp[0] === 'object') {
      const p1 = bp[0], p2 = bp[1];
      a = [+(p1.x != null ? p1.x : p1[0]), +(p1.y != null ? p1.y : p1[1]), +(p2.x != null ? p2.x : p2[0]), +(p2.y != null ? p2.y : p2[1])];
    }
    if (!a || a.some(function (v) { return !isFinite(v); })) return null;
    return a;
  }
  function rpeBezier(p, bz) {
    const x1 = clamp(bz[0], 0, 1), y1 = bz[1], x2 = clamp(bz[2], 0, 1), y2 = bz[3];
    const bx = function (t) { const u = 1 - t; return 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t; };
    const by = function (t) { const u = 1 - t; return 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t; };
    let lo = 0, hi = 1, t = p;
    for (let i = 0; i < 18; i++) {
      const x = bx(t);
      if (Math.abs(x - p) < 1e-5) break;
      if (x < p) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return by(t);
  }
  function rpeProgress(event, p) {
    p = clamp(+p || 0, 0, 1);
    const el = event && isFinite(+event.el) ? clamp(+event.el, 0, 1) : 0;
    const er = event && isFinite(+event.er) ? clamp(+event.er, 0, 1) : 1;
    if (er > el + 1e-6) p = clamp((p - el) / (er - el), 0, 1);
    if (event && event.bz) return rpeBezier(p, event.bz);
    return rpeEase(event && event.e != null ? event.e : 1, p);
  }

  function normBpms(bpms) {
    let list = (bpms && bpms.length ? bpms.slice() : [{ beat: 0, bpm: 120 }]);
    list = list.filter(function (b) { return isFinite(b.beat) && isFinite(b.bpm) && b.bpm > 0; });
    if (!list.length) list = [{ beat: 0, bpm: 120 }];
    list.sort(function (a, b) { return a.beat - b.beat; });
    if (list[0].beat > 0) list.unshift({ beat: 0, bpm: list[0].bpm });
    return list;
  }

  function bpmAtBeat(beat, bpms) {
    const list = normBpms(bpms);
    let cur = list[0];
    for (let i = 0; i < list.length; i++) {
      if (list[i].beat <= beat + EPS) cur = list[i]; else break;
    }
    return cur.bpm;
  }

  function beatToSec(beat, bpms) {
    const list = normBpms(bpms);
    let sec = 0;
    for (let i = 0; i < list.length; i++) {
      const cur = list[i];
      const next = list[i + 1];
      const segEnd = next ? next.beat : Infinity;
      if (beat <= cur.beat + EPS && i > 0) break;
      if (beat <= segEnd) {
        return sec + (beat - Math.min(cur.beat, beat)) * 60 / cur.bpm;
      }
      sec += (segEnd - cur.beat) * 60 / cur.bpm;
    }
    return sec;
  }

  function secToBeat(sec, bpms) {
    const list = normBpms(bpms);
    if (!isFinite(sec) || sec <= 0) return sec < 0 ? 0 : sec || 0;
    let left = sec;
    for (let i = 0; i < list.length; i++) {
      const cur = list[i];
      const next = list[i + 1];
      const segBeats = next ? next.beat - cur.beat : Infinity;
      const segSec = segBeats * 60 / cur.bpm;
      if (left <= segSec) return cur.beat + left * cur.bpm / 60;
      left -= segSec;
    }
    return 0;
  }

  /* RPE 的 beat 三元组：[整数拍, 分子, 分母]，值 = a + b / c */
  function gcd(a, b) { while (b) { const t = a % b; a = b; b = t; } return a || 1; }

  function beatToTriple(b) {
    let v = +b;
    if (!isFinite(v) || v < 0) v = 0;
    let i = Math.floor(v + 1e-9);
    let frac = v - i;
    let den = 1000;
    let num = Math.round(frac * den);
    if (num >= den) { i += 1; num = 0; }
    if (num === 0) return [i, 0, 1];
    const g = gcd(num, den);
    return [i, num / g, den / g];
  }

  function tripleToBeat(t) {
    if (Array.isArray(t)) return (+t[0] || 0) + (+t[1] || 0) / (+t[2] || 1);
    if (typeof t === 'number') return t;
    return 0;
  }

  function r6(v) { return Math.round((+v || 0) * 1e6) / 1e6; }

  /* 关键帧数组 -> RPE 事件数组 */
  function buildColorEvents(kfs) {
    var arr = (kfs || []).map(function (k) {
      return { b: +k.b || 0, v: k.v || [255, 255, 255], e: +k.e || 1 };
    }).sort(function (a, b) { return a.b - b.b; });
    if (!arr.length) return [];
    if (arr[0].b > 0) arr.unshift({ b: 0, v: arr[0].v, e: arr[0].e });
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var cur = arr[i], nxt = arr[i + 1];
      var endB = nxt ? nxt.b : cur.b + 4;
      var endV = nxt ? nxt.v : cur.v;
      function rgb(v) {
        var a = Array.isArray(v) ? v : [255, 255, 255];
        return [0, 1, 2].map(function (k) {
          return Math.max(0, Math.min(255, Math.round(+a[k] || 0)));
        });
      }
      out.push({
        startTime: beatToTriple(cur.b),
        endTime: beatToTriple(endB),
        start: rgb(cur.v),
        end: rgb(endV),
        easingType: cur.e || 1
      });
    }
    return out;
  }
  function buildTextEvents(kfs) {
    var arr = (kfs || []).filter(function (k) { return k && typeof k.v === 'string'; })
      .map(function (k) { return { b: +k.b || 0, v: k.v, e: +k.e || 1 }; })
      .sort(function (a, b) { return a.b - b.b; });
    while (arr.length && arr[arr.length - 1].v === '' && arr.length > 1 && arr[arr.length - 2].v === '') arr.pop();
    if (!arr.length) return [];
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var cur = arr[i], nxt = arr[i + 1];
      var endB = nxt ? nxt.b : cur.b + 4;
      out.push({
        startTime: beatToTriple(cur.b),
        endTime: beatToTriple(endB),
        start: cur.v,
        end: cur.v,
        easingType: cur.e || 1
      });
    }
    return out;
  }

  function buildEvents(kfs, fallback, mapper) {
    const mv = function (v) { return mapper ? mapper(v) : v; };
    let arr = (kfs || []).map(function (k) {
      return { b: +k.b || 0, v: +k.v, e: +k.e || 1, bz: k.bz || null, el: k.el, er: k.er };
    }).sort(function (a, b) { return a.b - b.b; });
    if (!arr.length) arr = [{ b: 0, v: fallback, e: 1 }];
    if (arr[0].b > 0) arr.unshift({ b: 0, v: arr[0].v, e: arr[0].e });
    const dedup = [];
    for (let i = 0; i < arr.length; i++) {
      if (dedup.length && Math.abs(dedup[dedup.length - 1].b - arr[i].b) < 1e-6) {
        dedup[dedup.length - 1] = arr[i];
      } else dedup.push(arr[i]);
    }
    const out = [];
    for (let i = 0; i < dedup.length; i++) {
      const cur = dedup[i];
      const nxt = dedup[i + 1];
      const endB = nxt ? nxt.b : cur.b + 4;
      const endV = nxt ? nxt.v : cur.v;
      const ev = {
        startTime: beatToTriple(cur.b),
        endTime: beatToTriple(endB),
        start: r6(mv(cur.v)),
        end: r6(mv(endV)),
        easingType: cur.e || 1
      };
      if (cur.bz) { ev.bezier = 1; ev.bezierPoints = cur.bz.slice(); }
      if (isFinite(+cur.el)) ev.easingLeft = +cur.el;
      if (isFinite(+cur.er)) ev.easingRight = +cur.er;
      out.push(ev);
    }
    return out;
  }

  function noteToRPE(n) {
    const isHold = n.type === 2;
    return {
      above: n.above === 0 ? 0 : 1,
      alpha: Math.round(clamp(n.alpha == null ? 255 : n.alpha, 0, 255)),
      startTime: beatToTriple(n.beat),
      endTime: beatToTriple(isHold ? (n.holdEnd == null ? n.beat : n.holdEnd) : n.beat),
      isFake: n.isFake ? 1 : 0,
      positionX: r6(n.x || 0),
      size: r6(isHold ? clamp(n.size == null ? 1.1 : n.size, 1.0, 1.15) : (n.size == null ? 1 : n.size)),
      speed: r6(n.speed == null ? 1 : n.speed),
      type: n.type || 1,
      visibleTime: 99999,
      yOffset: r6(n.yOffset || 0)
    };
  }

  function layerEventToRPE(e, conv) {
    const cv = conv || function (v) { return v; };
    const s = Math.max(0, +e.s || 0);
    const en = e.en == null ? s : Math.max(s, +e.en || 0);
    const o = {
      startTime: beatToTriple(s),
      endTime: beatToTriple(en),
      start: r6(cv(e.sv)),
      end: r6(cv(e.ev)),
      easingType: +e.e || 1
    };
    if (e.bz) { o.bezier = 1; o.bezierPoints = e.bz.slice(); }
    if (isFinite(+e.el)) o.easingLeft = +e.el;
    if (isFinite(+e.er)) o.easingRight = +e.er;
    return o;
  }
  function layerToRPE(layer) {
    const L0 = layer || {};
    const offToRpe = function (v) { return -(+v || 0) / RPE_Y_UNIT; };
    const mapEv = function (arr, conv, plain) {
      return (arr || []).map(function (e) {
        if (plain) {
          const s = Math.max(0, +e.s || 0), en = e.en == null ? s : Math.max(s, +e.en || 0);
          return { startTime: beatToTriple(s), endTime: beatToTriple(en), start: r6(e.sv), end: r6(e.ev) };
        }
        return layerEventToRPE(e, conv);
      });
    };
    const o = {};
    if (L0.x && L0.x.length) o.moveXEvents = mapEv(L0.x);
    if (L0.y && L0.y.length) o.moveYEvents = mapEv(L0.y, offToRpe);
    if (L0.rot && L0.rot.length) o.rotateEvents = mapEv(L0.rot);
    if (L0.alpha && L0.alpha.length) o.alphaEvents = mapEv(L0.alpha);
    if (L0.speed && L0.speed.length) o.speedEvents = mapEv(L0.speed, null, true);
    return o;
  }

  /* 生成 RPE 格式 chart.json */
  function buildRPE(state) {
    const bpms = normBpms(state.bpms);
    const lines = state.lines.map(function (ln, li) {
      const notes = state.notes.filter(function (n) { return n.line === li; })
        .slice().sort(function (a, b) { return a.beat - b.beat; })
        .map(noteToRPE);
      const kf = ln.kf || {};
      const extEvents = {};
      if (kf.scaleX && kf.scaleX.length) extEvents.scaleXEvents = buildEvents(kf.scaleX, 1);
      if (kf.scaleY && kf.scaleY.length) extEvents.scaleYEvents = buildEvents(kf.scaleY, 1);
      if (kf.color && kf.color.length) extEvents.colorEvents = buildColorEvents(kf.color);
      if (kf.text && kf.text.length) extEvents.textEvents = buildTextEvents(kf.text);
      let eventLayers;
      if (Array.isArray(ln.rpeLayers) && ln.rpeLayers.length && !ln._rpeFlattened) {
        eventLayers = ln.rpeLayers.map(layerToRPE).filter(function (l) { return Object.keys(l).length > 0; });
        if (!eventLayers.length) eventLayers = [{}];
      } else {
        eventLayers = [{
          alphaEvents: buildEvents(kf.alpha, 255),
          moveXEvents: buildEvents(kf.x, 0),
          moveYEvents: buildEvents(kf.y, -320, edYToRpeY),
          rotateEvents: buildEvents(kf.rot, 0),
          speedEvents: buildEvents(kf.speed, 1)
        }];
      }
      return {
        Group: ln.group || 0,
        Name: ln.name || ('Line ' + (li + 1)),
        Texture: ln.textureName || 'line.png',
        eventLayers: eventLayers,
        extended: extEvents,
        father: (ln.father == null ? -1 : +ln.father),
        rotateWithFather: ln.rotateWithFather === true,
        bpmfactor: +ln.bpmfactor || 1,
        isCover: ln.isCover === 0 ? 0 : 1,
        notes: notes,
        numOfNotes: notes.filter(function (n) { return n.type !== 2; }).length,
        zOrder: ln.zOrder || 0
      };
    });

    const root = {
      formatVersion: 3,
      offset: Math.round(state.meta.offset || 0),
      chartTime: 0,
      judgeLineGroup: ['Default'],
      judgeLineList: lines,
      multiLineString: '0',
      multiScale: 1,
      xybind: false,
      timeTags: [],
      BPMList: bpms.map(function (b) {
        return { bpm: r6(b.bpm), startTime: beatToTriple(b.beat) };
      }),
      META: {
        RPEVersion: 150,
        offset: Math.round(state.meta.offset || 0),
        name: state.meta.name || 'Untitled',
        composer: state.meta.composer || 'Unknown',
        charter: state.meta.charter || 'Unknown',
        illustrator: state.meta.illustrator || 'Unknown',
        level: state.meta.level || 'IN Lv.0',
        song: musicName(state),
        background: 'background.png',
        id: ''
      }
    };
    if (state.areas && state.areas.length) root.blockAreaList = state.areas.map(areaToRPE);
    return root;
  }

  /* 噪域：Phigros 4.0 的 blockArea，坐标为渲染范围 0~1（左下为原点），时间单位为秒 */
  function areaToRPE(a) {
    const x1 = Math.min(a.x1, a.x2), x2 = Math.max(a.x1, a.x2);
    const y1 = Math.min(a.y1, a.y2), y2 = Math.max(a.y1, a.y2);
    const ev = a.ev || {};
    const sortT = function (l) { return (l || []).slice().sort(function (m, n) { return m.t - n.t; }); };
    return {
      topRightPercentage: { x: r6(x2), y: r6(y2) },
      bottomLeftPercentage: { x: r6(x1), y: r6(y1) },
      appearTime: r6(a.t0),
      enableTime: r6(a.t1),
      disableTime: r6(a.t2),
      disappearTime: r6(a.t3),
      isSubtract: !!a.subtract,
      rotateEvents: sortT(ev.rotate).map(function (e) {
        return {
          anchor: { x: r6(e.ax), y: r6(e.ay) },
          time: r6(e.t),
          easeType: e.e || 0,
          rotation: r6(e.deg)
        };
      }),
      moveEvents: sortT(ev.move).map(function (e) {
        return {
          endPosition: { x: r6(e.x), y: r6(e.y) },
          time: r6(e.t),
          easeTypeX: e.e || 0,
          easeTypeY: e.e || 0
        };
      }),
      scaleEvents: sortT(ev.scale).map(function (e) {
        return {
          anchor: { x: r6(e.ax), y: r6(e.ay) },
          time: r6(e.t),
          easeTypeX: e.e || 0,
          easeTypeY: e.e || 0,
          scale: { x: r6(e.sx), y: r6(e.sy) }
        };
      })
    };
  }

  function musicName(state) {
    if (state.audioName) {
      const m = String(state.audioName).match(/\.[a-z0-9]+$/i);
      return 'song' + (m ? m[0].toLowerCase() : '.mp3');
    }
    return 'song.mp3';
  }

  function yamlStr(s) {
    return '"' + String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
  }

  function updateInfoYML(text, meta) {
    const m = meta || {};
    let out = String(text || '');
    function put(key, val) {
      const re = new RegExp('^' + key + ':.*$', 'm');
      if (re.test(out)) out = out.replace(re, key + ': ' + val);
      else out = out.replace(/\s*$/, '') + '\n' + key + ': ' + val;
    }
    put('name', yamlStr(m.name || 'Untitled'));
    put('difficulty', (Math.round((+m.difficulty || 0) * 100) / 100).toFixed(2));
    put('level', yamlStr(m.level || 'IN Lv.0'));
    put('charter', yamlStr(m.charter || 'Unknown'));
    put('composer', yamlStr(m.composer || 'Unknown'));
    put('illustrator', yamlStr(m.illustrator || 'Unknown'));
    put('tip', yamlStr(m.tip || ''));
    put('backgroundDim', (m.bgDim == null ? 0.6 : +m.bgDim).toFixed(2));
    return out;
  }

  function buildInfoYML(state) {
    const m = state.meta;
    const diff = +m.difficulty || 0;
    const lines = [
      'name: ' + yamlStr(m.name || 'Untitled'),
      'difficulty: ' + (Math.round(diff * 100) / 100).toFixed(2),
      'level: ' + yamlStr(m.level || 'IN Lv.0'),
      'charter: ' + yamlStr(m.charter || 'Unknown'),
      'composer: ' + yamlStr(m.composer || 'Unknown'),
      'illustrator: ' + yamlStr(m.illustrator || 'Unknown'),
      'chart: "chart.json"',
      'music: ' + yamlStr(musicName(state)),
      'illustration: "background.png"',
      'previewStart: 0.0',
      'aspectRatio: 1.7777777778',
      'backgroundDim: ' + (m.bgDim == null ? 0.6 : (+m.bgDim).toFixed(2)),
      'tip: ' + yamlStr(m.tip || ''),
      'lineLength: 6.0',
      'offset: 0.0',
      'tags: []',
      'intro: ""',
      'holdPartialCover: false'
    ];
    return lines.join('\n') + '\n';
  }

  /* ---------- ZIP (store) ---------- */
  let CRC_TABLE = null;
  function crcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    CRC_TABLE = t;
    return t;
  }
  function crc32(data) {
    const t = crcTable();
    let c = 0xffffffff;
    for (let i = 0; i < data.length; i++) c = t[(c ^ data[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function zipStore(files) {
    const enc = new TextEncoder();
    const parts = [];
    const central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((Math.floor(now.getSeconds() / 2)) & 31);
    const dosDate = (((now.getFullYear() - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const nameBytes = enc.encode(f.name);
      const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
      const crc = crc32(data);
      const local = new Uint8Array(30 + nameBytes.length);
      const dv = new DataView(local.buffer);
      dv.setUint32(0, 0x04034b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true);
      dv.setUint16(10, dosTime, true);
      dv.setUint16(12, dosDate, true);
      dv.setUint32(14, crc, true);
      dv.setUint32(18, data.length, true);
      dv.setUint32(22, data.length, true);
      dv.setUint16(26, nameBytes.length, true);
      dv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      parts.push(local, data);
      central.push({ nameBytes: nameBytes, crc: crc, size: data.length, offset: offset });
      offset += local.length + data.length;
    }

    const cdParts = [];
    let cdSize = 0;
    for (let i = 0; i < central.length; i++) {
      const c = central[i];
      const h = new Uint8Array(46 + c.nameBytes.length);
      const dv = new DataView(h.buffer);
      dv.setUint32(0, 0x02014b50, true);
      dv.setUint16(4, 20, true);
      dv.setUint16(6, 20, true);
      dv.setUint16(8, 0x0800, true);
      dv.setUint16(10, 0, true);
      dv.setUint16(12, dosTime, true);
      dv.setUint16(14, dosDate, true);
      dv.setUint32(16, c.crc, true);
      dv.setUint32(20, c.size, true);
      dv.setUint32(24, c.size, true);
      dv.setUint16(28, c.nameBytes.length, true);
      dv.setUint16(30, 0, true);
      dv.setUint16(32, 0, true);
      dv.setUint16(34, 0, true);
      dv.setUint16(36, 0, true);
      dv.setUint32(38, 0, true);
      dv.setUint32(42, c.offset, true);
      h.set(c.nameBytes, 46);
      cdParts.push(h);
      cdSize += h.length;
    }

    const eocd = new Uint8Array(22);
    const dv2 = new DataView(eocd.buffer);
    dv2.setUint32(0, 0x06054b50, true);
    dv2.setUint16(4, 0, true);
    dv2.setUint16(6, 0, true);
    dv2.setUint16(8, central.length, true);
    dv2.setUint16(10, central.length, true);
    dv2.setUint32(12, cdSize, true);
    dv2.setUint32(16, offset, true);
    dv2.setUint16(20, 0, true);

    const all = parts.concat(cdParts, [eocd]);
    return new Blob(all, { type: 'application/zip' });
  }

  async function unzip(buf) {
    const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的 zip/pez 文件');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const out = {};
    const dec = new TextDecoder();
    for (let i = 0; i < count; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const compSize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const commentLen = dv.getUint16(p + 32, true);
      const localOff = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
      p += 46 + nameLen + extraLen + commentLen;

      const lNameLen = dv.getUint16(localOff + 26, true);
      const lExtraLen = dv.getUint16(localOff + 28, true);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      const raw = u8.subarray(dataStart, dataStart + compSize);
      if (method === 0) {
        out[name] = raw;
      } else if (method === 8) {
        if (typeof DecompressionStream === 'undefined') throw new Error('当前环境不支持解压 deflate，请改用未压缩的 zip 或直接导入 chart.json');
        const ds = new DecompressionStream('deflate-raw');
        const stream = new Blob([raw]).stream().pipeThrough(ds);
        out[name] = new Uint8Array(await new Response(stream).arrayBuffer());
      } else {
        throw new Error('不支持的压缩方式: ' + method);
      }
    }
    return out;
  }

  /* 简易 YAML（key: value）解析，够用于 info.yml */
  function parseSimpleYaml(text) {
    const obj = {};
    String(text).split(/\r?\n/).forEach(function (line) {
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*:\s*(.*)$/);
      if (!m) return;
      let v = m[2].trim();
      if (/^".*"$/.test(v)) v = v.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
      else if (/^'.*'$/.test(v)) v = v.slice(1, -1);
      else if (v === '[]') v = [];
      obj[m[1]] = v;
    });
    return obj;
  }

  function eventsToKfs(evs, mapper) {
    const mv = function (v) { return mapper ? mapper(v) : v; };
    const out = [];
    (evs || []).forEach(function (e) {
      const b = tripleToBeat(e.startTime);
      const k0 = { b: b, v: mv(e.start), e: +e.easingType || 1 };
      if (e.bezier) { const bz = normBezierPoints(e.bezierPoints); if (bz) k0.bz = bz; }
      if (isFinite(+e.easingLeft)) k0.el = +e.easingLeft;
      if (isFinite(+e.easingRight)) k0.er = +e.easingRight;
      out.push(k0);
      if (e.endTime) {
        const eb = tripleToBeat(e.endTime);
        if (eb > b + 1e-6) out.push({ b: eb, v: mv(e.end), e: 1 });
      }
    });
    out.sort(function (a, b) { return a.b - b.b; });
    const dedup = [];
    for (let i = 0; i < out.length; i++) {
      const v = typeof out[i].v === 'number' ? out[i].v : 0;
      if (dedup.length && Math.abs(dedup[dedup.length - 1].b - out[i].b) < 1e-6) dedup[dedup.length - 1] = { b: out[i].b, v: v, e: out[i].e };
      else dedup.push({ b: out[i].b, v: v, e: out[i].e });
    }
    return dedup;
  }

  /* RPE chart.json -> 编辑器内部 state */
  function parseRPE(json) {
    const meta = json.META || {};
    const bpms = (json.BPMList || []).map(function (b) {
      return { beat: tripleToBeat(b.startTime), bpm: +b.bpm || 120 };
    });
    if (!bpms.length) bpms.push({ beat: 0, bpm: 120 });

    function parseColorVal(v) {
      if (typeof v === 'string') {
        const m = String(v).trim().match(/^(?:0x|#)([0-9a-fA-F]{6,8})$/);
        if (m) {
          const h = m[1].length === 8 ? m[1].slice(2) : m[1];
          return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
        }
        return null;
      }
      if (Array.isArray(v) && v.length >= 3) return v.slice(0, 3).map(function (x) { return +x || 0; });
      return null;
    }
    function normEvs(arr, mapper) {
      const mv = function (v) { return mapper ? mapper(v) : v; };
      return (arr || []).map(function (e) {
        const st = tripleToBeat(e.startTime);
        const en = e.endTime != null ? tripleToBeat(e.endTime) : st;
        const sv = +e.start; const ev = e.end != null ? +e.end : sv;
        const o = {
          s: st, en: Math.max(st, en),
          sv: mv(isFinite(sv) ? sv : 0),
          ev: mv(isFinite(ev) ? ev : (isFinite(sv) ? sv : 0)),
          e: Math.round(+e.easingType || 1)
        };
        if (e.bezier) { const bz = normBezierPoints(e.bezierPoints); if (bz) o.bz = bz; }
        if (isFinite(+e.easingLeft)) o.el = +e.easingLeft;
        if (isFinite(+e.easingRight)) o.er = +e.easingRight;
        return o;
      }).sort(function (a, b) { return a.s - b.s || a.en - b.en; });
    }
    function pushColorKf(list, e) {
      const s = tripleToBeat(e.startTime);
      const sv = parseColorVal(e.start);
      if (sv) list.push({ b: s, v: sv, e: +e.easingType || 1 });
      if (e.endTime != null) {
        const en = tripleToBeat(e.endTime), ev = parseColorVal(e.end);
        if (ev && en > s + 1e-6) list.push({ b: en, v: ev, e: 1 });
      }
    }
    function dedupKfs(list) {
      list.sort(function (a, b) { return a.b - b.b; });
      const out = [];
      for (let i = 0; i < list.length; i++) {
        if (out.length && Math.abs(out[out.length - 1].b - list[i].b) < 1e-6) out[out.length - 1] = list[i];
        else out.push(list[i]);
      }
      return out;
    }

    const lines = (json.judgeLineList || []).map(function (jl, idx) {
      const rawLayers = Array.isArray(jl.eventLayers) ? jl.eventLayers.filter(Boolean) : [];
      const yOff = function (v) { return -(+v || 0) * RPE_Y_UNIT; };
      const rpeLayers = rawLayers.map(function (L0) {
        return {
          x: normEvs(L0.moveXEvents),
          y: normEvs(L0.moveYEvents, yOff),
          rot: normEvs(L0.rotateEvents),
          alpha: normEvs(L0.alphaEvents),
          speed: normEvs(L0.speedEvents)
        };
      });
      const first = rawLayers[0] || {};
      const ext = jl.extended || {};
      const colorKfs = [];
      (ext.colorEvents || []).forEach(function (e) { pushColorKf(colorKfs, e); });
      const textKfs = [];
      (ext.textEvents || []).forEach(function (e) {
        const s = tripleToBeat(e.startTime);
        const sv = typeof e.start === 'string' ? e.start : '';
        textKfs.push({ b: s, v: sv, e: +e.easingType || 1 });
        if (e.endTime != null) {
          const en = tripleToBeat(e.endTime);
          const ev = typeof e.end === 'string' ? e.end : sv;
          if (en > s + 1e-6) textKfs.push({ b: en, v: ev, e: 1 });
        }
      });
      const father = jl.father == null ? -1 : +jl.father;
      return {
        name: jl.Name || ('Line ' + (idx + 1)),
        group: jl.Group || 0,
        isCover: jl.isCover === 0 ? 0 : 1,
        zOrder: jl.zOrder || 0,
        father: (isFinite(father) && father >= 0) ? father : -1,
        rotateWithFather: jl.rotateWithFather === true || jl.rotateWithFather === 1,
        bpmfactor: +jl.bpmfactor || 1,
        rpeLayers: rpeLayers,
        kf: {
          x: eventsToKfs(first.moveXEvents),
          y: eventsToKfs(first.moveYEvents, rpeYToEdY),
          rot: eventsToKfs(first.rotateEvents),
          alpha: eventsToKfs(first.alphaEvents),
          speed: eventsToKfs(first.speedEvents),
          scaleX: eventsToKfs(ext.scaleXEvents),
          scaleY: eventsToKfs(ext.scaleYEvents),
          color: dedupKfs(colorKfs),
          text: dedupKfs(textKfs)
        }
      };
    });

    const notes = [];
    (json.judgeLineList || []).forEach(function (jl, li) {
      (jl.notes || []).forEach(function (n) {
        notes.push({
          line: li,
          type: n.type || 1,
          beat: tripleToBeat(n.startTime),
          holdEnd: tripleToBeat(n.endTime),
          x: +n.positionX || 0,
          speed: n.speed == null ? 1 : +n.speed,
          size: n.size == null ? 1 : +n.size,
          yOffset: +n.yOffset || 0,
          alpha: n.alpha == null ? 255 : +n.alpha,
          isFake: n.isFake ? 1 : 0,
          above: n.above == null ? 1 : +n.above
        });
      });
    });

    const areas = (json.blockAreaList || []).map(function (b) {
      const br = b.topRightPercentage || { x: 1, y: 1 };
      const bl = b.bottomLeftPercentage || { x: 0, y: 0 };
      const num = function (v, d) { const n = +v; return isFinite(n) ? n : (d || 0); };
      const ev = {
        move: (b.moveEvents || []).map(function (e) {
          const p = e.endPosition || {};
          return { t: num(e.time), x: num(p.x), y: num(p.y), e: num(e.easeTypeX != null ? e.easeTypeX : e.easeTypeY) };
        }),
        rotate: (b.rotateEvents || []).map(function (e) {
          const p = e.anchor || {};
          return { t: num(e.time), deg: num(e.rotation), ax: num(p.x), ay: num(p.y), e: num(e.easeType) };
        }),
        scale: (b.scaleEvents || []).map(function (e) {
          const p = e.anchor || {}, sc = e.scale || {};
          return { t: num(e.time), sx: num(sc.x, 1), sy: num(sc.y, 1), ax: num(p.x), ay: num(p.y), e: num(e.easeTypeX != null ? e.easeTypeX : e.easeTypeY) };
        })
      };
      return {
        x1: +bl.x, y1: +bl.y, x2: +br.x, y2: +br.y,
        t0: +b.appearTime || 0, t1: +b.enableTime || 0,
        t2: +b.disableTime || 0, t3: +b.disappearTime || 0,
        subtract: !!b.isSubtract, ev: ev
      };
    });

    return {
      meta: {
        name: meta.name || 'Untitled',
        composer: meta.composer || 'Unknown',
        charter: meta.charter || 'Unknown',
        illustrator: meta.illustrator || 'Unknown',
        level: meta.level || 'IN Lv.0',
        difficulty: 10,
        offset: +meta.offset || 0
      },
      bpms: bpms,
      lines: lines.length ? lines : null,
      notes: notes,
      areas: areas
    };
  }

  const api = {
    clamp: clamp,
    normBpms: normBpms,
    bpmAtBeat: bpmAtBeat,
    beatToSec: beatToSec,
    secToBeat: secToBeat,
    beatToTriple: beatToTriple,
    tripleToBeat: tripleToBeat,
    buildEvents: buildEvents,
    buildRPE: buildRPE,
    buildInfoYML: buildInfoYML,
    musicName: musicName,
    zipStore: zipStore,
    unzip: unzip,
    parseSimpleYaml: parseSimpleYaml,
    updateInfoYML: updateInfoYML,
    parseRPE: parseRPE,
    rpeEase: rpeEase,
    rpeProgress: rpeProgress,
    rpeYToEdY: rpeYToEdY,
    edYToRpeY: edYToRpeY,
    areaToRPE: areaToRPE
  };

  global.ChartLib = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
