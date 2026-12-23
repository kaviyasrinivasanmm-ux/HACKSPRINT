import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera } from 'lucide-react';
import { authService, userService } from '@/services';
import { Avatar } from '@/shared/components/DataFlow';
import { PageHeader } from '@/shared/components/PageHeader';
import {
  UnsavedChangesModal,
  useBeforeUnloadGuard,
} from '@/shared/components/UnsavedChangesModal';
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Input,
  Modal,
  OtpInput,
} from '@/shared/components/ui';
import { AVATAR_LIMITS } from '@/shared/constants/config';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

export const EditProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, updateUser } = useAuthStore();
  const addToast = useUiStore((s) => s.addToast);
  const fileRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [dob, setDob] = useState(user?.dob || '');
  const [stateVal, setStateVal] = useState(user?.state || '');
  const [city, setCity] = useState(user?.city || '');
  const [address, setAddress] = useState(user?.address || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [otpOpen, setOtpOpen] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [unsavedModal, setUnsavedModal] = useState(false);

  const isDirty = Boolean(
    user &&
      (fullName !== user.fullName ||
        email !== user.email ||
        mobile !== user.mobile ||
        dob !== (user.dob || '') ||
        stateVal !== (user.state || '') ||
        city !== (user.city || '') ||
        address !== (user.address || '') ||
        avatarUrl !== (user.avatarUrl || ''))
  );

  useBeforeUnloadGuard(isDirty);

  if (!user) return null;

  const contactChanged = email !== user.email || mobile !== user.mobile;

  const handleAvatarChange = (file: File) => {
    if (!AVATAR_LIMITS.acceptedMimeTypes.includes(file.type as 'image/jpeg' | 'image/png')) {
      setError('Avatar must be a JPG or PNG image.');
      return;
    }
    if (file.size > AVATAR_LIMITS.maxFileSizeBytes) {
      setError(`Avatar must be under ${AVATAR_LIMITS.maxFileSizeLabel}.`);
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const performSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await userService.updateProfile(user.id, {
        fullName: fullName.trim(),
        email: email.trim(),
        mobile: mobile.trim(),
        dob: dob || undefined,
        state: stateVal.trim() || undefined,
        city: city.trim() || undefined,
        address: address.trim() || undefined,
        avatarUrl: avatarUrl || undefined,
      });
      updateUser(updated);
      addToast({ tone: 'success', message: 'Profile updated.' });
      navigate('/profile');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!/^\+?[0-9]{10,14}$/.test(mobile.trim())) {
      setError('Please enter a valid 10–14 digit mobile number.');
      return;
    }
    if (contactChanged) {
      setOtp('');
      setOtpError(null);
      setOtpOpen(true);
      return;
    }
    void performSave();
  };

  const handleVerifyContactOtp = async () => {
    try {
      await authService.verifyOtp(otp);
      setOtpOpen(false);
      await performSave();
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Invalid code.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Edit Profile"
        backTo="/profile"
        onBeforeBack={() => {
          if (isDirty) {
            setUnsavedModal(true);
            return false;
          }
          return true;
        }}
      />

      <Card padding="lg" elevated className="max-w-2xl">
        {error && (
          <Alert tone="danger" className="mb-4">
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar name={fullName || user.fullName} src={avatarUrl} size="lg" />
            <div>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Camera className="h-4 w-4" />}
                onClick={() => fileRef.current?.click()}
              >
                Change photo
              </Button>
              <p className="mt-1 text-xs text-text-muted">JPG or PNG up to 2MB</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAvatarChange(f);
                }}
              />
            </div>
          </div>

          <Input
            label="Full name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Email address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Mobile number"
              type="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <DatePicker label="Date of birth" value={dob} onChange={(e) => setDob(e.target.value)} />
            <Input label="State" value={stateVal} onChange={(e) => setStateVal(e.target.value)} />
            <Input label="City" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>

          <Input
            label="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                if (isDirty) setUnsavedModal(true);
                else navigate('/profile');
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save changes
            </Button>
          </div>
        </form>
      </Card>

      <Modal
        open={otpOpen}
        onClose={() => setOtpOpen(false)}
        title="Verify Contact Change"
        description="Changing your email or mobile requires verification. Demo OTP: 123456"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setOtpOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleVerifyContactOtp}>
              Verify & save
            </Button>
          </>
        }
      >
        <OtpInput value={otp} onChange={setOtp} error={otpError || undefined} />
      </Modal>

      <UnsavedChangesModal
        open={unsavedModal}
        onDiscard={() => {
          setUnsavedModal(false);
          navigate('/profile');
        }}
        onKeepEditing={() => setUnsavedModal(false)}
      />
    </div>
  );
};

