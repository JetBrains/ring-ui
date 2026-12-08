import {useState} from 'react';
import ChevronDownIcon from '@jetbrains/icons/chevron-down';
import ChevronUpIcon from '@jetbrains/icons/chevron-up';

import Button from '../button/button';
import LoaderInline from '../loader-inline/loader-inline';
import Collapse from './collapse';
import CollapseContent from './collapse-content';
import CollapseControl from './collapse-control';
import {createShadowRootStyleSheet, ShadowRootWrap} from './shadow-root-test-helpers';

import styles from './collapse.stories.css';

export default {
  title: 'Components/Collapse',

  parameters: {
    notes: 'The "Collapse" component hides content and shows more when clicked, saving space and keeping it tidy.',

    screenshots: {
      actions: [{type: 'click', selector: '[data-test~=ring-collapse-control] button'}],
    },
  },
};
const text = `This is very long text! This is very long text! This is very long text! This is very
            long text! This is very long text! This is very long text! This is very long text! This
            is very long text! This is very long text! This is very long text! This is very long
            text! This is very long text! This is very long text! This is very long text! This is
            very long text! This is very long text! This is very long text! This is very long text!
            This is very long text! This is very long text! This is very long text!`;

export const Basic = () => (
  <div className={styles.container}>
    <Collapse>
      <CollapseControl>
        {(collapsed: boolean) => <Button>{collapsed ? 'Show more' : 'Show less'}</Button>}
      </CollapseControl>
      <CollapseContent>{text}</CollapseContent>
    </Collapse>
  </div>
);

export const ShowOnExtend = () => {
  const [showDelayedContent, setShowDelayedContent] = useState(false);

  const onChange = () => {
    setTimeout(() => {
      setShowDelayedContent(true);
    }, 2000);
  };

  return (
    <div className={`${styles.container} ${styles.border}`}>
      <Collapse onChange={onChange}>
        <CollapseControl>
          {(collapsed: boolean) => <Button>{collapsed ? 'Show more' : 'Show less'}</Button>}
        </CollapseControl>
        <CollapseContent>
          <div className={styles.loaderWrapper}>
            {showDelayedContent ? (
              <div className={styles.content} data-test='loaded-content'>
                loaded content
              </div>
            ) : (
              <LoaderInline />
            )}
          </div>
        </CollapseContent>
      </Collapse>
    </div>
  );
};

ShowOnExtend.storyName = 'Show content on extending';
ShowOnExtend.parameters = {
  screenshots: {
    actions: [
      {type: 'click', selector: '[data-test~=ring-collapse-control] button'},
      {type: 'waitForElementToShow', selector: '[data-test~=loaded-content]', timeout: 5000},
    ],
  },
};

export const TriggerUnderContent = () => (
  <div className={styles.container}>
    <Collapse>
      <CollapseContent>{text}</CollapseContent>
      <CollapseControl>
        {(collapsed: boolean) => <Button>{collapsed ? 'Show more' : 'Show less'}</Button>}
      </CollapseControl>
    </Collapse>
  </div>
);

TriggerUnderContent.storyName = 'Trigger placed under collapsed content';

export const WithIcon = () => (
  <div className={styles.container}>
    <Collapse>
      <CollapseControl>
        {(collapsed: boolean) =>
          collapsed ? (
            <Button aria-label='Expand' icon={ChevronDownIcon} />
          ) : (
            <Button aria-label='Collapse' icon={ChevronUpIcon} />
          )
        }
      </CollapseControl>
      <CollapseContent>{text}</CollapseContent>
    </Collapse>
  </div>
);

WithIcon.storyName = 'The trigger with icon';

export const WithMinHeight = () => (
  <div className={styles.container}>
    <Collapse>
      <CollapseContent minHeight={85}>{text}</CollapseContent>
      <CollapseControl>
        {(collapsed: boolean) => <Button>{collapsed ? 'Show more' : 'Show less'}</Button>}
      </CollapseControl>
    </Collapse>
  </div>
);

WithMinHeight.storyName = 'With default min height';

export const AnimationDisable = () => (
  <div className={styles.container}>
    <Collapse disableAnimation>
      <CollapseControl>
        {(collapsed: boolean) => <Button>{collapsed ? 'Show more' : 'Show less'}</Button>}
      </CollapseControl>
      <CollapseContent>{text}</CollapseContent>
    </Collapse>
  </div>
);

AnimationDisable.storyName = 'With disabled animation';

export const WithDynamicContent = () => {
  const [content, setContent] = useState<Array<string>>([text]);

  const add = () => {
    setContent([...content, text]);
  };

  const remove = () => {
    content.shift();
    setContent([...content]);
  };

  return (
    <>
      <div className={styles.container}>
        <Button onClick={add}>Add more text</Button>
        <Button onClick={remove}>Remove text</Button>
      </div>
      <div className={`${styles.container} ${styles.border}`}>
        <Collapse>
          <CollapseControl>
            {(collapsed: boolean) => <Button>{collapsed ? 'Show more' : 'Show less'}</Button>}
          </CollapseControl>
          <CollapseContent>
            {content.map((line, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <div key={index}>{line}</div>
            ))}
          </CollapseContent>
        </Collapse>
      </div>
    </>
  );
};

WithDynamicContent.storyName = 'With dynamic content';

export const ExpandedByDefault = () => (
  <div className={styles.container}>
    <Collapse defaultCollapsed={false}>
      <CollapseControl>
        {(collapsed: boolean) => <Button>{collapsed ? 'Show more' : 'Show less'}</Button>}
      </CollapseControl>
      <CollapseContent>{text}</CollapseContent>
    </Collapse>
  </div>
);

ExpandedByDefault.storyName = 'Expanded by default';
ExpandedByDefault.parameters = {screenshots: {actions: []}};

export const WithControlledCollapseState = () => {
  const [collapsed, toggle] = useState(true);

  const onClick = () => {
    toggle(!collapsed);
  };

  return (
    <>
      <div className={styles.container}>
        <Button data-test='trigger' onClick={onClick}>
          {collapsed ? 'Show more' : 'Show less'}
        </Button>
      </div>
      <div className={styles.container}>
        <Collapse collapsed={collapsed}>
          <CollapseContent>{text}</CollapseContent>
        </Collapse>
      </div>
    </>
  );
};

WithControlledCollapseState.storyName = 'With controlled collapse state';
WithControlledCollapseState.parameters = {
  screenshots: {actions: [{type: 'click', selector: '[data-test~=trigger]'}]},
};

export const WrappedInShadowRoot = () => {
  const styleSheet = createShadowRootStyleSheet([
    '.container',
    '.transition',
    '@media (prefers-reduced-motion: reduce)',
    '.summary',
    '.trigger',
    '.fade',
  ]);

  return (
    <ShadowRootWrap adoptedStyleSheets={[styleSheet]}>
      <Basic />
    </ShadowRootWrap>
  );
};

WrappedInShadowRoot.storyName = 'Wrapped in shadow root';
// storyshots: reads real stylesheets from document.styleSheets, which jsdom-based console-errors check doesn't have
// screenshots: looks the same as Basic, and testplane selectors can't reach into the shadow root
WrappedInShadowRoot.parameters = {storyshots: {disable: true}, screenshots: {skip: true}};
