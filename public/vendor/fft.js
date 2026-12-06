// Khorus radix-2 FFT adapter, original implementation. API subset used by Pitchy.
export default class FFT {
  constructor(size){if(size<2||(size&(size-1)))throw new Error('Power of two required');this.size=size;this.rev=new Uint32Array(size);this.cos=new Float64Array(size/2);this.sin=new Float64Array(size/2);for(let i=1;i<size;i++)this.rev[i]=(this.rev[i>>1]>>1)|((i&1)*(size>>1));for(let i=0;i<size/2;i++){this.cos[i]=Math.cos(2*Math.PI*i/size);this.sin[i]=Math.sin(2*Math.PI*i/size)}this.re=new Float64Array(size);this.im=new Float64Array(size);}
  transform(out,input,real,inverse){const n=this.size,r=this.re,m=this.im;for(let i=0;i<n;i++){const j=this.rev[i];r[i]=input[real?j:2*j];m[i]=real?0:input[2*j+1]};for(let len=2;len<=n;len*=2){const half=len/2,step=n/len;for(let i=0;i<n;i+=len)for(let j=0;j<half;j++){const a=i+j,b=a+half,k=j*step,c=this.cos[k],s=this.sin[k]*(inverse?1:-1),x=r[b]*c-m[b]*s,y=r[b]*s+m[b]*c;r[b]=r[a]-x;m[b]=m[a]-y;r[a]+=x;m[a]+=y;}}for(let i=0;i<n;i++){out[2*i]=r[i]/(inverse?n:1);out[2*i+1]=m[i]/(inverse?n:1)}}
  realTransform(out,input){this.transform(out,input,true,false)}
  completeSpectrum(out){/* realTransform already computes both halves */}
  inverseTransform(out,input){this.transform(out,input,false,true)}
}
