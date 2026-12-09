import React from "react";
import { darken, lighten, mix } from "../../lib/color";
import type { PartComponent } from "./types";
import { SET_LINE } from "./types";

/** A purpose-built lift interior: steel doors, a digital floor display, a button rail and a cold ceiling light. */
export const ElevatorInterior: PartComponent = ({ palette: p, W, H, groundY, frame = 0 }) => {
  const doorX = W * 0.18;
  const doorW = W * 0.58;
  const doorTop = H * 0.19;
  const doorBottom = groundY * 0.94;
  const doorH = doorBottom - doorTop;
  const metal = mix(p.wallB, p.detail, 0.42);
  const metalLight = lighten(metal, 0.13);
  const metalDark = darken(metal, 0.3);
  const glow = 0.82 + 0.18 * Math.sin((frame / 30) * 1.6);
  const panelX = W * 0.82;
  return (
    <g>
      <rect width={W} height={H} fill={p.shade} />
      <rect x={W * 0.035} y={0} width={W * 0.93} height={groundY} fill={p.wallA} />
      <path d={`M0 0 H${W * 0.12} V${groundY} H0 Z M${W * 0.88} 0 H${W} V${groundY} H${W * 0.88} Z`} fill={p.shade} />
      {[0.08,0.12,0.88,0.92].map((x) => <line key={x} x1={W*x} x2={W*x} y1={0} y2={groundY} stroke={lighten(p.wallB,0.12)} strokeWidth={7} opacity={0.45}/>)}
      <rect x={doorX - 18} y={doorTop - 18} width={doorW + 36} height={doorH + 36} rx={8} fill={metalDark} stroke={lighten(metal,0.22)} strokeWidth={12}/>
      <rect x={doorX} y={doorTop} width={doorW/2 - 3} height={doorH} fill={metal} stroke={metalDark} strokeWidth={5}/>
      <rect x={doorX + doorW/2 + 3} y={doorTop} width={doorW/2 - 3} height={doorH} fill={metalLight} stroke={metalDark} strokeWidth={5}/>
      <line x1={W/2} x2={W/2} y1={doorTop + 8} y2={doorBottom - 8} stroke={darken(metal,0.4)} strokeWidth={5}/>
      {[0.16,0.34,0.52,0.7,0.88].map((f) => <g key={f} opacity={0.35}><line x1={doorX+doorW*0.08} x2={doorX+doorW*0.42} y1={doorTop+doorH*f} y2={doorTop+doorH*f} stroke={lighten(metal,0.35)} strokeWidth={3}/><line x1={doorX+doorW*0.58} x2={doorX+doorW*0.92} y1={doorTop+doorH*f} y2={doorTop+doorH*f} stroke={lighten(metal,0.35)} strokeWidth={3}/></g>)}
      <rect x={W*0.38} y={H*0.075} width={W*0.24} height={H*0.075} rx={9} fill="#07121B" stroke={p.accent} strokeWidth={5}/>
      <rect x={W*0.4} y={H*0.09} width={W*0.2} height={H*0.045} rx={4} fill={p.accent} opacity={0.12*glow}/>
      <rect x={panelX-W*0.055} y={H*0.26} width={W*0.11} height={H*0.42} rx={10} fill={metalDark} stroke={lighten(metal,0.25)} strokeWidth={5}/>
      {Array.from({length:12},(_,i)=>{
        const x=panelX-W*0.026+(i%2)*W*0.052;
        const y=H*0.3+Math.floor(i/2)*H*0.057;
        return <g key={i}><circle cx={x} cy={y} r={W*0.012} fill={i===11?p.accent:lighten(metal,0.28)} stroke={metalDark} strokeWidth={2}/><circle cx={x} cy={y} r={W*0.004} fill={i===11?"#FFF0B7":p.wallA}/></g>;
      })}
      <path d={`M${W*0.2} ${H*0.08} L${W*0.8} ${H*0.08}`} stroke={p.accent} strokeWidth={8} opacity={0.45*glow}/>
      <ellipse cx={W/2} cy={H*0.13} rx={W*0.3} ry={H*0.18} fill={p.glow ?? p.accent} opacity={0.1*glow}/>
      <rect y={groundY*0.94} width={W} height={H-groundY*0.94} fill={p.floor}/>
      {Array.from({length:6},(_,i)=><line key={i} x1={W*(0.1+i*0.16)} y1={groundY*0.94} x2={W/2+(W*(0.1+i*0.16)-W/2)*1.8} y2={H} stroke={darken(p.floor,0.18)} strokeWidth={3} opacity={0.55}/>)}
      <path d={`M0 ${groundY*0.94} H${W}`} stroke={lighten(p.floor,0.18)} strokeWidth={8}/>
    </g>
  );
};

/** A deep, one-point-perspective corridor. The framed photo contains the same stickman and a second silhouette. */
export const HorrorCorridor: PartComponent = ({ palette: p, W, H, groundY, frame = 0 }) => {
  const vanX=W*0.5, vanY=H*0.31, floorY=groundY*0.93;
  const photoX=W*0.68, photoY=H*0.28, photoW=W*0.2, photoH=H*0.17;
  const flick=0.92+0.08*Math.sin((frame/30)*2.1);
  const wall=p.wallA, floor=p.floor, trim=lighten(p.detail,0.2);
  return (
    <g>
      <rect width={W} height={H} fill={p.shade}/>
      <path d={`M0 0 H${W} L${vanX} ${vanY} L0 ${floorY} Z`} fill={wall}/>
      <path d={`M${W} 0 H0 L${vanX} ${vanY} L${W} ${floorY} Z`} fill={p.wallB}/>
      <path d={`M0 ${floorY} L${vanX} ${vanY} L${W} ${floorY} V${H} H0 Z`} fill={floor}/>
      <path d={`M0 ${floorY} L${vanX} ${vanY} L${W} ${floorY}`} fill="none" stroke={trim} strokeWidth={10}/>
      {[0.16,0.34,0.66,0.84].map((x,i)=>{
        const near=x<0.5?0:1;
        const bx=near?W*(0.78+(x-0.66)*0.25):W*(0.22+(x-0.34)*0.25);
        const y=H*(0.24+(i%2)*0.1);
        const w=W*(0.14+(i%2)*0.035);
        const h=H*(0.34+(i%2)*0.08);
        return <g key={i} opacity={0.55}><path d={`M${bx-w/2} ${y} L${bx-w/2} ${y+h} L${bx+w/2} ${y+h} L${bx+w/2} ${y} Z`} fill={p.shade} stroke={trim} strokeWidth={7}/><line x1={bx} x2={bx} y1={y+8} y2={y+h} stroke={trim} strokeWidth={3}/><circle cx={bx+(near?1:-1)*w*0.34} cy={y+h*0.52} r={6+i*2} fill={p.accent}/></g>;
      })}
      {[0.24,0.5,0.76].map((x,i)=><g key={i}><path d={`M${W*x} ${H*0.035} l${W*0.055} 0 l${-W*0.025} ${H*0.025} h${-W*0.055} Z`} fill={p.accent} opacity={0.65*flick}/><ellipse cx={W*(x+0.01)} cy={H*0.17} rx={W*0.09} ry={H*0.12} fill={p.glow??p.accent} opacity={0.07*flick}/></g>)}
      <path d={`M${W*0.12} ${floorY} L${vanX} ${vanY} M${W*0.88} ${floorY} L${vanX} ${vanY}`} stroke={lighten(floor,0.12)} strokeWidth={5} opacity={0.45}/>
      <rect x={photoX-photoW*0.58} y={photoY-photoH*0.58} width={photoW*1.16} height={photoH*1.16} rx={5} fill={p.accent} stroke={p.detail} strokeWidth={9}/>
      <rect x={photoX-photoW/2} y={photoY-photoH/2} width={photoW} height={photoH} fill="#D6D1C5"/>
      <rect x={photoX-photoW/2} y={photoY-photoH/2} width={photoW} height={photoH} fill="#243342" opacity={0.35}/>
      <circle cx={photoX-photoW*0.13} cy={photoY-photoH*0.2} r={photoH*0.14} fill="#F2E9D8" stroke="#1B2028" strokeWidth={3}/>
      <path d={`M${photoX-photoW*0.13} ${photoY-photoH*0.05} l0 ${photoH*0.38} m0 ${-photoH*0.25} l${-photoW*0.12} ${photoH*0.2} m${photoW*0.12} ${-photoH*0.2} l${photoW*0.12} ${photoH*0.2} m${-photoW*0.12} ${-photoH*0.02} l${-photoW*0.1} ${photoH*0.24} m${photoW*0.1} ${-photoH*0.24} l${photoW*0.1} ${photoH*0.24}`} fill="none" stroke="#F2E9D8" strokeWidth={4} strokeLinecap="round"/>
      <circle cx={photoX+photoW*0.22} cy={photoY-photoH*0.2} r={photoH*0.14} fill="#05080D"/>
      <path d={`M${photoX+photoW*0.22} ${photoY-photoH*0.05} l0 ${photoH*0.38} m0 ${-photoH*0.25} l${-photoW*0.1} ${photoH*0.2} m${photoW*0.1} ${-photoH*0.2} l${photoW*0.1} ${photoH*0.2}`} fill="none" stroke="#05080D" strokeWidth={5} strokeLinecap="round"/>
      <rect x={W*0.78} y={H*0.22} width={W*0.13} height={H*0.48} rx={8} fill="#101D28" stroke={trim} strokeWidth={9}/>
      <rect x={W*0.8} y={H*0.24} width={W*0.09} height={H*0.44} rx={5} fill="#526A7A" opacity={0.34}/>
      <path d={`M${W*0.845} ${H*0.27} v${H*0.38}`} stroke="#D8E6EA" strokeWidth={3} opacity={0.22}/>
      <path d={`M0 ${floorY} H${W}`} stroke={lighten(floor,0.18)} strokeWidth={8}/>
    </g>
  );
};
