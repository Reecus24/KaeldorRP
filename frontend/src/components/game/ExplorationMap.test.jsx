import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import ExplorationMap,{ExplorationJourney} from './ExplorationMap';
import {api} from '@/lib/api';

jest.mock('react-router-dom',()=>({Link:({children,...props})=><a {...props}>{children}</a>}),{virtual:true});
jest.mock('@/lib/api',()=>({api:{post:jest.fn()},errMessage:e=>e.message}));

const atlas={generation:'shared',revision:0,width:8,height:8,total:64,explored:1,discoveries:0,position:[0,0],tiles:[{x:0,y:0,biome:'forest',color:'#244d38',region_id:'wild_0_0',name:'Wald (1, 1)',terrain_name:'Wald',description:'Alte Bäume.',place:false}]};
let root,container;
beforeEach(()=>{global.IS_REACT_ACT_ENVIRONMENT=true;Element.prototype.scrollTo=jest.fn();container=document.createElement('div');root=createRoot(container);});
afterEach(async()=>{await act(async()=>root.unmount());delete global.IS_REACT_ACT_ENVIRONMENT;jest.clearAllMocks();});

test('unknown fields remain selectable and the keyboard respects world bounds',async()=>{
    const select=jest.fn();await act(async()=>root.render(<ExplorationMap atlas={atlas} selected={[0,0]} onSelect={select}/>));
    expect(container.querySelectorAll('[data-field]')).toHaveLength(64);
    expect(container.querySelector('[data-field="7,7"] title').textContent).toContain('Unerkundetes Gelände');
    const map=container.querySelector('svg[role="img"]');
    await act(async()=>map.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true})));
    expect(select).toHaveBeenLastCalledWith([0,0]);
    await act(async()=>map.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true})));
    expect(select).toHaveBeenLastCalledWith([0,1]);
    map.getBoundingClientRect=()=>({left:0,top:0,width:800,height:800});
    await act(async()=>map.dispatchEvent(new MouseEvent('click',{clientX:750,clientY:750,bubbles:true})));
    expect(select).toHaveBeenLastCalledWith([7,7]);
});

test('travel submits an unexplored coordinate with the shared world version',async()=>{
    api.post.mockResolvedValue({data:{path:[[0,0],[1,0]],distance:1,minutes:0,energy:0,real_seconds:0,reason:null}});
    const travel=jest.fn(),data={atlas,presence:[],blocked:null};
    await act(async()=>root.render(<ExplorationJourney data={data} onTravel={travel}/>));
    await act(async()=>container.querySelector('svg[role="img"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})));
    expect(api.post).toHaveBeenLastCalledWith('/world/atlas/route',{x:1,y:0,generation:'shared'});
    expect(container.textContent).toContain('Ins Unbekannte');
    expect(container.textContent).toContain('Sofortige Ankunft');
    await act(async()=>container.querySelector('.atlas-primary').click());
    expect(travel).toHaveBeenCalledWith({x:1,y:0,generation:'shared'});
});

test('server travel restrictions are shown and block departure',async()=>{
    api.post.mockResolvedValue({data:{path:[[0,0],[1,0]],distance:1,minutes:1,energy:40,real_seconds:60,reason:'Du brauchst 40 Energie für diese Reise.'}});
    await act(async()=>root.render(<ExplorationJourney data={{atlas,presence:[],blocked:null}} onTravel={jest.fn()}/>));
    await act(async()=>container.querySelector('svg[role="img"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})));
    expect(container.querySelector('.atlas-primary').disabled).toBe(true);
    expect(container.textContent).toContain('Du brauchst 40 Energie');
});

