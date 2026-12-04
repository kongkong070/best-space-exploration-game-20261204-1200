// Keyboard and mouse for Lumen Drift. Keys are tracked by physical code so
// the ship answers the same on any layout; the mouse aims the survey lamp
// and clicks panel buttons.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 640, y: 360, down: false, clicked: false };

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => { keys.clear(); mouse.down = false; });

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  }
  canvas.addEventListener("mousemove", toCanvas);
  canvas.addEventListener("mousedown", (e) => { toCanvas(e); mouse.down = true; mouse.clicked = true; });
  window.addEventListener("mouseup", () => { mouse.down = false; });

  return {
    mouse,
    held(...codes) { return codes.some((c) => keys.has(c)); },
    tapped(...codes) { return codes.some((c) => pressed.has(c)); },
    endFrame() { pressed.clear(); mouse.clicked = false; },
  };
}

export const CONTROLS_LINE = "W A S D thrust · SHIFT boost · SPACE brake · F / click scan · hold E survey · M mute · P pause";
