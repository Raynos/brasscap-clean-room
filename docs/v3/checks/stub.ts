// just enough browser for modules that look at location or document as they load
const g = globalThis as any;
g.location ??= { search: '', href: 'http://localhost/', hash: '', reload() {} };
g.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
g.addEventListener ??= () => {};
g.matchMedia ??= () => ({ matches: false, addEventListener() {} });
g.innerWidth ??= 402;
g.innerHeight ??= 874;
export {};
