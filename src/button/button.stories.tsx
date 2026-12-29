import {Component, Fragment} from 'react';
import pencilIcon from '@jetbrains/icons/pencil';
import pencil12pxIcon from '@jetbrains/icons/pencil-12px';
import hourglassIcon from '@jetbrains/icons/hourglass';

import Loader from '../loader/loader';
import LoaderInline from '../loader-inline/loader-inline';
import {ControlsHeight, ControlsHeightContext} from '../global/controls-height';
import Button, {type ButtonBaseProps, type ButtonProps} from './button';
import {H2, H3} from '../heading/heading';

export default {
  title: 'Components/Button',

  component: Button,
  argTypes: {
    blue: {
      table: {disable: true},
    },
  },
};

export const single = (args: ButtonProps) => <Button {...args} />;
single.args = {children: 'Label'};
single.parameters = {screenshots: {skip: true}};

type ButtonVariant = ButtonBaseProps & {
  title: string;
  transparentGroup?: boolean;
};

const buttonVariants: ButtonVariant[] = [
  {title: 'Regular', inline: false},
  {title: 'Primary', primary: true, inline: false},
  {title: 'Success', success: true, inline: false},
  {title: 'Error', error: true, inline: false},
  {title: 'Secondary', secondary: true, inline: false},
  {title: 'Ghost', ghost: true, inline: false},
  {title: 'Danger', danger: true, inline: false},
  {title: 'Purple', purple: true, inline: false},
  {title: 'Purple Outline', purpleOutline: true, inline: false},
  {title: 'Purple Grey Outline', purpleGreyOutline: true, inline: false},
  {title: 'Inline', inline: true},
  {title: 'Primary Inline', primary: true, inline: true},
  {title: 'Ghost Inline', ghost: true, inline: true},
  {title: 'Danger Inline', danger: true, inline: true},
  {title: 'Grey Link', greyLink: true, inline: true},
  {
    title: 'Transparent',
    transparentGroup: true,
    transparent: true,
    inline: false,
  },
];

export const basic = () => (
  <div className='buttons'>
    {[ControlsHeight.S, ControlsHeight.M, ControlsHeight.L].map(height => (
      <Fragment key={height}>
        <H2>{`Height ${height}`}</H2>
        <ControlsHeightContext value={height}>
          {buttonVariants.map(({title, transparentGroup, ...typeProps}) => (
            <div key={title} className={transparentGroup ? 'button-group button-group-transparent' : 'button-group'}>
              <H3>{title}</H3>
              {[{}, {active: true}, {disabled: true}, {loader: true}].map(stateProps => {
                const icon = height === ControlsHeight.S && !typeProps.inline ? pencil12pxIcon : pencilIcon;
                return (
                  <div key={JSON.stringify(stateProps)} className='button-row'>
                    {[
                      {children: 'Button'},
                      {children: '...', short: true},
                      {children: 'Button link', href: '/'},
                      {children: 'Icon button', icon},
                      {children: 'Icon to the right', iconRight: icon},
                      {children: 'Button delayed', delayed: true},
                      {children: 'Button dropdown', dropdown: true},
                      {title: 'Just icon button', icon},
                    ].map(contentProps => (
                      <div key={JSON.stringify(contentProps)}>
                        <Button
                          data-test={stateProps.active ? 'button-active' : undefined}
                          {...typeProps}
                          {...stateProps}
                          {...contentProps}
                        />
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </ControlsHeightContext>
      </Fragment>
    ))}
  </div>
);

basic.storyName = 'basic';

basic.parameters = {
  screenshots: {
    actions: [
      {type: 'capture', name: '', selector: '#storybook-root'},
      {type: 'focus', selector: '[data-test=button-active]'},
      {type: 'capture', name: 'focus active', selector: '#storybook-root'},
    ],
  },
  a11y: {
    config: {
      rules: [
        {
          id: 'color-contrast',
          selector: '*:not([class*="disabled"]):not([class*="loader"])',
        },
      ],
    },
  },
  storyStyles: `
<style>
  .buttons {
    display: flex;
    flex-direction: column;

    background: var(--ring-content-background-color);
    gap: 36px;
    padding: var(--ring-unit) calc(var(--ring-unit) * 2);
  }

  .button-group {
    display: flex;
    flex-direction: column;
    gap: calc(var(--ring-unit) * 2);
    margin: calc(var(--ring-unit) * -2);
    padding: calc(var(--ring-unit) * 2);
  }

  .button-group-transparent {
    background: var(--ring-secondary-background-color);
  }

  .button-row {
    display: flex;
    align-items: baseline;
    gap: calc(var(--ring-unit) * 2);
  }

</style>`,
};

export const fontWeights = () => (
  <div style={{display: 'flex', gap: 8, alignItems: 'baseline'}}>
    <Button>Medium button</Button>
    <Button regular>Regular button</Button>
  </div>
);

fontWeights.storyName = 'font weights';
fontWeights.parameters = {screenshots: {skip: true}};

export const longLabel = () => (
  <div style={{display: 'flex', gap: 8, alignItems: 'baseline'}}>
    <Button>{'Install the plugin and start using it in your workspace immediately'}</Button>
    <Button iconRight={pencilIcon}>{'Install the plugin and start using it in your workspace immediately'}</Button>
    <Button dropdown>{'Install the plugin and start using it in your workspace immediately'}</Button>
    <Button delayed dropdown iconRight={pencilIcon}>
      {'Install the plugin and start using it in your workspace immediately'}
    </Button>
  </div>
);

longLabel.storyName = 'long label';
longLabel.parameters = {screenshots: {skip: true}};

export const longAction = () => {
  class Sleeper extends Component {
    state = {
      loading: false,
    };

    load = () => {
      this.setState({loading: true}, () => {
        setTimeout(this.sleep, 2000);
      });
    };

    sleep = () => {
      const date = Date.now();
      let curDate;
      do {
        curDate = Date.now();
      } while (curDate - date < 2000);

      this.setState({loading: false});
    };

    render() {
      const {loading} = this.state;
      return (
        <div style={{display: 'flex', gap: 8, alignItems: 'baseline'}}>
          <Button loader={loading} onClick={this.load}>
            Sleep
          </Button>
          <Button loader={loading} icon={hourglassIcon} onClick={this.load}>
            Sleep
          </Button>
          {loading && (
            <>
              <LoaderInline />
              <Loader squares style={{alignSelf: 'flex-start'}} />
            </>
          )}
        </div>
      );
    }
  }

  return <Sleeper />;
};

longAction.storyName = 'long action';
longAction.parameters = {screenshots: {skip: true}};
