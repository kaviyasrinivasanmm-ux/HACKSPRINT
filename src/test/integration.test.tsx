import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, beforeEach } from 'vitest';
import { App } from '@/core/App';
import { useAuthStore } from '@/store/authStore';
import { useReportDraftStore } from '@/store/reportDraftStore';
import { SEED_CITIZEN_USER } from '@/services/mock/mockDb';

describe('Integration Tests: Citizen Portal Flows', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useAuthStore.setState({
      user: null,
      isAuthenticated: false,
      selectedLoginRole: 'citizen',
      logoutNotice: null,
    });
    useReportDraftStore.getState().clearDraft(null);
  });

  it('allows citizen login with demo credentials and navigates to Home', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);

    const userInput = await screen.findByLabelText(/username or email/i, {}, { timeout: 5000 });
    const passInput = screen.getByLabelText(/^password/i);

    fireEvent.change(userInput, { target: { value: 'demo@hacksprint.test' } });
    fireEvent.change(passInput, { target: { value: 'Demo@1234' } });
    fireEvent.click(screen.getByRole('button', { name: /login as citizen/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/Hello, Ananya/i)).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
  });

  it('persists report draft data when navigating back and saving', () => {
    useAuthStore.getState().setSession(SEED_CITIZEN_USER, true);
    const store = useReportDraftStore.getState();
    store.initFromUser(SEED_CITIZEN_USER);
    store.updateDraft({ title: 'Test Phishing Incident Title' });
    store.saveDraftNow();

    const raw = localStorage.getItem('hacksprint-report-draft-v1');
    expect(raw).toContain('Test Phishing Incident Title');
  });
});

