// 星空背景特效
(function () {
  'use strict';

  function el(tag, className, styles) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (styles) {
      for (var k in styles) {
        if (Object.prototype.hasOwnProperty.call(styles, k)) {
          node.style[k] = styles[k];
        }
      }
    }
    return node;
  }

  function init() {
    // 防重复挂载
    if (document.getElementById('starfield')) return;
    var body = document.body;
    if (!body) return;

    /* 外层容器 #starfield */
    var host = el('div');
    host.id = 'starfield';
    host.setAttribute('aria-hidden', 'true');

    /* 银河层 .sf-milky */
    host.appendChild(el('div', 'sf-milky'));

    /* 星星容器 .sf-stars */
    var layer = el('div', 'sf-stars');
    host.appendChild(layer);

    /* 星座 .sf-constellation */
    var cons = el('div', 'sf-constellation');
    var CSTARS = [
      { top: 0,  left: 0  },
      { top: 20, left: 30 },
      { top: 40, left: 10 },
      { top: 60, left: 40 }
    ];
    var CLINES = [
      { top: 2,  left: 3,  width: 30, rotate: 35  },
      { top: 22, left: 32, width: 25, rotate: -40 },
      { top: 42, left: 13, width: 35, rotate: 45  }
    ];
    CSTARS.forEach(function (p) {
      cons.appendChild(el('i', 'sf-cstar', {
        top: p.top + 'px',
        left: p.left + 'px'
      }));
    });
    CLINES.forEach(function (l) {
      cons.appendChild(el('i', 'sf-cline', {
        top: l.top + 'px',
        left: l.left + 'px',
        width: l.width + 'px',
        transform: 'rotate(' + l.rotate + 'deg)'
      }));
    });
    host.appendChild(cons);

    /* 挂载到 body */
    body.appendChild(host);

    /* 生成随机星星 */
    var count = 200;
    var reduced = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) count = Math.min(count, 80);

    var stars = [];
    for (var i = 0; i < count; i++) {
      var star = el('i', 'sf-star');
      var r = Math.random();
      if (r > 0.8) star.classList.add('sf-large');
      else if (r > 0.6) star.classList.add('sf-medium');
      star.style.left = (Math.random() * 100) + '%';
      star.style.top = (Math.random() * 100) + '%';
      /* 用负延迟：每颗星一出现就处在动画周期的不同相位，
         避免“全部从 0% 开始、头几秒集体闪一下” */
      star.style.animationDelay = '-' + (Math.random() * 3).toFixed(2) + 's';
      layer.appendChild(star);
      stars.push(star);
    }

    /* 流星：每隔 2 秒有 30% 概率划过一颗 */
    if (!reduced) {
      setInterval(function () {
        if (Math.random() <= 0.7) return;
        var s = el('i', 'sf-shoot', {
          top: (Math.random() * 50) + '%',
          left: (Math.random() * 30) + '%'
        });
        layer.appendChild(s);
        setTimeout(function () {
          if (s.parentNode) s.parentNode.removeChild(s);
        }, 3200);
      }, 2000);
    }

    /* 鼠标视差：每 5 颗星星里取一颗轻微位移，rAF 节流 */
    var raf = null;
    var mx = 0;
    var my = 0;
    document.addEventListener('mousemove', function (e) {
      mx = e.clientX / window.innerWidth;
      my = e.clientY / window.innerHeight;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = null;
        var dx = (mx - 0.5) * 20;
        var dy = (my - 0.5) * 20;
        for (var j = 0; j < stars.length; j += 5) {
          if (stars[j]) {
            stars[j].style.translate = dx + 'px ' + dy + 'px';;
          }
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();