import {GLOBAL_DARK_CLASS_NAME} from '../global/theme';
import {calculateButtonLoaderGeometry, getButtonLoaderGeometry, getButtonLoaderTheme} from './button-loader.utils';

import defaultStyles from '../global/variables.css';
import darkStyles from '../global/variables_dark.css';

const getLoaderRadiusOverride = (name: string) => {
  if (name === '--ring-button-loader-left-outer-radius') {
    return '0.5rem';
  }

  if (name === '--ring-button-loader-right-outer-radius') {
    return 'calc(4px + 4px)';
  }

  return '';
};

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

    vi.stubGlobal(
      'getComputedStyle',
      () =>
        ({
          width: '60px',
          height: '24px',
          borderTopLeftRadius: '4px',
          borderTopRightRadius: '4px',
          getPropertyValue: () => '',
        }) as unknown as CSSStyleDeclaration,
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

  it('should fall back to host radii when registered loader overrides are auto', () => {
    const element = document.createElement('button');

    vi.stubGlobal(
      'getComputedStyle',
      () =>
        ({
          width: '60px',
          height: '24px',
          borderTopLeftRadius: '4px',
          borderTopRightRadius: '4px',
          getPropertyValue: () => 'auto',
        }) as unknown as CSSStyleDeclaration,
    );

    const geometry = getButtonLoaderGeometry(element);

    expect(geometry.leftRadius).to.equal(3);
    expect(geometry.rightRadius).to.equal(3);
    expect(geometry.leftCornerSize).to.equal(4);
    expect(geometry.rightCornerSize).to.equal(4);
  });

  it('should preserve explicit zero loader radius overrides', () => {
    const element = document.createElement('button');

    vi.stubGlobal(
      'getComputedStyle',
      () =>
        ({
          width: '60px',
          height: '24px',
          borderTopLeftRadius: '4px',
          borderTopRightRadius: '4px',
          getPropertyValue: (name: string) =>
            name === '--ring-button-loader-left-outer-radius' || name === '--ring-button-loader-right-outer-radius'
              ? '0px'
              : 'auto',
        }) as unknown as CSSStyleDeclaration,
    );

    const geometry = getButtonLoaderGeometry(element);

    expect(geometry.leftRadius).to.equal(0);
    expect(geometry.rightRadius).to.equal(0);
    expect(geometry.leftCornerSize).to.equal(0);
    expect(geometry.rightCornerSize).to.equal(0);
  });

  it('should resolve registered loader radius overrides to pixels', () => {
    const element = document.createElement('button');

    vi.stubGlobal(
      'getComputedStyle',
      (current: Element) =>
        ({
          width: current === element ? '60px' : '8px',
          height: '24px',
          borderTopLeftRadius: '0px',
          borderTopRightRadius: '0px',
          getPropertyValue: getLoaderRadiusOverride,
        }) as unknown as CSSStyleDeclaration,
    );

    const geometry = getButtonLoaderGeometry(element);

    expect(geometry.leftRadius).to.equal(7);
    expect(geometry.rightRadius).to.equal(7);
    expect(geometry.leftCornerSize).to.equal(8);
    expect(geometry.rightCornerSize).to.equal(8);
  });

  it('should use registered loader radius overrides without changing the host border radius', () => {
    const element = document.createElement('button');

    vi.stubGlobal(
      'getComputedStyle',
      () =>
        ({
          width: '60px',
          height: '24px',
          borderTopLeftRadius: '0px',
          borderTopRightRadius: '0px',
          getPropertyValue: (name: string) =>
            name === '--ring-button-loader-left-outer-radius' || name === '--ring-button-loader-right-outer-radius'
              ? '8px'
              : '',
        }) as unknown as CSSStyleDeclaration,
    );

    const geometry = getButtonLoaderGeometry(element);

    expect(geometry.leftRadius).to.equal(7);
    expect(geometry.rightRadius).to.equal(7);
    expect(geometry.leftCornerSize).to.equal(8);
    expect(geometry.rightCornerSize).to.equal(8);
    expect(geometry.leftCornerDiameter).to.equal(16);
    expect(geometry.rightCornerDiameter).to.equal(16);
  });

  it('should measure untransformed host dimensions', () => {
    const element = document.createElement('button');
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({width: 120, height: 48} as DOMRect);

    vi.stubGlobal(
      'getComputedStyle',
      () =>
        ({
          width: '60px',
          height: '24px',
          borderTopLeftRadius: '4px',
          borderTopRightRadius: '4px',
          getPropertyValue: () => '',
        }) as unknown as CSSStyleDeclaration,
    );

    const geometry = getButtonLoaderGeometry(element);

    expect(geometry.perimeter).to.be.closeTo(2 * (58 + 22) - (8 - 2 * Math.PI) * 3, 1e-9);
  });

  it('should calculate the initial transforms for the blocked-animation frame', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 4, 4);

    expect(geometry.initialTransforms).to.deep.equal([
      'translateX(0px)',
      'rotate(180deg)',
      'translateY(98.1372px)',
      'rotate(270deg)',
      'translateX(-77.4248px)',
      'rotate(180deg)',
      'translateY(-20.7124px)',
      'rotate(213.4335deg)',
    ]);
  });

  it('should derive corner timing from its arc length', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 4, 4);
    const timing = geometry.rightCornerTiming;
    const cornerRatio = (Math.PI * 3) / 2 / geometry.perimeter;

    expect(timing.headExitRatio - timing.headEntryRatio).to.be.closeTo(cornerRatio, 1e-9);
    expect(timing.headAdvanceRatio).to.be.greaterThan(timing.headEntryRatio);
    expect(timing.tailEntryRatio - timing.headEntryRatio).to.be.closeTo(0.36, 1e-9);
    expect(timing.idleRatio - timing.tailStartRatio).to.be.closeTo(2 * cornerRatio, 1e-9);
  });

  it('should generate a corner path from the measured radius', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 8, 8);

    expect(geometry.leftCornerPath).to.include('A7 7 0 0 1 12.9497 12.9497');
    expect(geometry.rightCornerPath).to.equal(geometry.leftCornerPath);
  });

  it('should support corner radii smaller than the round cap', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 1.5, 1.5);
    const timing = geometry.rightCornerTiming;

    expect(Number.isFinite(timing.headAdvanceRatio)).to.be.true;
    expect(Number.isFinite(timing.headEntryRotation)).to.be.true;
    expect(Number.isFinite(timing.idleRatio)).to.be.true;
  });

  it('should cap the lap time for large buttons', () => {
    const geometry = calculateButtonLoaderGeometry(360, 28, 4, 4);

    expect(geometry.lapSeconds).to.equal(3.6);
    expect(geometry.shimmerSeconds).to.equal(5.4);

    const cornerRatio = (Math.PI * 3) / 2 / geometry.perimeter;
    expect(geometry.rightCornerTiming.headExitRatio - geometry.rightCornerTiming.headEntryRatio).to.be.closeTo(
      cornerRatio,
      1e-9,
    );
  });

  it('should support square corners', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 1, 1);

    expect(geometry.leftRadius).to.equal(0);
    expect(geometry.rightRadius).to.equal(0);
    expect(geometry.leftCornerSize).to.equal(0);
    expect(geometry.rightCornerSize).to.equal(0);
    expect(geometry.leftCornerDiameter).to.equal(0);
    expect(geometry.rightCornerDiameter).to.equal(0);
    expect(geometry.leftCornerPath).to.equal('');
    expect(geometry.rightCornerPath).to.equal('');
    expect(geometry.leftCornerTiming.transitionRatio).to.equal(0);
    expect(geometry.rightCornerTiming.transitionRatio).to.equal(0);
    expect(geometry.perimeter).to.equal(2 * (60 - 2) + 2 * (24 - 2));
  });

  it('should return finite no-op geometry for a collapsed square button', () => {
    const geometry = calculateButtonLoaderGeometry(0, 0, 0, 0);

    expect(geometry.perimeter).to.equal(0);
    expect(geometry.lapSeconds).to.equal(0);
    expect(geometry.segmentDelays).to.deep.equal(Array.from({length: 8}, () => 0));
    expect(geometry.initialTransforms).to.deep.equal(Array.from({length: 8}, () => 'none'));
    expect(JSON.stringify(geometry)).to.not.include('null');
  });

  it('should clamp oversized radii to the button box', () => {
    const geometry = calculateButtonLoaderGeometry(24, 24, 20, 20);

    expect(geometry.leftRadius).to.equal(11);
    expect(geometry.rightRadius).to.equal(11);
    expect(geometry.horizontalSide).to.equal(0);
    expect(geometry.leftVerticalSide).to.equal(0);
    expect(geometry.rightVerticalSide).to.equal(0);
  });

  it('should support different left and right radii', () => {
    const geometry = calculateButtonLoaderGeometry(60, 24, 4, 1);

    expect(geometry.leftRadius).to.equal(3);
    expect(geometry.rightRadius).to.equal(0);
    expect(geometry.leftCornerSize).to.equal(4);
    expect(geometry.rightCornerSize).to.equal(0);
    expect(geometry.leftCornerDiameter).to.equal(8);
    expect(geometry.rightCornerDiameter).to.equal(0);
    expect(geometry.leftCornerPath).to.include('A3 3 0 0 1');
    expect(geometry.rightCornerPath).to.equal('');
    expect(geometry.perimeter).to.be.closeTo(
      2 * (60 - 2 - 3) + (24 - 2) + (24 - 2 - 6) + 2 * ((Math.PI * 3) / 2),
      1e-9,
    );
  });
});

describe('Button loader theme', () => {
  it('should default to the light palette', () => {
    const element = document.createElement('button');

    expect(getButtonLoaderTheme(element)).to.equal('light');
  });

  it('should detect a dark theme ancestor', () => {
    const themeRoot = document.createElement('div');
    const element = document.createElement('button');
    themeRoot.classList.add(GLOBAL_DARK_CLASS_NAME);
    themeRoot.appendChild(element);

    expect(getButtonLoaderTheme(element)).to.equal('dark');
  });

  it('should prefer a nested light theme over a dark ancestor', () => {
    const darkTheme = document.createElement('div');
    const lightTheme = document.createElement('div');
    const element = document.createElement('button');
    darkTheme.classList.add(GLOBAL_DARK_CLASS_NAME);
    lightTheme.classList.add(defaultStyles.light);
    darkTheme.appendChild(lightTheme);
    lightTheme.appendChild(element);

    expect(getButtonLoaderTheme(element)).to.equal('light');
  });

  it('should prefer a nested dark theme over a light ancestor', () => {
    const lightTheme = document.createElement('div');
    const darkTheme = document.createElement('div');
    const element = document.createElement('button');
    lightTheme.classList.add(defaultStyles.light);
    darkTheme.classList.add(darkStyles.dark);
    lightTheme.appendChild(darkTheme);
    darkTheme.appendChild(element);

    expect(getButtonLoaderTheme(element)).to.equal('dark');
  });

  it('should detect a theme outside a shadow root', () => {
    const themeRoot = document.createElement('div');
    const shadowHost = document.createElement('div');
    const element = document.createElement('button');
    themeRoot.classList.add(GLOBAL_DARK_CLASS_NAME);
    themeRoot.appendChild(shadowHost);
    shadowHost.attachShadow({mode: 'open'}).appendChild(element);

    expect(getButtonLoaderTheme(element)).to.equal('dark');
  });
});
