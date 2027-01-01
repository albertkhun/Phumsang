import { useState } from 'react';
import { openOwnerPortal } from '../../utils/ownerPortal';

// Opens the owner's portal, signed in as them, so the team can manage
// their homestays. Only for approved, active owners.
export default function ManagePortalButton({ owner, onError, className = 'btn-secondary' }) {
  const [busy, setBusy] = useState(false);
  if (!owner || !owner.isActive || !owner.isApprovedOwner) return null;

  const open = async () => {
    setBusy(true);
    try {
      await openOwnerPortal(owner._id || owner.id);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className={className} onClick={open} disabled={busy}>
      {busy ? 'Opening…' : 'Manage portal'}
    </button>
  );
}
