/** Execute the real globe mount, animation frames and event handlers.
 * WebGL and DOM are doubles: shader compilation, painted pixels and browser/phone
 * layout require separate browser review. This catches JS runtime/interaction
 * failures that source-pattern checks miss, including dependencies removed with
 * a drawing mode. Time, frame callbacks and input fixtures are deterministic.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
export async function runGlobeRuntimeTests() {
  const ROOT = path.resolve(import.meta.dirname, '../..');
  const FILE = path.join(ROOT, 'src/assets/js/globe.js');
  const source = (await fs.readFile(FILE, 'utf8')).replace('export async function mountGlobe', 'async function mountGlobe').replaceAll('import.meta.url', JSON.stringify(pathToFileURL(FILE).href));
  const allGeo = JSON.parse(await fs.readFile(path.join(ROOT, 'data/geo/countries.json'), 'utf8'));
  const geo = { countries: allGeo.countries.filter(x => ['dk','nl','ca'].includes(x.id)) };
  const dkDetail = JSON.parse(await fs.readFile(path.join(ROOT, 'src/assets/geo/detail-10m-v1/dk.json'), 'utf8'));
  const destinations = [
    { code:'dk', name:'Denmark', continent:'europe', continentName:'Europe', href:'/denmark/' },
    { code:'nl', name:'Netherlands', continent:'europe', continentName:'Europe', href:'/countries/netherlands/' },
    { code:'ca', name:'Canada', continent:'north-america', continentName:'North America', href:'/countries/canada/' },
  ];
  const fixtures = [
    { id:'dk', name:'Denmark', lat:56, lon:10, country:'dk', precision:'region', href:'/denmark/', count:2, schools:[
      {id:'dk-aa', inst:'dk-aa', name:'Aarhus University', lat:56.17,lon:10.2,href:'/universities/dk-aa/'},
      {id:'dk-co', inst:'dk-co', name:'University of Copenhagen', lat:55.68,lon:12.57,href:'/universities/dk-co/'}]},
    { id:'nl', name:'Netherlands', lat:52, lon:5, country:'nl', precision:'region', href:'/countries/netherlands/', count:2, schools:[
      {id:'nl-ut', inst:'nl-ut', name:'Utrecht University', lat:52.09,lon:5.12,href:'/universities/nl-ut/'},
      {id:'nl-am', inst:'nl-am', name:'University of Amsterdam', lat:52.37,lon:4.9,href:'/universities/nl-am/'}]},
    { id:'ca', name:'Canada', lat:57, lon:-100, country:'ca', precision:'region', href:'/countries/canada/', count:2, schools:[
      {id:'ca-to', inst:'ca-to', name:'University of Toronto', lat:43.65,lon:-79.38,href:'/universities/ca-to/'},
      {id:'ca-ub', inst:'ca-ub', name:'University of British Columbia', lat:49.26,lon:-123.25,href:'/universities/ca-ub/'}]},
  ];
  function makeRun({phone=false,reduced=false,single=false,countriesIndex=false,hash='',noDetail=false,badDetail=false,savedMotion={}}={}) {
    let time=10000, seq=0, draws=0, rafs=new Map(), timers=new Map();
    // Canvas calls intentionally do no drawing; only the JS caller is exercised.
    const requested=[], choices=[], mutations=[], historyMoves=[];
    const glConstants=new Map();
    const gl=new Proxy({}, {get(t,k) {
      if(k in t) return t[k];
      if(k.startsWith('__')) return undefined;
      if(/^[A-Z0-9_]+$/.test(k)) { if(!glConstants.has(k))glConstants.set(k,glConstants.size+1); return glConstants.get(k); }
      if(k==='getShaderParameter') return ()=>true;
      if(k==='getProgramParameter') return (p,v)=>v===gl.ACTIVE_UNIFORMS?0:true;
      if(k==='getExtension') return ()=>null;
      if(k==='getParameter') return ()=> 'mock hardware';
      if(k==='getAttribLocation') return ()=>0;
      if(k.startsWith('create')) return ()=>({});
      if(k==='drawArrays'||k==='drawElements') return ()=>{draws++;};
      return ()=>{};
    }});
    // Give the picking canvas real fixture land, without a WebGL/browser
    // dependency. Other raster reads remain blank.
    function pickingPixels(w,h) {
      const data=new Uint8ClampedArray(w*h*4);
      if(!phone||w!==1024||h!==512)return {data};
      for(const [i,c] of geo.countries.entries()) for(const flat of c.rings) {
        const points=[];
        for(let j=0;j<flat.length;j+=2) points.push([(flat[j]+180)*w/360,(90-flat[j+1])*h/180]);
        const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
        for(let y=Math.max(0,Math.floor(Math.min(...ys)));y<Math.min(h,Math.ceil(Math.max(...ys)));y++) {
          for(let x=Math.max(0,Math.floor(Math.min(...xs)));x<Math.min(w,Math.ceil(Math.max(...xs)));x++) {
            let inside=false;
            for(let a=0,b=points.length-1;a<points.length;b=a++) {
              const [ax,ay]=points[a],[bx,by]=points[b];
              if((ay>y+.5)!==(by>y+.5)&&x+.5<(bx-ax)*(y+.5-ay)/(by-ay)+ax) inside=!inside;
            }
            if(inside) data.set([i+1,255,((i+1)*53)&255,255],(y*w+x)*4);
          }
        }
      }
      return {data};
    }
    const ctx2d=new Proxy({}, {get(t,k) {
      if(k in t)return t[k];
      if(k==='getImageData')return(x,y,w,h)=>pickingPixels(w,h);
      if(k==='measureText')return text=>({width:String(text).length*7});
      if(k==='createLinearGradient')return()=>({addColorStop(){}});
      return ()=>{};
    }});
    // Only the selectors used by globe.js are needed by these DOM doubles.
    function simpleMatches(n,s) {
      if(s.includes(':not([hidden])')&&n.hidden)return false;
      s=s.replaceAll(':not([hidden])','');
      const tag=s.match(/^[a-z0-9-]+/i)?.[0]; if(tag&&n.tagName!==tag.toUpperCase())return false;
      for(const m of s.matchAll(/\.([\w-]+)/g)) if(!n.classList.contains(m[1]))return false;
      for(const m of s.matchAll(/\[([^\]=]+)(?:="?([^\]"]+)"?)?\]/g)) {
        if(!n.hasAttribute(m[1]))return false;
        if(m[2]!==undefined&&n.getAttribute(m[1])!==m[2])return false;
      }
      return true;
    }
    function matches(n,s) { return s.split(',').some(part=>{
      const bits=part.trim().split(/\s+/); if(!simpleMatches(n,bits.pop()))return false;
      let up=n.parentNode;
      while(bits.length){const b=bits.pop();while(up&&!simpleMatches(up,b))up=up.parentNode;if(!up)return false;up=up.parentNode;}
      return true;
    }); }
    class N {
      constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.parentNode=null;this.dataset={};this.attrs=new Map();this.events=new Map();this._text='';this.hidden=false;this.width=0;this.height=0;this.style={setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}};this.classes=new Set();this.classList={add:(...a)=>a.forEach(x=>this.classes.add(x)),remove:(...a)=>a.forEach(x=>this.classes.delete(x)),contains:x=>this.classes.has(x),toggle:(k,v)=>{v??=!this.classes.has(k);v?this.classes.add(k):this.classes.delete(k);return v;}};}
      set className(v){this.classes=new Set(String(v).split(/\s+/).filter(Boolean));}get className(){return [...this.classes].join(' ');}
      get firstChild(){return this.children[0]||null;}get firstElementChild(){return this.children.find(x=>x.tagName!=='#TEXT')||null;}get parentElement(){return this.parentNode;}get isConnected(){return this===document.documentElement||!!this.parentNode?.isConnected;}
      get offsetParent(){return this.hidden?null:this.parentNode;}get offsetWidth(){return this.getBoundingClientRect().width;}get offsetHeight(){return this.getBoundingClientRect().height;}
      set textContent(v){this.children.forEach(x=>x.parentNode=null);this.children=[];this._text=String(v);}get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}
      setAttribute(k,v){v=String(v);this.attrs.set(k,v);if(k==='class')this.className=v;if(k==='hidden')this.hidden=true;if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;if(k==='href'||k==='src'||k==='id')this[k]=v;}
      getAttribute(k){if(k==='class')return this.className;if(k==='hidden')return this.hidden?'':null;if(k.startsWith('data-'))return this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]??null;return this.attrs.get(k)??null;}
      hasAttribute(k){return this.getAttribute(k)!==null;}removeAttribute(k){this.attrs.delete(k);if(k==='hidden')this.hidden=false;if(k.startsWith('data-'))delete this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())];}
      toggleAttribute(k,v){v??=!this.hasAttribute(k);v?this.setAttribute(k,''):this.removeAttribute(k);return v;}
      append(...nodes){for(let n of nodes){if(typeof n==='string'){const text=new N('#text');text.textContent=n;n=text;}n.remove();this.children.push(n);n.parentNode=this;}}
      prepend(...nodes){for(const n of [...nodes].reverse()){n.remove();this.children.unshift(n);n.parentNode=this;}}
      before(...nodes){if(!this.parentNode)return;for(const n of nodes){n.remove();const i=this.parentNode.children.indexOf(this);this.parentNode.children.splice(i,0,n);n.parentNode=this.parentNode;}}
      after(...nodes){if(!this.parentNode)return;let cursor=this;for(const n of nodes){n.remove();const p=cursor.parentNode,i=p.children.indexOf(cursor);p.children.splice(i+1,0,n);n.parentNode=p;cursor=n;}}
      remove(){if(this.parentNode){const p=this.parentNode;p.children.splice(p.children.indexOf(this),1);this.parentNode=null;}}
      replaceChildren(...nodes){this.children.forEach(x=>x.parentNode=null);this.children=[];this._text='';this.append(...nodes);}
      contains(n){return n===this||this.children.some(c=>c.contains(n));}
      querySelectorAll(s){return this.children.flatMap(c=>[...(matches(c,s)?[c]:[]),...c.querySelectorAll(s)]);}querySelector(s){return this.querySelectorAll(s)[0]||null;}
      closest(s){for(let n=this;n;n=n.parentNode)if(matches(n,s))return n;return null;}
      addEventListener(k,f){if(!this.events.has(k))this.events.set(k,[]);this.events.get(k).push(f);}removeEventListener(k,f){this.events.set(k,(this.events.get(k)||[]).filter(x=>x!==f));}
      dispatchEvent(e){e.target??=this;for(const fn of this.events.get(e.type)||[])fn(e);return !e.defaultPrevented;}
      getBoundingClientRect(){const stage=this.classList.contains('world__stage');const w=stage?(phone?360:1000):this.classList.contains('world__card')?(phone?360:250):Math.max(12,this.textContent.length*7);const h=stage?(phone?360:600):this.classList.contains('world__card')?150:24;return {x:0,y:0,left:0,top:0,right:w,bottom:h,width:w,height:h};}
      getContext(type){return type==='2d'?ctx2d:gl;}focus(){document.activeElement=this;}scrollIntoView(){}setPointerCapture(){}releasePointerCapture(){}animate(){return {finished:Promise.resolve(),cancel(){}};}
    }
    const document=new N('document');document.documentElement=new N('html');document.documentElement.dataset.base='/';document.body=new N('body');document.documentElement.append(document.body);document.activeElement=document.body;document.hidden=false;document.createElement=tag=>new N(tag);document.createElementNS=(_,tag)=>new N(tag);document.createTextNode=text=>{const n=new N('#text');n.textContent=text;return n;};document.querySelectorAll=s=>document.documentElement.querySelectorAll(s);
    const figure=new N('figure');figure.id=single?'country-map':countriesIndex?'index-countries':'discover-map';figure.dataset={unit:'degrees',layer:'Study options'};
    const stage=new N('div');stage.className='world__stage';const list=new N('ul');list.className='world__list';const caption=new N('figcaption');caption.className='world__caption';const data=new N('script');data.className='world__data';
    const places=single?fixtures[0].schools.map(q=>({...q,country:'dk',precision:'institution',count:2})):structuredClone(fixtures);data.textContent=JSON.stringify(places);
    for(const p of places){const a=new N('a');a.setAttribute('data-place',p.id);a.setAttribute('href',p.href);const badge=new N('span');badge.className='world__count';a.append(badge);list.append(a);}
    stage.append(data);figure.append(stage,list,caption);document.body.append(figure);figure.addEventListener('world:choose', e=>choices.push(e.detail));
    const location={search:'?map=globe',hash,pathname:'/',href:'https://example.test/?map=globe'+hash,assign(href){this.href=href;}};
    const history={state:null,pushState(state,_,url){this.state=state;historyMoves.push('push');if(url?.startsWith('#'))location.hash=url;},replaceState(state,_,url){this.state=state;historyMoves.push('replace');if(url?.startsWith('#'))location.hash=url;}};
    const window=new N('window');window.devicePixelRatio=2;window.requestIdleCallback=fn=>{timers.set(++seq,{fn,at:time+1});return seq;};
    let resizeStage;
    const observe=class{constructor(fn){this.fn=fn;}observe(){}disconnect(){}};
    const motionListeners = new Set();
    const media=q=>({get matches(){return q.includes('max-width')?phone:q.includes('coarse')?phone:q.includes('reduced-motion')?reduced:false;},
      addEventListener(type,fn){if(type==='change'&&q.includes('reduced-motion'))motionListeners.add(fn);},
      removeEventListener(type,fn){if(type==='change'&&q.includes('reduced-motion'))motionListeners.delete(fn);}});
    const preferences=new Map(Object.entries(savedMotion));
    const context = {
      localStorage: {getItem:key=>preferences.get(key) ?? null,setItem:(key,value)=>preferences.set(key,value)},
      document, window, location, history, URL, URLSearchParams, AbortController, console,
      matchMedia: media, navigator: { platform: 'test' }, performance: { now: () => time },
      getComputedStyle: () => ({ getPropertyValue: () => reduced ? '1ms' : '1400ms', scrollPaddingTop: '88px' }),
      innerHeight: 1000, scrollY: 0, scrollTo() {},
      ResizeObserver: class extends observe {
        observe(target) { if (target === stage) resizeStage = this.fn; }
      }, IntersectionObserver: observe,
      MutationObserver: class extends observe { constructor(fn) { super(fn); mutations.push(this); } },
      Image: class extends N { constructor() { super('img'); } },
      CustomEvent: class {
        constructor(type, opts = {}) { this.type = type; this.detail = opts.detail; this.cancelable = opts.cancelable; }
        preventDefault() { this.defaultPrevented = true; }
      },
      requestAnimationFrame: fn => { rafs.set(++seq, fn); return seq; },
      cancelAnimationFrame: id => rafs.delete(id),
      setTimeout: (fn, ms = 0) => { timers.set(++seq, { fn, at: time + ms }); return seq; },
      clearTimeout: id => timers.delete(id),
      fetch: async url => {
        requested.push(String(url));
        if (String(url).includes('/detail-10m-v1/')) {
          return noDetail || !String(url).endsWith('/dk.json') ? { ok: false } : { ok: true, json: async () => badDetail ? {...dkDetail, land:[null]} : dkDetail };
        }
        return { ok: true, json: async () => String(url).includes('destinations') ? destinations : geo };
      },
    };
    window.requestAnimationFrame=context.requestAnimationFrame;
    vm.createContext(context);
    const mount=vm.runInContext(source+'\nmountGlobe;',context,{filename:FILE});
    async function frames(n=10){for(let i=0;i<n;i++){time+=16;const callbacks=[...rafs.values()];rafs.clear();for(const fn of callbacks)fn(time);for(const [id,t] of [...timers])if(t.at<=time){timers.delete(id);t.fn();}await Promise.resolve();}}
    function event(type,values={}){const e={type,target:stage,pointerType:'touch',pointerId:1,button:0,clientX:150,clientY:150,detail:1,preventDefault(){this.defaultPrevented=true;},...values};stage.dispatchEvent(e);return e;}
    return {mount,episodeChoice:vm.runInContext('paperEpisodeChoice', context),packetPose:vm.runInContext('packetPose', context),traceRings:vm.runInContext('traceRings', context),figure,stage,document,frames,event,requested,choices,location,historyMoves,
      resize(width, height) {
        stage.getBoundingClientRect = () => ({ x:0, y:0, top:0, left:0, width, height, right:width, bottom:height });
        resizeStage();
      },
      setReduced(){reduced=true;for(const fn of motionListeners)fn({matches:true});},get time(){return time;},advance(ms){time+=ms;},get draws(){return draws;}};
  }
  {
    const run = makeRun();
    const chooseEpisode = run.episodeChoice;
    for (const [roll, sea, land, expected] of [
      [.00, 'kraken', true, ''], [.079, 'kraken', true, ''], [.08, 'kraken', true, 'land'],
      [.229, 'kraken', true, 'land'], [.23, 'kraken', true, ''],
      [.829, 'kraken', true, ''], [.83, 'kraken', true, 'encounter'],
      [.999, 'bermuda', false, 'mist'], [.59, 'bermuda', false, ''],
      [.689, undefined, true, 'land'], [.69, undefined, true, ''],
      [.99, undefined, false, ''],
    ]) assert.equal(chooseEpisode(roll, sea, land), expected, 'paper atlas episode policy');
    const pose = run.packetPose;
    for (const [phase, berth] of [[0,0],[.045,0],[.10,0],[.5,1],[.55,1],[.6,1],[1,0]]) {
      const [position,,wake] = pose(phase);
      assert.equal(position, berth, 'turns and rests are at a berth');
      assert.equal(wake, 0, 'docked ships leave no wake');
    }
    assert.ok(pose(.27)[0] < pose(.33)[0] && pose(.77)[0] > pose(.83)[0]);
    assert.deepEqual(Array.from(pose(.3).slice(1)), [1,1]);
    assert.deepEqual(Array.from(pose(.8).slice(1)), [-1,1]);
    assert.ok(pose(.11)[0] < .005 && 1-pose(.49)[0] < .005, 'departure and arrival ease near port');

  }
  // Run the actual texture-path builder on the public 110m and 50m rings.
  // This path recorder mimics filled point checks; browser WebGL verifies pixels separately.
  {
    const {traceRings} = makeRun();
    const atlas50 = JSON.parse(await fs.readFile(path.join(ROOT, 'src/assets/geo/borders-50m.json'), 'utf8'));
    const insideRing = (ring, x, y) => {
      let hit = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i], [xj, yj] = ring[j];
        if ((yi > y) !== (yj > y) && x < xi + (xj - xi) * (y - yi) / (yj - yi)) hit = !hit;
      }
      return hit;
    };
    const fills = (rings) => {
      const paths = [];
      let path;
      traceRings({
        beginPath() { path = []; }, moveTo(x,y) { path.push([x,y]); },
        lineTo(x,y) { path.push([x,y]); }, closePath() {}, fill() { paths.push(path); },
      }, rings, 360, 180);
      return (lon, lat) => paths.some(points => insideRing(points, lon + 180, 90 - lat));
    };
    for (const atlas of [allGeo, atlas50]) {
      const land = fills(atlas.countries.find(x=>x.id==='aq').rings);
      for (const longitude of [-179.8,-90,0,90,179.8]) {
        assert.ok(land(longitude,-89.5), 'South Pole remains land through the full longitude range');
        assert.equal(land(longitude,-58), false, 'Southern Ocean stays water');
      }
      assert.ok(land(0,-80), 'interior ice');
      assert.equal(land(0,-67), false, 'water off the Antarctic coast');
    }
    const ordinarySeam = fills([[179,12,-179,12,-179,11,179,11,179,12]]);
    assert.ok(ordinarySeam(179.5,11.5) && ordinarySeam(-179.5,11.5), 'ordinary dateline rings still wrap to both edges');
    assert.equal(ordinarySeam(0,11.5), false, 'ordinary islands do not fill the rest of the world');
  }
  // Both navigation modes, pointer types and motion preferences run from mount.
  for(const options of [{},{savedMotion:{'ibp-atlas-rotation':'pause','ibp-atlas-smooth-zoom':'off'}},{phone:true},{reduced:true},{phone:true,reduced:true},{single:true},{single:true,phone:true},{phone:true,reduced:true,hash:'#region=europe'},{phone:true,reduced:true,noDetail:true},{phone:true,reduced:true,badDetail:true},{countriesIndex:true},{countriesIndex:true,phone:true,reduced:true},{reduced:true,savedMotion:{'ibp-atlas-rotation':'play','ibp-atlas-smooth-zoom':'on'}}]) {
    const name=JSON.stringify(options);const run=makeRun(options);let fails=[];
    try {
      const api=await run.mount(run.figure,{onFail:why=>fails.push(why)});
      await run.frames(12);assert.equal(run.figure.dataset.globe,'on');assert.ok(run.draws>0);assert.deepEqual(fails,[]);if(options.hash){assert.equal(api.debug.lv.region,'europe');assert.deepEqual([...run.choices.at(-1).nations],['dk','nl']);}
      if(!options.single){
        assert.equal(api.debug.levels,true);
        const ink = run.stage.querySelector('.world__paper-ink');
        assert.ok(ink, 'focused atlas has a separate illustration layer');
        assert.equal(ink.getAttribute('aria-hidden'), 'true');
        assert.equal(ink.getAttribute('focusable'), 'false');
        const kraken = ink.querySelector('[data-ink-id="north-sea"]');
        assert.equal(kraken.getAttribute('data-creature'), 'kraken');
        assert.equal(kraken.querySelectorAll('.paper-kraken__arm').length, 6, 'arms are articulated separately');
        assert.equal(kraken.querySelector('.paper-kraken__ship'), null, 'the offshore sticker no longer invents ship traffic');
        const packet = ink.querySelector('.paper-packet');
        assert.equal(packet.getAttribute('data-paper-packet'), 'harwich-hellevoetsluis');
        assert.equal(packet.querySelectorAll('.paper-packet__berth').length, 2);
        assert.ok(packet.querySelector('.paper-packet__sail'));
        assert.ok(kraken.querySelector('.paper-kraken__wake'));
        assert.equal(ink.querySelector('[data-ink-id="pacific"]').getAttribute('data-creature'), 'wyrm');
        assert.equal(ink.querySelector('[data-ink-id="new-england-serpent"]').getAttribute('data-creature'), 'serpent');
        assert.ok(ink.querySelector('[data-ink-id="gr-pegasus"]').querySelector('.paper-heritage__wing'));
        assert.ok(ink.querySelector('[data-ink-id="fi-rovaniemi"]').querySelector('.paper-heritage__sleigh'));
        if (!options.hash) assert.equal(ink.hasAttribute('data-shown'), false, 'desk globe has no close-map ornaments');
        const desk = run.stage.querySelector('.world__desk');
        if (!options.hash) {
          assert.ok(desk?.querySelector('.world__desk-stand') && desk.querySelector('.world__desk-ring'), 'world needs its antique holder');
          assert.equal(desk.style.opacity, '1');
          assert.equal(run.stage.querySelector('.world__region-count'),null,'world labels contain no counts');
          assert.equal(run.stage.querySelector('.world__thread').getAttribute('d'),'','world labels have no connector paths');
          const labels=run.stage.querySelectorAll('.world__cluster[data-kind="region"]:not([hidden])');
          assert.ok(labels.length,'at least one visible continent has an anchored label');
          assert.ok(labels.every(n=>!/university|universities|\d/.test(n.getAttribute('aria-label'))));

        }
        assert.equal(run.figure.querySelector('.world__zoom-motion'),null,'zoom runs by default without a separate switch');
        assert.equal(run.figure.querySelector('.world__rotation'),null,'rotation runs by default without a separate switch');
        if (options.reduced && !options.hash) {
          const start=api.debug.view.lon;
          const weather = JSON.stringify(api.debug.weather());
          await run.frames(90);
          assert.equal(api.debug.view.lon,start,'reduced motion stops idle rotation even with an old play setting');
          assert.equal(JSON.stringify(api.debug.weather()),weather,'reduced motion freezes cloud and ocean animation');
        }
        if (!options.reduced) {
          const start=api.debug.view.lon;
          const weather=api.debug.weather();
          run.event('pointerenter',{pointerType:'mouse'});
          await run.frames(60);
          assert.notEqual(api.debug.view.lon,start,'a parked mouse must never stop idle rotation');
          assert.notEqual(api.debug.weather().clouds,weather.clouds,'ordinary world view moves cloud cover');
          assert.notEqual(api.debug.weather().water,weather.water,'ordinary world view animates the ocean');
          run.event('pointerdown',{pointerType:'mouse'});
          const held=api.debug.view.lon;await run.frames(60);
          assert.equal(api.debug.view.lon,held,'a held pointer must stop idle rotation');
          run.event('pointerup',{pointerType:'mouse'});await run.frames(95);
          assert.notEqual(api.debug.view.lon,held,'idle resumes after releasing the pointer');
        }
        const worldAlt = api.debug.view.alt;
        assert.equal(api.show({region:'europe'}),true);
        if (!options.reduced) {
          assert.equal(api.debug.travel()?.clouds,true,'world-to-continent crosses the cloud deck');
          await run.frames(12);
          const before = api.debug.view.alt;
          const centre = api.debug.mineAt(api.debug.view.lat, api.debug.view.lon).x;
          assert.ok(before < worldAlt, 'zoom starts without a second click');
          run.resize(options.phone ? 350 : 960, options.phone ? 320 : 530);
          assert.equal(api.debug.view.alt, before, 'refitting must not jump to the destination');
          const refitted = api.debug.mineAt(api.debug.view.lat, api.debug.view.lon).x;
          assert.ok(Math.abs(refitted - centre) < 3, 'keep the point in view when a side panel opens');
          await run.frames(12);
          const during = api.debug.view.alt;
          assert.ok(during < before);
          run.advance(1800);
          await run.frames(1);
          assert.ok(api.debug.view.alt > during * 0.8, 'a delayed frame cannot skip the descent');
          run.resize(options.phone ? 360 : 1000, options.phone ? 360 : 600);
        }
        await run.frames(130);
        assert.equal(desk.style.display, 'none');
        assert.equal(ink.hasAttribute('data-shown'), true, 'close maps get paper ink');
        assert.equal(ink.hasAttribute('data-water-moving'), !options.reduced, 'waves follow reduced motion without hiding the ink');
        const inkWaves = ink.querySelectorAll('.world__paper-wave[data-placed]');
        assert.ok(inkWaves.length <= (options.reduced ? 0 : options.phone ? 7 : 12), 'temporary wave crests are bounded; reduced motion leaves no static decals');
        for (const wave of inkWaves) {
          const [x,y] = wave.getAttribute('transform').match(/-?[\d.]+/g).map(Number);
          assert.equal(api.debug.pickAt(x,y)?.country, null, 'wave strokes are anchored in water');
          assert.ok(api.debug.hits().every(h => Math.hypot(x-h.x, y-h.y) > 10), 'waves do not cover result markers');
        }
        const steady = run.draws;
        await run.frames(35);
        assert.equal(run.draws, steady, 'animated SVG waves do not wake settled WebGL');
        assert.equal(api.debug.lv.level,'region');assert.equal(run.choices.at(-1).kind,'region');assert.deepEqual([...run.choices.at(-1).nations],['dk','nl']);
        assert.ok(run.requested.every(u=>!u.includes('/detail-10m-v1/')), 'detail was fetched in the world or region');
        if(!options.reduced && !options.phone) {
          api.debug.pause();
          const pose=()=>['lat','lon','alt'].map(k=>api.debug.view[k]);
          let target, middle;
          for(let i=0;i<2;i++){
            const beforeZoom = api.debug.view.alt;
            api.show({country:'dk'});
            assert.equal(api.debug.travel()?.clouds,false,'continent-to-country stays below the clouds');
            assert.equal(api.debug.travel()?.simpleZoom,true,'continent-to-country is a direct zoom');
            assert.ok(api.debug.stepTo(.25));
            assert.equal(ink.hasAttribute('data-shown'), false, 'paper art is not part of either flight');
            const first = api.debug.view.alt;
            assert.ok(first < beforeZoom,'country zoom never climbs before descending');
            assert.ok(api.debug.stepTo(.5));
            assert.ok(api.debug.view.alt < first,'country zoom descends continuously');
            const pins=run.stage.querySelector('.world__pins');
            assert.equal(pins.inert,true);
            assert.equal(Number(pins.style.opacity),0);
            if(i)assert.deepEqual(pose(),middle,'repeat flight follows the same route');
            middle=pose();
            api.debug.stepTo(1);
            assert.equal(pins.inert,false);
            if(i)assert.deepEqual(pose(),target,'repeat flight lands on the same view');
            target=pose();
            api.show({region:'europe'});
            api.debug.stepTo(.5);
            pose().forEach((v,k)=>assert.ok(Math.abs(v-middle[k])<1e-6,'outbound flight retraces the route'));
            api.debug.stepTo(1);
          }
          api.debug.resume();
          await run.frames(5);
        }
        const markers = run.stage.querySelectorAll('.world__cluster[data-kind="country"]:not([hidden])');
        assert.equal(markers.length, 2, 'both destinations are marked');
        for (const marker of markers) assert.equal(marker.firstChild.textContent, '2', 'every marker keeps its count');
        if(options.phone) {
          assert.equal(run.stage.querySelector('.world__thread').getAttribute('d'),'','phone counts have no connector paths');
          assert.ok(api.debug.hits().every(h=>!h.anchor),'no mobile count may depend on an off-land callout');
          const startAlt=api.debug.view.alt;
          run.figure.querySelectorAll('.world__btn').find(button=>button.getAttribute('aria-label')==='Zoom in').dispatchEvent({type:'click'});
          await run.frames(130);
          assert.equal(api.debug.lv.level,'region','phone zoom must not select a country');
          assert.ok(api.debug.view.alt<startAlt,'phone zoom reveals more map detail');
          run.figure.querySelectorAll('.world__btn').find(button=>button.getAttribute('aria-label')==='Zoom out').dispatchEvent({type:'click'});
          await run.frames(130);
          assert.equal(api.debug.view.alt,startAlt,'phone can return to the regional view');
        }
        const nl = markers.find(node => node.dataset.atlasKey === 'c:nl');
        const dk = api.debug.hits().find(h => h.key === 'c:dk');
        assert.ok(nl && dk, 'both map hit targets exist');
        // During a stage height transition the painted number can still be
        // at the last frame while the projected hit cache has a new layout.
        const view = nl.firstChild, box = view.getBoundingClientRect.bind(view);
        view.getBoundingClientRect = () => ({left:dk.x - 7,right:dk.x + 7,top:dk.y - 7,bottom:dk.y + 7});
        run.event('click', { target: view, clientX: dk.x, clientY: dk.y });
        view.getBoundingClientRect = box;
        await run.frames(130);
        assert.equal(api.debug.lv.country, 'nl', 'click on the number opens its own country');
        assert.equal(api.show({country:'dk'}),true);await run.frames(130);assert.equal(api.debug.lv.country,'dk');
        assert.equal(api.debug.closeDetail().painted, (options.noDetail || options.badDetail) ? '' : 'dk');
        const countryAlt=api.debug.view.alt;
        assert.ok(countryAlt < worldAlt, 'a country is framed closer than the world');
        const zoomControl=label=>run.figure.querySelectorAll('.world__btn').find(button=>button.getAttribute('aria-label')===label);
        zoomControl('Zoom in').dispatchEvent({type:'click'});
        await run.frames(130);
        assert.equal(api.debug.lv.country,'dk','country zoom must not leave the country');
        assert.ok(api.debug.view.alt<countryAlt,'country zoom shows more detail without switching views');
        zoomControl('Zoom out').dispatchEvent({type:'click'});
        await run.frames(130);
        assert.equal(api.debug.view.alt,countryAlt,'country zoom returns to the fitted country frame');

        api.show({bounds:{north:70,south:40,west:-10,east:30},label:'Nearby'});await run.frames(130);api.show({country:'dk'});await run.frames(130);assert.equal(run.choices.at(-1).kind,'country');assert.equal(run.choices.at(-1).id,'dk');
        api.setCounts(new Map([['nl',1],['nl-ut',2]]));await run.frames(5);
        const schools=api.debug.places.flatMap(p=>p.subs);
        const school=schools.find(p=>p.id==='dk-aa');
        assert.equal(school.dim,true);
        const nlSchool=schools.find(p=>p.id==='nl-ut');
        assert.equal(nlSchool.dim,false);
        const hit=api.debug.hits().find(h=>h.key==='s:dk-aa');
        assert.ok(hit,'country school hit missing');
        const coordinate=api.debug.mineAt(school.lat,school.lon);
        assert.equal(hit.x,Math.round(coordinate.x),'pin tip remains at its campus longitude');
        assert.equal(hit.y,Math.round(coordinate.y),'pin tip remains at its campus latitude');
        assert.ok(hit.head && Math.abs(hit.head.x-hit.x)>=2 && hit.head.y<hit.y-10,'enamel head visibly leans without shifting the tip');
        const pin={target:school.node,clientX:hit.head.x,clientY:hit.head.y};
        const before=run.location.href, beforeHash=run.location.hash, beforeChoices=run.choices.length;
        const rail=run.figure.querySelector('.world__country-rail');
        const guide=rail.querySelector('.world__atlas-country-link');
        const row=rail.querySelector('button[data-id="dk-aa"]');
        const preview=run.stage.querySelector('.world__school-preview');
        assert.match(guide.textContent,/Country Guide.*See all study opportunities in this country/);
        run.event('click',pin);
        assert.equal(run.location.href,before,'first tap must not navigate');
        assert.equal(run.location.hash,beforeHash,'preview must not change the country URL');
        assert.equal(run.choices.length,beforeChoices,'preview must not replace the filter');
        assert.equal(row.getAttribute('aria-pressed'),'true');
        assert.equal(school.selected,true);
        assert.equal(preview.getAttribute('href'),'/universities/dk-aa/');
        assert.equal(preview.hidden,false);
        run.event('keydown',{key:'Escape'});
        assert.equal(preview.hidden,true);
        assert.equal(row.getAttribute('aria-pressed'),'false');
        row.dispatchEvent({type:'click'});
        assert.equal(preview.hidden,false);
        run.event('click',{...pin,detail:2});
        assert.equal(run.location.href,'/universities/dk-aa/');
        assert.equal(nlSchool.dim,false);
        if (options.phone && options.reduced && !options.hash && !options.noDetail && !options.badDetail && !options.countriesIndex) {
          // Jump the test camera to a nearby country, then use the actual
          // public wheel event. This puts the test close to a border without
          // hundreds of synthetic drag events.
          api.debug.flyTo({lat:52.15,lon:5.5,alt:.17});
          await run.frames(8);
          assert.ok(!api.debug.hits().some(h=>h.key.startsWith('s:nl-')),'another country does not show pins without a deliberate action');
          const weather = JSON.stringify(api.debug.weather());
          const cardCountry = ()=>run.figure.querySelector('.world__country-name')?.textContent;
          const alt=api.debug.view.alt;
          run.event('pointerdown'); run.event('pointerup');
          const pushes=run.historyMoves.filter(v=>v==='push').length;
          run.event('wheel',{deltaX:8,deltaY:0,deltaMode:0});
          await run.frames(15);
          assert.equal(api.debug.lv.country,'dk','crossing a border does not switch mid-pan');
          assert.ok(!api.debug.hits().some(h=>h.key.startsWith('s:nl-')),'the pan must settle before revealing neighbouring pins');
          await run.frames(32);
          assert.equal(api.debug.lv.country,'nl','centre settles on the new country');
          assert.ok(api.debug.hits().some(h=>h.key.startsWith('s:nl-')) && !api.debug.hits().some(h=>h.key.startsWith('s:dk-')),'the focus change replaces the pins, rather than adding clutter');
          assert.match(cardCountry(),/Netherlands/);
          assert.equal(api.debug.view.alt,alt,'automatic country switch preserves zoom');
          assert.equal(run.choices.at(-1).id,'nl','programme filter follows settled country');
          assert.equal(run.historyMoves.filter(v=>v==='push').length,pushes,'panning does not flood history');
          assert.equal(JSON.stringify(api.debug.weather()),weather,'weather stops when browsing countries');

          api.show({country:'dk'}); await run.frames(50);
          api.debug.flyTo({lat:52.4,lon:5.65,alt:.17}); await run.frames(50);
          const rect=run.stage.getBoundingClientRect();
          const candidates=[];
          for(let row=1;row<10;row++)for(let col=1;col<10;col++) {
            const x=rect.width*col/10,y=rect.height*row/10;
            if(api.debug.pickAt(x,y)?.country==='nl' && api.debug.hits().every(h=>Math.hypot(h.x-x,h.y-y)>50)) candidates.push({x,y});
          }
          assert.ok(candidates.length,'test has a selectable patch of Dutch land apart from pins');
          run.event('click',{clientX:candidates[0].x,clientY:candidates[0].y});
          await run.frames(8);
          assert.equal(api.debug.lv.country,'nl','country land can be selected directly');
          const nearby=api.debug.hits().find(h=>h.key==='s:nl-ut');
          assert.ok(nearby,'land selection populates the new country pins');
          run.event('click',{target:nlSchool.node,clientX:nearby.head.x,clientY:nearby.head.y});
          await run.frames(8);
          assert.equal(run.stage.querySelector('.world__school-preview').getAttribute('href'),'/universities/nl-ut/');
          assert.equal(api.debug.view.alt,.17,'explicit land selection and pin preview preserve zoom');

        }
        assert.equal(api.show({place:'dk-aa'}),true);await run.frames(5);
        api.reset();await run.frames(130);assert.equal(api.debug.lv.level,'world');
        assert.equal(ink.hasAttribute('data-shown'),false,'returning to the desk globe hides the paper art');
        assert.equal(desk.style.opacity, '1');
        assert.notEqual(desk.style.display, 'none');
        if (options.reduced && !options.hash) {
          api.show({region:'europe'});
          assert.equal(api.debug.travel(),null,'reduced motion arrives instantly even with an old smooth zoom setting');
          api.reset();
          assert.equal(api.debug.view.alt,worldAlt);
        }
        assert.equal(api.debug.closeDetail().painted,'');
        assert.equal(run.requested.filter(u=>u.includes('/detail-10m-v1/dk.json')).length,1,'repeat visit refetched a detail packet');
      }else{
        assert.equal(run.stage.querySelector('.world__paper-ink'),null,'single-country widget remains untouched');
        api.setCounts(new Map([['dk-aa',3]]),{selected:'dk-aa'});await run.frames(5);assert.equal(api.debug.places.find(p=>p.id==='dk-aa').selected,true);assert.equal(api.debug.places.find(p=>p.id==='dk-co').dim,true);
        api.show({country:'dk'});await run.frames(130);
        api.show({place:'dk-aa'});await run.frames(130);
        api.reset();await run.frames(130);
      }
      run.event('pointerdown');run.event('pointermove',{clientX:180,clientY:152});run.event('pointerup',{clientX:180,clientY:152});await run.frames(8);
      run.event('pointerdown',{pointerId:2,clientX:180});run.event('pointerdown',{pointerId:3,clientX:240});run.event('pointermove',{pointerId:3,clientX:260});run.event('pointerup',{pointerId:2,clientX:180});run.event('pointerup',{pointerId:3,clientX:260});await run.frames(130);
      run.event('wheel',{ctrlKey:true,deltaY:100,deltaMode:0});await run.frames(130);
      const view=api.debug.view;for(const k of ['lat','lon','alt'])assert.ok(Number.isFinite(view[k]),`${k} not finite`);
      if(!options.reduced){api.debug.flyTo({lat:45,lon:10,alt:0.6});await run.frames(2);run.setReduced();assert.equal(api.debug.view.lat,45);assert.equal(api.debug.view.lon,10);assert.equal(api.debug.view.alt,0.6);await run.frames(5);assert.equal(api.debug.view.lon,10);}
      assert.deepEqual(fails,[]);api.destroy();
    } catch (error) { throw new Error(`Globe runtime ${name}: ${error.message}`, { cause: error }); }
  }
  return 11;
}
