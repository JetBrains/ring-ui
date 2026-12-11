import {createRef} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';

import {configure} from '../global/configuration';
import ContentEditable from './contenteditable';

describe('ContentEditable', () => {
  const stub = vi.fn();

  afterEach(() => stub.mockClear());

  it('should create component', () => {
    render(<ContentEditable />);
    expect(screen.getByRole('textbox')).to.exist;
  });

  it('should pass other properties', () => {
    render(<ContentEditable className='test' />);
    expect(screen.getByRole('textbox')).to.have.class('test');
  });

  it('should render children', () => {
    render(
      <ContentEditable>
        <b>{'bold'}</b>
      </ContentEditable>,
    );
    expect(screen.getByText('bold')).to.have.tagName('b');
  });

  it('should isolate portal children from the visible document', () => {
    const childRef = createRef<HTMLSpanElement>();
    render(
      <ContentEditable>
        <span ref={childRef}>{'text'}</span>
      </ContentEditable>,
    );

    const portalChild = childRef.current!;
    const visibleChild = screen.getByText('text');
    expect(portalChild.ownerDocument).not.toBe(document);
    expect(portalChild.ownerDocument.defaultView).toBeNull();
    expect(portalChild.isConnected).toBe(false);
    expect(visibleChild).not.toBe(portalChild);
    expect(visibleChild.ownerDocument).toBe(document);
  });

  it('should preserve user edits when other props change', () => {
    const {rerender} = render(
      <ContentEditable>
        <b>{'initial'}</b>
      </ContentEditable>,
    );
    const textbox = screen.getByRole('textbox');
    textbox.textContent = 'user edit';
    const editedNode = textbox.firstChild;

    rerender(
      <ContentEditable className='updated'>
        <b>{'initial'}</b>
      </ContentEditable>,
    );

    expect(textbox.textContent).toBe('user edit');
    expect(textbox.firstChild).toBe(editedNode);
  });

  it('should update rich text and preserve input focus', () => {
    const inputRef = createRef<HTMLDivElement>();
    const {rerender} = render(
      <ContentEditable inputRef={inputRef}>
        <b>{'initial'}</b>
      </ContentEditable>,
    );
    inputRef.current!.focus();

    rerender(
      <ContentEditable inputRef={inputRef}>
        <i>{'updated'}</i>
      </ContentEditable>,
    );

    const child = screen.getByText('updated');
    expect(child).to.have.tagName('i');
    expect(child.ownerDocument).toBe(document);
    expect(document.activeElement).toBe(inputRef.current);
  });

  it('should forward input events from the visible field', () => {
    const onInput = vi.fn();
    render(<ContentEditable onInput={onInput} />);
    const textbox = screen.getByRole('textbox');
    textbox.textContent = 'typed';
    fireEvent.input(textbox);

    expect(onInput).toHaveBeenCalledOnce();
    expect(onInput.mock.calls[0][0].target).toBe(textbox);
  });

  it('should not use Trusted Types policy', () => {
    const trustedTypePolicy = {
      createHTML: vi.fn((html: string) => html),
    };

    configure({trustedTypePolicy});

    try {
      render(
        <ContentEditable>
          <b>{'bold'}</b>
        </ContentEditable>,
      );

      expect(screen.getByText('bold')).to.have.tagName('b');
      expect(trustedTypePolicy.createHTML).not.toHaveBeenCalled();
    } finally {
      configure({trustedTypePolicy: null});
    }
  });

  it('should render only on html / disabled change', () => {
    const {rerender} = render(<ContentEditable onComponentUpdate={stub} />);
    rerender(<ContentEditable onComponentUpdate={stub} disabled />);
    rerender(
      <ContentEditable onComponentUpdate={stub}>
        <span />
      </ContentEditable>,
    );

    expect(stub).toHaveBeenCalledTimes(2);
  });

  it('should pass previous html to onComponentUpdate', () => {
    const {rerender} = render(
      <ContentEditable onComponentUpdate={stub}>
        <b>{'old'}</b>
      </ContentEditable>,
    );
    rerender(
      <ContentEditable onComponentUpdate={stub}>
        <b>{'new'}</b>
      </ContentEditable>,
    );

    expect(stub).toHaveBeenCalledWith(expect.objectContaining({__html: '<b>old</b>'}));
  });

  it('should not render on other props change', () => {
    const {rerender} = render(<ContentEditable onComponentUpdate={stub} />);
    rerender(<ContentEditable onComponentUpdate={stub} className='testtest' />);

    expect(stub).not.toHaveBeenCalled();
  });

  it('should set tabindex equal zero by default', () => {
    render(<ContentEditable />);
    expect(screen.getByRole('textbox')).to.have.attr('tabindex', '0');
  });

  it('should allow pass custom tabindex', () => {
    render(<ContentEditable tabIndex={-1} />);
    expect(screen.getByRole('textbox')).to.have.attr('tabindex', '-1');
  });
});
