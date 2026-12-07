import type { Metadata } from 'next';
import { Suspense } from 'react';
import { io } from 'next/cache';
import SiteHeader from '@/components/layout/SiteHeader';
import SiteFooter from '@/components/layout/SiteFooter';
import { BlogIntro, BlogFeed, BlogEnd } from '@/components/blog/Blog';
import { getInstagramPosts } from '@/components/blog/blog-data';
export const metadata: Metadata = {title:'Blog | PRODUCTOS TAJIRI®',description:'El diario de Tajiri. Novedades y publicaciones de Instagram.'};
async function Feed() {
  await io();
  return <BlogFeed result={await getInstagramPosts()} />;
}
export default function Page(){return <><a className="skip" href="#main">Saltar al contenido</a><SiteHeader blogPage/><main id="main"><div className="blog-page"><BlogIntro/><Suspense fallback={<BlogFeed loading result={{posts:[],status:'unconfigured'}}/>}><Feed/></Suspense><BlogEnd/></div></main><SiteFooter/></>}
