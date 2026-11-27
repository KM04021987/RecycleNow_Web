import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { apiRequest } from './api';

beforeEach(() => {
  localStorage.clear();
  global.fetch = jest.fn();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('signs in against the shared API and shows the donor dashboard', async () => {
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      token: 'test-token',
      usertype: 'D',
      user: { FULLNAME: 'Alex Recycler', ACCOUNT: 7 },
      pickupdata: [],
    }),
  });

  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /get started/i }));
  fireEvent.change(screen.getByLabelText(/phone number/i), {
    target: { value: '1234567890' },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'password123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  expect(await screen.findByText('Welcome, Alex Recycler.')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    'http://localhost:8080/login',
    expect.objectContaining({ method: 'POST' }),
  );
  await waitFor(() => {
    expect(JSON.parse(localStorage.getItem('recyclenow.session')).token).toBe('test-token');
  });
});

test('keeps the pickup history visible after refreshing session data', async () => {
  localStorage.setItem('recyclenow.introSeen', 'true');
  localStorage.setItem('recyclenow.session', JSON.stringify({
    token: 'test-token',
    usertype: 'D',
    user: { FULLNAME: 'Alex Recycler', ACCOUNT: 7 },
    pickupdata: [],
  }));
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ pickupdata: [] }),
  });

  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Pickup history' }));

  expect(await screen.findByText('No pickup requests yet')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Pickup history', level: 1 })).toBeInTheDocument();
});

test('reports invalid JSON from a successful API response', async () => {
  global.fetch.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => {
      throw new SyntaxError('invalid JSON');
    },
  });

  await expect(apiRequest('/test')).rejects.toThrow(
    'The server returned an invalid response.',
  );
});
