import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { officerCaseService } from '@/services/officer/officerCaseService';
import { Alert, Button, Modal, PasswordInput } from '@/shared/components/ui';
import { useAuthStore } from '@/store/authStore';

export interface ReAuthModalProps {
  open: boolean;
  onClose: () => void;
  onVerified: () => void;
  actionDescription: string;
}

export const ReAuthModal: React.FC<ReAuthModalProps> = ({
  open,
  onClose,
  onVerified,
  actionDescription,
}) => {
  const user = useAuthStore((s) => s.user);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failures, setFailures] = useState(0);
  const [lockout, setLockout] = useState(0);

  useEffect(() => {
    if (lockout <= 0) return;
    const t = window.setInterval(() => setLockout((s) => (s <= 1 ? 0 : s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [lockout]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || lockout > 0) return;
    setLoading(true);
    setError(null);
    const ok = await officerCaseService.verifyOfficerPassword(user.id, password);
    setLoading(false);

    if (!ok) {
      const next = failures + 1;
      setFailures(next);
      if (next >= 3) {
        setLockout(15);
        setError('Too many failed attempts. Wait 15s before retrying.');
      } else {
        setError('Incorrect password. (Demo: Officer@1234)');
      }
      return;
    }

    setFailures(0);
    setPassword('');
    onVerified();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Confirm Investigator Identity"
      description={actionDescription}
      size="sm"
    >
      <form onSubmit={handleVerify} className="space-y-4">
        <div className="flex items-center gap-2 rounded-control bg-bg-muted/60 p-3 text-xs text-text-secondary">
          <Lock className="h-4 w-4 shrink-0 text-brand-primary" />
          <span>Re-authentication is required and logged for sensitive actions.</span>
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
        <PasswordInput
          label="Officer password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading} disabled={lockout > 0}>
            {lockout > 0 ? `Locked (${lockout}s)` : 'Verify & continue'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
