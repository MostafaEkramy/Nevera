// Bound both Firebase token refresh and the request. A missing relay must
// never prevent the normal direct connection from starting.
export async function fetchTurnServer(
  consultationId: string,
  getToken: () => Promise<string>,
  controller: AbortController,
): Promise<RTCIceServer | null> {
  const { signal } = controller;
  if (signal.aborted) return null;
  const timeout = setTimeout(() => controller.abort(), 3500);
  let cancel: () => void;
  const cancelled = new Promise<null>(resolve => {
    cancel = () => resolve(null);
    signal.addEventListener('abort', cancel, { once: true });
  });

  async function request() {
    const token = await getToken();
    if (signal.aborted) return null;
    const response = await fetch('/api/turn', {
      method: 'POST',
      mode: 'same-origin',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ consultationId }),
      signal,
    });
    if (!response.ok) return null;
    const { urls, username, credential } = await response.json();
    if (!Array.isArray(urls) || !urls.length || urls.length > 4 ||
        !urls.every(url => typeof url === 'string' && /^turns?:/i.test(url)) ||
        typeof username !== 'string' || !username || typeof credential !== 'string' || !credential) return null;
    return { urls, username, credential };
  }

  try {
    return await Promise.race([cancelled, request()]);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', cancel!);
  }
}

export function createAudioPeer(stun: RTCIceServer[], relay: RTCIceServer | null) {
  if (relay) {
    try {
      return new RTCPeerConnection({ iceServers: [...stun, relay] });
    } catch {
      // Some browsers reject unsupported transports at construction.
    }
  }
  return new RTCPeerConnection({ iceServers: stun });
}

// Trickle ICE often discovers several interfaces at once. Use a bounded
// window rather than resetting the timer on every candidate.
export function batchIceCandidates(send: (batch: RTCIceCandidateInit[]) => void) {
  let pending: RTCIceCandidateInit[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (pending.length) send(pending.splice(0));
  }

  return {
    add(candidate: RTCIceCandidateInit | null) {
      if (!candidate) return flush();
      pending.push(candidate);
      timer ??= setTimeout(flush, 60);
    },
    cancel() {
      clearTimeout(timer);
      timer = undefined;
      pending = [];
    },
  };
}
