/* Native Canvas 2.5D industrial rhythm sorter. Visuals follow real adjudicated PLC events. */
(function (root) {
  'use strict';
  const cache = new WeakMap();
  const fxFault = new WeakSet();
  // 7.17.0: Drum Session and Topo Loco draw their objects, scenery, actuators and menu props from palm-beat-worlds.js (resolved when used).
  const W = () => root.PalmBeatWorlds || null, wt = (edition, key) => W()?.TABLES?.[edition]?.[key];
  const artCache = new WeakMap(), canvasCache = new WeakSet();let fontEpoch=0;
  function clearArt(c){const pool=artCache.get(c);if(pool)for(const surface of pool.items.values())surface.close?.();artCache.delete(c);}
  function release(c){if(!c)return;clearArt(c);const bg=cache.get(c)?.canvas;bg?.close?.();cache.delete(c);}
  function useCanvasCache(c){release(c);if(c)canvasCache.add(c);}
  // Retain full device resolution, with a strict per-canvas pixel budget (32 MB RGBA).
  const ART_PIXELS=8*1024*1024;
  const pixelScale=c=>{const t=c.getTransform?.();return t?Math.round(Math.max(1,Math.hypot(t.a,t.b),Math.hypot(t.c,t.d))*1024)/1024:1;};
  function raster(c,key,w,h,paint){
    if(typeof document==='undefined'||!c.getTransform)return null;
    const ratio=pixelScale(c),width=Math.ceil(w*ratio),height=Math.ceil(h*ratio),pixels=width*height;
    if(!pixels||pixels>ART_PIXELS)return null;
    let pool=artCache.get(c);if(pool&&pool.epoch!==fontEpoch){clearArt(c);pool=null;}if(!pool){pool={items:new Map(),pixels:0,epoch:fontEpoch};artCache.set(c,pool);}
    key=key+'|'+width+'|'+height;
    if(pool.items.has(key)){const image=pool.items.get(key);pool.items.delete(key);pool.items.set(key,image);return image;}
    while(pool.items.size&&(pool.pixels+pixels>ART_PIXELS||pool.items.size>=96)){const first=pool.items.keys().next().value,old=pool.items.get(first);pool.pixels-=old.width*old.height;old.close?.();pool.items.delete(first);}
    const surface=!canvasCache.has(c)&&typeof root.OffscreenCanvas==='function'?new root.OffscreenCanvas(width,height):document.createElement('canvas');surface.width=width;surface.height=height;
    const ctx=surface.getContext('2d');if(!ctx)return null;if(canvasCache.has(c))canvasCache.add(ctx);ctx.setTransform(width/w,0,0,height/h,0,0);paint(ctx);
    const image=surface.transferToImageBitmap?.()||surface;pool.items.set(key,image);pool.pixels+=pixels;return image;
  }
  root.document?.fonts?.ready?.then(()=>{fontEpoch++;});


  function rr(c, x, y, w, h, r = 5) {
    const rw = Math.max(0, w), rh = Math.max(0, h);
    c.beginPath();
    c.roundRect(x, y, rw, rh, Math.min(r, rw / 2, rh / 2));
  }

  function hexRgb(hex) {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || '');
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [140, 175, 205];
  }

  function rgba(hex, a) {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
  }

  function mixHex(hexA, hexB, t = 0.5) {
    const a = hexRgb(hexA), b = hexRgb(hexB), k = Math.max(0, Math.min(1, t));
    const ch = i => Math.round(a[i] + (b[i] - a[i]) * k).toString(16).padStart(2, '0');
    return `#${ch(0)}${ch(1)}${ch(2)}`;
  }

  function metal(c, x, y, w, h, dark = false, r = 5, vertical = false) {
    const g = vertical ? c.createLinearGradient(x, y, x, y + h) : c.createLinearGradient(x, y, x + w, y + h);
    if (dark) {
      g.addColorStop(0, '#293b4e');
      g.addColorStop(0.22, '#172636');
      g.addColorStop(0.58, '#223649');
      g.addColorStop(1, '#0b1520');
    } else {
      g.addColorStop(0, '#c6d5e2');
      g.addColorStop(0.28, '#eef4f8');
      g.addColorStop(0.62, '#8fa3b3');
      g.addColorStop(1, '#cad6e0');
    }
    rr(c, x, y, w, h, r);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = dark ? '#455d73' : '#647d8f';
    c.lineWidth = 1;
    c.stroke();
  }

  function bolt(c, x, y, r = 2.4) {
    c.fillStyle = '#0f1b28';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#7f99ad';
    c.lineWidth = Math.max(0.8, r * 0.45);
    c.beginPath();
    c.moveTo(x - r * 0.55, y);
    c.lineTo(x + r * 0.55, y);
    c.stroke();
  }

  function hazardStrip(c,x,y,w,h,r=2){
    const image=raster(c,'hazard|'+r,w,h,t=>paintHazardStrip(t,0,0,w,h,r));
    if(image){c.drawImage(image,x,y,w,h);return;}paintHazardStrip(c,x,y,w,h,r);
  }
  function paintHazardStrip(c, x, y, w, h, r = 2) {
    c.save();
    rr(c, x, y, w, h, r);
    c.clip();
    c.fillStyle = '#dcb53b';
    c.fillRect(x, y, w, h);
    c.fillStyle = '#141e28';
    const step = Math.max(12, h * 2.1);
    for (let sx = x - h * 2; sx < x + w + h * 2; sx += step) {
      c.beginPath();
      c.moveTo(sx, y);
      c.lineTo(sx + step * 0.46, y);
      c.lineTo(sx + step * 0.46 - h * 0.9, y + h);
      c.lineTo(sx - h * 0.9, y + h);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function drawRoller(c, cx, cy, r, angle) {
    const pad=r+3,diameter=pad*2;
    const face=raster(c,'roller|'+r,diameter,diameter,t=>paintRollerFace(t,pad,pad,r));
    if(face)c.drawImage(face,cx-pad,cy-pad,diameter,diameter);else paintRollerFace(c,cx,cy,r);
    c.save();
    c.translate(cx, cy);
    c.rotate(angle);
    c.strokeStyle = '#9bb4c688';
    c.lineWidth = Math.max(1, r * 0.12);
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    c.fillStyle = '#c8d7e3';
    c.fill();
    c.restore();
  }

  function paintRollerFace(c,cx,cy,r){
    const g = c.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#728c9f');
    g.addColorStop(0.65, '#2b3e50');
    g.addColorStop(1, '#121f2c');
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = '#627d91';
    c.lineWidth = Math.max(1, r * 0.11);
    c.stroke();
  }

  // Vector gesture icons on crates and badges (zero Unicode emojis, deterministic across OS).
  function drawTableHandsIcon(c, x, y, s, color = '#eef7ff', count = 2) {
    c.save();
    c.translate(x, y);
    // Table horizontal surface bar
    c.strokeStyle = color;
    c.lineWidth = Math.max(1.3, s * 0.13);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-s * 0.78, s * 0.36);
    c.lineTo(s * 0.78, s * 0.36);
    c.stroke();
    const positions = count === 1 ? [0] : [-s * 0.36, s * 0.36];
    for (const px of positions) {
      // Downward press arrow + flat palm
      c.fillStyle = color;
      rr(c, px - s * 0.22, -s * 0.1, s * 0.44, s * 0.34, s * 0.09);
      c.fill();
      c.beginPath();
      c.moveTo(px, -s * 0.45);
      c.lineTo(px, -s * 0.15);
      c.moveTo(px - s * 0.14, -s * 0.27);
      c.lineTo(px, -s * 0.13);
      c.lineTo(px + s * 0.14, -s * 0.27);
      c.stroke();
    }
    c.restore();
  }

  function drawClapHandsIcon(c, x, y, s, color = '#fff3cf') {
    c.save();
    c.translate(x, y);
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = Math.max(1.2, s * 0.12);
    c.lineCap = 'round';
    // Left angled palm meeting right angled palm
    for (const dir of [-1, 1]) {
      c.save();
      c.translate(dir * s * 0.17, s * 0.08);
      c.rotate(dir * 0.34);
      rr(c, -s * 0.16, -s * 0.26, s * 0.32, s * 0.5, s * 0.1);
      c.fill();
      c.restore();
    }
    // Acoustic clap burst rays at top center
    for (const a of [-0.65, 0, 0.65]) {
      c.beginPath();
      c.moveTo(Math.sin(a) * s * 0.24, -s * 0.28 - Math.cos(a) * s * 0.08);
      c.lineTo(Math.sin(a) * s * 0.46, -s * 0.48 - Math.cos(a) * s * 0.12);
      c.stroke();
    }
    c.restore();
  }

  // Themed Custom Object Renderer for custom Recreativo editions
  function drawThemedUnit(c, x, y, w, h, depth, col, opts = {}) {
    const ed = opts.edition || 'classic';
    const lane = opts.lane ?? 0;
    const isSplit = Boolean(opts.splitColor);
    const colB = opts.splitColor || col;
    c.save();
    c.translate(x, y);
    if (opts.squish) c.scale(1 + opts.squish * 0.36, 1 - opts.squish * 0.30);

    if (!opts.noShadow) {
      c.fillStyle = 'rgba(2, 6, 12, 0.45)';
      c.beginPath();
      c.ellipse(0, h * 0.48 + depth * 0.35, w * 0.56, depth * 0.52 + 2, 0, 0, Math.PI * 2);
      c.fill();
    }

    if (ed === 'spiderman') {
      const r = Math.min(w, h) * 0.54;
      if (lane % 2 === 0 && !isSplit) {
        // Spider-Bot / Electro-Volt Spider Drone (Yellow): mechanical spider legs + hexagonal arc core
        c.strokeStyle = '#182236';
        c.lineWidth = Math.max(1.5, w * 0.06);
        c.lineCap = 'round';
        for (const s of [-1, 1]) {
          for (const ly of [-0.28, 0, 0.28]) {
            c.beginPath();
            c.moveTo(s * w * 0.36, h * ly * 0.5);
            c.lineTo(s * w * 0.58, h * (ly - 0.12));
            c.lineTo(s * w * 0.64, h * (ly + 0.16));
            c.stroke();
          }
        }
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3 - Math.PI / 6;
          const px = Math.cos(ang) * w * 0.48, py = Math.sin(ang) * h * 0.52;
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath();
        const dg = c.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r * 1.1);
        dg.addColorStop(0, '#fff7a8');
        dg.addColorStop(0.5, col);
        dg.addColorStop(1, mixHex(col, '#241804', 0.58));
        c.fillStyle = dg;
        c.fill();
        c.strokeStyle = '#72e7f4';
        c.lineWidth = 1.5;
        c.stroke();
        // Cyan plasma ring & bolt
        c.strokeStyle = 'rgba(114, 231, 244, 0.75)';
        c.lineWidth = 1.1;
        c.beginPath();
        c.arc(0, 0, r * 0.58, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = '#0d1524';
        c.beginPath();
        c.moveTo(w * 0.06, -h * 0.26);
        c.lineTo(-w * 0.13, h * 0.02);
        c.lineTo(0, h * 0.02);
        c.lineTo(-w * 0.06, h * 0.26);
        c.lineTo(w * 0.14, -h * 0.02);
        c.lineTo(0, -h * 0.02);
        c.closePath();
        c.fill();
      } else {
        // 3D Spider-Man Mask / Dual Spider Emblem (split yellow/red when isSplit)
        const drawMaskBase = () => {
          c.beginPath();
          c.ellipse(0, 0, w * 0.53, h * 0.54, 0, 0, Math.PI * 2);
        };
        if (isSplit) {
          c.save();
          c.beginPath(); c.rect(-w, -h, w, h * 2); c.clip();
          drawMaskBase();
          c.fillStyle = col; c.fill();
          c.restore();
          c.save();
          c.beginPath(); c.rect(0, -h, w, h * 2); c.clip();
          drawMaskBase();
          c.fillStyle = colB; c.fill();
          c.restore();
        } else {
          drawMaskBase();
          const g = c.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.08, 0, 0, r * 1.15);
          g.addColorStop(0, mixHex(col, '#ffffff', 0.44));
          g.addColorStop(0.55, col);
          g.addColorStop(1, mixHex(col, '#100816', 0.62));
          c.fillStyle = g;
          c.fill();
        }
        drawMaskBase();
        c.strokeStyle = isSplit ? '#ffffff' : '#151926';
        c.lineWidth = 1.6;
        c.stroke();
        // Radial & concentric mask webbing
        c.strokeStyle = 'rgba(12, 16, 28, 0.58)';
        c.lineWidth = 0.9;
        for (let a = 0; a < 8; a++) {
          const ang = (a * Math.PI) / 4;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(ang) * w * 0.49, Math.sin(ang) * h * 0.50);
          c.stroke();
        }
        c.beginPath();
        c.ellipse(0, 0, w * 0.30, h * 0.30, 0, 0, Math.PI * 2);
        c.stroke();
        // Expressive iconic white lenses with bold black rims
        for (const s of [-1, 1]) {
          c.fillStyle = '#0e131e';
          c.beginPath();
          c.moveTo(s * w * 0.06, 0);
          c.lineTo(s * w * 0.38, -h * 0.25);
          c.quadraticCurveTo(s * w * 0.40, h * 0.12, s * w * 0.06, h * 0.16);
          c.closePath();
          c.fill();
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.moveTo(s * w * 0.10, -h * 0.01);
          c.lineTo(s * w * 0.33, -h * 0.19);
          c.quadraticCurveTo(s * w * 0.34, h * 0.07, s * w * 0.10, h * 0.10);
          c.closePath();
          c.fill();
        }
      }
    } else if (ed === 'mario') {
      if (lane % 2 === 0 && !isSplit) {
        // 2.5D Golden Coin Box [ ? ] with peeking shiny coin on top!
        const bw = Math.max(w * 0.96, h * 0.90), bh = h * 0.88;
        // Peeking gold coin above the box
        c.fillStyle = '#ffd93d';
        c.strokeStyle = '#7a4b00';
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(0, -bh * 0.56, bw * 0.20, bh * 0.24, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = '#a36600';
        c.fillRect(-1.2, -bh * 0.68, 2.4, bh * 0.24);
        // Box top face (2.5D bevel)
        c.beginPath();
        c.moveTo(-bw / 2, -bh / 2);
        c.lineTo(-bw * 0.38, -bh / 2 - depth * 0.65);
        c.lineTo(bw * 0.62, -bh / 2 - depth * 0.65);
        c.lineTo(bw / 2, -bh / 2);
        c.closePath();
        c.fillStyle = '#fff099';
        c.fill();
        c.strokeStyle = '#6e3b04';
        c.lineWidth = 1.2;
        c.stroke();
        // Box front face
        const g = c.createLinearGradient(-bw / 2, -bh / 2, bw / 2, bh / 2);
        g.addColorStop(0, '#ffe875');
        g.addColorStop(0.55, '#f5b822');
        g.addColorStop(1, '#c47c08');
        rr(c, -bw / 2, -bh / 2, bw, bh, 4);
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = '#5c3404';
        c.lineWidth = 1.8;
        c.stroke();
        // Corner rivets
        c.fillStyle = '#6e3f06';
        for (const rx of [-bw * 0.36, bw * 0.36]) for (const ry of [-bh * 0.34, bh * 0.34]) {
          c.beginPath(); c.arc(rx, ry, 1.8, 0, Math.PI * 2); c.fill();
        }
        // Drop-shadow pixel '?' question mark
        c.font = `900 ${Math.max(11, Math.round(bh * 0.68))}px Manrope, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#5c3404';
        c.fillText('?', 1.5, 2.5);
        c.fillStyle = '#fff9d6';
        c.fillText('?', 0, 1);
      } else {
        // Expressive Umpalumpa / Mushroom Kingdom Creature with boots, face & spotted cap
        const capW = w * 1.10, capH = h * 0.58;
        // Little brown shoes at bottom
        c.fillStyle = '#6b3618';
        for (const sx of [-w * 0.18, w * 0.18]) {
          c.beginPath();
          c.ellipse(sx, h * 0.42, w * 0.15, h * 0.10, 0, 0, Math.PI * 2);
          c.fill();
        }
        // Cream face/stem
        rr(c, -w * 0.34, -h * 0.04, w * 0.68, h * 0.48, 6);
        c.fillStyle = '#ffe5c4';
        c.fill();
        c.strokeStyle = '#4a2511';
        c.lineWidth = 1.2;
        c.stroke();
        // Expressive eyes with white glint & playful brow/smile
        c.fillStyle = '#1b1412';
        for (const ex of [-w * 0.13, w * 0.13]) {
          c.beginPath();
          c.ellipse(ex, h * 0.15, 2.2, 3.2, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(ex - 0.6, h * 0.12, 0.9, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#1b1412';
        }
        // Cute grin
        c.strokeStyle = '#4a2511';
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(0, h * 0.24, w * 0.12, 0.15, Math.PI - 0.15);
        c.stroke();
        // Red spotted cap (or gold-red split)
        const drawCap = () => {
          c.beginPath();
          c.ellipse(0, -h * 0.14, capW * 0.52, capH * 0.62, 0, Math.PI, Math.PI * 2);
          c.lineTo(capW * 0.52, -h * 0.02);
          c.quadraticCurveTo(0, h * 0.07, -capW * 0.52, -h * 0.02);
          c.closePath();
        };
        if (isSplit) {
          c.save(); c.beginPath(); c.rect(-capW, -h, capW, h * 2); c.clip();
          drawCap(); c.fillStyle = col; c.fill(); c.restore();
          c.save(); c.beginPath(); c.rect(0, -h, capW, h * 2); c.clip();
          drawCap(); c.fillStyle = colB; c.fill(); c.restore();
        } else {
          drawCap();
          c.fillStyle = col;
          c.fill();
        }
        drawCap();
        c.strokeStyle = '#4a1218';
        c.lineWidth = 1.4;
        c.stroke();
        // White polka dots
        c.fillStyle = '#ffffff';
        for (const [dx, dy, dr] of [[-w * 0.25, -h * 0.22, 3], [w * 0.24, -h * 0.20, 2.8], [0, -h * 0.36, 3.4]]) {
          c.beginPath(); c.arc(dx, dy, Math.max(1.8, dr * (w / 42)), 0, Math.PI * 2); c.fill();
        }
      }
    } else if (ed === 'pinata') {
      // Iconic Mexican 7-Point Star Piñata with paper cones, streamers & half/half split
      const rCore = Math.min(w, h) * 0.36;
      const rSpike = Math.min(w, h) * 0.66;
      const drawHalfPiñata = (clipLeft, fillCol) => {
        c.save();
        if (isSplit) {
          c.beginPath();
          c.rect(clipLeft ? -w : 0, -h * 1.2, w, h * 2.4);
          c.clip();
        }
        // Conical spikes (6 radial spikes around)
        for (let i = 0; i < 6; i++) {
          const ang = -Math.PI / 2 + (i * Math.PI) / 3;
          const baseAng = 0.34;
          const x1 = Math.cos(ang - baseAng) * rCore * 0.85, y1 = Math.sin(ang - baseAng) * rCore * 0.85;
          const x2 = Math.cos(ang + baseAng) * rCore * 0.85, y2 = Math.sin(ang + baseAng) * rCore * 0.85;
          const tx = Math.cos(ang) * rSpike, ty = Math.sin(ang) * rSpike;
          c.beginPath();
          c.moveTo(x1, y1); c.lineTo(tx, ty); c.lineTo(x2, y2); c.closePath();
          c.fillStyle = mixHex(fillCol, i % 2 === 0 ? '#ffffff' : '#ff9f43', 0.28);
          c.fill();
          c.strokeStyle = '#fff5d6';
          c.lineWidth = 1;
          c.stroke();
          // Colorful streamer tassel at tip
          c.strokeStyle = ['#38d9a9', '#6ecbff', '#ffe047', '#ff5a6e'][i % 4];
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(tx, ty);
          c.lineTo(tx + Math.cos(ang) * 4, ty + 6);
          c.stroke();
        }
        // Round pot center
        const pg = c.createRadialGradient(-rCore * 0.2, -rCore * 0.2, 2, 0, 0, rCore);
        pg.addColorStop(0, mixHex(fillCol, '#ffffff', 0.42));
        pg.addColorStop(0.6, fillCol);
        pg.addColorStop(1, mixHex(fillCol, '#240b29', 0.5));
        c.beginPath();
        c.arc(0, 0, rCore, 0, Math.PI * 2);
        c.fillStyle = pg;
        c.fill();
        c.strokeStyle = '#fff5d6';
        c.lineWidth = 1.3;
        c.stroke();
        c.restore();
      };
      drawHalfPiñata(true, col);
      if (isSplit) {
        drawHalfPiñata(false, colB);
        c.strokeStyle = '#fff7c2';
        c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(0, -rCore); c.lineTo(0, rCore); c.stroke();
      }
      // Papel de china crêpe zigzag stripes across center
      c.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(-rCore * 0.72, -1);
      c.lineTo(-rCore * 0.3, 3);
      c.lineTo(0, -2);
      c.lineTo(rCore * 0.3, 3);
      c.lineTo(rCore * 0.72, -1);
      c.stroke();
    } else if (ed === 'santa') {
      // Luxury 3D Wrapped Christmas Gift Box with protruding lid, satin bow & holly leaf
      const bw = w * 0.94, bh = h * 0.84;
      const ribCol = isSplit ? colB : (lane % 2 === 0 ? '#e62e45' : '#ffe066');
      // Gift body
      const gg = c.createLinearGradient(-bw / 2, -bh / 2, bw / 2, bh / 2);
      gg.addColorStop(0, mixHex(col, '#ffffff', 0.28));
      gg.addColorStop(0.55, col);
      gg.addColorStop(1, mixHex(col, '#1c0b12', 0.52));
      rr(c, -bw / 2, -bh * 0.34, bw, bh * 0.84, 3.5);
      c.fillStyle = gg;
      c.fill();
      c.strokeStyle = '#fff6e0';
      c.lineWidth = 1.2;
      c.stroke();
      // Vertical ribbon
      c.fillStyle = ribCol;
      c.fillRect(-bw * 0.13, -bh * 0.34, bw * 0.26, bh * 0.84);
      // Protruding lid
      rr(c, -bw * 0.54, -bh * 0.52, bw * 1.08, bh * 0.24, 3);
      c.fillStyle = mixHex(col, '#ffffff', 0.22);
      c.fill();
      c.strokeStyle = '#fff6e0';
      c.stroke();
      c.fillStyle = ribCol;
      c.fillRect(-bw * 0.13, -bh * 0.52, bw * 0.26, bh * 0.24);
      // 4-loop satin bow on top
      c.strokeStyle = ribCol;
      c.lineWidth = 2.4;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(s * bw * 0.18, -bh * 0.60, bw * 0.17, bh * 0.13, s * 0.35, 0, Math.PI * 2);
        c.stroke();
      }
      // Holly green leaf + red berry accent
      c.fillStyle = '#3ad675';
      c.beginPath();
      c.ellipse(-bw * 0.22, -bh * 0.44, 4, 2.2, -0.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ff3850';
      c.beginPath();
      c.arc(-bw * 0.14, -bh * 0.44, 2.2, 0, Math.PI * 2);
      c.fill();
    } else if (ed === 'martial') {
      // Curved Leather Martial Arts Striking Pad (Pao) with wooden base, straps & triple bullseye
      const pw = w * 0.98, ph = h * 0.96;
      // Wood backing & black strap handles on left/right
      c.fillStyle = '#18181f';
      c.fillRect(-pw * 0.56, -ph * 0.26, pw * 1.12, ph * 0.14);
      c.fillRect(-pw * 0.56, ph * 0.14, pw * 1.12, ph * 0.14);
      const mg = c.createRadialGradient(-pw * 0.18, -ph * 0.18, 2, 0, 0, pw * 0.65);
      mg.addColorStop(0, mixHex(col, '#ffffff', 0.38));
      mg.addColorStop(0.6, col);
      mg.addColorStop(1, mixHex(col, '#100c08', 0.55));
      rr(c, -pw / 2, -ph / 2, pw, ph, 9);
      c.fillStyle = mg;
      c.fill();
      c.strokeStyle = isSplit ? colB : '#f4e8d2';
      c.lineWidth = 1.8;
      c.stroke();
      // Stitched border + Triple bullseye
      c.strokeStyle = 'rgba(255,255,255,0.88)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(0, 0, Math.min(pw, ph) * 0.32, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = isSplit ? colB : '#ffd45c';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(0, 0, Math.min(pw, ph) * 0.19, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#141118';
      c.beginPath();
      c.arc(0, 0, Math.min(pw, ph) * 0.08, 0, Math.PI * 2);
      c.fill();
    } else if (ed === 'plush') {
      // Ultra-Cute Stress-Ball Plushie (Bear/Pikachu round ears on yellow, Bunny long ears on red)
      const rx = w * 0.54, ry = h * 0.50;
      const isBunny = lane % 2 === 1;
      c.fillStyle = mixHex(col, '#ffffff', 0.22);
      c.strokeStyle = mixHex(col, '#261420', 0.48);
      c.lineWidth = 1.2;
      for (const s of [-1, 1]) {
        c.beginPath();
        if (isBunny) c.ellipse(s * rx * 0.45, -ry * 0.92, Math.max(3, rx * 0.20), Math.max(5, ry * 0.42), s * 0.22, 0, Math.PI * 2);
        else c.arc(s * rx * 0.62, -ry * 0.72, Math.max(3.8, rx * 0.29), 0, Math.PI * 2);
        c.fill();
        c.stroke();
        // Inner pink ear
        c.fillStyle = '#ff9ebc';
        c.beginPath();
        if (isBunny) c.ellipse(s * rx * 0.45, -ry * 0.92, Math.max(1.5, rx * 0.10), Math.max(3, ry * 0.25), s * 0.22, 0, Math.PI * 2);
        else c.arc(s * rx * 0.62, -ry * 0.72, Math.max(2, rx * 0.15), 0, Math.PI * 2);
        c.fill();
        c.fillStyle = mixHex(col, '#ffffff', 0.22);
      }
      // Cute little paws at bottom
      c.fillStyle = mixHex(col, '#ffffff', 0.35);
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(s * rx * 0.42, ry * 0.85, rx * 0.20, ry * 0.16, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      // Soft velvety sphere body
      const pg = c.createRadialGradient(-rx * 0.3, -ry * 0.3, rx * 0.08, 0, 0, rx * 1.15);
      pg.addColorStop(0, mixHex(col, '#ffffff', 0.56));
      pg.addColorStop(0.58, isSplit ? mixHex(col, colB, 0.35) : col);
      pg.addColorStop(1, mixHex(col, '#2b1224', 0.40));
      c.beginPath();
      c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      c.fillStyle = pg;
      c.fill();
      c.strokeStyle = isSplit ? colB : mixHex(col, '#261420', 0.48);
      c.stroke();
      // Rosy cheeks
      c.fillStyle = 'rgba(255, 105, 148, 0.58)';
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(s * rx * 0.46, ry * 0.20, rx * 0.17, ry * 0.11, 0, 0, Math.PI * 2);
        c.fill();
      }
      // Expressive shiny eyes (or > < when squished!)
      for (const s of [-1, 1]) {
        if (opts.squish) {
          c.strokeStyle = '#241422';
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(s * rx * 0.16, -ry * 0.14);
          c.lineTo(s * rx * 0.36, -ry * 0.04);
          c.lineTo(s * rx * 0.16, ry * 0.06);
          c.stroke();
        } else {
          c.fillStyle = '#241422';
          c.beginPath();
          c.arc(s * rx * 0.29, -ry * 0.05, Math.max(2.1, rx * 0.12), 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(s * rx * 0.26, -ry * 0.10, Math.max(0.8, rx * 0.05), 0, Math.PI * 2);
          c.fill();
        }
      }
      // Cute 'w' smile
      c.strokeStyle = '#241422';
      c.lineWidth = 1.3;
      c.beginPath();
      c.arc(-rx * 0.07, ry * 0.12, Math.max(1.6, rx * 0.08), 0.1, Math.PI - 0.1);
      c.arc(rx * 0.07, ry * 0.12, Math.max(1.6, rx * 0.08), 0.1, Math.PI - 0.1);
      c.stroke();
    } else if (W()?.has(ed)) {
      W().unit(ed, c, w, h, depth, col, opts);
    }

    c.restore();
  }

  // Procedural 2.5D Industrial Steel Barrel (200L Drum with reinforcing rolling chimes and bung plugs)
  function drawSingleUnitBarrel(c, x, y, w, h, depth, col, opts = {}) {
    if (opts.edition && opts.edition !== 'classic') {
      return drawThemedUnit(c, x, y, w, h, depth, col, opts);
    }
    const topCol = mixHex(col, '#ffffff', 0.42);
    const sideCol = mixHex(col, '#0a131d', 0.45);
    const darkCol = mixHex(col, '#09111a', 0.68);
    c.save();
    c.translate(x, y);

    // Drop shadow on conveyor rubber belt
    if (!opts.noShadow) {
      c.fillStyle = 'rgba(2, 6, 12, 0.45)';
      c.beginPath();
      c.ellipse(0, h * 0.48 + depth * 0.4, w * 0.52, depth * 0.55 + 2, 0, 0, Math.PI * 2);
      c.fill();
    }

    // 2.5D Top Chime Rim & Recessed Drum Lid
    c.save();
    c.beginPath();
    c.ellipse(0, -h / 2, w / 2, depth * 0.75, 0, 0, Math.PI * 2);
    const topGrad = c.createLinearGradient(-w / 2, -h / 2, w / 2, -h / 2);
    topGrad.addColorStop(0, mixHex(col, '#0b1622', 0.35));
    topGrad.addColorStop(0.3, topCol);
    topGrad.addColorStop(0.7, mixHex(topCol, '#ffffff', 0.3));
    topGrad.addColorStop(1, mixHex(col, '#08111b', 0.55));
    c.fillStyle = topGrad;
    c.fill();
    c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    c.lineWidth = 1;
    c.stroke();

    // 2" Steel Bung Plug (tapón roscado de carga) & 3/4" Vent Plug
    c.fillStyle = '#142230';
    c.beginPath();
    c.arc(-w * 0.22, -h / 2, Math.max(1.8, w * 0.08), 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#c2d8e8';
    c.lineWidth = 0.8;
    c.stroke();

    c.fillStyle = '#142230';
    c.beginPath();
    c.arc(w * 0.22, -h / 2, Math.max(1.4, w * 0.055), 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#c2d8e8';
    c.lineWidth = 0.8;
    c.stroke();
    c.restore();

    // Cylindrical Steel Drum Body with 2.5D specular curvature
    const bg = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    bg.addColorStop(0, mixHex(col, '#050c14', 0.65));
    bg.addColorStop(0.12, mixHex(col, '#0b1622', 0.25));
    bg.addColorStop(0.34, mixHex(col, '#ffffff', 0.52)); // Specular curvature sheen
    bg.addColorStop(0.68, col);
    bg.addColorStop(0.92, mixHex(col, '#08111b', 0.45));
    bg.addColorStop(1, mixHex(col, '#040910', 0.75));

    rr(c, -w / 2, -h / 2, w, h, Math.max(3, w * 0.12));
    c.fillStyle = bg;
    c.fill();
    c.strokeStyle = rgba('#ffffff', 0.4);
    c.lineWidth = 1;
    c.stroke();

    // Twin Swaged Reinforcing Rolling Chimes (Aros de refuerzo laminados)
    const chimeH = Math.max(2.5, h * 0.12);
    for (const cy of [-h * 0.2, h * 0.2]) {
      const cg = c.createLinearGradient(-w / 2, 0, w / 2, 0);
      cg.addColorStop(0, '#101c27');
      cg.addColorStop(0.2, '#3d566b');
      cg.addColorStop(0.38, '#e6f3fc'); // Chrome highlight
      cg.addColorStop(0.7, '#243747');
      cg.addColorStop(1, '#0c1620');
      rr(c, -w / 2 - 1.5, cy - chimeH / 2, w + 3, chimeH, chimeH * 0.4);
      c.fillStyle = cg;
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.45)';
      c.lineWidth = 0.6;
      c.stroke();
    }

    // Rolled Base Chime Flange at bottom
    c.beginPath();
    c.ellipse(0, h / 2, w / 2, depth * 0.6, 0, 0, Math.PI * 2);
    c.fillStyle = mixHex(col, '#04080e', 0.7);
    c.fill();
    c.strokeStyle = 'rgba(168, 198, 222, 0.4)';
    c.lineWidth = 1;
    c.stroke();

    // Center Hazard Diamond / Palm Sorting Decal
    if (w >= 28 && !opts.compact) {
      c.save();
      c.translate(0, 0);
      c.rotate(Math.PI / 4);
      const diam = Math.min(w * 0.38, h * 0.38);
      c.fillStyle = 'rgba(7, 16, 26, 0.88)';
      c.fillRect(-diam / 2, -diam / 2, diam, diam);
      c.strokeStyle = '#f6fbff';
      c.lineWidth = 1;
      c.stroke();
      c.restore();

      drawTableHandsIcon(c, 0, 0, Math.min(w, h) * 0.24, '#f8fbff', 1);
    }
    c.restore();
  }
  const drawSingleUnitCrate = drawSingleUnitBarrel;

  function calloutBadge(c, x, y, label, accent, kind, scale = 1, laneColors = null) {
    c.save();
    c.translate(x, y);
    const fontPx = Math.max(8, Math.round(9.5 * scale));
    c.font = `800 ${fontPx}px Manrope, sans-serif`;
    const iconW = 16 * scale;
    const dotsW = laneColors && laneColors.length ? (laneColors.length * 9 + 4) * scale : 0;
    const tw = c.measureText(label).width;
    const bw = tw + iconW + dotsW + 18 * scale, bh = Math.max(17, 20 * scale);
    c.shadowColor = 'rgba(0,0,0,0.6)';
    c.shadowBlur = 8;
    rr(c, -bw / 2, -bh / 2, bw, bh, bh / 2);
    c.fillStyle = kind === 'pair' ? '#2a1a0bd9' : '#0a1a2cd9';
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = accent;
    c.lineWidth = 1.5;
    c.stroke();
    // Icon
    if (kind === 'pair') drawClapHandsIcon(c, -bw / 2 + 11 * scale, 0, 9 * scale, accent);
    else drawTableHandsIcon(c, -bw / 2 + 11 * scale, 0, 8.5 * scale, accent, kind === 'multi' ? 2 : 1);
    // Colored dot chips
    let startTextX = -bw / 2 + iconW + 8 * scale;
    if (laneColors && laneColors.length) {
      laneColors.forEach((col, idx) => {
        const dotX = startTextX + idx * 8.5 * scale + 3 * scale;
        c.fillStyle = col;
        c.beginPath();
        c.arc(dotX, 0, 3.2 * scale, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 0.8;
        c.stroke();
      });
      startTextX += dotsW;
    }
    c.fillStyle = '#f6fbff';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(label, startTextX, 0.5);
    c.restore();
  }

  // Which set of painted props a configuration uses: an edition's own, Classic's song-version props, or none (Classic's original random partitura keeps the plain hoppers).
  const artOf = cfg => (cfg.edition && cfg.edition !== 'classic' ? cfg.edition : cfg.songs === false ? null : cfg.players === 2 ? 'classic2' : 'classic1');
  function conveyorTracks(players, center, beltH, dividerH = 4) {
    const hands = players === 2 ? 4 : 2, count = hands + 1;
    const trackH = Math.max(10, (beltH - (count - 1) * dividerH) / count);
    const step = trackH + dividerH;
    const centers = Array.from({length:count}, (_,i) => center + (i - (count-1)/2) * step);
    return {trackH, centers, handY:centers.slice(0,hands), clapY:centers[hands]};
  }
  // Where each glove sits on the operator console (same geometry drawAnimatedOperatorHands uses); the signature moves start here.
  function handAnchors(deskX, deskY, u, span, players) {
    const is2P = players === 2, deskW = Math.max(90 * u, Math.min(is2P ? 380 * u : 230 * u, span * (is2P ? 0.54 : 0.32))), deskH = Math.max(22 * u, 32 * u), tableBarY = deskY + deskH * 0.38;
    if (!is2P) { const spacing = Math.max(26 * u, deskW * 0.42); return { xs: [deskX - spacing / 2, deskX + spacing / 2], y: tableBarY - 10 * u }; }
    const padW = Math.min(28 * u, deskW * 0.18), sub = padW * 1.25, p1 = deskX - deskW * 0.25, p2 = deskX + deskW * 0.25;
    return { xs: [p1 - sub / 2, p1 + sub / 2, p2 - sub / 2, p2 + sub / 2], y: tableBarY - 8 * u };
  }
  function objectParts(note, handY, clapY) {
    if(note.gesture === 'pair') return [{...note, y:clapY, combined:true}];
    return (note.lanes || []).map(lane => ({...note, lanes:[lane], y:handY[lane], combined:false}));
  }

  // Independent barrels for table hits; a single, visibly two-color drum for an air clap.
  function drawSorterObject(c, x, y, size, note, colors, opts = {}) {
    const lanes = note.lanes || [0];
    const isPair = note.gesture === 'pair' && lanes.length === 2;
    const angle = opts.angle || 0, alpha = opts.alpha ?? 1;
    const scale = opts.scale || 1;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.globalAlpha = alpha;

    // Narrower, sleeker industrial barrel proportions:
    // w is ~50% narrower than old bulky crates, more than doubling open belt space between objects!
    const trackH = opts.trackH || 36;
    const w = Math.min(size * 0.52, trackH * 1.15);
    const h = Math.min(size * 0.65, trackH * 0.88);
    const depth = Math.max(3.5, size * 0.09);

    const edition = opts.edition || 'classic';
    const sw=size*2+scale*40,sh=size*2+scale*90,ox=sw/2,oy=sh*.65;
    const image=(opts.direct||opts.squish||opts.dynamic)?null:raster(c,['barrel',edition,size,scale,trackH,isPair,lanes.map(i=>colors[i]),!!opts.hideBadge,!!opts.small].join('|'),sw,sh,t=>drawSorterObject(t,ox,oy,size,note,colors,{...opts,direct:true,angle:0,alpha:1,scanOffset:null,squish:0}));
    if(image)c.drawImage(image,-ox,-oy,sw,sh);
    else if (isPair) {
      // COMBINED COLOR FUSED OBJECT ("color combinado -> aplaudir en el aire")
      // One visibly combined object on the clap track in both modes.
      const cA = colors[lanes[0]], cB = colors[lanes[1]], fused = mixHex(cA, cB, 0.5);
      const capY = 0;
      const capW = w * 1.28;

      if (edition !== 'classic') {
        drawThemedUnit(c, 0, capY, capW, h, depth, cA, {
          edition,
          lane: lanes[0],
          splitColor: cB,
          compact: opts.small,
          squish: opts.squish || 0,
          pop: opts.pop
        });
      } else {
        // Drop shadow
        c.fillStyle = 'rgba(4,10,16,0.5)';
        c.beginPath();
        c.ellipse(0, capY + h * 0.48 + depth * 0.4, capW * 0.52, depth * 0.55 + 2, 0, 0, Math.PI * 2);
        c.fill();

        // Top lid ellipse
        c.save();
        c.beginPath();
        c.ellipse(0, capY - h / 2, capW / 2, depth * 0.75, 0, 0, Math.PI * 2);
        const tg = c.createLinearGradient(-capW / 2, capY, capW / 2, capY);
        tg.addColorStop(0, mixHex(cA, '#ffffff', 0.35));
        tg.addColorStop(0.5, mixHex(fused, '#ffffff', 0.45));
        tg.addColorStop(1, mixHex(cB, '#ffffff', 0.35));
        c.fillStyle = tg;
        c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1;
        c.stroke();
        c.restore();

        // Split dual-chamber cylindrical body
        const bg = c.createLinearGradient(-capW / 2, capY, capW / 2, capY);
        bg.addColorStop(0, cA);
        bg.addColorStop(0.49, cA);
        bg.addColorStop(0.50, cB);
        bg.addColorStop(1, cB);
        rr(c, -capW / 2, capY - h / 2, capW, h, Math.max(3, capW * 0.1));
        c.fillStyle = bg;
        c.fill();

        // Luminous center seam & titanium union clamp ring
        metal(c, -3.5 * scale, capY - h / 2 - 1, 7 * scale, h + 2, false, 2 * scale);

        c.strokeStyle = '#fff0c2';
        c.lineWidth = 1.6;
        rr(c, -capW / 2, capY - h / 2, capW, h, Math.max(3, capW * 0.1));
        c.stroke();
      }

      // Central clap emblem medallion
      const rad = Math.min(capW, h) * 0.34;
      c.fillStyle = 'rgba(18, 16, 24, 0.88)';
      c.beginPath();
      c.arc(0, capY, rad, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#ffe39f';
      c.lineWidth = 1.4;
      c.stroke();
      drawClapHandsIcon(c, 0, capY, rad * 0.92, '#ffe9ad');

      if (!opts.hideBadge && !opts.small) {
        calloutBadge(c, 0, capY - h / 2 - depth - 14 * scale, edition==='pinata'?'COMBINADO · 3':edition==='drums'?'BOMBO PROFUNDO':'1 APLAUSO', '#ffd97d', 'pair', scale, [cA, cB]);
      }
    } else {
      drawSingleUnitBarrel(c, 0, 0, w, h, depth, colors[lanes[0]], {
        compact: opts.small,
        edition,
        lane: lanes[0],
        squish: opts.squish || 0,
        pop: opts.pop
      });
    }

    // Laser scan reflection line across the barrel's cylindrical surface when inside optical scanner beam!
    if (opts.scanOffset != null && Math.abs(opts.scanOffset) <= w * 0.54) {
      const lx = opts.scanOffset;
      const targetYs = [0];
      c.save();
      c.strokeStyle = opts.detectorColor || '#72e7f4';
      c.shadowColor = opts.detectorColor || '#72e7f4';
      c.shadowBlur = 12;
      c.lineWidth = 2.4;
      for (const py of targetYs) {
        c.beginPath();
        c.moveTo(lx, py - h / 2);
        c.lineTo(lx, py + h / 2);
        c.stroke();
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(lx, py - h / 2, 2.5, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
    c.restore();
  }

  // Crushed / buckled industrial steel barrel renderer for End-of-Line Accumulation & Jam Zone ("se va a apachurrando todo")
  function drawCrushedBarrel(c, x, y, w, h, jam, colors, crush, tilt = 0, edition = 'classic') {
    const cw = Math.max(12, w * (1 - crush * 0.58));
    const ch = h * (1 + crush * 0.22);
    const lanes = jam.lanes?.length ? jam.lanes : [0];
    const baseCol = lanes.length > 1 ? mixHex(colors[lanes[0]], colors[lanes[1]], 0.5) : colors[lanes[0]];
    const bruised = mixHex(baseCol, '#1e141a', 0.22 + crush * 0.35);

    c.save();
    c.translate(x, y);
    c.rotate(tilt);

    if (edition !== 'classic') {
      c.scale(1 - crush * 0.38, 1 + crush * 0.14);
      drawThemedUnit(c, 0, 0, w, h, 3, bruised, {
        edition,
        lane: lanes[0],
        splitColor: lanes.length > 1 ? colors[lanes[1]] : null,
        compact: true,
        squish: Math.min(0.6, crush * 0.8),
        noShadow: false
      });
    } else {
      // Shadow on grinding belt
      c.fillStyle = 'rgba(0,0,0,0.52)';
      c.beginPath();
      c.ellipse(2, ch * 0.45, cw * 0.54, Math.max(3, ch * 0.2), 0, 0, Math.PI * 2);
      c.fill();

      // Deformed / accordion-crimped cylindrical barrel body
      const bulge = crush * ch * 0.15;
      const dent = crush * cw * 0.14;
      c.beginPath();
      c.moveTo(-cw / 2, -ch / 2);
      c.lineTo(0, -ch / 2 - bulge * 0.6);
      c.lineTo(cw / 2, -ch / 2 + bulge * 0.2);
      c.lineTo(cw / 2 - dent, -ch * 0.12);
      c.lineTo(cw / 2 + bulge * 0.3, ch * 0.18);
      c.lineTo(cw / 2, ch / 2);
      c.lineTo(0, ch / 2 + bulge * 0.25);
      c.lineTo(-cw / 2, ch / 2);
      c.lineTo(-cw / 2 + dent, ch * 0.12);
      c.lineTo(-cw / 2 - bulge * 0.25, -ch * 0.2);
      c.closePath();

      const g = c.createLinearGradient(-cw / 2, -ch / 2, cw / 2, ch / 2);
      g.addColorStop(0, mixHex(bruised, '#ffffff', 0.18));
      g.addColorStop(0.5, bruised);
      g.addColorStop(1, mixHex(bruised, '#080e16', 0.55));
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = mixHex(baseCol, '#ff6478', 0.35 + crush * 0.4);
      c.lineWidth = 1.3;
      c.stroke();

      // Crimped swaged chimes on buckled metal
      const folds = crush > 0.4 ? 3 : 2;
      for (let f = 1; f <= folds; f++) {
        const fy = -ch / 2 + (ch * f) / (folds + 1);
        c.strokeStyle = 'rgba(180, 215, 240, 0.45)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(-cw * 0.45, fy);
        c.lineTo(0, fy + (f % 2 ? 3 : -3) * crush * 4);
        c.lineTo(cw * 0.45, fy);
        c.stroke();
      }

      // Popped bung plug leaking pressure mist/sparks
      if (crush > 0.18) {
        c.fillStyle = '#ffb347';
        c.beginPath();
        c.arc(-cw * 0.2, -ch / 2 - 2, 2.5, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Red reject X stamp
    const xr = Math.min(cw, ch) * 0.22;
    c.strokeStyle = '#ff6b7d';
    c.lineWidth = Math.max(1.4, xr * 0.32);
    c.beginPath();
    c.moveTo(-xr, -xr);
    c.lineTo(xr, xr);
    c.moveTo(xr, -xr);
    c.lineTo(-xr, xr);
    c.stroke();

    c.restore();
  }
  const drawCrushedCrate = drawCrushedBarrel;

  // Procedural anatomical operator hand (zero Unicode emojis, crisp vector canvas).
  // Models palm, opposable thumb, articulated fingers, wrist cuff with LED, and embedded coin vibration motor.
  function drawProceduralHand(c,x,y,scale,dir,accentCol,opts={}){
    const edition=opts.edition||'classic';
    const s=24*scale,pad=14,w=s*1.8+pad*2,h=s*2.1+pad*2,ox=s*.75+pad,oy=s*1.2+pad;
    const image=raster(c,['hand',edition,scale,accentCol,!!opts.vibrating].join('|'),w,h,t=>paintProceduralHand(t,ox,oy,scale,1,accentCol,{vibrating:opts.vibrating,edition}));
    if(!image){paintProceduralHand(c,x,y,scale,dir,accentCol,opts);return;}
    c.save();c.translate(x,y);c.rotate(opts.rot||0);c.scale(dir,opts.flatten||1);c.drawImage(image,-ox,-oy,w,h);c.restore();
  }
  function paintProceduralHand(c, x, y, scale, dir, accentCol, opts = {}) {
    const edition = opts.edition || 'classic';
    const s = 24 * scale;
    const rot = opts.rot || 0;
    const flatten = opts.flatten || 1;
    const vibrating = opts.vibrating || false;

    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(dir, flatten); // dir: -1 for left hand, 1 for right hand

    // Drop shadow under hand
    c.fillStyle = 'rgba(3, 8, 14, 0.42)';
    rr(c, -s * 0.45 + 2, -s * 0.5 + 4, s * 0.9, s * 1.05, 5 * scale);
    c.fill();

    if (edition === 'spiderman') {
      // Blue/Red Spider-Man wrist & web-shooter nozzle
      c.fillStyle = '#183f8a';
      rr(c, -s * 0.36, s * 0.22, s * 0.72, s * 0.34, 4 * scale);
      c.fill();
      c.fillStyle = accentCol;
      rr(c, -s * 0.28, s * 0.26, s * 0.56, s * 0.08, 2 * scale);
      c.fill();
      // Red suit palm
      const pg = c.createLinearGradient(0, -s * 0.4, 0, s * 0.25);
      pg.addColorStop(0, '#e62e3d');
      pg.addColorStop(1, '#9e1422');
      rr(c, -s * 0.40, -s * 0.36, s * 0.80, s * 0.62, 7 * scale);
      c.fillStyle = pg;
      c.fill();
      c.strokeStyle = '#1d1016';
      c.lineWidth = 1.1;
      c.stroke();
      // Webbing lines on palm
      c.strokeStyle = 'rgba(20, 12, 18, 0.55)';
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(-s * 0.32, -s * 0.28); c.lineTo(s * 0.32, s * 0.18);
      c.moveTo(s * 0.32, -s * 0.28); c.lineTo(-s * 0.32, s * 0.18);
      c.moveTo(0, -s * 0.34); c.lineTo(0, s * 0.22);
      c.stroke();
      // Web-shooter emitter + silk strand when active
      c.fillStyle = '#d9e6f2';
      c.beginPath();
      c.arc(0, -s * 0.06, 3.6 * scale, 0, Math.PI * 2);
      c.fill();
      if (vibrating) {
        c.strokeStyle = '#f8fcff';
        c.lineWidth = 2.1 * scale;
        c.beginPath();
        c.moveTo(0, -s * 0.12);
        c.lineTo(0, -s * 1.12);
        c.stroke();
      }
      // Thwip gesture: Pinky & Index extended, Ring & Middle curled!
      const fw = s * 0.16;
      const fingers = [
        { x: -s * 0.30, len: s * 0.36, curled: false }, // Pinky extended
        { x: -s * 0.10, len: s * 0.15, curled: true },  // Ring curled
        { x: s * 0.10,  len: s * 0.15, curled: true },  // Middle curled
        { x: s * 0.29,  len: s * 0.42, curled: false }  // Index extended
      ];
      for (const f of fingers) {
        const fy = -s * 0.36 - f.len;
        rr(c, f.x - fw / 2, fy, fw, f.len + 3 * scale, 3 * scale);
        c.fillStyle = f.curled ? '#8c1220' : '#d92638';
        c.fill();
        c.strokeStyle = '#241016';
        c.lineWidth = 1;
        c.stroke();
      }
      // Extended thumb
      c.save();
      c.translate(s * 0.38, -s * 0.08);
      c.rotate(0.65);
      rr(c, -s * 0.09, -s * 0.32, s * 0.18, s * 0.34, 3 * scale);
      c.fillStyle = '#d92638';
      c.fill();
      c.strokeStyle = '#241016';
      c.lineWidth = 1;
      c.stroke();
      c.restore();
      c.restore();
      return;
    }

    if (edition === 'santa') {
      // Fluffy white fur cuff + dangling gold jingle bells (cascabeles)
      c.fillStyle = '#f4f8ff';
      rr(c, -s * 0.46, s * 0.16, s * 0.92, s * 0.26, 6 * scale);
      c.fill();
      c.strokeStyle = '#c9d9ee';
      c.lineWidth = 1;
      c.stroke();
      for (const bx of [-s * 0.22, s * 0.22]) {
        c.fillStyle = '#f5c74c';
        c.beginPath();
        c.arc(bx, s * 0.42, 4.2 * scale, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#996a12';
        c.lineWidth = 0.9;
        c.stroke();
        c.fillStyle = '#634106';
        c.beginPath();
        c.arc(bx, s * 0.44, 1.1 * scale, 0, Math.PI * 2);
        c.fill();
      }
      // Plush red mitten
      const mg = c.createLinearGradient(0, -s * 0.65, 0, s * 0.2);
      mg.addColorStop(0, '#ef3c4c');
      mg.addColorStop(1, '#a81422');
      rr(c, -s * 0.42, -s * 0.68, s * 0.84, s * 0.86, 12 * scale);
      c.fillStyle = mg;
      c.fill();
      c.strokeStyle = vibrating ? accentCol : '#ffd88a';
      c.lineWidth = vibrating ? 1.8 : 1;
      c.stroke();
      // Mitten thumb
      c.save();
      c.translate(s * 0.38, -s * 0.12);
      c.rotate(0.5);
      rr(c, -s * 0.12, -s * 0.30, s * 0.24, s * 0.34, 6 * scale);
      c.fillStyle = '#d62839';
      c.fill();
      c.restore();
      c.restore();
      return;
    }

    if (edition === 'martial') {
      // Wrist wrap
      c.fillStyle = '#eaeef4';
      rr(c, -s * 0.34, s * 0.20, s * 0.68, s * 0.34, 4 * scale);
      c.fill();
      c.fillStyle = accentCol;
      rr(c, -s * 0.34, s * 0.24, s * 0.68, s * 0.10, 2 * scale);
      c.fill();
      // Padded boxing / MMA glove dome
      const bg = c.createRadialGradient(-s * 0.1, -s * 0.22, 2, 0, -s * 0.15, s * 0.62);
      bg.addColorStop(0, mixHex(accentCol, '#ffffff', 0.28));
      bg.addColorStop(0.65, mixHex(accentCol, '#1d222b', 0.35));
      bg.addColorStop(1, '#151922');
      rr(c, -s * 0.48, -s * 0.64, s * 0.96, s * 0.86, 14 * scale);
      c.fillStyle = bg;
      c.fill();
      c.strokeStyle = vibrating ? '#ffffff' : 'rgba(255,255,255,0.45)';
      c.lineWidth = vibrating ? 1.8 : 1.1;
      c.stroke();
      // Tucked thumb
      rr(c, s * 0.24, -s * 0.34, s * 0.24, s * 0.44, 6 * scale);
      c.fillStyle = mixHex(accentCol, '#181c24', 0.45);
      c.fill();
      c.restore();
      return;
    }

    if (edition === 'pinata') {
      // Striped wooden piñata stick angled from fist
      c.save();
      c.translate(-s * 0.06, -s * 0.12);
      c.rotate(-0.42);
      rr(c, -s * 0.10, -s * 1.05, s * 0.20, s * 1.15, 3 * scale);
      c.fillStyle = '#d99b52';
      c.fill();
      c.fillStyle = accentCol;
      for (let sy = -s * 0.92; sy < -s * 0.22; sy += s * 0.26) {
        c.fillRect(-s * 0.10, sy, s * 0.20, s * 0.10);
      }
      c.strokeStyle = '#5c3814';
      c.lineWidth = 1;
      rr(c, -s * 0.10, -s * 1.05, s * 0.20, s * 1.15, 3 * scale);
      c.stroke();
      c.restore();
    }

    // Wrist glove cuff with colored LED status band
    const isMario = edition === 'mario';
    const isPlush = edition === 'plush';
    c.fillStyle = isMario ? '#e2e9f2' : (isPlush ? '#433552' : '#1c2834');
    rr(c, -s * 0.38, s * 0.22, s * 0.76, s * 0.36, 4 * scale);
    c.fill();
    c.strokeStyle = isMario ? '#9eb2c9' : (isPlush ? '#8c72a6' : '#476378');
    c.lineWidth = 1.2;
    c.stroke();

    // Accent LED strip on wrist (shows live PLC glove input / hit)
    c.fillStyle = accentCol;
    rr(c, -s * 0.32, s * 0.26, s * 0.64, s * 0.09, 2 * scale);
    c.fill();
    if (vibrating) {
      c.save();
      c.shadowColor = accentCol;
      c.shadowBlur = 10;
      c.fill();
      c.restore();
    }

    // Main glove palm body
    const pg = c.createLinearGradient(0, -s * 0.4, 0, s * 0.25);
    if (isMario) {
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.6, '#eef3fa');
      pg.addColorStop(1, '#cfd9e8');
    } else if (isPlush) {
      pg.addColorStop(0, '#ffe3f1');
      pg.addColorStop(0.6, '#f2c6df');
      pg.addColorStop(1, '#cf9ab8');
    } else {
      pg.addColorStop(0, '#3a4e60');
      pg.addColorStop(0.5, '#283949');
      pg.addColorStop(1, '#192633');
    }
    rr(c, -s * 0.42, -s * 0.38, s * 0.84, s * 0.64, 7 * scale);
    c.fillStyle = pg;
    c.fill();
    c.strokeStyle = isMario ? '#a6b7ce' : (isPlush ? '#a37191' : '#5a7891');
    c.lineWidth = 1.2;
    c.stroke();

    // Reinforced rubber grip friction patch on palm (or stitched lines for Mario / cozy pad for Plush)
    c.fillStyle = isMario ? '#dde5f2' : (isPlush ? '#f9d7ea' : '#15212c');
    rr(c, -s * 0.26, -s * 0.28, s * 0.52, s * 0.44, 4 * scale);
    c.fill();

    // Embedded Mini Haptic Vibromotor Coin Disc on the palm pad
    const coinR = 4 * scale;
    const cg = c.createRadialGradient(-s * 0.05, -s * 0.08, 1, -s * 0.05, -s * 0.08, coinR);
    cg.addColorStop(0, '#eaf2f8');
    cg.addColorStop(0.7, '#88a0b3');
    cg.addColorStop(1, '#3a4e60');
    c.beginPath();
    c.arc(-s * 0.05, -s * 0.08, coinR, 0, Math.PI * 2);
    c.fillStyle = cg;
    c.fill();
    c.strokeStyle = vibrating ? accentCol : '#607b8f';
    c.lineWidth = 1;
    c.stroke();

    // Haptic vibration ripples radiating from coin motor when buzzing
    if (vibrating) {
      c.save();
      c.strokeStyle = accentCol;
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(-s * 0.05, -s * 0.08, coinR + 3 * scale, -0.8, 0.8);
      c.stroke();
      c.beginPath();
      c.arc(-s * 0.05, -s * 0.08, coinR + 6 * scale, -0.6, 0.6);
      c.stroke();
      c.restore();
    }

    // 4 Articulated fingers: Pinky, Ring, Middle, Index
    const fingerW = s * 0.17;
    const fingerOffsets = [
      { x: -s * 0.30, len: s * 0.32 }, // Pinky
      { x: -s * 0.11, len: s * 0.40 }, // Ring
      { x: s * 0.09,  len: s * 0.44 }, // Middle
      { x: s * 0.28,  len: s * 0.38 }  // Index
    ];

    for (const f of fingerOffsets) {
      const fy = -s * 0.38 - f.len;
      const fg = c.createLinearGradient(f.x, fy, f.x, fy + f.len);
      if (isMario) {
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(1, '#d8e2f0');
      } else if (isPlush) {
        fg.addColorStop(0, '#ffe8f5');
        fg.addColorStop(1, '#d9a4c3');
      } else {
        fg.addColorStop(0, '#465d70');
        fg.addColorStop(1, '#253544');
      }
      rr(c, f.x - fingerW / 2, fy, fingerW, f.len + 3 * scale, 3 * scale);
      c.fillStyle = fg;
      c.fill();
      c.strokeStyle = isMario ? '#a6b7ce' : (isPlush ? '#a37191' : '#5c798f');
      c.lineWidth = 1;
      c.stroke();

      // Knuckle joint line
      c.strokeStyle = isMario ? '#c5d1e2' : (isPlush ? '#c794b3' : '#1b2936');
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(f.x - fingerW / 2 + 1, fy + f.len * 0.45);
      c.lineTo(f.x + fingerW / 2 - 1, fy + f.len * 0.45);
      c.stroke();

      // Fingertip rubber touch pad
      c.fillStyle = isMario ? '#edf2f9' : (isPlush ? '#f7cde3' : '#17232e');
      rr(c, f.x - fingerW / 2 + 1, fy + 1, fingerW - 2, f.len * 0.3, 2 * scale);
      c.fill();
    }

    // Opposable Thumb
    const thumbX = s * 0.38, thumbY = -s * 0.08, thumbW = s * 0.20, thumbL = s * 0.34;
    c.save();
    c.translate(thumbX, thumbY);
    c.rotate(0.55);
    rr(c, -thumbW / 2, -thumbL, thumbW, thumbL + 2 * scale, 3.5 * scale);
    c.fillStyle = isMario ? '#f7faff' : (isPlush ? '#f5cbe1' : '#394d5e');
    c.fill();
    c.strokeStyle = isMario ? '#a6b7ce' : (isPlush ? '#a37191' : '#5a7891');
    c.lineWidth = 1;
    c.stroke();
    // Thumb tip pad
    c.fillStyle = isMario ? '#e2eaf5' : (isPlush ? '#ffdff0' : '#17232e');
    rr(c, -thumbW / 2 + 1, -thumbL + 1, thumbW - 2, thumbL * 0.38, 2 * scale);
    c.fill();
    c.restore();

    c.restore();
  }

  // Operator Hands Station: renders live animated hands executing table slams (1 o 2 a la vez) and air claps!
  // Supports both 1 Player (2 hands: Izq / Der) and 2 Players (4 hands: P1 Izq/Der and P2 Izq/Der)!
  function drawAnimatedOperatorHands(c, deskX, deskY, u, state, opts = {}) {
    const { time = 0, motion = true, gloveIndicators = [], hapticIndicators = [], recentHit = null, upcomingNote = null, cfg = {} } = state;
    const edition = cfg.edition || 'classic';
    const colors = cfg.colors || ['#f5d342', '#ff5a6e', '#49dda5', '#eef4f8'];
    const is2P = (cfg.players === 2) || (state.players === 2);
    const deskW = Math.max(90 * u, Math.min(is2P ? 380 * u : 230 * u, (opts.span || 600) * (is2P ? 0.54 : 0.32)));
    const deskH = Math.max(22 * u, 32 * u);
    const tableBarY = deskY + deskH * 0.38;

    c.save();
    // Shadow under console
    c.fillStyle = 'rgba(2, 6, 12, 0.52)';
    rr(c, deskX - deskW / 2 + 3, tableBarY - 4 * u, deskW, deskH * 0.72, 6 * u);
    c.fill();

    // Polished titanium / carbon fiber table console body
    metal(c, deskX - deskW / 2, tableBarY - 6 * u, deskW, deskH * 0.65, true, 5 * u);

    // Hazard bevel edge along operator front edge
    hazardStrip(c, deskX - deskW / 2 + 4 * u, tableBarY + deskH * 0.42 - 4 * u, deskW - 8 * u, 3.5 * u, 1.5);

    // Console label / badge
    const editionBadges = {
      spiderman: 'LANZATELARAÑAS · GESTO THWIP · VIBRACIÓN',
      mario: 'REINO CHAMPIÑÓN · PULSO TÁCTIL',
      pinata: 'ESTACIÓN PIÑATA · GOLPE CON PALO',
      santa: 'TALLER NAVIDEÑO · GUANTES CON CASCABELES',
      martial: 'DOJO DE COMBATE · ALMOHADILLAS EN PARED',
      plush: 'SQUISHY BEAT · PELUCHES ANTIESTRÉS'
    };
    c.fillStyle = '#6f8d9e';
    c.font = `700 ${Math.max(7, Math.round(7.5 * u))}px monospace`;
    c.textAlign = 'center';
    c.fillText(editionBadges[edition] || wt(edition, 'badge') || (is2P ? 'PUESTO DE CONTROL DUAL · 2 OPERADORES · 4 GUANTES HÁPTICOS' : 'ESTACIÓN DE CONTACTO · MANOS DEL OPERADOR · RETROALIMENTACIÓN HÁPTICA'), deskX, tableBarY - 9 * u);

    const handScale = Math.max(0.55, Math.min(1.3, u * (is2P ? 0.78 : 0.95)));
    const breath = motion ? Math.sin(time * 0.0035) * 1.5 * u : 0;

    if (!is2P) {
      // ── 1 PLAYER CONSOLE (2 HANDS: LEFT & RIGHT) ─────────────────────────────
      const padW = Math.min(38 * u, deskW * 0.36), padH = Math.max(8 * u, deskH * 0.28);
      const padSpacing = Math.max(26 * u, deskW * 0.42);
      const leftPadX = deskX - padSpacing / 2;
      const rightPadX = deskX + padSpacing / 2;

      const leftActive = Boolean(gloveIndicators[0]);
      const rightActive = Boolean(gloveIndicators[1]);

      // Draw Left Pad (Yellow)
      c.fillStyle = leftActive ? '#443510' : '#14202c';
      rr(c, leftPadX - padW / 2, tableBarY - padH / 2, padW, padH, 3 * u);
      c.fill();
      c.strokeStyle = leftActive ? colors[0] : '#354d60';
      c.lineWidth = leftActive ? 2 : 1.2;
      if (leftActive) { c.shadowColor = colors[0]; c.shadowBlur = 10; }
      c.stroke();
      c.shadowBlur = 0;

      // Draw Right Pad (Red)
      c.fillStyle = rightActive ? '#441820' : '#14202c';
      rr(c, rightPadX - padW / 2, tableBarY - padH / 2, padW, padH, 3 * u);
      c.fill();
      c.strokeStyle = rightActive ? colors[1] : '#354d60';
      c.lineWidth = rightActive ? 2 : 1.2;
      if (rightActive) { c.shadowColor = colors[1]; c.shadowBlur = 10; }
      c.stroke();
      c.shadowBlur = 0;

      let isClap = false, clapProgress = 0, leftSlam = leftActive ? 1 : 0, rightSlam = rightActive ? 1 : 0;
      let leftAnticipate = 0, rightAnticipate = 0;

      if (recentHit && recentHit.age >= 0 && recentHit.age < 0.45) {
        const hitK = recentHit.age / 0.45;
        if (recentHit.gesture === 'pair') {
          isClap = true;
          clapProgress = hitK < 0.3 ? Math.sin((hitK / 0.3) * (Math.PI / 2)) : Math.pow(1 - (hitK - 0.3) / 0.7, 2);
        } else {
          const slamK = hitK < 0.25 ? 1 : Math.pow(1 - (hitK - 0.25) / 0.75, 2);
          if (recentHit.lanes?.includes(0) || recentHit.lanes?.length >= 2) leftSlam = Math.max(leftSlam, slamK);
          if (recentHit.lanes?.includes(1) || recentHit.lanes?.length >= 2) rightSlam = Math.max(rightSlam, slamK);
        }
      }

      if (upcomingNote && upcomingNote.timeToHit > 0 && upcomingNote.timeToHit < 220) {
        const prep = 1 - (upcomingNote.timeToHit / 220);
        if (upcomingNote.gesture === 'pair') {
          isClap = true;
          clapProgress = Math.max(clapProgress, prep * 0.75);
        } else {
          if (upcomingNote.lanes?.includes(0) || upcomingNote.lanes?.length >= 2) leftAnticipate = prep;
          if (upcomingNote.lanes?.includes(1) || upcomingNote.lanes?.length >= 2) rightAnticipate = prep;
        }
      }

      if (leftActive && rightActive && !isClap) {
        leftSlam = Math.max(leftSlam, 1);
        rightSlam = Math.max(rightSlam, 1);
      }

      // Shockwaves on table pads
      if (leftSlam > 0.3 && motion) {
        c.save();
        c.strokeStyle = colors[0];
        c.lineWidth = 2 * leftSlam;
        c.globalAlpha = leftSlam * 0.7;
        c.beginPath();
        c.ellipse(leftPadX, tableBarY, (padW * 0.6 + (1 - leftSlam) * 18 * u), padH * 0.5 + (1 - leftSlam) * 6 * u, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      if (rightSlam > 0.3 && motion) {
        c.save();
        c.strokeStyle = colors[1];
        c.lineWidth = 2 * rightSlam;
        c.globalAlpha = rightSlam * 0.7;
        c.beginPath();
        c.ellipse(rightPadX, tableBarY, (padW * 0.6 + (1 - rightSlam) * 18 * u), padH * 0.5 + (1 - rightSlam) * 6 * u, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Dual palm sync flash
      if (!isClap && leftSlam > 0.5 && rightSlam > 0.5) {
        c.save();
        c.strokeStyle = '#7ce8ff';
        c.lineWidth = 2;
        c.shadowColor = '#7ce8ff';
        c.shadowBlur = 12;
        c.beginPath();
        c.moveTo(leftPadX, tableBarY);
        c.lineTo(rightPadX, tableBarY);
        c.stroke();
        c.restore();
      }

      // Acoustic clap burst rays
      if (isClap && clapProgress > 0.65) {
        const burstAlpha = (clapProgress - 0.65) / 0.35;
        const clapCenterX = deskX;
        const clapCenterY = tableBarY - 14 * u;
        c.save();
        c.strokeStyle = '#ffd97d';
        c.shadowColor = '#ffd97d';
        c.shadowBlur = 14;
        c.lineWidth = 2.2 * burstAlpha;
        c.globalAlpha = burstAlpha;
        for (let a = -Math.PI * 0.75; a <= Math.PI * 0.75; a += Math.PI * 0.25) {
          c.beginPath();
          c.moveTo(clapCenterX + Math.cos(a) * 8 * u, clapCenterY + Math.sin(a) * 8 * u);
          c.lineTo(clapCenterX + Math.cos(a) * 22 * u, clapCenterY + Math.sin(a) * 22 * u);
          c.stroke();
        }
        c.restore();
      }

      // Position Left Hand
      let lx = leftPadX, ly = tableBarY - 10 * u + breath, lRot = 0, lFlatten = 1;
      if (isClap) {
        lx = leftPadX + (deskX - 5 * u - leftPadX) * clapProgress;
        ly = tableBarY - 10 * u - 12 * u * clapProgress;
        lRot = 0.72 * clapProgress;
      } else {
        if (leftAnticipate > 0) ly -= 14 * u * leftAnticipate;
        if (leftSlam > 0) { ly = tableBarY - 2 * u + leftSlam * 3 * u; lFlatten = 1 - leftSlam * 0.16; }
      }

      // Position Right Hand
      let rx = rightPadX, ry = tableBarY - 10 * u + breath, rRot = 0, rFlatten = 1;
      if (isClap) {
        rx = rightPadX + (deskX + 5 * u - rightPadX) * clapProgress;
        ry = tableBarY - 10 * u - 12 * u * clapProgress;
        rRot = -0.72 * clapProgress;
      } else {
        if (rightAnticipate > 0) ry -= 14 * u * rightAnticipate;
        if (rightSlam > 0) { ry = tableBarY - 2 * u + rightSlam * 3 * u; rFlatten = 1 - rightSlam * 0.16; }
      }

      drawProceduralHand(c, lx, ly, handScale, -1, colors[0], {
        rot: lRot, flatten: lFlatten, isClap, vibrating: !!hapticIndicators[0], label: 'IZQ', edition
      });
      drawProceduralHand(c, rx, ry, handScale, 1, colors[1], {
        rot: rRot, flatten: rFlatten, isClap, vibrating: !!hapticIndicators[1], label: 'DER', edition
      });
    } else {
      // ── 2 PLAYERS CONSOLE (4 HANDS: P1 IZQ/DER + P2 IZQ/DER) ─────────────────
      const padW = Math.min(28 * u, deskW * 0.18), padH = Math.max(7 * u, deskH * 0.26);
      const p1CenterX = deskX - deskW * 0.25;
      const p2CenterX = deskX + deskW * 0.25;
      const subSpacing = padW * 1.25;

      const padXs = [
        p1CenterX - subSpacing / 2, // 0: P1 Izq (Yellow)
        p1CenterX + subSpacing / 2, // 1: P1 Der (Red)
        p2CenterX - subSpacing / 2, // 2: P2 Izq (Green)
        p2CenterX + subSpacing / 2  // 3: P2 Der (White)
      ];

      for (let i = 0; i < 4; i++) {
        const active = Boolean(gloveIndicators[i]);
        c.fillStyle = active ? mixHex(colors[i], '#000000', 0.55) : '#14202c';
        rr(c, padXs[i] - padW / 2, tableBarY - padH / 2, padW, padH, 2.5 * u);
        c.fill();
        c.strokeStyle = active ? colors[i] : '#354d60';
        c.lineWidth = active ? 2 : 1;
        if (active) { c.shadowColor = colors[i]; c.shadowBlur = 8; }
        c.stroke();
        c.shadowBlur = 0;

        const isLeft = (i % 2 === 0);
        let slam = active ? 1 : 0;
        if (recentHit && recentHit.lanes?.includes(i) && recentHit.age < 0.45) {
          slam = Math.max(slam, 1 - recentHit.age / 0.45);
        }
        let hx=padXs[i],hy=tableBarY-8*u+breath,hFlatten=1-slam*.15,rot=0;
        const pair=recentHit?.gesture==='pair'&&recentHit.lanes?.includes(i)&&recentHit.age<.45;
        if(pair){
          const k=Math.max(0,recentHit.age/.45),q=k<.3?Math.sin(k/.3*Math.PI/2):Math.pow(1-(k-.3)/.7,2);
          const [a,b]=recentHit.lanes,mid=(padXs[a]+padXs[b])/2,dir=i===a?1:-1;
          hx+=(mid-dir*4*u-hx)*q;hy-=16*u*q;rot=dir*.72*q;hFlatten=1;
        }else if(slam>0)hy=tableBarY-2*u+slam*2.5*u;
        drawProceduralHand(c,hx,hy,handScale,isLeft?-1:1,colors[i],{
          rot,flatten:hFlatten,isClap:pair,vibrating:!!hapticIndicators[i],label:`P${i<2?1:2} · ${isLeft?'IZQ':'DER'}`,edition
        });
      }
    }

    c.restore();
  }

  function buildStaticBackdrop(w, h, layout, cfg, n, fallbackCtx) {
    const canvas = !canvasCache.has(fallbackCtx)&&typeof root.OffscreenCanvas==='function'?new root.OffscreenCanvas(Math.ceil(w),Math.ceil(h)):(typeof document !== 'undefined' && typeof document.createElement === 'function')
      ? document.createElement('canvas')
      : { width: Math.ceil(w), height: Math.ceil(h), getContext: () => fallbackCtx };
    const ratio=pixelScale(fallbackCtx);
    canvas.width = Math.ceil(w*ratio);
    canvas.height = Math.ceil(h*ratio);
    const b = canvas.getContext('2d', { alpha: false });
    if(canvasCache.has(fallbackCtx))canvasCache.add(b);
    b.setTransform?.(canvas.width/w,0,0,canvas.height/h,0,0);
    const { left, right, center, beltH, depthH, binY, hit, u, small, tiny, bulkheadX, jamStart, trackH, railDividerH, trackYs } = layout;

    // 1. Deep hall gradient (customized per edition)
    const edition = cfg.edition || 'classic';
    const bg = b.createLinearGradient(0, 0, 0, h);
    if (edition === 'spiderman') {
      bg.addColorStop(0, '#0a0f24');
      bg.addColorStop(0.52, '#171d3a');
      bg.addColorStop(1, '#090b18');
    } else if (edition === 'mario') {
      bg.addColorStop(0, '#10244a');
      bg.addColorStop(0.55, '#193b6b');
      bg.addColorStop(1, '#0c1a33');
    } else if (edition === 'pinata') {
      bg.addColorStop(0, '#1c0f28');
      bg.addColorStop(0.52, '#2d183e');
      bg.addColorStop(1, '#12091b');
    } else if (edition === 'santa') {
      bg.addColorStop(0, '#081a28');
      bg.addColorStop(0.52, '#122f42');
      bg.addColorStop(1, '#07141f');
    } else if (edition === 'martial') {
      bg.addColorStop(0, '#1c120d');
      bg.addColorStop(0.52, '#2d1d14');
      bg.addColorStop(1, '#120b08');
    } else if (edition === 'plush') {
      bg.addColorStop(0, '#1d152b');
      bg.addColorStop(0.52, '#2c2042');
      bg.addColorStop(1, '#140f21');
    } else if (wt(edition, 'bg')) {
      const g3 = wt(edition, 'bg'); bg.addColorStop(0, g3[0]); bg.addColorStop(0.52, g3[1]); bg.addColorStop(1, g3[2]);
    } else if (cfg.theme === 'ember') {
      bg.addColorStop(0, '#0f0c12');
      bg.addColorStop(0.5, '#1f1922');
      bg.addColorStop(1, '#0a090e');
    } else if (cfg.theme === 'ocean') {
      bg.addColorStop(0, '#07131c');
      bg.addColorStop(0.52, '#102836');
      bg.addColorStop(1, '#061018');
    } else {
      bg.addColorStop(0, '#09111a');
      bg.addColorStop(0.52, '#142332');
      bg.addColorStop(1, '#070e16');
    }
    b.fillStyle = bg;
    b.fillRect(0, 0, w, h);

    // Edition-specific full world scenery backdrop (skyline/world/floor/lighting)
    const floorTop = center + beltH / 2 + 26 * u;
    if (edition === 'spiderman') {
      // NYC Skyline silhouettes + glowing windows + corner spider webs + red/blue skyline mist
      const bldgCols = ['#121933', '#162040', '#10152c', '#1a2346'];
      for (let idx = 0, bx = 0; bx < w; idx++, bx += 38 * u) {
        const bw = (28 + (idx % 3) * 8) * u;
        const bh = (55 + ((idx * 37) % 95)) * u;
        const by = Math.max(24 * u, center - beltH * 0.45 - bh);
        b.fillStyle = bldgCols[idx % bldgCols.length];
        b.fillRect(bx, by, bw, h - by);
        b.fillStyle = idx % 2 === 0 ? 'rgba(255, 224, 120, 0.25)' : 'rgba(114, 231, 244, 0.20)';
        for (let wy = by + 8 * u; wy < floorTop - 10 * u; wy += 12 * u) {
          for (let wx = bx + 5 * u; wx < bx + bw - 6 * u; wx += 8 * u) {
            if (((wx + wy) | 0) % 3 !== 0) b.fillRect(wx, wy, 3.2 * u, 4.5 * u);
          }
        }
      }
      // Giant corner spider webs
      b.strokeStyle = 'rgba(240, 248, 255, 0.16)';
      b.lineWidth = 1.2;
      for (const [cx, sx] of [[0, 1], [w, -1]]) {
        for (let r = 24 * u; r <= 120 * u; r += 24 * u) {
          b.beginPath();
          b.arc(cx, 0, r, sx > 0 ? 0 : Math.PI * 0.5, sx > 0 ? Math.PI * 0.5 : Math.PI);
          b.stroke();
        }
        for (let a = 0.15; a < Math.PI * 0.48; a += 0.28) {
          const ang = sx > 0 ? a : Math.PI - a;
          b.beginPath(); b.moveTo(cx, 0); b.lineTo(cx + Math.cos(ang) * 140 * u, Math.sin(ang) * 140 * u); b.stroke();
        }
      }
    } else if (edition === 'mario') {
      // Mushroom Kingdom bright clouds, green hills, floating brick blocks & brick ground
      b.fillStyle = 'rgba(255, 255, 255, 0.22)';
      for (let i = 0; i < 4; i++) {
        const cx = (left + 60 * u + i * (right - left) * 0.26) % w;
        const cy = Math.max(36 * u, center - beltH * 1.45 - (i % 2) * 22 * u);
        b.beginPath(); b.arc(cx, cy, 16 * u, 0, Math.PI * 2); b.arc(cx + 15 * u, cy - 4 * u, 19 * u, 0, Math.PI * 2); b.arc(cx + 31 * u, cy, 15 * u, 0, Math.PI * 2); b.fill();
      }
      // Rolling green hills behind track
      b.fillStyle = 'rgba(40, 148, 72, 0.24)';
      for (let hx = 0; hx < w + 80 * u; hx += 140 * u) {
        b.beginPath(); b.arc(hx, floorTop + 10 * u, 86 * u, Math.PI, Math.PI * 2); b.fill();
      }
      // Terracotta brick ground below
      b.fillStyle = 'rgba(148, 66, 36, 0.26)';
      b.fillRect(0, floorTop, w, h - floorTop);
      b.strokeStyle = 'rgba(66, 26, 12, 0.35)';
      b.lineWidth = 1;
      for (let y = floorTop; y < h; y += 18 * u) {
        b.beginPath(); b.moveTo(0, y); b.lineTo(w, y); b.stroke();
      }
    } else if (edition === 'pinata') {
      // Nocturnal Mexican fiesta courtyard with warm string bulbs & double papel picado bunting
      const buntingCols = ['#ff5964', '#ffe047', '#38d9a9', '#56c2ff', '#ff9248'];
      for (let row = 0; row < 2; row++) {
        const y0 = row === 0 ? 0 : 28 * u;
        for (let i = 0, px = (row * 16) * u; px < w; i++, px += 34 * u) {
          b.fillStyle = rgba(buntingCols[(i + row * 2) % buntingCols.length], row === 0 ? 0.42 : 0.26);
          rr(b, px, y0, 26 * u, 18 * u, 2);
          b.fill();
        }
      }
      // Warm fiesta bulbs
      for (let bx = 24 * u; bx < w - 16 * u; bx += 44 * u) {
        b.fillStyle = 'rgba(255, 224, 130, 0.65)';
        b.beginPath(); b.arc(bx, 18 * u + Math.sin(bx * 0.04) * 5 * u, 3.2 * u, 0, Math.PI * 2); b.fill();
      }
    } else if (edition === 'santa') {
      // Arctic Aurora Borealis + snowy pine trees + wooden Santa workshop cabin interior
      const aurora = b.createLinearGradient(0, 0, w, center);
      aurora.addColorStop(0, 'rgba(64, 240, 180, 0.04)');
      aurora.addColorStop(0.5, 'rgba(86, 232, 220, 0.14)');
      aurora.addColorStop(1, 'rgba(130, 140, 255, 0.06)');
      b.fillStyle = aurora;
      b.fillRect(0, 0, w, center);
      // Pine silhouettes & snow banks
      b.fillStyle = 'rgba(20, 74, 62, 0.42)';
      for (let tx = 18 * u; tx < w; tx += 58 * u) {
        const topY = center - beltH * 0.85 - ((tx % 3) * 14 * u);
        b.beginPath(); b.moveTo(tx, topY); b.lineTo(tx - 22 * u, floorTop); b.lineTo(tx + 22 * u, floorTop); b.closePath(); b.fill();
      }
      b.fillStyle = 'rgba(230, 244, 255, 0.16)';
      b.fillRect(0, floorTop, w, h - floorTop);
      // Falling snowflakes
      b.fillStyle = 'rgba(255, 255, 255, 0.35)';
      for (let sx = 14 * u; sx < w; sx += 28 * u) {
        const sy = ((sx * 31) % Math.max(80, Math.round(h * 0.52)));
        b.beginPath(); b.arc(sx, sy, 1.8 * u, 0, Math.PI * 2); b.fill();
      }
    } else if (edition === 'martial') {
      // Japanese Dojo shoji rice-paper screens + cedar beams + sakura blossom branch + tatami mat floor
      b.fillStyle = 'rgba(245, 222, 188, 0.08)';
      for (let sx = 24 * u; sx < w - 24 * u; sx += 110 * u) {
        b.fillRect(sx, 14 * u, 88 * u, Math.max(40, floorTop - 20 * u));
        b.strokeStyle = 'rgba(92, 54, 28, 0.45)';
        b.lineWidth = 1.5;
        b.strokeRect(sx, 14 * u, 88 * u, Math.max(40, floorTop - 20 * u));
      }
      // Tatami floor strips
      b.fillStyle = 'rgba(134, 152, 94, 0.14)';
      b.fillRect(0, floorTop, w, h - floorTop);
      // Sakura blossoms top corners
      b.fillStyle = 'rgba(255, 168, 198, 0.35)';
      for (let i = 0; i < 8; i++) {
        b.beginPath(); b.arc(26 * u + i * 16 * u, 22 * u + (i % 3) * 9 * u, 4 * u, 0, Math.PI * 2); b.fill();
      }
    } else if (edition === 'plush') {
      // Soft Pastel Kawaii Plushie Studio with rainbow arc, puffy clouds & sparkle stars
      b.strokeStyle = 'rgba(255, 174, 214, 0.22)';
      b.lineWidth = 6 * u;
      b.beginPath();
      b.arc(w * 0.5, center - beltH * 0.35, Math.min(w * 0.35, 220 * u), Math.PI, Math.PI * 2);
      b.stroke();
      b.strokeStyle = 'rgba(160, 224, 255, 0.20)';
      b.beginPath();
      b.arc(w * 0.5, center - beltH * 0.35, Math.min(w * 0.35, 220 * u) - 8 * u, Math.PI, Math.PI * 2);
      b.stroke();
      b.fillStyle = 'rgba(255, 232, 245, 0.16)';
      for (let cx = 40 * u; cx < w; cx += 130 * u) {
        b.beginPath(); b.arc(cx, 44 * u, 16 * u, 0, Math.PI * 2); b.arc(cx + 16 * u, 40 * u, 20 * u, 0, Math.PI * 2); b.fill();
      }
    } else if (W()?.has(edition)) {
      W().scenery(edition, b, { w, h, u, left, right, center, beltH, floorTop, hit, playing: layout.playing });
    } else {
      // Classic Industrial roof trusses & perspective grid
      b.strokeStyle = 'rgba(145, 178, 206, 0.05)';
      b.lineWidth = Math.max(1, 1.5 * u);
      const trussY = Math.max(18, center - beltH * 2.35);
      b.beginPath();
      b.moveTo(0, trussY);
      b.lineTo(w, trussY);
      for (let tx = 0; tx < w + 90; tx += 76 * u) {
        b.moveTo(tx, 0);
        b.lineTo(tx + 38 * u, trussY);
        b.lineTo(tx + 76 * u, 0);
      }
      b.stroke();
      // 7.17.0: Classic with its songs gets lighting with a point of view (sodium lamps for the night shift, two floodlights for two shifts)
      if (cfg.songs !== false) W()?.sceneryClassic?.(b, { w, h, u, center, beltH, players: cfg.players, playing: layout.playing });
    }

    // Volumetric spotlight cone over the active station
    const spot = b.createRadialGradient(hit, center - beltH * 1.4, 10, hit, center, Math.max(180, (right - left) * 0.42));
    spot.addColorStop(0, rgba(cfg.detectorColor, 0.12));
    spot.addColorStop(0.55, rgba(cfg.detectorColor, 0.03));
    spot.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = spot;
    b.fillRect(0, 0, w, h);

    if (edition === 'classic') {
      // Perspective factory floor grid
      b.strokeStyle = 'rgba(154, 190, 218, 0.055)';
      b.lineWidth = 1;
      for (let x = -h; x < w + h; x += Math.max(32, 46 * u)) {
        b.beginPath();
        b.moveTo(w / 2 + (x - w / 2) * 0.42, floorTop);
        b.lineTo(x, h);
        b.stroke();
      }
      for (let step = 0, y = floorTop; y < h; step++, y += Math.max(14, (16 + step * 5) * u)) {
        b.beginPath();
        b.moveTo(0, y);
        b.lineTo(w, y);
        b.stroke();
      }
    }

    // Header station stencil (only when room allows and not covered by live gesture bar)
    const editionHeaders = {
      classic: ['PALM BEAT  ·  CLASIFICADOR ÓPTICO INDUSTRIAL', `${n} BANDAS DE MANO + APLAUSO · ${cfg.players} OPERADOR${cfg.players === 2 ? 'ES' : ''} · ESCÁNER MULTIESPECTRAL`],
      spiderman: ['SPIDER-BEAT  ·  RED URBANA DE TELARAÑAS', 'GESTO THWIP · LANZATELARAÑAS · SENTIDO ARÁCNIDO ACTIVO'],
      mario: ['SUPER BLOQUES  ·  REINO CHAMPIÑÓN', 'CAJAS DE MONEDAS [?] + UMPALUMPAS · RESORTES Y TUBERÍAS VERDES'],
      pinata: ['FIESTA PIÑATA  ·  DULCES AL RITMO', 'GOLPE CON PALO DE MADERA · PIÑATA COMBINADA MITAD Y MITAD'],
      santa: ['SANTA EXPRESS  ·  TALLER NAVIDEÑO', 'REGALOS EN BANDA · GUANTES CON CASCABELES · TRINEO POLAR'],
      martial: ['DOJO IMPACT  ·  ALMOHADILLAS DE COMBATE', 'ESCUDO DE PARED EN TATAMI · GUANTES DE COMBATE · MODO KIAI'],
      plush: ['SQUISHY BEAT  ·  PELUCHES ANTIESTRÉS', 'PELUCHES ESFÉRICOS SUAVES · PATITAS KAWAII · RITMO ACOGEDOR'],
    };
    if (!small && !layout.playing) {
      const [headTitle, headSub] = editionHeaders[edition] || wt(edition, 'header') || editionHeaders.classic;
      b.fillStyle = '#dce9f6';
      b.font = `800 ${Math.round((tiny ? 11 : 14) * Math.min(1.3, u))}px Manrope, sans-serif`;
      b.fillText(headTitle, left, Math.max(22, 26 * u));
      b.fillStyle = '#92b0c6';
      b.font = `600 ${Math.round(9.5 * Math.min(1.25, u))}px monospace`;
      b.fillText(headSub, left, Math.max(38, 43 * u));
    }

    // Heavy structural support legs & floor anchor plates (themed tint when non-classic)
    const legTop = center + beltH / 2 + 16 * u;
    const legH = Math.max(16, binY - legTop + 10 * u);
    const supportCol = {
      spiderman: '#22305c',
      mario: '#2ca84a',
      pinata: '#6e286e',
      santa: '#822830',
      martial: '#5c3c22',
      plush: '#563c72'
    }[edition] || wt(edition, 'support');
    for (const lx of [left + 44 * u, hit - 70 * u, bulkheadX - 28 * u]) {
      if (supportCol) {
        b.fillStyle = supportCol;
        rr(b, lx - 8 * u, legTop, 16 * u, legH, 3);
        b.fill();
        rr(b, lx - 18 * u, legTop + legH - 5 * u, 36 * u, 7 * u, 2);
        b.fill();
      } else {
        metal(b, lx - 8 * u, legTop, 16 * u, legH, true, 3);
        metal(b, lx - 18 * u, legTop + legH - 5 * u, 36 * u, 7 * u, false, 2);
        bolt(b, lx - 12 * u, legTop + legH - 1.5 * u, 1.8 * u);
        bolt(b, lx + 12 * u, legTop + legH - 1.5 * u, 1.8 * u);
      }
    }

    // Angled sorting guide chutes from ejection zone to output hoppers
    const { binCount, binW, gap, binStart } = layout;
    b.save();
    for (let i = 0; i < binCount; i++) {
      const bx = binStart + i * (binW + gap) + binW / 2;
      const col = i < n ? cfg.colors[i] : '#8ec5e8';
      b.strokeStyle = rgba(col, 0.18);
      b.lineWidth = Math.max(6, 12 * u);
      b.beginPath();
      b.moveTo(hit + (i - (binCount - 1) / 2) * 10 * u, center + beltH / 2 + 18 * u);
      b.lineTo(bx, binY + 4 * u);
      b.stroke();
    }
    b.restore();

    // Conveyor frame & rails (themed material or classic industrial metal + hazardStrip)
    const chassisColors = {
      spiderman: ['#1b2852', '#d9283a', '#48b8ff'],
      mario: ['#289c46', '#e8aa24', '#fff099'],
      pinata: ['#581d66', '#ff5982', '#ffe047'],
      santa: ['#286842', '#d93244', '#ffffff'],
      martial: ['#3c2414', '#b8864a', '#1c140e'],
      plush: ['#4a3266', '#ff9ec8', '#b8e8ff'],
    }[edition] || wt(edition, 'chassis');
    if (chassisColors) {
      const [bodyCol, railCol, trimCol] = chassisColors;
      b.fillStyle = bodyCol;
      rr(b, left - 6 * u, center - beltH / 2 - depthH - 6 * u, right - left + 12 * u, beltH + depthH + 34 * u, 7);
      b.fill();
      b.fillStyle = railCol;
      rr(b, left - 8 * u, center - beltH / 2 - depthH - 9 * u, right - left + 16 * u, 9 * u, 3);
      b.fill();
      rr(b, left - 8 * u, center + beltH / 2 + 4 * u, right - left + 16 * u, 11 * u, 3);
      b.fill();
      // Festive / themed trim bar instead of industrial hazard strip
      b.fillStyle = trimCol;
      b.fillRect(left + 2 * u, center + beltH / 2 + 17 * u, right - left - 4 * u, Math.max(4, 6 * u));
      if (edition === 'santa') {
        b.fillStyle = '#e0283c';
        for (let sx = left + 8 * u; sx < right - 12 * u; sx += 24 * u) {
          b.fillRect(sx, center + beltH / 2 + 17 * u, 12 * u, Math.max(4, 6 * u));
        }
      } else if (edition === 'pinata') {
        const fc = ['#ff5a6e', '#ffe047', '#38d9a9', '#6ecbff'];
        for (let i = 0, sx = left + 4 * u; sx < right - 12 * u; i++, sx += 20 * u) {
          b.fillStyle = fc[i % fc.length];
          b.fillRect(sx, center + beltH / 2 + 17 * u, 16 * u, Math.max(4, 6 * u));
        }
      }
    } else {
      metal(b, left - 6 * u, center - beltH / 2 - depthH - 6 * u, right - left + 12 * u, beltH + depthH + 34 * u, true, 7);
      metal(b, left - 8 * u, center - beltH / 2 - depthH - 9 * u, right - left + 16 * u, 9 * u, false, 3);
      metal(b, left - 8 * u, center + beltH / 2 + 4 * u, right - left + 16 * u, 11 * u, false, 3);
      for (let rx = left + 18 * u; rx < right - 12 * u; rx += Math.max(36, 54 * u)) {
        bolt(b, rx, center + beltH / 2 + 9.5 * u, 2 * u);
      }
      hazardStrip(b, left + 2 * u, center + beltH / 2 + 17 * u, right - left - 4 * u, Math.max(5, 7.5 * u), 1.5);
    }

    // Channel dividers between tracks
    for(let i=1;i<trackYs.length;i++) {
      const dy=(trackYs[i-1]+trackYs[i])/2-railDividerH/2;
      if (chassisColors) {
        b.fillStyle = chassisColors[1];
        rr(b, left - 4 * u, dy, right - left + 8 * u, railDividerH, 2 * u);
        b.fill();
      } else {
        metal(b,left-4*u,dy,right-left+8*u,railDividerH,false,2*u);
        hazardStrip(b,left,dy+1,right-left,Math.max(2,railDividerH-2),1);
      }
    }

    // Jam zone warning floor marking
    b.fillStyle = 'rgba(255, 88, 108, 0.14)';
    b.fillRect(jamStart, center + beltH / 2 + 5 * u, bulkheadX - jamStart, 9 * u);

    if (cfg.style === 'neon' || edition !== 'classic') {
      b.save();
      b.strokeStyle = cfg.detectorColor;
      b.shadowColor = cfg.detectorColor;
      b.shadowBlur = edition === 'classic' ? 15 : 10;
      b.lineWidth = edition === 'classic' ? 2 : 1.4;
      rr(b, left - 8 * u, center - beltH / 2 - depthH - 9 * u, right - left + 16 * u, beltH + depthH + 37 * u, 8);
      b.stroke();
      b.restore();
    }

    // Drive Gearmotor housing (classic or subtle themed drive cap)
    if (!tiny && edition === 'classic') {
      const mx = right - 88 * u, my = center + beltH / 2 + 28 * u, mw = 68 * u, mh = 34 * u;
      metal(b, mx, my, mw, mh, true, 5);
      b.fillStyle = '#587488';
      for (let fx = mx + 8 * u; fx < mx + mw - 22 * u; fx += 6.5 * u) {
        b.fillRect(fx, my + 5 * u, 2.8 * u, mh - 10 * u);
      }
      bolt(b, mx + 5 * u, my + 5 * u, 1.8 * u);
      bolt(b, mx + 5 * u, my + mh - 5 * u, 1.8 * u);
    }

    return canvas.transferToImageBitmap?.()||canvas;
  }

  // Analytic bursts use only the event timestamp/id: bounded work, no retained particles.
  function impactBurst(c,x,y,age,colors,u,{pair=false,combo=0,compact=false,edition='classic'}={}){
    const k=Math.max(0,Math.min(1,age/760));if(age<0||k>=1)return;
    const fade=Math.pow(1-k,1.8),energy=1+Math.min(.45,combo/40)+(pair?.35:0),radius=(12+80*(1-Math.pow(1-k,2)))*u*energy;
    c.save();c.globalCompositeOperation='lighter';
    const glow=c.createRadialGradient(x,y,0,x,y,Math.max(1,radius));
    glow.addColorStop(0,rgba(colors[0],.26*fade));glow.addColorStop(.3,rgba(colors.at(-1),.13*fade));glow.addColorStop(1,rgba(colors[0],0));
    c.fillStyle=glow;c.fillRect(x-radius,y-radius,radius*2,radius*2);

    if (edition === 'spiderman') {
      // Octagonal expanding web rings + white silk strands
      c.strokeStyle = rgba('#f0f8ff', fade * .78);
      c.lineWidth = Math.max(.8, 2 * (1 - k) * u);
      for (let ring = 0; ring < 2; ring++) {
        const r = radius * (1 - ring * .32);
        c.beginPath();
        for (let s = 0; s <= 8; s++) {
          const ang = (s * Math.PI) / 4;
          const px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r * .55;
          if (s === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();
      }
    } else {
      for(let ring=0;ring<(pair?3:2);ring++){
        const r=radius*(1-ring*.23);c.strokeStyle=rgba(colors[ring%colors.length],fade*(.7-ring*.12));c.lineWidth=Math.max(.5,2.8*(1-k)*u);
        c.beginPath();c.ellipse(x,y,r,r*.48,0,0,Math.PI*2);c.stroke();
      }
    }

    const count=compact?10:pair?28:20;
    for(let i=0;i<count;i++){
      const a=i*2.399963+(pair?.35:0),spread=.5+(i%7)/8,distance=radius*spread;
      const px=x+Math.cos(a)*distance,py=y+Math.sin(a)*distance*.64+30*u*k*k;
      const tail=(4+14*(1-k))*u;
      if (edition === 'mario' && i % 2 === 0) {
        // Spinning golden coins!
        const coinW = Math.max(1.2, Math.abs(Math.cos(k * 12 + i)) * 3.8 * u);
        c.fillStyle = rgba('#ffe047', fade);
        c.beginPath(); c.ellipse(px, py - 14 * u * k, coinW, 4 * u, 0, 0, Math.PI * 2); c.fill();
      } else if (edition === 'pinata' && i % 2 === 0) {
        // Tumbling wrapped fiesta candies!
        const candyCols = ['#ff5964', '#ffe047', '#38d9a9', '#6ecbff'];
        c.fillStyle = rgba(candyCols[i % candyCols.length], fade);
        c.fillRect(px - 3 * u, py - 1.8 * u, 6 * u, 3.6 * u);
      } else if (edition === 'santa' && i % 2 === 0) {
        // Snowflake stars
        c.strokeStyle = rgba(i % 4 === 0 ? '#ffd45c' : '#ffffff', fade);
        c.lineWidth = 1.4 * u;
        c.beginPath();
        c.moveTo(px - 3.5 * u, py); c.lineTo(px + 3.5 * u, py);
        c.moveTo(px, py - 3.5 * u); c.lineTo(px, py + 3.5 * u);
        c.stroke();
      } else if (edition === 'plush' && i % 2 === 0) {
        // Cute pastel floating hearts & kawaii stars
        c.fillStyle = rgba(i % 4 === 0 ? '#ff9ec8' : '#ffe478', fade);
        c.beginPath(); c.arc(px - 1.5 * u, py - 1.5 * u, 2.2 * u, 0, Math.PI * 2); c.arc(px + 1.5 * u, py - 1.5 * u, 2.2 * u, 0, Math.PI * 2); c.fill();
      } else {
        c.strokeStyle=rgba(edition==='spiderman'?'#ffffff':colors[i%colors.length],fade);c.lineWidth=(i%3===0?2.2:1.2)*u;
        c.beginPath();c.moveTo(px-Math.cos(a)*tail,py-Math.sin(a)*tail*.64);c.lineTo(px,py);c.stroke();
      }
      if(i%4===0){c.fillStyle=rgba('#ffffff',fade*.8);c.fillRect(px-1,py-1,2*u,2*u);}
    }
    c.restore();
  }

  function draw(c, { w, h, time, wall, notes, cfg, level, game, verdict, reduced, pistons = [], pistonPositions = [], combinedPistonState = false, combinedPistonPosition = null, detectorIndicators = null, gloveIndicators = [], hapticIndicators = [], audioBands = null, musicEvents = null }) {
    if (!w || !h) return;
    const edition = cfg.edition || 'classic';
    const n = cfg.players * 2;
    const playing = !!game;
    const small = h < 305, tiny = w < 520;
    const isTall = h >= 560;
    // Full screen moves the interface into the picture: a band at the top hosts the in-scene HUD the FX layer draws.
    const hudBand = playing && !!root.document?.fullscreenElement ? Math.round(Math.max(48, Math.min(80, h * 0.065))) : 0;
    const topPad = (playing ? (small ? 24 : 48) : (small ? 14 : 38)) + hudBand;
    const botPad = playing ? (small ? 40 : h < 540 ? 56 : 74) : (small ? 12 : 20);
    const availH = Math.max(120, h - topPad - botPad);
    // Smooth proportional scaling: fills 85%+ of vertical height on tall screens and fullscreen!
    const u = Math.max(0.48, Math.min(w / 860, availH / (isTall ? 350 : 430)));

    const left = Math.max(16, w * 0.045);
    const right = Math.min(w - 16, w * 0.955);
    const span = right - left;
    const hit = left + span * 0.56;
    const beltH = Math.max(small ? 64 : 96, Math.min(240 * u, availH * (isTall ? 0.42 : 0.36)));
    const depthH = Math.max(5, beltH * 0.10);
    const center = topPad + availH * (small ? 0.45 : isTall ? 0.41 : 0.43);

    const railDividerH = Math.max(2.8, 4.2 * u);
    const {trackH,centers:trackYs,handY,clapY}=conveyorTracks(cfg.players,center,beltH,railDividerH);
    const cy0=trackYs[0];

    const speedVal = Math.max(0.35, game?.rhythm?.speed || game?.level?.speed || level?.speed || cfg.levels[0].speed);
    const travel = 2750 / speedVal;
    const tempo = game?.rhythm?.bpm || game?.level?.bpm || level?.bpm || cfg.levels[0].bpm;
    const beatMs = 60000 / Math.max(40, tempo);
    const motion = cfg.motion && !reduced;

    const binCount = n + 1;
    const gap = (n === 2 ? 18 : 11) * u;
    const maxBinW = (n === 2 ? 220 : 170) * u;
    const binW = Math.min(maxBinW, (span * 0.92 - gap * (binCount - 1)) / binCount);
    const binH = Math.max(small ? 38 : 58, Math.min(130 * u, availH * (isTall ? 0.27 : 0.22)));
    const binStart = (w - (binCount * binW + (binCount - 1) * gap)) / 2;
    const binY = Math.min(h - botPad - binH, center + beltH / 2 + Math.max(22 * u, availH * 0.12));

    const boxSize = Math.min((n === 2 ? 110 : 96) * u, trackH * 1.6);
    const bulkheadX = right - 22 * u;
    const jamStart = hit + boxSize * 0.72;
    const handsDeskY = Math.min(binY - 12 * u, center + beltH / 2 + Math.max(16 * u, availH * 0.08));
    const anchors = handAnchors(hit, handsDeskY, u, span, cfg.players);
    const layout = { hudBand, anchors, left, right, center, beltH, depthH, binY, binCount, binW, binH, gap, binStart, hit, u, small, tiny, bulkheadX, jamStart, playing, trackH, railDividerH, trackYs, handY, clapY, bandH: Math.max(18 * u, Math.min(h * 0.24, center - beltH / 2 - depthH - 10 * u)) };

    const bgKey = [Math.round(w), Math.round(h), pixelScale(c), cfg.edition || 'classic', cfg.songs === false ? 0 : 1, cfg.theme, cfg.style, n, playing ? 1 : 0, cfg.detectorColor, cfg.colors.slice(0, n).join(',')].join('|');
    let bg = cache.get(c);
    if (bg?.key !== bgKey) {
      bg?.canvas?.close?.();
      bg = { key: bgKey, canvas: buildStaticBackdrop(w, h, layout, cfg, n, c) };
      cache.set(c, bg);
    }
    if (bg.canvas !== c) c.drawImage(bg.canvas, 0, 0, w, h);

    const beltPxPerMs = (hit - left) / travel;
    const linearPx = motion ? Math.max(0, time) * beltPxPerMs : 0;
    const phaseOrigin=game?.rhythm?.stageStartMs||0;
    const beatPhase = (((time-phaseOrigin)%beatMs+beatMs)%beatMs) / beatMs;
    const beatPulse = motion ? Math.pow(1 - beatPhase, 3.5) : 0;
    const combo = game?.stats?.combo || 0;
    // Identity layers (ambience, camera, bursts) are decoration: a fault disables them and never reaches gameplay drawing.
    let fx = null;
    if (root.PalmBeatFX && !fxFault.has(c)) {
      try {
        fx = root.PalmBeatFX.begin({ c, w, h, u, layout, game, cfg, motion, time, beatMs, phaseOrigin, tiny, small, notes, bands: audioBands, music: musicEvents, gloveIndicators, boxSize, travel, parts: note => objectParts(note, handY, clapY) });
        if (fx) root.PalmBeatFX.ambient(c, fx);
      } catch (error) { fx = null; fxFault.add(c); root.console?.warn?.('Palm Beat FX disabled:', error?.message || error); }
    }
    c.save();
    if (fx) c.translate(fx.shake[0], fx.shake[1]);

    // ── 1. ROTATING DRIVE / TAIL DRUMS, UNDER-BELT IDLERS & MOTOR SHAFT ─────────────
    const drumR = trackH * 0.44;
    const linearPxAngle = (time / travel) * (hit - left);
    const drumAngle = motion ? linearPxAngle / drumR : 0;
    for (const trY of trackYs) {
      drawRoller(c, left + 14 * u, trY, drumR, drumAngle);
      drawRoller(c, bulkheadX - 8 * u, trY, drumR, drumAngle);
    }
    const idlerR = Math.max(4, 7.5 * u);
    const idlerY = center + beltH / 2 + 10 * u;
    for (let ix = left + 56 * u; ix < right - 44 * u; ix += Math.max(42, 68 * u)) {
      drawRoller(c, ix, idlerY, idlerR, linearPx / idlerR);
    }
    if (!tiny) {
      drawRoller(c, right - 32 * u, center + beltH / 2 + 45 * u, 12.5 * u, drumAngle * 1.6);
    }

    // ── 2. 2.5D MOVING CONVEYOR BELT SURFACES (4 INDEPENDENT TRACKS) ───────────────
    // Rear perspective top edge of upper belt
    c.beginPath();
    c.moveTo(left + 4 * u, cy0 - trackH / 2);
    c.lineTo(left + 4 * u + depthH * 0.7, cy0 - trackH / 2 - depthH);
    c.lineTo(right - 4 * u + depthH * 0.7, cy0 - trackH / 2 - depthH);
    c.lineTo(right - 4 * u, cy0 - trackH / 2);
    c.closePath();
    c.fillStyle = '#1b2d3d';
    c.fill();

    const tracks = handY.map((y,i)=>({id:i,y,name:cfg.laneNames[i],color:cfg.colors[i]}));
    tracks.push({id:n,y:clapY,name:'APLAUSO · DOS COLORES',color:'#ffd97d',fusion:true});

    for (const tr of tracks) {
      const ty = tr.y - trackH / 2;
      rr(c, left + 4 * u, ty, span - 8 * u, trackH, 4 * u);
      const bedGrad = c.createLinearGradient(0, ty, 0, ty + trackH);
      const beltPalettes = {
        spiderman: ['#111a3a', '#1b2754', '#0b1126'],
        mario: ['#542d18', '#7a4122', '#3d1e0e'],
        pinata: ['#2a143e', '#461d5c', '#1a0c28'],
        santa: ['#123828', '#1d543c', '#0b2419'],
        martial: ['#2e2214', '#4a3820', '#1e160c'],
        plush: ['#2d2044', '#463266', '#1f1630'],
      }[edition] || wt(edition, 'belt');
      if (beltPalettes) {
        bedGrad.addColorStop(0, beltPalettes[0]);
        bedGrad.addColorStop(0.5, beltPalettes[1]);
        bedGrad.addColorStop(1, beltPalettes[2]);
      } else if (tr.fusion) {
        bedGrad.addColorStop(0, '#1a1824');
        bedGrad.addColorStop(0.5, '#262035');
        bedGrad.addColorStop(1, '#14111d');
      } else if (tr.dual) {
        bedGrad.addColorStop(0, '#0d1b28');
        bedGrad.addColorStop(0.5, '#142a3e');
        bedGrad.addColorStop(1, '#09131e');
      } else {
        bedGrad.addColorStop(0, '#0d1823');
        bedGrad.addColorStop(0.5, '#162737');
        bedGrad.addColorStop(1, '#0b141e');
      }
      c.fillStyle = bedGrad;
      c.fill();

      c.save();
      rr(c, left + 5 * u, ty + 1, span - 10 * u, trackH - 2, 3.5 * u);
      c.clip();

      const cleatStep = Math.max(16, 24 * u);
      const cleatOffset = linearPx % cleatStep;
      const tile=raster(c,['cleat',edition,!!tr.fusion,!!tr.dual].join('|'),cleatStep,trackH-2,t=>{
        if(edition==='spiderman'){
          t.fillStyle='rgba(255,255,255,0.10)';t.fillRect(0,0,2,trackH-2);
          t.strokeStyle='rgba(218,44,64,0.28)';t.lineWidth=1.5;t.beginPath();t.moveTo(0,1);t.lineTo(cleatStep*.6,trackH/2-1);t.lineTo(0,trackH-3);t.stroke();
        }else if(edition==='mario'){
          t.fillStyle='rgba(255,212,92,0.16)';t.fillRect(1,1,cleatStep*.82,trackH-4);
          t.fillStyle='rgba(92,42,12,0.5)';t.fillRect(3,3,3,3);t.fillRect(cleatStep*.6,trackH-8,3,3);
        }else if(edition==='pinata'){
          const pCols=['rgba(255,90,110,.26)','rgba(255,224,71,.24)','rgba(56,217,169,.24)','rgba(110,203,255,.24)'];
          t.fillStyle=pCols[Math.floor(cleatStep)%pCols.length];t.fillRect(0,0,cleatStep*.35,trackH-2);
          t.fillStyle='rgba(255,224,71,.22)';t.fillRect(cleatStep*.45,0,cleatStep*.32,trackH-2);
        }else if(edition==='santa'){
          t.fillStyle='rgba(220,40,60,0.26)';t.fillRect(0,0,cleatStep*.45,trackH-2);
          t.fillStyle='rgba(255,255,255,0.22)';t.fillRect(cleatStep*.62,(trackH-2)*.35,4,4);
        }else if(edition==='martial'){
          t.fillStyle='rgba(196,152,88,0.18)';t.fillRect(0,0,cleatStep*.6,trackH-2);
          t.strokeStyle='rgba(20,14,10,0.35)';t.lineWidth=1.2;t.beginPath();t.moveTo(0,0);t.lineTo(0,trackH);t.stroke();
        }else if(edition==='plush'){
          t.fillStyle='rgba(255,174,214,0.20)';t.fillRect(0,0,cleatStep*.5,trackH-2);
          t.strokeStyle='rgba(255,255,255,0.22)';t.setLineDash([3,3]);t.beginPath();t.moveTo(0,trackH/2-1);t.lineTo(cleatStep,trackH/2-1);t.stroke();
        }else if(W()?.has(edition)){
          W().cleat(edition,t,cleatStep,trackH);
        }else{
          const sg=t.createLinearGradient(0,0,cleatStep*.74,0),cols=tr.fusion?['#2b233a','#47365c','#1e1828']:tr.dual?['#192b3a','#29435a','#13212d']:['#182b3b','#2d4354','#132230'];
          cols.forEach((col,i)=>sg.addColorStop([0,.45,1][i],col));t.fillStyle=sg;t.fillRect(0,0,cleatStep*.76,trackH-2);
          t.strokeStyle=tr.fusion?'rgba(255,215,120,.12)':tr.dual?'rgba(124,232,255,.12)':'rgba(165,198,224,.08)';t.lineWidth=1;t.beginPath();t.moveTo(cleatStep*.22,1);t.lineTo(cleatStep*.44,trackH/2-1);t.lineTo(cleatStep*.22,trackH-3);t.stroke();
        }
      });
      if(tile&&typeof root.DOMMatrix==='function'){
        bg.patterns||=new Map();const tileKey=[edition,tr.fusion?'fusion':'hand'].join('|');let pattern=bg.patterns.get(tileKey);
        if(!pattern){pattern=c.createPattern(tile,'repeat');bg.patterns.set(tileKey,pattern);}
        pattern.setTransform(new root.DOMMatrix([cleatStep/tile.width,0,0,(trackH-2)/tile.height,left+cleatOffset,ty+1]));
        c.fillStyle=pattern;c.fillRect(left,ty+1,span,trackH-2);
      }else{
      for (let x = left - cleatStep + cleatOffset; x < right + cleatStep; x += cleatStep) {
        const sg = c.createLinearGradient(x, 0, x + cleatStep * 0.74, 0);
        if (tr.fusion) {
          sg.addColorStop(0, '#2b233a');
          sg.addColorStop(0.45, '#47365c');
          sg.addColorStop(1, '#1e1828');
        } else if (tr.dual) {
          sg.addColorStop(0, '#192b3a');
          sg.addColorStop(0.45, '#29435a');
          sg.addColorStop(1, '#13212d');
        } else {
          sg.addColorStop(0, '#182b3b');
          sg.addColorStop(0.45, '#2d4354');
          sg.addColorStop(1, '#132230');
        }
        c.fillStyle = sg;
        c.fillRect(x, ty + 1, cleatStep * 0.76, trackH - 2);

        c.strokeStyle = tr.fusion ? 'rgba(255, 215, 120, 0.12)' : tr.dual ? 'rgba(124, 232, 255, 0.12)' : 'rgba(165, 198, 224, 0.08)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x + cleatStep * 0.22, ty + 2);
        c.lineTo(x + cleatStep * 0.44, tr.y);
        c.lineTo(x + cleatStep * 0.22, ty + trackH - 2);
        c.stroke();
      }
      }

      if (tr.fusion) {
        c.strokeStyle = 'rgba(255, 209, 102, 0.22)';
        c.lineWidth = 1.5;
        c.setLineDash([8 * u, 6 * u]);
        c.beginPath();
        c.moveTo(left, tr.y);
        c.lineTo(bulkheadX, tr.y);
        c.stroke();
        c.setLineDash([]);
      } else if (tr.dual) {
        c.strokeStyle = 'rgba(124, 232, 255, 0.22)';
        c.lineWidth = 1.5;
        c.setLineDash([6 * u, 6 * u]);
        c.beginPath();
        c.moveTo(left, tr.y);
        c.lineTo(bulkheadX, tr.y);
        c.stroke();
        c.setLineDash([]);
      }

      const firstBeatIdx = Math.floor((time-phaseOrigin-travel*.9)/beatMs);
      const lastBeatIdx = Math.ceil((time-phaseOrigin+travel*1.3)/beatMs);
      for (let bIdx = firstBeatIdx; bIdx <= lastBeatIdx; bIdx++) {
        const bTime = phaseOrigin + bIdx * beatMs;
        const bx = hit + ((time - bTime) / travel) * (hit - left);
        if (bx < left || bx > bulkheadX) continue;
        const isBar = ((bIdx % 4) + 4) % 4 === 0;
        const beatCol = tr.fusion ? '#ffd97d' : tr.dual ? '#7ce8ff' : cfg.detectorColor;
        c.strokeStyle = isBar ? rgba(beatCol, 0.38) : rgba(beatCol, 0.16);
        c.lineWidth = isBar ? 2 : 1;
        c.beginPath();
        c.moveTo(bx, ty + 2);
        c.lineTo(bx, ty + trackH - 2);
        c.stroke();
      }

      for (const bOffset of [1, 0.5, 0.25]) {
        const ax = hit - bOffset * (beatMs / travel) * (hit - left);
        if (ax > left + 14 * u && ax < hit - 12 * u) {
          c.save();
          c.strokeStyle = rgba(tr.fusion ? '#ffd97d' : tr.dual ? '#7ce8ff' : cfg.detectorColor, 0.28);
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(ax - 2.5 * u, tr.y - 5 * u);
          c.lineTo(ax + 2.5 * u, tr.y);
          c.lineTo(ax - 2.5 * u, tr.y + 5 * u);
          c.stroke();
          c.restore();
        }
      }

      if (combo >= 5 || beatPulse > 0.1) {
        const feverCol = combo >= 20 ? '#ffd45c' : combo >= 10 ? '#49dda5' : cfg.detectorColor;
        const glowAlpha = Math.min(0.55, (combo >= 5 ? 0.14 : 0.05) + beatPulse * 0.18);
        c.fillStyle = rgba(feverCol, glowAlpha);
        c.fillRect(left, ty, span, 2 * u);
        c.fillRect(left, ty + trackH - 2 * u, span, 2 * u);
      }

      c.restore();
      if(!small){
        c.fillStyle=rgba(tr.color,.85);c.font=`700 ${Math.max(7,Math.min(10,trackH*.24))}px monospace`;c.textAlign='left';
        c.fillText(tr.fusion?(cfg.edition==='pinata'&&cfg.players===1?'COMBINADO · 3':cfg.edition==='drums'?'COMBINADO · BOMBO':'APLAUSO'):`${cfg.laneNames[tr.id].toUpperCase()} · ${cfg.keys[tr.id].toUpperCase()}`,left+30*u,tr.y+3);
      }
    }

    for(let i=1;i<trackYs.length;i++) {
      const dy=(trackYs[i-1]+trackYs[i])/2-railDividerH/2;
      if (edition !== 'classic') {
        const divCol = { spiderman: '#d9283a', mario: '#e8aa24', pinata: '#ff5982', santa: '#d93244', martial: '#b8864a', plush: '#ff9ec8' }[edition] || wt(edition, 'divider') || '#3e5d75';
        c.fillStyle = divCol;
        rr(c, left - 4 * u, dy, right - left + 8 * u, railDividerH, 2 * u);
        c.fill();
      } else {
        metal(c,left-4*u,dy,right-left+8*u,railDividerH,false,2*u);
        hazardStrip(c,left,dy+1,right-left,Math.max(2,railDividerH-2),1);
      }
    }
    c.restore();

    // ── 3. OUTPUT SORTING HOPPERS (3 wide bins in 1P, 5 bins in 2P) ─────────────────
    // Detect recent hits per bin so hopper dampers & LED rims react dynamically!
    const binFlash = Array(binCount).fill(0);
    if (game) {
      for (let e = game.events.length - 1; e >= Math.max(0, game.events.length - 16); e--) {
        const ev = game.events[e];
        if (ev.type === 'hit') {
          const age = (time - ev.at) / 520;
          if (age >= 0 && age < 1) {
            for(const bIdx of ev.gesture==='pair'?[n]:(ev.lanes||[0]))
              if(bIdx<binCount)binFlash[bIdx]=Math.max(binFlash[bIdx],1-age);
          }
        }
      }
    }

    for (let i = 0; i < binCount; i++) {
      const x = binStart + i * (binW + gap);
      const col = i < n ? cfg.colors[i] : '#9bd4f5';
      const count = game?.stats.sorted?.[i < n ? i : 4] || 0;
      const flash = motion ? binFlash[i] : 0;
      const bounceY = flash > 0 ? Math.sin(flash * Math.PI) * 3 * u : 0;

      c.save();
      c.translate(0, bounceY);
      // 7.16: each version's bin is a themed prop painted once into a cached raster (the older plates below stay as the fallback).
      let prop = false;
      const artId = artOf(cfg);
      if (artId && root.PalmBeatArt?.has(artId)) {
        const pd = root.PalmBeatArt.pad(u), sw = binW + 2 * pd.x, sh = binH + pd.top + pd.bottom, info = { n, combined: i >= n, players: cfg.players };
        const sprite = raster(c, `bin|${artId}|${i}|${n}|${Math.round(binW)}x${Math.round(binH)}|${Math.round(u * 100)}`, sw, sh, g => root.PalmBeatArt.bin(artId, g, binW, binH, u, col, i, info));
        if (sprite) {
          c.drawImage(sprite, x - pd.x, binY - pd.top, sw, sh); prop = true;
          // a dark plaque keeps the name and the counter readable over any prop pattern
          c.fillStyle = 'rgba(8,12,24,.46)'; rr(c, x + binW * 0.16, binY + binH * 0.36, binW * 0.68, binH * 0.58, 9 * u); c.fill();
        }
      }
      if (prop) { /* drawn above */ } else if (edition === 'mario') {
        // Green Warp Pipe hopper!
        const pipeGrad = c.createLinearGradient(x, 0, x + binW, 0);
        pipeGrad.addColorStop(0, '#1e7834'); pipeGrad.addColorStop(0.28, '#4be36d'); pipeGrad.addColorStop(0.6, '#28a846'); pipeGrad.addColorStop(1, '#145424');
        c.fillStyle = pipeGrad;
        rr(c, x + 4 * u, binY + 12 * u, binW - 8 * u, binH - 12 * u, 4 * u);
        c.fill();
        rr(c, x - 2 * u, binY, binW + 4 * u, 16 * u, 4 * u);
        c.fill();
        c.strokeStyle = '#0c3616'; c.lineWidth = 1.6; c.stroke();
      } else if (edition === 'santa') {
        // Festive velvet gift sack / sleigh chest with gold band
        c.fillStyle = '#8e1b28';
        rr(c, x, binY + 4 * u, binW, binH - 4 * u, 8 * u);
        c.fill();
        c.fillStyle = '#f5c74c';
        rr(c, x - 2 * u, binY, binW + 4 * u, 11 * u, 4 * u);
        c.fill();
        c.strokeStyle = '#fff3cf'; c.lineWidth = 1.2; c.stroke();
      } else if (edition === 'pinata') {
        // Colorful fiesta basket
        c.fillStyle = '#4c1c5e';
        rr(c, x, binY, binW, binH, 7 * u);
        c.fill();
        const bCols = ['#ff5964', '#ffe047', '#38d9a9', '#6ecbff'];
        for (let t = 0; t < 4; t++) {
          c.fillStyle = bCols[(t + i) % bCols.length];
          c.fillRect(x + (binW / 4) * t, binY, binW / 4, 8 * u);
        }
      } else if (edition === 'spiderman') {
        // Web-net tech pod with navy/crimson frame
        c.fillStyle = '#151f42';
        rr(c, x, binY, binW, binH, 6 * u);
        c.fill();
        c.strokeStyle = '#e02c40'; c.lineWidth = 1.8; c.stroke();
      } else if (edition === 'martial') {
        // Dojo lacquered cedar crate with black belt band
        c.fillStyle = '#4a2e1a';
        rr(c, x, binY, binW, binH, 5 * u);
        c.fill();
        c.fillStyle = '#18181f';
        c.fillRect(x, binY + binH * 0.25, binW, 6 * u);
        c.strokeStyle = '#c89658'; c.lineWidth = 1.5; rr(c, x, binY, binW, binH, 5 * u); c.stroke();
      } else if (edition === 'plush') {
        // Soft pastel tufted cushion basket
        c.fillStyle = '#432e60';
        rr(c, x, binY, binW, binH, 10 * u);
        c.fill();
        c.strokeStyle = '#ff9ec8'; c.lineWidth = 1.8; c.stroke();
      } else {
        metal(c, x, binY, binW, binH, true, 6 * u);
      }

      // Hopper top receiving mouth + spring damper flap
      c.fillStyle = '#06111b';
      rr(c, x + 5 * u, binY + 4 * u, binW - 10 * u, binH * 0.25, 3 * u);
      c.fill();
      c.strokeStyle = rgba(col, 0.55 + flash * 0.45);
      c.lineWidth = (1.6 + flash * 1.4);
      c.stroke();

      if (flash > 0.05) {
        c.save();
        c.shadowColor = col;
        c.shadowBlur = 14 * flash;
        c.strokeStyle = col;
        rr(c, x + 1, binY + 1, binW - 2, binH - 2, 6 * u);
        c.stroke();
        c.restore();
      }

      // Mini stacked blocks visible inside hopper inspection window
      const fillSlots = Math.min(8, count);
      if (fillSlots > 0) {
        const sw = (binW - 16 * u) / 8;
        for (let s = 0; s < fillSlots; s++) {
          c.fillStyle = i < n ? rgba(col, 0.85) : rgba(cfg.colors[s % n], 0.85);
          rr(c, x + 8 * u + s * sw, binY + 7 * u, Math.max(3, sw - 2), binH * 0.18, 1.5);
          c.fill();
        }
      }

      // Color accent bar, label & digital 2-digit counter
      c.fillStyle = col;
      rr(c, x + 2 * u, binY + binH * 0.34, 3.5 * u, binH * 0.52, 1.5);
      c.fill();

      c.fillStyle = '#e1ecf6';
      c.textAlign = 'center';
      const labelPx = Math.max(7, Math.min(11.5 * u, binW * 0.1));
      c.font = `800 ${labelPx}px Manrope, sans-serif`;
      c.fillText(i < n ? cfg.laneNames[i].toUpperCase() : 'COMBINADOS', x + binW / 2, binY + binH * 0.52);

      c.fillStyle = col;
      c.font = `700 ${Math.max(small ? 10 : 13, Math.min(22 * u, binH * 0.29))}px monospace`;
      c.fillText(String(count).padStart(2, '0'), x + binW / 2, binY + binH * 0.84);

      bolt(c, x + 6 * u, binY + binH - 5 * u, 1.8 * u);
      bolt(c, x + binW - 6 * u, binY + binH - 5 * u, 1.8 * u);
      c.restore();
    }

    // ── 4. HEAVY OVERHEAD PNEUMATIC PISTONS & AIR MANIFOLD ──────────────────────────
    const actuatorCount=n+(cfg.combinedPiston?1:0);
    const step = n === 2 ? Math.min(54 * u, boxSize * 0.62) : Math.min(38 * u, boxSize * 0.38);
    const manifoldStart = hit - ((actuatorCount - 1) * step) / 2;
    const bodyW = Math.min((n === 2 ? 36 : 26) * u, step * 0.8);
    const bodyH = Math.max(small ? 30 : 48, Math.min(94 * u, (center - beltH / 2 - topPad) * 0.62));
    const headY = Math.max(topPad + 6 * u, center - beltH / 2 - depthH - bodyH - 24 * u);

    // Overhead structural bridge beam + themed gauge
    const bridgeW = (actuatorCount - 1) * step + bodyW * 2.1;
    const bridgeX = hit - bridgeW / 2;
    if (headY > 18) {
      if (edition !== 'classic') {
        const bridgeCols = {
          spiderman: ['#18244a', '#e62e3d'],
          mario: ['#8e4822', '#ffd45c'],
          pinata: ['#581d66', '#ffe047'],
          santa: ['#8c1e2a', '#ffffff'],
          martial: ['#52321c', '#1c1816'],
          plush: ['#4a3266', '#ff9ec8']
        }[edition] || wt(edition, 'bridge') || ['#283a4a', '#72e7f4'];
        c.fillStyle = bridgeCols[0];
        rr(c, bridgeX, headY - 16 * u, bridgeW, 12 * u, 4 * u);
        c.fill();
        c.strokeStyle = bridgeCols[1];
        c.lineWidth = 1.6;
        c.stroke();
      } else {
        metal(c, bridgeX, headY - 16 * u, bridgeW, 12 * u, true, 4 * u);
        // Analog air pressure dial
        if (!small) {
          const gx = bridgeX - 13 * u, gy = headY - 10 * u, gr = 8.5 * u;
          c.fillStyle = '#0c1824';
          c.beginPath();
          c.arc(gx, gy, gr, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = '#92aec2';
          c.lineWidth = 1.5;
          c.stroke();
          const activeCount = pistons.filter(Boolean).length+Number(cfg.combinedPiston&&combinedPistonState);
          const needleA = -0.8 + (activeCount ? -0.45 : 0) + beatPulse * 0.12;
          c.strokeStyle = '#ff6b7d';
          c.lineWidth = 1.3;
          c.beginPath();
          c.moveTo(gx, gy);
          c.lineTo(gx + Math.cos(needleA) * gr * 0.75, gy + Math.sin(needleA) * gr * 0.75);
          c.stroke();
        }
      }
    }

    const pistonStrokes = [];
    for (let i = 0; i < actuatorCount; i++) {
      const isCombined=i===n,armColor=isCombined?'#9bd4f5':cfg.colors[i],armOn=isCombined?combinedPistonState:pistons[i];
      const x = manifoldStart + i * step;
      let age = 2;
      if (game) {
        for (let e = game.events.length - 1; e >= Math.max(0, game.events.length - 20); e--) {
          const event = game.events[e];
          if (event.type === 'hit' && (isCombined?event.gesture==='pair':event.lanes?.includes(i)&&(!cfg.combinedPiston||event.gesture!=='pair'))) {
            age = (time - event.at) / 360;
            break;
          }
        }
      }
      // Fast explosive extension (0..0.22) + cushioned retraction (0.22..1.0)
      const animStroke = motion && age >= 0 && age < 1
        ? (age < 0.22 ? Math.sin((age / 0.22) * (Math.PI / 2)) : Math.pow(1 - (age - 0.22) / 0.78, 1.7))
        : 0;
      const stroke = (isCombined?combinedPistonPosition:pistonPositions[i]) ?? (armOn ? 1 : animStroke);
      pistonStrokes.push({ x, stroke, age, col: armColor });

      const targetTrack = isCombined?clapY:handY[i];
      const targetReach = targetTrack - (headY + bodyH) + 6 * u;
      const ext = 14 * u + stroke * Math.max(22 * u, targetReach - 14 * u);
      const tipY = headY + bodyH + ext;
      const shoeW = bodyW * 1.28, shoeH = Math.max(6, 9.5 * u), shoeY = tipY - 2 * u;
      const ledOn = game ? Boolean(armOn) : stroke > 0.35;

      if (edition === 'classic') {
        // Curved colored polyurethane air hose from manifold to cylinder port
        c.strokeStyle = rgba(armColor, armOn || stroke > 0.2 ? 0.95 : 0.48);
        c.lineWidth = Math.max(2, 3 * u);
        c.beginPath();
        c.moveTo(x - bodyW * 0.22, headY - 4 * u);
        c.bezierCurveTo(x - bodyW * 0.5, headY - 11 * u, x + bodyW * 0.2, headY - 12 * u, x, headY);
        c.stroke();

        // Chrome piston rod + specular highlight
        const rodW = Math.max(4, bodyW * 0.28);
        const rodGrad = c.createLinearGradient(x - rodW / 2, 0, x + rodW / 2, 0);
        rodGrad.addColorStop(0, '#738899');
        rodGrad.addColorStop(0.38, '#f5fbff');
        rodGrad.addColorStop(0.7, '#9cb0bf');
        rodGrad.addColorStop(1, '#4c6070');
        c.fillStyle = rodGrad;
        c.fillRect(x - rodW / 2, headY + bodyH, rodW, ext);

        // Rubberized hazard pusher shoe at rod tip
        metal(c, x - shoeW / 2, shoeY, shoeW, shoeH, true, 2.5 * u);
        c.fillStyle = armColor;
        c.fillRect(x - shoeW / 2 + 2, shoeY + shoeH - 2.5 * u, shoeW - 4, 2.2 * u);

        // Extruded anodized pneumatic cylinder barrel + end caps + tie-rods
        metal(c, x - bodyW / 2, headY, bodyW, bodyH, true, 4 * u);
        metal(c, x - bodyW * 0.54, headY, bodyW * 1.08, 6.5 * u, false, 2 * u);
        metal(c, x - bodyW * 0.54, headY + bodyH - 6 * u, bodyW * 1.08, 6 * u, false, 2 * u);
        c.strokeStyle = 'rgba(186, 210, 228, 0.35)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x - bodyW * 0.34, headY + 6 * u);
        c.lineTo(x - bodyW * 0.34, headY + bodyH - 6 * u);
        c.moveTo(x + bodyW * 0.34, headY + 6 * u);
        c.lineTo(x + bodyW * 0.34, headY + bodyH - 6 * u);
        c.stroke();

        // Color ID collar & live 24V PLC Solenoid LED (%Q0.x)
        c.fillStyle = armColor;
        rr(c, x - bodyW / 2 + 3 * u, headY + 9 * u, bodyW - 6 * u, 7 * u, 2);
        c.fill();

        c.save();
        c.fillStyle = ledOn ? armColor : '#1c3040';
        if (ledOn) { c.shadowColor = armColor; c.shadowBlur = 10; }
        c.beginPath();
        c.arc(x, headY + bodyH * 0.56, Math.max(2.2, 3.2 * u), 0, Math.PI * 2);
        c.fill();
        c.restore();
      } else if (edition === 'spiderman') {
        // AD-HOC: Lanzatelarañas Mecánico (torreta roja/azul + telaraña trenzada + red de captura)
        c.fillStyle = '#18244a';
        rr(c, x - bodyW * 0.48, headY, bodyW * 0.96, bodyH * 0.85, 5 * u);
        c.fill();
        c.strokeStyle = armColor; c.lineWidth = 1.5; c.stroke();
        // Nozzle & web cord
        c.fillStyle = '#e0283a';
        rr(c, x - bodyW * 0.28, headY + bodyH * 0.65, bodyW * 0.56, bodyH * 0.35, 3 * u);
        c.fill();
        // Braided white web line
        c.strokeStyle = '#f8fcff';
        c.lineWidth = Math.max(2, 2.6 * u);
        c.beginPath(); c.moveTo(x - 1.5 * u, headY + bodyH); c.lineTo(x - 1.5 * u, tipY); c.stroke();
        c.beginPath(); c.moveTo(x + 1.5 * u, headY + bodyH); c.lineTo(x + 1.5 * u, tipY); c.stroke();
        // Spider catch web at tip
        const netR = shoeW * 0.52;
        c.strokeStyle = ledOn ? '#ffffff' : 'rgba(240, 248, 255, 0.78)';
        c.lineWidth = 1.6;
        c.beginPath(); c.ellipse(x, tipY, netR, netR * 0.45, 0, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.moveTo(x - netR, tipY); c.lineTo(x + netR, tipY); c.stroke();
      } else if (edition === 'mario') {
        // AD-HOC: Bloque [ ! ] con resorte dorado y puño blanco de salto
        c.fillStyle = '#f5b822';
        rr(c, x - bodyW * 0.52, headY, bodyW * 1.04, bodyH * 0.82, 4 * u);
        c.fill();
        c.strokeStyle = '#5c3404'; c.lineWidth = 1.6; c.stroke();
        c.fillStyle = armColor;
        rr(c, x - bodyW * 0.32, headY + 6 * u, bodyW * 0.64, 5 * u, 2);
        c.fill();
        // Zigzag gold coil spring down to tipY
        c.strokeStyle = '#ffe047';
        c.lineWidth = Math.max(2, 2.4 * u);
        c.beginPath();
        const coils = 5;
        for (let k = 0; k <= coils; k++) {
          const sx = x + (k === 0 || k === coils ? 0 : (k % 2 ? -bodyW * 0.25 : bodyW * 0.25));
          const sy = headY + bodyH * 0.82 + ((tipY - (headY + bodyH * 0.82)) * k) / coils;
          if (k === 0) c.moveTo(sx, sy); else c.lineTo(sx, sy);
        }
        c.stroke();
        // White Mario jump glove / gold star bumper
        c.fillStyle = '#ffffff';
        c.strokeStyle = '#9bb0ca';
        c.lineWidth = 1.4;
        rr(c, x - shoeW * 0.42, tipY - 3 * u, shoeW * 0.84, shoeH * 1.2, 5 * u);
        c.fill(); c.stroke();
      } else if (edition === 'pinata') {
        // AD-HOC: Soporte festivo con palo de piñata rayado y listones de colores
        c.fillStyle = '#581d66';
        rr(c, x - bodyW * 0.45, headY, bodyW * 0.90, bodyH * 0.78, 5 * u);
        c.fill();
        c.strokeStyle = '#ffe047'; c.lineWidth = 1.4; c.stroke();
        // Wooden striped piñata stick descending
        const stickW = Math.max(5, bodyW * 0.34);
        c.fillStyle = '#d99b52';
        c.fillRect(x - stickW / 2, headY + bodyH * 0.78, stickW, ext + bodyH * 0.22);
        c.fillStyle = armColor;
        for (let sy = headY + bodyH; sy < tipY - 4 * u; sy += 9 * u) {
          c.fillRect(x - stickW / 2, sy, stickW, 4 * u);
        }
        // Colorful crepe pom-pom mallet head
        c.fillStyle = armColor;
        c.beginPath(); c.arc(x, tipY, shoeH * 0.72, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#fff5d6'; c.lineWidth = 1.5; c.stroke();
      } else if (edition === 'santa') {
        // AD-HOC: Mecanismo de bastón de caramelo + cascabel dorado gigante
        c.fillStyle = '#286842';
        rr(c, x - bodyW * 0.46, headY, bodyW * 0.92, bodyH * 0.82, 5 * u);
        c.fill();
        c.strokeStyle = '#ffffff'; c.lineWidth = 1.4; c.stroke();
        // Candy-cane striped rod
        const caneW = Math.max(5, bodyW * 0.30);
        c.fillStyle = '#ffffff';
        c.fillRect(x - caneW / 2, headY + bodyH * 0.82, caneW, ext + bodyH * 0.18);
        c.fillStyle = '#e0283c';
        for (let sy = headY + bodyH * 0.9; sy < tipY - 3 * u; sy += 8 * u) {
          c.fillRect(x - caneW / 2, sy, caneW, 4 * u);
        }
        // Golden jingle bell at bottom
        c.fillStyle = '#f5c74c';
        c.beginPath(); c.arc(x, tipY, shoeH * 0.76, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#8c5f08'; c.lineWidth = 1.3; c.stroke();
        c.fillStyle = '#5c3c04';
        c.beginPath(); c.arc(x, tipY + shoeH * 0.25, 2 * u, 0, Math.PI * 2); c.fill();
      } else if (edition === 'martial') {
        // AD-HOC: Brazo Makiwara de Dojo con guante acolchado de impacto
        c.fillStyle = '#52321c';
        rr(c, x - bodyW * 0.48, headY, bodyW * 0.96, bodyH * 0.84, 3 * u);
        c.fill();
        c.strokeStyle = '#d4a36a'; c.lineWidth = 1.4; c.stroke();
        // Wrapped bamboo striking shaft
        const shW = Math.max(5, bodyW * 0.30);
        c.fillStyle = '#c89b54';
        c.fillRect(x - shW / 2, headY + bodyH * 0.84, shW, ext + bodyH * 0.16);
        c.fillStyle = '#f4f6fa';
        rr(c, x - shoeW * 0.38, tipY - shoeH * 0.5, shoeW * 0.76, shoeH * 1.15, 6 * u);
        c.fill();
        c.fillStyle = armColor;
        c.fillRect(x - shoeW * 0.36, tipY - shoeH * 0.5, shoeW * 0.72, 3 * u);
      } else if (W()?.has(edition)) {
        W().piston(edition, c, { x, headY, bodyW, bodyH, ext, tipY, shoeW, shoeH, armColor, ledOn, u, stroke });
      } else if (edition === 'plush') {
        // AD-HOC: Nube pastel superior con bracito y patita kawaii de gato!
        c.fillStyle = '#ffd9ee';
        c.beginPath(); c.arc(x - bodyW * 0.22, headY + bodyH * 0.5, bodyW * 0.32, 0, Math.PI * 2);
        c.arc(x + bodyW * 0.22, headY + bodyH * 0.5, bodyW * 0.32, 0, Math.PI * 2);
        c.arc(x, headY + bodyH * 0.35, bodyW * 0.38, 0, Math.PI * 2); c.fill();
        // Plush arm
        const pawW = Math.max(6, bodyW * 0.34);
        c.fillStyle = '#ffe8f5';
        c.fillRect(x - pawW / 2, headY + bodyH * 0.68, pawW, ext + bodyH * 0.32);
        // Cute cat paw pad at tipY
        c.fillStyle = '#fff5fb';
        c.strokeStyle = '#c988ad';
        c.lineWidth = 1.3;
        c.beginPath(); c.ellipse(x, tipY, shoeW * 0.42, shoeH * 0.68, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#ff85b3';
        c.beginPath(); c.ellipse(x, tipY + 1 * u, shoeW * 0.18, shoeH * 0.28, 0, 0, Math.PI * 2); c.fill();
      }

      if (!small && headY > 24) {
        c.fillStyle = ledOn ? armColor : '#8da9bc';
        c.font = `700 ${Math.max(8, Math.round(8.5 * u))}px monospace`;
        c.textAlign = 'center';
        c.fillText(isCombined?'PC':`P${i + 1}`, x, headY - 20 * u);
      }

      // Compressed-air exhaust mist puffs / themed impact sparks on actuation
      if (motion && age >= 0 && age < 0.55) {
        const puffK = age / 0.55;
        c.save();
        c.globalAlpha = (1 - puffK) * 0.56;
        c.fillStyle = edition === 'classic' ? '#d9f4ff' : armColor;
        for (const dir of [-1, 1]) {
          c.beginPath();
          c.arc(x + dir * (bodyW * 0.6 + puffK * 16 * u), headY + bodyH - 4 * u - puffK * 7 * u, (3 + puffK * 6) * u, 0, Math.PI * 2);
          c.fill();
        }
        c.strokeStyle = armColor;
        c.lineWidth = 2 * (1 - puffK);
        c.beginPath();
        c.ellipse(x, shoeY + shoeH, (10 + puffK * 26) * u, (4 + puffK * 9) * u, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
    }

    // ── 5. INCOMING & CLASSIFIED CRATES ON THE CONVEYOR ─────────────────────────────
    const gateW = Math.max(44 * u, boxSize * 0.68);
    let curtainFlex = 0;
    const previewActiveLanes = new Set();

    for (const note of notes || []) {
      // Missed notes are rendered continuously by the Jam & Accumulation subsystem below so they never vanish or double-render!
      if (note.status === 'miss') continue;

      let x = hit + ((time - note.at) / travel) * (hit - left);
      for(const part of objectParts(note,handY,clapY)) {
      const targetTrackY=part.y;
      let y = targetTrackY - 2 * u, angle = 0, alpha = 1, scanOffset = null;

      if (note.status === 'hit') {
        const age = (time - (note.judgedAt ?? note.at)) / 720;
        if (age < 0 || age > 1.05) continue;
        const k = Math.max(0, Math.min(1, age));
        const ease = 1 - Math.pow(1 - k, 2.2);
        const bin = part.combined ? n : part.lanes[0];
        const targetX = binStart + bin * (binW + gap) + binW / 2;
        const targetY = binY + binH * 0.16;
        x = hit + (targetX - hit) * ease;
        y = targetTrackY + (targetY - targetTrackY) * Math.pow(k, 1.35) - 22 * u * Math.sin(Math.PI * k);
        angle = (bin % 2 ? 1 : -1) * Math.sin(Math.PI * k) * 0.16;
        alpha = k > 0.84 ? Math.max(0, (1 - k) / 0.16) : 1;
      } else {
        if (x < left - boxSize || x > right + boxSize) continue;
        // Subtle roller micro-vibration while riding belt
        if (motion) y += Math.sin((x / Math.max(14, 24 * u)) * Math.PI * 2) * 0.8 * u;
        // Flex left entry strip curtain when crate emerges
        const distFromEntry = x - (left + 14 * u);
        if (distFromEntry > -boxSize * 0.5 && distFromEntry < boxSize * 0.7) {
          curtainFlex = Math.max(curtainFlex, 1 - Math.abs(distFromEntry) / (boxSize * 0.7));
        }
        // Optical laser line intersection coordinate on the crate!
        if (Math.abs(x - hit) <= boxSize * 0.55) {
          scanOffset = hit - x;
          if (!game) note.lanes.forEach(l => previewActiveLanes.add(l));
        }
      }

      if(note.status==='hit'&&motion&&cfg.effects){
        const age=(time-(note.judgedAt??note.at))/720,col=part.combined?cfg.detectorColor:cfg.colors[part.lanes[0]];
        c.save();c.globalCompositeOperation='lighter';c.strokeStyle=rgba(col,Math.max(0,.42*(1-age)));c.lineWidth=3*u;c.beginPath();c.moveTo(hit,targetTrackY);c.quadraticCurveTo((hit+x)/2,Math.min(y,targetTrackY)-28*u,x,y);c.stroke();c.restore();
      }
      drawSorterObject(c, x, y, boxSize, part, cfg.boxColors, {
        angle,
        alpha,
        scale: u,
        small,
        hideBadge: note.status === 'hit',
        scanOffset,
        detectorColor: cfg.detectorColor,
        trackH,
        players: cfg.players,
        edition: cfg.edition || 'classic',
        pop: cfg.edition === 'mole' ? (note.status === 'pending' ? Math.max(0, Math.min(1, 1 - Math.max(0, hit - x - boxSize * 0.15) / (boxSize * 1.9))) : 1) : undefined,
        dynamic: cfg.edition === 'mole',
        squish: ((cfg.edition === 'plush' || cfg.edition === 'mole') && motion && note.status === 'hit') ? Math.max(0, 1 - (time - (note.judgedAt ?? note.at)) / 240) * 0.55 : 0
      });

      // Lock-on precision reticle when note is approaching the hit threshold
      if (note.status === 'pending' && Math.abs(x - hit) <= boxSize * 0.95) {
        const lockNorm = Math.min(1, Math.abs(x - hit) / (boxSize * 0.95));
        const lockSnap = 1 - lockNorm;
        const lockCol = lockSnap > 0.88 ? '#ffffff' : cfg.detectorColor;
        const bW = boxSize * (0.52 + lockNorm * 0.16);
        const bH = boxSize * (0.32 + lockNorm * 0.12);
        const arm = Math.max(4, 7 * u);
        c.save();
        c.strokeStyle = lockCol;
        c.lineWidth = lockSnap > 0.88 ? 2.2 : 1.3;
        if (lockSnap > 0.88) {
          c.shadowColor = lockCol;
          c.shadowBlur = 10;
        }
        for (const [bx, dirX] of [[x - bW, 1], [x + bW, -1]]) {
          for (const [by, dirY] of [[y - bH, 1], [y + bH, -1]]) {
            c.beginPath();
            c.moveTo(bx + dirX * arm, by);
            c.lineTo(bx, by);
            c.lineTo(bx, by + dirY * arm);
            c.stroke();
          }
        }
        c.restore();
      }
      }
    }

    // ── 6. LEFT ENTRY FEEDER TUNNEL / THEMED WORLD PORTAL ───────────────────────────
    const hoodW = Math.max(18, 28 * u), hoodH = beltH + depthH + 18 * u;
    const hoodY = center - beltH / 2 - depthH - 6 * u;
    const sway = motion ? curtainFlex * 11 * u : 0;
    if (edition === 'mario') {
      // Classic Green Warp Pipe Portal!
      const pg = c.createLinearGradient(left - 6 * u, hoodY, left - 6 * u, hoodY + hoodH);
      pg.addColorStop(0, '#1e7834'); pg.addColorStop(0.28, '#54f078'); pg.addColorStop(0.65, '#28a846'); pg.addColorStop(1, '#124d20');
      c.fillStyle = pg;
      rr(c, left - 8 * u, hoodY + 3 * u, hoodW * 0.72, hoodH - 6 * u, 3 * u);
      c.fill();
      rr(c, left + hoodW * 0.56, hoodY - 3 * u, 13 * u, hoodH + 6 * u, 4 * u);
      c.fill();
      c.strokeStyle = '#0c3616'; c.lineWidth = 1.6; c.stroke();
    } else if (edition === 'santa') {
      // Red Brick Chimney topped with fluffy snow
      c.fillStyle = '#8c2824';
      rr(c, left - 6 * u, hoodY, hoodW, hoodH, 4 * u);
      c.fill();
      c.fillStyle = '#ffffff';
      rr(c, left - 8 * u, hoodY - 4 * u, hoodW + 4 * u, 10 * u, 5 * u);
      c.fill();
    } else if (edition === 'pinata') {
      // Festive Fiesta Arch with paper streamers
      c.fillStyle = '#581d66';
      rr(c, left - 6 * u, hoodY, hoodW, hoodH, 5 * u);
      c.fill();
      const fCols = ['#ff5964', '#ffe047', '#38d9a9', '#6ecbff'];
      for (let s = 0; s < 4; s++) {
        c.fillStyle = fCols[s];
        c.fillRect(left + hoodW - 8 * u, hoodY + 6 * u + s * ((hoodH - 12 * u) / 4), 6 * u + sway * 0.5, (hoodH - 16 * u) / 4 - 2);
      }
    } else if (edition === 'martial') {
      // Red/Black Japanese Torii Gate Portal
      c.fillStyle = '#b82424';
      rr(c, left - 6 * u, hoodY + 4 * u, hoodW * 0.85, hoodH - 4 * u, 3 * u);
      c.fill();
      c.fillStyle = '#18181f';
      rr(c, left - 9 * u, hoodY - 3 * u, hoodW + 8 * u, 9 * u, 3 * u);
      c.fill();
    } else if (edition === 'spiderman') {
      // Spider-Portal with glowing blue/red rim and criss-crossing silk web curtain
      c.fillStyle = '#141e44';
      rr(c, left - 6 * u, hoodY, hoodW, hoodH, 5 * u);
      c.fill();
      c.strokeStyle = '#e62e3d'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = 'rgba(248, 252, 255, 0.72)';
      c.lineWidth = 1.4;
      for (let s = 0; s < 4; s++) {
        const sy = hoodY + 8 * u + s * ((hoodH - 14 * u) / 4);
        c.beginPath(); c.moveTo(left + hoodW - 6 * u, sy); c.lineTo(left + hoodW + sway, sy + 6 * u); c.stroke();
      }
    } else if (W()?.has(edition)) {
      W().hood(edition, c, { left, u, hoodY, hoodW, hoodH, sway });
    } else if (edition === 'plush') {
      // Fluffy Pastel Cloud Arch
      c.fillStyle = '#ffe3f3';
      rr(c, left - 6 * u, hoodY, hoodW, hoodH, 10 * u);
      c.fill();
      c.strokeStyle = '#ff9ec8'; c.lineWidth = 1.8; c.stroke();
    } else {
      metal(c, left - 6 * u, hoodY, hoodW, hoodH, true, 4 * u);
      for (let s = 0; s < 4; s++) {
        const sy = hoodY + 8 * u + s * ((hoodH - 14 * u) / 4);
        const sh = (hoodH - 16 * u) / 4 - 1.5;
        c.fillStyle = 'rgba(130, 198, 232, 0.24)';
        c.beginPath();
        c.moveTo(left + hoodW - 8 * u, sy);
        c.quadraticCurveTo(left + hoodW - 6 * u + sway, sy + sh * 0.5, left + hoodW - 8 * u + sway * 1.25, sy + sh);
        c.lineTo(left + hoodW - 11 * u + sway * 0.8, sy + sh);
        c.lineTo(left + hoodW - 11 * u, sy);
        c.closePath();
        c.fill();
      }
    }

    // ── 7. REALISTIC 3D MULTI-SPECTRAL OPTICAL SCANNER GANTRY ───────────────────────
    const scanActive = game ? (detectorIndicators ? detectorIndicators.some(Boolean) : Boolean(game.signals?.['%I1.0'])) : previewActiveLanes.size > 0;
    const activeChannels = Array.from({ length: n }, (_, i) =>
      game ? Boolean(detectorIndicators?.[i] ?? game.signals?.[ PalmDetectorAddr(i) ]) : previewActiveLanes.has(i)
    );
    const activeBeamCol = activeChannels.some(Boolean)
      ? (activeChannels.filter(Boolean).length > 1
          ? mixHex(cfg.colors[activeChannels.indexOf(true)], cfg.colors[activeChannels.lastIndexOf(true)], 0.5)
          : cfg.colors[activeChannels.indexOf(true)])
      : cfg.detectorColor;

    // Volumetric laser fan curtain + sweeping high-speed optical scan ray
    c.save();
    const beamTop = center - beltH / 2 - depthH - 22 * u;
    const beamBot = center + beltH / 2 + 6 * u;
    const cone = c.createLinearGradient(hit, beamTop, hit, beamBot);
    cone.addColorStop(0, rgba(activeBeamCol, scanActive ? 0.42 : 0.16));
    cone.addColorStop(0.5, rgba(activeBeamCol, scanActive ? 0.22 : 0.07));
    cone.addColorStop(1, rgba(activeBeamCol, 0.02));
    c.fillStyle = cone;
    c.beginPath();
    c.moveTo(hit - 8 * u, beamTop);
    c.lineTo(hit + 8 * u, beamTop);
    c.lineTo(hit + gateW / 2, beamBot);
    c.lineTo(hit - gateW / 2, beamBot);
    c.closePath();
    c.fill();

    // Sweeping internal laser ray + precision center crosshair
    const sweepX = motion ? hit + Math.sin(time * 0.011) * (gateW * 0.42) : hit;
    c.strokeStyle = rgba(activeBeamCol, scanActive ? 0.85 : 0.35);
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(hit, beamTop);
    c.lineTo(sweepX, beamBot);
    c.stroke();

    // Laser optics retain their bloom without running a blur filter on the live 4M-pixel surface.
    const ax=hit-gateW/2-40*u,ay=beamTop-30*u,aw=gateW+80*u,ah=beamBot-beamTop+60*u;
    const optics=raster(c,['axis',activeBeamCol,scanActive,u,gateW,beltH,depthH].join('|'),aw,ah,t=>{t.translate(-ax,-ay);((c)=>{
    // Exact center target laser line on belt
    c.strokeStyle = scanActive ? '#ffffff' : rgba(cfg.detectorColor, 0.72);
    c.shadowColor = activeBeamCol;
    c.shadowBlur = scanActive ? 12 : 4;
    c.lineWidth = scanActive ? 2.2 : 1.4;
    c.setLineDash([4 * u, 3 * u]);
    c.beginPath();
    c.moveTo(hit, beamTop + 4 * u);
    c.lineTo(hit, beamBot);
    c.stroke();
    c.setLineDash([]);
    c.shadowBlur = 0;

    // Precision window bracket reticles on upper & lower belt rails
    c.strokeStyle = rgba(activeBeamCol, scanActive ? 0.95 : 0.48);
    c.lineWidth = 1.8;
    const brk = 6 * u;
    for (const [bx, dir] of [[hit - gateW / 2, 1], [hit + gateW / 2, -1]]) {
      c.beginPath();
      c.moveTo(bx + dir * brk, center - beltH / 2 + 2);
      c.lineTo(bx, center - beltH / 2 + 2);
      c.lineTo(bx, center - beltH / 2 + 2 + brk);
      c.moveTo(bx + dir * brk, center + beltH / 2 - 2);
      c.lineTo(bx, center + beltH / 2 - 2);
      c.lineTo(bx, center + beltH / 2 - 2 - brk);
      c.stroke();
    }

    // Precision neon target chevrons pointing directly at the vertical laser axis
    c.fillStyle = scanActive ? '#ffffff' : activeBeamCol;
    c.shadowColor = activeBeamCol;
    c.shadowBlur = scanActive ? 14 : 6;
    // Top rail downward chevron
    c.beginPath();
    c.moveTo(hit - 9 * u, center - beltH / 2 - 13 * u);
    c.lineTo(hit + 9 * u, center - beltH / 2 - 13 * u);
    c.lineTo(hit, center - beltH / 2 - 1.5 * u);
    c.closePath();
    c.fill();
    // Bottom rail upward chevron
    c.beginPath();
    c.moveTo(hit - 9 * u, center + beltH / 2 + 13 * u);
    c.lineTo(hit + 9 * u, center + beltH / 2 + 13 * u);
    c.lineTo(hit, center + beltH / 2 + 1.5 * u);
    c.closePath();
    c.fill();
    })(t);});
    if(optics)c.drawImage(optics,ax,ay,aw,ah);else{
    // Exact center target laser line on belt
    c.strokeStyle = scanActive ? '#ffffff' : rgba(cfg.detectorColor, 0.72);
    c.shadowColor = activeBeamCol;
    c.shadowBlur = scanActive ? 12 : 4;
    c.lineWidth = scanActive ? 2.2 : 1.4;
    c.setLineDash([4 * u, 3 * u]);
    c.beginPath();
    c.moveTo(hit, beamTop + 4 * u);
    c.lineTo(hit, beamBot);
    c.stroke();
    c.setLineDash([]);
    c.shadowBlur = 0;

    // Precision window bracket reticles on upper & lower belt rails
    c.strokeStyle = rgba(activeBeamCol, scanActive ? 0.95 : 0.48);
    c.lineWidth = 1.8;
    const brk = 6 * u;
    for (const [bx, dir] of [[hit - gateW / 2, 1], [hit + gateW / 2, -1]]) {
      c.beginPath();
      c.moveTo(bx + dir * brk, center - beltH / 2 + 2);
      c.lineTo(bx, center - beltH / 2 + 2);
      c.lineTo(bx, center - beltH / 2 + 2 + brk);
      c.moveTo(bx + dir * brk, center + beltH / 2 - 2);
      c.lineTo(bx, center + beltH / 2 - 2);
      c.lineTo(bx, center + beltH / 2 - 2 - brk);
      c.stroke();
    }

    // Precision neon target chevrons pointing directly at the vertical laser axis
    c.fillStyle = scanActive ? '#ffffff' : activeBeamCol;
    c.shadowColor = activeBeamCol;
    c.shadowBlur = scanActive ? 14 : 6;
    // Top rail downward chevron
    c.beginPath();
    c.moveTo(hit - 9 * u, center - beltH / 2 - 13 * u);
    c.lineTo(hit + 9 * u, center - beltH / 2 - 13 * u);
    c.lineTo(hit, center - beltH / 2 - 1.5 * u);
    c.closePath();
    c.fill();
    // Bottom rail upward chevron
    c.beginPath();
    c.moveTo(hit - 9 * u, center + beltH / 2 + 13 * u);
    c.lineTo(hit + 9 * u, center + beltH / 2 + 13 * u);
    c.lineTo(hit, center + beltH / 2 + 1.5 * u);
    c.closePath();
    c.fill();
    }
    c.restore();

    // 3D Optical / Ad-Hoc Edition Scanner Bridge Housing
    const archX = hit + gateW * 0.52;
    const headW = Math.max(66 * u, (n * 13 + 40) * u), headH = Math.max(20, 24 * u);
    const scannerY = center - beltH / 2 - depthH - headH - 10 * u;
    const scannerColors = {
      spiderman: ['#18244a', '#e62e3d', 'ARÁCNIDO'],
      mario: ['#d48814', '#ffe047', 'ESTRELLA'],
      pinata: ['#581d66', '#ff5982', '¡DALE!'],
      santa: ['#8c1e2a', '#ffffff', 'POLAR'],
      martial: ['#4a2e1a', '#ffd45c', 'KIAI'],
      plush: ['#4a3266', '#ff9ec8', 'SQUISH'],
    }[edition] || wt(edition, 'scanner');
    if (scannerColors) {
      c.fillStyle = scannerColors[0];
      rr(c, archX - 5 * u, scannerY + headH * 0.5, 11 * u, beltH + depthH + headH * 0.5 + 22 * u, 3 * u);
      c.fill();
      rr(c, hit - headW / 2, scannerY, headW, headH, 6 * u);
      c.fill();
      c.strokeStyle = scannerColors[1]; c.lineWidth = 1.6; c.stroke();
    } else {
      metal(c, archX - 5 * u, scannerY + headH * 0.5, 11 * u, beltH + depthH + headH * 0.5 + 22 * u, true, 3 * u);
      metal(c, hit - headW / 2, scannerY, headW, headH, true, 5 * u);
    }
    // Optical emitter sapphire lens under scanner hood
    c.fillStyle = scanActive ? activeBeamCol : '#1d4052';
    rr(c, hit - 14 * u, scannerY + headH - 3 * u, 28 * u, 4.5 * u, 2);
    c.fill();

    // OLED recessed status screen + spectral channel lens array (%I0.4..%I0.7)
    c.fillStyle = '#06121c';
    rr(c, hit - headW / 2 + 4 * u, scannerY + 3.5 * u, headW - 8 * u, headH - 8 * u, 3 * u);
    c.fill();
    for (let i = 0; i < n; i++) {
      const lx = hit - headW / 2 + 12 * u + i * 12 * u;
      const ly = scannerY + headH * 0.5;
      const on = activeChannels[i];
      c.save();
      c.fillStyle = on ? cfg.colors[i] : '#1c3344';
      if (on) {
        c.shadowColor = cfg.colors[i];
        c.shadowBlur = 9;
      }
      c.beginPath();
      c.arc(lx, ly, Math.max(2.4, 3.4 * u), 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    if (!small) {
      c.fillStyle = scanActive ? '#8ff7e2' : '#9cc0d6';
      c.font = `700 ${Math.max(7, Math.round(7.8 * u))}px monospace`;
      c.textAlign = 'right';
      const scanIdleLabel = scannerColors ? scannerColors[2] : 'ÓPTICO';
      c.fillText(scanActive ? 'SCAN OK' : scanIdleLabel, hit + headW / 2 - 7 * u, scannerY + headH * 0.62);
    }

    // Localized, color-specific explosions on actual PLC hits. The detector stays readable.
    if(game&&cfg.effects){
      for(const event of game.events.slice(-14)){
        if(event.type!=='hit')continue;const age=time-event.at;if(age<0||age>760)continue;
        for(const part of objectParts(event,handY,clapY)){
          if(motion)impactBurst(c,hit,part.y,age,part.lanes.map(i=>cfg.impactColors?.[i]||cfg.colors[i]),u,{pair:part.combined,combo,compact:tiny,edition});
          else if(age<220){c.save();c.strokeStyle=cfg.colors[part.lanes[0]];c.lineWidth=2; c.beginPath();c.ellipse(hit,part.y,boxSize*.6,trackH*.42,0,0,Math.PI*2);c.stroke();c.restore();}
        }
      }
    }
    if (fx && cfg.effects) { try { root.PalmBeatFX.hits(c, fx); } catch (error) { fx = null; fxFault.add(c); root.console?.warn?.('Palm Beat FX disabled:', error?.message || error); } }

    // Floating Judgement Rating Badge over the Optical Scanner (e.g. ¡PERFECTO!, ¡BIEN!)
    const vAge = verdict ? (wall - verdict.at) / 550 : 2;
    if (verdict && vAge >= 0 && vAge < 1) {
      const vK = Math.max(0, Math.min(1, vAge));
      const vY = center - beltH / 2 - 16 * u - vK * 38 * u;
      const vScale = 1 + Math.sin(vK * Math.PI) * 0.22;
      const vAlpha = vK > 0.8 ? (1 - vK) / 0.2 : 1;
      c.save();
      c.translate(hit, vY);
      c.scale(vScale, vScale);
      c.globalAlpha = vAlpha;
      const vCol = verdict.color || '#49dda5';
      const vFontPx = Math.max(11, Math.round(14 * u));
      c.font = `800 ${vFontPx}px Manrope, sans-serif`;
      const vTw = c.measureText(verdict.text).width;
      const vBw = Math.min(w-24,vTw + 24 * u), vBh = Math.max(22, 25 * u);
      c.shadowColor = vCol;
      c.shadowBlur = 16;
      rr(c, -vBw / 2, -vBh / 2, vBw, vBh, vBh / 2);
      c.fillStyle = '#081422ee';
      c.fill();
      c.strokeStyle = vCol;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(verdict.text, 0, 0.5);
      if (combo >= 2) {
        c.font = `700 ${Math.max(8.5, Math.round(10 * u))}px monospace`;
        c.fillStyle = vCol;
        c.fillText(`${combo}x COMBO`, 0, vBh * 0.78);
      }
      if(Number.isFinite(verdict.responseMs)){const ms=Math.round(verdict.responseMs);c.font=`600 ${Math.max(8,9*u)}px monospace`;c.fillStyle='#dcecf5';c.fillText(Math.abs(ms)<15?'EN EL PULSO':`${Math.abs(ms)} ms ${ms<0?'ANTES':'DESPUÉS'}`,0,vBh*1.55);}
      c.restore();
    }

    // ── 7B. LIVE ANIMATED OPERATOR HANDS (PALMAS EN MESA Y APLAUDIENDO) ───────────
    let upcomingNote = null;
    if (notes) {
      for (const nt of notes) {
        if (nt.status === 'pending' && nt.at > time && nt.at - time < 250) {
          upcomingNote = { lanes: nt.lanes, gesture: nt.gesture, timeToHit: nt.at - time };
          break;
        }
      }
    }

    let recentHit = null;
    if (game) {
      for (let e = game.events.length - 1; e >= Math.max(0, game.events.length - 12); e--) {
        const ev = game.events[e];
        if (ev.type === 'hit') {
          const age = (time - ev.at) / 1000;
          if (age >= 0 && age < .45) {
            recentHit = { age, lanes: ev.lanes, gesture: ev.gesture };
            break;
          }
        }
      }
    }

    drawAnimatedOperatorHands(c, hit, handsDeskY, u, {
      time,
      motion,
      gloveIndicators,
      hapticIndicators,
      recentHit,
      upcomingNote,
      cfg,
    }, { span, left, right });

    // ── 8. END-OF-LINE ACCUMULATION, RETENTION BULKHEAD & PROGRESSIVE CRUSHING ──────
    const loss=game?.lossProgress?.();
    const maxLives = Math.max(1, loss?.limit || game?.level?.lives || level?.lives || cfg.levels?.[0]?.lives || 5);
    const jams = game?.jammedBoxes || [];
    const totalMisses = loss?.used ?? game?.stats?.misses ?? 0;
    const fillRatio = Math.min(1, totalMisses / maxLives);

    const bayLeft = jamStart;
    const bayRight = bulkheadX - 6 * u;
    const bayW = Math.max(boxSize * 0.9, bayRight - bayLeft);

    // Separate jammed boxes currently sliding down the belt vs already wedged in the crush pile!
    const arrived = [];
    const sliding = [];
    for (let k = 0; k < jams.length; k++) {
      const j = jams[k];
      if(j.empty)continue;
      const startX = j.empty
        ? hit
        : Math.max(left + 12 * u, Math.min(bayRight - 10 * u, hit + ((j.judgedAt - j.noteAt) / travel) * (hit - left)));
      // Current target front of stack
      const estPileW = Math.min(bayW * 0.88, k * boxSize * 0.38);
      const targetX = Math.max(bayLeft + boxSize * 0.25, bayRight - estPileW - boxSize * 0.3);
      const travelDuration = Math.max(130, (targetX - startX) / Math.max(0.18, beltPxPerMs * 1.25));
      const elapsed = time - j.judgedAt;
      if (elapsed < travelDuration && game?.state !== 'gameover') {
        const prog = Math.max(0, Math.min(1, elapsed / travelDuration));
        sliding.push({ j, x: startX + (targetX - startX) * prog, prog });
      } else {
        arrived.push({ j, impactAge: elapsed - travelDuration });
      }
    }

    // Impact shockwave whenever a new box slams into the arrived pile!
    let newestImpact = 0;
    for (const item of arrived) {
      if (item.impactAge >= 0 && item.impactAge < 340) {
        newestImpact = Math.max(newestImpact, 1 - item.impactAge / 340);
      }
    }
    const impactSqueeze = motion ? Math.sin(newestImpact * Math.PI) * 0.16 : 0;

    // Draw sliding missed barrels on their way to crash into the pile
    for (const s of sliding) {
      for(const part of objectParts(s.j,handY,clapY)) {
      const targetTrackY=part.y;
      drawSorterObject(c, s.x, targetTrackY - 2 * u, boxSize * 0.92, part, cfg.boxColors, {
        scale: u,
        small: true,
        hideBadge: true,
        trackH,
        players: cfg.players,
        edition: cfg.edition || 'classic',
      });
      // A short reject stamp, never a persistent red frame around a future target.
      c.save();c.strokeStyle=rgba(cfg.errorColor,.65);c.lineWidth=1.5;
      const sy=targetTrackY-2*u;c.beginPath();c.moveTo(s.x-4*u,sy-4*u);c.lineTo(s.x+4*u,sy+4*u);c.moveTo(s.x+4*u,sy-4*u);c.lineTo(s.x-4*u,sy+4*u);c.stroke();c.restore();
      }
    }

    // Draw accumulated & progressively crushed pile ("se va a apachurrando todo")!
    if (arrived.length > 0) {
      const baseW = Math.min(boxSize * 0.54, trackH * 1.15), baseH = Math.min(boxSize * 0.65, trackH * 0.88);
      const pressure = Math.min(1, Math.max(arrived.length / maxLives, arrived.length / 6));
      // Split into bottom tier (against belt) and buckled upper tier if pile overflows bay width
      const maxPerRow = Math.max(2, Math.floor(bayW / (baseW * 0.42)));
      const bottomRow = arrived.slice(0, maxPerRow);
      const upperRow = arrived.slice(maxPerRow);

      // Friction smoke/dust & belt-grinding micro-jitter under trapped boxes
      const grindJitter = motion && game?.state === 'playing' ? Math.sin(time * 0.045) * (0.8 + pressure * 1.6) * u : 0;

      // Calculate compressed widths so bottomRow packs flush from `bayRight` leftwards!
      let cursorX = bayRight + impactSqueeze * 6 * u;
      for (let idx = 0; idx < bottomRow.length; idx++) {
        const depthPressure = (bottomRow.length - 1 - idx) / Math.max(1, bottomRow.length);
        // Boxes pinned earliest against the steel bulkhead get squashed the most!
        const rawCrush = Math.min(0.66, 0.12 + pressure * 0.36 + depthPressure * 0.18 + impactSqueeze);
        // Ensure all bottomRow boxes fit inside bayW by tightening compression when full
        const fitCrush = Math.max(rawCrush, 1 - bayW / Math.max(1, bottomRow.length * baseW * 0.95));
        const crush = Math.max(0.1, Math.min(0.68, fitCrush));
        const effW = Math.max(12, baseW * (1 - crush * 0.62));
        const cx = cursorX - effW * 0.5 + grindJitter * (idx % 2 ? 1 : -1);
        const buckleY = center - 2 * u - (idx % 2 === 1 && bottomRow.length >= 3 ? crush * 8 * u : 0);
        const tilt = ((idx % 2 ? 1 : -1) * (0.05 + crush * 0.22));
        drawCrushedCrate(c, cx, buckleY, baseW, baseH, bottomRow[idx].j, cfg.boxColors, crush, tilt, edition);
        cursorX -= effW * 0.88;
      }

      // Second buckled tier climbing on top when many boxes accumulate!
      let topCursorX = bayRight - baseW * 0.22;
      for (let idx = 0; idx < upperRow.length; idx++) {
        const crush = Math.min(0.65, 0.3 + pressure * 0.28 + impactSqueeze);
        const effW = Math.max(12, baseW * (1 - crush * 0.62));
        const cx = Math.max(bayLeft + effW * 0.5, topCursorX - effW * 0.5);
        const cy = center - baseH * 0.78 - (idx % 2) * 5 * u;
        const tilt = (idx % 2 ? -1 : 1) * (0.18 + crush * 0.2);
        drawCrushedCrate(c, cx, cy, baseW * 0.9, baseH * 0.9, upperRow[idx].j, cfg.boxColors, crush, tilt, edition);
        topCursorX -= effW * 0.82;
      }

      // Grinding friction dust & impact crunch sparks
      if (motion && (arrived.length >= 2 || newestImpact > 0.05)) {
        c.save();
        const dustCount = newestImpact > 0.1 ? 6 : 3;
        for (let d = 0; d < dustCount; d++) {
          const phase = ((time * 0.003 + d * 0.37) % 1);
          const dx = bayRight - (d % Math.max(1, bottomRow.length)) * (boxSize * 0.32) - phase * 12 * u;
          const dy = center + beltH * 0.32 - phase * 18 * u;
          c.globalAlpha = (1 - phase) * (0.28 + newestImpact * 0.45);
          c.fillStyle = newestImpact > 0.2 && d % 2 === 0 ? '#ffd45c' : '#9fb6c8';
          c.beginPath();
          c.arc(dx, dy, (2 + phase * 4.5) * u, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }
    }

    // Heavy Hydraulic End-Stop Bulkhead Wall + Pressure Springs + Beacon + Capacity Gauge
    const springCompress = (fillRatio * 4 + impactSqueeze * 12) * u;
    const wallX = bulkheadX + springCompress * 0.35;
    const wallTop = center - beltH * 0.82, wallH = beltH * 1.56, wallW = Math.max(14, 20 * u);

    if (edition !== 'classic') {
      const wallCol = { spiderman: '#1c264f', mario: '#a84a28', pinata: '#682078', santa: '#8c1e2a', martial: '#52321c', plush: '#4a3266' }[edition] || wt(edition, 'wall')?.[0];
      const trimCol = { spiderman: '#e62e3d', mario: '#ffd45c', pinata: '#ffe047', santa: '#ffffff', martial: '#d4a36a', plush: '#ff9ec8' }[edition] || wt(edition, 'wall')?.[1];
      c.fillStyle = wallCol;
      rr(c, wallX - 5 * u, center - beltH * 0.55, 6 * u, beltH * 1.1, 2);
      c.fill();
      rr(c, wallX, wallTop, wallW, wallH, 4 * u);
      c.fill();
      c.strokeStyle = trimCol; c.lineWidth = 1.4; c.stroke();
    } else {
      // Hydraulic shock absorber rods behind bumper plate
      metal(c, wallX - 8 * u + springCompress * 0.4, center - beltH * 0.32, 9 * u, 7 * u, false, 1.5);
      metal(c, wallX - 8 * u + springCompress * 0.4, center + beltH * 0.16, 9 * u, 7 * u, false, 1.5);
      // Hazard bumper plate facing the boxes
      hazardStrip(c, wallX - 5 * u, center - beltH * 0.55, 5.5 * u, beltH * 1.1, 2);
      // Main steel bulkhead tower
      metal(c, wallX, wallTop, wallW, wallH, true, 4 * u);
    }

    // Segmented vertical jam pressure bar embedded in bulkhead tower
    const barX = wallX + 4 * u, barY = wallTop + 8 * u, barW = wallW - 8 * u, barH = wallH - 16 * u;
    c.fillStyle = '#071019';
    rr(c, barX, barY, barW, barH, 2);
    c.fill();
    const fillH = barH * fillRatio;
    if (fillH > 0.5) {
      const barCol = fillRatio >= 0.8 ? '#ff4d63' : fillRatio >= 0.45 ? '#ffb347' : '#ffd45c';
      c.fillStyle = barCol;
      rr(c, barX + 1, barY + barH - fillH, Math.max(2, barW - 2), fillH, 1.5);
      c.fill();
    }

    // Industrial Warning Beacon on top of Bulkhead (< 2 Hz gentle pulse, safe & reduced-motion aware)
    const beaconR = Math.max(4, 6 * u), beaconX = wallX + wallW / 2, beaconY = wallTop - beaconR;
    const danger = totalMisses > 0 && (maxLives - totalMisses <= 1 || fillRatio >= 0.65);
    const beaconPulse = totalMisses === 0 ? 0 : motion ? 0.55 + 0.45 * Math.sin(time * (danger ? 0.01 : 0.005)) : 0.9;
    c.save();
    c.fillStyle = totalMisses === 0 ? '#243848' : danger ? '#ff4d63' : '#ffae42';
    if (beaconPulse > 0) {
      c.shadowColor = danger ? '#ff4d63' : '#ffae42';
      c.shadowBlur = 14 * beaconPulse;
    }
    c.beginPath();
    c.arc(beaconX, beaconY, beaconR, Math.PI, 0);
    c.lineTo(beaconX + beaconR, wallTop);
    c.lineTo(beaconX - beaconR, wallTop);
    c.closePath();
    c.fill();
    c.restore();

    // Digital Jam / Lives Counter Plate above/below Bulkhead
    if (!small) {
      const tagCol = danger ? '#ff8596' : totalMisses > 0 ? '#ffd089' : '#94b2c7';
      c.textAlign = 'right';
      c.fillStyle = tagCol;
      c.font = `700 ${Math.max(8, Math.round(9 * u))}px monospace`;
      c.fillText(
        playing ? `${loss?.mode==='points'?'MARGEN PT':loss?.mode==='streak'?'RACHA':'FALLOS'} ${String(totalMisses).padStart(2, '0')}/${String(maxLives).padStart(2, '0')}` : `LÍMITE ${maxLives} FALLOS`,
        wallX + wallW,
        center + beltH / 2 + 44 * u
      );
    }

    // ── 9. OPERATOR GLOVE / LED CONSOLE & LIVE TEMPO TELEMETRY ──────────────────────
    if (!small) {
      const bw = Math.max(18, 25 * u), panelW = n * bw + 18 * u, panelH = 34 * u;
      const panelX = left;
      const panelY = Math.max(topPad + 4 * u, center - beltH / 2 - depthH - panelH - 18 * u);
      if (panelY + panelH < center - beltH / 2 - 4) {
        metal(c, panelX, panelY, panelW, panelH, true, 5 * u);
        for (let i = 0; i < n; i++) {
          const on = gloveIndicators[i] ?? game?.gloves?.[i];
          const lx = panelX + 14 * u + i * bw, ly = panelY + panelH * 0.52;
          c.save();
          c.fillStyle = on ? cfg.colors[i] : '#1c3141';
          if (on) {
            c.shadowColor = cfg.colors[i];
            c.shadowBlur = 13;
          }
          c.beginPath();
          c.arc(lx, ly, Math.max(3.5, 5.2 * u), 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = rgba(cfg.colors[i], 0.55);
          c.lineWidth = 1;
          c.stroke();
          c.restore();
        }
        c.fillStyle = '#88a6ba';
        c.font = `700 ${Math.max(7.5, Math.round(8 * u))}px monospace`;
        c.textAlign = 'left';
        c.fillText(n === 2 ? 'J1 · LED PULSADORES' : 'J1 / J2 · LED PULSADORES', panelX, panelY - 5 * u);
      }
    }

    // A shared bar/beat display connects the backing pulse, upcoming objects and accepted contacts.
    if(!tiny&&!small){
      const px=left,pw=Math.min(span*.36,285*u),py=h-Math.max(15,18*u);
      c.save();c.strokeStyle='#335267';c.lineWidth=1;c.beginPath();c.moveTo(px,py);c.lineTo(px+pw,py);c.stroke();
      for(let i=0;i<4;i++){const bx=px+pw*i/4,active=i===Math.floor(((time-phaseOrigin)/beatMs)%4+4)%4;c.fillStyle=active?cfg.detectorColor:'#2c4355';c.beginPath();c.arc(bx,py,active?3*u:2*u,0,Math.PI*2);c.fill();}
      const next=(notes||[]).filter(note=>note.status==='pending'&&note.at>=time&&note.at<time+beatMs*4).slice(0,12);
      for(const note of next){const x=px+((note.at-time)/(beatMs*4))*pw;for(const [index,lane]of note.lanes.entries()){c.fillStyle=cfg.colors[lane];c.fillRect(x-1.5*u,py-9*u-index*3*u,3*u,2*u);}}
      c.fillStyle='#a8c5d9';c.font=`600 ${Math.max(7,8*u)}px monospace`;c.textAlign='left';c.fillText('PULSO',px,py+11*u);
      const streak=combo%8,full=combo>0&&streak===0;
      c.textAlign='right';c.fillStyle=full?'#ffe290':'#96b5ca';c.fillText(full?'FRASE COMPLETA':`FRASE · ${streak}/8 ACIERTOS`,right,py-3*u);
      for(let i=0;i<8;i++){c.fillStyle=i<streak||full?'#ffd45c':'#243d50';rr(c,right-92*u+i*12*u,py+3*u,9*u,2*u,1*u);c.fill();}
      c.restore();
    }
    // Top-right synchronized beat pulse LED + BPM / Stage telemetry
    const teleY = (playing ? Math.max(16, 20 * u) : Math.max(24, 28 * u)) + hudBand;
    c.save();
    c.fillStyle = game?.state === 'paused' ? '#d4a959' : '#58f0c9';
    if (motion && game?.state !== 'paused') {
      c.shadowColor = '#58f0c9';
      c.shadowBlur = 10 * beatPulse;
    }
    c.globalAlpha = 0.5 + beatPulse * 0.5;
    c.beginPath();
    c.arc(right - 6 * u, teleY - 3 * u, Math.max(3.5, 4.5 * u), 0, Math.PI * 2);
    c.fill();
    c.restore();

    c.textAlign = 'right';
    c.fillStyle = '#b4ccdc';
    c.font = `700 ${Math.max(8.5, Math.round(9.5 * u))}px monospace`;
    const stageTxt = game?.rhythm ? `NIVEL ${game.rhythm.stage}` : (playing ? 'PARTIDA' : 'LÍNEA LISTA');
    c.fillText(`${tempo} BPM · ${stageTxt}`, right - 17 * u, teleY);
    c.textAlign = 'left';
    c.restore();
    if (fx) { try { root.PalmBeatFX.overlay(c, fx); root.PalmBeatFX.applyPunch(fx); } catch (error) { fxFault.add(c); root.console?.warn?.('Palm Beat FX disabled:', error?.message || error); } }
    else if (c.canvas?.style && c.canvas.__pbPunch) { c.canvas.__pbPunch = ''; c.canvas.style.transform = ''; }
  }

  function PalmDetectorAddr(i) {
    return ['%I0.4', '%I0.5', '%I0.6', '%I0.7'][i];
  }

  function drawEditionPreview(c, w, h, edition = 'classic', time = 0, active = false, reduced = false, players = 1) {
    if (!c || !w || !h) return;
    const t = (!active || reduced) ? 0.35 : (time * 0.001);
    const beat = (!active || reduced) ? 0.5 : (0.5 + 0.5 * Math.sin(t * 5.2));
    const alt = (!active || reduced) ? 0 : Math.sin(t * 3.1);
    const leftHit = (!active || reduced) ? false : Math.sin(t * 5.2) > 0.45;
    const rightHit = (!active || reduced) ? false : Math.sin(t * 5.2 + Math.PI) > 0.45;

    c.save();
    c.clearRect(0, 0, w, h);

    // Rich themed background gradient per edition
    const bg = c.createLinearGradient(0, 0, 0, h);
    if (edition === 'spiderman') {
      bg.addColorStop(0, '#0a0f28'); bg.addColorStop(1, '#1e132d');
    } else if (edition === 'mario') {
      bg.addColorStop(0, '#143875'); bg.addColorStop(1, '#0e1d3b');
    } else if (edition === 'pinata') {
      bg.addColorStop(0, '#2a133c'); bg.addColorStop(1, '#180d24');
    } else if (edition === 'santa') {
      bg.addColorStop(0, '#082236'); bg.addColorStop(1, '#133d52');
    } else if (edition === 'martial') {
      bg.addColorStop(0, '#24160e'); bg.addColorStop(1, '#140c08');
    } else if (edition === 'plush') {
      bg.addColorStop(0, '#291c3d'); bg.addColorStop(1, '#181129');
    } else if (wt(edition, 'previewBg')) {
      const pb = wt(edition, 'previewBg'); bg.addColorStop(0, pb[0]); bg.addColorStop(1, pb[1]);
    } else {
      bg.addColorStop(0, '#0d1a28'); bg.addColorStop(1, '#08101a');
    }
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    const yellow = '#f5d342';
    const red = '#ff5a6e';
    const lx = w * 0.31;
    const rx = w * 0.69;
    const objY = h * 0.39;
    const handY = h * 0.78;
    const u = Math.min(w / 240, h / 118);

    // Mini themed conveyor track strip across middle
    const beltCols = {
      spiderman: '#17224a',
      mario: '#6b361a',
      pinata: '#3c1654',
      santa: '#15442e',
      martial: '#3e2c1a',
      plush: '#3c295c',
      classic: '#132434',
    }[edition] || wt(edition, 'previewBelt') || '#132434';
    c.fillStyle = beltCols;
    rr(c, w * 0.05, objY - 14 * u, w * 0.90, 28 * u, 5 * u);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1; c.stroke();

    if (W()?.has(edition)) {
      // 7.17.0: one or two players (two or four objects), each struck in turn.
      const two = players === 2, xs = two ? [w * 0.15, w * 0.38, w * 0.62, w * 0.85] : [lx, rx], cols4 = [yellow, red, '#49dda5', '#eef4f8'];
      const hits = xs.map((_, i) => (!active || reduced) ? false : Math.sin(t * 5.2 + i * (two ? 1.7 : Math.PI)) > 0.45);
      W().previewProps(edition, c, { w, h, u, objY, xs, hits });
      xs.forEach((px, i) => {
        drawThemedUnit(c, px, objY + (hits[i] ? -4 * u : 0), (two ? 30 : 36) * u, (two ? 22 : 26) * u, 4 * u, cols4[i], { edition, lane: i, compact: true, squish: edition === 'mole' && hits[i] ? 0.45 : 0, pop: 1 });
        if (active && !reduced && hits[i]) impactBurst(c, px, objY, 180, [cols4[i], '#ffffff'], u * 0.5, { compact: true, edition });
        drawProceduralHand(c, px, handY - (hits[i] ? 14 * u : 0), (two ? 0.62 : 0.85) * u, i % 2 ? 1 : -1, cols4[i], { edition, vibrating: hits[i], rot: 0 });
      });
      c.restore(); return;
    }
    // Edition-specific physical stage, overhead ad-hoc actuator & world props
    if (edition === 'spiderman') {
      // Top web-shooter turrets & taut white webs + skyline silhouette
      c.fillStyle = 'rgba(18, 24, 54, 0.75)';
      for (let bx = 6 * u; bx < w; bx += 26 * u) c.fillRect(bx, h * 0.06, 18 * u, h * 0.24);
      c.strokeStyle = 'rgba(248, 252, 255, 0.85)';
      c.lineWidth = 1.6 * u;
      for (const [px, hitOn] of [[lx, leftHit], [rx, rightHit]]) {
        c.fillStyle = '#e62e3d'; rr(c, px - 7 * u, 0, 14 * u, 10 * u, 2); c.fill();
        c.beginPath(); c.moveTo(px, 10 * u); c.lineTo(px, hitOn ? objY : objY - 14 * u); c.stroke();
        c.beginPath(); c.moveTo(px, handY - 10 * u); c.lineTo(px, objY + 10 * u); c.stroke();
      }
    } else if (edition === 'mario') {
      // Floating [ ! ] coil springs from top + green pipe edge
      c.fillStyle = '#28a846'; rr(c, 0, objY - 16 * u, 14 * u, 32 * u, 2); c.fill();
      for (const [px, hitOn] of [[lx, leftHit], [rx, rightHit]]) {
        c.fillStyle = '#f5b822'; rr(c, px - 8 * u, 0, 16 * u, 10 * u, 2); c.fill();
        c.strokeStyle = '#ffe047'; c.lineWidth = 1.4 * u;
        c.beginPath(); c.moveTo(px, 10 * u); c.lineTo(px + (hitOn ? 3 : -3) * u, objY - (hitOn ? 4 : 15) * u); c.stroke();
      }
    } else if (edition === 'pinata') {
      // Fiesta papel picado + overhead piñata sticks
      const fCols = ['#ff5964', '#ffe047', '#38d9a9', '#56c2ff'];
      for (let i = 0; i < 8; i++) {
        c.fillStyle = fCols[i % 4];
        c.fillRect(i * (w / 8) + 2, 0, w / 8 - 4, 8 * u);
      }
      c.strokeStyle = 'rgba(255, 232, 168, 0.55)'; c.lineWidth = 1.2;
      for (const px of [lx - 8 * u, w * 0.5, rx + 8 * u]) {
        c.beginPath(); c.moveTo(px, 8 * u); c.lineTo(px, objY - 12 * u); c.stroke();
      }
    } else if (edition === 'santa') {
      // Snowflakes + top candy cane plunger
      c.fillStyle = 'rgba(255, 255, 255, 0.65)';
      for (let i = 0; i < 12; i++) {
        const sx = ((i * 29 + t * 18) % w), sy = ((i * 19 + t * 24) % (h * 0.85));
        c.beginPath(); c.arc(sx, sy, 1.5 * u, 0, Math.PI * 2); c.fill();
      }
      for (const [px, hitOn] of [[lx, leftHit], [rx, rightHit]]) {
        c.fillStyle = '#e0283c'; rr(c, px - 3 * u, 0, 6 * u, hitOn ? objY - 6 * u : 16 * u, 2); c.fill();
        c.fillStyle = '#f5c74c'; c.beginPath(); c.arc(px, hitOn ? objY - 6 * u : 18 * u, 4.5 * u, 0, Math.PI * 2); c.fill();
      }
    } else if (edition === 'martial') {
      // Dojo wooden wall backing + makiwara straps
      c.fillStyle = 'rgba(220, 165, 110, 0.16)';
      c.fillRect(w * 0.08, h * 0.08, w * 0.84, h * 0.46);
      c.strokeStyle = 'rgba(220, 165, 110, 0.42)';
      c.lineWidth = 1.5;
      c.strokeRect(w * 0.08, h * 0.08, w * 0.84, h * 0.46);
    } else if (edition === 'plush') {
      // Pastel rainbow arc + kitty paw actuators from cloud mount
      c.strokeStyle = 'rgba(255, 174, 214, 0.32)'; c.lineWidth = 4 * u;
      c.beginPath(); c.arc(w * 0.5, objY, w * 0.36, Math.PI, Math.PI * 2); c.stroke();
      for (const [px, hitOn] of [[lx, leftHit], [rx, rightHit]]) {
        c.fillStyle = '#ffd9ee'; c.beginPath(); c.arc(px, 6 * u, 8 * u, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff5fb'; c.beginPath(); c.arc(px, hitOn ? objY - 8 * u : 14 * u, 5 * u, 0, Math.PI * 2); c.fill();
      }
    }

    // Draw Left (Yellow) and Right (Red) redesigned objects
    const objW = 36 * u;
    const objH = 26 * u;
    const lBump = leftHit ? -4 * u : 0;
    const rBump = rightHit ? -4 * u : 0;
    const lSquish = edition === 'plush' && leftHit ? 0.45 : 0;
    const rSquish = edition === 'plush' && rightHit ? 0.45 : 0;

    if (edition === 'pinata') {
      // Center half-yellow / half-red split piñata!
      drawThemedUnit(c, w * 0.5, objY + (leftHit || rightHit ? -3 * u : 0), objW * 0.94, objH * 0.96, 4 * u, yellow, {
        edition, lane: 0, splitColor: red, compact: true
      });
    }

    drawThemedUnit(c, edition === 'pinata' ? lx - 10 * u : lx, objY + lBump + alt * 2 * u, objW, objH, 4 * u, yellow, {
      edition, lane: 0, compact: true, squish: lSquish
    });
    drawThemedUnit(c, edition === 'pinata' ? rx + 10 * u : rx, objY + rBump - alt * 2 * u, objW, objH, 4 * u, red, {
      edition, lane: 1, compact: true, squish: rSquish
    });

    // Dynamic themed impact burst on preview hits
    if (active && !reduced) {
      if (leftHit) impactBurst(c, edition === 'pinata' ? lx - 10 * u : lx, objY, 180, [yellow, '#ffffff'], u * 0.5, { compact: true, edition });
      if (rightHit) impactBurst(c, edition === 'pinata' ? rx + 10 * u : rx, objY, 180, [red, '#ffffff'], u * 0.5, { compact: true, edition });
      // The signature move of this version, from each glove to its object, at the moment of the hit.
      const pid = edition === 'classic' ? 'classic1' : edition, onset = Math.asin(0.45), phase = ((5.2 * t) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      if (root.PalmBeatFX?.previewMove) { const moveAge = side => { const ph = side ? (((5.2 * t + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) : phase; return ph >= onset - 0.18 ? (ph - (onset - 0.18)) / 5.2 * 1000 : -1; }; try { if (leftHit || moveAge(0) < 330) root.PalmBeatFX.previewMove(c, pid, [lx, handY - 6 * u], [edition === 'pinata' ? lx - 10 * u : lx, objY], moveAge(0), u * 0.5); if (rightHit || moveAge(1) < 330) root.PalmBeatFX.previewMove(c, pid, [rx, handY - 6 * u], [edition === 'pinata' ? rx + 10 * u : rx, objY], moveAge(1), u * 0.5); } catch { /* decoration only */ } }
    }

    // Left & Right operator hands/gloves physically interacting!
    const lHandY = handY - (leftHit ? 14 * u : 0);
    const rHandY = handY - (rightHit ? 14 * u : 0);
    const lRot = edition === 'pinata' ? (leftHit ? 0.35 : -0.15) : (leftHit ? -0.08 : 0);
    const rRot = edition === 'pinata' ? (rightHit ? -0.35 : 0.15) : (rightHit ? 0.08 : 0);

    drawProceduralHand(c, lx, lHandY, 0.85 * u, -1, yellow, {
      edition, vibrating: leftHit, rot: lRot
    });
    drawProceduralHand(c, rx, rHandY, 0.85 * u, 1, red, {
      edition, vibrating: rightHit, rot: rRot
    });

    c.restore();
  }

  root.PalmBeatStage = { draw, drawEditionPreview, conveyorTracks, objectParts, handAnchors, impactBurst, release, useCanvasCache };
})(typeof window === 'undefined' ? globalThis : window);
