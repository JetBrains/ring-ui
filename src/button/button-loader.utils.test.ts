import {calculateButtonLoaderGeometry, getButtonLoaderGeometry} from './button-loader.utils';

describe('Button loader geometry', () => {
  it('should calculate geometry for the reference button size', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 4, 4);
    const perimeter = 2 * (58 + 22) - (8 - 2 * Math.PI) * 3;

    expect(geometry.perimeter).to.be.closeTo(perimeter, 1e-9);
    expect(geometry.leftCornerSize).to.equal(4);
    expect(geometry.rightCornerSize).to.equal(4);
    expect(geometry.leftCornerDiameter).to.equal(8);
    expect(geometry.rightCornerDiameter).to.equal(8);
    expect(geometry.snakeLength).to.be.closeTo(perimeter * 0.36, 1e-9);
    expect(geometry.lapSeconds).to.be.closeTo(perimeter / 86, 1e-9);
    expect(geometry.shimmerSeconds).to.be.closeTo((perimeter / 86) * 1.5, 1e-9);
    expect(geometry.segmentDelays).to.have.length(8);
    expect(geometry.segmentDelays[0]).to.be.closeTo(-geometry.lapSeconds, 1e-9);
    const cornerLength = (Math.PI * 3) / 2;
    expect(geometry.segmentDelays[7]).to.be.closeTo(-geometry.lapSeconds * (cornerLength / perimeter), 1e-9);
  });

  it('should read geometry from the host element', () => {
    const element = document.createElement('button');
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
      width: 60,
      height: 24,
    } as DOMRect);
    vi.stubGlobal(
      'getComputedStyle',
      () =>
        ({
          borderTopLeftRadius: '4px',
          borderTopRightRadius: '4px',
        }) as CSSStyleDeclaration,
    );

    const geometry = getButtonLoaderGeometry(element);

    expect(geometry.leftRadius).to.equal(3);
    expect(geometry.rightRadius).to.equal(3);
    expect(geometry.leftCornerSize).to.equal(4);
    expect(geometry.rightCornerSize).to.equal(4);
    expect(geometry.leftCornerDiameter).to.equal(8);
    expect(geometry.rightCornerDiameter).to.equal(8);
    expect(geometry.perimeter).to.be.closeTo(2 * (58 + 22) - (8 - 2 * Math.PI) * 3, 1e-9);
  });

  it('should cap the lap time for large buttons', () => {
    const geometry = calculateButtonLoaderGeometry(360, 28, 4, 4);

    expect(geometry.lapSeconds).to.equal(3.6);
    expect(geometry.shimmerSeconds).to.equal(5.4);
  });

  it('should support square corners', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 1, 1);

    expect(geometry.leftRadius).to.equal(0);
    expect(geometry.rightRadius).to.equal(0);
    expect(geometry.leftCornerSize).to.equal(0);
    expect(geometry.rightCornerSize).to.equal(0);
    expect(geometry.leftCornerDiameter).to.equal(0);
    expect(geometry.rightCornerDiameter).to.equal(0);
    expect(geometry.perimeter).to.equal(2 * (60 - 2) + 2 * (24 - 2));
  });

  it('should support different left and right radii', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 4, 1);

    expect(geometry.leftRadius).to.equal(3);
    expect(geometry.rightRadius).to.equal(0);
    expect(geometry.leftCornerSize).to.equal(4);
    expect(geometry.rightCornerSize).to.equal(0);
    expect(geometry.leftCornerDiameter).to.equal(8);
    expect(geometry.rightCornerDiameter).to.equal(0);
    expect(geometry.perimeter).to.be.closeTo(
      2 * (60 - 2 - 3) + (24 - 2) + (24 - 2 - 6) + 2 * ((Math.PI * 3) / 2),
      1e-9,
    );
  });
});
