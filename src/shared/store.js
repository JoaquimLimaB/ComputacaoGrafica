export function createStore(initial) {
  let state = { ...initial };
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {                                   // objetos aninhados são SUBSTITUÍDOS inteiros
      state = { ...state, ...patch };
      subs.forEach(fn => fn(state, Object.keys(patch)));
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
  };
}