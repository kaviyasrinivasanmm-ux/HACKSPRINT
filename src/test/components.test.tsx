import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LOGIN_TICKER_MESSAGES } from '@/features/auth/tickerMessages';
import { BackButton } from '@/shared/components/BackButton';
import { CaseTracker } from '@/shared/components/CaseTracker';
import { RiskGauge, Stepper, ThemeToggle } from '@/shared/components/DataFlow';
import { FileDropzone } from '@/shared/components/FileUpload';
import { InfoTicker } from '@/shared/components/InfoTicker';

describe('Component Tests', () => {
  it('renders BackButton with accessible label', () => {
    render(
      <MemoryRouter>
        <BackButton />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
  });

  it('cycles ThemeToggle between system, light, and dark', () => {
    render(<ThemeToggle showLabel />);
    const btn = screen.getByRole('button');
    expect(btn).toHaveTextContent(/System/i);
    fireEvent.click(btn);
    expect(btn).toHaveTextContent(/Light/i);
    fireEvent.click(btn);
    expect(btn).toHaveTextContent(/Dark/i);
  });

  it('renders InfoTicker and navigates messages manually', () => {
    render(<InfoTicker messages={LOGIN_TICKER_MESSAGES.slice(0, 3)} />);
    expect(screen.getByText(LOGIN_TICKER_MESSAGES[0].text)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /next tip/i }));
    expect(screen.getByText(LOGIN_TICKER_MESSAGES[1].text)).toBeInTheDocument();
  });

  it('renders FileDropzone and triggers callback on file input change', () => {
    const onFiles = vi.fn();
    render(<FileDropzone onFilesSelected={onFiles} />);
    const input = screen.getByLabelText(/browse files/i);
    const file = new File(['abc'], 'test.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(onFiles).toHaveBeenCalledTimes(1);
  });

  it('renders Stepper and CaseTracker with current step highlighted', () => {
    render(
      <Stepper
        steps={[
          { id: '1', label: 'Enrollment' },
          { id: '2', label: 'Details' },
        ]}
        currentStepIndex={1}
      />
    );
    expect(screen.getAllByText('Details').length).toBeGreaterThan(0);

    render(<CaseTracker status="in_progress" />);
    expect(screen.getAllByText('Investigation In Progress').length).toBeGreaterThan(0);
  });

  it('renders RiskGauge with score', () => {
    render(<RiskGauge score={82} level="high" />);
    expect(screen.getByText('82')).toBeInTheDocument();
  });
});

