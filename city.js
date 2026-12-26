'use strict';

// Одна модель для интерактивного вида и экспорта. Координаты в клетках квартала.
const Gitburg = (() => {
  const palette = [
    ['JS / TS', '#2bafbf', 'js jsx ts tsx vue svelte mjs'],
    ['Python', '#f5b652', 'py ipynb'],
    ['Styles', '#aa8dcf', 'html css scss less svg'],
    ['Native', '#ed7250', 'c cpp h rs go java kt cs'],
    ['Other', '#60b691', '']
  ];
  function type(path) {
    const ext = path.split('.').pop().toLowerCase();
    const found = palette.findIndex(([, , types]) => types.split(' ').includes(ext));
    return found < 0 ? 4 : found;
  }

  function random(seed) {
    let n = seed >>> 0;
    return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  }

  function demo() {
    // Полностью вымышленная история проекта. Ни одного обращения к GitHub.
    const roll = random(5321);
    const groups = ['routes', 'world', 'physics', 'ui', 'tools', 'editor', 'audio', 'assets', 'input', 'scene', 'app', 'api'];
    const modules = ['index', 'events', 'config', 'shared', 'parser', 'render', 'data', 'map', 'preview', 'state', 'export', 'format'];
    const suffixes = ['ts', 'js', 'py', 'css', 'tsx', 'go', 'rs', 'json', 'py', 'svg'];
    const files = groups.flatMap(g => modules.map(m => g + '/' + m + '.' + suffixes[Math.floor(roll() * suffixes.length)]));
    const commits = Array.from({length: 864}, (_, i) => {
      const date = new Date(Date.UTC(2025, 0, 1 + Math.floor(i * 365 / 864)));
      const ids = new Set([i % files.length]);
      // Длинные серии правок чередуются с небольшими отдельными изменениями.
      const touches = Math.max(1, Math.round(4 + Math.sin(i*.053)*2.1 + Math.cos(i*.22)*2 + (i%67<9?6:0)));
      for (let j = 0; j < touches; j++) {
        const id = Math.floor(Math.pow(roll(), 2.15) * files.length);
        ids.add(id);
      }
      return [date.toISOString().slice(0, 10), ...ids];
    });
    return {name: 'atlas-engine', files, total: files.length, commits};
  }


  // Строим кварталы один раз по всей истории. Открытая вода и скверы не занимают
  // места в массиве файлов, поэтому перемотка не переставляет выбранные дома.
  function plan(data) {
    const n = Math.ceil(Math.sqrt(data.files.length));
    const hits = counts(data, data.commits.length);
    const order = data.files.map((_,i)=>i).sort((a,b)=>hits[b]-hits[a]);
    const peak = Math.max(1,hits[order[0]] || 0);
    const roll = random(2265), k = Math.max(n,3);
    const cut = Math.floor(n*0.15), gap = n < 4 ? 0 : Math.min(4.4,1.3+n*0.25);
    const cx = i => i*1.1 + Math.floor(i/2)*0.27;
    const cells = [];
    for (let i=-k; i<=k; i++) for (let j=-k; j<=k; j++) {
      const d = Math.hypot((i+.5)*.8,(j+.5)*1.17);
      const west = i < cut;
      const weight = d + .53*Math.cos(i*1.8+j*.9) + .43*Math.sin(j*1.44-i*.94) + roll()*.66;
      const x = cx(i) + (west ? 0 : gap);
      const y = cx(j);
      cells.push({i,j,x,y,weight,west,seed: Math.floor(roll()*1e8)});
    }
    cells.sort((a,b)=>a.weight-b.weight);
    cells.length = Math.min(cells.length, data.files.length + Math.max(4,Math.round(data.files.length*.18)));
    const bounds = f => [Math.min(...cells.map(f)),Math.max(...cells.map(f))];
    const mx = bounds(c=>c.x).reduce((a,b)=>a+b)/2, my = bounds(c=>c.y).reduce((a,b)=>a+b)/2;
    const lookup = new Map(cells.map(c=>[c.i+','+c.j,c]));
    const at = (i,j) => lookup.get(i+','+j);
    const bridges = [];
    const pairs = cells.filter(c=>gap && c.i===cut-1 && at(cut,c.j)).sort((a,b)=>a.y-b.y);
    for (const [percent,large] of [[.66,true],[.16,false]]) {
      if (!pairs.length || (!large && pairs.length<6)) continue;
      const row = pairs[Math.min(pairs.length-1,Math.floor(pairs.length*percent))];
      const next = at(cut,row.j);
      row.pier = next.pier = true;
      bridges.push({x:row.x+.17-mx, y:row.y-my, length:next.x-row.x-.34,large});
    }
    for (const c of cells) {
      c.x -= mx; c.y -= my;
      const {i,j,west} = c;
      c.sides = [[0,-1],[1,0],[0,1],[-1,0]].map(([di,dj])=>{
        const other = at(i+di,j+dj);
        if (!other || gap && other.west!==west) return 0;
        const shared = di ? Math.max(i,other.i) : Math.max(j,other.j);
        return shared%2===0 ? 2 : 1;
      });
      // Центральная и портовая группы различаются по плотности застройки.
      const d1 = Math.hypot(i+Math.min(n*.26,1.7),j+.65), d2 = Math.hypot(i-cut-1.6,j+2.25)*1.36 + 2.45;
      c.rank = Math.min(d1,d2) + roll()*n*.28;
      c.garden = roll() + (c.pier ? 10 : 0) - (d1<1.6 ? 1 : 0) + (n<4?c.weight:0);
    }
    const lots = [...cells].sort((a,b)=>a.garden-b.garden).slice(0,order.length).sort((a,b)=>a.rank-b.rank);
    lots.forEach((c,i)=>{
      const id = order[i];
      Object.assign(c, {id,group:type(data.files[id]),full:hits[id]});
    });
    const median = hits[order[Math.floor(order.length/2)]] || 0;
    const cap = Math.max(.94,Math.min(1.3+.8*Math.log2(peak),Math.min(6.7,n*.51)*(1-.64*median/peak)));
    const heightOf = amount=>.20 + cap*Math.pow(amount/peak,.84);
    const length = bounds(c=>Math.hypot(c.x,c.y))[1]*2+2;
    return {n,lots,cells,bridges,peak,heightOf,length};
  }
  function counts(data, step) {
    const result = Array(data.files.length).fill(0);
    for (let i = 0; i < step; i++) {
      const entry = data.commits[i];
      for (let j = 1; j < entry.length; j++) result[entry[j]]++;
    }
    return result;
  }

  function tint(hex, power) {
    const c = parseInt(hex.slice(1), 16);
    const parts = [c >> 16, (c >> 8) & 255, c & 255];
    return 'rgb(' + parts.map(v => Math.min(255, Math.round(v * power))) + ')';
  }


  // Изометрическая камера общая для наведения, анимации и экспорта.
  function draw(ctx, width, height, layout, hits, opts = {}) {
    const {cells,bridges,length,heightOf,peak} = layout;
    const night = !!opts.night, angle = opts.angle ?? .59, pitch = opts.pitch ?? .51;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const depth = ({x,y})=>x*sin+y*cos;
    const horizontal = ({x,y})=>x*cos-y*sin;
    const ordered = [...cells].sort((a,b)=>depth(a)-depth(b));
    const u0 = Math.min(...cells.map(horizontal))-1.22;
    const u1 = Math.max(...cells.map(horizontal))+1.22;
    const v0 = Math.min(...cells.map(c=>depth(c)*pitch-(c.full?heightOf(c.full):.46) - (c.full===peak ? .97 : .6)));
    const v1 = Math.max(...cells.map(depth))*pitch+1.06;
    const scale = Math.min(width*.917/(u1-u0),height*.936/(v1-v0))*(opts.zoom||1);
    const ox = width*.5-(u1+u0)*.5*scale+(opts.panX||0)*width;
    const oy = height*.5-(v1+v0)*.5*scale+(opts.panY||0)*height;
    const p = (x,y,z=0)=>[ox+(x*cos-y*sin)*scale, oy+((x*sin+y*cos)*pitch-z)*scale];
    const rect = (x,y,z,w,d=w)=>[p(x-w,y-d,z),p(x+w,y-d,z),p(x+w,y+d,z),p(x-w,y+d,z)];
    const visible = [sin>=0?1:3,cos>=0?2:0];
    const map = [], rng = random(9315);
    function poly(points, fill, line, size=1) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for(let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
      if (fill) {ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
      if (line) {ctx.lineWidth=size;ctx.strokeStyle=line;ctx.stroke();}
    }
    function stroke(a,b,color,w=.016) {poly([a,b],null,color,Math.max(.55,w*scale));}
    function oval([x,y],rx,ry,col) {
      ctx.fillStyle=col; ctx.beginPath();
      ctx.ellipse(x,y,rx*scale,ry*scale,0,0,Math.PI*2); ctx.fill();
    }
    const C = (day,dark)=>night ? dark : day;
    const bg = ctx.createLinearGradient(0,0,0,height);
    bg.addColorStop(0,C('#bce4dc','#152942')); bg.addColorStop(.46,C('#6fc6c3','#10273c'));
    bg.addColorStop(1,C('#3698ac','#091a31'));
    ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
    ctx.lineJoin='round';ctx.lineCap='round';
    // Мелкая рябь и световые дорожки. Вода привязана к плоскости гавани.
    const area = Math.max(length,9);
    for(let i=0;i<1900;i++) {
      const [x,y]=p((rng()-.5)*area*2.35,(rng()-.5)*area*2.35,-.2);
      const w = (.035+rng()**3*.36)*scale, a = rng();
      if(x<0 || y<0 || x>width || y>height) continue;
      ctx.fillStyle = a>.91?C('#f5fffcb0','#b6ecfb47'):a>.46?C('#dfffed4c','#65a5d322'):C('#0b778022','#080e292d');
      ctx.fillRect(x,y,w,Math.min(2,Math.max(.65,w*.081)));
    }
    // Кромка воды, отражения от окон, опоры набережной.
    for(const c of ordered) {
      const {x,y,id,group} = c;
      const q = random(c.seed);
      poly(rect(x,y,-.235,.882),C('#338e9b33','#1d538044'));
      poly(rect(x,y,-.211,.763),C('#7ce2d49a','#29868a48'));
      poly(rect(x,y,-.2,.693),C('#efffddab','#5fbfcb54'));
      if (id===undefined||!c.sides.includes(0))continue;
      const [sx,sy]=p(x,y,-.28);
      for(let i=0;i<19;i++) {
        const d=q(), w=scale*(.15+q()*.38);
        ctx.fillStyle=night?(q()>.47?palette[group][1]+'55':'#f6b77558'):'#16618027';
        ctx.fillRect(sx+scale*(q()-.75)*.6,sy+scale*d*(.42+heightOf(hits[id])*.62),w*(1-d*.65),Math.max(.7,scale*.029));
      }
    }
    const asphalt=C('#75818b','#202c44'), stone=C('#e3d8ba','#384359');
    function block(x,y,z,w,d,h,roof,light,shade,faces,walls) {
      const a=rect(x,y,z,w,d), b=rect(x,y,z+h,w,d);
      for(const i of visible) {
        const j=(i+1)%4;
        const face=[a[i],a[j],b[j],b[i]];
        poly(face,i===2||i===3?light:shade);
        if(faces)faces.push(face);
        if(walls)walls(i,b[i],b[j]);
      }
      poly(b,roof);
      if(faces)faces.push(b);
      return b;
    }
    for (const c of ordered) {
      const {x,y,sides} = c;
      const radii = sides.map(v=>v===0?.621:v===2?.687:.556);
      const center=(x,y,z,s)=>rect(x+(radii[1]-radii[3])/2,y+(radii[2]-radii[0])/2,z,(radii[1]+radii[3])/2-s,(radii[2]+radii[0])/2-s);
      const base = center(x,y,-.19,0), top=center(x,y,0,0);
      for(const i of visible) {
        if(sides[i])continue;
        const j=(i+1)%4;
        poly([base[i],base[j],top[j],top[i]],C(i%2?'#47666b':'#758c85','#142437'));
        stroke(top[i],top[j],C('#f6edce','#69869e'),.054);
        for(let l=0;l<4;l++){
          const t = l/4+.12;
          const pt=(a,b)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
          stroke(pt(top[i],top[j]),pt(base[i],base[j]),C('#385666','#09162b'),.045);
        }
      }
      poly(top,stone,stone,.68);
      // Разметка и микроавтомобили в пролете между перекрестками.
      for(let i=0;i<4;i++) {
        if(sides[i]!==2)continue;
        const axis=(t,u)=>i%2?p(x+u*(i===1?1:-1),y+t,.004):p(x+t,y+u*(i===2?1:-1),.004);
        poly([axis(-.686,.49),axis(.686,.49),axis(.686,.691),axis(-.686,.691)],asphalt);
        if(i>1)continue;
        for(let j=-.34;j<.42;j+=.22)stroke(axis(j,.68),axis(j+.1,.68),C('#eee5ca','#938475'),.014);
        if(c.seed%3===0) {
          const t=c.seed%41/100-.29;
          stroke(axis(t,.594),axis(t+.15,.594),C('#334b56','#141e33'),.097);
          stroke(axis(t,.594),axis(t+.14,.594),['#f5c34e','#e85b33','#fef3cf','#608b9e'][c.seed%4],.069);
          if(night)oval(axis(t+.18,.594),.042,.035,'#ffecb3');
        }
        if((c.seed+i)%4===0)for(let t=.31;t<.47;t+=.052)stroke(axis(t,.52),axis(t,.85),C('#e0d9c7','#526179'),.023);
      }
      if(!hits[c.id]&&!c.pier) {
        poly(rect(x,y,.005,.451),C('#86af65','#1e5049'));
        if(c.seed%2)stroke(p(x-.46,y-.46),p(x+.46,y+.46),C('#e4cea4','#48615a'),.105);
      }else if(!c.pier) {
        poly(rect(x,y,.01,.445),C('#efe4c8','#33445a'),C('#c1bba8','#44556b'),.7);
      }
    }
    // Тени на улицах рисуем до фасадов, чтобы они не залезали на крыши.
    for (const {x,y,id} of ordered) {
      if(!hits[id])continue;
      const s=.29, m=Math.min(1.05,.34*heightOf(hits[id]));
      poly([p(x-s,y-s),p(x+s,y-s),p(x+s+m,y-s-m*.49),p(x+s+m,y+s-m*.49),p(x+s,y+s),p(x-s,y+s)], C('#19385635','#070e296b'));
    }
    function tree(x,y,h,seed) {
      const q=seed%3;
      oval(p(x+h*.16,y,.025),h*.51,h*.2,'#0b342d49');
      stroke(p(x,y),p(x,y,h*.59),C('#755d46','#111e2c'),.032);
      const t=p(x,y,h),b=p(x,y,h*.26),[u,v]=p(x,y,h*.63),w=scale*h*.34;
      const a=[u-w,v+w*.31],m=[u+w*.1,v+w*.58],r=[u+w,v+w*.22];
      const top=[u-w*.66,v-w*.53], bright=[u+w*.65,v-w*.61];
      poly([t,bright,r,b,a,top], C(['#488b69','#44855d','#638c4a'][q],'#144547'));
      poly([a,top,t,m,b], C(['#78b76c','#64a361','#9ab449'][q],'#226456'));
      poly([top,t,bright,m,a],C(['#aedb7a','#98c56d','#d5cf62'][q],'#358364'));
    }
    function bridge({x,y,length:L,large}) {
      const red=C('#d95335','#ee7346'), s=.234, z=.115;
      const front=cos>0?1:-1;
      const pt=(u,v,h)=>p(x+L*u,y+v*s,h);
      const deck = v=>{
        const top=large?1.26:.35;
        const post = a=>{
          stroke(pt(a,v,-.158),pt(a,v,top),C('#8a382f','#962b37'),.105);
          stroke(pt(a,v,0),pt(a,v,top),red,.063);
          if(night)oval(pt(a,v,top),.043,.044,'#ffdd9e');
        };
        if(!large)return;
        for(const a of [.205,.795])post(a);
        const wire=t=>t<.205?z+.1+(top-z-.1)*t/.205:t>.795?wire(1-t):z+.27+(top-z-.27)*((t-.5)/.295)**2;
        const line=[];
        for(let j=0;j<=40;j++) {
          const u=j/40,h=wire(u);
          if(!(j%2)) stroke(pt(u,v,z),pt(u,v,h),C('#b64830','#cc8a6c'),.019);
          line.push(pt(u,v,h));
        }
        poly(line,null,C('#ed7645','#ffc489'),.04*scale);
      };
      for(const a of [.205,.795]){
        block(x+L*a,y,-.184,.104,.307,.27,C('#e7c7a2','#5a5160'),C('#9f765f','#383753'),C('#745958','#23293d'));
        if(large)for(const h of [.59,1.05,1.24])stroke(pt(a,1,h),pt(a,-1,h),red,.063);
      }
      deck(-front);
      block(x+L/2,y,.027,L/2,s,z-.027,asphalt,red,C('#ae422b','#9c3842'));
      for(let k=0;k<17;k+=2)stroke(pt(k/17,0,z),pt((k+1)/17,0,z),C('#f9efcc','#fed794'),.021);
      for(const v of [-1,1])stroke(pt(0,v,z),pt(1,v,z),red,.046);
      deck(front);
    }

    // Разные профили крыш, этажей и фасадов сохраняют читаемый силуэт на общем плане.
    function building(c) {
      ctx.lineCap='butt';
      const {x,y,id,group,seed} = c, h=heightOf(hits[id]), q=random(seed);
      const muted=opts.filter>=0 && group!==opts.filter, active=id===opts.highlight;
      const style = seed%5, glass=h>1.82 || style===3, faces=[];
      const accent=muted? C('#a3b2b2','#48566e'):palette[group][1];
      const E=(a,b)=>muted?C('#889b9f','#27394f'):C(a,b);
      const left = muted?C('#aec4c1','#334962'):glass?E('#679da9','#194161'):E('#f4e3bf','#374960');
      const right = muted?C('#8ca0aa','#263952'):glass?E('#315773','#102240'):E('#8c999d','#1b2b43');
      const w=.287+q()*.103, d=.252+q()*.144;
      let z=.036;
      function section(w,d,h,style,roof) {
        const rows=Math.max(1,Math.floor(h/(glass?.145:.175)));
        const top=block(x,y,z,w,d,h,roof,left,right,faces,(face,a,b)=>{
          const dx=b[0]-a[0], dy=b[1]-a[1];
          if (Math.abs(dx)<1.9)return;
          const point=(u,v)=>[a[0]+dx*u,a[1]+dy*u+v*h*scale];
          const sun = face===2||face===3;
          const ink=muted?C('#7d9299','#1e2b40'):glass?C(sun?'#315676':'#1a374e','#091935'):C(sun?'#506479':'#3e4c64','#0d1931');
          const line=(u,v,s,t,color,unit)=>stroke(point(u,v),point(s,t),color,unit);
          const cols = style===0?3:style===2?2:4;
          const rnd=random((seed+face*6061)>>>0);
          if(glass && style%2===0){
            for(let col=0;col<cols;col++){
              const u=(col+.5)/cols;
              line(u,.035,u,.983,col%2?ink:E(sun?'#508597':'#2a4d66','#112944'),.105*Math.abs(dx)/(scale*.58));
            }
          }
          for(let row=0;row<rows;row++){
            const v=(row+.59)/rows;
            if(style%2===1){
              line(.059,v,.94,v,ink,Math.min(.086,h/rows*.46));
            }
            for(let col=0;col<cols;col++){
              const u=col/cols, a=rnd();
              const lit=night && !muted && a>.555;
              const color=lit?(a>.86?'#ffe9a5':a>.747?'#ffa764':accent):
                (a>.825 && !muted?(night?'#527093':glass?'#b8e3dd':'#82a9ba'):ink);
              if(style%2===1 && color===ink)continue;
              line(u+.21/cols,v,u+.79/cols,v,color,Math.min(style===2?.093:.071,h/rows*.47));
            }
            if(glass && row%5===1)line(.01,v-.41/rows,.99,v-.41/rows,accent,.027);
          }
          line(0,0,1,0,accent,.043);
          if(glass && style!==1) {
            line(.029,.01,.029,1,sun?E('#cfe0d5','#4a7493'):E('#7299a6','#274464'),.03);
            if(style===4)line(.52,.01,.52,1,accent,.032);
          }
        });
        z+=h;
        return top;
      }
      const crown=muted?left:night?tint(accent,.68):accent;
      if(h>1.85) {
        section(w+.028,d+.034,.264,1,accent);
        section(w,d,h*(h>2.65?.73:.82)-.264,style,crown);
        section(w*.79,d*.79,h*(h>2.65?.195:.18),(style+2)%5,crown);
        if(h>2.65)section(w*.55,d*.55,h*.075,0,crown);
        block(x,y,z,w*.358,d*.35,.092,E('#e7ecd9','#88b7ca'),left,right,faces);
        if(h>2.62 || seed%2===1) {
          const s=h>2.62?.51:.255;
          stroke(p(x,y,z+.08),p(x,y,z+s),C('#526271','#cdddf9'),.03);
          stroke(p(x,y,z+.08),p(x,y,z+s*.55),C('#f7efe0','#8296ad'),.055);
          oval(p(x,y,z+s),.041,.041,night?'#ff8b67':'#ed5537');
        }
      } else if(!glass && style===0 && h<1.24) {
        section(w,d,h*.74,0,accent);
        const a=rect(x,y,z,w*1.07,d*1.05),b=p(x-w*1.07,y,h+.09),e=p(x+w*1.07,y,h+.09);
        const side=sin>0?[a[1],a[2],e]:[a[0],a[3],b];
        const roof=cos>0?[a[3],a[2],e,b]:[a[0],a[1],e,b];
        poly(side,tint(accent,night?.46:.68));poly(roof,crown);
        stroke(b,e,night?accent:'#fff2d6',.018);
        faces.push(side,roof);
      }else{
        section(w,d,h,style,crown);
        if(style===1||style===2) {
          poly(rect(x,y,z+.01,w*.8,d*.76),E('#bcc1b1','#36445b'));
          for(let i=0;i<2;i++)block(x+w*(i*.7-.4),y-d*.2,z+.01,w*.22,d*.24,.067,E('#fff1d2','#7893a2'),left,right,faces);
        } else {
          block(x-.046,y+.035,z,.14,.133,.085,E('#f6e5c4','#68849b'),left,right,faces);
          if(seed%3===0)stroke(p(x+.1,y-.14,z),p(x+.1,y-.14,z+.26),C('#596372','#9aaac8'),.016);
        }
      }
      if(active) {
        for(const face of faces)poly(face,'#fff7a744','#fffbee',1.45);
        const pt=p(x,y,h+.62);
        oval(pt,.114,.114,'#162236');oval(pt,.067,.067,'#fffae5');
      }
      ctx.lineCap='round';
      map.push({id,surfaces:faces});
    }
    function boat(x,y,t) {
      const hull=[p(x-t,y-.08*t,-.15),p(x-t*.14,y-t*.34,-.16),p(x+t*.84,y-.18*t,-.164),p(x+t*.9,y+.18*t,-.164),p(x-.2*t,y+.35*t,-.16)];
      for(const m of [-1,1]) stroke(p(x+t*.65,y+m*t*.17,-.18),p(x+t*2.9,y+m*t*.88,-.18),C('#dcf9edab','#558fa652'),.031);
      poly(hull,C('#fff3cf','#a5b9c9'),C('#3f7890','#192d4a'),.9);
      const top=p(x+.06*t,y,-.15+1.6*t);
      stroke(p(x+.06*t,y,-.16),top,C('#687a79','#8baec5'),.015);
      poly([top,p(x+.06*t,y,-.15+.16*t),p(x-.89*t,y,-.15+.22*t)],C('#fff9dc','#dee5ee'));
      poly([p(x+.16*t,y,-.15+1.36*t),p(x+.16*t,y,-.15+.29*t),p(x+t*.7,y,-.15+.34*t)],C('#f18154','#ff8657'));
    }
    const scenery = [...ordered];
    for(const b of bridges)scenery.push({x:b.x+b.length*.5,y:b.y,b});
    if(bridges.length) {
      const b=bridges[0];
      scenery.push({x:b.x+b.length*.40,y:b.y+1.32,ship:.395});
      if(bridges.length>1)scenery.push({x:b.x+b.length*.67,y:b.y-1.42,ship:.259});
    }
    for(const c of scenery.sort((a,b)=>depth(a)-depth(b))){
      if(c.b){bridge(c.b);continue;}
      if(c.ship){boat(c.x,c.y,c.ship);continue;}
      const {x,y,id,seed} = c;
      const q=random(seed);
      if(!hits[id]) {
        if(!c.pier) {
          const trees=Array.from({length:4+seed%5},()=>({x:x-.38+q()*.74,y:y-.38+q()*.74,h:.23+q()*.38}));
          for(const t of trees.sort((a,b)=>depth(a)-depth(b)))tree(t.x,t.y,t.h,Math.floor(q()*231));
        }
      } else {
        building(c);
        if(seed%3!==0)tree(x+.395*Math.sign(sin),y+.363*Math.sign(cos),.274+q()*.12,seed);
      }
      if(night&&seed%2===0){
        const l=p(x+.464,y+.4,.112);
        oval(l,.101,.091,'#ffae433f');oval(l,.035,.035,'#ffe9a8');
      }
    }
    return map;
  }
  function hitTest(polygons, x, y) {
    function inside(points) {
      let odd = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [u,v] = points[i], [a,b] = points[j];
        if ((v > y) !== (b > y) && x < (a-u) * (y-v) / (b-v) + u) odd = !odd;
      }
      return odd;
    }
    for (let i = polygons.length - 1; i >= 0; i--) {
      if (polygons[i].surfaces.some(inside)) return polygons[i].id;
    }
    return -1;
  }
  return {demo, plan, counts, draw, hitTest, palette, type};
})();
if (typeof module !== 'undefined') module.exports = Gitburg;
