import '@testing-library/jest-dom';
import LoginForm, { getHttpsHintUrl } from './LoginForm';
import React from 'react';
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';

vi.mock('./Shared/Footer', () => ({ default: () => <div>Footer</div> }));
vi.mock('./Shared/Logo', () => ({ default: ['LOGO'] }));

describe('LoginForm', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('builds an HTTPS hint when the page is loaded over HTTP', () => {
    expect(getHttpsHintUrl(new URL('http://slskr.local:5030/'))).toBe(
      'https://slskr.local:5031',
    );
  });

  it('returns no HTTPS hint when the page is already loaded over HTTPS', () => {
    expect(getHttpsHintUrl(new URL('https://slskr.local:5031/'))).toBeNull();
  });

  it('renders the HTTPS hint in the login form when served over HTTP', () => {
    window.history.pushState({}, '', '/');

    render(
      <LoginForm
        loading={false}
        onLoginAttempt={vi.fn()}
      />,
    );

    const link = screen.getByRole('link', { name: 'https://localhost:5031' });
    expect(link).toHaveAttribute('href', 'https://localhost:5031');
    expect(screen.getByText('HTTPS Option')).toBeInTheDocument();
  });

  it('submits credentials through the form without native navigation', () => {
    const onLoginAttempt = vi.fn();

    const { container } = render(
      <LoginForm
        loading={false}
        onLoginAttempt={onLoginAttempt}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('Username'), {
      target: { value: 'alice' },
    });
    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'secret-token' },
    });

    const form = container.querySelector('form');
    const submitEvent = createEvent.submit(form);
    fireEvent(form, submitEvent);

    expect(onLoginAttempt).toHaveBeenCalledTimes(1);
    expect(onLoginAttempt).toHaveBeenCalledWith('alice', 'secret-token', false);
    expect(submitEvent.defaultPrevented).toBe(true);
  });

  it('submits when the login button is clicked', () => {
    const onLoginAttempt = vi.fn();

    render(
      <LoginForm
        loading={false}
        onLoginAttempt={onLoginAttempt}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('Username'), {
      target: { value: 'alice' },
    });
    fireEvent.change(screen.getByPlaceholderText('Password'), {
      target: { value: 'secret-token' },
    });
    fireEvent.click(screen.getByTestId('login-submit'));

    expect(onLoginAttempt).toHaveBeenCalledTimes(1);
    expect(onLoginAttempt).toHaveBeenCalledWith('alice', 'secret-token', false);
  });

  it('ignores form submission while credentials are incomplete', () => {
    const onLoginAttempt = vi.fn();

    const { container } = render(
      <LoginForm
        loading={false}
        onLoginAttempt={onLoginAttempt}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('Username'), {
      target: { value: 'alice' },
    });
    fireEvent.submit(container.querySelector('form'));

    expect(onLoginAttempt).not.toHaveBeenCalled();
  });
});
