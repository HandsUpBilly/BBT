import { memo, useLayoutEffect, useRef } from 'react';

// The seating is deterministic and painted once. No frame loop while the
// player thinks. Stands belong to the viewport, outside the playing surface.
export const Terraces = memo(function Terraces() {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    let seed = 16;
    const random = () => {
      seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const colours = ['#425865','#de9c54','#43645c','#66758a','#bc7351','#c5d1bf','#284638'];
    const width = 1680, height = 1080;
    for (let side=0;side<2;side++) {
      ctx.save();
      if (side) { ctx.translate(width,height); ctx.rotate(Math.PI); }
      for (let row=0;row<23;row++) {
        const y = row*13;
        for (let x=0;x<width;x+=8) {
          if (x%208 < 20 || random()<.18) continue;
          const c = colours[Math.floor(random()*colours.length)];
          const v = y+random()*5;
          ctx.globalAlpha = .25+random()*.46;
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.ellipse(x,v,2.4,2.8,0,0,Math.PI*2);
          ctx.fill();
          ctx.fillRect(x-3.6,v+3,7,4+random()*3);
        }
        if (row%6===4) {
          ctx.fillStyle='#050c0f';
          ctx.fillRect(0,y+4,width,9);
          ctx.fillStyle='#446c6c';
          ctx.fillRect(0,y+5,width,1);
        }
      }
      ctx.globalAlpha=1;
      for (const x of [232,1448]) {
        ctx.save();
        ctx.translate(x,32);
        ctx.rotate(x<840 ? -.11 : .11);
        const glow = ctx.createRadialGradient(0,0,4,0,0,255);
        const tint = x<840 ? '163,226,255' : '255,198,139';
        glow.addColorStop(0,'rgba('+tint+',.76)');
        glow.addColorStop(.32,'rgba('+tint+',.26)');
        glow.addColorStop(1,'rgba('+tint+',0)');
        ctx.fillStyle=glow;
        ctx.fillRect(-270,-60,540,330);
        ctx.shadowColor='#fff6ce';
        ctx.shadowBlur=12;
        ctx.fillStyle='#fffbe6';
        for (let n=0;n<12;n++) for(let j=0;j<3;j++) ctx.fillRect(n*9-52,j*8-10,6,5);
        ctx.restore();
      }
      ctx.restore();
    }
  },[]);
  return <canvas width="1680" height="1080" ref={ref} className="arena-seats" aria-hidden="true" />;
});
