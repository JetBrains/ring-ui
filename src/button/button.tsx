import {createRef, PureComponent, useLayoutEffect, useRef, type ButtonHTMLAttributes} from 'react';
import * as React from 'react';
import classNames from 'classnames';
import chevronDown from '@jetbrains/icons/chevron-down';
import chevron12pxDown from '@jetbrains/icons/chevron-12px-down';

import Icon, {type IconProps, type IconType, Size} from '../icon/icon';
import ClickableLink, {type ClickableLinkProps} from '../link/clickable-link';
import {type ControlsHeight, ControlsHeightContext} from '../global/controls-height';
import {getButtonClasses} from './button.classes';
import {acquireButtonLoaderCornerAnimation} from './button-loader.animations';
import {getButtonLoaderGeometry} from './button-loader.utils';

import styles from './button.css';

const TOP_RIGHT_CORNER_INDEX = 1;
const BOTTOM_RIGHT_CORNER_INDEX = 3;

export interface ButtonBaseProps {
  height?: ControlsHeight | undefined;
  active?: boolean | null | undefined;
  danger?: boolean | null | undefined;
  delayed?: boolean | null | undefined;
  loader?: boolean | null | undefined;
  primary?: boolean | null | undefined;
  success?: boolean | null | undefined;
  error?: boolean | null | undefined;
  secondary?: boolean | null | undefined;
  ghost?: boolean | null | undefined;
  transparent?: boolean | null | undefined;
  short?: boolean | null | undefined;
  inline?: boolean | null | undefined;
  dropdown?: boolean | null | undefined;
  disabled?: boolean | undefined;
  icon?: string | IconType | null | undefined;
  iconRight?: string | IconType | null | undefined;
  /**
   * @deprecated Use icons with appropriate intrinsic sizes instead
   */
  iconSize?: IconProps['size'];
  iconClassName?: string | null | undefined;
  iconRightClassName?: string | null | undefined;
  iconSuppressSizeWarning?: boolean | null | undefined;
}

export interface ButtonButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonBaseProps {
  href?: undefined;
}

export interface ButtonLinkProps extends ClickableLinkProps, ButtonBaseProps {
  autoFocus?: never;
  href: string;
}

export type ButtonProps = ButtonButtonProps | ButtonLinkProps;

function ButtonLoaderSnake() {
  const snakeRef = useRef<HTMLSpanElement>(null);
  const cornerAnimationsRef = useRef<{
    left?: ReturnType<typeof acquireButtonLoaderCornerAnimation>;
    right?: ReturnType<typeof acquireButtonLoaderCornerAnimation>;
  }>({});
  const geometryKeyRef = useRef('');

  useLayoutEffect(() => {
    const snake = snakeRef.current;
    const host = snake?.parentElement;

    if (!snake || !host) {
      return undefined;
    }

    const rootNode = snake.getRootNode();
    const styleRoot: Document | ShadowRoot = 'host' in rootNode ? (rootNode as ShadowRoot) : snake.ownerDocument;

    const updateGeometry = () => {
      const geometry = getButtonLoaderGeometry(host);
      const geometryKey = JSON.stringify(geometry);
      if (geometryKey === geometryKeyRef.current) {
        return;
      }
      geometryKeyRef.current = geometryKey;
      const style = snake.style;

      style.setProperty('--ring-button-loader-left-radius', `${geometry.leftRadius}px`);
      style.setProperty('--ring-button-loader-right-radius', `${geometry.rightRadius}px`);
      style.setProperty('--ring-button-loader-left-corner-size', `${geometry.leftCornerSize}px`);
      style.setProperty('--ring-button-loader-right-corner-size', `${geometry.rightCornerSize}px`);
      style.setProperty('--ring-button-loader-left-corner-diameter', `${geometry.leftCornerDiameter}px`);
      style.setProperty('--ring-button-loader-right-corner-diameter', `${geometry.rightCornerDiameter}px`);
      style.setProperty('--ring-button-loader-left-corner-mask', geometry.leftCornerMask);
      style.setProperty('--ring-button-loader-right-corner-mask', geometry.rightCornerMask);
      style.setProperty('--ring-button-loader-perimeter', `${geometry.perimeter}px`);
      style.setProperty('--ring-button-loader-snake-length', `${geometry.snakeLength}px`);
      style.setProperty('--ring-button-loader-lap-duration', `${geometry.lapSeconds}s`);
      style.setProperty('--ring-button-loader-shimmer-duration', `${geometry.shimmerSeconds}s`);
      style.setProperty(
        '--ring-button-loader-horizontal-side-size',
        `${geometry.horizontalSide === 0 ? 0 : geometry.horizontalSide + 1}px`,
      );
      style.setProperty(
        '--ring-button-loader-left-vertical-side-size',
        `${geometry.leftVerticalSide === 0 ? 0 : geometry.leftVerticalSide + 1}px`,
      );
      style.setProperty(
        '--ring-button-loader-right-vertical-side-size',
        `${geometry.rightVerticalSide === 0 ? 0 : geometry.rightVerticalSide + 1}px`,
      );

      const leftCornerAnimation =
        geometry.leftCornerTiming.transitionRatio === 0
          ? undefined
          : acquireButtonLoaderCornerAnimation(geometry.leftCornerTiming, styleRoot);
      const rightCornerAnimation =
        geometry.rightCornerTiming.transitionRatio === 0
          ? undefined
          : acquireButtonLoaderCornerAnimation(geometry.rightCornerTiming, styleRoot);
      const previousAnimations = cornerAnimationsRef.current;
      cornerAnimationsRef.current = {left: leftCornerAnimation, right: rightCornerAnimation};

      const segments = Array.from(snake.children) as HTMLElement[];
      geometry.segmentDelays.forEach((delay, index) => {
        const segment = segments[index];
        if (!segment) {
          return;
        }

        if (index % 2 === 0) {
          segment.style.setProperty('--ring-button-loader-delay', `${delay}s`);
          return;
        }

        const isRightCorner = index === TOP_RIGHT_CORNER_INDEX || index === BOTTOM_RIGHT_CORNER_INDEX;
        const timing = isRightCorner ? geometry.rightCornerTiming : geometry.leftCornerTiming;
        const animation = isRightCorner ? rightCornerAnimation : leftCornerAnimation;
        segment.style.setProperty('--ring-button-loader-corner-animation-name', animation?.name ?? 'none');
        segment.style.setProperty(
          '--ring-button-loader-delay',
          `${delay - timing.headAdvanceRatio * geometry.lapSeconds}s`,
        );
      });

      previousAnimations.left?.release();
      previousAnimations.right?.release();

      // A resize can replace the corner keyframes. Reset every runner in one
      // reflow so all eight segments restart from the same animation phase.
      snake.classList.add(styles.loaderAnimationReset);
      snake.getBoundingClientRect();
      snake.classList.remove(styles.loaderAnimationReset);
    };

    updateGeometry();

    const resizeObserver = new ResizeObserver(updateGeometry);
    resizeObserver.observe(host);

    // ButtonGroup can change border radii through host classes or sibling
    // changes without changing the button size.
    const styleObserver = new MutationObserver(updateGeometry);
    styleObserver.observe(host, {attributes: true, attributeFilter: ['class', 'style']});
    for (let ancestor = host.parentElement; ancestor; ancestor = ancestor.parentElement) {
      styleObserver.observe(ancestor, {
        attributes: true,
        attributeFilter: ['class', 'style'],
        childList: true,
      });
    }

    return () => {
      resizeObserver.disconnect();
      styleObserver.disconnect();
      cornerAnimationsRef.current.left?.release();
      cornerAnimationsRef.current.right?.release();
      cornerAnimationsRef.current = {};
      geometryKeyRef.current = '';
    };
  }, []);

  return (
    <span ref={snakeRef} aria-hidden className={styles.loaderSnake}>
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentTop)} />
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentTopRight)} />
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentRight)} />
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentBottomRight)} />
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentBottom)} />
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentBottomLeft)} />
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentLeft)} />
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentTopLeft)} />
    </span>
  );
}

function removeLinkProps(props: ButtonLinkProps) {
  const {
    download,
    href,
    hrefLang,
    media,
    ping,
    target,
    type,
    referrerPolicy,
    onConditionalClick,
    onPlainLeftClick,
    activeClassName,
    ...restProps
  } = props;
  return restProps;
}

/**
 * @name Button
 */
/**
 * A component for displaying variously styled buttons.
 */
export class Button extends PureComponent<ButtonProps> {
  /**
   * @deprecated Use icons with appropriate intrinsic sizes instead
   */
  static IconSize = Size;
  static contextType = ControlsHeightContext;
  declare context: React.ContextType<typeof ControlsHeightContext>;

  buttonRef = createRef<HTMLButtonElement>();

  render() {
    const {
      // Modifiers
      active,
      danger,
      delayed,
      loader,
      primary,
      success,
      error,
      secondary,
      ghost,
      transparent,
      short,
      dropdown,
      height,

      // Props
      icon,
      iconRight,
      iconSize,
      iconClassName,
      iconRightClassName,
      iconSuppressSizeWarning,
      className,
      children,
      inline,
      disabled,
      ...props
    } = this.props;
    const isInline = inline ?? !!icon;

    const classes = getButtonClasses({
      ...this.props,
      inline: isInline,
      height: height ?? (typeof this.context === 'function' ? this.context() : this.context),
    });

    const content = (
      <>
        {icon && (
          <Icon
            className={classNames(styles.icon, iconClassName)}
            glyph={icon}
            size={iconSize}
            suppressSizeWarning={iconSuppressSizeWarning}
          />
        )}
        {children}
        {iconRight && <Icon className={classNames(styles.iconRight, iconRightClassName)} glyph={iconRight} />}
        {dropdown && <Icon glyph={isInline ? chevron12pxDown : chevronDown} className={styles.dropdownIcon} />}
      </>
    );
    const isDisabled = disabled || loader || undefined;
    const commonProps = {
      ...(props.href !== undefined && isDisabled ? removeLinkProps(props as ButtonLinkProps) : props),
      className: classes,
      children: (
        <>
          {loader && !isInline && <ButtonLoaderSnake />}
          {loader && isInline && (
            <div aria-hidden className={styles.loaderSweepWrapper}>
              {/* Two containers animated in opposite directions to animate the mask by
                  translating it, while a dedicated clipping wrapper preserves the button's baseline. */}
              <div className={styles.loaderSweep}>
                <div className={styles.loaderSweepInner}>
                  <span className={classNames(styles.loaderSweepContent, delayed && styles.delayed)}>{content}</span>
                </div>
              </div>
            </div>
          )}
          {content}
        </>
      ),
    };

    return 'href' in commonProps && commonProps.href !== undefined ? (
      <ClickableLink {...(commonProps as ClickableLinkProps)} />
    ) : (
      <button
        ref={this.buttonRef}
        type='button'
        disabled={isDisabled}
        {...(commonProps as ButtonHTMLAttributes<HTMLButtonElement>)}
      />
    );
  }
}

export {Size as IconSize};

export type ContainerProps<T extends ButtonProps> = React.JSX.LibraryManagedAttributes<typeof Button, T>;

export type ButtonAttrs = ContainerProps<ButtonButtonProps> | ContainerProps<ButtonLinkProps>;

export default Button;
