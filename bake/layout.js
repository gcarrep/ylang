(()=>{
 scene.updateMatrixWorld(true);
 const triangles=[],charts=[],bindings=[],packed=[],points=[];
 let stats={};
 const push=(arr,v)=>arr.push(v.x,v.y,v.z);
 for(const [id,m] of studyMeshes().entries()){
   const g=m.geometry,mat=m.material;
   const {position:p,normal:n,color:rgb}=g.attributes;
   const pos=i=>V().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
   const norm=i=>V().fromBufferAttribute(n,i).transformDirection(m.matrixWorld);
   const col=mat.color?.clone()||C(0xedc237);
   if(mat.map===woodMap)col.multiply(C(0xb77848));
   else if(mat.map&&mat.isMeshStandardMaterial&&!rgb)col.multiply(C(0xdec09b));
   const isStructure=structure.includes(m),isDeck=m.name.startsWith('Filao');
   const name=isStructure?(mat===wood?'wood':mat===paint?'walls':mat===limestone?'floor':'other'):(m.name||m.parent.name||'sofa');
   const color=i=>rgb?V().fromBufferAttribute(rgb,i).multiply(V(col.r,col.g,col.b)):V(col.r,col.g,col.b);
   const index=i=>g.index?g.index.getX(i):i;
   for(let instance=0;instance<(m.isInstancedMesh?m.count:1);instance++){
     const transform=new T.Matrix4();
     if(m.isInstancedMesh)m.getMatrixAt(instance,transform);
     const pts=Array.from({length:p.count},(_,i)=>pos(i).applyMatrix4(transform));
     for(let j=0;j<(g.index?.count||p.count);j+=3){
       const a=pts[index(j)], b=pts[index(j+1)],c=pts[index(j+2)];
       if(min(a.y,b.y,c.y)>4.88||max(a.y,b.y,c.y)<-.05)continue;
       for(const v of [a,b,c,color(index(j))])push(triangles,v);
     }
   }
   if(m.isInstancedMesh||mat===shingles||mat===plain||mat.isMeshBasicMaterial||name.startsWith('Bosch'))continue;
   const binding={id,count:p.count,uv:[]};
   const boxFaces=(g.type==='BoxGeometry'&&p.count===24)||g.type==='PlaneGeometry';
   if(!boxFaces&&!faces.has(m)){
     if(!isDeck&&p.count<150)continue;
     binding.vertex=true;
     binding.start=points.length;
     for(let i=0;i<p.count;i++)points.push([pos(i),norm(i)]);
   }else{
     const round=boxFaces?Array.from({length:p.count/4},(_,i)=>[i*4,norm(i*4)]):faces.get(m);
     for(const [i,outward] of round){
       const verts=[0,1,boxFaces?3:2,boxFaces?2:3].map(j=>pos(i+j));
       const [a,b,c,d]=verts;
       const center=a.clone().add(b).add(c).add(d).multiplyScalar(.25);
       const {x,y,z}=center;
       const w=max(a.distanceTo(b),d.distanceTo(c)),h=max(a.distanceTo(d),b.distanceTo(c));
       if(min(w,h)<.006||max(w,h)<.046)continue;
       const normal=boxFaces?outward:outward?outward.clone().transformDirection(m.matrixWorld):norm(i);
       if(isStructure){
         if(y<-.003||y>4.62||z< -6.26||abs(x+.25)>4.84)continue;
         if(mat===limestone){
           if(y<.099)continue;
           normal.set(0,1,0);
         }
         if(!outward){
           if(mat.map===woodMap&&normal.y>0)normal.negate();
           if(mat===paint&&normal.z>0)normal.negate();
         }
         if(y>2.6&&normal.y>.65&&mat.map===woodMap)continue;
         if(y<.01&&normal.y<.8)continue;
         if(mat===stucco&&y<.1)continue;
       }else if(!outward&&!boxFaces){
         // Upturned draining board, appliance fronts and folded edges.
         if(abs(normal.y)>.65&&normal.y<0)normal.negate();
       }
       if(normal.length()<.9)continue;
       const rate=!isStructure?56:mat===limestone?62:y<.01?60:mat.map===woodMap?25:36;
       const W=Math.ceil(w*rate)+1,H=Math.ceil(h*rate)+1;
       packed.push({i,W,H,verts,normal,binding,boxFaces});
       stats[name]=(stats[name]||0)+W*H;
     }
   }
   bindings.push(binding);
 }
 // Two-pixel clamped borders keep neighbouring surfaces isolated under bilinear filtering.
 const width=2048;
 let x=0,y=0,row=0;
 for(const q of packed.sort((a,b)=>b.H-a.H)){
   const {W,H,verts,normal,i,binding,boxFaces}=q;
   if(x+W+4>width){x=0;y+=row;row=0}
   charts.push(x+2,y+2,W,H);
   for(const v of [...verts,normal])push(charts,v);
   binding.uv.push(i,x+2,y+2,W,H,+boxFaces);
   x+=W+4;row=max(row,H+4);
 }
 y+=row;
 for(let i=0;i<points.length;i++){
   const [p,n]=points[i];
   charts.push(i%width,y+floor(i/width),1,1);
   for(const v of [p,p,p,p,n])push(charts,v);
 }
 const height=y+Math.ceil(points.length/width);
 console.log(stats,{triangles:triangles.length/12,points:points.length,quads:packed.length,width,height});
 return {triangles,charts,bindings:{width,height,vertexRow:y,meshes:bindings.filter(v=>v.vertex||v.uv.length)}};
})();
