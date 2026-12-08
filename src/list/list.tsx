/* eslint-disable max-lines */
/**
 * @name List
 */

import {
  Component,
  type ReactNode,
  type ReactElement,
  type SyntheticEvent,
  type ComponentType,
  type RefCallback,
} from 'react';
import classNames from 'classnames';
import {
  CellMeasurer,
  CellMeasurerCache,
  type ListImperativeAPI,
  List as VirtualizedList,
  type RowRendererParams,
} from 'react-virtualized';
import {AutoSizer, type Size} from 'react-virtualized-auto-sizer';
import deprecate from 'util-deprecate';
import memoizeOne from 'memoize-one';

import dataTests from '../global/data-tests';
import getUID from '../global/get-uid';
import scheduleRAF from '../global/schedule-raf';
import memoize from '../global/memoize';
import {preventDefault} from '../global/dom';
import Shortcuts from '../shortcuts/shortcuts';
import createStatefulContext from '../global/create-stateful-context';
import {type ShortcutsMap} from '../shortcuts/core';
import ListItem from './list-item';
import ListCustom from './list-custom';
import ListTitle from './list-title';
import ListSeparator from './list-separator';
import ListHint from './list-hint';
import {DEFAULT_ITEM_TYPE, Dimension, type ListDataItem, type ListDataItemProps, Type} from './consts';

import styles from './list.css';

export type {ListDataItem};

function noop() {}

const warnEmptyKey = deprecate(
  () => {},
  'No key passed for list item with non-string label. It is considered as a bad practice and has been deprecated, please provide a key.',
);

/**
 * @param {Type} listItemType
 * @param {Object} item list item
 */
function isItemType<T>(listItemType: Type, item: ListDataItem<T>) {
  let type = item.rgItemType;
  if (type === null || type === undefined) {
    type = DEFAULT_ITEM_TYPE;
  }
  return type === listItemType;
}

const nonActivatableTypes: Array<Type | null | undefined> = [Type.SEPARATOR, Type.TITLE, Type.MARGIN];

function isActivatable<T>(item: ListDataItem<T> | null) {
  return item !== null && item !== undefined && !nonActivatableTypes.includes(item.rgItemType) && !item.disabled;
}

function getDataHash<T>(data: readonly ListDataItem<T>[]): string {
  return data.map(it => `${it.key}-${it.disabled}`).join('-');
}

export interface SelectHandlerParams {
  tryKeepOpen?: boolean;
}

export interface ListProps<T = unknown> {
  data: readonly ListDataItem<T>[];
  restoreActiveIndex: boolean;
  activateSingleItem: boolean;
  activateFirstItem: boolean;
  onMouseOut: (e: SyntheticEvent<HTMLElement>) => void;
  onSelect: (item: ListDataItem<T>, event: Event | SyntheticEvent, params?: SelectHandlerParams) => void;
  onScrollToBottom: () => void;
  onResize: (info: Size) => void;
  shortcuts: boolean;
  shortcutsMap?: ShortcutsMap;
  renderOptimization: boolean;
  disableMoveDownOverflow: boolean;
  ariaLabel: string;
  id?: string | undefined;
  className?: string | null | undefined;
  itemClassName?: string | null | undefined;
  labelClassName?: string | null | undefined;
  descriptionClassName?: string | null | undefined;
  detailsClassName?: string | null | undefined;
  hint?: ReactNode;
  hintOnSelection?: string | null | undefined;
  maxHeight?: number | null | undefined;
  activeIndex?: number | null | undefined;
  useMouseUp?: boolean | null | undefined;
  disableMoveOverflow?: boolean | null | undefined;
  compact?: boolean | null | undefined;
  disableScrollToActive?: boolean | null | undefined;
  hidden?: boolean | null | undefined;
  preventListOverscroll?: boolean | undefined;
}

const shouldActivateFirstItem = <T,>(props: ListProps<T>) =>
  props.activateFirstItem || (props.activateSingleItem && props.data.length === 1);

export const ActiveItemContext = createStatefulContext<string | undefined>(undefined, 'ActiveItem');

export interface ListState<T = unknown> {
  activeIndex: number | null;
  prevActiveIndex: number | null;
  prevData: ListDataItem<T>[];
  activeItem: ListDataItem<T> | null;
  scrolling: boolean;
  hasOverflow: boolean;
  scrolledToBottom: boolean;
  /** True once the virtualized list has rendered rows. */
  rowsRendered: boolean;
}

interface RenderVirtualizedInnerParams {
  width: number;
  height?: number;
  maxHeight?: number;
  scrollElement?: 'window';
  rowCount: number;
}

/**
 * @name List
 * @constructor
 * @extends {ReactComponent}
 */
/**
 * Displays a list of items.
 */
export default class List<T = unknown> extends Component<ListProps<T>, ListState<T>> {
  static defaultProps = {
    data: [],
    restoreActiveIndex: false, // restore active item using its "key" property
    activateSingleItem: false, // if there is only one item, activate it
    activateFirstItem: false, // if there no active items, activate the first one
    onMouseOut: noop,
    onSelect: noop,
    onScrollToBottom: noop,
    onResize: noop,
    shortcuts: false,
    renderOptimization: true,
    disableMoveDownOverflow: false,
    ariaLabel: 'List',
  };

  state: ListState<T> = {
    activeIndex: null,
    prevActiveIndex: null,
    prevData: [],
    activeItem: null,
    scrolling: false,
    hasOverflow: false,
    scrolledToBottom: false,
    rowsRendered: false,
  };

  static getDerivedStateFromProps(nextProps: ListProps, prevState: ListState) {
    const {prevActiveIndex, prevData, activeItem} = prevState;
    const {data, activeIndex, restoreActiveIndex} = nextProps;
    const nextState = {prevActiveIndex: activeIndex, prevData: data};

    if (data !== prevData) {
      // Only clear activeIndex if it's out of bounds OR the item at that position changed
      const currentActiveIndex = prevState.activeIndex;
      const currentActiveItem = prevState.activeItem;

      if (
        currentActiveIndex !== null &&
        (currentActiveIndex >= data.length ||
          !data[currentActiveIndex] ||
          (currentActiveItem && data[currentActiveIndex].key !== currentActiveItem.key))
      ) {
        Object.assign(nextState, {
          activeIndex: null,
          activeItem: null,
        });
      }
    }

    if (activeIndex !== null && activeIndex !== undefined && activeIndex !== prevActiveIndex && data[activeIndex]) {
      Object.assign(nextState, {
        activeIndex,
        activeItem: data[activeIndex],
      });
    } else if (data !== prevData && restoreActiveIndex && activeItem && activeItem.key) {
      // Restore active index if there is an item with the same "key" property
      const index = data.findIndex(item => item.key === activeItem.key);
      if (index >= 0) {
        Object.assign(nextState, {
          activeIndex: index,
          activeItem: data[index],
        });
      }
    }

    return nextState;
  }

  componentDidMount() {
    this.unmounted = false;
    this.syncActiveRowRendered();
    if (
      (this.props.activeIndex === null || this.props.activeIndex === undefined) &&
      shouldActivateFirstItem(this.props)
    ) {
      this.activateFirst();
    }
    if (!this.props.renderOptimization) {
      this.scrollToActive();
    }
    if (this.props.renderOptimization && this.container && typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting && !this.wasVisible && this.virtualizedList) {
            this.virtualizedList.recomputeRowHeights();
          }
          this.wasVisible = entry.isIntersecting;
        }
      });
      this.intersectionObserver.observe(this.container);
    }
  }

  shouldComponentUpdate(nextProps: ListProps<T>, nextState: ListState<T>) {
    return (
      (Object.keys(nextProps) as Array<keyof ListProps<T>>).some(key => !Object.is(nextProps[key], this.props[key])) ||
      (Object.keys(nextState) as Array<keyof ListState>).some(key => nextState[key] !== this.state[key])
    );
  }

  componentDidUpdate(prevProps: ListProps<T>, prevState: ListState<T>) {
    this.syncActiveRowRendered();
    const hasPropsChanged = (Object.keys(this.props) as Array<keyof ListProps<T>>).some(
      key => !Object.is(this.props[key], prevProps[key]),
    );
    const hasActiveIndexChanged = prevState.activeIndex !== this.state.activeIndex;
    if (this.virtualizedList && (hasPropsChanged || hasActiveIndexChanged)) {
      if (prevProps.data !== this.props.data) {
        this.virtualizedList.recomputeRowHeights();
      } else {
        // The memoized virtualized list cannot see row mutations or active-index state.
        this.virtualizedList.forceUpdateGrid();
      }
    }

    const {activeIndex} = this.state;
    if (activeIndex != null && activeIndex !== prevState.activeIndex) {
      this.scrollToActive();
    }

    const isActiveItemRetainedPosition =
      activeIndex != null ? prevProps.data[activeIndex]?.key === this.props.data[activeIndex]?.key : false;

    if (
      (this.props.activeIndex === null || this.props.activeIndex === undefined) &&
      getDataHash(this.props.data) !== getDataHash(prevProps.data) &&
      shouldActivateFirstItem(this.props) &&
      !isActiveItemRetainedPosition
    ) {
      this.activateFirst();
    }

    this.checkOverflow();
  }

  componentWillUnmount() {
    this.intersectionObserver?.disconnect();
    this.unmounted = true;
  }

  static contextType = ActiveItemContext.UpdateContext;
  declare context: React.ContextType<typeof ActiveItemContext.UpdateContext>;

  scheduleScrollListener = scheduleRAF();

  scheduleInitialScroll = scheduleRAF();

  static isItemType = isItemType;

  static ListHint = ListHint;

  static ListProps = {
    Type,
    Dimension,
  };

  virtualizedList?: ListImperativeAPI | null;
  unmounted?: boolean;
  container?: HTMLElement | null;
  private intersectionObserver?: IntersectionObserver;
  private wasVisible = false;

  // eslint-disable-next-line no-magic-numbers
  private _bufferSize = 10; // keep X items above and below of the visible area
  // reuse size cache for similar items
  sizeCacheKey = (index: number) => {
    if (index === 0 || index === this.props.data.length + 1) {
      return Type.MARGIN;
    }

    const item = this.props.data[index - 1];
    const isFirst = index === 1;
    switch (item.rgItemType) {
      case Type.SEPARATOR:
      case Type.TITLE:
        return `${item.rgItemType}${isFirst ? '_first' : ''}${item.description ? '_desc' : ''}`;
      case Type.MARGIN:
        return Type.MARGIN;
      case Type.CUSTOM:
        return `${Type.CUSTOM}_${item.key}`;
      case Type.ITEM:
      case Type.LINK:
      default:
        if (item.details) {
          return `${Type.ITEM}_${item.details}`;
        }
        return Type.ITEM;
    }
  };

  private _cache = new CellMeasurerCache({
    defaultHeight: this.defaultItemHeight(),
    fixedWidth: true,
    keyMapper: this.sizeCacheKey,
  });

  private _hasActivatableItems = memoizeOne(items => items.some(isActivatable));
  hasActivatableItems() {
    return this._hasActivatableItems(this.props.data);
  }

  activateFirst = () => {
    const firstActivatableIndex = this.props.data.findIndex(isActivatable);
    if (firstActivatableIndex >= 0) {
      this.setState({
        activeIndex: firstActivatableIndex,
        activeItem: this.props.data[firstActivatableIndex],
      });
    }
  };

  selectHandler = memoize((index: number) => (event: Event | SyntheticEvent, tryKeepOpen = false) => {
    const item = this.props.data[index];
    if (!this.props.useMouseUp && item.onClick) {
      item.onClick(item, event);
    } else if (this.props.useMouseUp && item.onMouseUp) {
      item.onMouseUp(item, event);
    }

    if (this.props.onSelect) {
      this.props.onSelect(item, event, {tryKeepOpen});
    }
  });

  checkboxHandler = memoize((index: number) => (event: SyntheticEvent) => this.selectHandler(index)(event, true));

  upHandler = (e: KeyboardEvent) => {
    const {data, disableMoveOverflow} = this.props;
    const index = this.state.activeIndex;
    let newIndex;

    if (index === null || index === 0) {
      if (!disableMoveOverflow) {
        newIndex = data.length - 1;
      } else {
        return;
      }
    } else {
      newIndex = index - 1;
    }

    this.moveHandler(newIndex, this.upHandler, e);
  };

  downHandler = (e: KeyboardEvent) => {
    const {data, disableMoveOverflow, disableMoveDownOverflow} = this.props;
    const index = this.state.activeIndex;
    let newIndex;

    if (index === null) {
      newIndex = 0;
    } else if (index + 1 === data.length) {
      if (!disableMoveOverflow && !disableMoveDownOverflow) {
        newIndex = 0;
      } else {
        return;
      }
    } else {
      newIndex = index + 1;
    }

    this.moveHandler(newIndex, this.downHandler, e);
  };

  homeHandler = (e: KeyboardEvent) => {
    this.moveHandler(0, this.downHandler, e);
  };

  endHandler = (e: KeyboardEvent) => {
    this.moveHandler(this.props.data.length - 1, this.upHandler, e);
  };

  moveHandler(index: number, retryCallback: (e: KeyboardEvent) => void, e: KeyboardEvent) {
    let correctedIndex;
    if (this.props.data.length === 0 || !this.hasActivatableItems()) {
      return;
    }
    if (this.props.data.length < index) {
      correctedIndex = 0;
    } else {
      correctedIndex = index;
    }

    const item = this.props.data[correctedIndex];
    this.setState(
      {
        activeIndex: correctedIndex,
        activeItem: item,
      },
      function onSet() {
        if (!isActivatable(item)) {
          retryCallback(e);
          return;
        }

        if (e.key !== 'Home' && e.key !== 'End') {
          preventDefault(e);
        }
      },
    );
  }

  mouseHandler = () => {
    this.setState({scrolling: false});
  };

  scrollHandler = () => {
    this.setState({scrolling: true}, this.scrollEndHandler);
  };

  enterHandler = (event: KeyboardEvent, shortcut?: string) => {
    if (this.state.activeIndex !== null) {
      const item = this.props.data[this.state.activeIndex];
      this.selectHandler(this.state.activeIndex)(event);

      if (item.href && !event.defaultPrevented) {
        if (shortcut !== null && shortcut !== undefined && ['command+enter', 'ctrl+enter'].includes(shortcut)) {
          window.open(item.href, '_blank');
        } else if (shortcut === 'shift+enter') {
          window.open(item.href);
        } else {
          window.location.href = item.href;
        }
      }
      return false; // do not propagate event
    }
    return true; // propagate event to the parent component (e.g., QueryAssist)
  };

  getFirst() {
    return this.props.data.find(item => item.rgItemType === Type.ITEM || item.rgItemType === Type.CUSTOM);
  }

  getSelected() {
    return this.state.activeIndex !== null ? this.props.data[this.state.activeIndex] : null;
  }

  defaultItemHeight() {
    return this.props.compact ? Dimension.COMPACT_ITEM_HEIGHT : Dimension.ITEM_HEIGHT;
  }

  scrollEndHandler = (scroll?: {clientHeight: number; scrollHeight: number; scrollTop: number}) =>
    this.scheduleScrollListener(() => {
      const innerContainer = this.inner;
      if (innerContainer || scroll) {
        const maxScrollingPosition = scroll?.scrollHeight ?? innerContainer?.scrollHeight ?? 0;
        const sensitivity = this.defaultItemHeight() / 2;
        const currentScrollingPosition =
          (scroll?.scrollTop ?? innerContainer?.scrollTop ?? 0) +
          (scroll?.clientHeight ?? innerContainer?.clientHeight ?? 0) +
          sensitivity;
        const scrolledToBottom = maxScrollingPosition > 0 && currentScrollingPosition >= maxScrollingPosition;
        if (!this.unmounted) {
          this.setState({scrolledToBottom});
        }
        if (scrolledToBottom) {
          this.props.onScrollToBottom();
        }
      }
    });

  scrollToActive = () => {
    const {activeIndex} = this.state;
    if (this.props.disableScrollToActive || activeIndex == null) {
      return;
    }
    if (this.virtualizedList) {
      this.virtualizedList.scrollToRow({index: activeIndex + 1, align: 'center'});
    } else {
      const itemId = this.getId(this.props.data[activeIndex]);
      if (itemId) {
        // scrollIntoView({container: 'nearest'}) is not yet supported in Firefox and Safari, emulating
        const itemElement = document.getElementById(itemId);
        const scrollerElement = this.inner;
        if (itemElement && scrollerElement) {
          scrollerElement.scrollTop =
            itemElement.offsetTop + itemElement.clientHeight / 2 - scrollerElement.clientHeight / 2;
        }
      }
    }
  };

  handleRowsRendered = () => {
    if (!this.state.rowsRendered) {
      this.setState({rowsRendered: true});
    }
    // Virtualization can add or remove the active row without updating List's own state.
    this.syncActiveRowRendered();
    this.checkOverflow();
  };

  private publishedActiveItemId: string | undefined;

  private getActiveRow(activeItemId: string) {
    const rows = this.container?.querySelectorAll<HTMLElement>('[id]');
    return rows ? (Array.from(rows).find(row => row.id === activeItemId) ?? null) : null;
  }

  private syncActiveRowRendered() {
    const activeItem = this.state.activeItem;
    const activeItemId = this.props.hidden || !isActivatable(activeItem) ? undefined : this.getId(activeItem);
    const activeRow = activeItemId != null ? this.getActiveRow(activeItemId) : null;
    const nextActiveItemId = activeRow != null ? activeItemId : undefined;
    if (nextActiveItemId !== this.publishedActiveItemId) {
      this.publishedActiveItemId = nextActiveItemId;
      this.context?.(nextActiveItemId);
    }
  }

  checkOverflow = () => {
    if (this.inner) {
      this.setState({
        hasOverflow: this.inner.scrollHeight - this.inner.clientHeight > 1,
      });
    }
  };

  getVisibleListHeight(maxHeight: number) {
    return maxHeight - this.defaultItemHeight() - Dimension.INNER_PADDING;
  }

  private _deprecatedGenerateKeyFromContent(itemProps: ListDataItem<T>) {
    const identificator = itemProps.label || itemProps.description;
    const isString = typeof identificator === 'string' || identificator instanceof String;
    if (identificator && !isString) {
      warnEmptyKey();
      return `${itemProps.rgItemType}_${JSON.stringify(identificator)}`;
    }
    return `${itemProps.rgItemType}_${identificator}`;
  }

  getId(item: ListDataItem<T> | null) {
    return item !== null && item !== undefined
      ? `${this.id}:${item.key || this._deprecatedGenerateKeyFromContent(item)}`
      : undefined;
  }

  // eslint-disable-next-line complexity
  renderItem = ({index = 1, style, isScrolling = false, parent, key}: Partial<RowRendererParams>) => {
    let itemKey;
    let el: ReactElement;

    const realIndex = index - 1;

    const item = this.props.data[realIndex];

    const itemId = this.getId(item);
    const isActive = realIndex === this.state.activeIndex;
    // top and bottom margins
    if (index === 0 || index === this.props.data.length + 1 || item.rgItemType === Type.MARGIN) {
      itemKey = key || `${Type.MARGIN}_${index}`;
      el = <div style={{height: Dimension.MARGIN}} />;
    } else {
      // Hack around SelectNG implementation
      const {selectedLabel, originalModel, ...restProps} = item;
      const cleanedProps = restProps as ListDataItem<T>;
      if (cleanedProps.url) {
        cleanedProps.href = cleanedProps.url;
      }
      if (cleanedProps.href) {
        cleanedProps.rgItemType = Type.LINK;
      }
      cleanedProps.description =
        typeof cleanedProps.description === 'string' ? cleanedProps.description.trim() : cleanedProps.description;
      const itemProps = Object.assign({rgItemType: DEFAULT_ITEM_TYPE}, restProps) as ListDataItemProps<T>;

      itemKey = key || itemId;

      itemProps.hover = isActive;
      if (itemProps.hoverClassName !== null && itemProps.hoverClassName !== undefined && itemProps.hover) {
        itemProps.className = classNames(itemProps.className, itemProps.hoverClassName);
      }
      itemProps.tabIndex = -1;
      itemProps.scrolling = isScrolling;

      const selectHandler = this.selectHandler(realIndex);

      if (this.props.useMouseUp) {
        itemProps.onMouseUp = selectHandler;
      } else {
        itemProps.onClick = selectHandler;
      }
      itemProps.onCheckboxChange = this.checkboxHandler(realIndex);

      if (itemProps.compact === null || itemProps.compact === undefined) {
        itemProps.compact = this.props.compact;
      }

      // Add global className props for sub-elements
      itemProps.itemClassName = this.props.itemClassName;
      itemProps.labelClassName = this.props.labelClassName;
      itemProps.descriptionClassName = this.props.descriptionClassName;
      itemProps.detailsClassName = this.props.detailsClassName;

      let ItemComponent: ComponentType<ListDataItemProps<T>>;
      const isFirst = index === 1;
      switch (itemProps.rgItemType) {
        case Type.SEPARATOR:
          ItemComponent = ListSeparator;
          itemProps.isFirst = isFirst;
          break;
        case Type.LINK:
        case Type.ITEM:
          ItemComponent = ListItem;
          this.addItemDataTestToProp(itemProps);
          break;
        case Type.CUSTOM:
          ItemComponent = ListCustom;
          this.addItemDataTestToProp(itemProps);
          break;
        case Type.TITLE:
          itemProps.isFirst = isFirst;
          ItemComponent = ListTitle;
          break;
        default:
          throw new Error(`Unknown menu element type: ${itemProps.rgItemType}`);
      }

      el = <ItemComponent {...itemProps} key={itemProps.key} />;
    }

    return parent ? (
      <CellMeasurer cache={this._cache} key={itemKey} parent={parent} rowIndex={index} columnIndex={0}>
        {({registerChild}) => (
          <div
            ref={registerChild as RefCallback<Element>}
            style={style}
            role='row'
            aria-selected={isActive}
            id={itemId}
          >
            <div role='cell'>{el}</div>
          </div>
        )}
      </CellMeasurer>
    ) : (
      <div role='row' aria-selected={isActive} id={itemId} key={itemKey}>
        <div role='cell'>{el}</div>
      </div>
    );
  };

  addItemDataTestToProp = (props: ListDataItemProps<T>) => {
    props['data-test'] = dataTests('ring-list-item', props['data-test']);
    return props;
  };

  virtualizedListRef = (el: ListImperativeAPI | null) => {
    const isFirstAssignment = el != null && this.virtualizedList == null;
    this.virtualizedList = el;
    if (isFirstAssignment) {
      if (this.props.maxHeight) {
        this.scrollToActive();
      } else {
        // A window-scrolling list measures its viewport and links to the window after mounting,
        // so an immediate scroll would be overwritten. Scroll on the next frame instead.
        this.scheduleInitialScroll(() => {
          // The ref is cleared on unmount, so this also skips a scroll scheduled before unmounting.
          if (this.virtualizedList) {
            this.scrollToActive();
          }
        });
      }
    }
  };

  containerRef = (el: HTMLElement | null) => {
    this.container = el;
  };

  private _inner?: HTMLElement | null;
  get inner() {
    if (!this._inner) {
      this._inner = this.container && this.container.querySelector('.ring-list__i');
    }
    return this._inner;
  }

  renderVirtualizedInner({width, height, maxHeight, scrollElement, rowCount}: RenderVirtualizedInnerParams) {
    const dirOverride = {direction: 'inherit'} as const; // Virtualized sets "direction: ltr" by default https://github.com/bvaughn/react-virtualized/issues/457
    return (
      <VirtualizedList
        aria-label={this.props.ariaLabel}
        ref={this.virtualizedListRef}
        className={classNames('ring-list__i', {[styles.overscrollNone]: this.props.preventListOverscroll})}
        style={maxHeight ? {maxHeight, height: 'auto', ...dirOverride} : dirOverride}
        height={height}
        width={width}
        scrollElement={scrollElement}
        onScroll={this.scrollEndHandler}
        rowCount={rowCount}
        estimatedRowSize={this.defaultItemHeight()}
        rowHeight={this._cache.rowHeight}
        rowRenderer={this.renderItem}
        overscanRowCount={this._bufferSize}
        role='grid' // keep the v9 ARIA roles: a grid with row cells
        deferredMeasurementCache={this._cache}
        onRowsRendered={this.handleRowsRendered}
        containerRole='none' // row role is set by rowRenderer
      />
    );
  }

  renderVirtualized(maxHeight: number | null | undefined, rowCount: number) {
    return (
      <AutoSizer
        onResize={this.props.onResize}
        renderProp={({width}) =>
          width === undefined
            ? null
            : this.renderVirtualizedInner(
                maxHeight
                  ? {width, height: maxHeight, maxHeight, rowCount}
                  : {width, scrollElement: 'window', rowCount},
              )
        }
      />
    );
  }

  renderSimple(maxHeight: number | null | undefined, rowCount: number) {
    const items = [];

    for (let index = 0; index < rowCount; index++) {
      items.push(
        this.renderItem({
          index,
          isScrolling: this.state.scrolling,
        }),
      );
    }

    return (
      <div
        className={classNames('ring-list__i', styles.simpleInner)}
        onScroll={this.scrollHandler}
        onMouseMove={this.mouseHandler}
      >
        <div
          aria-label={this.props.ariaLabel}
          role='grid'
          style={maxHeight ? {maxHeight: this.getVisibleListHeight(maxHeight)} : undefined}
        >
          {items}
        </div>
      </div>
    );
  }

  id = getUID('list-');
  shortcutsScope = this.id;
  shortcutsMap: ShortcutsMap = {
    up: this.upHandler,
    down: this.downHandler,
    home: this.homeHandler,
    end: this.endHandler,
    enter: this.enterHandler,
    'meta+enter': this.enterHandler,
    'ctrl+enter': this.enterHandler,
    'command+enter': this.enterHandler,
    'shift+enter': this.enterHandler,
  };

  /** @override */
  render() {
    const hint = (this.getSelected() && this.props.hintOnSelection) || this.props.hint;
    const fadeStyles = hint ? {bottom: Dimension.ITEM_HEIGHT} : undefined;

    const rowCount = this.props.data.length + 2;

    const maxHeight = this.props.maxHeight && this.getVisibleListHeight(this.props.maxHeight);

    const classes = classNames(styles.list, this.props.className);

    return (
      <div
        id={this.props.id}
        ref={this.containerRef}
        className={classes}
        onMouseOut={this.props.onMouseOut}
        onBlur={this.props.onMouseOut}
        data-test='ring-list'
      >
        {this.props.shortcuts && (
          <Shortcuts
            map={this.props.shortcutsMap ? {...this.shortcutsMap, ...this.props.shortcutsMap} : this.shortcutsMap}
            scope={this.shortcutsScope}
          />
        )}
        {this.props.renderOptimization
          ? this.renderVirtualized(maxHeight, rowCount)
          : this.renderSimple(maxHeight, rowCount)}
        {this.state.hasOverflow && !this.state.scrolledToBottom && <div className={styles.fade} style={fadeStyles} />}
        {hint && <ListHint label={hint} />}
      </div>
    );
  }
}

export type ListAttrs<T = unknown> = React.JSX.LibraryManagedAttributes<typeof List, ListProps<T>>;
