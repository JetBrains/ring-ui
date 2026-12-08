import {act, createElement, StrictMode, useContext, type ReactNode} from 'react';
import checkmarkIcon from '@jetbrains/icons/checkmark';
import {createPortal} from 'react-dom';
import {render, screen} from '@testing-library/react';
import {createRoot} from 'react-dom/client';
import userEvent from '@testing-library/user-event';

import getUID from '../global/get-uid';
import simulateCombo from '../../test-helpers/simulate-combo';
import List, {ActiveItemContext, type ListAttrs} from './list';
import {Type} from './consts';

import styles from './list.css';

// A controllable auto-sizer: it reports no size until the test publishes one,
// which is how the real component behaves on its first render.
const autoSizer = vi.hoisted(() => ({
  width: 800 as number | undefined,
  subscribers: new Set<() => void>(),
  publish(width: number | undefined) {
    autoSizer.width = width;
    for (const notify of autoSizer.subscribers) notify();
  },
}));

vi.mock('react-virtualized-auto-sizer', async () => {
  const {createElement, useEffect, useReducer} = await import('react');

  function AutoSizer({renderProp}: {renderProp: (size: {height?: number; width?: number}) => ReactNode}) {
    const [, rerender] = useReducer((count: number) => count + 1, 0);
    useEffect(() => {
      autoSizer.subscribers.add(rerender);
      return () => {
        autoSizer.subscribers.delete(rerender);
      };
    }, []);
    return createElement('div', {'data-auto-sizer': ''}, renderProp({height: 600, width: autoSizer.width}));
  }

  return {AutoSizer};
});

// Renders the active item id the list publishes through ActiveItemContext.
function ActiveItemIdProbe() {
  const activeItemId = useContext(ActiveItemContext.ValueContext);
  return createElement('span', {'data-test': 'active-item-id'}, activeItemId ?? '');
}

function getPublishedActiveItemId() {
  return screen.getByTestId('active-item-id').textContent || undefined;
}

function renderInShadowRoot(children: ReactNode) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const shadowRoot = host.attachShadow({mode: 'open'});
  const root = createRoot(shadowRoot);

  act(() => root.render(children));

  return {
    shadowRoot,
    unmount() {
      act(() => root.unmount());
      host.remove();
    },
  };
}

// Spies for the imperative methods List calls on its virtualized child.
const virtualizedListCalls = vi.hoisted(() => ({
  scrollToRow: vi.fn(),
  recomputeRowHeights: vi.fn(),
  onScroll: vi.fn(),
}));

interface ScrollMetrics {
  clientHeight: number;
  scrollHeight: number;
  scrollTop: number;
}

// Wrap the real List so tests can observe the imperative calls while the rows still render.
vi.mock('react-virtualized', async () => {
  const actual = (await vi.importActual('react-virtualized')) as Record<string, unknown>;
  const {createElement, forwardRef, useImperativeHandle, useRef} = await import('react');

  interface VirtualizedListHandle {
    forceUpdateGrid: () => void;
    scrollToRow: (params: {index: number; align?: string}) => void;
    recomputeRowHeights: (index?: number) => void;
  }

  const InstrumentedList = forwardRef(function InstrumentedList(props: Record<string, unknown>, ref) {
    const innerRef = useRef<VirtualizedListHandle | null>(null);
    const onScroll = props.onScroll as ((metrics: ScrollMetrics) => void) | undefined;
    virtualizedListCalls.onScroll.mockImplementation(metrics => onScroll?.(metrics));
    const handle = useRef<VirtualizedListHandle>({
      forceUpdateGrid() {
        innerRef.current?.forceUpdateGrid();
      },
      scrollToRow(params) {
        virtualizedListCalls.scrollToRow(params);
        innerRef.current?.scrollToRow(params);
      },
      recomputeRowHeights(index) {
        virtualizedListCalls.recomputeRowHeights(index);
        innerRef.current?.recomputeRowHeights(index);
      },
    });

    useImperativeHandle(ref, () => handle.current, []);

    // The wrapper only forwards the ref to the real list; it never reads it during render.
    // eslint-disable-next-line react-hooks/refs
    return createElement(actual.List as never, {...props, ref: innerRef});
  });

  return {...actual, List: InstrumentedList};
});

describe('List', () => {
  beforeEach(() => {
    autoSizer.width = 800;
    virtualizedListCalls.scrollToRow.mockClear();
    virtualizedListCalls.recomputeRowHeights.mockClear();
    virtualizedListCalls.onScroll.mockClear();
  });

  const renderList = (props: ListAttrs) => render(<List renderOptimization={false} {...props} />);

  describe('virtualized', () => {
    function createItemMock(itemType: Type) {
      return {
        rgItemType: itemType,
        label: getUID('list-test-'),
      };
    }

    it('should pad the list with top/bottom margins', () => {
      const data = [createItemMock(List.ListProps.Type.ITEM), createItemMock(List.ListProps.Type.ITEM)];

      renderList({data});
      expect(screen.getAllByRole('row')[0]).to.have.tagName('div');

      expect(screen.getAllByRole('row')[3]).to.have.tagName('div');
    });

    it('should render items through the virtualized List', () => {
      const data = [createItemMock(List.ListProps.Type.ITEM), createItemMock(List.ListProps.Type.ITEM)];

      render(<List data={data} maxHeight={200} />);

      expect(screen.getAllByTestId('ring-list-item-action ring-list-item')).to.have.length(2);
      expect(screen.getAllByRole('row')).to.have.length(4);
    });

    describe('while the auto-sizer has not measured a width yet', () => {
      const data = Array.from({length: 50}, (_, i) => ({key: i, label: `Item ${i}`}));

      beforeEach(() => {
        autoSizer.width = undefined;
      });

      it('should wait for the width and then scroll the active item into view', () => {
        const {container} = render(<List data={data} activeIndex={40} maxHeight={200} />);

        // Mounting the list at width 0 would scroll before the viewport exists and never retry.
        // The virtualized child must not be mounted, and nothing may have scrolled yet.
        expect(container.querySelector('.ring-list__i')).not.to.exist;
        expect(virtualizedListCalls.scrollToRow).not.toHaveBeenCalled();

        act(() => autoSizer.publish(800));

        expect(virtualizedListCalls.scrollToRow).toHaveBeenCalledWith({index: 41, align: 'center'});
        // The active item is rendered in the measured viewport instead of the list staying at the top.
        expect(screen.getByRole('row', {selected: true})).to.have.text('Item 40');
      });

      it('should defer the window-scrolling initial scroll until the window is linked', async () => {
        render(<List data={data} activeIndex={40} />);

        act(() => autoSizer.publish(800));

        // The window-scrolling list links to the window after mounting; the scroll waits a frame.
        expect(virtualizedListCalls.scrollToRow).not.toHaveBeenCalled();

        await act(async () => {
          await new Promise(resolve => requestAnimationFrame(() => resolve(null)));
        });

        expect(virtualizedListCalls.scrollToRow).toHaveBeenCalledWith({index: 41, align: 'center'});
      });

      it('should not publish an active item id before rows are rendered', () => {
        const items = [
          {key: 0, label: 'Item 0'},
          {key: 1, label: 'Item 1'},
        ];

        const {container} = render(
          <ActiveItemContext.Provider>
            <ActiveItemIdProbe />
            <List data={items} activeIndex={1} maxHeight={200} />
          </ActiveItemContext.Provider>,
        );

        // The list has no viewport yet, so no rows exist and no active item id may be published:
        // aria-activedescendant would point at a non-existent element.
        expect(getPublishedActiveItemId()).to.be.undefined;

        act(() => autoSizer.publish(800));

        // Once rows exist, the published id must resolve to a rendered row.
        const publishedId = getPublishedActiveItemId();
        expect(publishedId).to.be.a('string');
        expect(container.querySelector(`[id="${publishedId}"]`)).to.exist;
      });

      it('should still scroll after StrictMode replays mount and unmount', async () => {
        render(
          <StrictMode>
            <List data={data} activeIndex={40} />
          </StrictMode>,
        );

        act(() => autoSizer.publish(800));

        await act(async () => {
          await new Promise(resolve => requestAnimationFrame(() => resolve(null)));
        });

        // StrictMode unmounts and remounts the same instance, so a "was unmounted" flag must not
        // stop the deferred scroll of the mounted list.
        expect(virtualizedListCalls.scrollToRow).toHaveBeenCalledWith({index: 41, align: 'center'});
      });
    });

    it('should render rows once the auto-sizer reports a size', () => {
      const data = [createItemMock(List.ListProps.Type.ITEM), createItemMock(List.ListProps.Type.ITEM)];

      render(<List data={data} maxHeight={200} />);

      expect(screen.getAllByTestId('ring-list-item-action ring-list-item')).to.have.length(2);
    });

    it('should mark the active item in the rendered rows', () => {
      const data = [
        {key: 0, label: 'Item 0'},
        {key: 1, label: 'Item 1'},
      ];

      render(<List data={data} activeIndex={1} maxHeight={200} />);

      expect(screen.getByRole('row', {selected: true})).to.have.text('Item 1');
    });

    it('should repaint mutated item objects passed in a new array', () => {
      const item0 = {key: 0, label: 'Old 0'};
      const item1 = {key: 1, label: 'Old 1'};

      const {rerender} = render(<List data={[item0, item1]} maxHeight={200} />);
      expect(screen.getByText('Old 1')).to.exist;

      item0.label = 'New 0';
      item1.label = 'New 1';
      rerender(<List data={[item0, item1]} maxHeight={200} />);

      expect(screen.getByText('New 1')).to.exist;
      expect(screen.queryByText('Old 1')).not.to.exist;
    });

    it('should support mounting an active list in a detached element', () => {
      const data = [
        {key: 0, label: 'Item 0'},
        {key: 1, label: 'Item 1'},
      ];
      const container = document.createElement('div');
      const root = createRoot(container);

      act(() => root.render(<List data={data} activeIndex={0} renderOptimization={false} />));

      expect(container.querySelector('[aria-selected="true"]')).to.exist;

      act(() => root.unmount());
    });

    it('should re-render the active row on keyboard navigation', () => {
      const data = [
        {key: 0, label: 'Item 0'},
        {key: 1, label: 'Item 1'},
      ];

      render(<List data={data} activeIndex={0} shortcuts maxHeight={200} />);

      act(() => simulateCombo('down'));

      expect(screen.getByRole('row', {selected: true})).to.have.text('Item 1');
    });

    it('should not publish an active item id when only other rows are rendered', () => {
      const data = Array.from({length: 50}, (_, index) => ({key: index, label: `Item ${index}`}));
      // jsdom has no layout, so give virtualized rows a non-zero height and keep item 40
      // outside the first viewport and its overscan.
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(20);

      const {container} = render(
        <ActiveItemContext.Provider>
          <ActiveItemIdProbe />
          <List data={data} activeIndex={40} disableScrollToActive maxHeight={200} />
        </ActiveItemContext.Provider>,
      );

      expect(getPublishedActiveItemId()).to.be.undefined;
      expect(container.querySelector('[id*=":40"]')).to.not.exist;
    });

    it('should stop publishing an active item id when virtualization scrolls it out', () => {
      const data = Array.from({length: 50}, (_, index) => ({key: index, label: `Item ${index}`}));
      // jsdom has no layout, so give virtualized rows a non-zero height and a stable viewport.
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(20);

      render(
        <ActiveItemContext.Provider>
          <ActiveItemIdProbe />
          <List data={data} activeIndex={0} disableScrollToActive maxHeight={200} />
        </ActiveItemContext.Provider>,
      );

      expect(getPublishedActiveItemId()).to.be.a('string');

      const innerList = screen.getByTestId('ring-list').querySelector('.ring-list__i') as HTMLElement;
      act(() => {
        innerList.scrollTop = 800;
        innerList.dispatchEvent(new Event('scroll'));
      });

      expect(getPublishedActiveItemId()).to.be.undefined;
      expect(screen.queryByRole('row', {selected: true})).to.not.exist;
    });

    it('should repaint mutated items when an unrelated prop changes', () => {
      const data = [{key: 0, label: 'Old label'}];

      const {rerender} = render(<List data={data} maxHeight={200} onSelect={() => {}} />);
      expect(screen.getByText('Old label')).to.exist;

      data[0] = {...data[0], label: 'New label'};
      rerender(<List data={data} maxHeight={200} onSelect={() => {}} />);

      expect(screen.getByText('New label')).to.exist;
      expect(screen.queryByText('Old label')).to.not.exist;
    });

    it('should publish an active item id inside a shadow root', () => {
      const data = [
        {key: 0, label: 'Item 0'},
        {key: 1, label: 'Item 1'},
      ];

      const {shadowRoot, unmount} = renderInShadowRoot(
        <ActiveItemContext.Provider>
          <ActiveItemIdProbe />
          <List data={data} activeIndex={1} disableScrollToActive maxHeight={200} />
        </ActiveItemContext.Provider>,
      );

      try {
        const publishedId = shadowRoot.querySelector('[data-test="active-item-id"]')?.textContent;
        expect(publishedId).to.be.a('string');
        expect(shadowRoot.querySelector(`[id="${publishedId}"]`)).to.exist;
        expect(document.getElementById(publishedId!)).to.be.null;
      } finally {
        unmount();
      }
    });

    it('should use the virtualized scroll metrics to detect the bottom', async () => {
      const onScrollToBottom = vi.fn();
      const data = Array.from({length: 50}, (_, index) => ({key: index, label: `Item ${index}`}));
      render(<List data={data} maxHeight={200} onScrollToBottom={onScrollToBottom} />);

      await act(async () => {
        virtualizedListCalls.onScroll({clientHeight: 200, scrollHeight: 300, scrollTop: 150});
        await new Promise(resolve => requestAnimationFrame(() => resolve(null)));
      });

      expect(onScrollToBottom).toHaveBeenCalledOnce();
    });
  });

  it('should check type of item', () => {
    const itemMock = {
      rgItemType: Type.SEPARATOR,
    };

    expect(List.isItemType(Type.SEPARATOR, itemMock)).to.been.equal(true);
  });

  it('by default item has type equal ITEM', () => {
    const itemMock = {};

    expect(List.isItemType(Type.ITEM, itemMock)).to.been.equal(true);
    expect(List.isItemType(Type.SEPARATOR, itemMock)).to.been.equal(false);
  });

  describe('should track activeIndex', () => {
    let rerender: (ui: React.ReactNode) => void;
    const props = {
      data: [
        {key: 0, label: 'Item 0'},
        {key: 1, label: 'Item 1'},
        {key: 2, label: 'Item 2'},
      ],
      activeIndex: 0,
      restoreActiveIndex: true,
      shortcuts: true,
    };
    beforeEach(() => {
      rerender = renderList(props).rerender;
    });

    it('should select active item from props', () => {
      expect(screen.getByRole('row', {selected: true})).to.have.text('Item 0');
    });

    it('should activate item', () => {
      act(() => simulateCombo('down'));
      expect(screen.getByRole('row', {selected: true})).to.have.text('Item 1');
    });

    it("should reset active item when it's changed in props", () => {
      act(() => simulateCombo('down'));
      rerender(<List renderOptimization={false} {...props} activeIndex={2} />);
      expect(screen.getByRole('row', {selected: true})).to.have.text('Item 2');
    });

    it('should reset active item when data changed', () => {
      act(() => simulateCombo('down'));
      rerender(<List renderOptimization={false} {...props} data={[{key: 5}]} />);

      expect(screen.queryByRole('row', {selected: true})).to.not.exist;
    });

    it("shouldn't reset activeIndex when it isn't changed in props", () => {
      act(() => simulateCombo('down'));
      rerender(<List renderOptimization={false} {...props} />);

      expect(screen.getByRole('row', {selected: true})).to.have.text('Item 1');
    });
  });

  describe('should render items', () => {
    it('should render for empty element', () => {
      renderList({
        data: [{}],
      });
      const firstItem = screen.getByRole('button');
      expect(firstItem).to.have.class(styles.action);
      expect(firstItem).to.have.text('');
    });

    it('should render instance item if type is not defined', () => {
      renderList({
        data: [{label: 'Hello!'}],
      });

      expect(screen.getByTestId('ring-list-item-action ring-list-item')).to.exist;
    });

    it('should render a if href defined', () => {
      renderList({
        data: [{label: 'Hello!', href: 'http://www.jetbrains.com'}],
      });

      const firstItem = screen.getByRole('link');
      expect(firstItem).to.exist;
      expect(firstItem.parentElement!.getAttribute('data-test')!).to.include('ring-list-link');
      expect(firstItem).to.have.text('Hello!');
      expect(firstItem).to.have.tagName('a');
      expect(firstItem).to.have.attr('href', 'http://www.jetbrains.com');
    });

    it('should render a if url defined', () => {
      renderList({
        data: [{label: 'Hello!', url: 'http://www.jetbrains.com'}],
      });

      const firstItem = screen.getByRole('link');
      expect(firstItem).to.exist;
      expect(firstItem.parentElement!.getAttribute('data-test')!).to.include('ring-list-link');
      expect(firstItem).to.have.text('Hello!');
      expect(firstItem).to.have.tagName('a');
      expect(firstItem).to.have.attr('href', 'http://www.jetbrains.com');
    });

    it('should render separator', () => {
      renderList({
        data: [{rgItemType: List.ListProps.Type.SEPARATOR, label: 'test'}],
      });

      const firstItem = screen.getByTestId('ring-list-separator');
      expect(firstItem).to.exist;
      expect(firstItem).to.have.class(styles.separator);
    });

    it('should render title', () => {
      renderList({
        data: [{rgItemType: List.ListProps.Type.TITLE, label: 'Foo', description: 'Bar'}],
      });

      const firstItem = screen.getByTestId('ring-list-title');
      expect(firstItem).to.exist;
      expect(firstItem).to.have.text('FooBar');
    });

    it('should render pseudo link if link without href', () => {
      renderList({
        data: [{label: 'Hello!', rgItemType: List.ListProps.Type.LINK}],
      });

      const firstItem = screen.getByRole('button');
      expect(firstItem).to.exist;
      expect(firstItem.parentElement!.getAttribute('data-test')!).to.include('ring-list-link');
      expect(firstItem).to.have.text('Hello!');
    });

    it('should not render icon if not provided', () => {
      renderList({
        data: [{label: 'Hello!', rgItemType: List.ListProps.Type.ITEM}],
      });

      const firstItem = screen.getByTestId('ring-list-item-action ring-list-item');
      expect(firstItem).to.not.have.descendants(`.${styles.icon}`);
    });

    it('should render icon if provided', () => {
      renderList({
        data: [{label: 'Hello!', icon: 'http://some.url/', rgItemType: List.ListProps.Type.ITEM}],
      });

      const icon = screen
        .getByTestId('ring-list-item-action ring-list-item')
        .querySelector<HTMLElement>(`.${styles.icon}`);
      const backgroundImage = icon?.style?.backgroundImage;
      expect(backgroundImage).to.exist;
      expect(backgroundImage).to.contain('http://some.url');
    });

    it('should not render glyph if not provided', () => {
      renderList({
        data: [{label: 'Hello!', rgItemType: List.ListProps.Type.ITEM}],
      });

      expect(screen.queryByTestId('ring-icon')).to.not.exist;
    });

    it('should render glyph if provided', () => {
      renderList({
        data: [{label: 'Hello!', glyph: checkmarkIcon, rgItemType: List.ListProps.Type.ITEM}],
      });

      expect(screen.getByTestId('ring-icon').querySelector('svg')!.outerHTML.replace(' class="glyph"', '')).to.equal(
        checkmarkIcon.replace('/>', '></path>'),
      );
    });

    it('should throw error on unknown type', () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(() => {
        renderList({
          data: [
            // @ts-expect-error testing a wrong usage
            {label: 'Hello!', rgItemType: 'none'},
          ],
        });
      }).to.throw(Error, 'Unknown menu element type: none');
    });

    it('should handle click', async () => {
      const clicked = vi.fn();

      renderList({
        data: [{label: 'Hello!', onClick: clicked}],
      });

      const firstItem = screen.getByRole('button');
      const user = userEvent.setup();
      await user.click(firstItem);
      expect(clicked).toHaveBeenCalled();
    });

    it('should handle select', async () => {
      const onSelect = vi.fn();

      renderList({
        onSelect,
        data: [{label: 'Hello!'}],
      });

      const firstItem = screen.getByRole('button');
      const user = userEvent.setup();
      await user.click(firstItem);
      expect(onSelect).toHaveBeenCalled();
    });

    it('Should support custom elements', () => {
      renderList({
        data: [
          {
            template: createElement('span', {}, 'custom item'),
            key: 1,
            rgItemType: List.ListProps.Type.CUSTOM,
          },
        ],
      });

      const firstItem = screen.getByRole('button');
      expect(firstItem).to.have.text('custom item');
    });

    it('Should support click on custom elements', async () => {
      const onClick = vi.fn();
      renderList({
        data: [
          {
            template: createElement('span', {}, 'custom item'),
            key: 1,
            rgItemType: List.ListProps.Type.CUSTOM,
            onClick,
          },
        ],
      });

      const firstItem = screen.getByRole('button');
      const user = userEvent.setup();
      await user.click(firstItem);
      expect(onClick).toHaveBeenCalled();
    });

    describe('keyboard activation of custom elements', () => {
      const renderCustomItem = (template: ReactNode) => {
        const onClick = vi.fn();
        const onSelect = vi.fn();
        renderList({
          data: [{template, key: 1, rgItemType: List.ListProps.Type.CUSTOM, onClick}],
          onSelect,
        });
        return {onClick, onSelect};
      };

      it.each(['{Enter}', ' '])('should activate a focused custom element on %j keypress', async key => {
        const {onClick, onSelect} = renderCustomItem(createElement('span', {}, 'custom item'));
        act(() => screen.getByRole('button').focus());

        await userEvent.setup().keyboard(key);

        expect(onClick).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalledTimes(1);
      });

      it.each(['{Enter}', ' '])(
        'should not activate a custom element on %j typed into an input inside its template',
        async key => {
          const {onClick, onSelect} = renderCustomItem(createElement('input', {'aria-label': 'nested'}));
          const input = screen.getByRole('textbox', {name: 'nested'});

          act(() => input.focus());
          await userEvent.setup().type(input, `a${key}b`, {skipClick: true});

          expect(onClick).not.toHaveBeenCalled();
          expect(onSelect).not.toHaveBeenCalled();
          expect(input).to.have.value(key === ' ' ? 'a b' : 'ab');
        },
      );

      it('should not activate a custom element on space typed into an input portaled out of its template', async () => {
        const {onClick, onSelect} = renderCustomItem(
          createPortal(createElement('input', {'aria-label': 'portaled'}), document.body),
        );
        const input = screen.getByRole('textbox', {name: 'portaled'});

        act(() => input.focus());
        await userEvent.setup().type(input, 'a b', {skipClick: true});

        expect(onClick).not.toHaveBeenCalled();
        expect(onSelect).not.toHaveBeenCalled();
        expect(input).to.have.value('a b');
      });
    });

    describe('custom element with portaled content', () => {
      const renderCustomItem = (useMouseUp = false) => {
        const onClick = vi.fn();
        const onMouseUp = vi.fn();
        const onSelect = vi.fn();
        renderList({
          useMouseUp,
          onSelect,
          data: [
            {
              key: 1,
              rgItemType: List.ListProps.Type.CUSTOM,
              onClick,
              onMouseUp,
              template: (
                <span>
                  <span>{'inline text'}</span>
                  <button type='button'>{'inline button'}</button>
                  {createPortal(<button type='button'>{'portal button'}</button>, document.body)}
                </span>
              ),
            },
          ],
        });
        return {onClick, onMouseUp, onSelect};
      };

      it.each(['inline text', 'inline button'])('should select item on click on %s', async text => {
        const {onClick, onSelect} = renderCustomItem();
        await userEvent.setup().click(screen.getByText(text));
        expect(onClick, 'item onClick').toHaveBeenCalled();
        expect(onSelect, 'list onSelect').toHaveBeenCalled();
      });

      it('should not select item on click inside a portal rendered by the template', async () => {
        const {onClick, onSelect} = renderCustomItem();
        await userEvent.setup().click(screen.getByText('portal button'));
        expect(onClick, 'item onClick').not.toHaveBeenCalled();
        expect(onSelect, 'list onSelect').not.toHaveBeenCalled();
      });

      it('should select item on mouseup on inline content in useMouseUp mode', async () => {
        const {onMouseUp, onSelect} = renderCustomItem(true);
        await userEvent.setup().click(screen.getByText('inline text'));
        expect(onMouseUp, 'item onMouseUp').toHaveBeenCalled();
        expect(onSelect, 'list onSelect').toHaveBeenCalled();
      });

      it('should not select item on mouseup inside a portal in useMouseUp mode', async () => {
        const {onMouseUp, onSelect} = renderCustomItem(true);
        await userEvent.setup().click(screen.getByText('portal button'));
        expect(onMouseUp, 'item onMouseUp').not.toHaveBeenCalled();
        expect(onSelect, 'list onSelect').not.toHaveBeenCalled();
      });
    });

    it('Should support disable property for custom elements', () => {
      renderList({
        data: [
          {
            template: createElement('span', {}, 'custom item'),
            key: 1,
            rgItemType: List.ListProps.Type.CUSTOM,
            disabled: true,
          },
        ],
      });

      const firstItem = screen.getByRole('button');
      expect(firstItem).to.not.have.class(styles.action);
    });
  });

  describe('should scroll to active item on initial mount', () => {
    const data = Array.from({length: 50}, (_, i) => ({key: i, label: `Item ${i}`}));

    it('should scroll to active item on mount (non-virtualized)', () => {
      const {rerender} = renderList({data, maxHeight: 200});

      const innerList = getInnerList();
      innerList.scrollTop = -10;

      rerender(<List renderOptimization={false} data={data} maxHeight={200} activeIndex={40} />);
      expect(innerList.scrollTop).to.be.greaterThanOrEqual(0);
    });

    it('should not scroll to active item on mount when disableScrollToActive is true', () => {
      const {rerender} = renderList({data, maxHeight: 200});

      const innerList = getInnerList();
      innerList.scrollTop = -10;

      rerender(<List renderOptimization={false} data={data} maxHeight={200} activeIndex={40} disableScrollToActive />);
      expect(innerList.scrollTop).to.equal(-10);
    });

    function getInnerList() {
      const listElement = screen.getByTestId('ring-list').querySelector('.ring-list__i');
      if (!listElement) throw new Error('List not found');
      return listElement;
    }

    it('should scroll to active item on mount (virtualized)', () => {
      render(<List data={data} activeIndex={40} maxHeight={200} />);

      expect(virtualizedListCalls.scrollToRow).toHaveBeenCalledWith({index: 41, align: 'center'});
    });

    it('should not scroll to active item on mount when disableScrollToActive is true (virtualized)', () => {
      render(<List data={data} activeIndex={40} maxHeight={200} disableScrollToActive />);

      expect(virtualizedListCalls.scrollToRow).not.toHaveBeenCalled();
    });
  });

  describe('should preserve activeIndex 0 when data is appended', () => {
    it('should not reset active item when data is appended and activeIndex is 0 (non-virtualized)', () => {
      const data = [
        {key: 0, label: 'Item 0'},
        {key: 1, label: 'Item 1'},
        {key: 2, label: 'Item 2'},
      ];
      const {rerender} = renderList({
        data,
        activateFirstItem: true,
        restoreActiveIndex: true,
      });

      expect(screen.getByRole('row', {selected: true})).to.have.text('Item 0');

      const extendedData = [...data, {key: 3, label: 'Item 3'}, {key: 4, label: 'Item 4'}];
      rerender(<List renderOptimization={false} data={extendedData} activateFirstItem restoreActiveIndex />);

      expect(screen.getByRole('row', {selected: true})).to.have.text('Item 0');
    });

    it('should not reset active item when data is appended and activeIndex is 0 (virtualized)', () => {
      const ref = {current: null as List | null};
      const data = [
        {key: 0, label: 'Item 0'},
        {key: 1, label: 'Item 1'},
        {key: 2, label: 'Item 2'},
      ];
      const {rerender} = render(<List ref={ref} data={data} activateFirstItem restoreActiveIndex />);

      expect(ref.current!.state.activeIndex).to.equal(0);
      expect(ref.current!.state.activeItem).to.deep.include({key: 0, label: 'Item 0'});

      const extendedData = [...data, {key: 3, label: 'Item 3'}, {key: 4, label: 'Item 4'}];
      rerender(<List ref={ref} data={extendedData} activateFirstItem restoreActiveIndex />);

      expect(ref.current!.state.activeIndex).to.equal(0);
      expect(ref.current!.state.activeItem).to.deep.include({key: 0, label: 'Item 0'});
    });
  });

  describe('should recompute row heights on visibility change', () => {
    const data = [{key: 0, label: 'Item 0'}];

    it('should mount without IntersectionObserver present', () => {
      const original = window.IntersectionObserver;
      // @ts-expect-error testing missing API
      delete window.IntersectionObserver;
      try {
        expect(() => {
          render(<List data={data} maxHeight={200} />);
        }).not.toThrow();
      } finally {
        window.IntersectionObserver = original;
      }
    });

    it('should call recomputeRowHeights on invisible-to-visible transition', () => {
      let observerCallback!: IntersectionObserverCallback;
      const mockObserve = vi.fn();
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(cb: IntersectionObserverCallback) {
            observerCallback = cb;
          }

          observe = mockObserve;
          disconnect = vi.fn();
        },
      );

      render(<List data={data} maxHeight={200} />);

      expect(mockObserve).toHaveBeenCalled();

      act(() => {
        observerCallback([{isIntersecting: true} as IntersectionObserverEntry], {} as IntersectionObserver);
      });

      expect(virtualizedListCalls.recomputeRowHeights).toHaveBeenCalled();
    });

    it('should not call recomputeRowHeights when already visible', () => {
      let observerCallback!: IntersectionObserverCallback;
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(cb: IntersectionObserverCallback) {
            observerCallback = cb;
          }

          observe = vi.fn();
          disconnect = vi.fn();
        },
      );

      render(<List data={data} maxHeight={200} />);

      act(() => {
        observerCallback([{isIntersecting: true} as IntersectionObserverEntry], {} as IntersectionObserver);
      });
      virtualizedListCalls.recomputeRowHeights.mockClear();

      act(() => {
        observerCallback([{isIntersecting: true} as IntersectionObserverEntry], {} as IntersectionObserver);
      });

      expect(virtualizedListCalls.recomputeRowHeights).not.toHaveBeenCalled();
    });
  });
});
