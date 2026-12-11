import {acquireButtonLoaderCornerAnimation} from './button-loader.animations';
import {calculateButtonLoaderGeometry} from './button-loader.utils';

const getKeyframesText = (name: string) => {
  const adoptedSheets = Array.isArray(document.adoptedStyleSheets) ? document.adoptedStyleSheets : [];
  const adoptedText = adoptedSheets
    .flatMap(sheet => [...sheet.cssRules])
    .map(rule => rule.cssText)
    .join('\n');
  const fallbackText = [...document.head.children]
    .filter((element): element is HTMLStyleElement => element instanceof HTMLStyleElement)
    .map(element => element.textContent ?? '')
    .join('\n');
  const text = `${adoptedText}\n${fallbackText}`;

  return text.includes(`@keyframes ${name}`) ? text : undefined;
};

describe('Button loader corner animations', () => {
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

  it('should install fallback keyframes in the root document', () => {
    const rootDocument = document.implementation.createHTMLDocument();
    const geometry = calculateButtonLoaderGeometry(60, 24, 4, 4);
    const animation = acquireButtonLoaderCornerAnimation(geometry.rightCornerTiming, rootDocument);
    const style = rootDocument.head.querySelector('style');

    expect(style?.textContent).to.include(`@keyframes ${animation.name}`);
    animation.release();
    expect(style?.textContent).to.not.include(`@keyframes ${animation.name}`);
  });

  it('should install keyframes in the loader shadow root', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const shadowRoot = host.attachShadow({mode: 'open'});
    const geometry = calculateButtonLoaderGeometry(60, 24, 4, 4);
    const animation = acquireButtonLoaderCornerAnimation(geometry.rightCornerTiming, shadowRoot);
    const style = shadowRoot.querySelector('style');

    expect(style?.textContent).to.include(`@keyframes ${animation.name}`);
    animation.release();
    expect(style?.textContent).to.not.include(`@keyframes ${animation.name}`);
    host.remove();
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

    expect(frames.length).to.be.greaterThan(0);
    expect(frames.length).to.be.greaterThan(0);
    expect(isAscending(frames.map(frame => frame.offset))).to.be.true;
    expect(isAscending(frames.map(frame => frame.rotation))).to.be.true;
    animation.release();
    expect(getKeyframesText(animation.name)).to.not.exist;
  });
});
