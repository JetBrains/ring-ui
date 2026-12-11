import {acquireButtonLoaderCornerAnimation} from './button-loader.animations';
import {calculateButtonLoaderGeometry} from './button-loader.utils';

describe('Button loader corner animations', () => {
  it('should keep circular corner rotation monotonic when phases overlap', () => {
    const geometry = calculateButtonLoaderGeometry(24, 24, 24, 24);
    const timing = geometry.rightCornerTiming;
    expect(timing.tailStartRatio).to.be.lessThan(timing.headCenterRatio);

    const animation = acquireButtonLoaderCornerAnimation(timing);
    const getStyle = () =>
      [...document.head.children].find(element => element.textContent?.includes(`@keyframes ${animation.name}`));
    const keyframes = getStyle()?.textContent ?? '';
    const normalizedKeyframes = keyframes.replaceAll(' - ', '-').replaceAll(' + ', '+');
    const frames = [...normalizedKeyframes.matchAll(/([\d.]+)%.*?([+-]?[\d.]+)deg/g)].map(match => ({
      offset: Number(match[1]),
      rotation: Number(match[2]),
    }));

    const isAscending = (values: number[]) => values.every((value, index) => index === 0 || value >= values[index - 1]);

    expect(isAscending(frames.map(frame => frame.offset))).to.be.true;
    expect(isAscending(frames.map(frame => frame.rotation))).to.be.true;
    animation.release();
    expect(getStyle()).to.not.exist;
  });

  it('should share and clean up geometry-specific keyframes', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 4, 4);
    const first = acquireButtonLoaderCornerAnimation(geometry.rightCornerTiming);
    const getStyle = () =>
      [...document.head.children].find(element => element.textContent?.includes(`@keyframes ${first.name}`));

    expect(getStyle()).to.exist;
    expect(first.name).to.not.equal('none');

    const second = acquireButtonLoaderCornerAnimation(geometry.rightCornerTiming);
    expect(second.name).to.equal(first.name);

    first.release();
    expect(getStyle()).to.exist;

    second.release();
    expect(getStyle()).to.not.exist;
  });
});
