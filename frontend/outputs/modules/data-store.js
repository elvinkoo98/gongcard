import { getData } from './api-client.js';
import { loadState, saveState } from './app-state.js';
import { normalizeAppData } from './data-helpers.js';

function createDataStore() {
  let state = normalizeAppData(loadState());
  const listeners = new Set();

  function notify() {
    listeners.forEach((listener) => listener(state));
  }

  return {
    getState() {
      return state;
    },
    setState(nextState) {
      state = normalizeAppData(nextState);
      saveState(state);
      notify();
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async reload() {
      const data = await getData();
      return this.setState(data);
    }
  };
}

export { createDataStore };
