import {useEffect} from 'react';
import {act, render, screen, fireEvent, getByTestId} from '@testing-library/react';
import {expect} from 'vitest';

import {getRect, getStyles} from '../global/dom';
import simulateCombo from '../../test-helpers/simulate-combo';
import Popup, {PopupTarget, PopupTargetContext, type PopupAttrs} from './popup';
import PopupTargetResolver from './popup-target-resolver';
import {MinWidth} from './popup.consts';

describe('Popup', () => {
  const renderPopup = (props?: Partial<PopupAttrs>) => render(<Popup {...{children: '', ...props}} />);

  it('should create component', () => {
    renderPopup();
    expect(screen.getByTestId('ring-popup')).to.exist;
  });

  it('should support CSS positioning mode', () => {
    renderPopup({cssPositioning: true});
    const popup = screen.getByTestId('ring-popup');
    expect(popup).to.exist;
    // Note: CSS Anchor positioning properties are not testable in jsdom
    // as they are cutting-edge CSS features not yet widely supported
  });

  it('should allow pass DOM node as a target', () => {
    const targetNode = document.createElement('div');
    renderPopup({target: targetNode});
    expect(getByTestId(targetNode, 'ring-popup')).to.exist;
  });

  it('should resolve target elements from another document', () => {
    const targetNode = {nodeType: 1} as Element;
    let resolvedTarget: string | Element | undefined;
    let resolvedContainer: Element | null | undefined;

    render(
      <PopupTargetContext value={targetNode}>
        <PopupTargetResolver target={undefined}>
          {({target, container}) => {
            resolvedTarget = target;
            resolvedContainer = container;
            return null;
          }}
        </PopupTargetResolver>
      </PopupTargetContext>,
    );

    expect(resolvedTarget).to.equal(targetNode);
    expect(resolvedContainer).to.equal(targetNode);
  });

  describe('string target', () => {
    const MountCounter = ({onMount}: {onMount: () => void}) => {
      useEffect(onMount, [onMount]);
      return null;
    };

    const renderInTarget = (onMount: () => void) => (
      <PopupTarget id='popup-test-target'>
        {target => (
          <>
            <Popup>
              <MountCounter onMount={onMount} />
            </Popup>
            {target}
          </>
        )}
      </PopupTarget>
    );

    it('should render into a target that mounts in the same commit', () => {
      const onMount = vi.fn();
      const {container, rerender} = render(renderInTarget(onMount));
      const target = container.querySelector('[data-portaltarget=popup-test-target]');

      expect(target?.contains(screen.getByTestId('ring-popup'))).to.be.true;

      rerender(renderInTarget(onMount));

      expect(target?.contains(screen.getByTestId('ring-popup'))).to.be.true;
      expect(onMount).toHaveBeenCalledTimes(1);
    });

    it('should move between context targets when Popup props stay stable', () => {
      const targetA = <div data-portaltarget='popup-test-target-a' />;
      const targetB = <div data-portaltarget='popup-test-target-b' />;
      const renderInContextTarget = (targetId: string) => (
        <>
          <PopupTargetContext value={targetId}>
            <Popup>{'Popup content'}</Popup>
          </PopupTargetContext>
          {targetA}
          {targetB}
        </>
      );
      const {container, rerender} = render(renderInContextTarget('popup-test-target-a'));
      const firstTarget = container.querySelector('[data-portaltarget=popup-test-target-a]');
      const secondTarget = container.querySelector('[data-portaltarget=popup-test-target-b]');
      const popup = screen.getByTestId('ring-popup');

      expect(firstTarget?.contains(popup)).to.be.true;

      rerender(renderInContextTarget('popup-test-target-b'));
      const movedPopup = screen.getByTestId('ring-popup');

      expect(secondTarget?.contains(movedPopup)).to.be.true;
      expect(firstTarget?.contains(movedPopup)).to.be.false;
    });

    it('should redraw an open popup when a context target changes', async () => {
      const position = vi.spyOn(Popup.prototype, 'position');
      const targetA = <div data-portaltarget='popup-test-target-redraw-a' />;
      const targetB = <div data-portaltarget='popup-test-target-redraw-b' />;
      const renderInContextTarget = (targetId: string) => (
        <>
          <PopupTargetContext value={targetId}>
            <Popup>{'Popup content'}</Popup>
          </PopupTargetContext>
          {targetA}
          {targetB}
        </>
      );
      const {container, rerender} = render(renderInContextTarget('popup-test-target-redraw-a'));
      const firstTarget = container.querySelector('[data-portaltarget=popup-test-target-redraw-a]');
      const secondTarget = container.querySelector('[data-portaltarget=popup-test-target-redraw-b]');
      const popup = screen.getByTestId('ring-popup');

      expect(firstTarget?.contains(popup)).to.be.true;
      position.mockClear();

      rerender(renderInContextTarget('popup-test-target-redraw-b'));

      await act(async () => {});
      const movedPopup = screen.getByTestId('ring-popup');
      expect(secondTarget?.contains(movedPopup)).to.be.true;

      await act(async () => {
        await new Promise(resolve => requestAnimationFrame(() => resolve(null)));
      });

      expect(position).toHaveBeenCalled();

      const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve(null)));
      // The target move can produce a finite display-state transition. Verify that redraws
      // settle instead of continuing on every frame.
      await act(async () => {
        await nextFrame();
        await nextFrame();
        await nextFrame();
      });
      const callCount = position.mock.calls.length;

      await act(async () => {
        await nextFrame();
      });

      expect(position.mock.calls.length).to.equal(callCount);
    });

    it('should resolve a context target that appears after the initial render', () => {
      const target = <div data-portaltarget='popup-test-target-appearing' />;
      const renderInContextTarget = (targetId?: string) => (
        <>
          <PopupTargetContext value={targetId}>
            <Popup>{'Popup content'}</Popup>
          </PopupTargetContext>
          {target}
        </>
      );
      const {container, rerender} = render(renderInContextTarget());

      expect(screen.getByTestId('ring-popup').closest('[data-portaltarget]')?.parentElement).to.equal(document.body);

      rerender(renderInContextTarget('popup-test-target-appearing'));

      expect(
        container
          .querySelector('[data-portaltarget=popup-test-target-appearing]')
          ?.contains(screen.getByTestId('ring-popup')),
      ).to.be.true;
    });

    it('should defer a hidden popup until its target is resolved', async () => {
      const mountCount = {effects: 0, refs: 0};

      function Probe() {
        useEffect(() => {
          mountCount.effects += 1;
        }, []);

        return (
          <div
            ref={() => {
              mountCount.refs += 1;
            }}
          >
            {'Popup content'}
          </div>
        );
      }

      const renderCase = ({hidden, withTarget}: {hidden: boolean; withTarget: boolean}) => (
        <>
          <Popup hidden={hidden} keepMounted target='popup-test-target-hidden'>
            <Probe />
          </Popup>
          {withTarget && <div data-portaltarget='popup-test-target-hidden' />}
        </>
      );

      const {container, rerender} = render(renderCase({hidden: true, withTarget: false}));
      expect(screen.queryByTestId('ring-popup')).to.not.exist;

      rerender(renderCase({hidden: false, withTarget: true}));
      await act(async () => {});

      const target = container.querySelector('[data-portaltarget=popup-test-target-hidden]');
      const popup = screen.getByTestId('ring-popup');
      expect(target?.contains(popup)).to.be.true;
      expect(mountCount.effects).to.equal(1);
      expect(mountCount.refs).to.equal(1);
    });

    it('should fall back to body if the target is not in the DOM', () => {
      renderPopup({target: 'missing-popup-test-target'});
      expect(screen.getByTestId('ring-popup').closest('[data-portaltarget]')?.parentElement).to.equal(document.body);
    });
  });

  it('should attempt to close by pressing esc', () => {
    const onCloseAttempt = vi.fn();
    renderPopup({onCloseAttempt});

    simulateCombo('esc');

    expect(onCloseAttempt).toHaveBeenCalled();
  });

  describe('close by click', () => {
    const pointerDownEvent = new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: false,
    });
    const clickEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: false,
    });

    beforeEach(() => {
      vi.useFakeTimers({toFake: ['setTimeout']});
    });

    it('should attempt to close by click outside the element', () => {
      const onCloseAttempt = vi.fn();
      renderPopup({onCloseAttempt});

      vi.advanceTimersByTime(0);
      fireEvent(document.body, pointerDownEvent);
      fireEvent(document.body, clickEvent);
      expect(onCloseAttempt).toHaveBeenCalled();
    });

    it('should pass event to onCloseAttempt callback when closing by document click event', () => {
      const onCloseAttempt = vi.fn();
      renderPopup({onCloseAttempt});

      vi.advanceTimersByTime(0);
      fireEvent(document.body, pointerDownEvent);
      fireEvent(document.body, clickEvent);
      expect(onCloseAttempt).toHaveBeenCalledWith(expect.objectContaining({type: 'click'}), expect.anything());
    });

    it('should not close popup if popup hidden', () => {
      const onCloseAttempt = vi.fn();
      renderPopup({
        hidden: true,
        onCloseAttempt,
      });

      vi.advanceTimersByTime(0);
      fireEvent(document.body, pointerDownEvent);
      fireEvent(document.body, clickEvent);
      expect(onCloseAttempt).not.toHaveBeenCalled;
    });

    it('should be closed by pointer down event outside the element after show', () => {
      const onCloseAttempt = vi.fn();
      const popup = renderPopup({
        onCloseAttempt,
      });

      popup.rerender(<Popup {...{children: '', onCloseAttempt, hidden: false}} />);
      vi.advanceTimersByTime(0);
      fireEvent(document.body, pointerDownEvent);
      fireEvent(document.body, clickEvent);
      expect(onCloseAttempt).toHaveBeenCalled();
    });

    it("shouldn't be closed by pointer down event inside the element", () => {
      const onCloseAttempt = vi.fn();
      renderPopup({onCloseAttempt});

      vi.advanceTimersByTime(0);
      const popup = screen.getByTestId('ring-popup');
      fireEvent(popup, pointerDownEvent);
      fireEvent(popup, clickEvent);
      expect(onCloseAttempt).not.toHaveBeenCalled;
    });

    it("shouldn't be closed if click started inside popup but ended outside", () => {
      const onCloseAttempt = vi.fn();
      renderPopup({onCloseAttempt});

      vi.advanceTimersByTime(0);
      const popup = screen.getByTestId('ring-popup');
      // Pointer down inside the popup
      fireEvent(popup, pointerDownEvent);
      // Click ends outside the popup (e.g., user dragged with pressed button)
      fireEvent(document.body, clickEvent);
      expect(onCloseAttempt).not.toHaveBeenCalled;
    });
  });

  describe('positioning', () => {
    let element: HTMLElement;
    beforeEach(() => {
      vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
        cb(0);
        return 0;
      });
    });

    afterEach(() => {
      if (element && element.parentNode) {
        element.parentNode.removeChild(element);
      }
    });

    it.skip('top-left direction', () => {
      element = document.createElement('div');
      element.setAttribute('style', 'position: absolute; top: 10px; left: 15px; width: 50px; height: 50px;');
      document.body.append(element);

      renderPopup({
        directions: [Popup.PopupProps.Directions.TOP_LEFT],
        anchorElement: element,
      });

      const popupElement = screen.getByTestId('ring-popup');
      expect(popupElement).to.exist;
      const elementOffset = getRect(element);

      expect(parseInt(getStyles(popupElement).left, 10)).to.equal(
        elementOffset.left + elementOffset.width - popupElement.offsetWidth,
      );
      expect(parseInt(getStyles(popupElement).top, 10)).to.equal(elementOffset.top - popupElement.offsetHeight);
    });

    it('should limit top by sidePadding if opens to the top', () => {
      const SIDE_PADDING = 8;
      element = document.createElement('div');
      element.setAttribute('style', 'position: absolute; top: 10px; left: 15px; width: 50px; height: 50px;');
      document.body.append(element);

      renderPopup({
        directions: [Popup.PopupProps.Directions.TOP_LEFT],
        anchorElement: element,
        sidePadding: SIDE_PADDING,
        children: <div style={{height: '300px'}}>{'foo'}</div>,
      });

      const popupElement = screen.getByTestId('ring-popup');
      expect(popupElement).to.exist;
      expect(getStyles(popupElement).top).to.equal(`${SIDE_PADDING}px`);
    });

    it('bottom-right corner', () => {
      element = document.createElement('div');
      element.setAttribute('style', 'position: absolute; top: 10px; left: 15px; width: 50px; height: 50px;');
      document.body.append(element);

      renderPopup({
        directions: [Popup.PopupProps.Directions.BOTTOM_RIGHT],
        anchorElement: element,
      });

      const popupElement = screen.getByTestId('ring-popup');
      expect(popupElement).to.exist;
      const elementOffset = getRect(element);

      expect(parseInt(getStyles(popupElement).left, 10)).to.equal(elementOffset.left);
      expect(parseInt(getStyles(popupElement).top, 10)).to.equal(elementOffset.top + elementOffset.height);
    });

    it('should add specified offset', () => {
      const OFFSET = 10;
      element = document.createElement('div');
      element.setAttribute('style', 'position: absolute; top: 10px; left: 15px; width: 50px; height: 50px;');
      document.body.append(element);

      renderPopup({
        directions: [Popup.PopupProps.Directions.BOTTOM_RIGHT],
        anchorElement: element,
        left: OFFSET,
        top: OFFSET,
      });

      const popupElement = screen.getByTestId('ring-popup');
      expect(popupElement).to.exist;
      const elementOffset = getRect(element);

      expect(parseInt(getStyles(popupElement).left, 10)).to.equal(elementOffset.left + OFFSET);
      expect(parseInt(getStyles(popupElement).top, 10)).to.equal(elementOffset.top + elementOffset.height + OFFSET);
    });

    it.skip('Should support minWidth = MinWidth.TARGET', () => {
      element = document.createElement('div');
      element.setAttribute('style', 'width: 50px; padding-left: 20px;');
      document.body.append(element);

      renderPopup({
        minWidth: MinWidth.TARGET,
        anchorElement: element,
        hidden: false,
      });

      const popupElement = screen.getByTestId('ring-popup');
      expect(popupElement).to.exist;

      expect(parseInt(getStyles(popupElement).minWidth, 10)).to.equal(70);
      element.remove();
    });

    it('Should support minWidth = number in pixels if anchor width is less than minWidth', () => {
      element = document.createElement('div');
      element.setAttribute('style', 'width: 50px;');
      document.body.append(element);

      const WIDTH = 345;
      renderPopup({
        minWidth: WIDTH,
        hidden: false,
        anchorElement: element,
      });

      const popupElement = screen.getByTestId('ring-popup');
      expect(popupElement).to.exist;
      expect(parseInt(popupElement.style.minWidth, 10)).to.equal(WIDTH);
    });

    it.skip('Should use width of anchor if it is bigger than minWidth', () => {
      const WIDTH = 345;

      element = document.createElement('div');
      element.setAttribute('style', `width: ${WIDTH}px;`);
      document.body.append(element);

      renderPopup({
        minWidth: 20,
        hidden: false,
        anchorElement: element,
      });

      const popupElement = screen.getByTestId('ring-popup');
      expect(popupElement).to.exist;
      expect(parseInt(popupElement.style.minWidth, 10)).to.equal(WIDTH);
    });
  });
});
