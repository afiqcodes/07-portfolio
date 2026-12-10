(() => {
  'use strict';

  const computer = document.querySelector('.hero-art');
  const logoScreen = computer?.querySelector('.os-logo-next');
  const catScreen = computer?.querySelector('.cat-screen');
  const mode = computer?.querySelector('.computer-mode');
  const status = catScreen?.querySelector('.cat-status');
  const canvas = catScreen?.querySelector('.cat-art');
  const context = canvas?.getContext('2d');
  if (!logoScreen || !mode || !status || !context) return;

  const width = 240;
  const height = 136;
  const idleDelay = 6000;
  const typingDuration = 180;
  const mouseReleaseDelay = 260;
  const statusText = { idle: 'Ready', typing: 'Typing', mouse: 'Using mouse', sleeping: 'Sleeping' };
  const outline = '#29242b';
  const cream = '#fff0d8';
  const creamShadow = '#e4ccad';
  const orange = '#df9858';
  const charcoal = '#4b4251';
  const pink = '#efa69b';
  const amber = '#d5a237';
  const head = new Path2D(
    'M74 49 C68 39 67 28 70 21 C73 13 81 12 87 17 Q93 21 99 28 Q111 24 125 28 ' +
    'C131 22 137 15 144 15 C153 14 157 21 156 30 Q156 39 151 49 ' +
    'C159 57 158 71 148 80 Q137 90 112 91 Q87 90 76 79 C66 71 67 58 74 49 Z',
  );

  let sleepTimer;
  let typingTimer;
  let mouseTimer;
  let frame = 0;
  let rightPaw = false;
  let sleeping = false;
  let typing = false;
  let usingMouse = false;
  let inView = !('IntersectionObserver' in window);
  let pointer = null;
  let mouseX = 188;
  let mouseY = 103;
  let lookX = 0;
  let lookY = 0;

  context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  context.lineCap = 'round';
  context.lineJoin = 'round';

  function stroke(commands, color, width) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke(new Path2D(commands));
  }

  function shape(commands, color, border) {
    const path = new Path2D(commands);
    context.fillStyle = color;
    context.fill(path);
    if (border) {
      context.strokeStyle = border;
      context.lineWidth = 2;
      context.stroke(path);
    }
  }

  function oval(x, y, radiusX, radiusY, color) {
    context.beginPath();
    context.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }

  function key(x, y, width, color) {
    context.beginPath();
    context.roundRect(x, y, width, 3.5, 1);
    context.fillStyle = color;
    context.fill();
  }

  function drawKeyboard(leftTyping, rightTyping) {
    shape('M60 101 H151 L161 116 V122 H49 V116 Z', '#3a4d44', outline);
    shape('M60 101 H151 L161 116 H49 Z', '#b5bd9b', outline);
    for (let column = 0; column < 9; column++) {
      const pressed = (column === 2 && leftTyping) || (column === 6 && rightTyping);
      key(63 + column * 9.5, 104, 7.5, pressed ? '#a56d31' : '#edf0d8');
      key(59 + column * 10.5, 109, 8, '#edf0d8');
    }
    key(82, 113, 44, '#9d89bd');
  }

  function drawMouse() {
    context.save();
    context.translate(mouseX, mouseY);
    context.rotate(0.16);
    oval(1, 5, 10, 13, '#344943');
    shape(
      'M-9 -2 C-9 -9 -6 -13 0 -13 C6 -13 9 -9 9 -2 V3 Q9 12 0 12 Q-9 12 -9 3 Z',
      '#e0ddd0',
      outline,
    );
    stroke('M-8 -2 H8 M0 -12 V-3', '#a49b96', 1);
    stroke('M0 -9 V-6', usingMouse ? '#66508f' : '#81748f', 2.5);
    context.restore();
  }

  function drawPaw(shoulderX, endX, endY, fromRight) {
    const elbowX = (shoulderX + endX) / 2;
    const arm = `M${shoulderX} 84 Q${elbowX} 91 ${endX} ${endY}`;
    stroke(arm, outline, 15);
    stroke(arm, cream, 11.5);
    const toeX = endX + (fromRight ? 2 : -1);
    stroke(`M${toeX} ${endY + 1} l1 2.5`, '#bc987d', 1);
  }

  function drawHead() {
    context.save();
    context.translate(0, sleeping ? 5 : 0);
    context.fillStyle = cream;
    context.fill(head);
    context.save();
    context.clip(head);
    shape('M65 8 H104 C111 29 100 32 101 45 Q104 56 93 65 Q80 71 65 65 Z', orange);
    shape('M120 14 H160 L166 68 Q148 72 132 62 Q122 54 124 45 Q127 38 120 34 Z', charcoal);
    shape('M68 74 Q89 85 110 85 Q143 84 155 70 V95 H68 Z', creamShadow);
    context.restore();
    context.strokeStyle = outline;
    context.lineWidth = 2.1;
    context.stroke(head);
    shape('M77 36 C74 31 74 24 78 21 C82 18 88 23 92 31 Q84 32 77 36 Z', pink);
    shape('M132 31 C137 25 143 19 147 22 C151 25 151 32 147 37 Q140 33 132 31 Z', pink);

    for (const x of [92, 131]) {
      if (sleeping) {
        stroke(`M${x - 7} 55 q7 7 14 0`, outline, 2.3);
      } else {
        oval(x, 54, 10, 11.5, amber);
        oval(x + lookX * 4.3, 54 + lookY * 4 + (typing ? 1 : 0), 4.1, 6.4, '#1a1717');
      }
    }

    oval(86, 68, 6, 2.6, '#efb39e');
    oval(137, 68, 6, 2.6, '#efb39e');
    stroke('M82 69 Q73 65 63 66 M81 73 Q72 73 64 77 M141 69 Q150 65 160 66 M142 73 Q151 73 159 77',
      '#e9d4b5', 1.5);
    context.restore();
  }

  function draw() {
    const state = sleeping ? 'sleeping' : typing ? 'typing' : usingMouse ? 'mouse' : 'idle';
    if (catScreen.dataset.state !== state) {
      catScreen.dataset.state = state;
      status.textContent = statusText[state];
    }
    context.clearRect(0, 0, width, height);

    // Keep the tail and shoulders behind the desk controls and paws.
    oval(120, 118, 99, 10, '#152820');
    stroke('M22 111 H216', '#51715c', 1.5);
    stroke('M139 94 Q172 101 182 69 Q186 58 194 54', outline, 14);
    stroke('M139 94 Q172 101 182 69 Q186 58 194 54', charcoal, 10);
    stroke('M171 88 Q177 83 180 76', orange, 10);
    shape('M85 71 Q108 64 135 71 Q149 80 150 102 Q146 116 115 118 Q81 118 76 103 Q76 82 85 71 Z',
      creamShadow, outline);
    oval(109, 97, 27, 16, cream);
    shape('M130 77 Q147 83 148 98 Q133 100 128 89 Z', orange);
    shape('M79 92 Q82 81 90 77 L95 84 Q91 94 79 96 Z', charcoal);
    shape('M168 88 H208 Q211 88 211 91 V116 Q211 120 207 120 H168 Q164 120 164 116 V92 Q164 88 168 88 Z',
      '#63716f', '#343c3e');

    const leftTyping = typing && (!rightPaw || usingMouse);
    const rightTyping = typing && rightPaw && !usingMouse;
    drawKeyboard(leftTyping, rightTyping);
    drawMouse();
    drawPaw(88, 83, leftTyping ? 106 : 100, false);
    if (usingMouse) {
      drawPaw(133, mouseX - 5, mouseY - 6, true);
    } else {
      drawPaw(133, 130, rightTyping ? 106 : 100, true);
    }
    drawHead();

    if (sleeping) {
      stroke('M164 35 H172 L164 42 H172 M177 21 H188 L177 31 H188', '#dbcaee', 2);
    }
  }

  function requestDraw() {
    if (frame || catScreen.hidden) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (usingMouse && pointer) {
        const bounds = canvas.getBoundingClientRect();
        const dx = pointer.x - bounds.left - bounds.width * 0.47;
        const dy = pointer.y - bounds.top - bounds.height * 0.4;
        const distance = Math.max(Math.hypot(dx, dy), bounds.width / 4);
        lookX = dx / distance;
        lookY = dy / distance;
        // Map the viewport to the small area available on the mouse pad.
        mouseX = 188 + (2 * pointer.x / window.innerWidth - 1) * 8;
        mouseY = 103 + (2 * pointer.y / window.innerHeight - 1) * 4;
      }
      draw();
    });
  }

  function wake() {
    sleeping = false;
    clearTimeout(sleepTimer);
    sleepTimer = setTimeout(() => {
      sleeping = true;
      requestDraw();
    }, idleDelay);
  }

  function type() {
    rightPaw = !rightPaw;
    typing = true;
    wake();
    draw();
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      typing = false;
      requestDraw();
    }, typingDuration);
  }

  function releaseMouse() {
    usingMouse = false;
    pointer = null;
    clearTimeout(mouseTimer);
    requestDraw();
  }

  // Movement is used only to render the open, visible CRT demo.
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || catScreen.hidden || !inView || document.hidden) return;
    const { clientX: x, clientY: y } = event;
    if (pointer?.x === x && pointer.y === y) return;
    pointer = { x, y };
    usingMouse = true;
    wake();
    clearTimeout(mouseTimer);
    mouseTimer = setTimeout(releaseMouse, mouseReleaseDelay);
    requestDraw();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', releaseMouse);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView && usingMouse) releaseMouse();
    }).observe(catScreen);
  }

  catScreen.addEventListener('click', type);
  catScreen.addEventListener('keydown', (event) => {
    // Space and Enter also activate the button through its native click behavior.
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (event.key.length === 1 && event.key !== ' ') type();
  });

  mode.addEventListener('click', () => {
    const catVisible = catScreen.hidden;
    catScreen.hidden = !catVisible;
    logoScreen.hidden = catVisible;
    mode.setAttribute('aria-expanded', String(catVisible));
    mode.textContent = catVisible ? 'Show OS logos' : 'Meet the cat';
    computer.dispatchEvent(new Event('portfolio:crtmodechange'));

    if (catVisible) {
      mouseX = 188;
      mouseY = 103;
      lookX = 0;
      lookY = 0;
      wake();
      draw();
      catScreen.focus({ preventScroll: true });
    } else {
      clearTimeout(typingTimer);
      clearTimeout(sleepTimer);
      releaseMouse();
      cancelAnimationFrame(frame);
      frame = 0;
      typing = false;
    }
  });
  mode.hidden = false;
})();
