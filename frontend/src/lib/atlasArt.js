// Drawing geometry only: gameplay coordinates and travel distances stay unchanged.
export const FIELD_SIZE = 40;

export function inkNoise(x, y, salt = 0) {
    let h = Math.imul(x + 7919, 374761393) ^ Math.imul(y + 104729, 668265263) ^ Math.imul(salt + 31, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function washColor(color, paper = '#e8d8ac', strength = .43) {
    const parse = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const source = /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#718359';
    const a = parse(source), b = parse(paper);
    return `rgb(${a.map((v, i) => Math.round(v * strength + b[i] * (1 - strength))).join(',')})`;
}

// Trace the outside of adjacent cells, including holes. Shared vertices use the
// same jitter; rounded contours remove the checkerboard without changing hit tests.
export function landContour(tiles, width, height) {
    const cells = new Set(tiles.map(t => `${t.x},${t.y}`));
    const edges = new Map();
    const key = p => p.join(',');
    const add = (a,b) => { const k=key(a); if(!edges.has(k))edges.set(k,[]); edges.get(k).push(b); };
    for(const {x,y} of tiles) {
        if(!cells.has(`${x},${y-1}`))add([x,y],[x+1,y]);
        if(!cells.has(`${x+1},${y}`))add([x+1,y],[x+1,y+1]);
        if(!cells.has(`${x},${y+1}`))add([x+1,y+1],[x,y+1]);
        if(!cells.has(`${x-1},${y}`))add([x,y+1],[x,y]);
    }
    const position = ([x,y]) => [
        (x+(x===0||x===width?0:(inkNoise(x,y,2)-.5)*.36))*FIELD_SIZE,
        (y+(y===0||y===height?0:(inkNoise(x,y,3)-.5)*.36))*FIELD_SIZE,
    ];
    const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const fmt=p=>p.map(v=>v.toFixed(1)).join(' ');
    const paths=[];
    while(edges.size) {
        const start=edges.keys().next().value, points=[], first=start.split(',').map(Number);
        let current=first, previous=null;
        do {
            points.push(position(current));
            const k=key(current), options=edges.get(k);
            if(!options?.length)break;
            let index=0;
            if(options.length>1&&previous) {
                const dx=current[0]-previous[0],dy=current[1]-previous[1];
                const right=options.findIndex(p=>dx*(p[1]-current[1])-dy*(p[0]-current[0])>0);
                if(right>=0)index=right;
            }
            const next=options.splice(index,1)[0];
            if(!options.length)edges.delete(k);
            previous=current;current=next;
        } while(key(current)!==start);
        if(points.length<3)continue;
        paths.push(`M${fmt(midpoint(points[points.length-1],points[0]))}`+points.map((p,i)=>`Q${fmt(p)} ${fmt(midpoint(p,points[(i+1)%points.length]))}`).join('')+'Z');
    }
    return paths.join(' ');
}

export function landscapeLayers(atlas) {
    const groups=new Map();
    for(const tile of atlas.tiles) {
        const key=`${tile.biome}:${tile.color}`;
        if(!groups.has(key))groups.set(key,{id:key,color:tile.color,tiles:[]});
        groups.get(key).tiles.push(tile);
    }
    return [...groups.values()].map(g=>({...g,path:landContour(g.tiles,atlas.width,atlas.height)}));
}

export function placeLabels(tiles,focus,position,width) {
    const same=(t,p)=>p&&t.x===p[0]&&t.y===p[1];
    const priority=t=>same(t,focus)?0:same(t,position)?1:!t.region_id?.startsWith('wild_')?2:3;
    const rows=tiles.filter(t=>t.place).sort((a,b)=>priority(a)-priority(b)||a.y-b.y||a.x-b.x);
    const placed=[];
    for(const t of rows) {
        const w=Math.min(200,t.name.length*7+18), x=Math.max(w/2+8,Math.min(width*FIELD_SIZE-w/2-8,(t.x+.5)*FIELD_SIZE)),y=(t.y+.5)*FIELD_SIZE+30;
        if(placed.some(p=>Math.abs(p.x-x)<(p.w+w)/2+12&&Math.abs(p.y-y)<36))continue;
        placed.push({...t,x,y,w});
    }
    return placed;
}
