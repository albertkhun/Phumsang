import { useEffect } from 'react';
import { HOME_SEO } from '../../seo/homestaySeo.js';

const setTag = (selector, create, attr, value) => {
  let el = document.head.querySelector(selector);
  if (!value) {
    el?.remove();
    return;
  }
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
};

const make = (tag, attrs) => () => Object.assign(document.createElement(tag), attrs);

const apply = ({ title, description, url, noindex }) => {
  document.title = title;
  setTag('meta[name="description"]', make('meta', { name: 'description' }), 'content', description);
  setTag('link[rel="canonical"]', make('link', { rel: 'canonical' }), 'href', url);
  setTag('meta[name="robots"]', make('meta', { name: 'robots' }), 'content', noindex ? 'noindex' : '');
};

// Title, description and official address of the page on screen. Pass null
// until the page's data has loaded. Leaving the page restores the defaults.
export default function useSeo(seo) {
  const { title, description, url, noindex = false } = seo || {};
  useEffect(() => {
    if (!title) return undefined;
    apply({ title, description, url, noindex });
    return () => {
      apply({ ...HOME_SEO, url: '' });
      document.head.querySelector('script[data-page-seo]')?.remove();
    };
  }, [title, description, url, noindex]);
}
