import {acquireButtonLoaderCornerAnimation} from './button-loader.animations';
import {calculateButtonLoaderGeometry} from './button-loader.utils';

describe('Button loader corner animations', () => {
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
