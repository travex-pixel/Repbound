import { build } from 'esbuild';
import { chromium } from 'playwright';
import { expect, it } from 'vitest';
import { hasChromium } from './helpers/silhouette';

it.skipIf(!hasChromium)(
  'front portraits fit the cell and grow in the trained region on both frames',
  async () => {
    const bundle = await build({
      write: false,
      bundle: true,
      stdin: {
        resolveDir: process.cwd(),
        contents: `
    import {moves} from './src/ui/athlete/director';
    import {lines} from './src/ui/athlete/outfits';
    import {kitIds,fullKit} from './src/core/character/style';
    import {portrait} from './src/render/athlete/portrait';
    import {computeProgress} from './src/core/progression';
    const canvas=document.createElement('canvas');
    canvas.width=80;canvas.height=112;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    function session(region,n,targets){
      return computeProgress(Array.from({length:n},(_,i)=>{
        const dt=new Date(Date.UTC(2023,0,i*2+1)).toISOString();
        return {id:'w'+i,category:'strength',region,targets,durationMin:50,performedAt:dt,loggedAt:dt,source:{kind:'manual'}};
      })).morphology;
    }
    const upper=session('upper',100), lower=session('lower',100), novice=session('full',0);
    const push=session('upper',200,['chest','arms'])
    const pull=session('upper',200,['back','arms'])
    const arms=session('upper',200,['shoulders','arms'])
    const rows=[];
    for (const frame of ['male','female'])for(const build of [0,.5,1]){
      const a={frame,build,skinTone:3,hairStyle:4,hairColor:2,eyeColor:0,height:build};
      function draw(m,action='idle',index=0,rear=false){
        ctx.clearRect(0,0,80,112);
        portrait(ctx,a,m,action,index,false,rear);
        const data=ctx.getImageData(0,0,80,112).data;
        let shoulders=0, legs=0;
        for(let i=0;i<data.length;i+=4){
          if(!data[i+3])continue;
          const x=i/4%80,y=Math.floor(i/320);
          if(x===0||x===79||y===0||y===111)throw Error('clipped '+frame+' '+action+' '+build+' at '+x+','+y+' '+index);
          if(y>=32&&y<45)shoulders++;
          if(y>=65&&y<97)legs++;
        }
        return {shoulders,legs};
      }
      for(const m of [push,pull,arms]){
        if(draw(m).shoulders<=draw(novice).shoulders)throw Error('no upper growth');
        for(const rear of [true,false])for(const action of ['idle','proud'])draw(m,action,0,rear);
      }
      if(draw(session('upper',100,['biceps'])).shoulders===draw(session('upper',100,['triceps'])).shoulders) throw Error('identical arm area');
      if(draw(session('lower',100,['quads'])).legs===draw(session('lower',100,['hamstrings'])).legs) throw Error('identical thigh area');
      const colours = new Set();
      for (let month=1; month<=12; month++){
        a.wear={top:frame==='female'?'sports-top':'tee',bottom:'shorts',color:0,lakeKit:month,lakeBand:month};
        draw(upper);
        colours.add(canvas.toDataURL());
        draw(lower,'proud',0,true);
      }
      if(colours.size!==12)throw Error('indistinguishable editions '+frame);
      const kits=new Set();
      for(const id of kitIds){
        a.wear=fullKit({top:'singlet',bottom:'shorts',color:0},id);
        const start=draw(novice);
        if(draw(upper).shoulders<=start.shoulders || draw(lower).legs<=start.legs)throw Error('outfit hides training '+id+' '+frame+' '+build);
        draw(upper);kits.add(canvas.toDataURL());
        draw(lower,'proud',0,true);draw(push,'wave',6);
      }
      if(kits.size!==kitIds.length||kits.size!==9)throw Error('missing collection art '+frame);
      const pro=new Set();
      for(const wear of Object.values(lines.Pro)){
        a.wear=wear;
        const base=draw(novice);
        if(draw(upper).shoulders<=base.shoulders || draw(lower).legs<=base.legs)
          throw Error('training hidden by '+wear.cut+' '+frame+' '+build);
        draw(upper);pro.add(canvas.toDataURL());
        draw(lower,'proud',0,true);draw(push,'wave',6);draw(novice,'stride',4);
      }
      if(pro.size!==4)throw Error('missing Pro kit art '+frame);
      const summer=new Set();
      for(const wear of [...Object.values(lines.Coast),...Object.values(lines.Club)]){
        a.wear=wear;
        draw(upper);summer.add(canvas.toDataURL());
        draw(lower,'proud',0,true);draw(push,'wave',6);draw(novice,'stride',4);
      }
      if(summer.size!==8)throw Error('missing summer outfit art '+frame);
      delete a.wear;
      if (frame==='female') {
        const neck=()=>{
          draw(novice);
          return ctx.getImageData(39,26,2,1).data.join(',');
        };
        const exposed=neck();
        a.hairStyle=0;
        if(neck()!==exposed)throw Error('long hair painted over the throat');
        a.hairStyle=4;
      }
      rows.push({novice:draw(novice),upper:draw(upper),lower:draw(lower)});
      for(const pose of ['wave','proud','stride','rest'])for(const i of [0,4,12])draw(upper,pose,i);
    }
    canvas.width=240;canvas.height=170;
    for(const frame of ['male','female']){
      const signatures=new Set();
      const look={frame,build:.5,skinTone:3,hairStyle:4,hairColor:2,eyeColor:0};
      for(const move of Object.values(moves)){
        const frames=new Set();
        for(const index of [0,7,15,21,29]){
          ctx.clearRect(0,0,240,170);
          ctx.save();ctx.translate(80,45);
          portrait(ctx,look,upper,move,index);
          ctx.restore();
          frames.add(canvas.toDataURL());
        }
        if(frames.size<3)throw Error('static action '+frame+' '+move);
        signatures.add([...frames].join('|'));
      }
      if(signatures.size!==15)throw Error('duplicate actions on '+frame);
    }
    window.masks=rows;
  `,
      },
    });
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
      expect(errors).toEqual([]);
      type Row = Record<'upper' | 'lower' | 'novice', { shoulders: number; legs: number }>;
      const rows = await page.evaluate(() => (window as unknown as { masks: Row[] }).masks);
      expect(rows).toHaveLength(6);
      for (const row of rows) {
        expect(row.upper.shoulders).toBeGreaterThan(row.novice.shoulders);
        expect(row.lower.legs).toBeGreaterThan(row.upper.legs);
      }
    } finally {
      await browser.close();
    }
  },
  15000
);
