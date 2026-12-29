import {render, screen, waitFor} from '@testing-library/react';
import caretDownSVG from '@jetbrains/icons/caret-down-10px';

import Theme, {GLOBAL_DARK_CLASS_NAME, ThemeProvider} from '../global/theme';
import Button from './button';

import defaultStyles from '../global/variables.css';
import styles from './button.css';

function elementStyle(element: Element) {
  return element.getAttribute('style') ?? '';
}

describe('Button', () => {
  it('should create component', () => {
    render(<Button />);
    expect(screen.getByRole('button')).to.exist;
  });

  it('should set _default modifier', () => {
    render(<Button />);
    expect(screen.getByRole('button').className).to.include(styles.button);
  });

  it('should set modifiers', () => {
    render(<Button active danger delayed loader primary short />);

    const className = screen.getByRole('button').className;
    expect(className).to.include(styles.active);
    expect(className).to.include(styles.danger);
    expect(className).to.include(styles.delayed);
    expect(className).to.include(styles.loader);
    expect(className).to.include(styles.primaryBlock);
    expect(className).to.include(styles.short);
  });

  it('should render the block loader snake', () => {
    render(<Button loader>{'Button'}</Button>);

    const button = screen.getByRole('button');
    const snake = button.querySelector(`.${styles.loaderSnake}`);
    expect(snake).to.exist;
    expect(snake).to.have.attribute('aria-hidden', 'true');
    expect(snake?.getAttribute('style')).to.include('--ring-button-loader-perimeter');
    expect(snake?.querySelectorAll(`.${styles.loaderSegment}`)).to.have.length(8);
    expect(snake?.querySelectorAll(`.${styles.loaderSegment} > .${styles.loaderCornerWrapper}`)).to.have.length(4);
    expect(snake?.querySelectorAll(`.${styles.loaderSegment} > .${styles.loaderCornerWrapper} > svg`)).to.have.length(
      4,
    );
    for (const segment of [...(snake?.children ?? [])]) {
      expect(elementStyle(segment)).to.include('--ring-button-loader-initial-transform');
    }

    expect(button.querySelector('.loaderBackground')).to.not.exist;
  });

  it('should not render the block loader snake for inline buttons', () => {
    render(
      <Button loader inline>
        {'Button'}
      </Button>,
    );

    expect(screen.getByRole('button').querySelector(`.${styles.loaderSnake}`)).to.not.exist;
  });

  it('should render the block loader snake for button links', () => {
    render(
      <Button loader href='http://www.jetbrains.com'>
        {'Button'}
      </Button>,
    );

    expect(screen.getByRole('button').querySelector(`.${styles.loaderSnake}`)).to.exist;
  });

  it('should use the nearest theme for the block loader palette', () => {
    render(
      <ThemeProvider theme={Theme.DARK}>
        <ThemeProvider theme={Theme.LIGHT}>
          <Button loader primary>
            {'Button'}
          </Button>
        </ThemeProvider>
      </ThemeProvider>,
    );

    const snake = screen.getByRole('button').querySelector(`.${styles.loaderSnake}`);
    expect(snake).to.have.attribute('data-ring-button-loader-theme', 'light');
  });

  it('should update the loader palette when a theme changes outside a shadow root', async () => {
    const themeRoot = document.createElement('div');
    const shadowHost = document.createElement('div');
    const container = document.createElement('div');
    themeRoot.classList.add(GLOBAL_DARK_CLASS_NAME);
    themeRoot.appendChild(shadowHost);
    shadowHost.attachShadow({mode: 'open'}).appendChild(container);
    document.body.appendChild(themeRoot);

    const {unmount} = render(
      <Button loader primary>
        {'Button'}
      </Button>,
      {container},
    );

    try {
      const snake = container.querySelector(`.${styles.loaderSnake}`);
      expect(snake).to.have.attribute('data-ring-button-loader-theme', 'dark');

      themeRoot.classList.remove(GLOBAL_DARK_CLASS_NAME);
      themeRoot.classList.add(defaultStyles.light);

      await waitFor(() => expect(snake).to.have.attribute('data-ring-button-loader-theme', 'light'));
    } finally {
      unmount();
      themeRoot.remove();
    }
  });

  describe('transparent modifier', () => {
    it('should apply transparent modifier', () => {
      render(<Button transparent />);

      expect(screen.getByRole('button')).to.have.class(styles.transparent);
    });

    it.each([
      ['inline', {inline: true}],
      ['primary', {primary: true}],
      ['success', {success: true}],
      ['error', {error: true}],
      ['secondary', {secondary: true}],
      ['ghost', {ghost: true}],
    ])('should not apply transparent modifier when %s is set', (_name, variant) => {
      render(<Button transparent {...variant} />);

      expect(screen.getByRole('button')).to.not.have.class(styles.transparent);
    });
  });

  it('should add icon', () => {
    render(<Button icon={caretDownSVG} />);

    const element = screen.getByRole('button');
    const icon = element.querySelector('svg');
    expect(icon).to.exist;
    expect(caretDownSVG.replace('/>', '></polygon>')).to.include(icon!.innerHTML);
  });

  it('should set custom class', () => {
    const CUSTOM_CLASS = 'test';

    render(<Button className={CUSTOM_CLASS} />);

    expect(screen.getByRole('button')).to.have.class(CUSTOM_CLASS);
  });

  it('should render link instead of button if href specified', () => {
    render(<Button href='http://www.jetbrains.com' />);

    expect(screen.getByRole('link')).to.have.attr('href', 'http://www.jetbrains.com');
  });
});
