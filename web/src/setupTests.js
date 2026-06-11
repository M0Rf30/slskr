// <copyright file="setupTests.js" company="slskr Team">
// Copyright (c) slskr Team. All rights reserved.
// </copyright>

// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// Vitest compatibility shim: alias 'jest' to 'vi' so test files written
// for Jest continue to work without modification.
// eslint-disable-next-line no-undef
globalThis.jest = vi;

// Node 22+ ships experimental Web Storage globals. The `localStorage` getter
// returns `undefined` unless Node is started with `--localstorage-file`, and
// `sessionStorage` resolves to a process-wide store shared across test files.
// Both shadow jsdom's per-window storage when vitest populates globals, which
// breaks every test that touches storage. Replace them with a spec-shaped,
// per-test-file in-memory implementation whenever the environment does not
// provide a working `localStorage`.
class MemoryStorage {
  #items = new Map();

  get length() {
    return this.#items.size;
  }

  clear() {
    this.#items.clear();
  }

  getItem(key) {
    const k = String(key);
    return this.#items.has(k) ? this.#items.get(k) : null;
  }

  key(index) {
    return [...this.#items.keys()][index] ?? null;
  }

  removeItem(key) {
    this.#items.delete(String(key));
  }

  setItem(key, value) {
    this.#items.set(String(key), String(value));
  }
}

const installMemoryStorage = (name) => {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    enumerable: true,
    value: new MemoryStorage(),
    writable: true,
  });
};

const hasWorkingStorage = (() => {
  try {
    const probeKey = '__slskr_storage_probe__';
    globalThis.localStorage.setItem(probeKey, probeKey);
    globalThis.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
})();

if (!hasWorkingStorage) {
  installMemoryStorage('localStorage');
  installMemoryStorage('sessionStorage');
}
