import type { MetadataRoute } from 'next';
import { products } from '@/components/products/products';

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = 'https://www.productostajiri.com';
  const pages = ['/', '/productos', '/nuestra-historia', '/galeria', '/portafolio', '/blog', '/privacidad'];
  return [...pages, ...products.map(p => `/campanas/${p.slug}/index.html`)].map(path => ({url: origin + path}));
}
