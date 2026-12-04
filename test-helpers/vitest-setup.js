import {createElement, useEffect, useState} from 'react';
import {configure} from '@testing-library/react';
import {vi} from 'vitest';

import './testing-globals.ts';

// jsdom has no layout, so the auto-sizer can never measure a size.
// Emulate the real component: report no size on the first render, then a fixed viewport,
// so tests exercise the same sizing transition as in a browser.
vi.mock('react-virtualized-auto-sizer', () => ({
  AutoSizer(props) {
    const [size, setSize] = useState({});
    useEffect(() => {
      setSize({height: 600, width: 800});
    }, []);
    // eslint-disable-next-line react/prop-types
    return createElement('div', {'data-auto-sizer': ''}, props.renderProp(size));
  },
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

configure({testIdAttribute: 'data-test'});

window.PointerEvent = window.PointerEvent || window.Event;

HTMLDialogElement.prototype.show ??= function show() {
  this.open = true;
};
HTMLDialogElement.prototype.showModal ??= function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function close() {
  this.open = false;
};

HTMLElement.prototype.setPointerCapture ??= () => {};
HTMLElement.prototype.releasePointerCapture ??= () => {};
HTMLElement.prototype.hasPointerCapture ??= () => false;

class Observer {
  observe() {
    // do nothing
  }

  unobserve() {
    // do nothing
  }

  disconnect() {
    // do nothing
  }
}

global.window.ResizeObserver = Observer;
global.window.IntersectionObserver = Observer;

window.HTMLCanvasElement.prototype.getContext = () => null;

// Window-scrolling lists call window.scrollTo, which jsdom does not implement.
window.scrollTo = () => {};

// https://jestjs.io/docs/manual-mocks#mocking-methods-which-are-not-implemented-in-jsdom
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
