/* Reusable inward-swing SVG door renderer. Lighting, sound and travel remain caller-owned. */
(function(root){'use strict';
  function mount(original,geometry,{prefix,filter='none',stripCount=12}={}){
    if(!original||!prefix)throw Error('Door sprite and unique prefix required');
    const {leaf:vertices,handle,knob}=geometry;
    const ns='http://www.w3.org/2000/svg';
    function svg(tag,attrs={}){
      const node=original.ownerDocument.createElementNS(ns,tag);
      for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
      return node;
    }
        const hinge=handle==='right'?vertices[0]:vertices[2];
        const x=Number(original.getAttribute('x')), y=Number(original.getAttribute('y'));
        const points=vertices.filter((_,i)=>i%2===0).map((v,i)=>v+','+vertices[2*i+1]).join(' ');
        const clipId=prefix;
        const group=svg('g',{transform:'translate('+x+' '+y+')','pointer-events':'none','aria-hidden':'true',visibility:'hidden'});
        const clip=svg('clipPath',{id:clipId,clipPathUnits:'userSpaceOnUse'});
        const [cx,cy,rx,ry]=knob;
        const knobShape={cx,cy,rx,ry};
        clip.append(svg('polygon',{points}),svg('ellipse',knobShape));
        const reveal=svg('g');
        const tl=vertices.slice(0,2), tr=vertices.slice(2,4), br=vertices.slice(4,6), bl=vertices.slice(6,8);
        const leftHinge=handle==='right', ht=leftHinge?tl:tr, hb=leftHinge?bl:br;
        const ft=leftHinge?tr:tl, fb=leftHinge?br:bl;
        // Unbuilt rooms default to black; the trial light profile is applied separately.
        reveal.append(svg('ellipse',{...knobShape,fill:'#000'}),
          svg('polygon',{points,fill:'#000'}));
        const leaf=svg('g',{class:'hall-door-leaf-art',filter:filter,'clip-path':'url(#'+clipId+'-aperture)'});
        // Reuse the same clipped sprite in narrow vertical strips. This allows
        // the free edge to change height while the hinge stays exactly fixed.
        const sourceId=clipId+'-art';
        const source=svg('g',{id:sourceId,'clip-path':'url(#'+clipId+')'});
        source.append(svg('image',{href:original.getAttribute('href'),x:0,y:0,width:original.getAttribute('width'),height:original.getAttribute('height')}));
        const defs=svg('defs');
        const aperture=svg('clipPath',{id:clipId+'-aperture',clipPathUnits:'userSpaceOnUse'});
        aperture.append(svg('polygon',{points}));
        defs.append(source,aperture);
        const strips=[];
        const low=Math.min(ht[0],ft[0],cx-rx),high=Math.max(ht[0],ft[0],cx+rx);
        const count=stripCount,step=(high-low)/count, height=Number(original.getAttribute('height'));
        for(let i=0;i<count;i++){
          const a=low+i*step,b=low+(i+1)*step;
          const stripId=clipId+'-strip-'+i;
          const mask=svg('clipPath',{id:stripId,clipPathUnits:'userSpaceOnUse'});
          mask.append(svg('rect',{x:a-(i===0?0:.24),y:0,width:b-a+(i===0?0:.24)+.24,height}));
          defs.append(mask);
          const outer=svg('g'), inner=svg('g',{'clip-path':'url(#'+stripId+')'});
          const use=svg('use',{href:'#'+sourceId});
          use.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href','#'+sourceId);
          inner.append(use);outer.append(inner);leaf.append(outer);
          strips.push({outer,a,b});
        }
        const edge=svg('polygon',{fill:'#533625',stroke:'#302015','stroke-width':.55});
        leaf.append(edge);
        group.append(clip,defs,reveal,leaf);
        original.after(group);

    return {group,leaf,hinge,ht,hb,ft,fb,strips,edge,reveal,tl,tr,br,bl,x,y,origin:{x,y},clipId,progress:0};
  }
  function hallLeafPose(ht,hb,ft,fb,progress,origin){
    const t=Math.max(0,Math.min(1,progress));
    const angle=t*Math.PI*0.91,cos=Math.cos(angle),sin=Math.sin(angle);
    const focal=1000,vx=836-origin.x,vy=475-origin.y;
    const hh=hb[1]-ht[1],fh=fb[1]-ft[1],zf=hh/Math.max(1,fh);
    const hx=ht[0]-vx,fx=(ft[0]-vx)*zf;
    const dx=fx-hx,dz=(zf-1)*focal;
    const side=origin.x+ht[0]<836?-1:1;
    const sign=side*(dz<0?-1:1);
    const project=(u)=>{
      const X=hx+u*(dx*cos+sign*dz*sin);
      const Z=Math.max(.30,1+u*(dz*cos-sign*dx*sin)/focal);
      const topWorld=(ht[1]-vy)*(1-u)+(ft[1]-vy)*zf*u;
      const bottomWorld=(hb[1]-vy)*(1-u)+(fb[1]-vy)*zf*u;
      return {x:vx+X/Z,top:vy+topWorld/Z,bottom:vy+bottomWorld/Z};
    };
    return {project,angle};
  }
  function poseDoor(layer, progress) {
      const {group,leaf,hinge,ht,hb,ft,fb,strips,edge,origin}=layer;
      layer.progress=progress;
      group.setAttribute('visibility',progress>0?'visible':'hidden');
      if(progress<=0){returnToClosed(leaf,edge);}
      const pose=hallLeafPose(ht,hb,ft,fb,progress,origin);
      const dx=ft[0]-hinge;
      const sample=x=>{
        const u=(x-hinge)/dx,q=pose.project(u);
        const ot=ht[1]+(ft[1]-ht[1])*u;
        const ob=hb[1]+(fb[1]-hb[1])*u;
        const scale=(q.bottom-q.top)/Math.max(1,ob-ot);
        return {...q,scale,shift:q.top-ot*scale};
      };
      for(const {outer,a,b} of strips){
        const mid=(a+b)/2,v=sample(mid),va=sample(a),vb=sample(b);
        const sx=(vb.x-va.x)/Math.max(.01,b-a);
        const center=(ht[1]+hb[1])/2;
        const shear=((vb.scale-va.scale)*center+vb.shift-va.shift)/Math.max(.01,b-a);
        outer.setAttribute('transform','matrix('+[sx,shear,0,v.scale,v.x-sx*mid,v.shift-shear*mid].join(' ')+')');
      }
      const q=pose.project(1),thickness=Math.sign(dx)*Math.max(.7,Math.abs(dx)*.033)*Math.sin(pose.angle);
      edge.setAttribute('points',[[q.x,q.top],[q.x+thickness,q.top+Math.abs(thickness)*.22],[q.x+thickness,q.bottom-Math.abs(thickness)*.22],[q.x,q.bottom]].map(p=>p.join(',')).join(' '));
      edge.setAttribute('opacity',String(Math.min(1,Math.sin(pose.angle)*1.25)));
      // Never pop the leaf out of existence. At wide-open it is naturally
      // hidden by the wall, or a visible edge remains inside the opening.
      leaf.setAttribute('visibility','visible');
  }
  function returnToClosed(leaf,edge){
    leaf.setAttribute('visibility','hidden');
    edge.setAttribute('opacity','0');
  }
  async function animate(opening,apply,{duration=620,requestFrame=root.requestAnimationFrame?.bind(root)}={}){
    if(typeof requestFrame!=='function')duration=0;
    if(duration>0)await new Promise(resolve=>{
      let start=null;
      function frame(now){
        if(start===null)start=now;
        const t=Math.min(1,(now-start)/duration),eased=t*t*(3-2*t);
        apply(opening?eased:1-eased);
        if(t<1)requestFrame(frame);else resolve();
      }
      requestFrame(frame);
    });
    apply(opening?1:0);
  }

  root.DungeonDoorMotionV1=Object.freeze({version:'1.0.0',mount,project:hallLeafPose,pose:poseDoor,animate});
})(window);
