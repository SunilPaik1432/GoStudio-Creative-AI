
export function qualityReport(pixels:Uint8ClampedArray,width:number,height:number) {
  let sum=0, squares=0, count=0, clipped=0;
  const stride=Math.max(1,Math.floor(pixels.length/40000))*4;
  for(let i=0;i<pixels.length;i+=stride){
    if(pixels[i+3]<128)continue;
    const y=pixels[i]*.2126+pixels[i+1]*.7152+pixels[i+2]*.0722;
    sum+=y;squares+=y*y;count++;
    if(y<4||y>251)clipped++;
  }
  if(!count)return "No opaque subject detected. Check the background key.";
  const mean=sum/count,contrast=Math.sqrt(Math.max(0,squares/count-mean*mean));
  const notes=[];
  if(Math.min(width,height)<720) notes.push("Short edge below 720 px.");
  if(contrast<25)notes.push("Low tonal contrast.");
  if(clipped/count>.2)notes.push("Check clipped shadows or highlights.");
  return "Luminance "+Math.round(mean)+"/255. "+(notes.join(" ")||"No exposure or size warnings.");
}

export type Point = {x:number;y:number};
export type Box = {start:Point;end:Point};

// Flood from the edges to preserve matching details inside the subject.
export function keyEdges(data:Uint8ClampedArray,width:number,height:number,color:string,tolerance:number){
  const key=parseInt(color.slice(1),16);
  const queue=new Uint32Array(width*height);
  let head=0,tail=0;
  function visit(i:number){
    const p=i*4;
    if(!data[p+3])return;
    const r=data[p]-(key>>16),g=data[p+1]-((key>>8)&255),b=data[p+2]-(key&255);
    if(r*r+g*g+b*b>tolerance*tolerance)return;
    data[p+3]=0;
    queue[tail++]=i;
  }
  for(let x=0;x<width;x++){visit(x);visit((height-1)*width+x);}
  for(let y=0;y<height;y++){visit(y*width);visit(y*width+width-1);}
  while(head<tail){
    const i=queue[head++];
    if(i%width)visit(i-1);
    if(i%width<width-1)visit(i+1);
    if(i>=width)visit(i-width);
    if(i<width*(height-1))visit(i+width);
  }
}

// Blend neighbouring pixels with inverse-distance weights.
export function healBox(data:Uint8ClampedArray,w:number,h:number,{start,end}:Box){
  const l=Math.max(1,Math.floor(Math.min(start.x,end.x)*w)),r=Math.min(w-2,Math.floor(Math.max(start.x,end.x)*w));
  const t=Math.max(1,Math.floor(Math.min(start.y,end.y)*h)),b=Math.min(h-2,Math.floor(Math.max(start.y,end.y)*h));
  for(let y=t;y<=b;y++)for(let x=l;x<=r;x++){
    const a=1/(x-l+1),c=1/(r-x+1),d=1/(y-t+1),e=1/(b-y+1);
    for(let k=0;k<4;k++)data[(y*w+x)*4+k]=(a*data[(y*w+l-1)*4+k]+c*data[(y*w+r+1)*4+k]+
      d*data[((t-1)*w+x)*4+k]+e*data[((b+1)*w+x)*4+k])/(a+c+d+e);
  }
}
export function cropSize(w:number,h:number,ratio:string){
  if(ratio==="Original")return [w,h];
  const [a,b]=ratio.split(":").map(Number);
  return [Math.max(1,Math.round(Math.min(w,h*a/b))),Math.max(1,Math.round(Math.min(h,w*b/a)))];
}
