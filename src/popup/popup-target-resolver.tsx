import {PureComponent, type ContextType, type ReactNode} from 'react';

import {getPopupContainer, isPopupTargetElement, normalizePopupTarget, PopupTargetContext} from './popup.target';

interface PopupTargetResolution {
  target: string | Element | undefined;
  container: Element | null | undefined;
  cssPositioning?: boolean;
}

interface PopupTargetResolverProps {
  target: string | Element | null | undefined;
  children: (resolution: PopupTargetResolution) => ReactNode;
  onResolvedTargetChange?: () => void;
}

interface PopupTargetResolverState {
  lookup: {target: string; container: Element | null} | null;
}

export default class PopupTargetResolver extends PureComponent<PopupTargetResolverProps, PopupTargetResolverState> {
  state: PopupTargetResolverState = {lookup: null};

  componentDidMount() {
    this.updateLookup();
  }

  componentDidUpdate(prevProps: PopupTargetResolverProps, prevState: PopupTargetResolverState) {
    this.updateLookup();

    if (this.props.onResolvedTargetChange && (this.props !== prevProps || this.state !== prevState)) {
      // A context-only target change does not update the Popup PureComponent itself.
      this.props.onResolvedTargetChange();
    }
  }

  static contextType = PopupTargetContext;

  declare context: ContextType<typeof PopupTargetContext>;

  private getTarget() {
    return this.props.target || normalizePopupTarget(this.context);
  }

  private getCssPositioning() {
    return typeof this.context === 'string' || isPopupTargetElement(this.context)
      ? undefined
      : this.context?.cssPositioning;
  }

  private getResolvedContainer(target: string | Element | undefined) {
    if (isPopupTargetElement(target)) {
      return target;
    }
    if (typeof target === 'string' && this.state.lookup?.target === target) {
      return this.state.lookup.container;
    }
    return undefined;
  }

  private updateLookup() {
    const target = this.getTarget();

    if (typeof target !== 'string') {
      if (this.state.lookup) {
        this.setState({lookup: null});
      }
      return;
    }

    const container = getPopupContainer(target);
    if (this.state.lookup?.target !== target || this.state.lookup.container !== container) {
      this.setState({lookup: {target, container}});
    }
  }

  render() {
    const target = this.getTarget();
    const {children} = this.props;

    return children({
      target,
      container: this.getResolvedContainer(target),
      cssPositioning: this.getCssPositioning(),
    });
  }
}
