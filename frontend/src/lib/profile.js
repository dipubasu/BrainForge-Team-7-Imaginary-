export const PROFILE_STORAGE_KEY = 'nagarsetu_profiles_v1';

export function getUserKey(user) {
  if (!user || user.isGuest) return 'guest';
  const raw =
    user.id ??
    user._id ??
    user.uid ??
    user.email ??
    user.username ??
    user.name ??
    'default';
  return String(raw).toLowerCase().trim() || 'default';
}

function readAllProfiles() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function loadProfile(user) {
  const key = getUserKey(user);
  const all = readAllProfiles();
  const saved = all[key] || {};
  const fallbackName =
    user?.isGuest
      ? 'Guest viewer'
      : user?.name || user?.fullName || user?.username || 'Raisha Afroz';

  return {
    displayName:
      typeof saved.displayName === 'string' && saved.displayName.trim()
        ? saved.displayName.trim()
        : fallbackName,
    bio: typeof saved.bio === 'string' ? saved.bio : '',
    phone: typeof saved.phone === 'string' ? saved.phone : '',
    avatarUrl: typeof saved.avatarUrl === 'string' ? saved.avatarUrl : '',
    joinedAt:
      typeof saved.joinedAt === 'string' && saved.joinedAt
        ? saved.joinedAt
        : 'December 2026',
  };
}

export function saveProfile(user, profile) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const key = getUserKey(user);
    const all = readAllProfiles();
    all[key] = {
      displayName: String(profile?.displayName || '').trim(),
      bio: String(profile?.bio || '').trim(),
      phone: String(profile?.phone || '').trim(),
      avatarUrl: typeof profile?.avatarUrl === 'string' ? profile.avatarUrl : '',
      joinedAt: profile?.joinedAt || 'December 2026',
    };
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

export function processAvatarFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('Please choose a valid image file (JPG, PNG, or WebP).'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Image is too large. Please pick one under 10 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode that image.'));
      img.onload = () => {
        try {
          const size = 320;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas is unavailable in this browser.'));
            return;
          }

          // Center square crop for sharp circular avatars
          const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
          const sx = ((img.naturalWidth || img.width) - side) / 2;
          const sy = ((img.naturalHeight || img.height) - side) / 2;

          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

          let dataUrl = canvas.toDataURL('image/webp', 0.86);
          if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.86);
          }
          resolve(dataUrl);
        } catch {
          reject(new Error('Could not process that image.'));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
