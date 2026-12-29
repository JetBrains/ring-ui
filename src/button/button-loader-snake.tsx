import {useLayoutEffect, useRef} from 'react';
import classNames from 'classnames';

import {acquireButtonLoaderCornerAnimation} from './button-loader.animations';
import {getButtonLoaderGeometry, getButtonLoaderTheme, getComposedParentElement} from './button-loader.utils';

import styles from './button.css';

const TOP_RIGHT_CORNER_INDEX = 1;
const BOTTOM_RIGHT_CORNER_INDEX = 3;

type LoaderCornerName = 'topRight' | 'bottomRight' | 'bottomLeft' | 'topLeft';

export function ButtonLoaderSnake() {
  const snakeRef = useRef<HTMLSpanElement>(null);
  const cornerAnimationsRef = useRef<{
    left?: ReturnType<typeof acquireButtonLoaderCornerAnimation>;
    right?: ReturnType<typeof acquireButtonLoaderCornerAnimation>;
  }>({});
  const geometryKeyRef = useRef('');
  const cornerSvgRefs = useRef<Record<LoaderCornerName, SVGSVGElement | null>>({
    topRight: null,
    bottomRight: null,
    bottomLeft: null,
    topLeft: null,
  });
  const cornerPathRefs = useRef<Record<LoaderCornerName, SVGPathElement | null>>({
    topRight: null,
    bottomRight: null,
    bottomLeft: null,
    topLeft: null,
  });

  useLayoutEffect(() => {
    const snake = snakeRef.current;
    const host = snake?.parentElement;

    if (!snake || !host) {
      return undefined;
    }

    const rootNode = snake.getRootNode();
    const styleRoot: Document | ShadowRoot = 'host' in rootNode ? (rootNode as ShadowRoot) : snake.ownerDocument;

    const updateGeometry = () => {
      snake.dataset.ringButtonLoaderTheme = getButtonLoaderTheme(host);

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

      const updateCornerPath = (corner: LoaderCornerName, diameter: number, path: string) => {
        const svg = cornerSvgRefs.current[corner];
        const pathElement = cornerPathRefs.current[corner];
        if (!svg || !pathElement) {
          return;
        }

        if (diameter > 0) {
          svg.setAttribute('viewBox', `0 0 ${diameter} ${diameter}`);
          pathElement.setAttribute('d', path);
        } else {
          svg.removeAttribute('viewBox');
          pathElement.removeAttribute('d');
        }
      };
      updateCornerPath('topRight', geometry.rightCornerDiameter, geometry.rightCornerPath);
      updateCornerPath('bottomRight', geometry.rightCornerDiameter, geometry.rightCornerPath);
      updateCornerPath('bottomLeft', geometry.leftCornerDiameter, geometry.leftCornerPath);
      updateCornerPath('topLeft', geometry.leftCornerDiameter, geometry.leftCornerPath);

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

        segment.style.setProperty(
          '--ring-button-loader-initial-transform',
          geometry.initialTransforms[index] ?? 'none',
        );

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
    for (let ancestor = getComposedParentElement(host); ancestor; ancestor = getComposedParentElement(ancestor)) {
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
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentTopRight)}>
        <span className={styles.loaderCornerWrapper}>
          <svg
            ref={element => {
              cornerSvgRefs.current.topRight = element;
            }}
          >
            <path
              ref={element => {
                cornerPathRefs.current.topRight = element;
              }}
            />
          </svg>
        </span>
      </span>
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentRight)} />
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentBottomRight)}>
        <span className={styles.loaderCornerWrapper}>
          <svg
            ref={element => {
              cornerSvgRefs.current.bottomRight = element;
            }}
          >
            <path
              ref={element => {
                cornerPathRefs.current.bottomRight = element;
              }}
            />
          </svg>
        </span>
      </span>
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentBottom)} />
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentBottomLeft)}>
        <span className={styles.loaderCornerWrapper}>
          <svg
            ref={element => {
              cornerSvgRefs.current.bottomLeft = element;
            }}
          >
            <path
              ref={element => {
                cornerPathRefs.current.bottomLeft = element;
              }}
            />
          </svg>
        </span>
      </span>
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentLeft)} />
      <span className={classNames(styles.loaderSegment, styles.loaderSegmentTopLeft)}>
        <span className={styles.loaderCornerWrapper}>
          <svg
            ref={element => {
              cornerSvgRefs.current.topLeft = element;
            }}
          >
            <path
              ref={element => {
                cornerPathRefs.current.topLeft = element;
              }}
            />
          </svg>
        </span>
      </span>
    </span>
  );
}
