// 立体场景的颜色全部取自 sheet.css 里的 --s-* 变量：换配色只改样式表，不动画面代码。
import { hex } from './relief.js?v=20270101.12';
const NAMES=['paper','r1','r2','r3','r4','in','own','own2','thing','rest','owe','card','water','bed','frame','back','label','label-owe','ink','ink-soft','pick','plan','late','trip','cat','cat2','over','glass','rail','free','glow','shadow'];
let key='',saved=null;
export function tones(){
  const root=document.documentElement,next=[root.dataset.theme,root.dataset.palette,root.dataset.accent,root.dataset.contrast].join('|');
  if(next===key&&saved)return saved;
  const style=getComputedStyle(root),out={key:next,night:root.dataset.theme==='dark',contrast:root.dataset.contrast==='more'};
  for(const name of NAMES){const value=style.getPropertyValue('--s-'+name).trim();out[name]=/^#[0-9a-f]{6}$/i.test(value)?value:'#8d8d92';}
  out.ramp=[out.r1,out.r2,out.r3,out.r4].map(hex);
  const glow=hex(out.glow),k=out.night?.62:.09;out.edge=glow.map(v=>v*k);out.shade=[...hex(out.shadow),out.night?.62:.3];
  key=next;return saved=out;
}
// Calendar tiles range from charcoal to white even inside one theme.
// Pick each ink against the tile itself, including the holiday and income tint.
function luminance(color) {
  const [r,g,b]=(typeof color==='string'?hex(color):color)
    .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
}
export function tileInks(background, enhanced=false) {
  const light=luminance(background)+.05;
  const dark=1.05/light>=light/.05;
  const fallback=dark?'#ffffff':'#000000';
  const choose=(color)=>{
    const ratio=(luminance(color)+.05)/light;
    return Math.max(ratio,1/ratio)>=(enhanced?7:5.5)?color:fallback;
  };
  return {
    text:choose(dark?'#ffffff':'#14141a'),
    soft:choose(dark?'#e4e7ee':'#373a45'),
    accent:choose(dark?'#ffc196':'#8d3005')
  };
}
