import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ToggleSwitch } from '@/components/Choice';

describe('ToggleSwitch', () => {
  it('exposes an unchecked switch to assistive tech', async () => {
    const { getByRole } = await render(
      <ToggleSwitch label="Due-date reminders" value={false} onChange={jest.fn()} />,
    );

    const control = getByRole('switch', { name: 'Due-date reminders' });
    expect(control.props.accessibilityState).toMatchObject({ checked: false, disabled: false });
  });

  it('reflects the checked state', async () => {
    const { getByRole } = await render(
      <ToggleSwitch label="Due-date reminders" value onChange={jest.fn()} />,
    );

    const control = getByRole('switch', { name: 'Due-date reminders' });
    expect(control.props.accessibilityState).toMatchObject({ checked: true });
  });

  it('requests the opposite value on press', async () => {
    const onChange = jest.fn();
    const { getByRole } = await render(
      <ToggleSwitch label="Due-date reminders" value={false} onChange={onChange} />,
    );

    await fireEvent.press(getByRole('switch', { name: 'Due-date reminders' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('does not fire while disabled', async () => {
    const onChange = jest.fn();
    const { getByRole } = await render(
      <ToggleSwitch label="Due-date reminders" value={false} onChange={onChange} disabled />,
    );

    const control = getByRole('switch', { name: 'Due-date reminders' });
    expect(control.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(control);
    expect(onChange).not.toHaveBeenCalled();
  });
});
