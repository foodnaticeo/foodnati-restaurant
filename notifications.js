(function () {
  'use strict';
  const bridge = window.FoodnatiNativeNotifications;
  let user = null, saved = '', busy = false, generation = 0;
  const tokenNow = () => String(window.foodnatiNotificationState?.token || '').trim();
  async function sync() {
    const token = tokenNow();
    if (busy) return;
    if (!token) return;
    if (!user) return;
    if (saved === token) return;
    const current = user, version = generation;
    busy = true;
    try {
      const auth = await getOtpAuth();
      if (auth.currentUser?.uid !== current.uid || version !== generation) throw new Error('Login required');
      const mobile = String(current.phoneNumber || '').replace(/^\+91/, '');
      if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error('Verified mobile missing');
      const client = window.foodnatiSupabase;
      if (!client) throw new Error('Supabase unavailable');
      const {data, error} = await client.from('patnersfoodnati')
        .update({token: token})
        .eq('mobile_number', mobile)
        .select('mobile_number');
      if (error) throw error;
      if (data?.length !== 1) throw new Error('Expected one matching restaurant; check UPDATE/SELECT permissions');
      if (version === generation) { saved = token; }
    } catch (e) { if (version === generation) console.warn('Foodnati token sync failed:', e.code || 'Save failed'); }
    finally { busy = false; if (user && (version !== generation || token !== tokenNow())) sync(); }
  }
  function receive(state) {
    if (!state || typeof state !== 'object') return;
    window.foodnatiNotificationState = state;
    window.dispatchEvent(new CustomEvent('foodnatiFCMUpdate', {detail:state}));
    sync();
  }
  window.foodnatiStopTokenSync = () => { generation++; user = null; saved = ''; };
  window.foodnatiStartTokenSync = current => { window.foodnatiStopTokenSync(); user = current; window.refreshFoodnatiNotificationToken(); sync(); };
  window.requestFoodnatiNotifications = () => bridge?.postMessage('requestPermission');
  window.openFoodnatiNotificationSettings = () => bridge?.postMessage('openSettings');
  window.refreshFoodnatiNotificationToken = () => bridge?.postMessage('getToken');
  window.addEventListener('foodnatiNotificationState', e => receive(e.detail));
  if (bridge) { bridge.onmessage = e => { try { receive(JSON.parse(e.data)); } catch (_) {} }; bridge.postMessage('getToken'); }
  window.addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && user) { window.refreshFoodnatiNotificationToken(); sync(); } });
  document.addEventListener('click', e => { if (e.target.closest('#fnProfileLogout')) window.foodnatiStopTokenSync(); }, true);
  if (window.foodnatiNotificationState) receive(window.foodnatiNotificationState);
})();
