import {render, screen} from '@testing-library/react';
import caretDownSVG from '@jetbrains/icons/caret-down-10px';

import Button from './button';

import styles from './button.css';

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

  it('should set purple and grey variant modifiers', () => {
    render(
      <>
        <Button purple />
        <Button purpleOutline />
        <Button purpleGreyOutline />
        <Button greyLink />
      </>,
    );

    const [purple, purpleOutline, purpleGreyOutline, greyLink] = screen.getAllByRole('button');

    expect(purple).to.have.class(styles.purple);
    expect(purpleOutline).to.have.class(styles.purpleOutline);
    expect(purpleGreyOutline).to.have.class(styles.purpleGreyOutline);
    expect(greyLink).to.have.class(styles.greyLink);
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
      ['purple', {purple: true}],
      ['purple outline', {purpleOutline: true}],
      ['purple grey outline', {purpleGreyOutline: true}],
      ['grey link', {greyLink: true}],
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

  it('should apply the opt-in regular font variant', () => {
    render(
      <>
        <Button>{'Medium button'}</Button>
        <Button regular>{'Regular button'}</Button>
      </>,
    );

    const [medium, regular] = screen.getAllByRole('button');

    expect(medium).to.not.have.class(styles.regular);
    expect(regular).to.have.class(styles.regular);
  });

  it('should render link instead of button if href specified', () => {
    render(<Button href='http://www.jetbrains.com' />);

    expect(screen.getByRole('link')).to.have.attr('href', 'http://www.jetbrains.com');
  });
});
