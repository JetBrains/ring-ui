import classNames from 'classnames';

import {type ButtonProps} from './button';

import styles from './button.css';

export function getButtonClasses({
  className,
  active,
  disabled,
  loader,
  primary,
  success,
  error,
  secondary,
  ghost,
  purple,
  purpleOutline,
  purpleGreyOutline,
  greyLink,
  transparent,
  short,
  inline,
  danger,
  delayed,
  icon,
  iconRight,
  height,
  children,
}: ButtonProps) {
  const iconOnly = (icon || iconRight) && !children;
  const primaryBlock = primary && !inline;
  const withNormalIcon = iconOnly && inline && !active && !danger && !primary && !disabled;

  return classNames(
    styles.button,
    className,
    height && styles[`height${height}`],
    inline ? styles.inline : styles.block,
    {
      [styles.active]: active,
      [styles.danger]: danger,
      [styles.delayed]: delayed,
      [styles.withNormalIcon]: withNormalIcon,
      [styles.loader]: loader,
      [styles.primaryBlock]: primaryBlock,
      [styles.success]: success,
      [styles.error]: error,
      [styles.secondary]: secondary,
      [styles.ghost]: ghost,
      [styles.purple]: purple,
      [styles.purpleOutline]: purpleOutline,
      [styles.purpleGreyOutline]: purpleGreyOutline,
      [styles.greyLink]: greyLink,
      [styles.transparent]: transparent && !inline && !primary && !success && !error && !secondary && !ghost,
      [styles.short]: short,
      [styles.disabled]: disabled,
      [styles.iconOnly]: iconOnly,
    },
  );
}
