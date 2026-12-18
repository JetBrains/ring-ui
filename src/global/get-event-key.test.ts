import getEventKey from './get-event-key';

describe('getEventKey', () => {
  it('should return Enter for a legacy keypress event with charCode 13', () => {
    const event = {type: 'keypress', key: '', charCode: 13, keyCode: 13} as unknown as KeyboardEvent;

    expect(getEventKey(event)).to.be.equal('Enter');
  });

  it('should return a space for a legacy keypress event with charCode 32', () => {
    const event = {type: 'keypress', key: '', charCode: 32, keyCode: 32} as unknown as KeyboardEvent;

    expect(getEventKey(event)).to.be.equal(' ');
  });

  it('should return the typed character for other legacy keypress events', () => {
    const event = {type: 'keypress', key: '', charCode: 97, keyCode: 97} as unknown as KeyboardEvent;

    expect(getEventKey(event)).to.be.equal('a');
  });
});
