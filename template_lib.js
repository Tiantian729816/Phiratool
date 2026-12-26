/* PhiraTool 4.3.27 内置模板库（222 套，8 大类 / 74 小类）
   纯数据 + 生成器，无外部依赖。app.js 通过 window.PhiraTplLib 读取。 */
(function () {
  'use strict';
  const CAT_DEFS = [
    { id: 'solo', name: '单线演出', lines: 1, subs: ['抖动', '脉冲', '闪现', '旋转', '缩放', '出入场', '弹跳', '摆动', '变色', '归位'] },
    { id: 'pair', name: '双线联动', lines: 2, subs: ['对称', '镜像', '交叉', '追光', '反向旋转', '呼吸', '弹跳', '波动'] },
    { id: 'array', name: '多线阵列', lines: 4, subs: ['平行波浪', '扇形展开', '菱形', '方阵', '圆环', '星环', '阶梯', '隧道', '镜像门', '旋转花环'] },
    { id: 'rhythm', name: '节奏事件流', lines: 1, subs: ['节拍脉冲', '重拍闪现', '连续摆动', '加速旋转', '减速定格', '波浪', '呼吸', '闪烁', '弹跳', '错位'] },
    { id: 'layer', name: '前后景编排', lines: 2, subs: ['前景旋转', '背景呼吸', '前景闪现', '背景摆动', '分层缩放', '分层旋转', '分层跳动', '前景归位'] },
    { id: 'burst', name: '高潮组合技', lines: 4, subs: ['爆发', '旋转风暴', '方阵闪现', '圆环扩散', '交叉追光', '星环脉冲', '波浪组合', '镜像爆发'] },
    { id: 'style', name: '风格情绪', lines: 2, subs: ['科技', '电子', '轻快', '史诗', '悬疑', '梦幻', '机械', '霓虹', '故障', '温柔'] },
    { id: 'layout', name: '判定线布局', lines: 4, subs: ['水平', '垂直', '交叉', '扇形', '菱形', '圆环', '阶梯', '波浪', '螺旋', '双门'] }
  ];
  const VARIANTS = [
    { suffix: '轻', dur: 2, power: 0.70, tag: '短 · 轻幅度' },
    { suffix: '标准', dur: 4, power: 1.00, tag: '中 · 标准幅度' },
    { suffix: '强', dur: 8, power: 1.35, tag: '长 · 强幅度' }
  ];
  function lineCountFor(cat, subIdx) {
    if (cat.id === 'array') return 3 + (subIdx % 4);
    if (cat.id === 'burst') return 3 + (subIdx % 3);
    if (cat.id === 'style') return subIdx % 3 === 0 ? 2 : 1;
    if (cat.id === 'layout') return 2 + (subIdx % 5);
    if (cat.id === 'rhythm') return subIdx === 9 ? 2 : 1;
    return cat.lines || 1;
  }
  const LIST = [];
  CAT_DEFS.forEach(function (cat) {
    cat.subs.forEach(function (sub, si) {
      VARIANTS.forEach(function (v, vi) {
        const n = lineCountFor(cat, si);
        LIST.push({
          id: cat.id + '_' + si + '_' + vi,
          catId: cat.id, cat: cat.name, sub: sub, variant: vi, suffix: v.suffix,
          name: sub + ' · ' + v.suffix,
          desc: cat.name + ' / ' + sub + ' · ' + n + ' 条判定线 · ' + v.dur + ' 拍 · ' + v.tag,
          lines: n, dur: v.dur, power: v.power, kind: cat.id, subIdx: si
        });
      });
    });
  });
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function build(tpl, baseBeat, startLine, power, opts) {
    opts = opts || {};
    const out = [];
    const mult = (power == null ? 1 : +power) * (tpl.power || 1);
    const dur = Math.max(1, tpl.dur || 4);
    const N = Math.max(1, tpl.lines || 1);
    const bases = opts.bases || [];
    function baseOf(i) {
      const b = bases[i] || {};
      return {
        x: +b.x || 0, y: b.y == null ? -320 : +b.y, rot: +b.rot || 0,
        alpha: b.alpha == null ? 240 : +b.alpha, speed: b.speed == null ? 1 : +b.speed,
        scaleX: b.scaleX == null ? 1 : +b.scaleX, scaleY: b.scaleY == null ? 1 : +b.scaleY,
        color: Array.isArray(b.color) ? b.color.slice(0, 3) : [180, 210, 255]
      };
    }
    function add(role, prop, t, v, e) {
      role = clamp(Math.round(role), 0, N - 1);
      t = Math.max(0, Math.min(dur, +t || 0));
      let val = v;
      if (prop === 'x') val = clamp(val, -675, 675);
      else if (prop === 'y') val = clamp(val, -610, -55);
      else if (prop === 'rot') val = clamp(val, -540, 540);
      else if (prop === 'alpha') val = clamp(val, 0, 255);
      else if (prop === 'speed') val = clamp(val, 0.2, 12);
      else if (prop === 'scaleX' || prop === 'scaleY') val = clamp(val, 0.1, 4);
      else if (prop === 'color') val = [clamp(Math.round(val[0]), 0, 255), clamp(Math.round(val[1]), 0, 255), clamp(Math.round(val[2]), 0, 255)];
      else val = +val || 0;
      out.push({ line: startLine + role, prop: prop, beat: r3(baseBeat + t), value: val, ease: e == null ? 1 : e });
    }
    function steps(perBeat) { return Math.max(2, Math.round(dur * (perBeat || 2))); }
    function sine(role, prop, base, amp, cycles, phase, perBeat) {
      const n = steps(perBeat || 2);
      for (let k = 0; k <= n; k++) {
        const t = dur * k / n;
        add(role, prop, t, base + amp * Math.sin((k / n) * Math.PI * 2 * (cycles || 1) + (phase || 0)), 1);
      }
    }
    function pulse(role, prop, base, amp, cycles, phase, perBeat) {
      const n = steps(perBeat || 2);
      for (let k = 0; k <= n; k++) {
        const t = dur * k / n;
        const w = (Math.sin((k / n) * Math.PI * 2 * (cycles || 1) + (phase || 0)) + 1) / 2;
        add(role, prop, t, base + amp * w, 3);
      }
    }
    function flash(role, n, low) {
      for (let k = 0; k <= n; k++) {
        const t = dur * k / n;
        const b = baseOf(role);
        add(role, 'alpha', t, k % 2 ? (low == null ? 50 : low) : b.alpha, k % 2 ? 3 : 3);
      }
    }
    function jump(role, prop, base, amp, every) {
      const n = Math.round(dur / (every || 1));
      add(role, prop, 0, base, 3);
      for (let k = 1; k <= n; k++) {
        add(role, prop, dur * (k - 0.5) / n, base + amp, 3);
        add(role, prop, dur * k / n, base, 3);
      }
    }
    function setPose(role, x, y, rot, e) {
      if (x != null) add(role, 'x', 0, x, e == null ? 1 : e);
      if (y != null) add(role, 'y', 0, y, e == null ? 1 : e);
      if (rot != null) add(role, 'rot', 0, rot, e == null ? 1 : e);
    }
    function formationPose(subIdx, i, n, t) {
      const u = n <= 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const ang = n <= 1 ? 0 : (i / n) * Math.PI * 2;
      const spin = t * Math.PI * 2;
      switch (subIdx) {
        case 0: return { x: u * 260 + Math.sin(spin + i * .7) * 30, y: -320 + (i % 2 ? 1 : -1) * 45 + Math.cos(spin + i) * 18, rot: 0 };
        case 1: return { x: i * 120 - 180, y: -320, rot: 90 };
        case 2: return { x: u * 220, y: -320, rot: (i % 2 ? 1 : -1) * 45 + Math.sin(spin + i) * 12 };
        case 3: return { x: u * 280, y: -320, rot: u * 35 };
        case 4: return { x: Math.cos(ang + spin) * 210, y: -320 + Math.sin(ang + spin) * 110, rot: (ang * 180 / Math.PI) % 180 };
        case 5: return { x: Math.cos(ang + spin) * (160 + (i % 2) * 70), y: -320 + Math.sin(ang + spin) * (75 + (i % 2) * 35), rot: (i * 45 + t * 120) % 360 };
        case 6: return { x: (i - (n - 1) / 2) * 130, y: -410 + i * 45, rot: 0 };
        case 7: return { x: u * (110 + Math.sin(spin) * 45), y: -320, rot: Math.sin(spin + i) * 20 };
        case 8: return { x: (i % 2 ? 1 : -1) * (130 + t * 80 * (i % 2 ? 1 : -1) + (i / n) * 40), y: -320 + (i - n / 2) * 28, rot: 0 };
        default: return { x: Math.cos(ang + spin * 1.5) * 230, y: -320 + Math.sin(ang + spin * 1.5) * 125, rot: (i * 60 + t * 240) % 360 };
      }
    }
    function layoutFormation(subIdx, i, n, t) {
      const u = n <= 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const ang = n <= 1 ? 0 : (i / n) * Math.PI * 2;
      switch (subIdx) {
        case 0: return { x: u * 300, y: -320 + Math.sin(t * Math.PI * 2 + i) * 14, rot: 0 };
        case 1: return { x: (i - (n - 1) / 2) * 140, y: -320 + Math.sin(t * Math.PI * 2 + i * .6) * 14, rot: 90 };
        case 2: return { x: u * 220, y: -320, rot: (i % 2 ? 1 : -1) * 42 + Math.sin(t * Math.PI * 2) * 8 };
        case 3: return { x: u * 220 * Math.cos(t * Math.PI * .5), y: -320 + Math.sin(t * Math.PI) * 40, rot: u * 38 };
        case 4: return { x: Math.cos(ang) * 220, y: -320 + Math.sin(ang) * 115, rot: 0 };
        case 5: return { x: Math.cos(ang + t) * 210, y: -320 + Math.sin(ang + t) * 110, rot: (i * 90 + t * 120) % 360 };
        case 6: return { x: u * 240, y: -420 + i * 42 + Math.sin(t * Math.PI * 2 + i) * 10, rot: 0 };
        case 7: return { x: u * 300, y: -320 + Math.sin(u * Math.PI * 1.5 + t * Math.PI * 2) * 70, rot: 0 };
        case 8: return { x: Math.cos(i * 1.15 + t * 2) * (80 + i * 34), y: -320 + Math.sin(i * 1.15 + t * 2) * (50 + i * 24), rot: i * 55 };
        default: return { x: (i % 2 ? 1 : -1) * (110 + (1 - t) * 130), y: -320 + (i - n / 2) * 34, rot: 0 };
      }
    }

    if (tpl.kind === 'solo') {
      const b = baseOf(0), s = tpl.subIdx, amp = mult;
      if (s === 0) { sine(0, 'x', b.x, 55 * amp, 3, 0, 3); sine(0, 'y', b.y, 28 * amp, 3, 1.2, 3); sine(0, 'rot', b.rot, 8 * amp, 4, 0, 3); }
      else if (s === 1) { pulse(0, 'scaleX', b.scaleX, .18 * amp, 3, 0, 2); pulse(0, 'scaleY', b.scaleY, .18 * amp, 3, 0, 2); pulse(0, 'alpha', b.alpha, -50 * amp, 3, 0, 2); }
      else if (s === 2) { flash(0, Math.max(4, Math.round(dur * 2)), 35); }
      else if (s === 3) { add(0, 'rot', 0, b.rot, 1); add(0, 'rot', dur, b.rot + (tpl.variant === 0 ? 90 : 180) * amp, 3); }
      else if (s === 4) { add(0, 'scaleX', 0, b.scaleX, 1); add(0, 'scaleY', 0, b.scaleY, 1); add(0, 'scaleX', dur / 2, b.scaleX * (1 + .3 * amp), 3); add(0, 'scaleY', dur / 2, b.scaleY * (1 + .3 * amp), 3); add(0, 'scaleX', dur, b.scaleX, 3); add(0, 'scaleY', dur, b.scaleY, 3); }
      else if (s === 5) { add(0, 'alpha', 0, 0, 1); add(0, 'x', 0, b.x, 1); add(0, 'alpha', dur * .25, b.alpha, 3); add(0, 'x', dur * .5, b.x, 1); add(0, 'x', dur, b.x + (tpl.variant % 2 ? -280 : 280) * amp, 3); add(0, 'alpha', dur, 0, 3); }
      else if (s === 6) { jump(0, 'y', b.y, 65 * amp, Math.max(.5, dur / 4)); }
      else if (s === 7) { sine(0, 'x', b.x, 150 * amp, 2, 0, 2); sine(0, 'rot', b.rot, 14 * amp, 2, .8, 2); }
      else if (s === 8) {
        const c0 = b.color, c1 = [255, 120 + (tpl.variant * 35) % 120, 190];
        add(0, 'color', 0, c0, 1); add(0, 'color', dur * .35, c1, 3); add(0, 'color', dur * .7, [120, 220, 255], 3); add(0, 'color', dur, c0, 3);
        pulse(0, 'alpha', b.alpha, -45 * amp, 3, 0, 2);
      } else if (s === 9) {
        add(0, 'x', 0, b.x, 1); add(0, 'y', 0, b.y, 1); add(0, 'rot', 0, b.rot, 1);
        add(0, 'x', dur * .6, 0, 3); add(0, 'y', dur * .6, -320, 3); add(0, 'rot', dur * .6, 0, 3);
        add(0, 'alpha', dur * .6, b.alpha, 3);
      }
    } else if (tpl.kind === 'pair') {
      const s = tpl.subIdx, amp = mult, b0 = baseOf(0), b1 = baseOf(1);
      if (s === 0) { sine(0, 'x', b0.x, 110 * amp, 2, 0, 2); sine(1, 'x', b1.x, 110 * amp, 2, Math.PI, 2); }
      else if (s === 1) { add(0, 'rot', 0, b0.rot, 1); add(0, 'rot', dur, b0.rot + 45 * amp, 3); add(1, 'rot', 0, b1.rot, 1); add(1, 'rot', dur, b1.rot - 45 * amp, 3); add(0, 'x', dur / 2, b0.x - 120 * amp, 3); add(1, 'x', dur / 2, b1.x + 120 * amp, 3); }
      else if (s === 2) { add(0, 'x', 0, b0.x, 1); add(1, 'x', 0, b1.x, 1); add(0, 'x', dur / 2, b1.x, 3); add(1, 'x', dur / 2, b0.x, 3); add(0, 'x', dur, b0.x, 3); add(1, 'x', dur, b1.x, 3); }
      else if (s === 3) { pulse(0, 'alpha', b0.alpha, -100 * amp, 3, 0, 2); pulse(1, 'alpha', b1.alpha, -100 * amp, 3, Math.PI, 2); }
      else if (s === 4) { add(0, 'rot', 0, b0.rot, 3); add(0, 'rot', dur, b0.rot + 180 * amp, 3); add(1, 'rot', 0, b1.rot, 3); add(1, 'rot', dur, b1.rot - 180 * amp, 3); }
      else if (s === 5) { pulse(0, 'scaleX', b0.scaleX, .22 * amp, 2, 0, 2); pulse(0, 'scaleY', b0.scaleY, .22 * amp, 2, 0, 2); pulse(1, 'scaleX', b1.scaleX, .22 * amp, 2, Math.PI, 2); pulse(1, 'scaleY', b1.scaleY, .22 * amp, 2, Math.PI, 2); }
      else if (s === 6) { jump(0, 'y', b0.y, 55 * amp, Math.max(.5, dur / 4)); jump(1, 'y', b1.y, 55 * amp, Math.max(.5, dur / 4)); }
      else { sine(0, 'x', b0.x, 80 * amp, 3, 0, 3); sine(1, 'x', b1.x, 80 * amp, 3, 1.6, 3); sine(0, 'rot', b0.rot, 8 * amp, 3, 0, 3); sine(1, 'rot', b1.rot, 8 * amp, 3, 1.6, 3); }
    } else if (tpl.kind === 'array' || tpl.kind === 'layout') {
      const s = tpl.subIdx, useLayout = tpl.kind === 'layout';
      for (let i = 0; i < N; i++) {
        const p0 = useLayout ? layoutFormation(s, i, N, 0) : formationPose(s, i, N, 0);
        setPose(i, p0.x, p0.y, p0.rot, 1);
        const kn = Math.max(2, Math.round(dur / 2));
        for (let k = 1; k <= kn; k++) {
          const t = dur * k / kn;
          const p = useLayout ? layoutFormation(s, i, N, k / kn) : formationPose(s, i, N, k / kn);
          add(i, 'x', t, p.x, 3); add(i, 'y', t, p.y, 3); add(i, 'rot', t, p.rot, 3);
        }
        if (tpl.kind === 'array' && (s === 4 || s === 5 || s === 9)) { add(i, 'alpha', 0, baseOf(i).alpha, 1); pulse(i, 'alpha', baseOf(i).alpha, -70 * mult, 2, i * .7, 2); }
        if (tpl.kind === 'burst') { /* not here */ }
      }
    } else if (tpl.kind === 'rhythm') {
      const s = tpl.subIdx, b0 = baseOf(0), b1 = baseOf(1), amp = mult;
      if (s === 0) { pulse(0, 'scaleX', b0.scaleX, .16 * amp, dur, 0, 4); pulse(0, 'scaleY', b0.scaleY, .16 * amp, dur, 0, 4); pulse(0, 'alpha', b0.alpha, -55 * amp, dur, 0, 4); }
      else if (s === 1) { flash(0, Math.max(4, Math.round(dur * 2)), 30); }
      else if (s === 2) { sine(0, 'x', b0.x, 130 * amp, dur, 0, 4); }
      else if (s === 3) { for (let k = 0; k <= Math.round(dur * 2); k++) { const t = dur * k / Math.round(dur * 2); add(0, 'rot', t, b0.rot + (k * k / Math.max(1, dur * 2)) * 18 * amp, 1); } }
      else if (s === 4) { add(0, 'rot', 0, b0.rot, 1); add(0, 'rot', dur * .35, b0.rot + 140 * amp, 3); add(0, 'rot', dur, b0.rot + 200 * amp, 1); }
      else if (s === 5) { sine(0, 'y', b0.y, 55 * amp, 2, 0, 3); sine(0, 'x', b0.x, 60 * amp, 2, 1.1, 3); }
      else if (s === 6) { pulse(0, 'scaleX', b0.scaleX, .2 * amp, 2, 0, 3); pulse(0, 'scaleY', b0.scaleY, .2 * amp, 2, 0, 3); pulse(0, 'alpha', b0.alpha, -60 * amp, 2, 0, 3); }
      else if (s === 7) { flash(0, Math.max(8, Math.round(dur * 4)), 25); }
      else if (s === 8) { jump(0, 'y', b0.y, 70 * amp, Math.max(.4, dur / 6)); }
      else { pulse(0, 'alpha', b0.alpha, -90 * amp, dur, 0, 3); pulse(1, 'alpha', b1.alpha, -90 * amp, dur, Math.PI, 3); sine(0, 'rot', b0.rot, 10 * amp, 2, 0, 2); sine(1, 'rot', b1.rot, 10 * amp, 2, Math.PI, 2); }
    } else if (tpl.kind === 'layer') {
      const s = tpl.subIdx, amp = mult, b0 = baseOf(0), b1 = baseOf(1);
      if (s === 0) { add(0, 'rot', 0, b0.rot, 3); add(0, 'rot', dur, b0.rot + 120 * amp, 3); sine(1, 'alpha', b1.alpha, -40, 2, 0, 2); }
      else if (s === 1) { pulse(1, 'scaleX', b1.scaleX, .2 * amp, 2, 0, 2); pulse(1, 'scaleY', b1.scaleY, .2 * amp, 2, 0, 2); sine(0, 'x', b0.x, 40 * amp, 2, 0, 2); }
      else if (s === 2) { flash(0, Math.max(4, Math.round(dur * 2)), 30); sine(1, 'rot', b1.rot, 8, 2, 0, 2); }
      else if (s === 3) { sine(1, 'x', b1.x, 110 * amp, 2, 0, 2); sine(1, 'rot', b1.rot, 10 * amp, 2, 0, 2); add(0, 'alpha', 0, b0.alpha, 1); }
      else if (s === 4) { pulse(0, 'scaleX', b0.scaleX, .15 * amp, 2, 0, 2); pulse(0, 'scaleY', b0.scaleY, .15 * amp, 2, 0, 2); pulse(1, 'scaleX', b1.scaleX, .28 * amp, 2, Math.PI, 2); pulse(1, 'scaleY', b1.scaleY, .28 * amp, 2, Math.PI, 2); }
      else if (s === 5) { sine(0, 'rot', b0.rot, 20 * amp, 2, 0, 2); sine(1, 'rot', b1.rot, 35 * amp, 2, Math.PI, 2); }
      else if (s === 6) { jump(0, 'y', b0.y, 55 * amp, Math.max(.5, dur / 4)); jump(1, 'y', b1.y, 30 * amp, Math.max(.5, dur / 4)); }
      else { add(0, 'x', 0, b0.x, 1); add(0, 'y', 0, b0.y, 1); add(0, 'rot', 0, b0.rot, 1); add(0, 'x', dur * .7, 0, 3); add(0, 'y', dur * .7, -320, 3); add(0, 'rot', dur * .7, 0, 3); pulse(1, 'alpha', b1.alpha, -35, 2, 0, 2); }
    } else if (tpl.kind === 'burst') {
      const s = tpl.subIdx, amp = mult;
      for (let i = 0; i < N; i++) {
        const phase = i / N * Math.PI * 2;
        const bx = (i - (N - 1) / 2) * 120, by = -320 + (i % 2 ? 35 : -35);
        add(i, 'x', 0, bx, 1); add(i, 'y', 0, by, 1); add(i, 'rot', 0, 0, 1);
        const n = Math.max(3, Math.round(dur / 2));
        for (let k = 1; k <= n; k++) {
          const t = dur * k / n, u = k / n;
          let dx, dy, dr;
          if (s === 0) { dx = bx * (1 + u * .8); dy = by - u * 60 * amp; dr = u * 180 * amp; }
          else if (s === 1) { dx = Math.cos(phase + u * Math.PI * 2) * (150 + 60 * amp); dy = -320 + Math.sin(phase + u * Math.PI * 2) * 95; dr = u * 360 * amp; }
          else if (s === 2) { dx = bx + Math.sin(u * Math.PI * 4 + i) * 25; dy = by; dr = (i % 2 ? 1 : -1) * u * 90 * amp; }
          else if (s === 3) { dx = Math.cos(phase) * (120 + u * 140 * amp); dy = -320 + Math.sin(phase) * (65 + u * 70 * amp); dr = phase * 180 / Math.PI + u * 90; }
          else if (s === 4) { dx = bx * (1 - u * 1.2); dy = by + (i % 2 ? 1 : -1) * u * 80 * amp; dr = (i % 2 ? 1 : -1) * u * 110 * amp; }
          else if (s === 5) { dx = Math.cos(phase + u * Math.PI * 3) * (150 + (i % 2) * 55); dy = -320 + Math.sin(phase + u * Math.PI * 3) * 90; dr = u * 260 * amp; }
          else if (s === 6) { dx = bx + Math.sin(u * Math.PI * 3 + i * .7) * 50 * amp; dy = by + Math.cos(u * Math.PI * 3 + i) * 40 * amp; dr = Math.sin(u * Math.PI * 2 + i) * 25; }
          else { dx = (i % 2 ? 1 : -1) * (80 + u * 210 * amp); dy = -320 + (i - N / 2) * 25 + Math.sin(u * Math.PI * 2 + i) * 30; dr = (i % 2 ? 1 : -1) * 45 * amp + u * 70; }
          add(i, 'x', t, dx, 3); add(i, 'y', t, dy, 3); add(i, 'rot', t, dr, 3);
        }
        pulse(i, 'alpha', baseOf(i).alpha, -85 * amp, 2, phase, 2);
        if (s === 2 || s === 7) flash(i, Math.max(4, Math.round(dur * 2)), 40);
      }
    } else if (tpl.kind === 'style') {
      const s = tpl.subIdx, b0 = baseOf(0), b1 = baseOf(1), amp = mult;
      if (s === 0) { for (let k = 0; k <= dur * 2; k++) add(0, 'rot', k * .5, ((k % 2) ? 1 : -1) * 28 * amp, 1); sine(0, 'x', b0.x, 45 * amp, 4, 0, 4); flash(0, dur * 2, 90); }
      else if (s === 1) { pulse(0, 'speed', b0.speed, 1.5 * amp, dur, 0, 4); pulse(0, 'scaleX', b0.scaleX, .14 * amp, dur, 0, 4); pulse(0, 'scaleY', b0.scaleY, .14 * amp, dur, 0, 4); }
      else if (s === 2) { jump(0, 'y', b0.y, 38 * amp, .5); sine(0, 'rot', b0.rot, 9 * amp, 4, 0, 4); }
      else if (s === 3) { add(0, 'scaleX', 0, b0.scaleX, 1); add(0, 'scaleY', 0, b0.scaleY, 1); add(0, 'scaleX', dur, b0.scaleX * (1.25 + amp * .15), 3); add(0, 'scaleY', dur, b0.scaleY * (1.25 + amp * .15), 3); add(0, 'rot', 0, b0.rot, 1); add(0, 'rot', dur, b0.rot + 35 * amp, 3); add(0, 'color', 0, b0.color, 1); add(0, 'color', dur, [255, 215, 160], 3); }
      else if (s === 4) { for (let k = 0; k <= dur * 3; k++) add(0, 'x', k / 3, b0.x + ((k * 7919) % 21 - 10) * 3 * amp, 1); flash(0, dur * 2, 70); }
      else if (s === 5) { sine(0, 'y', b0.y, 42 * amp, 1.5, 0, 2); sine(0, 'x', b0.x, 70 * amp, 1.5, Math.PI / 2, 2); pulse(0, 'scaleX', b0.scaleX, .12 * amp, 1.5, 0, 2); pulse(0, 'scaleY', b0.scaleY, .12 * amp, 1.5, 0, 2); add(0, 'color', 0, b0.color, 1); add(0, 'color', dur * .5, [185, 160, 255], 3); add(0, 'color', dur, [140, 235, 255], 3); }
      else if (s === 6) { for (let k = 0; k <= dur * 2; k++) add(0, 'rot', k * .5, b0.rot + Math.floor(k / 2) * 90, 1); for (let k = 0; k <= dur; k++) add(0, 'x', k, b0.x + ((k % 2) ? 45 : 0), 1); }
      else if (s === 7) { for (let k = 0; k <= dur * 2; k++) { const cols = [[255, 90, 140], [90, 220, 255], [190, 120, 255], [255, 225, 120]]; add(0, 'color', k * .5, cols[k % cols.length], 3); } pulse(0, 'alpha', b0.alpha, -70 * amp, dur, 0, 4); }
      else if (s === 8) { for (let k = 0; k <= dur * 4; k++) { add(0, 'x', k * .25, b0.x + ((k % 3) === 0 ? 0 : ((k % 2 ? 1 : -1) * 90 * amp)), 1); add(0, 'alpha', k * .25, (k % 3) === 0 ? b0.alpha : 40, 1); } }
      else { sine(0, 'x', b0.x, 48 * amp, 1.2, 0, 2); sine(0, 'rot', b0.rot, 5 * amp, 1.2, .5, 2); add(0, 'alpha', 0, b0.alpha, 3); add(0, 'alpha', dur, Math.max(60, b0.alpha * .55), 3); if (N > 1) pulse(1, 'alpha', b1.alpha, -45, 1.5, 0, 2); }
    }
    return out;
  }

  /* ===== 4.3.28 假音符模板库（8 大类 / 40 小类 / 80 套）
     参数：types 音符类型偏好；xMode 位置模式；spread 横向散开(px)；beatOff 错拍(拍)；
     earlyBias 提前/延迟；speedMul 速度倍率；size/alpha 观感；lineMode 0装饰线/1同线；
     prefArousal 音乐能量偏好（0 低潮 ~ 1 高潮）。 */
  const FAKE_CATS = [
    { id: 'scatter', name: '散点干扰', base: { xMode: 'scatter', types: [1, 1, 3, 4], spread: 190, beatOff: .22, speedMul: .66, size: 1, alpha: 220, lineMode: 0, prefArousal: .55 },
      subs: [
        { name: '左右散点', p: { spread: 205 } },
        { name: '边缘散布', p: { xMode: 'edge', spread: 238 } },
        { name: '中心星点', p: { xMode: 'center', spread: 112 } },
        { name: '密集散落', p: { spread: 236, beatOff: .15 } },
        { name: '稀疏点缀', p: { spread: 152, beatOff: .31 } }
      ] },
    { id: 'offbeat', name: '错拍重影', base: { xMode: 'mirror', types: [1, 1, 4], spread: 165, beatOff: .29, speedMul: .62, size: 1, alpha: 212, lineMode: 0, prefArousal: .5 },
      subs: [
        { name: '延迟半拍', p: { earlyBias: false, beatOff: .34 } },
        { name: '提前半拍', p: { earlyBias: true, beatOff: .34 } },
        { name: '双拍错位', p: { beatOff: .42 } },
        { name: '切分重影', p: { beatOff: .25, types: [1, 3, 1] } },
        { name: '反拍残影', p: { beatOff: .38, xMode: 'scatter' } }
      ] },
    { id: 'mirror', name: '对称反相', base: { xMode: 'mirror', types: [1, 3, 4], spread: 188, beatOff: .23, speedMul: .65, size: 1, alpha: 224, lineMode: 0, prefArousal: .58 },
      subs: [
        { name: '镜像对称', p: { beatOff: .2 } },
        { name: '双侧交叉', p: { spread: 224, types: [3, 1, 4] } },
        { name: '中心留白', p: { xMode: 'edge', spread: 232 } },
        { name: '反向呼应', p: { beatOff: .3, types: [1, 4, 1] } },
        { name: '左右夹击', p: { spread: 246, beatOff: .16 } }
      ] },
    { id: 'burst', name: '高潮爆发', base: { xMode: 'scatter', types: [3, 3, 1, 4], spread: 252, beatOff: .14, speedMul: .8, size: 1.04, alpha: 238, lineMode: 0, prefArousal: .92 },
      subs: [
        { name: '高潮齐射', p: { spread: 268, beatOff: .1 } },
        { name: '双侧爆发', p: { xMode: 'mirror', spread: 258 } },
        { name: '快速闪烁', p: { beatOff: .09, types: [3, 4, 1, 3] } },
        { name: '密集干扰', p: { spread: 236, beatOff: .12, types: [1, 3, 4] } },
        { name: '变速冲刺', p: { speedMul: 1.02, types: [3, 3, 4] } }
      ] },
    { id: 'calm', name: '低潮轻扰', base: { xMode: 'scatter', types: [1, 4, 1], spread: 128, beatOff: .34, speedMul: .5, size: .98, alpha: 192, lineMode: 0, prefArousal: .16 },
      subs: [
        { name: '气泡漂浮', p: { spread: 142, types: [4, 1, 4] } },
        { name: '慢速散落', p: { speedMul: .42, beatOff: .38 } },
        { name: '柔软残影', p: { alpha: 176, spread: 118 } },
        { name: '稀疏点缀', p: { spread: 105, beatOff: .44 } },
        { name: '安静贴线', p: { lineMode: 1, spread: 96, beatOff: .3 } }
      ] },
    { id: 'line', name: '判定线伪装', base: { xMode: 'scatter', types: [1, 1, 4], spread: 142, beatOff: .24, speedMul: .62, size: 1, alpha: 214, lineMode: 1, prefArousal: .46 },
      subs: [
        { name: '贴线重影', p: { spread: 118, beatOff: .26 } },
        { name: '装饰线散点', p: { lineMode: 0, spread: 176 } },
        { name: '线端干扰', p: { xMode: 'edge', spread: 226, beatOff: .2 } },
        { name: '线尾残影', p: { beatOff: .36, speedMul: .54 } },
        { name: '判定线交错', p: { xMode: 'mirror', spread: 158, types: [3, 1, 4] } }
      ] },
    { id: 'edge', name: '边缘游走', base: { xMode: 'edge', types: [1, 4, 1], spread: 228, beatOff: .26, speedMul: .6, size: 1, alpha: 208, lineMode: 0, prefArousal: .42 },
      subs: [
        { name: '左缘游走', p: { edgeSide: -1, spread: 236 } },
        { name: '右缘游走', p: { edgeSide: 1, spread: 236 } },
        { name: '双边巡逻', p: { spread: 246, beatOff: .2 } },
        { name: '上下边缘', p: { edgeSide: 0, spread: 218 } },
        { name: '边角闪烁', p: { edgeSide: 0, spread: 252, alpha: 228 } }
      ] },
    { id: 'mix', name: '混合炫技', base: { xMode: 'scatter', types: [1, 3, 4], spread: 218, beatOff: .21, speedMul: .7, size: 1.01, alpha: 226, lineMode: 0, prefArousal: .62 },
      subs: [
        { name: '快慢混合', p: { speedMul: .78, beatOff: .17 } },
        { name: '远近交错', p: { spread: 246, xMode: 'center' } },
        { name: '上下夹击', p: { xMode: 'mirror', spread: 236, types: [3, 3, 4] } },
        { name: '波浪起伏', p: { beatOff: .28, speedMul: .64, types: [4, 1, 3] } },
        { name: '随机炫技', p: { spread: 260, beatOff: .15, alpha: 232 } }
      ] }
  ];
  const FAKE_LIST = [];
  FAKE_CATS.forEach(function (cat) {
    cat.subs.forEach(function (sb, si) {
      [{ suffix: '轻', m: .84, mb: 1.16, ms: .9, ma: -14 }, { suffix: '强', m: 1.18, mb: .82, ms: 1.1, ma: 8 }].forEach(function (v, vi) {
        const p = Object.assign({}, cat.base, sb.p, {});
        p.spread = Math.round((p.spread || 190) * v.m);
        p.beatOff = Math.round((p.beatOff || .22) * v.mb * 100) / 100;
        p.speedMul = Math.round((p.speedMul || .65) * v.ms * 100) / 100;
        p.alpha = Math.max(140, Math.min(250, (p.alpha || 220) + v.ma));
        p.size = Math.round((p.size || 1) * (vi ? 1.03 : .98) * 100) / 100;
        p.power = vi ? 1.25 : .82;
        p.types = (p.types || [1, 1, 3, 4]).slice();
        FAKE_LIST.push({
          id: 'fake_' + cat.id + '_' + si + '_' + vi,
          catId: cat.id, cat: cat.name, sub: sb.name, variant: vi, suffix: v.suffix,
          name: sb.name + ' · ' + v.suffix,
          desc: cat.name + ' / ' + sb.name + ' · ' + (vi ? '强干扰' : '轻干扰') + ' · 横向散开 ' + p.spread + 'px · 错拍 ' + p.beatOff + ' 拍',
          params: p
        });
      });
    });
  });
  window.PhiraFakeTplLib = { cats: FAKE_CATS, list: FAKE_LIST };

  window.PhiraTplLib = { cats: CAT_DEFS, list: LIST, variants: VARIANTS, build: build, lineCountFor: lineCountFor };
})();
