import checkmarkIcon from '@jetbrains/icons/checkmark';
import exceptionIcon from '@jetbrains/icons/exception';
import frownIcon from '@jetbrains/icons/frown';
import {useId, useState} from 'react';

import Button from '../button/button';
import ControlLabel from '../control-label/control-label';
import Dialog from '../dialog/dialog';
import {Content} from '../island/island';
import {ControlsHeight} from '../global/controls-height';
import {Size} from '../input/input';
import Tag, {type TagAttrs} from '../tag/tag';
import TagsInput from './tags-input';
import {type TagType} from '../tags-list/tags-list';

export default {
  title: 'Components/Tags Input',

  parameters: {
    notes: 'Displays a tags input field.',
  },
};

export const basic = () => {
  function dataSource() {
    return new Promise(resolve => setTimeout(resolve, 200)).then(() =>
      Promise.resolve([...Array(20)].map((it, index) => ({key: `test${index}`, label: `test${index}`}))),
    );
  }

  return (
    <form className='tagsInputs'>
      <TagsInput
        tags={[
          {key: 'test1', label: 'test1'},
          {key: 'test2', label: 'test2'},
        ]}
        maxPopupHeight={250}
        dataSource={dataSource}
        allowAddNewTags
        filter
        label='M Size'
      />

      <TagsInput
        tags={[
          {key: 'test1', label: 'test1'},
          {key: 'test2', label: 'test2'},
        ]}
        maxPopupHeight={250}
        dataSource={dataSource}
        allowAddNewTags
        placeholder='This is a very very very long placeholder'
        filter
        size={Size.L}
        label='L Size'
      />

      <TagsInput
        tags={[
          {key: 'test1', label: 'test1'},
          {key: 'test2', label: 'test2'},
        ]}
        maxPopupHeight={250}
        dataSource={dataSource}
        allowAddNewTags
        filter
        size={Size.FULL}
        label='Full Size'
      />

      <TagsInput
        tags={[
          {key: 'test1', label: 'test1'},
          {key: 'test2', label: 'test2'},
        ]}
        maxPopupHeight={250}
        dataSource={dataSource}
        allowAddNewTags
        filter
        size={Size.FULL}
        height={ControlsHeight.S}
        label='S Height'
      />

      <TagsInput
        tags={[
          {key: 'test1', label: 'test1'},
          {key: 'test2', label: 'test2'},
        ]}
        maxPopupHeight={250}
        dataSource={dataSource}
        allowAddNewTags
        filter
        size={Size.FULL}
        height={ControlsHeight.L}
        label='L Height'
      />
    </form>
  );
};

basic.storyName = 'basic';

basic.parameters = {
  storyStyles: `
<style>
  .tagsInputs {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
</style>`,
};

const tagOptions = [
  {key: 'urgent', label: 'Urgent'},
  {key: 'backend', label: 'Backend'},
  {key: 'docs', label: 'Documentation'},
];

export const WithExternalLabel = () => {
  const id = useId();
  const labelId = `${id}-label`;

  return (
    <div>
      <ControlLabel id={labelId} htmlFor={id}>
        {'Issue tags'}
      </ControlLabel>
      <TagsInput id={id} aria-labelledby={labelId} tags={tagOptions.slice(0, 2)} dataSource={() => tagOptions} />
    </div>
  );
};

WithExternalLabel.parameters = {screenshots: {skip: true}};

function CustomTag(props: TagAttrs) {
  return <Tag {...props} tagType={Tag.Type.MAIN} />;
}

export const WithCustomTags = () => {
  const id = useId();
  const labelId = `${id}-label`;
  const selectedTags = tagOptions.slice(0, 2);

  return (
    <div style={{display: 'grid', gap: 'var(--ring-unit)'}}>
      <TagsInput label='Issue tags' customTagComponent={CustomTag} tags={selectedTags} dataSource={() => tagOptions} />
      <div>
        <ControlLabel id={labelId} htmlFor={id}>
          {'Project tags'}
        </ControlLabel>
        <TagsInput
          id={id}
          aria-labelledby={labelId}
          customTagComponent={CustomTag}
          tags={selectedTags}
          dataSource={() => tagOptions}
        />
      </div>
    </div>
  );
};

WithCustomTags.parameters = {screenshots: {skip: true}};

export const withIcons = () => {
  const tags = [
    {key: 'test1', label: 'test1', rgTagIcon: checkmarkIcon},
    {key: 'test2', label: 'test2'},
  ];

  function dataSource() {
    return [
      {key: 'test3', label: 'test3', rgTagIcon: exceptionIcon, rgTagTitle: 'I am the tag title'},
      {key: 'test4', label: 'test4', rgTagIcon: frownIcon},
    ];
  }

  return <TagsInput tags={tags} dataSource={dataSource} />;
};

withIcons.storyName = 'with icons';

export const disabled = () => <TagsInput disabled tags={[{key: 'test2', label: 'test2'}]} dataSource={() => []} />;

disabled.storyName = 'disabled';

export const withTooLongTagLabels = () => {
  const tags = [
    {key: 'test1', label: 'Label'},
    {key: 'test2', label: 'Very long label'},
  ];

  function dataSource() {
    return [
      {key: 'test3', label: 'Very very long label'},
      {key: 'test4', label: 'Very very very long label'},
    ];
  }

  return <TagsInput tags={tags} dataSource={dataSource} />;
};

withTooLongTagLabels.storyName = 'with too long tag labels';

export const autoOpen = () => {
  const tags = [
    {key: 'test1', label: 'test1'},
    {key: 'test2', label: 'test2'},
  ];

  function dataSource() {
    return [
      {key: 'test3', label: 'test3'},
      {key: 'test4', label: 'test4'},
    ];
  }

  return <TagsInput tags={tags} dataSource={dataSource} autoOpen />;
};

autoOpen.parameters = {
  screenshots: {
    captureSelector: ['#storybook-root', '[data-test~=ring-popup]'],
  },
  a11y: {
    context: '#storybook-root,[data-test~=ring-popup]',
    options: {rules: {'aria-valid-attr-value': {enabled: false}}},
  },
};

export const autoOpenInADialog = () => {
  const tags = [
    {key: 'test1', label: 'test1'},
    {key: 'test2', label: 'test2'},
  ];

  function dataSource() {
    return [
      {key: 'test3', label: 'test3'},
      {key: 'test4', label: 'test4'},
    ];
  }

  return (
    <>
      <Button>Button</Button>
      <Dialog label='Tags' show trapFocus autoFocusFirst={false}>
        <Content>
          <TagsInput tags={tags} dataSource={dataSource} autoOpen />
        </Content>
      </Dialog>
    </>
  );
};

autoOpenInADialog.parameters = {
  screenshots: {
    captureSelector: ['[data-test~=ring-dialog]', '[data-test~=ring-popup]'],
  },
  a11y: {
    context: '#storybook-root,[data-test~=ring-dialog],[data-test~=ring-popup]',
    options: {rules: {'aria-valid-attr-value': {enabled: false}}},
  },
};

export const WithError = () => {
  const tag1 = {key: 'test1', label: 'test1'};
  const tag2 = {key: 'test2', label: 'test2'};
  const tag3 = {key: 'test3', label: 'test3'};

  const [tags, setTags] = useState<TagType[]>([tag1, tag2]);

  function dataSource() {
    return [tag1, tag2, tag3];
  }

  const keys = tags.map(({key}) => key);
  const error = keys.includes(tag1.key) && keys.includes(tag2.key);

  return (
    <TagsInput
      tags={tags}
      dataSource={dataSource}
      onAddTag={({tag}) => setTags(prevTags => [...prevTags, tag])}
      onRemoveTag={({tag: {key: removedKey}}) => setTags(prevTags => prevTags.filter(({key}) => key !== removedKey))}
      error={
        error ? (
          <>
            <b>{tag1.label}</b> and <b>{tag2.label}</b> are incompatible
          </>
        ) : undefined
      }
    />
  );
};

export const Multiline = () => {
  function dataSource() {
    return Array.from({length: 20}).map((_, i) => ({key: `i${i}`, label: `item_${i}`}));
  }

  const tags = dataSource().slice(0, 12);

  return <TagsInput tags={tags} dataSource={dataSource} />;
};
