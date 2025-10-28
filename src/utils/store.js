const store = new Map();

module.exports = {
  get(key) {
    return store.has(key) ? JSON.parse(JSON.stringify(store.get(key))) : undefined;
  },
  set(key, value) {
    store.set(key, value);
  },
  clear() {
    store.clear();
  }
};
