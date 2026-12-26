/* RPEN 工具引擎（移植自 RPEN/rpen-next 的曲线轨迹、文字/图片噪域拟合，按 PhiraTool 轻量化）
 * 纯浏览器脚本，不依赖模块加载器；供 app.js 中的 RPEN 面板、一键生成和 30 万条组合库调用。 */
(function (global) {
  'use strict';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }

  /* ---------------- 缓动（移植自 RPEN core/easing.mjs） ---------------- */
  var halfPi = Math.PI / 2;
  var back = 1.70158;
  var backInOut = back * 1.525;
  var elastic = 2 * Math.PI / 3;
  var elasticInOut = 2 * Math.PI / 4.5;
  function bounceOut(progress) {
    if (progress < 1 / 2.75) return 7.5625 * progress * progress;
    if (progress < 2 / 2.75) return 7.5625 * Math.pow(progress - 1.5 / 2.75, 2) + 0.75;
    if (progress < 2.5 / 2.75) return 7.5625 * Math.pow(progress - 2.25 / 2.75, 2) + 0.9375;
    return 7.5625 * Math.pow(progress - 2.625 / 2.75, 2) + 0.984375;
  }
  var curves = [
    function (p) { return p; },
    function (p) { return Math.sin(p * halfPi); },
    function (p) { return 1 - Math.cos(p * halfPi); },
    function (p) { return 1 - Math.pow(1 - p, 2); },
    function (p) { return p * p; },
    function (p) { return (1 - Math.cos(Math.PI * p)) / 2; },
    function (p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; },
    function (p) { return 1 - Math.pow(1 - p, 3); },
    function (p) { return p * p * p; },
    function (p) { return 1 - Math.pow(1 - p, 4); },
    function (p) { return Math.pow(p, 4); },
    function (p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; },
    function (p) { return p < 0.5 ? 8 * p * p * p * p : 1 - Math.pow(-2 * p + 2, 4) / 2; },
    function (p) { return 1 - Math.pow(1 - p, 5); },
    function (p) { return Math.pow(p, 5); },
    function (p) { return p === 1 ? 1 : 1 - Math.pow(2, -10 * p); },
    function (p) { return p === 0 ? 0 : Math.pow(2, 10 * p - 10); },
    function (p) { return Math.sqrt(1 - (p - 1) * (p - 1)); },
    function (p) { return 1 - Math.sqrt(Math.abs(1 - p * p)); },
    function (p) { return 1 + (back + 1) * Math.pow(p - 1, 3) + back * Math.pow(p - 1, 2); },
    function (p) { return (back + 1) * p * p * p - back * p * p; },
    function (p) { return p < 0.5 ? (1 - Math.sqrt(1 - Math.pow(2 * p, 2))) / 2 : (Math.sqrt(1 - Math.pow(-2 * p + 2, 2)) + 1) / 2; },
    function (p) { return p < 0.5 ? Math.pow(2 * p, 2) * ((backInOut + 1) * 2 * p - backInOut) / 2 : (Math.pow(2 * p - 2, 2) * ((backInOut + 1) * (2 * p - 2) + backInOut) + 2) / 2; },
    function (p) { return p === 0 || p === 1 ? p : Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * elastic) + 1; },
    function (p) { return p === 0 || p === 1 ? p : -Math.pow(2, 10 * p - 10) * Math.sin((p * 10 - 10.75) * elastic); },
    bounceOut,
    function (p) { return 1 - bounceOut(1 - p); },
    function (p) { return p < 0.5 ? (1 - bounceOut(1 - 2 * p)) / 2 : (1 + bounceOut(2 * p - 1)) / 2; },
    function (p) { return p === 0 || p === 1 ? p : p < 0.5 ? -(Math.pow(2, 20 * p - 10) * Math.sin((20 * p - 11.125) * elasticInOut)) / 2 : Math.pow(2, -20 * p + 10) * Math.sin((20 * p - 11.125) * elasticInOut) / 2 + 1; }
  ];
  function easing(progress, type, left, right) {
    type = type == null ? 1 : type; left = left == null ? 0 : left; right = right == null ? 1 : right;
    var curve = curves[(type | 0) - 1] || curves[0];
    var base = curve(left), range = curve(right) - base;
    if (Math.abs(range) < 1e-12) return progress;
    return (curve(left + (right - left) * progress) - base) / range;
  }

  /* ---------------- 表达式（移植自 RPEN core/batch-script.mjs） ---------------- */
  var functions = Object.freeze({
    abs: Math.abs, min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, round: Math.round,
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2,
    sqrt: Math.sqrt, pow: Math.pow, exp: Math.exp, log: Math.log, sign: Math.sign, hypot: Math.hypot,
    clamp: function (value, lower, upper) { return Math.max(lower, Math.min(upper, value)); },
    lerp: function (lower, upper, progress) { return lower + (upper - lower) * progress; },
    ease: function (progress, type) { return easing(progress, type == null ? 1 : type); }
  });
  var precedence = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6, '^': 7, '**': 7 };
  function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
  function compileExpression(source, options) {
    options = options || {};
    var expressionFunctions = options.functions || functions;
    source = String(source == null ? '' : source);
    if (source.length > 4096) throw new Error('表达式太长（最多 4096 字符）');
    var tokens = [], offset = 0;
    while (offset < source.length) {
      var match = /^(\s+|(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*(?:\.[A-Za-z_][A-Za-z_0-9]*)?|\*\*|&&|\|\||==|!=|<=|>=|[+\-*/%^<>()!,?:])/i.exec(source.slice(offset));
      if (!match) throw new Error('表达式里有无法识别的内容：' + source.slice(offset, offset + 12));
      offset += match[0].length;
      if (match[0].trim()) tokens.push(match[0]);
    }
    if (!tokens.length) throw new Error('表达式不能为空');
    if (tokens.length > 512) throw new Error('表达式太复杂（最多 512 个记号）');
    var cursor = 0;
    function requireToken(token) { if (tokens[cursor++] !== token) throw new Error('表达式缺少 ' + token); }
    function atom() {
      var token = tokens[cursor++];
      if (!token) throw new Error('表达式不完整');
      if (['+', '-', '!'].indexOf(token) >= 0) {
        var value = atom();
        return function (scope) { var v = value(scope); return token === '-' ? -v : token === '!' ? Number(!v) : v; };
      }
      if (token === '(') { var inner = expression(); requireToken(')'); return inner; }
      if (/^(\d|\.)/.test(token)) return function () { return Number(token); };
      if (!/^[A-Za-z_]/.test(token)) throw new Error('表达式里有不支持的符号：' + token);
      if (tokens[cursor] === '(') {
        if (!has(expressionFunctions, token)) throw new Error('不支持的函数：' + token);
        cursor++;
        var args = [];
        if (tokens[cursor] !== ')') {
          do {
            args.push(expression());
            if (tokens[cursor] !== ',') break;
            cursor++;
          } while (true);
        }
        requireToken(')');
        return function (scope) {
          var vals = [];
          for (var i = 0; i < args.length; i++) vals.push(args[i](scope));
          return expressionFunctions[token].apply(null, vals);
        };
      }
      return function (scope) {
        if (token === 'pi' || token === 'PI') return Math.PI;
        if (token === 'true') return 1;
        if (token === 'false') return 0;
        if (!has(scope, token)) throw new Error('未知变量：' + token);
        return scope[token];
      };
    }
    function expression(minimum) {
      minimum = minimum == null ? 0 : minimum;
      var left = atom();
      while (has(precedence, tokens[cursor]) && precedence[tokens[cursor]] >= minimum) {
        var operator = tokens[cursor++], before = left;
        var right = expression(precedence[operator] + (['^', '**'].indexOf(operator) >= 0 ? 0 : 1));
        left = (function (op, l, r) {
          return function (scope) {
            var first = l(scope);
            if (op === '&&') return Number(Boolean(first) && Boolean(r(scope)));
            if (op === '||') return Number(Boolean(first) || Boolean(r(scope)));
            var second = r(scope);
            switch (op) {
              case '+': return first + second; case '-': return first - second; case '*': return first * second;
              case '/': return first / second; case '%': return first % second; case '^': case '**': return Math.pow(first, second);
              case '==': return Number(first === second); case '!=': return Number(first !== second);
              case '<': return Number(first < second); case '>': return Number(first > second);
              case '<=': return Number(first <= second); case '>=': return Number(first >= second);
            }
            return 0;
          };
        })(operator, before, right);
      }
      if (minimum === 0 && tokens[cursor] === '?') {
        cursor++;
        var condition = left, yes = expression();
        requireToken(':');
        var no = expression();
        left = function (scope) { return condition(scope) ? yes(scope) : no(scope); };
      }
      return left;
    }
    var result = expression();
    if (cursor !== tokens.length) throw new Error('表达式多出内容：' + tokens[cursor]);
    return function (scope) {
      var value = result(scope);
      if (!Number.isFinite(value)) throw new Error('表达式计算结果不是有限数字');
      return value;
    };
  }

  /* ---------------- 曲线轨迹预设（直接从 RPEN CURVE_PRESETS 移植并汉化） ---------------- */
  var radiusParameter = { key: 'radius', label: '半径', value: 200, min: 1, max: 2000, step: 1 };
  function parameter(key, label, value, min, max, step) {
    return { key: key, label: label, value: value, min: min == null ? 1 : min, max: max == null ? 1000 : max, step: step == null ? 1 : step };
  }
  function polygon(sides) {
    return { mode: 'polar', radiusExpression: 'radius*cos(pi/' + sides + ')/cos(theta-round(theta/(2*pi/' + sides + '))*(2*pi/' + sides + '))' };
  }
  var BASE = '基础图形', FUNC = '函数曲线', RAND = '随机曲线';
  var CURVE_PRESETS = [
    { id: 'line', category: BASE, name: '直线', xExpression: 'length*t', yExpression: '0', parameters: [parameter('length', '长度', 400)] },
    { id: 'circle', category: BASE, name: '圆', mode: 'polar', radiusExpression: 'radius', parameters: [radiusParameter] }
  ];
  [[3, '三角形'], [4, '四边形'], [5, '五边形'], [6, '六边形'], [8, '八边形'], [12, '十二边形']].forEach(function (pair) {
    var p = polygon(pair[0]); p.id = 'polygon-' + pair[0]; p.category = BASE; p.name = pair[1]; p.parameters = [radiusParameter]; CURVE_PRESETS.push(p);
  });
  function addPreset(item) { CURVE_PRESETS.push(item); return item; }
  addPreset({ id: 'arc', category: BASE, name: '圆弧', mode: 'polar', radiusExpression: 'radius', angleEnd: 'sweep*pi/180', parameters: [radiusParameter, parameter('sweep', '圆心角（度）', 180, -720, 720)] });
  addPreset({ id: 'rectangle', category: BASE, name: '矩形边框', mode: 'polar', radiusExpression: 'min(width/max(abs(cos(theta)),0.000001),height/max(abs(sin(theta)),0.000001))', parameters: [parameter('width', '半宽', 250), parameter('height', '半高', 150)] });
  addPreset({ id: 'diamond', category: BASE, name: '菱形', mode: 'polar', radiusExpression: '1/(abs(cos(theta))/width+abs(sin(theta))/height)', parameters: [parameter('width', '横半轴', 260), parameter('height', '纵半轴', 160)] });
  addPreset({ id: 'star', category: BASE, name: '星形', shape: 'star', parameters: [radiusParameter, parameter('points', '角数', 5, 3, 20), parameter('inner', '内半径比例', 0.4, 0.05, 1, 0.01)] });
  addPreset({ id: 'ellipse', category: FUNC, name: '椭圆', xExpression: 'width*cos(2*pi*t)', yExpression: 'height*sin(2*pi*t)', parameters: [parameter('width', '横半轴', 280), parameter('height', '纵半轴', 140)] });
  addPreset({ id: 'heart', category: FUNC, name: '心形', xExpression: 'radius*sin(2*pi*t)^3', yExpression: 'radius*(13*cos(2*pi*t)-5*cos(4*pi*t)-2*cos(6*pi*t)-cos(8*pi*t))/16', parameters: [radiusParameter] });
  addPreset({ id: 'spiral', category: FUNC, name: '螺旋', mode: 'polar', radiusExpression: 'radius*t', angleEnd: '2*pi*turns', parameters: [radiusParameter, parameter('turns', '圈数', 3, 0.1, 20, 0.1)] });
  addPreset({ id: 'rose', category: FUNC, name: '玫瑰线', mode: 'polar', radiusExpression: 'radius*cos(petals*theta)', parameters: [radiusParameter, parameter('petals', '花瓣参数', 5, 1, 20)] });
  addPreset({ id: 'infinity', category: FUNC, name: '无限符号', xExpression: 'radius*cos(2*pi*t)', yExpression: 'radius*sin(4*pi*t)/2', parameters: [radiusParameter] });
  addPreset({ id: 'lissajous', category: FUNC, name: '利萨如图形', xExpression: 'radius*sin(a*2*pi*t)', yExpression: 'radius*sin(b*2*pi*t+phase)', parameters: [radiusParameter, parameter('a', '横频率', 3, 1, 20), parameter('b', '纵频率', 2, 1, 20), parameter('phase', '相位（弧度）', 0, -6.3, 6.3, 0.1)] });
  addPreset({ id: 'parabola', category: FUNC, name: '抛物线', xExpression: 'width*(2*t-1)', yExpression: 'height*(2*t-1)^2', parameters: [parameter('width', '半宽', 250), parameter('height', '高度', 200)] });
  addPreset({ id: 'sine', category: FUNC, name: '正弦波', xExpression: 'length*(t-0.5)', yExpression: 'amplitude*sin(2*pi*waves*t+phase)', parameters: [parameter('length', '长度', 600), parameter('amplitude', '振幅', 100), parameter('waves', '波数', 2, 0.1, 20, 0.1), parameter('phase', '相位', 0, -6.3, 6.3, 0.1)] });
  addPreset({ id: 'damped-wave', category: FUNC, name: '阻尼波', xExpression: 'length*(t-0.5)', yExpression: 'amplitude*(1-t)^decay*sin(2*pi*waves*t)', parameters: [parameter('length', '长度', 600), parameter('amplitude', '振幅', 180), parameter('waves', '波数', 4, 1, 20), parameter('decay', '衰减指数', 2, 0.1, 8, 0.1)] });
  addPreset({ id: 'cycloid', category: FUNC, name: '摆线', xExpression: 'radius*(2*pi*t-sin(2*pi*t)-pi)', yExpression: 'radius*(1-cos(2*pi*t))', parameters: [parameter('radius', '滚动半径', 90)] });
  addPreset({ id: 'astroid', category: FUNC, name: '星形线', xExpression: 'radius*cos(2*pi*t)^3', yExpression: 'radius*sin(2*pi*t)^3', parameters: [radiusParameter] });
  addPreset({ id: 'cardioid', category: FUNC, name: '心形线', mode: 'polar', radiusExpression: 'radius*(1-cos(theta))', parameters: [parameter('radius', '基准半径', 130)] });
  addPreset({ id: 'limacon', category: FUNC, name: '蜗线', mode: 'polar', radiusExpression: 'radius*(ratio+cos(theta))', parameters: [parameter('radius', '基准半径', 150), parameter('ratio', '内外环比例', 0.5, 0.1, 3, 0.1)] });
  addPreset({ id: 'log-spiral', category: FUNC, name: '对数螺线', mode: 'polar', radiusExpression: 'radius*growth^t', angleEnd: '2*pi*turns', parameters: [parameter('radius', '起始半径', 30), parameter('growth', '半径增长倍数', 8, 0.1, 30, 0.1), parameter('turns', '圈数', 2, 0.1, 20, 0.1)] });
  addPreset({ id: 'hypotrochoid', category: FUNC, name: '内摆线', xExpression: '(outer-inner)*cos(2*pi*turns*t)+pen*cos((outer-inner)/inner*2*pi*turns*t)', yExpression: '(outer-inner)*sin(2*pi*turns*t)-pen*sin((outer-inner)/inner*2*pi*turns*t)', parameters: [parameter('outer', '外圆半径', 240), parameter('inner', '滚动圆半径', 90), parameter('pen', '笔尖距离', 120), parameter('turns', '圈数', 3, 1, 20)] });
  addPreset({ id: 'epitrochoid', category: FUNC, name: '外摆线', xExpression: '(outer+inner)*cos(2*pi*turns*t)-pen*cos((outer+inner)/inner*2*pi*turns*t)', yExpression: '(outer+inner)*sin(2*pi*turns*t)-pen*sin((outer+inner)/inner*2*pi*turns*t)', parameters: [parameter('outer', '固定圆半径', 120), parameter('inner', '滚动圆半径', 40), parameter('pen', '笔尖距离', 70), parameter('turns', '圈数', 1, 1, 20)] });
  addPreset({ id: 'superellipse', category: FUNC, name: '超椭圆', mode: 'polar', radiusExpression: '1/((abs(cos(theta))/width)^power+(abs(sin(theta))/height)^power)^(1/power)', parameters: [parameter('width', '半宽', 240), parameter('height', '半高', 150), parameter('power', '圆角指数', 4, 0.5, 12, 0.1)] });
  addPreset({ id: 'random-wave', category: RAND, name: '随机波', xExpression: 'length*(t-0.5)', yExpression: 'amplitude*(sin(2*pi*waves*t)+randomness*(0.5*sin(13*pi*t+seed)+0.3*cos(23*pi*t+2*seed)))', randomness: 0.5, parameters: [parameter('length', '长度', 600), parameter('amplitude', '振幅', 100), parameter('waves', '主波数', 2, 1, 20)] });
  addPreset({ id: 'random-polygon', category: RAND, name: '随机多边形', shape: 'random-polygon', randomness: 0.5, parameters: [radiusParameter, parameter('points', '顶点数', 7, 3, 40)] });
  addPreset({ id: 'random-loop', category: RAND, name: '随机回环', mode: 'polar', radiusExpression: 'radius*(1+randomness*(0.5*sin(3*theta+seed)+0.3*cos(5*theta+seed*2)+0.2*sin(7*theta+seed*3)))', randomness: 0.5, parameters: [radiusParameter] });

  var TRAJECTORY_DEFAULTS = { mode: 'parametric', xExpression: '200*cos(2*pi*t)', yExpression: '200*sin(2*pi*t)', radiusExpression: '200', rotationExpression: '', tangentRotation: false, parameterStart: '0', parameterEnd: '1', angleStart: '0', angleEnd: '2*pi', trimStart: 0, trimEnd: 1, rotation: 0, scaleX: 1, scaleY: 1, alignStart: false, startX: 0, startY: 0, easingX: 1, easingY: 1, seed: 1, randomness: 0, parameters: {} };

  function normalizeCurveExpression(source) {
    return String(source == null ? '' : source).trim()
      .split('$t$').join('t').split('θ').join('theta')
      .replace(/\bPi\b/g, 'pi').split('π').join('pi')
      .split('，').join(',').split('（').join('(').split('）').join(')');
  }
  function presetOptions(preset) {
    var params = {};
    (preset.parameters || []).forEach(function (entry) { params[entry.key] = entry.value; });
    return editableTrajectoryOptions(Object.assign({}, preset, { parameters: params }));
  }
  function editableTrajectoryOptions(input) {
    var options = Object.assign({}, TRAJECTORY_DEFAULTS, clone(input || {}));
    if (!options.shape) return options;
    if (['star', 'random-polygon'].indexOf(options.shape) < 0) throw new Error('未知 shape 类型');
    var star = options.shape === 'star';
    var sides = '(clamp(round(points),3,40)' + (star ? '*2' : '') + ')';
    var amount = '(((t%1+1)%1)*' + sides + ')';
    var index = 'floor(' + amount + ')';
    function vertex(step, axis) {
      var wrapped = '((' + step + ')%' + sides + ')';
      var noise = '(sin(' + wrapped + '*127.1+seed*311.7)*43758.5453)';
      var radius = star ? 'radius*(' + wrapped + '%2?inner:1)' : 'radius*(1-randomness*(' + noise + '-floor(' + noise + ')))';
      return radius + '*' + (axis === 'x' ? 'cos' : 'sin') + '(2*pi*' + wrapped + '/' + sides + ')';
    }
    ['x', 'y'].forEach(function (axis) {
      options[axis + 'Expression'] = 'lerp(' + vertex(index, axis) + ',' + vertex(index + '+1', axis) + ',' + amount + '-' + index + ')';
    });
    options.parameters = Object.assign({ radius: 200, points: 5 }, star ? { inner: 0.4 } : {}, options.parameters);
    if (options.rotationExpression && String(options.rotationExpression).trim()) {
      var polar = options.mode === 'polar';
      var begin = polar ? options.angleStart : options.parameterStart;
      var end = polar ? options.angleEnd : options.parameterEnd;
      var coordinate = '((' + begin + ')+((' + end + ')-(' + begin + '))*ease(t,' + options.easingX + '))';
      options.rotationExpression = normalizeCurveExpression(options.rotationExpression).replace(/\b(t|theta)\b/g, function (token) {
        return polar && token === 't' ? 't' : coordinate;
      });
    }
    options.mode = 'parametric'; options.parameterStart = '0'; options.parameterEnd = '1'; options.easingX = 1; options.easingY = 1;
    delete options.shape;
    return options;
  }
  function compileTrajectory(input) {
    var options = Object.assign({}, TRAJECTORY_DEFAULTS, input || {});
    var parameters = options.parameters || {};
    if (Array.isArray(parameters) || typeof parameters !== 'object') throw new Error('参数必须是数值字典');
    if (Object.keys(parameters).length > 32) throw new Error('参数最多 32 项');
    Object.keys(parameters).forEach(function (key) {
      if (!/^[A-Za-z_][A-Za-z_0-9]*$/.test(key) || !Number.isFinite(Number(parameters[key]))) throw new Error('参数名或值无效：' + key);
      parameters[key] = Number(parameters[key]);
    });
    ['trimStart', 'trimEnd', 'rotation', 'scaleX', 'scaleY', 'startX', 'startY', 'seed', 'randomness'].forEach(function (key) {
      if (!Number.isFinite(Number(options[key]))) throw new Error(key + ' 必须为有限数字');
      options[key] = Number(options[key]);
    });
    if (options.trimStart < 0 || options.trimEnd > 1 || options.trimEnd <= options.trimStart) throw new Error('截取范围须满足 0 ≤ 起点 < 终点 ≤ 1');
    ['easingX', 'easingY'].forEach(function (key) {
      options[key] = Number(options[key]);
      if (!Number.isInteger(options[key]) || options[key] < 1 || options[key] > 29) throw new Error('缓动编号须为 1–29');
    });
    var scope = Object.assign({}, parameters, { seed: Number(options.seed), randomness: Number(options.randomness) });
    var compile = function (source) { return compileExpression(normalizeCurveExpression(source)); };
    var begin = compile(options.mode === 'polar' ? options.angleStart : options.parameterStart)(scope);
    var finish = compile(options.mode === 'polar' ? options.angleEnd : options.parameterEnd)(scope);
    var horizontal = options.mode === 'polar' || options.shape ? null : compile(options.xExpression);
    var vertical = options.mode === 'polar' || options.shape ? null : compile(options.yExpression);
    var radial = options.mode === 'polar' ? compile(options.radiusExpression) : null;
    var direction = !options.tangentRotation && options.rotationExpression && String(options.rotationExpression).trim() ? compile(options.rotationExpression) : null;
    function random(index) { var value = Math.sin(index * 127.1 + scope.seed * 311.7) * 43758.5453; return value - Math.floor(value); }
    function raw(progress) {
      var unit = Number(options.trimStart) + (Number(options.trimEnd) - Number(options.trimStart)) * progress;
      var coordinate = function (axis) { return begin + (finish - begin) * easing(unit, options[axis === 'x' ? 'easingX' : 'easingY']); };
      var point;
      if (options.shape) {
        var sides = Math.max(3, Math.min(40, Math.round(parameters.points == null ? 5 : parameters.points))) * (options.shape === 'star' ? 2 : 1);
        var amount2 = ((unit % 1) + 1) % 1 * sides;
        var index2 = Math.floor(amount2), fraction = amount2 - index2;
        var vertex2 = function (step) {
          var wrapped = step % sides;
          var radius = (parameters.radius == null ? 200 : parameters.radius) * (options.shape === 'star' ? (wrapped % 2 ? (parameters.inner == null ? 0.4 : parameters.inner) : 1) : 1 - scope.randomness * random(wrapped));
          var angle = 2 * Math.PI * wrapped / sides;
          return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
        };
        var first = vertex2(index2), second = vertex2(index2 + 1);
        point = { x: first.x + (second.x - first.x) * fraction, y: first.y + (second.y - first.y) * fraction };
      } else if (radial) {
        var theta = coordinate('x');
        var radius2 = radial(Object.assign({}, scope, { theta: theta, t: unit, u: progress }));
        point = { x: radius2 * Math.cos(theta), y: radius2 * Math.sin(theta) };
      } else {
        point = { x: horizontal(Object.assign({}, scope, { t: coordinate('x'), u: progress })), y: vertical(Object.assign({}, scope, { t: coordinate('y'), u: progress })) };
      }
      var angle2 = Number(options.rotation) * Math.PI / 180;
      var hv = point.x * Number(options.scaleX), vv = point.y * Number(options.scaleY);
      return {
        x: hv * Math.cos(angle2) - vv * Math.sin(angle2),
        y: hv * Math.sin(angle2) + vv * Math.cos(angle2),
        rotation: direction ? direction(Object.assign({}, scope, { t: options.mode === 'polar' ? unit : coordinate('x'), theta: coordinate('x'), u: progress })) : 0
      };
    }
    var firstPoint = raw(0);
    function tangent(progress) {
      var deltas = [0.00001, 0.0001, 0.001, 0.01];
      for (var i = 0; i < deltas.length; i++) {
        var d = deltas[i];
        var before = raw(Math.max(0, progress - d)), after = raw(Math.min(1, progress + d));
        var dx = after.x - before.x, dy = after.y - before.y;
        if (Math.hypot(dx, dy) > 1e-9) return -Math.atan2(dy, dx) * 180 / Math.PI;
      }
      return null;
    }
    var angles = [];
    if (options.tangentRotation) {
      for (var ai = 0; ai <= 1024; ai++) {
        var prevAngle = angles.length ? angles[angles.length - 1] : 0;
        var angleValue = tangent(ai / 1024);
        if (angleValue == null) angleValue = prevAngle;
        angles.push(ai ? angleValue + 360 * Math.round((prevAngle - angleValue) / 360) : angleValue);
      }
    }
    return function (progress) {
      progress = Math.max(0, Math.min(1, progress));
      var point = raw(progress);
      if (options.tangentRotation) {
        var reference = angles[Math.round(progress * 1024)];
        var angleNow = tangent(progress);
        if (angleNow == null) angleNow = reference;
        point.rotation = angleNow + 360 * Math.round((reference - angleNow) / 360);
      }
      var result = {
        x: point.x + (options.alignStart ? Number(options.startX) - firstPoint.x : 0),
        y: point.y + (options.alignStart ? Number(options.startY) - firstPoint.y : 0),
        rotation: point.rotation
      };
      if (!Object.keys(result).every(function (k) { return Number.isFinite(result[k]); })) throw new Error('曲线计算结果不是有限数字');
      return result;
    };
  }
  function sampleCurveTrajectory(options, count) {
    count = count == null ? 257 : count;
    if (!Number.isFinite(count) || count < 2 || count > 8193) throw new Error('轨迹采样数须为 2–8193');
    var evaluate = compileTrajectory(options), length = Math.trunc(count), out = [];
    for (var i = 0; i < length; i++) {
      var t = i / (length - 1);
      var p = evaluate(t);
      out.push({ t: t, x: p.x, y: p.y, rotation: p.rotation });
    }
    return out;
  }

  /* ---------------- 噪域拟合（移植自 RPEN core/noise-fit.mjs） ---------------- */
  var NOISE_REVEALS = [
    ['left', '从左到右'], ['right', '从右到左'], ['top', '从上到下'], ['bottom', '从下到上'],
    ['diagonal', '左上到右下'], ['reverse-diagonal', '右上到左下'], ['rows', '逐行扫描'], ['snake', '逐行往返'],
    ['columns', '逐列扫描'], ['center', '中心向外'], ['outside', '外围向内'], ['horizontal', '中间向两侧'],
    ['vertical', '中间向上下'], ['clockwise', '顺时针扫过'], ['counterclockwise', '逆时针扫过'],
    ['spiral', '螺旋展开'], ['reverse-spiral', '螺旋收拢'], ['random', '随机浮现']
  ];
  var REVEAL_VALUES = ['left', 'right', 'top', 'bottom', 'diagonal', 'reverse-diagonal', 'rows', 'snake', 'columns', 'center', 'outside', 'horizontal', 'vertical', 'clockwise', 'counterclockwise', 'spiral', 'reverse-spiral', 'random'];

  function rasterizeTextMask(text, opts) {
    opts = opts || {};
    if (typeof document === 'undefined') throw new Error('当前环境不支持文字栅格化');
    var raw = String(text == null ? '' : text);
    var lines = raw.split(/\r?\n/).slice(0, 16);
    if (!lines.join('').trim()) throw new Error('请输入可见文字');
    var fontSize = clamp(+opts.fontSize || 96, 24, 220);
    var spacing = clamp(+opts.spacing || 1.2, 0.8, 2.5);
    var lineHeight = Math.round(fontSize * spacing);
    var family = opts.font || '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
    var font = (opts.weight || 800) + ' ' + fontSize + 'px ' + family;
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.font = font;
    var maxW = 1;
    lines.forEach(function (line) { maxW = Math.max(maxW, ctx.measureText(line).width); });
    var pad = Math.round(fontSize * 0.18);
    cv.width = Math.max(2, Math.ceil(maxW + pad * 2));
    cv.height = Math.max(2, Math.ceil(lineHeight * lines.length + pad * 2));
    ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.font = font; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(function (line, i) { ctx.fillText(line, cv.width / 2, pad + lineHeight * (i + 0.5)); });
    var detail = clamp(+opts.detail || 64, 16, 160);
    var cell = Math.max(1, Math.ceil(Math.max(cv.width, cv.height) / detail));
    var width = Math.max(1, Math.ceil(cv.width / cell)), height = Math.max(1, Math.ceil(cv.height / cell));
    var img = ctx.getImageData(0, 0, cv.width, cv.height).data;
    var mask = new Uint8Array(width * height);
    var threshold = clamp(opts.coverage == null ? 0.06 : +opts.coverage, 0.01, 0.9);
    for (var row = 0; row < height; row++) {
      for (var col = 0; col < width; col++) {
        var hits = 0, total = 0;
        for (var y = row * cell; y < Math.min(cv.height, (row + 1) * cell); y++) {
          for (var x = col * cell; x < Math.min(cv.width, (col + 1) * cell); x++) {
            total++;
            if (img[(y * cv.width + x) * 4 + 3] > 40) hits++;
          }
        }
        if (total && hits / total >= threshold) mask[row * width + col] = 1;
      }
    }
    return { mask: mask, width: width, height: height, sourceWidth: cv.width, sourceHeight: cv.height };
  }

  function rasterizeImageMask(image, opts) {
    opts = opts || {};
    var iw = image.naturalWidth || image.width, ih = image.naturalHeight || image.height;
    if (!iw || !ih) throw new Error('图片尚未加载');
    if (iw * ih > 64000000) throw new Error('图片超过 6400 万像素，请先缩小图片');
    var detail = clamp(+opts.detail || 64, 16, 160);
    var scale = detail / Math.max(iw, ih);
    var width = Math.max(1, Math.round(iw * scale)), height = Math.max(1, Math.round(ih * scale));
    var cv = document.createElement('canvas'); cv.width = width; cv.height = height;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, width, height);
    var data;
    try { data = ctx.getImageData(0, 0, width, height).data; } catch (e) { throw new Error('图片跨域无法读取，请换本地图片'); }
    var corners = [0, width - 1, (height - 1) * width, height * width - 1].map(function (idx) {
      return [data[idx * 4], data[idx * 4 + 1], data[idx * 4 + 2], data[idx * 4 + 3]];
    });
    var transparentBg = corners.filter(function (c) { return c[3] < 24; }).length >= 3;
    var bg = [0, 0, 0];
    corners.forEach(function (c) { bg[0] += c[0]; bg[1] += c[1]; bg[2] += c[2]; });
    bg[0] /= 4; bg[1] /= 4; bg[2] /= 4;
    var threshold = clamp(opts.threshold == null ? 58 : +opts.threshold, 1, 254);
    var polarity = opts.polarity || 'auto';
    var invert = !!opts.invert;
    var mask = new Uint8Array(width * height);
    var opaqueCount = 0, darkCount = 0, lightCount = 0;
    for (var i = 0; i < width * height; i++) {
      var o = i * 4, a = data[o + 3], r = data[o], g = data[o + 1], b = data[o + 2];
      if (a < 24) continue;
      opaqueCount++;
      var lum = r * 0.2126 + g * 0.7152 + b * 0.0722;
      if (lum <= 128) darkCount++; else lightCount++;
      var foreground = false;
      if (polarity === 'alpha') foreground = a >= threshold;
      else if (polarity === 'dark') foreground = lum <= threshold;
      else if (polarity === 'light') foreground = lum >= threshold;
      else if (transparentBg) foreground = true;
      else {
        var dist = Math.sqrt((r - bg[0]) * (r - bg[0]) + (g - bg[1]) * (g - bg[1]) + (b - bg[2]) * (b - bg[2]));
        foreground = dist > threshold;
      }
      if (invert) foreground = !foreground;
      if (foreground) mask[i] = 1;
    }
    if (polarity === 'auto' && !transparentBg && opaqueCount * 0.75 > darkCount + lightCount) {
      // 整图完全不透明时，如果背景和前景颜色接近，退化为深浅阈值
      var ones = 0; for (var k = 0; k < mask.length; k++) ones += mask[k];
      if (ones < mask.length * 0.015 || ones > mask.length * 0.985) {
        var useLight = lightCount < darkCount;
        for (var j = 0; j < mask.length; j++) {
          var p = j * 4, al = data[p + 3], lv = data[p] * 0.2126 + data[p + 1] * 0.7152 + data[p + 2] * 0.0722;
          if (al < 24) { mask[j] = 0; continue; }
          var fg = useLight ? lv >= threshold : lv <= threshold;
          mask[j] = Number(invert ? !fg : fg);
        }
      }
    }
    return { mask: mask, width: width, height: height, sourceWidth: iw, sourceHeight: ih };
  }

  function cover(mask, width, height, maxSpan, transpose) {
    var rectangles = [], previous = new Map();
    var across = transpose ? height : width, down = transpose ? width : height;
    function at(column, row) { return mask[transpose ? column * width + row : row * width + column]; }
    for (var row = 0; row < down; row++) {
      var next = new Map(), column = 0;
      while (column < across) {
        if (!at(column, row)) { column++; continue; }
        var start = column;
        while (column < across && column - start < maxSpan && at(column, row)) column++;
        var key = start + ':' + column, preceding = previous.get(key);
        if (preceding && preceding.height < maxSpan) { preceding.height++; next.set(key, preceding); }
        else {
          var rectangle = { x: start, y: row, width: column - start, height: 1 };
          rectangles.push(rectangle); next.set(key, rectangle);
        }
      }
      previous = next;
    }
    return transpose ? rectangles.map(function (r) { return { x: r.y, y: r.x, width: r.height, height: r.width }; }) : rectangles;
  }

  function fitNoiseRectangles(mask, width, height, opts) {
    opts = opts || {};
    if (!(mask instanceof Uint8Array) || mask.length !== width * height || width * height > 512 * 512) throw new Error('图案尺寸无效');
    var maxSpan = Math.trunc(+opts.maxSpan || 16);
    if (maxSpan < 1 || maxSpan > 512) throw new Error('矩形最大边长须在 1–512 格之间');
    var merge = opts.merge !== false, trim = opts.trim !== false;
    var left = width, right = -1, top = height, bottom = -1, pixels = 0;
    for (var row = 0; row < height; row++) for (var col = 0; col < width; col++) if (mask[row * width + col]) {
      pixels++; left = Math.min(left, col); right = Math.max(right, col); top = Math.min(top, row); bottom = Math.max(bottom, row);
    }
    if (!pixels) throw new Error('二值化后没有可拟合的内容，请调整文字、图片或阈值');
    var bounds = trim ? { x: left, y: top, width: right - left + 1, height: bottom - top + 1 } : { x: 0, y: 0, width: width, height: height };
    var horizontal = cover(mask, width, height, merge ? maxSpan : 1, false);
    var vertical = merge ? cover(mask, width, height, maxSpan, true) : horizontal;
    var rectangles = (vertical.length < horizontal.length ? vertical : horizontal).map(function (r) {
      return { x: r.x - bounds.x, y: r.y - bounds.y, width: r.width, height: r.height };
    });
    return { rectangles: rectangles, width: bounds.width, height: bounds.height, bounds: bounds, pixels: pixels, sourceWidth: width, sourceHeight: height };
  }

  function randomValue(index, seed) {
    var value = (index + 1) ^ seed;
    value = Math.imul(value ^ value >>> 16, 0x21f0aaad);
    value = Math.imul(value ^ value >>> 15, 0x735a2d97);
    return ((value ^ value >>> 15) >>> 0) / 4294967296;
  }
  function orderNoiseRectangles(fit, reveal, seed) {
    reveal = reveal || 'left'; seed = seed == null ? 1 : seed;
    if (REVEAL_VALUES.indexOf(reveal) < 0) reveal = 'left';
    var radius = Math.hypot(fit.width, fit.height) / 2;
    return fit.rectangles.map(function (rectangle, index) {
      var x = rectangle.x + rectangle.width / 2, y = rectangle.y + rectangle.height / 2;
      var distance = Math.hypot(x - fit.width / 2, y - fit.height / 2) / Math.max(1, radius);
      var angle = (Math.atan2(y - fit.height / 2, x - fit.width / 2) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2);
      var scores = {
        left: x, right: -x, top: y, bottom: -y,
        diagonal: x / fit.width + y / fit.height, 'reverse-diagonal': -x / fit.width + y / fit.height,
        rows: rectangle.y * (fit.width + 1) + x, snake: rectangle.y * (fit.width + 1) + (rectangle.y % 2 ? fit.width - x : x),
        columns: rectangle.x * (fit.height + 1) + y, center: distance, outside: -distance,
        horizontal: Math.abs(x - fit.width / 2), vertical: Math.abs(y - fit.height / 2),
        clockwise: angle, counterclockwise: -angle,
        spiral: distance * 3 + angle, 'reverse-spiral': -(distance * 3 + angle),
        random: randomValue(index, seed)
      };
      return { rectangle: rectangle, index: index, score: scores[reveal] };
    }).sort(function (a, b) { return a.score - b.score || a.index - b.index; }).map(function (entry) { return entry.rectangle; });
  }

  /* 曲线音符：把 (X, 拍) 平面上的曲线采样成一系列音符位置，u→(x, beatFraction) */
  var CURVE_NOTE_STYLES = [
    { id: 'sine', name: '正弦弧' }, { id: 'arc', name: 'C 形弧' }, { id: 'loop8', name: '8 字回环' },
    { id: 'circle', name: '圆环' }, { id: 'stair', name: '阶梯折线' }, { id: 'wave3', name: '三连波' }
  ];
  function curveNotePoints(style, count) {
    style = style | 0; count = Math.max(2, Math.min(400, Math.trunc(count) || 24));
    var out = [];
    for (var i = 0; i < count; i++) {
      var u = count === 1 ? 0.5 : i / (count - 1);
      var x = 0, b = u;
      if (style === 0) { x = Math.sin(u * Math.PI * 2 * 1.25); b = u; }
      else if (style === 1) { x = Math.cos(u * Math.PI); b = u; }
      else if (style === 2) { x = Math.sin(u * Math.PI * 2); b = 0.5 - 0.5 * Math.cos(u * Math.PI * 2); }
      else if (style === 3) { x = Math.cos(u * Math.PI * 2); b = 0.5 - 0.5 * Math.cos(u * Math.PI * 2); }
      else if (style === 4) { x = Math.round((u * 2 - 1) * 4) / 4; b = u; }
      else { x = Math.sin(u * Math.PI * 3); b = u; }
      out.push({ u: u, x: x, b: b });
    }
    return out;
  }

  global.RPENTools = {
    version: '1.0',
    easing: easing,
    compileExpression: compileExpression,
    CURVE_PRESETS: CURVE_PRESETS,
    TRAJECTORY_DEFAULTS: TRAJECTORY_DEFAULTS,
    presetOptions: presetOptions,
    editableTrajectoryOptions: editableTrajectoryOptions,
    compileTrajectory: compileTrajectory,
    sampleCurveTrajectory: sampleCurveTrajectory,
    rasterizeTextMask: rasterizeTextMask,
    rasterizeImageMask: rasterizeImageMask,
    fitNoiseRectangles: fitNoiseRectangles,
    orderNoiseRectangles: orderNoiseRectangles,
    NOISE_REVEALS: NOISE_REVEALS,
    REVEAL_VALUES: REVEAL_VALUES,
    CURVE_NOTE_STYLES: CURVE_NOTE_STYLES,
    curveNotePoints: curveNotePoints
  };
})(typeof window !== 'undefined' ? window : globalThis);