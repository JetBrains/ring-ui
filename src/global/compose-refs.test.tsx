import {createRef, StrictMode, useMemo, useRef} from 'react';
import {render, screen} from '@testing-library/react';

import {createComposedRef, useComposedRef} from './compose-refs';

describe('compose-refs', () => {
  it('should install simple refs', () => {
    let getCurrent1: () => HTMLDivElement | null;
    let getCurrent2: () => HTMLDivElement | null;

    function TestComponent() {
      const ref1 = useRef<HTMLDivElement>(null);
      const ref2 = useRef<HTMLDivElement>(null);

      getCurrent1 = () => ref1.current;
      getCurrent2 = () => ref2.current;

      const composedRef = useComposedRef(ref1, ref2);
      return <div ref={composedRef} data-test='test-div' />;
    }

    render(<TestComponent />);
    const div = screen.getByTestId('test-div');
    expect(div).to.exist;
    expect(getCurrent1!()).to.equal(div);
    expect(getCurrent2!()).to.equal(div);
  });

  it('should install function refs', () => {
    let getCurrent1: () => HTMLDivElement | null;
    let getCurrent2: () => HTMLDivElement | null;
    let getCleanup2: () => boolean;

    function TestComponent({noRender}: {noRender?: boolean}) {
      const ref1 = useRef<HTMLDivElement>(null);
      const ref1Function = useMemo(
        () => (value: HTMLDivElement | null) => {
          ref1.current = value;
        },
        [],
      );

      const ref2 = useRef<HTMLDivElement>(null);
      const ref2Cleanup = useRef(false);
      const ref2Function = useMemo(
        () => (value: HTMLDivElement | null) => {
          ref2.current = value;
          return () => {
            ref2Cleanup.current = true;
          };
        },
        [],
      );

      getCurrent1 = () => ref1.current;
      getCurrent2 = () => ref2.current;
      getCleanup2 = () => ref2Cleanup.current;

      const composedRef = useComposedRef(ref1Function, ref2Function);
      if (noRender) return null;

      return <div ref={composedRef} data-test='test-div' />;
    }

    const {rerender} = render(<TestComponent />);
    const div = screen.getByTestId('test-div');
    expect(div).to.exist;
    expect(getCurrent1!()).to.equal(div);
    expect(getCurrent2!()).to.equal(div);
    expect(getCleanup2!()).to.equal(false);

    rerender(<TestComponent noRender />);
    rerender(<TestComponent />);
    const newDiv = screen.getByTestId('test-div');
    expect(newDiv).to.exist;
    expect(newDiv).to.not.equal(div);
    expect(getCurrent1!()).to.equal(newDiv);
    expect(getCurrent2!()).to.equal(newDiv);
    expect(getCleanup2!()).to.equal(true);
  });

  it('should be stable', () => {
    let currentComposedRef: ReturnType<typeof useComposedRef> | null = null;

    function TestComponent({dataVal}: {dataVal?: string}) {
      const ref1 = useRef<HTMLDivElement>(null);
      const ref2 = useRef<HTMLDivElement>(null);

      const composedRef = useComposedRef(ref1, ref2);
      currentComposedRef = composedRef;
      return <div ref={composedRef} data-test='test-div' data-val={dataVal} />;
    }

    const {rerender} = render(<TestComponent />);
    expect(screen.getByTestId('test-div')).to.exist;
    const firstRenderComposedRef = currentComposedRef;
    expect(firstRenderComposedRef).to.exist;

    rerender(<TestComponent dataVal='new-val' />);
    expect(screen.getByTestId('test-div')).to.exist;
    const secondRenderComposedRef = currentComposedRef;
    expect(secondRenderComposedRef).to.exist;
    expect(firstRenderComposedRef).to.equal(secondRenderComposedRef);
  });

  it('should assign and clear refs without cleanup functions', () => {
    const callbackRef = vi.fn();
    const objectRef = createRef<HTMLDivElement>();
    const ref = createComposedRef<HTMLDivElement>()(callbackRef, objectRef, null, undefined);
    const element = document.createElement('div');

    expect(ref(element)).to.be.undefined;
    expect(callbackRef).toHaveBeenCalledExactlyOnceWith(element);
    expect(objectRef.current).to.equal(element);

    expect(ref(null)).to.be.undefined;
    expect(callbackRef).toHaveBeenLastCalledWith(null);
    expect(objectRef.current).to.be.null;
  });

  it('should clean up mixed refs on unmount', () => {
    const cleanup = vi.fn();
    const cleanupRef = vi.fn(() => cleanup);
    const callbackRef = vi.fn();
    const objectRef = createRef<HTMLDivElement>();
    const ref = createComposedRef<HTMLDivElement>()(cleanupRef, callbackRef, objectRef, null, undefined);
    const {container, unmount} = render(<div ref={ref} />);
    const element = container.firstChild;

    expect(cleanupRef).toHaveBeenCalledExactlyOnceWith(element);
    expect(callbackRef).toHaveBeenCalledExactlyOnceWith(element);
    expect(objectRef.current).to.equal(element);
    expect(cleanup).not.toHaveBeenCalled();

    unmount();

    expect(cleanup).toHaveBeenCalledExactlyOnceWith();
    expect(cleanupRef).toHaveBeenCalledExactlyOnceWith(element);
    expect(callbackRef).toHaveBeenLastCalledWith(null);
    expect(objectRef.current).to.be.null;
  });

  it('should call every cleanup function', () => {
    const firstCleanup = vi.fn();
    const secondCleanup = vi.fn();
    const ref = createComposedRef<HTMLDivElement>()(
      () => firstCleanup,
      () => secondCleanup,
    );
    const {unmount} = render(<div ref={ref} />);

    unmount();

    expect(firstCleanup).toHaveBeenCalledExactlyOnceWith();
    expect(secondCleanup).toHaveBeenCalledExactlyOnceWith();
  });

  it('should clean up the previous refs when the composed ref changes', () => {
    const cleanup = vi.fn();
    const previousRef = vi.fn(() => cleanup);
    const nextRef = vi.fn();
    const objectRef = createRef<HTMLDivElement>();
    const composeRefs = createComposedRef<HTMLDivElement>();
    const {container, rerender, unmount} = render(<div ref={composeRefs(previousRef, objectRef)} />);
    const element = container.firstChild;

    rerender(<div ref={composeRefs(nextRef, objectRef)} />);

    expect(cleanup).toHaveBeenCalledExactlyOnceWith();
    expect(previousRef).toHaveBeenCalledExactlyOnceWith(element);
    expect(nextRef).toHaveBeenCalledExactlyOnceWith(element);
    expect(objectRef.current).to.equal(element);

    unmount();

    expect(nextRef).toHaveBeenLastCalledWith(null);
    expect(objectRef.current).to.be.null;
  });

  it('should support repeated setup and cleanup in StrictMode', () => {
    const cleanup = vi.fn();
    const cleanupRef = vi.fn(() => cleanup);
    const objectRef = createRef<HTMLDivElement>();
    const ref = createComposedRef<HTMLDivElement>()(cleanupRef, objectRef);
    const {container, unmount} = render(
      <StrictMode>
        <div ref={ref} />
      </StrictMode>,
    );
    const element = container.firstChild;

    expect(cleanupRef).toHaveBeenCalledTimes(2);
    expect(cleanupRef).toHaveBeenLastCalledWith(element);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(objectRef.current).to.equal(element);

    unmount();

    expect(cleanupRef).toHaveBeenCalledTimes(2);
    expect(cleanup).toHaveBeenCalledTimes(2);
    expect(objectRef.current).to.be.null;
  });

  it('should reuse the composed ref when refs have not changed', () => {
    const composeRefs = createComposedRef<HTMLDivElement>();
    const ref = createRef<HTMLDivElement>();

    expect(composeRefs(ref)).to.equal(composeRefs(ref));
  });
});
