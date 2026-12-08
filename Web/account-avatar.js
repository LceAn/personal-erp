import { AVATAR_PRESETS } from './avatar-presets.js?v=20261208.12';

function paintAvatar(element, avatar, name) {
  element.replaceChildren();
  element.style.removeProperty('--avatar-fill');
  element.style.removeProperty('--avatar-ink');
  delete element.dataset.avatarKind;
  const preset = Object.hasOwn(AVATAR_PRESETS, avatar) ? AVATAR_PRESETS[avatar] : null;
  if (preset) {
    const [, fill, ink, lines] = preset;
    element.dataset.avatarKind = 'preset';
    element.style.setProperty('--avatar-fill', fill);
    element.style.setProperty('--avatar-ink', ink);
    element.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${lines}</svg>`;
  } else if (/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(avatar)) {
    element.dataset.avatarKind = 'image';
    const img = new Image();
    img.alt = '';
    img.src = avatar;
    element.append(img);
  } else {
    element.textContent = [...name].slice(0, 2).join('') || '本机';
  }
}

async function readAvatarImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('请选择 JPG、PNG 或 WebP 格式的图片。');
  if (file.size > 12 * 1024 * 1024) throw new Error('图片超过 12 MB，请先缩小后再上传。');
  const uri = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(reader.result), { once: true });
    reader.addEventListener('error', () => reject(new Error('无法读取图片。')), { once: true });
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = uri;
  try { await image.decode(); }
  catch { throw new Error('无法打开图片，请重新选择。'); }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('当前浏览器无法处理图片。');
  context.fillStyle = '#f7f8f5';
  context.fillRect(0, 0, 256, 256);
  const size = Math.min(image.naturalWidth, image.naturalHeight);
  if (!size) throw new Error('图片尺寸无效。');
  context.drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2, size, size, 0, 0, 256, 256);
  return canvas.toDataURL('image/jpeg', 0.87);
}

export function createAccountAvatar({ getUser, isOnline, onExpired, notify }) {
  const $ = selector => document.querySelector(selector);
  const dialog = $('#avatar-dialog');
  const file = $('#avatar-file');
  const error = $('#avatar-error');
  const save = $('#save-avatar');
  const reset = $('#reset-avatar');
  const open = $('#open-avatar-editor');
  const presets = $('#avatar-presets');
  let avatar = '', draft = '', owner = '', pending = false, ready = false;
  let revision = 0, loading = false;
  const name = () => getUser()?.displayName || getUser()?.username || '';

  for (const [id, [label]] of Object.entries(AVATAR_PRESETS)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.avatarPreset = id;
    const icon = document.createElement('span');
    icon.className = 'account-avatar';
    icon.setAttribute('aria-hidden', 'true');
    paintAvatar(icon, id, '');
    button.append(icon, label);
    presets.append(button);
  }

  function paint() {
    document.querySelectorAll('[data-account-avatar]').forEach(element => paintAvatar(element, avatar, name()));
    open.disabled = !getUser()?.id || !isOnline() || loading;
  }

  function paintDraft() {
    paintAvatar($('#avatar-preview'), draft, name());
    for (const button of presets.children) {
      button.setAttribute('aria-pressed', String(button.dataset.avatarPreset === draft));
      button.disabled = pending;
    }
    reset.disabled = pending || draft === '';
    save.disabled = pending || draft === avatar;
    $('#pick-avatar').disabled = pending;
    $('#close-avatar-editor').disabled = pending;
  }

  async function sync() {
    const userID = getUser()?.id || '';
    if (userID !== owner) {
      owner = userID;
      avatar = draft = '';
      ready = loading = pending = false;
      revision += 1;
      if (dialog.open) dialog.close();
    }
    paint();
    if (!owner || !isOnline() || ready || loading) return;
    const current = revision;
    loading = true;
    paint();
    try {
      const response = await fetch('/api/auth/avatar', { cache: 'no-store' });
      if (current !== revision) return;
      if (response.status === 401) return onExpired();
      if (!response.ok) return;
      const data = await response.json();
      if (current !== revision) return;
      avatar = typeof data.avatar === 'string' ? data.avatar : '';
      ready = true;
      paint();
    } catch {
      // Initials stay available if the avatar request fails.
    } finally {
      if (current === revision) { loading = false; paint(); }
    }
  }

  open.addEventListener('click', () => {
    if (pending || !isOnline()) return;
    draft = avatar;
    error.textContent = '';
    paintDraft();
    if (!dialog.open) dialog.showModal();
  });
  $('#close-avatar-editor').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (pending) event.preventDefault(); });
  $('#pick-avatar').addEventListener('click', () => {
    file.value = '';
    file.click();
  });
  presets.addEventListener('click', event => {
    const button = event.target.closest('[data-avatar-preset]');
    if (!button) return;
    draft = button.dataset.avatarPreset;
    error.textContent = '';
    paintDraft();
  });
  reset.addEventListener('click', () => {
    draft = '';
    error.textContent = '';
    paintDraft();
  });
  file.addEventListener('change', async () => {
    const image = file.files?.[0];
    if (!image || pending || !dialog.open) return;
    const current = revision;
    pending = true;
    error.textContent = '';
    paintDraft();
    try {
      const next = await readAvatarImage(image);
      if (current === revision) draft = next;
    } catch (failure) {
      if (current === revision) error.textContent = failure.message;
    } finally {
      if (current === revision) { pending = false; paintDraft(); }
    }
  });
  $('#avatar-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (save.disabled || pending || !owner || !isOnline()) return;
    const current = ++revision;
    loading = false;
    pending = true;
    save.textContent = '正在保存…';
    error.textContent = '';
    paintDraft();
    try {
      const response = await fetch('/api/auth/avatar', {
        method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ avatar: draft }),
      });
      const data = await response.json().catch(() => null);
      if (current !== revision) return;
      if (response.status === 401) return onExpired();
      if (!response.ok) throw new Error(data?.error || '保存头像失败，请重试。');
      avatar = data.avatar;
      ready = true;
      paint();
      dialog.close();
      notify('头像已保存');
    } catch (failure) {
      if (current === revision) error.textContent = failure.message;
    } finally {
      if (current === revision) {
        pending = false;
        save.textContent = '保存头像';
        paintDraft();
      }
    }
  });
  return { sync, clear() {
    revision += 1;
    owner = avatar = draft = '';
    pending = loading = ready = false;
    save.textContent = '保存头像';
    if (dialog.open) dialog.close();
    paint();
  } };
}
