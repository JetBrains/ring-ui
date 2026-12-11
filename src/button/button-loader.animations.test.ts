import {acquireButtonLoaderCornerAnimation} from './button-loader.animations';
import {calculateButtonLoaderGeometry} from './button-loader.utils';

class MockCSSStyleSheet {
  cssText = '';

  replaceSync(css: string) {
    this.cssText = css;
  }
}

const getKeyframesText = (name: string) => {
  const sheet = document.adoptedStyleSheets[0] as unknown as MockCSSStyleSheet | undefined;
  return sheet?.cssText.includes(`@keyframes ${name}`) ? sheet.cssText : undefined;
};

describe('Button loader corner animations', () => {
  beforeEach(() => {
    vi.stubGlobal('CSSStyleSheet', MockCSSStyleSheet);
    Object.defineProperty(document, 'adoptedStyleSheets', {
      value: [],
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should share and clean up geometry-specific keyframes', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 4, 4);
    const first = acquireButtonLoaderCornerAnimation(geometry.rightCornerTiming);

    expect(getKeyframesText(first.name)).to.exist;
    expect(first.name).to.not.equal('none');

    const second = acquireButtonLoaderCornerAnimation(geometry.rightCornerTiming);
    expect(second.name).to.equal(first.name);

    first.release();
    expect(getKeyframesText(first.name)).to.exist;

    second.release();
    expect(getKeyframesText(first.name)).to.not.exist;
  });

  it('should keep circular corner rotation monotonic when phases overlap', () => {
    const geometry = calculateButtonLoaderGeometry(24, 24, 24, 24);
    const timing = geometry.rightCornerTiming;
    expect(timing.tailStartRatio).to.be.lessThan(timing.headCenterRatio);

    const animation = acquireButtonLoaderCornerAnimation(timing);
    const keyframes = getKeyframesText(animation.name) ?? '';
    const normalizedKeyframes = keyframes.replaceAll(' - ', '-').replaceAll(' + ', '+');
    const frames = [...normalizedKeyframes.matchAll(/([\d.]+)%.*?([+-]?[\d.]+)deg/g)].map(match => ({
      offset: Number(match[1]),
      rotation: Number(match[2]),
    }));
    const isAscending = (values: number[]) => values.every((value, index) => index === 0 || value >= values[index - 1]);

    expect(isAscending(frames.map(frame => frame.offset))).to.be.true;
    expect(isAscending(frames.map(frame => frame.rotation))).to.be.true;
    animation.release();
    expect(getKeyframesText(animation.name)).to.not.exist;
  });
});
