import {render, screen} from '@testing-library/react';
import {renderToStaticMarkup} from 'react-dom/server';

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

  it('should render children without a DOM', () => {
    vi.stubGlobal('document', undefined);

    try {
      const markup = renderToStaticMarkup(
        <ContentEditable>
          <b>{'bold'}</b>
        </ContentEditable>,
      );

      expect(markup).to.include('<b>bold</b>');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('should render children', () => {
    render(
      <ContentEditable>
        <b>{'bold'}</b>
      </ContentEditable>,
    );
    expect(screen.getByText('bold')).to.have.tagName('b');
  });

  it('should not use Trusted Types policy', () => {
    const trustedTypePolicy = {
      createHTML: vi.fn((html: string) => html as TrustedHTML),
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
