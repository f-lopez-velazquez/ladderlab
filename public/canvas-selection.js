/* Shared marquee, keyboard and group movement for both engineering canvases. */
(function (root) {
  class CanvasSelection {
    constructor(host, options) {
      this.host = host;
      this.o = options;
      this.ids = new Set();
      this.cleanupPointer = null;
      host.tabIndex = 0;
      host.addEventListener("pointerdown", (e) => this.down(e), true);
      host.addEventListener("keydown", (e) => this.key(e), true);
    }
    items() {
      return this.o.items();
    }
    paint(notify = true) {
      for (const el of this.host.querySelectorAll(this.o.selector)) {
        const isSel = this.ids.has(this.o.id(el));
        el.classList.toggle("multi-selected", isSel);
        el.classList.toggle("selected", isSel);
      }
      if (notify) this.o.selected?.([...this.ids]);
    }
    refresh() {
      const ids = new Set(this.items().map((n) => n.id));
      this.ids = new Set([...this.ids].filter((id) => ids.has(id)));
      this.paint(false);
    }
    set(ids) {
      this.ids = new Set(ids);
      this.paint();
    }
    get() {
      return [...this.ids];
    }
    reset() {
      this.cleanupPointer?.();
      this.cleanupPointer = null;
      this.lastTap = null;
      this.set([]);
    }
    point(e) {
      const r = this.host.getBoundingClientRect(),
        z = this.o.zoom();
      return { x: (e.clientX - r.x) / z, y: (e.clientY - r.y) / z };
    }
    down(e) {
      if (
        e.button !== 0 ||
        !this.o.enabled() ||
        e.altKey ||
        e.target.closest(
          "input,select,textarea,.rail-handle,.port,.object-resize,.object-rotate-handle,.quick-rotate-btn,[data-wire],[data-hit]",
        )
      )
        return;
      const el = e.target.closest(this.o.selector),
        n = el && this.items().find((x) => x.id === this.o.id(el));
      if (n?.locked) return;
      // En el teléfono un dedo sobre el lienzo vacío lo desplaza (como un mapa); con «Seleccionar» activo dibuja el recuadro de selección.
      const root = document.documentElement;
      if (!n && e.pointerType === "touch" && root.classList.contains("is-mobile") && !root.classList.contains("select-mode")) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      this.host.focus({ preventScroll: true });
      const p = this.point(e),
        base = new Set(this.ids);
      if (n) {
        if (e.shiftKey) {
          this.ids.has(n.id) ? this.ids.delete(n.id) : this.ids.add(n.id);
          this.paint();
          return;
        }
        if (!this.ids.has(n.id)) this.set([n.id]);
      } else if (!e.shiftKey) this.set([]);
      const original = this.items()
        .filter((x) => this.ids.has(x.id) && !x.locked)
        .map((x) => ({ n: x, x: x.x, y: x.y }));
      let moved = false,
        box;
      this.host.setPointerCapture(e.pointerId);
      const move = (ev) => {
        if (!this.o.enabled()) return;
        const q = this.point(ev);
        if (!moved && Math.hypot(q.x - p.x, q.y - p.y) < 4) return;
        if (!moved) {
          moved = true;
          if (n) this.o.begin();
          else {
            box = document.createElement("div");
            box.className = "selection-marquee";
            this.host.append(box);
          }
        }
        if (n) {
          const step = this.o.step?.() || 10;
          let dx = Math.round((q.x - p.x) / step) * step,
            dy = Math.round((q.y - p.y) / step) * step;
          dx = Math.max(dx, ...original.map((v) => (this.o.minX || 0) - v.x));
          dy = Math.max(dy, ...original.map((v) => -v.y));
          dx = Math.min(dx, ...original.map((v) => 20000 - v.x));
          dy = Math.min(dy, ...original.map((v) => 20000 - v.y));
          for (const v of original) {
            v.n.x = v.x + dx;
            v.n.y = v.y + dy;
          }
          this.o.moving(original.map((v) => v.n));
        } else {
          const x = Math.min(p.x, q.x),
            y = Math.min(p.y, q.y),
            w = Math.abs(q.x - p.x),
            h = Math.abs(q.y - p.y);
          Object.assign(box.style, {
            left: x + "px",
            top: y + "px",
            width: w + "px",
            height: h + "px",
          });
          this.ids = new Set(e.shiftKey ? base : []);
          for (const item of this.items()) {
            if (item.hidden) continue;
            const b = this.o.bounds(item);
            if (
              b.x < x + w &&
              b.x + b.width > x &&
              b.y < y + h &&
              b.y + b.height > y
            )
              this.ids.add(item.id);
          }
          this.paint();
        }
        const view = this.o.viewport,
          rect = view.getBoundingClientRect();
        if (ev.clientY > rect.bottom - 30) view.scrollTop += 18;
        if (ev.clientY < rect.top + 30) view.scrollTop -= 18;
        if (ev.clientX > rect.right - 30) view.scrollLeft += 18;
      };
      const end = () => {
        this.host.removeEventListener("pointermove", move);
        this.host.removeEventListener("pointerup", end);
        this.host.removeEventListener("pointercancel", end);
        box?.remove();
        try {
          if (this.host.hasPointerCapture(e.pointerId)) {
            this.host.releasePointerCapture(e.pointerId);
          }
        } catch {}
        if (moved && n) {
          if (this.o.valid && !this.o.valid(original.map(v=>v.n))) {
            for (const v of original) {
              v.n.x = v.x;
              v.n.y = v.y;
            }
            this.o.moving();
            this.o.invalid?.();
          }
          this.o.commit();
        }
        if (!moved && n) {
          const now = performance.now();
          if (this.lastTap?.id === n.id && now - this.lastTap.time < 400) {
            this.o.open?.(n);
            this.lastTap = null;
          } else this.lastTap = { id: n.id, time: now };
        }
        this.paint();
        this.cleanupPointer = null;
      };
      this.cleanupPointer = end;
      this.host.addEventListener("pointermove", move);
      this.host.addEventListener("pointerup", end);
      this.host.addEventListener("pointercancel", end);
    }
    key(e) {
      if (
        !this.o.enabled() ||
        e.target.matches("input,select,textarea") ||
        document.querySelector("dialog[open]")
      )
        return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "a") {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.set(
          this.items()
            .filter((n) => !n.hidden)
            .map((n) => n.id),
        );
        return;
      }
      if (e.key === "Escape") {
        this.set([]);
        return;
      }
      if (["Delete", "Backspace"].includes(e.key) && this.ids.size) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.o.remove(new Set(this.ids));
        this.set([]);
        return;
      }
      if ((e.key === "r" || e.key === "R") && !mod && this.ids.size && this.o.rotate) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.o.rotate(new Set(this.ids), e.shiftKey ? -90 : 90);
        return;
      }
      const d = {
        ArrowLeft: [-10, 0],
        ArrowRight: [10, 0],
        ArrowUp: [0, -10],
        ArrowDown: [0, 10],
      }[e.key];
      if (d && this.ids.size) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const ns = this.items().filter((n) => this.ids.has(n.id) && !n.locked);
        this.o.begin();
        const dx = Math.max(d[0], ...ns.map((n) => (this.o.minX || 0) - n.x)),
          dy = Math.max(d[1], ...ns.map((n) => -n.y));
        const original = ns.map((n) => ({ n, x: n.x, y: n.y }));
        ns.forEach((n) => {
          n.x += dx;
          n.y += dy;
        });
        if (this.o.valid && !this.o.valid(ns)) {
          for (const v of original) {
            v.n.x = v.x;
            v.n.y = v.y;
          }
          this.o.invalid?.();
        }
        this.o.moving(ns);
        this.o.commit();
      }
    }
  }
  root.CanvasSelection = CanvasSelection;
})(globalThis);
