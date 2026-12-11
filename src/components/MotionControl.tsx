import { useState } from 'react';
import { useMotion } from '../context/MotionContext';

interface MotionControlProps {
  hidden?: boolean;
}

export function MotionControl({ hidden = false }: MotionControlProps) {
  const {
    requiresPermission,
    status,
    hasGyroSignal,
    isTouchCapable,
    requestPermissionAndEnable,
    disableMotion,
  } = useMotion();
  const [busy, setBusy] = useState(false);

  if (
    hidden ||
    status === 'reduced-motion' ||
    status === 'unsupported' ||
    status === 'denied'
  ) {
    return null;
  }

  const shouldRender =
    (status === 'needs-permission' && isTouchCapable) ||
    (status === 'active' && hasGyroSignal) ||
    (status === 'disabled' && (hasGyroSignal || requiresPermission));

  if (!shouldRender) {
    return null;
  }

  const isActive = status === 'active';

  const handleToggle = async () => {
    if (busy) return;
    if (isActive) {
      disableMotion();
      return;
    }
    setBusy(true);
    try {
      await requestPermissionAndEnable();
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className={`motion-control ${isActive ? 'motion-control--active' : ''}`}
      onClick={handleToggle}
      disabled={busy}
      aria-pressed={isActive}
      aria-label={isActive ? 'Disable motion interaction' : 'Enable motion interaction'}
      title={isActive ? 'Disable motion interaction' : 'Enable motion interaction'}
    >
      <span className="motion-control__dot" aria-hidden="true" />
      <span className="motion-control__label">
        {isActive ? 'motion · on' : 'enable motion'}
      </span>
    </button>
  );
}
