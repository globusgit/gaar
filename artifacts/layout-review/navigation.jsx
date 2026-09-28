import { useSyncExternalStore } from "react";
const subscribe = fn => { window.addEventListener('hashchange', fn); return () => window.removeEventListener('hashchange', fn); };
export const usePathname = () => useSyncExternalStore(subscribe, () => location.hash.slice(1) || '/clients/create');
const move = path => { location.hash = path; };
const router = { push: move, replace: move, back: () => history.back(), refresh: () => {} };
export const useRouter = () => router;
export const useParams = () => ({ id: 'sample' });
export const useSearchParams = () => new URLSearchParams();
