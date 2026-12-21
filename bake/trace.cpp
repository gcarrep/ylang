// Offline cosine-weighted diffuse path tracer. Distances in metres.
// Input comes directly from the procedural Three.js meshes (see export.cjs).
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <vector>
#include <omp.h>
#include <webp/encode.h>
using namespace std;
struct V {
 float x,y,z;
 float operator[](int k)const{return k==0?x:k==1?y:z;}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
 V operator*(float a)const{return {x*a,y*a,z*a};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{return *this*(1/sqrtf(max(1e-20f,dot(*this))));}
};
V mix(V a,V b,float t){return a+(b-a)*t;}
V low(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V high(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Tri { V a,b,c,color; };
struct Chart {float x,y,w,h;V a,b,c,d,n;};
struct Node {
 V lo={1e5,1e5,1e5},hi={-1e5,-1e5,-1e5};
 int left=0,right=0,start=0,end=0;
 void extend(V p){lo=low(lo,p);hi=high(hi,p);}
 float near(V p,V inv,float limit)const{
   V a=(lo-p)*inv,b=(hi-p)*inv,l=low(a,b),h=high(a,b);
   float t=max(max(l.x,l.y),max(l.z,0.f));
   return t<=min(min(h.x,h.y),min(h.z,limit))?t:1e6;
 }
};
vector<Tri> tri;
vector<Node> nodes;
int build(int a,int b){
 int id=nodes.size();nodes.emplace_back();
 Node box,centers;
 auto center=[](const Tri&t){return (t.a+t.b+t.c)*(1.f/3);};
 for(int i=a;i<b;i++){
   auto&t=tri[i];box.extend(t.a);box.extend(t.b);box.extend(t.c);centers.extend(center(t));
 }
 if(b-a<=5){box.start=a;box.end=b;}
 else{
   V span=centers.hi-centers.lo;
   int k=span.y>span.x?1:0;if(span.z>span[k])k=2;
   float plane=(centers.hi[k]+centers.lo[k])*.5f;
   int m=partition(tri.begin()+a,tri.begin()+b,[&](const Tri&t){return center(t)[k]<plane;})-tri.begin();
   if(m==a||m==b)m=(a+b)/2;
   box.left=build(a,m);box.right=build(m,b);
 }
 nodes[id]=box;return id;
}
int hit(V o,V d,float &dist,bool any=false){
 V inv={1/(d.x+1e-16f),1/(d.y+1e-16f),1/(d.z+1e-16f)};
 int stack[96],sp=0,id=0,result=-1;
 while(true){
   const Node&n=nodes[id];
   if(n.left){
     int a=n.left,b=n.right;
     float p=nodes[a].near(o,inv,dist),q=nodes[b].near(o,inv,dist);
     if(p>q){swap(p,q);swap(a,b);}
     if(q<dist)stack[sp++]=b;
     if(p<dist){id=a;continue;}
   }else for(int i=n.start;i<n.end;i++){
     auto&t=tri[i];V r=d.cross(t.c),s=o-t.a;
     float det=t.b.dot(r);if(fabsf(det)<1e-10f)continue;
     float u=s.dot(r)/det;
     if(u<0||u>1)continue;
     V q=s.cross(t.b);float v=d.dot(q)/det;
     if(v<0||u+v>1)continue;
     float len=t.c.dot(q)/det;
     if(len>.00015f&&len<dist){dist=len;result=i;if(any)return i;}
   }
   if(!sp)return result;
   id=stack[--sp];
 }
 return result;
}
struct RNG {
 uint32_t state;
 float next(){state^=state<<13;state^=state>>17;state^=state<<5;return (state>>8)*5.96046448e-8f;}
};
const V sun=V{.45,.245,1}.unit();
V hemi(V n,float u,float v){
 V t=(fabsf(n.y)>.9f?V{1,0,0}:V{0,1,0}).cross(n).unit();
 float angle=6.2831853f*v;
 return n*sqrtf(1-u)+(t*cosf(angle)+n.cross(t)*sinf(angle))*sqrtf(u);
}
V gather(V p,V n,int count,RNG&r,float& ao){
 V sum={};
 float rot=r.next();
 for(int i=0;i<count;i++){
   V o=p+n*.0011f,d=hemi(n,(i+r.next())/count,rot+i*.618034f);
   V weight={1,1,1},light={};
   for(int j=0;j<=3;j++){
     float dist=50;
     int index=hit(o,d,dist);
     if(j==0){
       // Low-frequency fill represents higher bounces beyond the path limit.
       ao+=expf(-dist*14)/count;
       light=V{.052,.055,.063}*(1-expf(-dist*4));
     }
     if(index<0){
       V sky=mix({.47,.52,.37},{1.48,1.62,1.85},clamp(.55f+d.y*2,0.f,1.f));
       light=light+weight*sky;break;
     }
     if(j==3)break;
     const Tri&t=tri[index];
     V normal=t.b.cross(t.c).unit();
     if(normal.dot(d)>0)normal=normal*(-1);
     o=o+d*dist+normal*.0008f;
     weight=weight*low(t.color,{.86,.86,.86});
     if(weight.x+weight.y+weight.z<.04f)break;
     float cosSun=normal.dot(sun),far=40;
     if(cosSun>0 && hit(o,sun,far,true)<0)
       light=light+weight*V{3.7,3.02,2.20}*cosSun;
     d=hemi(normal,r.next(),r.next());
   }
   sum=sum+low(light,{1.9,1.9,2.1});
 }
 return sum*(1.f/count);
}
template<class A> vector<A> readFile(const char*path){
 ifstream f(path,ios::binary|ios::ate);
 vector<A> data(f.tellg()/sizeof(A));f.seekg(0);f.read((char*)data.data(),data.size()*sizeof(A));return data;
}
int main(int argc,char**argv){
 const int width=2048,samples=atoi(argv[1]);
 tri=readFile<Tri>("tests/local/triangles.bin");
 auto charts=readFile<Chart>("tests/local/charts.bin");
 build(0,tri.size());
 for(auto&t:tri){t.b=t.b-t.a;t.c=t.c-t.a;}
 int height=0;
 for(const auto& q:charts) height=std::max(height,int(q.y+q.h+(q.w>1?2:0)));
 vector<unsigned char> pixels(width*height*3);
 double start=omp_get_wtime();
 long total=0,done=0;
 const int part=argc>2?atoi(argv[2]):0,parts=argc>3?atoi(argv[3]):1;
 string raw="tests/local/pass-"+to_string(samples)+".rgb";
 if(part) pixels=readFile<unsigned char>(raw.c_str());
 for(const auto&q:charts)total+=int(q.w*q.h);
 fprintf(stderr,"%ld samples x %d\n",total,samples);
 // Part zero contains the large continuous floor chart; keep the outer
 // loop serial there so its nested row loop can use the thread budget.
 #pragma omp parallel for if(part!=0) schedule(dynamic,4)
 for(size_t k=part;k<charts.size();k+=parts){
   auto&q=charts[k];int w=q.w,h=q.h;
   bool point=w==1;
   vector<V> data(w*h);
   vector<float> contact(w*h);
   // Split large charts across threads as well; a seamless floor is one chart.
   #pragma omp parallel for if(w*h>100000) schedule(dynamic,1)
   for(int j=0;j<h;j++){
    RNG r{uint32_t(9811+k*93113+j*7919)};
    for(int i=0;i<w;i++){
     float u=point?0:(i+.18f)/(w-.64f),v=point?0:(j+.18f)/(h-.64f);
     V p=mix(mix(q.a,q.b,u),mix(q.d,q.c,u),v);
     data[j*w+i]=gather(p,q.n,point?samples*2:samples,r,contact[j*w+i]);
    }
   }
   // Separable filter per chart. Never blur across a corner or into the gutter.
   if(!point){
     vector<V> tmp(w*h);
     for(int pass=0;pass<10;pass++){
       for(int j=0;j<h;j++)for(int i=0;i<w;i++){
         V sum={};float weight=0;
         for(int t=-3;t<=3;t++){
           int x=i+(pass%2?t:0),y=j+(pass%2?0:t);
           if(x<0||y<0||x>=w||y>=h)continue;
           float a=expf(-.27f*t*t);
           sum=sum+data[y*w+x]*a;weight+=a;
         }
         tmp[j*w+i]=sum*(1/weight);
       }
       swap(data,tmp);
     }
   }
   int border=point?0:2;
   for(int j=-border;j<h+border;j++)for(int i=-border;i<w+border;i++){
     V c=data[clamp(j,0,h-1)*w+clamp(i,0,w-1)];
     int ix=clamp(i,0,w-1),iy=clamp(j,0,h-1);
     float ao=contact[iy*w+ix];
     if(!point){
       ao=(ao*4+contact[iy*w+max(0,ix-1)]+contact[iy*w+min(w-1,ix+1)]
           +contact[max(0,iy-1)*w+ix]+contact[min(h-1,iy+1)*w+ix])*.125f;
     }
     c=c*(1-.66f*ao);
     int idx=((int(q.y)+j)*width+int(q.x)+i)*3;
     for(int a=0;a<3;a++)pixels[idx+a]=clamp(int(180*sqrtf(c[a])+.5f),0,255);
   }
   long prev;
   #pragma omp atomic capture
   {prev=done;done+=w*h;}
   if(prev/100000!=(prev+w*h)/100000)fprintf(stderr,"%ld / %ld  %.1fs\n",prev,total,omp_get_wtime()-start);
 }
 if(part<parts-1){
   ofstream(raw,ios::binary).write((char*)pixels.data(),pixels.size());
   return 0;
 }
 ofstream(raw,ios::binary).write((char*)pixels.data(),pixels.size());
 uint8_t*webp=nullptr;
 size_t len=WebPEncodeRGB(pixels.data(),width,height,width*3,96,&webp);
 ofstream("tests/local/light.webp",ios::binary).write((char*)webp,len);
 WebPFree(webp);
 fprintf(stderr,"%.1fs  %zu bytes\n",omp_get_wtime()-start,len);
}
