import { landContour, landscapeLayers, placeLabels, washColor } from './atlasArt';

test('adjacent cells form one contour while separated land and unknown holes remain separate',()=>{
    const cells=[{x:0,y:0},{x:1,y:0}];
    expect((landContour(cells,4,4).match(/M/g)||[])).toHaveLength(1);
    expect((landContour([...cells,{x:3,y:3}],4,4).match(/M/g)||[])).toHaveLength(2);
    const ring=Array.from({length:9},(_,i)=>({x:i%3,y:Math.floor(i/3)})).filter(t=>t.x!==1||t.y!==1);
    expect((landContour(ring,4,4).match(/M/g)||[])).toHaveLength(2);
    expect(landContour([],4,4)).toBe('');
});

test('drawing is deterministic, finite and accepts future terrain colors',()=>{
    const tiles=[{x:0,y:0,biome:'custom',color:'#ff0000'},{x:1,y:0,biome:'forest',color:'#008800'},{x:1,y:1,biome:'custom',color:'#ff0000'}];
    const atlas={tiles,width:8,height:8};
    expect(landscapeLayers(atlas)).toEqual(landscapeLayers(atlas));
    expect(landscapeLayers(atlas)).toHaveLength(2);
    expect(landscapeLayers(atlas).some(v=>v.color==='#ff0000')).toBe(true);
    expect(landscapeLayers(atlas).map(v=>v.path).join()).not.toMatch(/NaN|Infinity/);
    expect(washColor('#ff0000')).not.toEqual(washColor('#008800'));
});

test('place labels prioritize the selected place and avoid overlapping nearby names',()=>{
    const places=[{x:3,y:3,region_id:'wild_3_3',name:'Silberwald',place:true},{x:4,y:3,region_id:'wild_4_3',name:'Alte Kapelle',place:true},{x:6,y:6,region_id:'wild_6_6',name:'Weiler',place:true}];
    const labels=placeLabels(places,[4,3],[3,3],8);
    expect(labels.map(v=>v.name)).toEqual(['Alte Kapelle','Weiler']);
    expect(labels.every(v=>v.x-v.w/2>=0&&v.x+v.w/2<=8*40)).toBe(true);
});
