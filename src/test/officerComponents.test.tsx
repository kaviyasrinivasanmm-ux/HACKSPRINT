import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '@/core/App';
import { SEED_CITIZEN_USER, SEED_OFFICER_USER } from '@/services/mock/mockDb';
import { useAuthStore } from '@/store/authStore';

describe('Officer Portal Component & Integration Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useAuthStore.setState({
      user: null,
      isAuthenticated: false,
      selectedLoginRole: 'citizen',
      logoutNotice: null,
    });
  });

  it('authenticates officer with 2FA OTP and routes to Investigator Dashboard', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);

    const tab = await screen.findByRole('tab', { name: /investigator login/i }, { timeout: 5000 });
    fireEvent.click(tab);
    fireEvent.change(screen.getByLabelText(/username or email/i), {
      target: { value: 'officer@hacksprint.test' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'Officer@1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: /login as investigator/i }));

    // 2FA Modal appears
    const digit1 = await screen.findByLabelText(/digit 1 of 6/i);
    fireEvent.change(digit1, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /verify & enter portal/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/Welcome, Inspector/i)).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
  }, 15000);

  it('blocks citizen from visiting /officer/dashboard with 403', async () => {
    useAuthStore.getState().setSession(SEED_CITIZEN_USER, true);
    window.history.pushState({}, '', '/officer/dashboard');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/403 — Access not permitted/i)).toBeInTheDocument();
    });
  });

  it('renders Officer Queue for authenticated officer', async () => {
    useAuthStore.getState().setSession(SEED_OFFICER_USER, true);
    window.history.pushState({}, '', '/officer/queue');
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: /Case Queue/i })).toBeInTheDocument();
        expect(screen.getAllByText('HS-2026-004821').length).toBeGreaterThan(0);
      },
      { timeout: 5000 }
    );
  });
});
