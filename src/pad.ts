const colours = ["#182929", "#963244", "#146149", "#2253a2", "#b65c00"];
export function pad(
  lines: number[][] = [],
  send?: (lines: number[][]) => void,
) {
  const box = document.createElement("section"),
    c = document.createElement("canvas"),
    g = c.getContext("2d")!;
  box.append(c);
  c.width = c.height = 1000;
  function paint() {
    g.clearRect(0, 0, 1000, 1000);
    g.lineWidth = 13;
    g.lineCap = g.lineJoin = "round";
    for (const a of lines) {
      g.strokeStyle = colours[a[0]];
      g.beginPath();
      g.moveTo(a[1], a[2]);
      for (let i = 3; i < a.length; i += 2)
        g.quadraticCurveTo(
          a[i - 2],
          a[i - 1],
          (a[i - 2] + a[i]) / 2,
          (a[i - 1] + a[i + 1]) / 2,
        );
      g.lineTo(a.at(-2)! + 0.1, a.at(-1)!);
      g.stroke();
    }
  }
  paint();
  if (!send) return box;
  box.className = "sketch";
  const brushesBar = document.createElement("div"),
    actions = document.createElement("div");
  brushesBar.className = "draw-toolbar";
  actions.className = "draw-actions";
  box.append(brushesBar, actions);
  let colour = 0,
    active = -1,
    last = 0;
  function update() {
    paint();
    send!(lines);
  }
  function point(e: PointerEvent) {
    if (active !== e.pointerId) return;
    const rect = c.getBoundingClientRect(),
      a = lines.at(-1)!;
    const scale = (v: number) =>
      Math.max(0, Math.min(1000, Math.round((v * 1000) / rect.width)));
    for (const p of [...(e.getCoalescedEvents?.() || []), e]) {
      const x = scale(p.clientX - rect.left),
        y = scale(p.clientY - rect.top);
      if (a.length > 1 && Math.hypot(x - a.at(-2)!, y - a.at(-1)!) < 4)
        continue;
      if (lines.reduce((s, l) => s + l.length, 0) > 7998) break;
      a.push(x, y);
    }
    paint();
    if (Date.now() - last > 300) {
      send!(lines);
      last = Date.now();
    }
  }
  c.onpointerdown = (e) => {
    if (
      active >= 0 ||
      lines.length >= 300 ||
      lines.reduce((s, l) => s + l.length, 0) > 7997
    )
      return;
    active = e.pointerId;
    c.setPointerCapture(active);
    lines.push([colour]);
    point(e);
  };
  c.onpointermove = point;
  c.onlostpointercapture = (e) => {
    if (e.pointerId === active) {
      active = -1;
      update();
    }
  };
  function tool(label: string, fn: () => void) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => {
      if (active < 0) fn();
    };
    actions.append(b);
    b.className = "btn btn--paper";
    return b;
  }
  const brushes = ["Ink", "Red", "Fir", "Blue", "Rust"].map((s, i) =>
    tool(s, () => {
      colour = i;
      brushes.forEach((b, j) => (b.disabled = j === i));
    }),
  );
  brushes.forEach((b, i) => {
    b.className = "swatch-btn";
    b.ariaLabel = b.textContent;
    b.textContent = "";
    b.style.backgroundColor = colours[i];
    brushesBar.append(b);
  });
  brushes[0].disabled = true;
  tool("Undo", () => {
    lines.pop();
    update();
  });
  tool("Clear", () => {
    lines.length = 0;
    update();
  });
  return box;
}
