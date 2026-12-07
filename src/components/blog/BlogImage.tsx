'use client';
import {useState} from 'react';
export default function BlogImage({src,alt}:{src:string;alt:string}){
 const [failed,setFailed]=useState(false);
 return failed?<span className="blog-media-empty">Ver publicación en Instagram ↗</span>:<img src={src} alt={alt} loading="lazy" onError={()=>setFailed(true)}/>;
}
