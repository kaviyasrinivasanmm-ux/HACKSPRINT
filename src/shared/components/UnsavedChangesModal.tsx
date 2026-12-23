import React, { useEffect } from 'react';
import { Button, Modal } from './ui';

export interface UnsavedChangesModalProps {
  open: boolean;
  onSaveDraft?: () => void;
  onDiscard: () => void;
  onKeepEditing: () => void;
}

export const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  open,
  onSaveDraft,
  onDiscard,
  onKeepEditing,
}) => (
  <Modal
    open={open}
    onClose={onKeepEditing}
    title="You have unsaved information"
    description="Choose what you would like to do before leaving this page."
    size="sm"
    footer={
      <>
        <Button variant="ghost" onClick={onDiscard}>
          Discard
        </Button>
        {onSaveDraft && (
          <Button variant="secondary" onClick={onSaveDraft}>
            Save draft
          </Button>
        )}
        <Button variant="primary" onClick={onKeepEditing}>
          Keep editing
        </Button>
      </>
    }
  >
    <p className="text-sm text-text-secondary leading-relaxed">
      Your entered details have not been finalized yet. You can save a draft to continue later, discard your changes, or keep editing.
    </p>
  </Modal>
);

export function useBeforeUnloadGuard(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);
}

